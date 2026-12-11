import { createPluginDashboardId } from '../../../lib/plugins/plugin-dashboard-id'
import {
	type PluginContentKind,
	pluginKind,
} from '../../../lib/plugins/plugin-href'
import { modTargetValidator, pluginContentKind } from '../../schemas/plugins'
import { findCategoryBySlug } from './categories'
import { resolvePluginReference } from '../../lib/contentReferences'
import {
	type FilterBuilder,
	type NamedTableInfo,
	paginationOptsValidator,
	paginationResultValidator,
} from 'convex/server'
import { v } from 'convex/values'

import type { DataModel, Doc } from '../../_generated/dataModel'
import { components } from '../../_generated/api'
import { type QueryCtx, query } from '../../_generated/server'
import { authComponent } from '../../auth'
import { softwareIdsWithWorkflows } from '../../lib/plugins/workflowTemplates'
import {
	getOrganizationById,
	getOrganizationBySlug,
} from '../../lib/plugins/authorization'
import {
	countPublishedProjectsForSoftware,
	countPublishedProjectsForSoftwareBatch,
} from '../../lib/plugins/aggregates'
import { readPluginDescription } from '../../lib/pluginDescriptions'
import { listingPlatform, platformValidator } from '../../lib/plugins/platform'

// The hub account that owns a personally published plugin; links to
// /user/[username].
const publicCreatorValidator = v.object({
	username: v.string(),
	displayName: v.string(),
	avatarUrl: v.optional(v.string()),
})

async function getPublicCreator(ctx: QueryCtx, userId: string) {
	const user = await authComponent.getAnyUserById(ctx, userId)
	if (!user?.username || user.banned) {
		return null
	}
	return {
		username: user.username,
		displayName: user.displayUsername ?? user.name,
		avatarUrl: user.image ?? undefined,
	}
}

const publicOrganizationValidator = v.object({
	slug: v.string(),
	name: v.string(),
	avatarUrl: v.optional(v.string()),
})


const latestVersionSummaryValidator = v.object({
	version: v.string(),
	publishedAt: v.optional(v.number()),
	verifiedBuild: v.boolean(),
})

export const projectCardValidator = v.object({
	projectId: v.id('plugins'),
	publicId: v.string(),
	slug: v.string(),
	name: v.string(),
	summary: v.string(),
	license: v.optional(v.string()),
	iconUrl: v.optional(v.string()),
	categories: v.array(v.object({ slug: v.string(), name: v.string() })),
	ratingAverage: v.number(),
	ratingCount: v.number(),
	downloadCount: v.number(),
	publishedAt: v.optional(v.number()),
	updatedAt: v.number(),
	// The section the listing is in: /plugins or /mods.
	kind: pluginContentKind,
	platform: platformValidator,
	// Mods: where the latest version runs. Empty for plugins.
	modTargets: v.array(modTargetValidator),
	creator: v.union(publicCreatorValidator, v.null()),
	organization: v.union(publicOrganizationValidator, v.null()),
	latestVersion: v.union(latestVersionSummaryValidator, v.null()),
})

type ProjectCard = typeof projectCardValidator.type

async function hydrateProjectCard(
	ctx: QueryCtx,
	project: Doc<'plugins'>,
): Promise<ProjectCard | null> {
	const [platform, creator, organization, latestVersion, categories, repository] =
		await Promise.all([
			listingPlatform(ctx, project),
			project.ownerType === 'user'
				? getPublicCreator(ctx, project.ownerId)
				: null,
			project.ownerType === 'organization'
				? getOrganizationById(ctx, project.ownerId)
				: null,
			project.latestVersionId
				? ctx.db.get('pluginVersions', project.latestVersionId)
				: null,
			Promise.all(
				(project.categoryIds ?? []).map((id) =>
					ctx.db.get('pluginCategories', id),
				),
			),
			ctx.db.get('githubRepositories', project.repositoryId),
		])

	if (!platform || !repository) {
		return null
	}

	let latestVersionSummary: ProjectCard['latestVersion'] = null
	if (latestVersion?.status === 'published') {
		const release = await ctx.db
			.query('pluginReleases')
			.withIndex('by_version_id', (index) =>
				index.eq('versionId', latestVersion._id),
			)
			.first()
		latestVersionSummary = {
			version: latestVersion.version,
			publishedAt: latestVersion.publishedAt,
			verifiedBuild: release?.traceable === true,
		}
	}

	return {
		projectId: project._id,
		publicId: createPluginDashboardId(repository.githubRepositoryId),
		slug: project.slug,
		name: project.name,
		summary: project.summary,
		license: project.license,
		iconUrl: project.iconUrl,
		categories: categories.flatMap((category) =>
			category?.isActive
				? [{ slug: category.slug, name: category.name }]
				: [],
		),
		ratingAverage: project.ratingAverage,
		ratingCount: project.ratingCount,
		// The stored total, refreshed from the sharded counter.
		downloadCount: project.downloadCount,
		publishedAt: project.publishedAt,
		updatedAt: project.updatedAt,
		kind: pluginKind(project),
		platform,
		modTargets: project.modTargets ?? [],
		creator,
		organization: organization
			? {
					slug: organization.slug,
					name: organization.name,
					avatarUrl: organization.logo ?? undefined,
				}
			: null,
		latestVersion: latestVersionSummary,
	}
}

