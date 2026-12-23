'use client'

import {
	Delete02Icon,
	MoreHorizontalIcon,
	StarIcon,
} from '@hugeicons/core-free-icons'
import { HugeiconsIcon } from '@hugeicons/react'
import { formatDistanceToNow } from 'date-fns'
import Link from 'next/link'
import { useState } from 'react'
import { toast } from 'sonner'
import { UserAvatarImage } from '@/components/auth/user-avatar-image'
import { Rating, RatingItem } from '@/components/dice-ui/rating'
import {
	AlertDialog,
	AlertDialogAction,
	AlertDialogCancel,
	AlertDialogContent,
	AlertDialogDescription,
	AlertDialogFooter,
	AlertDialogHeader,
	AlertDialogTitle,
} from '@/components/ui/alert-dialog'
import { Button } from '@/components/ui/button'
import {
	DropdownMenu,
	DropdownMenuContent,
	DropdownMenuItem,
	DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu'
import { Label } from '@/components/ui/label'
import { Skeleton } from '@/components/ui/skeleton'
import { Textarea } from '@/components/ui/textarea'
import { userFacingError } from '@/lib/user-facing-error'

interface ReviewUser {
	name?: string
	username?: string
	displayUsername?: string
	image?: string
}

interface ReviewListItem<TReviewId extends string = string> {
	_id: TReviewId
	rating: number
	content?: string | null
	createdAt: number
	updatedAt?: number
	user?: ReviewUser | null
}

interface ReviewListBaseProps<TReviewId extends string> {
	reviews: ReviewListItem<TReviewId>[] | undefined
	userReviewId?: TReviewId | null
	onDelete: (id: TReviewId) => Promise<void>
	/**
	 * Lets admins and moderators remove other people's reviews. Pass it only
	 * when the signed-in user can moderate.
	 */
	onModeratorRemove?: (id: TReviewId, reason?: string) => Promise<void>
	profileHref: (username: string) => string
	ratingItemClassName?: string
	filledStarClassName?: string
	dropdownAlign?: 'start' | 'center' | 'end'
}

interface PendingRemoval<TReviewId extends string> {
	id: TReviewId
	/** Removing someone else's review as a moderator. */
	asModerator: boolean
}

function ReviewActions({
	label,
	onSelect,
	align,
}: {
	label: string
	onSelect: () => void
	align?: 'start' | 'center' | 'end'
}) {
	return (
		<DropdownMenu>
			<DropdownMenuTrigger
				render={
					<Button className="size-8" size="icon" variant="ghost" />
				}
			>
				<HugeiconsIcon className="size-4" icon={MoreHorizontalIcon} />
			</DropdownMenuTrigger>
			<DropdownMenuContent align={align}>
				<DropdownMenuItem
					className="text-destructive focus:text-destructive"
					onClick={onSelect}
				>
					<HugeiconsIcon className="size-4" icon={Delete02Icon} />
					{label}
				</DropdownMenuItem>
			</DropdownMenuContent>
		</DropdownMenu>
	)
}

export function ReviewListBase<TReviewId extends string>({
	reviews,
	userReviewId,
	onDelete,
	onModeratorRemove,
	profileHref,
	ratingItemClassName,
	filledStarClassName = 'fill-primary',
	dropdownAlign,
}: ReviewListBaseProps<TReviewId>) {
	const [deleteDialogOpen, setDeleteDialogOpen] = useState(false)
	const [pending, setPending] = useState<PendingRemoval<TReviewId> | null>(
		null,
	)
	const [reason, setReason] = useState('')
	const starKeys = [1, 2, 3, 4, 5] as const

	if (reviews === undefined) {
		return (
			<div className="space-y-4">
				{[1, 2, 3].map((i) => (
					<div className="space-y-2" key={i}>
						<div className="flex items-center gap-2">
							<Skeleton className="h-4 w-24" />
							<Skeleton className="h-4 w-32" />
						</div>
						<Skeleton className="h-5 w-48" />
						<Skeleton className="h-16 w-full" />
					</div>
				))}
			</div>
		)
	}

	if (reviews.length === 0) {
		return null
	}

	const handleDeleteReview = async () => {
		if (!pending) {
			return
		}

		try {
			if (pending.asModerator && onModeratorRemove) {
				await onModeratorRemove(pending.id, reason.trim() || undefined)
				toast.success('Review removed')
			} else {
				await onDelete(pending.id)
				toast.success('Review deleted')
			}
			setDeleteDialogOpen(false)
			setPending(null)
		} catch (error) {
			toast.error(userFacingError(error, 'Failed to delete review'))
		}
	}

	const confirmDelete = (reviewId: TReviewId, asModerator: boolean) => {
		setPending({ id: reviewId, asModerator })
		setReason('')
		setDeleteDialogOpen(true)
	}
	const removingAsModerator = pending?.asModerator ?? false

	return (
		<>
			<div className="space-y-4">
				{reviews.map((review) => {
					const isOwnReview = userReviewId === review._id
					const profileUsername = review.user?.username
					const displayName =
						review.user?.displayUsername ||
						review.user?.username ||
						review.user?.name ||
						'Anonymous'

					return (
						<div
							className="space-y-3 rounded-md border p-4"
							key={review._id}
						>
							<div className="flex items-center justify-between">
								<div className="flex items-center gap-3">
									<UserAvatarImage
										avatarClassName="size-8"
										image={review.user?.image}
										size={32}
										username={displayName}
									/>
									<div className="flex flex-col">
										{profileUsername ? (
											<Link
												className="font-medium text-sm hover:underline"
												href={profileHref(
													encodeURIComponent(
														profileUsername,
													),
												)}
											>
												{displayName}
											</Link>
										) : (
											<span className="font-medium text-sm">
												{displayName}
											</span>
										)}
										<div className="flex items-center gap-2">
											<span className="text-muted-foreground text-xs">
												{formatDistanceToNow(
													new Date(review.createdAt),
													{ addSuffix: true },
												)}
											</span>
											{review.updatedAt && (
												<span className="text-muted-foreground text-xs">
													(edited)
												</span>
											)}
										</div>
									</div>
								</div>

								<div className="flex items-center gap-2">
									<Rating
										max={5}
										readOnly
										size="sm"
										value={review.rating}
									>
										{starKeys.map((star) => (
											<RatingItem
												className={ratingItemClassName}
												key={star}
											>
												{(state) => (
													<HugeiconsIcon
														className={
															state === 'full' ||
															state === 'partial'
																? filledStarClassName
																: 'fill-transparent'
														}
														icon={StarIcon}
													/>
												)}
											</RatingItem>
										))}
									</Rating>

									{isOwnReview ? (
										<ReviewActions
											align={dropdownAlign}
											label="Delete review"
											onSelect={() =>
												confirmDelete(review._id, false)
											}
										/>
									) : (
										onModeratorRemove && (
											<ReviewActions
												align={dropdownAlign}
												label="Remove review"
												onSelect={() =>
													confirmDelete(
														review._id,
														true,
													)
												}
											/>
										)
									)}
								</div>
							</div>

							{review.content && (
								<p className="whitespace-pre-wrap text-muted-foreground text-sm">
									{review.content}
								</p>
							)}
						</div>
					)
				})}
			</div>

			<AlertDialog
				onOpenChange={setDeleteDialogOpen}
				open={deleteDialogOpen}
			>
				<AlertDialogContent>
					<AlertDialogHeader>
						<AlertDialogTitle>
							{removingAsModerator
								? 'Remove review'
								: 'Delete review'}
						</AlertDialogTitle>
						<AlertDialogDescription>
							{removingAsModerator
								? 'The review is hidden from the listing and no longer counts toward its rating. The removal is recorded in the moderation history. Its author can write a new review.'
								: 'Are you sure you want to delete your review? This action cannot be undone.'}
						</AlertDialogDescription>
					</AlertDialogHeader>
					{removingAsModerator && (
						<div className="space-y-2">
							<Label htmlFor="review-removal-reason">
								Reason (optional, for the moderation history)
							</Label>
							<Textarea
								id="review-removal-reason"
								maxLength={500}
								onChange={(event) =>
									setReason(event.target.value)
								}
								placeholder="Spam, abuse, off-topic…"
								value={reason}
							/>
						</div>
					)}
					<AlertDialogFooter>
						<AlertDialogCancel>Cancel</AlertDialogCancel>
						<AlertDialogAction
							className="bg-destructive text-destructive-foreground hover:bg-destructive/90"
							onClick={handleDeleteReview}
						>
							{removingAsModerator ? 'Remove' : 'Delete'}
						</AlertDialogAction>
					</AlertDialogFooter>
				</AlertDialogContent>
			</AlertDialog>
		</>
	)
}
