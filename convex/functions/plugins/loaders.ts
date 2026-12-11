import { ConvexError, v } from 'convex/values'

import { internal } from '../../_generated/api'
import type { Id } from '../../_generated/dataModel'
import {
	action,
	internalMutation,
	type MutationCtx,
	query,
} from '../../_generated/server'
import { recordAdminAction } from '../../lib/audit'
import { assertOptionalHttpUrl } from '../../lib/contentValidation'
import { adminMutation, adminQuery } from '../../lib/functions'
import { validateImageObjectMetadata } from '../../lib/media'
import { getUserByTokenIdentifier, isStaff } from '../../lib/plugins/access'
import { countPublishedProjectsForSoftwareBatch } from '../../lib/plugins/aggregates'
import {
	getCdnObjectKey,
	getCdnObjectUrl,
	r2,
	syncCdnObjectMetadata,
} from '../../lib/r2'
import {
	buildModLoaderLogoR2ObjectKey,
	isModLoaderLogoR2Key,
} from '../../lib/r2Keys'
import { enforceRateLimit } from '../../lib/rateLimits'
import { modTargetValidator } from '../../schemas/plugins'

/**
 * Mod loaders (LeviLamina, ...), managed by admins at /admin/mod-loaders.
 * A loader is what a mod is built for, the way a plugin is built for a server
 * software, but it is not server software: servers never pick a loader.
 * BedrockNexus never hosts a loader; players get it from its website.
 */

const SLUG_PATTERN = /^[a-z0-9]+(?:-[a-z0-9]+)*$/
const NAME_MAX = 50
const SLUG_MAX = 40
const DESCRIPTION_MAX = 300
const LOADER_LIMIT = 50

const loaderFields = {
	name: v.string(),
	slug: v.string(),
	description: v.string(),
	websiteUrl: v.string(),
	repositoryUrl: v.optional(v.string()),
	targets: v.array(modTargetValidator),
	enabled: v.boolean(),
	sortOrder: v.number(),
}

function validateLoader(fields: {
	name: string
	slug: string
	description: string
	websiteUrl: string
	repositoryUrl?: string
	targets: Array<'client' | 'server'>
}) {
	const name = fields.name.trim()
	if (name.length < 2 || name.length > NAME_MAX) {
		throw new ConvexError(`Name must be between 2 and ${NAME_MAX} characters`)
	}
	if (fields.slug.length > SLUG_MAX || !SLUG_PATTERN.test(fields.slug)) {
		throw new ConvexError(
			'Slug may only contain lowercase letters, numbers, and single hyphens',
		)
	}
	if (fields.description.trim().length > DESCRIPTION_MAX) {
		throw new ConvexError(
			`Description must be at most ${DESCRIPTION_MAX} characters`,
		)
	}
	const websiteUrl = fields.websiteUrl.trim()
	if (!websiteUrl) {
		throw new ConvexError(
			'Add the loader’s website: players download it from there.',
		)
	}
	assertOptionalHttpUrl('Website', websiteUrl)
	assertOptionalHttpUrl('Source code link', fields.repositoryUrl)
	const targets = [...new Set(fields.targets)]
	if (targets.length === 0) {
		throw new ConvexError(
			'Pick where its mods run: the game, the server, or both.',
		)
	}
	return {
		name,
		slug: fields.slug,
		description: fields.description.trim(),
		websiteUrl,
		repositoryUrl: fields.repositoryUrl?.trim() || undefined,
		targets: (['client', 'server'] as const).filter((target) =>
			targets.includes(target),
		),
	}
}

const publicLoaderValidator = v.object({
	slug: v.string(),
	name: v.string(),
	description: v.string(),
	websiteUrl: v.string(),
	repositoryUrl: v.optional(v.string()),
	logoUrl: v.optional(v.string()),
	targets: v.array(modTargetValidator),
	modCount: v.number(),
})

/** Enabled loaders in display order, with how many mods each has. */
export const list = query({
	args: {},
	returns: v.array(publicLoaderValidator),
	handler: async (ctx) => {
		const loaders = await ctx.db
			.query('modLoaders')
			.withIndex('by_enabled_and_sortOrder', (q) => q.eq('enabled', true))
			.take(LOADER_LIMIT)
		const counts = await countPublishedProjectsForSoftwareBatch(
			ctx,
			loaders.map((loader) => loader._id),
		)
		return loaders.map((loader, index) => ({
			slug: loader.slug,
			name: loader.name,
			description: loader.description,
			websiteUrl: loader.websiteUrl,
			repositoryUrl: loader.repositoryUrl,
			logoUrl: loader.logoUrl,
			targets: loader.targets,
			modCount: counts[index] ?? 0,
		}))
	},
})