async function hydrateProjectPage(
	ctx: QueryCtx,
	projects: Array<Doc<'plugins'>>,
) {
	const cards = await Promise.all(
		projects.map((project) => hydrateProjectCard(ctx, project)),
	)
	return cards.filter((card): card is ProjectCard => card !== null)
}

const CATEGORY_SCAN_LIMIT = 500
const MAX_SLUG_FILTERS = 20

const sortValidator = v.union(
	v.literal('relevance'),
	v.literal('latest'),
	v.literal('rating'),
)

/** Distinct slugs from the page URL, capped. */
function cleanSlugs(slugs: string[] | undefined) {
	return [...new Set((slugs ?? []).map((slug) => slug.trim()))]
		.filter(Boolean)
		.slice(0, MAX_SLUG_FILTERS)
}

/** Listings of one section: mods, or plugins (which have no type set). */
function ofKind(
	q: FilterBuilder<NamedTableInfo<DataModel, 'plugins'>>,
	kind: PluginContentKind,
) {
	return kind === 'mods'
		? q.eq(q.field('projectType'), 'mod')
		: q.neq(q.field('projectType'), 'mod')
}

export const explore = query({
	args: {
		paginationOpts: paginationOptsValidator,
		search: v.optional(v.string()),
		// Any of these server software, by slug. Plugins only.
		softwareSlugs: v.optional(v.array(v.string())),
		// Any of these categories, by slug.
		categorySlugs: v.optional(v.array(v.string())),
		sort: sortValidator,
		// The section being listed; plugins when unset.
		kind: v.optional(pluginContentKind),
		// Mods that run on any of these: the game (client) or the server.
		targets: v.optional(v.array(modTargetValidator)),
	},
	returns: paginationResultValidator(projectCardValidator),
	handler: async (ctx, args) => {
		const empty = { page: [], isDone: true, continueCursor: '' }
		const kind = args.kind ?? 'plugins'
		const categorySlugs = cleanSlugs(args.categorySlugs)
		// Mods run on a mod loader, not a server software.
		const softwareSlugs =
			kind === 'plugins' ? cleanSlugs(args.softwareSlugs) : []
		const targets = kind === 'mods' ? [...new Set(args.targets ?? [])] : []
		const categories = (
			await Promise.all(
				categorySlugs.map((slug) => findCategoryBySlug(ctx, slug, kind)),
			)
		).flatMap((category) => (category?.isActive ? [category._id] : []))
		const softwareIds = (
			await Promise.all(
				softwareSlugs.map((slug) =>
					ctx.db
						.query('serverSoftware')
						.withIndex('by_slug', (q) => q.eq('slug', slug))
						.unique(),
				),
			)
		).flatMap((software) => (software ? [software._id] : []))
		// Nothing can match only categories or software that do not exist.
		if (
			(categorySlugs.length > 0 && categories.length === 0) ||
			(softwareSlugs.length > 0 && softwareIds.length === 0)
		) {
			return empty
		}

		// Categories, more than one software, or where a mod runs narrow the
		// newest published listings in memory: they are few, and array
		// membership cannot be indexed.
		if (categories.length > 0 || softwareIds.length > 1 || targets.length > 0) {
			const term = args.search?.trim().toLowerCase()
			const plugins = await ctx.db
				.query('plugins')
				.withIndex('by_visibility_and_status_and_updated_at', (index) =>
					index.eq('visibility', 'public').eq('status', 'published'),
				)
				.order('desc')
				.take(CATEGORY_SCAN_LIMIT)
			const matching = plugins.filter(
				(plugin) =>
					pluginKind(plugin) === kind &&
					(categories.length === 0 ||
						categories.some((id) => plugin.categoryIds?.includes(id))) &&
					(softwareIds.length === 0 ||
						(plugin.softwareId !== undefined &&
							softwareIds.includes(plugin.softwareId))) &&
					(targets.length === 0 ||
						targets.some((target) => plugin.modTargets?.includes(target))) &&
					(!term || plugin.searchText.toLowerCase().includes(term)),
			)
			if (args.sort === 'rating') {
				matching.sort(
					(a, b) => b.ratingAverage - a.ratingAverage,
				)
			}
			return {
				page: await hydrateProjectPage(
					ctx,
					matching.slice(0, args.paginationOpts.numItems),
				),
				isDone: true,
				continueCursor: '',
			}
		}
		const search = args.search?.trim().slice(0, 100)
		const [softwareId] = softwareIds

		if (search) {
			const result = softwareId
				? await ctx.db
						.query('plugins')
						.withSearchIndex('search_search_text', (index) =>
							index
								.search('searchText', search)
								.eq('visibility', 'public')
								.eq('status', 'published')
								.eq('softwareId', softwareId),
						)
						.paginate(args.paginationOpts)
				: await ctx.db
						.query('plugins')
						.withSearchIndex('search_search_text', (index) =>
							index
								.search('searchText', search)
								.eq('visibility', 'public')
								.eq('status', 'published'),
						)
						.filter((q) => ofKind(q, kind))
						.paginate(args.paginationOpts)

			return {
				...result,
				page: await hydrateProjectPage(ctx, result.page),
			}
		}

		if (softwareId) {
			if (args.sort === 'rating') {
				const result = await ctx.db
					.query('plugins')
					.withIndex(
						'by_visibility_and_status_and_software_id_and_rating_average',
						(index) =>
							index
								.eq('visibility', 'public')
								.eq('status', 'published')
								.eq('softwareId', softwareId),
					)
					.order('desc')
					.paginate(args.paginationOpts)
				return {
					...result,
					page: await hydrateProjectPage(ctx, result.page),
				}
			}
			const result = await ctx.db
				.query('plugins')
				.withIndex(
					'by_visibility_and_status_and_software_id_and_updated_at',
					(index) =>
						index
							.eq('visibility', 'public')
							.eq('status', 'published')
							.eq('softwareId', softwareId),
				)
				.order('desc')
				.paginate(args.paginationOpts)
			return {
				...result,
				page: await hydrateProjectPage(ctx, result.page),
			}
		}

		if (args.sort === 'rating') {
			const result = await ctx.db
				.query('plugins')
				.withIndex(
					'by_visibility_and_status_and_rating_average',
					(index) =>
						index
							.eq('visibility', 'public')
							.eq('status', 'published'),
				)
				.order('desc')
				.filter((q) => ofKind(q, kind))
				.paginate(args.paginationOpts)
			return {
				...result,
				page: await hydrateProjectPage(ctx, result.page),
			}
		}
		const result = await ctx.db
			.query('plugins')
			.withIndex('by_visibility_and_status_and_updated_at', (index) =>
				index.eq('visibility', 'public').eq('status', 'published'),
			)
			.order('desc')
			.filter((q) => ofKind(q, kind))
			.paginate(args.paginationOpts)
		return { ...result, page: await hydrateProjectPage(ctx, result.page) }
	},
})

