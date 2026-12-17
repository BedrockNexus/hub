import { ConvexError } from 'convex/values'
import type { MutationCtx } from '../_generated/server'
import type { AdminActionEntry } from './audit'

/**
 * Runs with every recorded admin action. For a moderation decision it
 * releases the moderator's claim and tells the listing's owner through a
 * `review` notification (the bell, and the email digest if they use it).
 */

/** Actions this close together on one listing are one decision. */
const SAME_DECISION_MS = 10_000

const DECISIONS: Record<string, string> = {
	approve: 'Approved for publication',
	reject: 'Submission rejected',
	requestChanges: 'Changes requested',
	changes: 'Changes requested',
	flag: 'Listing flagged',
	unpublish: 'Listing unpublished',
	// A change request withdrawn before the creator started on it.
	takeBack: 'Change request withdrawn. Back in review',
}

function statusText(value: unknown) {
	if (typeof value !== 'string') return 'updated'
	return value.replaceAll('_', ' ')
}

/** "Changes requested", "Release rejected", "Review decision: approved". */
function decisionText(entry: AdminActionEntry) {
	const action = entry.action.split('.').pop() ?? ''
	if (entry.action === 'release.review') {
		return `Release ${statusText(entry.changes?.reviewStatus)}`
	}
	if (action === 'moderate') {
		return `Review decision: ${statusText(entry.changes?.reviewStatus ?? entry.changes?.moderationStatus ?? entry.changes?.status)}`
	}
	return DECISIONS[action] ?? 'Review updated'
}

/** The newest review notification about one listing, among recent ones. */
async function latestReviewNotice(
	ctx: MutationCtx,
	userId: string,
	subjectId: string,
) {
	const recent = await ctx.db
		.query('notifications')
		.withIndex('by_userId_and_createdAt', (q) => q.eq('userId', userId))
		.order('desc')
		.take(50)
	return recent.find(
		(row) => row.kind === 'review' && row.subjectId === subjectId,
	)
}

export async function reviewWork(
	ctx: MutationCtx,
	actorId: string,
	entry: AdminActionEntry,
) {
	if (
		!/\.(moderate|approve|reject|changes|requestChanges|flag|unpublish|review|takeBack)$/.test(
			entry.action,
		)
	)
		return
	let id = entry.targetId
	let version: string | undefined
	if (entry.targetType === 'pluginRelease') {
		const key = ctx.db.normalizeId('pluginReleases', id)
		const row = key ? await ctx.db.get(key) : null
		if (!row) return
		id = row.projectId
		version = row.version
	}
	if (entry.targetType === 'projectVersion') {
		const key = ctx.db.normalizeId('projectVersions', id)
		const row = key ? await ctx.db.get(key) : null
		if (!row) return
		id = row.projectId
		version = row.version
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
	const detail = decisionText(entry)
	const now = Date.now()
	if (entry.action.endsWith('.takeBack')) {
		const request = await latestReviewNotice(ctx, userId, id)
		// Never seen: the request is simply gone, nothing to tell them.
		if (request && request.readAt === undefined) {
			await ctx.db.delete(request._id)
			return
		}
	}
	// One moderator decision can record several actions (approving a plugin
	// also approves its waiting version). Fold them into one notification.
	const latest = await ctx.db
		.query('notifications')
		.withIndex('by_userId_and_createdAt', (q) => q.eq('userId', userId))
		.order('desc')
		.first()
	if (
		latest?.kind === 'review' &&
		latest.readAt === undefined &&
		latest.subjectId === id &&
		now - latest.createdAt < SAME_DECISION_MS
	) {
		await ctx.db.patch(latest._id, {
			detail,
			version: version ?? latest.version,
			createdAt: now,
		})
		return
	}
	await ctx.db.insert('notifications', {
		userId,
		kind: 'review',
		eventKey: `review:${id}:${now}`,
		subjectType:
			'repositoryId' in item
				? 'plugin'
				: 'type' in item
					? 'project'
					: 'server',
		subjectId: id,
		version,
		detail,
		createdAt: now,
	})
}
