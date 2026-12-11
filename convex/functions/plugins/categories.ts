import { ConvexError, v } from 'convex/values'

import type { PluginContentKind } from '../../../lib/plugins/plugin-href'
import type { Doc } from '../../_generated/dataModel'
import {
	type MutationCtx,
	query,
	type QueryCtx,
} from '../../_generated/server'
import { recordAdminAction } from '../../lib/audit'
import { adminMutation, adminQuery } from '../../lib/functions'
import { pluginContentKind } from '../../schemas/plugins'

/**
 * Plugin and mod categories, managed by admins next to server and project
 * categories (/admin/categories). Each set is separate: a mod picks from mod
 * categories only. Developers pick them in their listing's settings
 * (publishing/model:saveCategories); listings filter by them.
 */

const NAME_MAX = 40
const DESCRIPTION_MAX = 200
// Plugins are few for now; counting by scanning is cheaper than counters.
const COUNT_SCAN_LIMIT = 2000

function slugFor(name: string) {
	return name
		.toLowerCase()
		.replace(/[^a-z0-9]+/g, '-')
		.replace(/(^-|-$)/g, '')
}

function validated(name: string, description: string | undefined) {
	const trimmed = name.trim()
	if (trimmed.length < 2 || trimmed.length > NAME_MAX) {
		throw new ConvexError(`Names must be between 2 and ${NAME_MAX} characters`)
	}
	const slug = slugFor(trimmed)
	if (!slug) {
		throw new ConvexError('Names must contain letters or numbers')
	}
	const text = description?.trim() || undefined
	if (text && text.length > DESCRIPTION_MAX) {
		throw new ConvexError(
			`Descriptions must be at most ${DESCRIPTION_MAX} characters`,
		)
	}
	return { name: trimmed, slug, description: text }
}

const publicCategoryValidator = v.object({
	_id: v.id('pluginCategories'),
	name: v.string(),
	slug: v.string(),
	description: v.optional(v.string()),
})

/** Categories made before mods existed have no kind and are plugin ones. */
export function categoryKind(
	category: Pick<Doc<'pluginCategories'>, 'kind'>,
): PluginContentKind {
	return category.kind ?? 'plugins'
}

/** The category with this slug in one set (plugins or mods). */
export async function findCategoryBySlug(
	ctx: QueryCtx | MutationCtx,
	slug: string,
	kind: PluginContentKind,
) {
	const matches = await ctx.db
		.query('pluginCategories')
		.withIndex('by_slug', (q) => q.eq('slug', slug))
		.take(10)
	return matches.find((category) => categoryKind(category) === kind) ?? null
}

function toPublic(category: Doc<'pluginCategories'>) {
	return {
		_id: category._id,
		name: category.name,
		slug: category.slug,
		description: category.description,
	}
}

/** Active categories of one set in display order. */
export async function listActiveCategories(
	ctx: QueryCtx,
	kind: PluginContentKind = 'plugins',
) {
	const active = await ctx.db
		.query('pluginCategories')
		.withIndex('by_is_active_and_sort_order', (q) => q.eq('isActive', true))
		.take(200)
	return active.filter((category) => categoryKind(category) === kind)
}

/** Plugin categories, or mod categories with `kind: 'mods'`. */
export const list = query({
	args: { kind: v.optional(pluginContentKind) },
	returns: v.array(publicCategoryValidator),
	handler: async (ctx, args) =>
		(await listActiveCategories(ctx, args.kind)).map(toPublic),
})

export const listAdmin = adminQuery({
	args: {},
	handler: async (ctx) => {
		const [categories, plugins] = await Promise.all([
			ctx.db.query('pluginCategories').withIndex('by_sort_order').take(200),
			ctx.db.query('plugins').take(COUNT_SCAN_LIMIT),
		])
		return categories.map((category) => {
			const using = plugins.filter((plugin) =>
				plugin.categoryIds?.includes(category._id),
			)
			return {
				...category,
				kind: categoryKind(category),
				pluginCount: using.length,
				publishedPluginCount: using.filter(
					(plugin) => plugin.status === 'published',
				).length,
			}
		})
	},
})

export const create = adminMutation({
	args: {
		kind: v.optional(pluginContentKind),
		name: v.string(),
		description: v.optional(v.string()),
		icon: v.optional(v.string()),
		color: v.optional(v.string()),
		sortOrder: v.optional(v.number()),
	},
	returns: v.id('pluginCategories'),
	handler: async (ctx, args) => {
		const kind = args.kind ?? 'plugins'
		const fields = validated(args.name, args.description)
		if (await findCategoryBySlug(ctx, fields.slug, kind)) {
			throw new ConvexError('A category with this name already exists')
		}
		const now = Date.now()
		const id = await ctx.db.insert('pluginCategories', {
			kind,
			...fields,
			icon: args.icon?.trim() || undefined,
			color: args.color?.trim() || undefined,
			sortOrder: args.sortOrder ?? now,
			isActive: true,
			createdAt: now,
			updatedAt: now,
		})
		await recordAdminAction(ctx, ctx.admin._id, {
			action: 'pluginCategory.create',
			targetType: 'pluginCategory',
			targetId: id,
			targetLabel: fields.name,
		})
		return id
	},
})

export const update = adminMutation({
	args: {
		id: v.id('pluginCategories'),
		name: v.optional(v.string()),
		description: v.optional(v.string()),
		icon: v.optional(v.string()),
		color: v.optional(v.string()),
		sortOrder: v.optional(v.number()),
		isActive: v.optional(v.boolean()),
	},
	returns: v.id('pluginCategories'),
	handler: async (ctx, args) => {
		const category = await ctx.db.get('pluginCategories', args.id)
		if (!category) {
			throw new ConvexError('Category not found')
		}
		const fields = validated(
			args.name ?? category.name,
			args.description ?? category.description,
		)
		if (
			fields.slug !== category.slug &&
			(await findCategoryBySlug(ctx, fields.slug, categoryKind(category)))
		) {
			throw new ConvexError('A category with this name already exists')
		}
		await ctx.db.patch('pluginCategories', category._id, {
			...fields,
			// The admin form always sends both; empty clears them.
			icon: args.icon?.trim() || undefined,
			color: args.color?.trim() || undefined,
			...(args.sortOrder !== undefined ? { sortOrder: args.sortOrder } : {}),
			...(args.isActive !== undefined ? { isActive: args.isActive } : {}),
			updatedAt: Date.now(),
		})
		await recordAdminAction(ctx, ctx.admin._id, {
			action: 'pluginCategory.update',
			targetType: 'pluginCategory',
			targetId: category._id,
			targetLabel: fields.name,
		})
		return category._id
	},
})

export const remove = adminMutation({
	args: { id: v.id('pluginCategories') },
	returns: v.null(),
	handler: async (ctx, args) => {
		const category = await ctx.db.get('pluginCategories', args.id)
		if (!category) {
			return null
		}
		const plugins = await ctx.db.query('plugins').take(COUNT_SCAN_LIMIT)
		const usage = plugins.filter((plugin) =>
			plugin.categoryIds?.includes(category._id),
		).length
		if (usage > 0) {
			throw new ConvexError(
				`Cannot delete category: ${usage} listings are using it. Deactivate it instead.`,
			)
		}
		await ctx.db.delete('pluginCategories', category._id)
		await recordAdminAction(ctx, ctx.admin._id, {
			action: 'pluginCategory.remove',
			targetType: 'pluginCategory',
			targetId: category._id,
			targetLabel: category.name,
		})
		return null
	},
})