const softwareDirectoryItemValidator = v.object({
	slug: v.string(),
	name: v.string(),
	description: v.string(),
	logoUrl: v.optional(v.string()),
	// Whether plugins can be published for this software (it has a workflow).
	supportsPlugins: v.boolean(),
	websiteUrl: v.optional(v.string()),
	repositoryUrl: v.optional(v.string()),
	projectCount: v.number(),
})

export const listSoftware = query({
	args: {},
	returns: v.array(softwareDirectoryItemValidator),
	handler: async (ctx) => {
		const software = await ctx.db
			.query('serverSoftware')
			.withIndex('by_enabled_and_sortOrder', (index) =>
				index.eq('enabled', true),
			)
			.take(50)

		const [projectCounts, withWorkflows] = await Promise.all([
			countPublishedProjectsForSoftwareBatch(
				ctx,
				software.map((item) => item._id),
			),
			softwareIdsWithWorkflows(ctx),
		])
		return software.map((item, index) => ({
			slug: item.slug,
			name: item.name,
			description: item.description,
			logoUrl: item.logoUrl,
			supportsPlugins: withWorkflows.has(item._id),
			websiteUrl: item.websiteUrl,
			repositoryUrl: item.repositoryUrl,
			projectCount: projectCounts[index] ?? 0,
		}))
	},
})

