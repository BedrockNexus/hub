import { ConvexError, v } from 'convex/values'
import { recordAdminAction } from '../../lib/audit'
import {
	assertChangeRequest,
	changeRequestState,
	changeRequestStateValidator,
	feedbackPatch,
} from '../../lib/changeRequests'
import { moderatorMutation, moderatorQuery } from '../../lib/functions'

/**
 * Fixing a change request on a plugin (lib/changeRequests). Only the
 * feedback can be edited: the request already took the build out of review.
 */

export const getState = moderatorQuery({
	args: { id: v.id('plugins') },
	returns: v.union(v.null(), changeRequestStateValidator),
	handler: async (ctx, args) => {
		const item = await ctx.db.get('plugins', args.id)
		return item ? changeRequestState(ctx, 'plugin', item) : null
	},
})

/**
 * Replaces the message the creator was sent, without a new notification:
 * on the plugin and on the release that was sent back, which the publishing
 * screen shows.
 */
export const editFeedback = moderatorMutation({
	args: {
		id: v.id('plugins'),
		reason: v.string(),
		expectedRevision: v.optional(v.number()),
	},
	returns: v.null(),
	handler: async (ctx, args) => {
		const item = await ctx.db.get('plugins', args.id)
		if (!item) throw new ConvexError('Plugin not found')
		await assertChangeRequest(
			ctx,
			'plugin',
			item,
			args.expectedRevision,
			ctx.moderator._id,
		)
		const edit = feedbackPatch(item, args.reason)
		if (!edit) return null
		await ctx.db.patch('plugins', item._id, edit.patch)
		const now = Date.now()
		const sentBack = await ctx.db
			.query('pluginReleases')
			.withIndex('by_project_id_and_status', (q) =>
				q.eq('projectId', item._id).eq('status', 'changesRequested'),
			)
			.take(20)
		for (const release of sentBack) {
			if (release.reviewNotes === edit.previous)
				await ctx.db.patch('pluginReleases', release._id, {
					reviewNotes: edit.reason,
					updatedAt: now,
				})
		}
		await recordAdminAction(ctx, ctx.moderator._id, {
			action: 'plugin.editFeedback',
			targetType: 'plugin',
			targetId: item._id,
			targetLabel: item.name,
			changes: { previousReason: edit.previous },
			reason: edit.reason,
		})
		return null
	},
})
