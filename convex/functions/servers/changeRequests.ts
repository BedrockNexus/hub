import { ConvexError, v } from 'convex/values'
import { afterServerWrite } from '../../lib/activity'
import { recordAdminAction } from '../../lib/audit'
import {
	assertCanTakeBack,
	assertChangeRequest,
	changeRequestState,
	changeRequestStateValidator,
	feedbackPatch,
} from '../../lib/changeRequests'
import { moderatorMutation, moderatorQuery } from '../../lib/functions'
import { patchServer } from '../../lib/serverDescriptions'
import { hasApprovedListing } from '../../lib/submissions'

/** Fixing a change request on a server listing (lib/changeRequests). */

export const getState = moderatorQuery({
	args: { id: v.id('servers') },
	returns: v.union(v.null(), changeRequestStateValidator),
	handler: async (ctx, args) => {
		const item = await ctx.db.get(args.id)
		return item ? changeRequestState(ctx, 'server', item) : null
	},
})

/** Replaces the message the owner was sent, without a new notification. */
export const editFeedback = moderatorMutation({
	args: {
		id: v.id('servers'),
		reason: v.string(),
		expectedRevision: v.optional(v.number()),
	},
	returns: v.null(),
	handler: async (ctx, args) => {
		const item = await ctx.db.get(args.id)
		if (!item) throw new ConvexError('Server not found')
		await assertChangeRequest(
			ctx,
			'server',
			item,
			args.expectedRevision,
			ctx.moderator._id,
		)
		const edit = feedbackPatch(item, args.reason)
		if (!edit) return null
		await patchServer(ctx, item._id, edit.patch)
		await recordAdminAction(ctx, ctx.moderator._id, {
			action: 'server.editFeedback',
			targetType: 'server',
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
 * request, at the same revision and place. Only before the owner has
 * edited anything.
 */
export const takeBack = moderatorMutation({
	args: {
		id: v.id('servers'),
		expectedRevision: v.optional(v.number()),
	},
	returns: v.null(),
	handler: async (ctx, args) => {
		const item = await ctx.db.get(args.id)
		if (!item) throw new ConvexError('Server not found')
		assertCanTakeBack(
			await assertChangeRequest(
				ctx,
				'server',
				item,
				args.expectedRevision,
				ctx.moderator._id,
			),
		)
		const now = Date.now()
		// A live server kept its status; any other submission goes back to
		// waiting for review, as submitting left it.
		const lifecycle = hasApprovedListing(item)
			? {}
			: {
					status: 'under_review' as const,
					moderationStatus: 'pending' as const,
					moderationReason: undefined,
				}
		await patchServer(ctx, item._id, {
			...lifecycle,
			submissionStatus: 'pending',
			submissionReason: undefined,
			submissionRevision: Math.max(0, (item.submissionRevision ?? 1) - 1),
			moderatedAt: now,
			moderatedBy: ctx.moderator._id,
			updatedAt: now,
		})
		await afterServerWrite(ctx, item, await ctx.db.get(item._id))
		await recordAdminAction(ctx, ctx.moderator._id, {
			action: 'server.takeBack',
			targetType: 'server',
			targetId: item._id,
			targetLabel: item.name,
			changes: { submissionStatus: 'pending' },
			reason: item.submissionReason,
		})
		return null
	},
})
