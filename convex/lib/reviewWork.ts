import { ConvexError } from 'convex/values'
import type { MutationCtx } from '../_generated/server'
import type { AdminActionEntry } from './audit'

/** Actions this close together on one listing are one decision. */
const SAME_DECISION_MS = 10_000

const DECISION_TITLES: Record<string, string> = {
	approve: 'approved for publication',
	reject: 'submission rejected',
	requestChanges: 'changes requested',
	changes: 'changes requested',
	flag: 'listing flagged',
	unpublish: 'listing unpublished',
}
export async function reviewWork(
	ctx: MutationCtx,
	actorId: string,
	entry: AdminActionEntry,
) {
	if (
		!/\.(moderate|approve|reject|changes|requestChanges|flag|unpublish|review)$/.test(
			entry.action,
		)
	)
		return
	let id = entry.targetId
	if (entry.targetType === 'pluginRelease') {
		const key = ctx.db.normalizeId('pluginReleases', id)
		const row = key ? await ctx.db.get(key) : null
		if (!row) return
		id = row.projectId
	}
	if (entry.targetType === 'projectVersion') {
		const key = ctx.db.normalizeId('projectVersions', id)
		const row = key ? await ctx.db.get(key) : null
		if (!row) return
		id = row.projectId
	}
	const key =
		ctx.db.normalizeId('servers', id) ??
		ctx.db.normalizeId('projects', id) ??
		ctx.db.normalizeId('plugins', id)
	if (!key) return
	const item = await ctx.db.get(key)
	if (!item) return
	const claim = await ctx.db
		.query('reviewClaims')
		.withIndex('by_contentId', (q) =>
			q.eq(
				'contentId',
				entry.targetType === 'projectVersion' ? entry.targetId : id,
			),
		)
		.unique()
	if (claim && claim.assignedTo !== actorId)
		throw new ConvexError(
			'This submission is assigned to another moderator',
		)
	if (claim) await ctx.db.delete(claim._id)
	const userId = 'registeredBy' in item ? item.registeredBy : item.createdBy
	const status = (value: unknown) =>
		typeof value === 'string' ? value.replaceAll('_', ' ') : 'updated'
	const action = entry.action.split('.').pop() ?? ''
	// Every title names the listing (or release): a creator with several
	// listings could not tell one "Changes requested" from another.
	const title =
		entry.action === 'release.review'
			? `${entry.targetLabel ?? item.name}: release ${status(entry.changes?.reviewStatus)}`
			: `${item.name}: ${
					action === 'moderate'
						? `review decision, ${status(entry.changes?.reviewStatus ?? entry.changes?.moderationStatus ?? entry.changes?.status)}`
						: (DECISION_TITLES[action] ?? 'review updated')
				}`
	const now = Date.now()
	// One moderator decision can record several actions (approving a plugin
	// also approves its waiting version). Fold them into one notice.
	const latest = await ctx.db
		.query('reviewNotices')
		.withIndex('by_userId', (q) => q.eq('userId', userId))
		.order('desc')
		.first()
	if (
		latest &&
		!latest.read &&
		latest.contentId === id &&
		now - latest.createdAt < SAME_DECISION_MS
	) {
		await ctx.db.patch(latest._id, {
			title,
			reason: entry.reason ?? latest.reason,
			createdAt: now,
		})
		return
	}
	await ctx.db.insert('reviewNotices', {
		userId,
		contentId: id,
		contentType:
			'repositoryId' in item
				? 'plugin'
				: 'type' in item
					? 'project'
					: 'server',
		title,
		reason: entry.reason,
		read: false,
		createdAt: now,
	})
}
