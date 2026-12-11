import { v } from 'convex/values'

import { pluginKind } from '../../../lib/plugins/plugin-href'
import type { Doc } from '../../_generated/dataModel'
import type { QueryCtx } from '../../_generated/server'

/**
 * What a listing is built for: a plugin's server software, or a mod's mod
 * loader. They are different things (a loader is not server software), so
 * the type says which one it is. Software has a page at /software/[slug]; a
 * loader links to its own website.
 */
export const platformValidator = v.object({
	type: v.union(v.literal('software'), v.literal('loader')),
	slug: v.string(),
	name: v.string(),
	websiteUrl: v.optional(v.string()),
	logoUrl: v.optional(v.string()),
})

export type ListingPlatform = typeof platformValidator.type

export async function listingPlatform(
	ctx: QueryCtx,
	project: Pick<Doc<'plugins'>, 'projectType' | 'softwareId' | 'loaderId'>,
): Promise<ListingPlatform | null> {
	if (pluginKind(project) === 'mods') {
		const loader = project.loaderId
			? await ctx.db.get('modLoaders', project.loaderId)
			: null
		return loader
			? {
					type: 'loader',
					slug: loader.slug,
					name: loader.name,
					websiteUrl: loader.websiteUrl,
					logoUrl: loader.logoUrl,
				}
			: null
	}
	const software = project.softwareId
		? await ctx.db.get('serverSoftware', project.softwareId)
		: null
	return software
		? {
				type: 'software',
				slug: software.slug,
				name: software.name,
				logoUrl: software.logoUrl,
			}
		: null
}

/** "Server software" or "Mod loader", for labels. */
export function platformLabel(type: ListingPlatform['type']) {
	return type === 'loader' ? 'Mod loader' : 'Server software'
}
