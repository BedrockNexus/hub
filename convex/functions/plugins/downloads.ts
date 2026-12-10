import { parsePluginDashboardId } from '../../../lib/plugins/plugin-dashboard-id'
import { resolvePluginReference } from '../../lib/contentReferences'
import { ConvexError, v } from 'convex/values'

import { internalMutation, mutation } from '../../_generated/server'
import { authComponent } from '../../auth'
import { internal } from '../../_generated/api'
import { scheduleDownloadEvent } from '../../lib/downloadAnalytics'
import { ownerDownloadCounts, projectDownloadCounts } from '../../lib/plugins/downloadCounts'
import { projectOwnerKey } from '../../lib/plugins/aggregates'
import { createPluginDashboardId } from '../../../lib/plugins/plugin-dashboard-id'
import { getCdnObjectUrl } from '../../lib/r2'
import { rateLimiter } from '../../lib/plugins/rateLimits'
import { adjustPluginDay } from '../../lib/dailyStats'
import { recordDownloadEvent } from '../../lib/downloadEvents'
import { canEditContent } from '../../lib/permissions'
import { modTargetValidator } from '../../schemas/plugins'
import { pluginKind } from '../../../lib/plugins/plugin-href'
import type { Doc } from '../../_generated/dataModel'
import type { ModTarget } from '../../../lib/plugins/mod-targets'

const notFound = () =>
	new ConvexError({
		code: 'DOWNLOAD_NOT_FOUND',
		message: 'Download not found.',
	})

/** Refreshes the materialized total used by catalog sorting. */
export const refreshMaterializedCount = internalMutation({
	args: {
		projectId: v.id('plugins'),
	},
	returns: v.null(),
	handler: async (ctx, args) => {
		const project = await ctx.db.get('plugins', args.projectId)
		if (!project?.downloadCounterReadyAt) {
			return null
		}

		const downloadCount = Math.round(
			await projectDownloadCounts.count(ctx, project._id),
		)
		await ctx.db.patch('plugins', project._id, {
			downloadCount,
			downloadCountRefreshScheduledAt: undefined,
		})
		return null
	},
})

/** The CDN key for a target's file, or the release's main file. */
function servedKey(release: Doc<'pluginReleases'>, target: ModTarget | undefined) {
	if (!target) {
		return release.cdnKey ?? null
	}
	return release.files?.find((file) => file.target === target)?.cdnKey ?? null
}

export const resolveAndRecord = mutation({
	args: {
		projectSlug: v.string(),
		version: v.string(),
		anonymousIdHash: v.string(),
		userAgentHash: v.optional(v.string()),
		redirectSecret: v.string(),
		source: v.optional(v.union(v.literal('website'), v.literal('api'))),
		/** A crawler or preview client: served, never counted. */
		automated: v.optional(v.boolean()),
		/** A mod's game or server build; without it, a mod serves its first file. */
		target: v.optional(modTargetValidator),
	},
	returns: v.object({
		url: v.string(),
		counted: v.boolean(),
	}),
	handler: async (ctx, args) => {
		if (
			!process.env.DOWNLOAD_REDIRECT_SECRET ||
			args.redirectSecret !== process.env.DOWNLOAD_REDIRECT_SECRET
		) {
			throw notFound()
		}
		if (
			(!/^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(args.projectSlug) && parsePluginDashboardId(args.projectSlug) === null) ||
			args.version.length < 1 ||
			args.version.length > 100 ||
			!/^[a-f0-9]{64}$/.test(args.anonymousIdHash) ||
			(args.userAgentHash !== undefined &&
				!/^[a-f0-9]{64}$/.test(args.userAgentHash))
		) {
			throw notFound()
		}

		const project = await resolvePluginReference(ctx, args.projectSlug)
		if (
			project?.visibility !== 'public' ||
			project.status !== 'published'
		) {
			throw notFound()
		}
		const kind = pluginKind(project)
		const features = (await ctx.db.query('siteSettings')
			.withIndex('by_key', (q) => q.eq('key', 'features')).unique())
			?.value as { pluginsEnabled?: boolean; modsEnabled?: boolean } | undefined
		const enabled = kind === 'mods' ? features?.modsEnabled : features?.pluginsEnabled
		if (enabled !== true || (args.target && kind !== 'mods')) {
			throw notFound()
		}

		const version = await ctx.db
			.query('pluginVersions')
			.withIndex('by_project_id_and_normalized_version', (index) =>
				index
					.eq('projectId', project._id)
					.eq('normalizedVersion', args.version),
			)
			.unique()
		if (version?.status !== 'published') {
			throw notFound()
		}

		const release = await ctx.db
			.query('pluginReleases')
			.withIndex('by_version_id', (index) =>
				index.eq('versionId', version._id),
			)
			.first()
		const cdnKey = release?.status === 'published' ? servedKey(release, args.target) : null
		const url = cdnKey ? getCdnObjectUrl(cdnKey) : null
		if (!release || !url) {
			throw notFound()
		}

		const user = await authComponent.safeGetAuthUser(ctx)
		const requesterKey = user?._id ? `user:${user._id}` : `client:${args.anonymousIdHash}`
		const rateLimit = await rateLimiter.limit(ctx, 'versionDownload', {
			key: requesterKey,
		})
		if (!rateLimit.ok) {
			throw new ConvexError({
				code: 'DOWNLOAD_RATE_LIMITED',
				message: 'Too many download requests.',
				retryAfter: rateLimit.retryAfter,
			})
		}

		// Crawlers and the plugin's own team are served but not counted.
		const countable =
			!args.automated &&
			!(
				user &&
				(await canEditContent(ctx, project, user, { allowSiteAdmin: false }))
			)
		const count = countable
			? await rateLimiter.limit(ctx, 'versionDownloadCount', {
					key: `${requesterKey}:${version._id}`,
				})
			: { ok: false }
		if (count.ok) {
			if (project.downloadCounterReadyAt) {
				await projectDownloadCounts.add(ctx, project._id, 1)
				if (!project.downloadCountRefreshScheduledAt) {
					await ctx.db.patch(project._id, { downloadCountRefreshScheduledAt: Date.now() })
					await ctx.scheduler.runAfter(5000, internal.functions.plugins.downloads.refreshMaterializedCount, { projectId: project._id })
				}
			} else {
				await ctx.db.patch(project._id, { downloadCount: project.downloadCount + 1 })
			}
			await ownerDownloadCounts.add(ctx, projectOwnerKey(project.ownerType, project.ownerId), 1)
			await adjustPluginDay(ctx, project._id, {
				downloads: 1,
				apiDownloads: args.source === 'api' ? 1 : 0,
			})
		}
		await recordDownloadEvent(ctx, {
			targetType: 'plugin',
			pluginId: project._id,
			versionId: version._id,
			requesterKey,
			source: args.source ?? 'website',
			counted: count.ok,
		})
		const repository = await ctx.db.get(project.repositoryId)
		if (repository) await scheduleDownloadEvent(ctx, {
			section: kind, reference: createPluginDashboardId(repository.githubRepositoryId),
			version: version.normalizedVersion, requesterKey, counted: count.ok, source: args.source ?? 'website',
		})
		return { url, counted: count.ok }
	},
})