/** Every loader with how many mods use it, for the admin page. */
export const listAdmin = adminQuery({
	args: {},
	returns: v.array(
		v.object({
			_id: v.id('modLoaders'),
			...loaderFields,
			logoUrl: v.optional(v.string()),
			modCount: v.number(),
		}),
	),
	handler: async (ctx) => {
		const loaders = await ctx.db.query('modLoaders').take(LOADER_LIMIT)
		const rows = await Promise.all(
			loaders.map(async (loader) => {
				const mods = await ctx.db
					.query('plugins')
					.withIndex('by_loader_id', (q) => q.eq('loaderId', loader._id))
					.take(1_000)
				return {
					_id: loader._id,
					name: loader.name,
					slug: loader.slug,
					description: loader.description,
					websiteUrl: loader.websiteUrl,
					repositoryUrl: loader.repositoryUrl,
					logoUrl: loader.logoUrl,
					targets: loader.targets,
					enabled: loader.enabled,
					sortOrder: loader.sortOrder,
					modCount: mods.length,
				}
			}),
		)
		return rows.sort(
			(a, b) => a.sortOrder - b.sortOrder || a.name.localeCompare(b.name),
		)
	},
})

export const create = adminMutation({
	args: loaderFields,
	returns: v.id('modLoaders'),
	handler: async (ctx, args) => {
		const fields = validateLoader(args)
		const existing = await ctx.db
			.query('modLoaders')
			.withIndex('by_slug', (q) => q.eq('slug', fields.slug))
			.unique()
		if (existing) {
			throw new ConvexError('A mod loader with this slug already exists')
		}
		const now = Date.now()
		const id = await ctx.db.insert('modLoaders', {
			...fields,
			enabled: args.enabled,
			sortOrder: args.sortOrder,
			createdAt: now,
			updatedAt: now,
		})
		await recordAdminAction(ctx, ctx.admin._id, {
			action: 'modLoader.create',
			targetType: 'modLoader',
			targetId: id,
			targetLabel: fields.name,
		})
		return id
	},
})

/**
 * Mods and workflow templates refer to a loader by id, so changing its slug
 * only changes its filter value.
 */
export const update = adminMutation({
	args: { id: v.id('modLoaders'), ...loaderFields },
	returns: v.id('modLoaders'),
	handler: async (ctx, args) => {
		const loader = await ctx.db.get('modLoaders', args.id)
		if (!loader) {
			throw new ConvexError('Mod loader not found')
		}
		const fields = validateLoader(args)
		if (fields.slug !== loader.slug) {
			const taken = await ctx.db
				.query('modLoaders')
				.withIndex('by_slug', (q) => q.eq('slug', fields.slug))
				.unique()
			if (taken) {
				throw new ConvexError('A mod loader with this slug already exists')
			}
		}
		await ctx.db.patch('modLoaders', args.id, {
			...fields,
			enabled: args.enabled,
			sortOrder: args.sortOrder,
			updatedAt: Date.now(),
		})
		await recordAdminAction(ctx, ctx.admin._id, {
			action: 'modLoader.update',
			targetType: 'modLoader',
			targetId: args.id,
			targetLabel: fields.name,
			changes: {
				name: fields.name === loader.name ? undefined : fields.name,
				slug: fields.slug === loader.slug ? undefined : fields.slug,
				enabled: args.enabled === loader.enabled ? undefined : args.enabled,
				targets:
					fields.targets.join(',') === loader.targets.join(',')
						? undefined
						: fields.targets.join(', '),
			},
		})
		return args.id
	},
})

/** Only a loader no mod or workflow uses can be deleted; disable it instead. */
export const remove = adminMutation({
	args: { id: v.id('modLoaders') },
	returns: v.null(),
	handler: async (ctx, args) => {
		const loader = await ctx.db.get('modLoaders', args.id)
		if (!loader) {
			throw new ConvexError('Mod loader not found')
		}
		const [mod, workflow] = await Promise.all([
			ctx.db
				.query('plugins')
				.withIndex('by_loader_id', (q) => q.eq('loaderId', args.id))
				.first(),
			ctx.db
				.query('pluginWorkflowTemplates')
				.withIndex('by_loaderId', (q) => q.eq('loaderId', args.id))
				.first(),
		])
		if (mod || workflow) {
			throw new ConvexError(
				'Mods or workflows use this loader. Disable it instead.',
			)
		}
		await ctx.db.delete('modLoaders', args.id)
		if (loader.logoUrl) {
			await deleteLogo(ctx, loader._id, loader.logoUrl)
		}
		await recordAdminAction(ctx, ctx.admin._id, {
			action: 'modLoader.delete',
			targetType: 'modLoader',
			targetId: args.id,
			targetLabel: loader.name,
		})
		return null
	},
})

