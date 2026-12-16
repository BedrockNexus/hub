import { ConvexError, v } from 'convex/values'
import type { Doc } from '../../_generated/dataModel'
import type { QueryCtx } from '../../_generated/server'
import { afterProjectWrite } from '../../lib/activity'
import { recordAdminAction } from '../../lib/audit'
import { moderatorMutation, moderatorQuery } from '../../lib/functions'
import { isAffiliatedWithContent } from '../../lib/permissions'
import {
	assertReviewRevision,
	hasApprovedListing,
	moderationReason,
} from '../../lib/submissions'

/**
 * Fixing a "Request changes" decision on an add-on or resource pack while it
 * is still with the creator: editing the message, or taking the decision
 * back so the submission returns to the review queue as it was.
 */

/** Decisions whose feedback can still be edited or taken back. */
const CHANGE_REQUEST_ACTIONS = new Set([
	'project.requestChanges',
	'project.editFeedback',
])

/**
 * Whether the listing's latest decision is a change request the creator has
 * not resubmitted. `canTakeBack` is false once the creator edited anything:
 * every creator write moves `updatedAt` past the decision's `moderatedAt`.
 */
export async function changeRequestState(
	ctx: QueryCtx,
	item: Doc<'projects'>,
): Promise<{ canTakeBack: boolean } | null> {
	if (
		item.submissionStatus !== 'changes_requested' ||
		item.moderationStatus === 'rejected'
	)
		return null
	const events = await ctx.db
		.query('moderationEvents')
		.withIndex('by_contentId_and_createdAt', (q) =>
			q.eq('contentId', item._id),
		)
		.order('desc')
		.take(50)
	// Unpublishing and flagging also leave `changes_requested`; only a change
	// request qualifies.
	const last = events.find(
		(event) =>
			event.scope === 'listing' &&
			(event.kind === 'decision' || event.kind === 'submission'),
	)
	if (last?.kind !== 'decision' || !CHANGE_REQUEST_ACTIONS.has(last.action))
		return null
	return {
		canTakeBack:
			item.moderatedAt !== undefined && item.updatedAt === item.moderatedAt,
	}
}

async function loadChangeRequest(
	ctx: QueryCtx & { moderator: { _id: string } },
	id: Doc<'projects'>['_id'],
	expectedRevision: number | undefined,
) {
	const item = await ctx.db.get(id)
	if (!item) throw new ConvexError('Project not found')
	assertReviewRevision(item, expectedRevision)
	const state = await changeRequestState(ctx, item)
	if (!state)
		throw new ConvexError(
			'Only a change request the creator has not resubmitted can be changed',
		)
	if (await isAffiliatedWithContent(ctx, item, ctx.moderator._id))
		throw new ConvexError('Ask another admin to review your own project')
	return { item, state }
}

export const getState = moderatorQuery({
	args: { id: v.id('projects') },
	returns: v.union(v.null(), v.object({ canTakeBack: v.boolean() })),
	handler: async (ctx, args) => {
		const item = await ctx.db.get(args.id)
		return item ? changeRequestState(ctx, item) : null
	},
})

/**
 * Replaces the message the creator was sent. No new notification: the
 * creator reads the message on their dashboard, where it is now corrected.
 * The decision's time is kept so this cannot re-enable taking it back.
 */
export const editFeedback = moderatorMutation({
	args: {
		id: v.id('projects'),
		reason: v.string(),
		expectedRevision: v.optional(v.number()),
	},
	returns: v.null(),
	handler: async (ctx, args) => {
		const { item } = await loadChangeRequest(
			ctx,
			args.id,
			args.expectedRevision,
		)
		const reason = moderationReason(args.reason)
		const previous = item.submissionReason ?? item.moderationReason
		if (reason === previous) return null
		await ctx.db.patch(item._id, {
			submissionReason: reason,
			...(item.moderationReason === previous
				? { moderationReason: reason }
				: {}),
		})
		await recordAdminAction(ctx, ctx.moderator._id, {
			action: 'project.editFeedback',
			targetType: 'project',
			targetId: item._id,
			targetLabel: item.name,
			changes: { previousReason: previous },
			reason,
		})
		return null
	},
})

/**
 * Returns the submission to the review queue as it was before the change
 * request: same revision (so its claim and comparison line up again) and
 * same place in the queue. Only before the creator has edited anything.
 */
export const takeBack = moderatorMutation({
	args: {
		id: v.id('projects'),
		expectedRevision: v.optional(v.number()),
	},
	returns: v.null(),
	handler: async (ctx, args) => {
		const { item, state } = await loadChangeRequest(
			ctx,
			args.id,
			args.expectedRevision,
		)
		if (!state.canTakeBack)
			throw new ConvexError(
				'The creator has already started on the changes, so this can no longer be taken back. Edit the feedback instead.',
			)
		const now = Date.now()
		// A live listing kept its status; a submission that was never public
		// goes back to waiting for review, as submitting left it.
		const lifecycle = hasApprovedListing(item)
			? {}
			: {
					status: item.publishedAt
						? item.status
						: ('under_review' as const),
					moderationStatus: 'pending' as const,
					moderationReason: undefined,
				}
		await ctx.db.patch(item._id, {
			...lifecycle,
			submissionStatus: 'pending',
			submissionReason: undefined,
			submissionRevision: Math.max(0, (item.submissionRevision ?? 1) - 1),
			moderatedAt: now,
			moderatedBy: ctx.moderator._id,
			updatedAt: now,
		})
		await afterProjectWrite(ctx, item, await ctx.db.get(item._id))
		await recordAdminAction(ctx, ctx.moderator._id, {
			action: 'project.takeBack',
			targetType: 'project',
			targetId: item._id,
			targetLabel: item.name,
			changes: { submissionStatus: 'pending' },
			reason: item.submissionReason,
		})
		return null
	},
})