export const getSoftware = query({
	args: { slug: v.string() },
	returns: v.union(
		v.object({
			software: softwareDirectoryItemValidator,
			projects: v.array(projectCardValidator),
		}),
		v.null(),
	),
	handler: async (ctx, args) => {
		const software = await ctx.db
			.query('serverSoftware')
			.withIndex('by_slug', (index) => index.eq('slug', args.slug))
			.unique()
		if (!software?.enabled) {
			return null
		}
		const [projects, projectCount, withWorkflows] = await Promise.all([
			ctx.db
				.query('plugins')
				.withIndex(
					'by_visibility_and_status_and_software_id_and_updated_at',
					(index) =>
						index
							.eq('visibility', 'public')
							.eq('status', 'published')
							.eq('softwareId', software._id),
				)
				.order('desc')
				.take(24),
			countPublishedProjectsForSoftware(ctx, software._id),
			softwareIdsWithWorkflows(ctx),
		])
		return {
			software: {
				slug: software.slug,
				name: software.name,
				description: software.description,
				logoUrl: software.logoUrl,
				supportsPlugins: withWorkflows.has(software._id),
				websiteUrl: software.websiteUrl,
				repositoryUrl: software.repositoryUrl,
				projectCount,
			},
			projects: await hydrateProjectPage(ctx, projects),
		}
	},
})

const publicAssetValidator = v.object({
	name: v.string(),
	size: v.number(),
	sha256: v.optional(v.string()),
})

// A mod's game or server build, when it has been published to the CDN.
const publicFileValidator = v.object({
	target: modTargetValidator,
	name: v.string(),
	size: v.number(),
	sha256: v.string(),
})

const publicBuildValidator = v.object({
	workflowRunId: v.number(),
	logsUrl: v.string(),
	commitSha: v.string(),
	branch: v.optional(v.string()),
	conclusion: v.optional(v.string()),
})

const publicReleaseValidator = v.object({
	commitSha: v.string(),
	// The build ran the unmodified managed workflow ("Traceable build").
	verifiedBuild: v.boolean(),
	asset: v.union(publicAssetValidator, v.null()),
	files: v.array(publicFileValidator),
	build: v.union(publicBuildValidator, v.null()),
	githubReleaseUrl: v.optional(v.string()),
})

const publicVersionValidator = v.object({
	version: v.string(),
	normalizedVersion: v.string(),
	changelog: v.optional(v.string()),
	minecraftVersion: v.optional(v.string()),
	publishedAt: v.optional(v.number()),
	release: v.union(publicReleaseValidator, v.null()),
})

