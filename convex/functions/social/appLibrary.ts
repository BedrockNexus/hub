import {
	customCtx,
	customMutation,
	customQuery,
} from 'convex-helpers/server/customFunctions'
import { paginationOptsValidator } from 'convex/server'
import { ConvexError, v } from 'convex/values'
import {
	createPluginDashboardId,
	parsePluginDashboardId,
} from '../../../lib/plugins/plugin-dashboard-id'
import { normalizeProjectType } from '../../../lib/project-artifacts'
import type { Doc } from '../../_generated/dataModel'
import type { MutationCtx, QueryCtx } from '../../_generated/server'
import { mutation, query } from '../../_generated/server'
import {
	isPublicPlugin,
	isPublicProject,
	isPublicServer,
} from '../../lib/contentVisibility'
import { requireUser } from '../../lib/functions'
import { ownerDisplayName } from '../../lib/ownerName'
import { resolveCdnObjectUrl } from '../../lib/r2'
import { enforceRateLimit } from '../../lib/rateLimits'

/**
 * The library as the desktop app sees it, through the public API's signed-in
 * routes (`/v1/me` in the api repo). Items are named the way `/v1` names them:
 * a section (addons, resource-packs, servers, plugins) and the catalog ID
 * (the Convex ID for add-ons, resource packs and servers, `p_...` for
 * plugins), so the app can open and install them with the catalog routes.
 *
 * The same `favourites` rows as the website's library (social/library.ts).
 */

/**
 * Like authedQuery and authedMutation, but a missing or unverified session
 * is a structured error the API turns into a 401, so the app signs out.
 */
async function appUser(ctx: QueryCtx | MutationCtx) {
	try {
		return await requireUser(ctx)
	} catch {
		throw new ConvexError({
			code: 'UNAUTHENTICATED',
			message: 'Sign in to BedrockNexus.',
		})
	}
}
const appQuery = customQuery(
	query,
	customCtx(async (ctx) => ({ user: await appUser(ctx) })),
)
const appMutation = customMutation(
	mutation,
	customCtx(async (ctx) => ({ user: await appUser(ctx) })),
)

const MAX_PAGE_SIZE = 50
const MAX_ID_LENGTH = 64
const IMAGE_URL_EXPIRES_IN = 60 * 60 * 24 * 7

const section = v.union(
	v.literal('addons'),
	v.literal('resource-packs'),
	v.literal('servers'),
	v.literal('plugins'),
)
type Section = typeof section.type

const libraryItem = v.object({
	section,
	id: v.string(),
	name: v.string(),
	summary: v.string(),
	iconUrl: v.union(v.string(), v.null()),
	ownerName: v.union(v.string(), v.null()),
	savedAt: v.number(),
})
type LibraryItem = typeof libraryItem.type

type Target =
	| { targetType: 'project'; doc: Doc<'projects'> }
	| { targetType: 'server'; doc: Doc<'servers'> }
	| { targetType: 'plugin'; doc: Doc<'plugins'> }

function contentSection(project: Doc<'projects'>): Section {
	return normalizeProjectType(project.type) === 'addon'
		? 'addons'
		: 'resource-packs'
}

/** The public listing a `/v1` section and ID name, or null. */
async function resolveTarget(
	ctx: QueryCtx | MutationCtx,
	sectionName: Section,
	id: string,
): Promise<Target | null> {
	if (!id || id.length > MAX_ID_LENGTH) return null
	switch (sectionName) {
		case 'addons':
		case 'resource-packs': {
			const projectId = ctx.db.normalizeId('projects', id)
			const project = projectId ? await ctx.db.get(projectId) : null
			if (
				!project ||
				!isPublicProject(project) ||
				contentSection(project) !== sectionName
			) {
				return null
			}
			return { targetType: 'project', doc: project }
		}
		case 'servers': {
			const serverId = ctx.db.normalizeId('servers', id)
			const server = serverId ? await ctx.db.get(serverId) : null
			return server && isPublicServer(server)
				? { targetType: 'server', doc: server }
				: null
		}
		case 'plugins': {
			const githubRepositoryId = parsePluginDashboardId(id)
			if (githubRepositoryId === null) return null
			const repository = await ctx.db
				.query('githubRepositories')
				.withIndex('by_github_repository_id', (q) =>
					q.eq('githubRepositoryId', githubRepositoryId),
				)
				.first()
			if (!repository) return null
			const plugin = await ctx.db
				.query('plugins')
				.withIndex('by_repository_id', (q) =>
					q.eq('repositoryId', repository._id),
				)
				.first()
			return plugin && isPublicPlugin(plugin)
				? { targetType: 'plugin', doc: plugin }
				: null
		}
	}
}

async function findEntry(
	ctx: QueryCtx | MutationCtx,
	userId: string,
	target: Target,
) {
	switch (target.targetType) {
		case 'project':
			return ctx.db
				.query('favourites')
				.withIndex('by_user_project', (q) =>
					q.eq('userId', userId).eq('projectId', target.doc._id),
				)
				.first()
		case 'server':
			return ctx.db
				.query('favourites')
				.withIndex('by_user_server', (q) =>
					q.eq('userId', userId).eq('serverId', target.doc._id),
				)
				.first()
		case 'plugin':
			return ctx.db
				.query('favourites')
				.withIndex('by_user_plugin', (q) =>
					q.eq('userId', userId).eq('pluginId', target.doc._id),
				)
				.first()
	}
}

