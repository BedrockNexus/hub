import { ConvexError, v } from 'convex/values'
import { compareGameVersions } from '../../../lib/game-version-standing'
import { internal } from '../../_generated/api'
import {
	internalAction,
	internalMutation,
	query,
} from '../../_generated/server'
import { adminMutation, adminQuery } from '../../lib/functions'
import { logEvent } from '../../lib/redact'

/**
 * New Bedrock releases are added automatically once a day from the community
 * GdkLinks archive, the same list the launcher installs versions from. Admins
 * can still add, hide or delete versions by hand on /admin/game-versions.
 */
const RELEASE_LIST_URL =
	'https://raw.githubusercontent.com/MinecraftBedrockArchiver/GdkLinks/refs/heads/master/urls.min.json'
const ARCHIVE_VERSION = /^(\d+)\.(\d+)\.(\d+)\.\d+$/

/**
 * The feature release each archived build belongs to, as `1.x.y`: hotfixes
 * fold into their release (1.26.62.1 and 1.26.65.1 are both 1.26.60).
 * Previews are not listed, so they never show up here.
 */
export function featureReleases(archiveVersions: readonly string[]) {
	const releases = new Set<string>()
	for (const version of archiveVersions) {
		const match = ARCHIVE_VERSION.exec(version.trim())
		if (!match) {
			continue
		}
		const patch = Math.floor(Number(match[3]) / 10) * 10
		releases.add(`${Number(match[1])}.${Number(match[2])}.${patch}`)
	}
	return [...releases].sort(compareGameVersions)
}

// =============================================================================
// QUERIES
// =============================================================================

/**
 * List all active game versions (public — used in version pickers)
 */
export const listActive = query({
	args: {},
	handler: async (ctx) => {
		return await ctx.db
			.query('gameVersions')
			.withIndex('by_active', (q) => q.eq('isActive', true))
			.collect()
	},
})

/**
 * List all game versions including inactive (admin only)
 */
export const listAll = adminQuery({
	args: {},
	handler: async (ctx) => {
		return await ctx.db.query('gameVersions').order('desc').collect()
	},
})

// =============================================================================
// MUTATIONS
// =============================================================================

/**
 * Add a new game version (admin only)
 */
export const create = adminMutation({
	args: {
		version: v.string(),
	},
	handler: async (ctx, args) => {
		const version = args.version.trim()
		if (!version) throw new ConvexError('Version is required')

		// Prevent duplicates
		const existing = await ctx.db
			.query('gameVersions')
			.withIndex('by_version', (q) => q.eq('version', version))
			.unique()
		if (existing) throw new ConvexError(`Version ${version} already exists`)

		return await ctx.db.insert('gameVersions', {
			version,
			isActive: true,
			createdAt: Date.now(),
		})
	},
})

/**
 * Toggle active status of a game version (admin only)
 */
export const toggleActive = adminMutation({
	args: {
		id: v.id('gameVersions'),
	},
	handler: async (ctx, args) => {
		const gv = await ctx.db.get(args.id)
		if (!gv) throw new ConvexError('Game version not found')

		await ctx.db.patch(args.id, { isActive: !gv.isActive })
	},
})

/**
 * Delete a game version (admin only)
 */
export const remove = adminMutation({
	args: {
		id: v.id('gameVersions'),
	},
	handler: async (ctx, args) => {
		await ctx.db.delete(args.id)
	},
})

// =============================================================================
// AUTOMATIC SYNC
// =============================================================================

/**
 * Adds the releases newer than the newest one already listed, so versions an
 * admin deleted on purpose don't come back. With none listed, adds them all.
 */
export const addNewReleases = internalMutation({
	args: { versions: v.array(v.string()) },
	returns: v.array(v.string()),
	handler: async (ctx, args) => {
		const existing = await ctx.db.query('gameVersions').take(500)
		const newest = existing.reduce<string | null>(
			(top, item) =>
				top === null || compareGameVersions(item.version, top) > 0
					? item.version
					: top,
			null,
		)
		const added: string[] = []
		for (const version of args.versions) {
			const known = existing.some(
				(item) => compareGameVersions(item.version, version) === 0,
			)
			if (
				known ||
				(newest !== null && compareGameVersions(version, newest) <= 0)
			) {
				continue
			}
			await ctx.db.insert('gameVersions', {
				version,
				isActive: true,
				createdAt: Date.now(),
			})
			added.push(version)
		}
		return added
	},
})

/** Daily (crons.ts): reads the release list and adds new releases. */
export const syncFromArchive = internalAction({
	args: {},
	returns: v.null(),
	handler: async (ctx) => {
		let list: { release?: Record<string, unknown> }
		try {
			const response = await fetch(RELEASE_LIST_URL, {
				signal: AbortSignal.timeout(15_000),
			})
			if (!response.ok) {
				throw new Error(`HTTP ${response.status}`)
			}
			list = (await response.json()) as typeof list
		} catch (error) {
			logEvent('warn', 'game_version_sync_failed', { error })
			return null
		}
		const versions = featureReleases(Object.keys(list.release ?? {}))
		if (versions.length === 0) {
			logEvent('warn', 'game_version_sync_empty', {})
			return null
		}
		const added = await ctx.runMutation(
			internal.functions.site.gameVersions.addNewReleases,
			{ versions },
		)
		if (added.length > 0) {
			logEvent('info', 'game_versions_added', { versions: added.join(', ') })
		}
		return null
	},
})

/** The "Check now" button on /admin/game-versions. */
export const syncNow = adminMutation({
	args: {},
	returns: v.null(),
	handler: async (ctx) => {
		await ctx.scheduler.runAfter(
			0,
			internal.functions.site.gameVersions.syncFromArchive,
			{},
		)
		return null
	},
})