export const getProject = query({
	args: { slug: v.string() },
	returns: v.union(
		v.object({
			project: projectCardValidator,
			description: v.optional(v.string()),
			licenseCustom: v.optional(v.string()),
			repository: v.object({
				fullName: v.string(),
				htmlUrl: v.string(),
				defaultBranch: v.string(),
			}),
			links: v.object({
				website: v.optional(v.string()),
				wiki: v.optional(v.string()),
				discord: v.optional(v.string()),
				issues: v.optional(v.string()),
				donation: v.optional(v.string()),
			}),
			versions: v.array(publicVersionValidator),
		}),
		v.null(),
	),
	handler: async (ctx, args) => {
		const project = await resolvePluginReference(ctx, args.slug)
		if (
			project?.visibility !== 'public' ||
			project.status !== 'published'
		) {
			return null
		}
		const [card, repository, versions] = await Promise.all([
			hydrateProjectCard(ctx, project),
			ctx.db.get('githubRepositories', project.repositoryId),
			ctx.db
				.query('pluginVersions')
				.withIndex('by_project_id_and_status', (index) =>
					index
						.eq('projectId', project._id)
						.eq('status', 'published'),
				)
				.order('desc')
				.take(50),
		])
		// Files are served from the CDN, so a plugin stays up when the GitHub
		// App loses access to its repository.
		if (!card || !repository) {
			return null
		}

		const publicVersions = await Promise.all(
			versions.map(async (version) => {
				const release = await ctx.db
					.query('pluginReleases')
					.withIndex('by_version_id', (index) =>
						index.eq('versionId', version._id),
					)
					.first()
				const published =
					release?.status === 'published' ? release : null
				const build = published
					? await ctx.db.get('pluginBuilds', published.buildId)
					: null
				return {
					version: version.version,
					normalizedVersion: version.normalizedVersion,
					// Markdown; the page renders it without raw HTML.
					changelog: version.changelog,
					minecraftVersion: version.minecraftVersion,
					publishedAt: version.publishedAt,
					release: published
						? {
								commitSha: published.commitSha,
								verifiedBuild: published.traceable,
								asset:
									published.cdnKey &&
									published.fileName &&
									published.size !== undefined
										? {
												name: published.fileName,
												size: published.size,
												sha256: published.sha256,
											}
										: null,
								files: (published.files ?? []).flatMap((file) =>
									file.cdnKey
										? [
												{
													target: file.target,
													name: file.fileName,
													size: file.size,
													sha256: file.sha256,
												},
											]
										: [],
								),
								build: build
									? {
											workflowRunId: build.workflowRunId,
											logsUrl: build.logsUrl,
											commitSha: build.commitSha,
											branch: build.branch,
											conclusion: build.conclusion,
										}
									: null,
								...(published.githubReleaseStatus === 'created' &&
								published.githubReleaseUrl
									? { githubReleaseUrl: published.githubReleaseUrl }
									: {}),
							}
						: null,
				}
			}),
		)

		return {
			project: card,
			description: await readPluginDescription(ctx, project),
			licenseCustom: project.licenseCustom,
			repository: {
				fullName: repository.fullName,
				htmlUrl: repository.htmlUrl,
				defaultBranch: repository.defaultBranch,
			},
			links: {
				website: project.websiteUrl,
				wiki: project.wikiUrl,
				discord: project.discordUrl,
				issues: project.issuesUrl,
				donation: project.donationUrl,
			},
			versions: publicVersions,
		}
	},
})

const ownerPluginsValidator = v.union(
	v.object({
		projects: v.array(projectCardValidator),
	}),
	v.null(),
)

async function listOwnerPlugins(
	ctx: QueryCtx,
	ownerType: 'user' | 'organization',
	ownerId: string,
) {
	const projects = await ctx.db
		.query('plugins')
		.withIndex(
			'by_owner_type_and_owner_id_and_visibility_and_status',
			(index) =>
				index
					.eq('ownerType', ownerType)
					.eq('ownerId', ownerId)
					.eq('visibility', 'public')
					.eq('status', 'published'),
		)
		.order('desc')
		.take(100)
	return { projects: await hydrateProjectPage(ctx, projects) }
}

/** Public plugins a user published personally, for their profile page. */
export const listByUsername = query({
	args: { username: v.string() },
	returns: ownerPluginsValidator,
	handler: async (ctx, args) => {
		const user = (await ctx.runQuery(
			components.betterAuth.adapter.findOne,
			{
				model: 'user',
				where: [{ field: 'username', value: args.username.trim() }],
			},
		)) as { _id: string; banned?: boolean | null } | null
		if (!user || user.banned) {
			return null
		}
		return await listOwnerPlugins(ctx, 'user', user._id)
	},
})

/** Public plugins an organization published, for its page. */
export const listByOrganizationSlug = query({
	args: { slug: v.string() },
	returns: ownerPluginsValidator,
	handler: async (ctx, args) => {
		const organization = await getOrganizationBySlug(ctx, args.slug)
		if (!organization) {
			return null
		}
		return await listOwnerPlugins(ctx, 'organization', organization._id)
	},
})

export const sitemapEntries = query({
	args: {},
	returns: v.array(
		v.object({
			slug: v.string(),
			kind: pluginContentKind,
			updatedAt: v.number(),
		}),
	),
	handler: async (ctx) => {
		const projects = await ctx.db
			.query('plugins')
			.withIndex('by_visibility_and_status', (index) =>
				index.eq('visibility', 'public').eq('status', 'published'),
			)
			.take(1_000)
		const entries = await Promise.all(projects.map(async (item) => {
			const repository = await ctx.db.get('githubRepositories', item.repositoryId)
			return repository ? { slug: createPluginDashboardId(repository.githubRepositoryId), kind: pluginKind(item), updatedAt: item.updatedAt } : null
		}))
		return entries.flatMap(entry => entry ? [entry] : [])
	},
})