// =============================================================================
// LOGOS (same flow as server software logos)
// =============================================================================

// The browser resizes logos to 256px before uploading; this is generous.
const MAX_LOGO_SIZE = 1024 * 1024

async function deleteLogo(
	ctx: MutationCtx,
	loaderId: Id<'modLoaders'>,
	logoUrl: string,
) {
	const key = getCdnObjectKey(logoUrl)
	if (key && isModLoaderLogoR2Key(key, loaderId)) {
		await r2.deleteObject(ctx, key)
	}
}

export const generateLogoUploadUrl = adminMutation({
	args: { id: v.id('modLoaders'), fileName: v.string() },
	returns: v.object({ key: v.string(), url: v.string() }),
	handler: async (ctx, args) => {
		await enforceRateLimit(
			ctx,
			'uploadUrl',
			ctx.admin._id,
			'Too many upload requests. Please wait before uploading again.',
		)
		if (!(await ctx.db.get('modLoaders', args.id))) {
			throw new ConvexError('Mod loader not found')
		}
		return await r2.generateUploadUrl(
			buildModLoaderLogoR2ObjectKey({
				loaderId: args.id,
				assetId: crypto.randomUUID(),
				fileName: args.fileName,
			}),
		)
	},
})

/** Checks an uploaded logo and saves it, replacing the old one. */
export const confirmLogoUpload = action({
	args: { id: v.id('modLoaders'), key: v.string() },
	returns: v.string(),
	handler: async (ctx, args): Promise<string> => {
		const identity = await ctx.auth.getUserIdentity()
		if (!identity) {
			throw new ConvexError('You must be signed in')
		}
		if (!isModLoaderLogoR2Key(args.key, args.id)) {
			throw new ConvexError('Upload the logo before saving it')
		}
		const url = getCdnObjectUrl(args.key)
		if (!url) {
			throw new Error('R2_CDN_PUBLIC_URL is not configured')
		}
		await syncCdnObjectMetadata(ctx, args.key)
		await validateImageObjectMetadata(ctx, args.key, MAX_LOGO_SIZE)
		await ctx.runMutation(internal.functions.plugins.loaders.setLogo, {
			tokenIdentifier: identity.tokenIdentifier,
			id: args.id,
			logoUrl: url,
		})
		return url
	},
})

export const setLogo = internalMutation({
	args: {
		tokenIdentifier: v.string(),
		id: v.id('modLoaders'),
		logoUrl: v.string(),
	},
	returns: v.null(),
	handler: async (ctx, args) => {
		const user = await getUserByTokenIdentifier(ctx, args.tokenIdentifier)
		if (!isStaff(user)) {
			throw new ConvexError('Admin role required')
		}
		const loader = await ctx.db.get('modLoaders', args.id)
		if (!loader) {
			throw new ConvexError('Mod loader not found')
		}
		await ctx.db.patch('modLoaders', loader._id, {
			logoUrl: args.logoUrl,
			updatedAt: Date.now(),
		})
		if (loader.logoUrl && loader.logoUrl !== args.logoUrl) {
			await deleteLogo(ctx, loader._id, loader.logoUrl)
		}
		await recordAdminAction(ctx, user._id, {
			action: 'modLoader.logo',
			targetType: 'modLoader',
			targetId: loader._id,
			targetLabel: loader.name,
		})
		return null
	},
})

export const removeLogo = adminMutation({
	args: { id: v.id('modLoaders') },
	returns: v.null(),
	handler: async (ctx, args) => {
		const loader = await ctx.db.get('modLoaders', args.id)
		if (!loader?.logoUrl) {
			return null
		}
		await ctx.db.patch('modLoaders', loader._id, {
			logoUrl: undefined,
			updatedAt: Date.now(),
		})
		await deleteLogo(ctx, loader._id, loader.logoUrl)
		return null
	},
})
