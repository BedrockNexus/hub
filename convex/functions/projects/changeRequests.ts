import { ConvexError, v } from 'convex/values'
import { afterProjectWrite } from '../../lib/activity'
import { recordAdminAction } from '../../lib/audit'
import {
	assertCanTakeBack,
	assertChangeRequest,
	changeRequestState,
	changeRequestStateValidator,
	feedbackPatch,
} from '../../lib/changeRequests'
import { moderatorMutation, moderatorQuery } from '../../lib/functions'
import { hasApprovedListing } from '../../lib/submissions'

/** Fixing a change request on an add-on or resource pack (lib/changeRequests). */

export const getState = moderatorQuery({
	args: { id: v.id('projects') },
	returns: v.union(v.null(), changeRequestStateValidator),
	handler: async (ctx, args) => {
		const item = await ctx.db.get(args.id)
		return item ? changeRequestState(ctx, 'project', item) : null
	},
})

/** Replaces the message the creator was sent, without a new notification. */
export const editFeedback = moderatorMutation({
	args: {
		id: v.id('projects'),
		reason: v.string(),
		expectedRevision: v.optional(v.number()),
	},
	returns: v.null(),
	handler: async (ctx, args) => {
		const item = await ctx.db.get(args.id)
		if (!item) throw new ConvexError('Project not found')
		await assertChangeRequest(
			ctx,
			'project',
			item,
			args.expectedRevision,
			ctx.moderator._id,
		)
		const edit = feedbackPatch(item, args.reason)
		if (!edit) return null
		await ctx.db.patch(item._id, edit.patch)
		await recordAdminAction(ctx, ctx.moderator._id, {
			action: 'project.editFeedback',
			targetType: 'project',
			targetId: item._id,
			targetLabel: item.name,
			changes: { previousReason: edit.previous },
			reason: edit.reason,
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
		const item = await ctx.db.get(args.id)
		if (!item) throw new ConvexError('Project not found')
		assertCanTakeBack(
			await assertChangeRequest(
				ctx,
				'project',
				item,
				args.expectedRevision,
				ctx.moderator._id,
			),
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