async function toLibraryItem(
	ctx: QueryCtx,
	entry: Doc<'favourites'>,
): Promise<LibraryItem | null> {
	const savedAt = entry.createdAt
	if (entry.projectId) {
		const project = await ctx.db.get(entry.projectId)
		if (!project || !isPublicProject(project)) return null
		return {
			section: contentSection(project),
			id: project._id,
			name: project.name,
			summary: project.summary,
			iconUrl: project.iconR2Key
				? await resolveCdnObjectUrl(project.iconR2Key, IMAGE_URL_EXPIRES_IN)
				: null,
			ownerName:
				(await ownerDisplayName(ctx, project.ownerType, project.ownerId)) ??
				null,
			savedAt,
		}
	}
	if (entry.serverId) {
		const server = await ctx.db.get(entry.serverId)
		if (!server || !isPublicServer(server)) return null
		return {
			section: 'servers',
			id: server._id,
			name: server.name,
			summary: server.smallDescription,
			iconUrl: server.logoR2Key
				? await resolveCdnObjectUrl(server.logoR2Key, IMAGE_URL_EXPIRES_IN)
				: null,
			ownerName:
				(await ownerDisplayName(ctx, server.ownerType, server.ownerId)) ?? null,
			savedAt,
		}
	}
	if (entry.pluginId) {
		const plugin = await ctx.db.get(entry.pluginId)
		if (!plugin || !isPublicPlugin(plugin)) return null
		const repository = await ctx.db.get(plugin.repositoryId)
		if (!repository) return null
		return {
			section: 'plugins',
			id: createPluginDashboardId(repository.githubRepositoryId),
			name: plugin.name,
			summary: plugin.summary,
			iconUrl: plugin.iconUrl ?? null,
			ownerName:
				(await ownerDisplayName(ctx, plugin.ownerType, plugin.ownerId)) ?? null,
			savedAt,
		}
	}
	return null
}

/** Who is signed in, for the app's account menu. */
export const viewer = appQuery({
	args: {},
	returns: v.object({
		id: v.string(),
		name: v.string(),
		username: v.union(v.string(), v.null()),
		imageUrl: v.union(v.string(), v.null()),
	}),
	handler: async (ctx) => {
		const user = ctx.user
		const username = user.username ?? null
		return {
			id: user._id,
			name: user.displayUsername || user.name || username || 'You',
			username,
			// Pictures still saved inline as data URLs are too large to send.
			imageUrl:
				user.image && /^https?:\/\//.test(user.image) ? user.image : null,
		}
	},
})

/**
 * The caller's library, newest first. Items that are no longer public are
 * left out, so a page can be shorter than asked; follow `continueCursor`
 * until `isDone`.
 */
export const list = appQuery({
	args: { paginationOpts: paginationOptsValidator },
	returns: v.object({
		page: v.array(libraryItem),
		isDone: v.boolean(),
		continueCursor: v.string(),
	}),
	handler: async (ctx, args) => {
		const result = await ctx.db
			.query('favourites')
			.withIndex('by_user', (q) => q.eq('userId', ctx.user._id))
			.order('desc')
			.paginate({
				...args.paginationOpts,
				numItems: Math.min(args.paginationOpts.numItems, MAX_PAGE_SIZE),
			})
		const items = await Promise.all(
			result.page.map((entry) => toLibraryItem(ctx, entry)),
		)
		return {
			page: items.filter((item): item is LibraryItem => item !== null),
			isDone: result.isDone,
			continueCursor: result.continueCursor,
		}
	},
})

/** Whether the caller saved an item. Null when there is no such public item. */
export const getSaved = appQuery({
	args: { section, id: v.string() },
	returns: v.union(v.object({ saved: v.boolean() }), v.null()),
	handler: async (ctx, args) => {
		const target = await resolveTarget(ctx, args.section, args.id)
		if (!target) return null
		return { saved: (await findEntry(ctx, ctx.user._id, target)) !== null }
	},
})

/**
 * Saves or removes an item. Unlike the website's toggle this sets the state,
 * so repeating a request (the app retries) changes nothing.
 */
export const setSaved = appMutation({
	args: { section, id: v.string(), saved: v.boolean() },
	returns: v.object({ saved: v.boolean() }),
	handler: async (ctx, args) => {
		await enforceRateLimit(
			ctx,
			'favouriteMutation',
			ctx.user._id,
			'Too many library changes. Please wait before trying again.',
		)
		const target = await resolveTarget(ctx, args.section, args.id)
		if (!target) {
			throw new ConvexError({
				code: 'NOT_FOUND',
				message: 'This is not publicly available',
			})
		}
		const existing = await findEntry(ctx, ctx.user._id, target)
		if (!args.saved) {
			if (existing) await ctx.db.delete(existing._id)
			return { saved: false }
		}
		if (existing) return { saved: true }
		const base = {
			userId: ctx.user._id,
			targetType: target.targetType,
			createdAt: Date.now(),
		}
		switch (target.targetType) {
			case 'project':
				await ctx.db.insert('favourites', { ...base, projectId: target.doc._id })
				break
			case 'server':
				await ctx.db.insert('favourites', { ...base, serverId: target.doc._id })
				break
			case 'plugin':
				await ctx.db.insert('favourites', { ...base, pluginId: target.doc._id })
				break
		}
		return { saved: true }
	},
})
