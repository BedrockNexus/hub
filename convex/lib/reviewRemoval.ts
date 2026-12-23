import { ConvexError, v } from 'convex/values'
import type { MutationCtx } from '../_generated/server'
import { authComponent } from '../auth'
import type { AuthUser } from './functions'
import { recordAdminAction } from './audit'
import { isAdminRole } from './roles'

/**
 * Removing someone else's review as an admin or moderator. The review is
 * hidden the same way as when its author deletes it, so the author can write
 * a new one later. Each removal is recorded in the admin audit log and in the
 * listing's moderation history (action `review.remove`), with the reviewer,
 * rating and text at the time.
 */

const REASON_MAX = 500

export const reviewRemovalArgs = {
	reason: v.optional(v.string()),
}

interface RemovedReview {
	userId: string
	rating: number
	content?: string
}

interface ReviewedListing {
	targetType: 'project' | 'server' | 'plugin'
	targetId: string
	targetLabel: string
	/** Whether the moderator owns, created or helps run the listing. */
	isAffiliated: boolean
}

/**
 * Checks the reason and the moderator's standing. Admins can remove any
 * review; moderators cannot remove reviews on their own listings.
 */
export function assertCanRemoveReview(
	moderator: AuthUser,
	listing: ReviewedListing,
	reason: string | undefined,
) {
	if (reason && reason.trim().length > REASON_MAX) {
		throw new ConvexError(`Keep the reason under ${REASON_MAX} characters`)
	}
	if (listing.isAffiliated && !isAdminRole(moderator.role)) {
		throw new ConvexError(
			'Ask an admin to remove reviews on a listing you are part of',
		)
	}
}

export async function recordReviewRemoval(
	ctx: MutationCtx,
	moderator: AuthUser,
	listing: ReviewedListing,
	review: RemovedReview,
	reason: string | undefined,
) {
	const author = await authComponent.getAnyUserById(ctx, review.userId)
	await recordAdminAction(ctx, moderator._id, {
		action: 'review.remove',
		targetType: listing.targetType,
		targetId: listing.targetId,
		targetLabel: listing.targetLabel,
		changes: {
			reviewer: author?.username || author?.name || review.userId,
			rating: review.rating,
			content: review.content,
		},
		reason,
	})
}
