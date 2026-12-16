import { ConvexError, v } from 'convex/values'
import type { Doc } from '../_generated/dataModel'
import type { QueryCtx } from '../_generated/server'
import { isAffiliatedWithContent } from './permissions'
import { assertReviewRevision, moderationReason } from './submissions'

/**
 * Fixing a moderator's "Request changes" while it is still with the
 * creator: editing the message, or taking the decision back so the
 * submission returns to the review queue as it was.
 *
 * Plugins can only have their feedback edited: a plugin change request moves
 * its release out of review (and deletes a reviewed build), which cannot be
 * put back.
 */

export type ChangeRequestKind = 'project' | 'server' | 'plugin'
type Item = Doc<'projects'> | Doc<'servers'> | Doc<'plugins'>

export const changeRequestStateValidator = v.object({
	canTakeBack: v.boolean(),
	/** Why taking back is unavailable, when it is. */
	takeBackBlocked: v.optional(v.string()),
})
export type ChangeRequestState = typeof changeRequestStateValidator.type

const EDITED = 'editFeedback'

function isChangeRequest(
	kind: ChangeRequestKind,
	event: Doc<'moderationEvents'>,
	audit: Doc<'adminActions'> | null,
) {
	if (event.action === `${kind}.${EDITED}`) return true
	if (kind === 'project') return event.action === 'project.requestChanges'
	if (kind === 'plugin')
		return (
			event.action === 'plugin.changes' ||
			event.action === 'plugin.requestChanges'
		)
	// Servers record every decision as `server.moderate`; a change request
	// returns the listing to draft with moderation still pending.
	return (
		event.action === 'server.moderate' &&
		audit?.changes?.status === 'draft' &&
		audit.changes.moderationStatus === 'pending'
	)
}

/**
 * Whether the latest decision is a change request the creator has not
 * resubmitted. Taking back also needs the creator not to have edited
 * anything: a creator write moves `updatedAt` past the decision's
 * `moderatedAt`, which the decision set to the same time.
 */
export async function changeRequestState(
	ctx: QueryCtx,
	kind: ChangeRequestKind,
	item: Item,
): Promise<ChangeRequestState | null> {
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
	// Plugins are decided per release as well as per listing.
	const last = events.find(
		(event) =>
			(kind === 'plugin' || event.scope === 'listing') &&
			(event.kind === 'decision' || event.kind === 'submission'),
	)
	if (last?.kind !== 'decision') return null
	const audit = last.sourceAuditId
		? await ctx.db.get(last.sourceAuditId)
		: null
	if (!isChangeRequest(kind, last, audit)) return null
	if (kind === 'plugin')
		return {
			canTakeBack: false,
			takeBackBlocked:
				'A plugin change request takes its build out of review, so it cannot be taken back. You can still edit the feedback.',
		}
	const untouched =
		item.moderatedAt !== undefined && item.updatedAt === item.moderatedAt
	return untouched
		? { canTakeBack: true }
		: {
				canTakeBack: false,
				takeBackBlocked:
					'The creator has started on the changes, so this can no longer be taken back. You can still edit the feedback.',
			}
}

/** Loads the state for a moderator's edit or take back, or throws. */
export async function assertChangeRequest(
	ctx: QueryCtx,
	kind: ChangeRequestKind,
	item: Item,
	expectedRevision: number | undefined,
	moderatorId: string,
) {
	assertReviewRevision(item, expectedRevision)
	const state = await changeRequestState(ctx, kind, item)
	if (!state)
		throw new ConvexError(
			'Only a change request the creator has not resubmitted can be changed',
		)
	if (await isAffiliatedWithContent(ctx, item, moderatorId))
		throw new ConvexError(
			'Ask another moderator to review your own listing',
		)
	return state
}

export function assertCanTakeBack(state: ChangeRequestState) {
	if (!state.canTakeBack)
		throw new ConvexError(
			state.takeBackBlocked ?? 'This change request cannot be taken back',
		)
}

/**
 * The fields that replace the creator's message. The decision's time is
 * kept so an edit never re-enables taking it back. Null when unchanged.
 */
export function feedbackPatch(item: Item, input: string) {
	const reason = moderationReason(input)
	const previous = item.submissionReason ?? item.moderationReason
	if (reason === previous) return null
	return {
		reason,
		previous,
		patch: {
			submissionReason: reason,
			...(item.moderationReason === previous
				? { moderationReason: reason }
				: {}),
		},
	}
}

export const EDIT_FEEDBACK_ACTION = EDITED
