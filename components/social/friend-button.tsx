'use client'

import {
	Cancel01Icon,
	Clock01Icon,
	MoreHorizontalIcon,
	Tick02Icon,
	UserAdd01Icon,
	UserBlock01Icon,
	UserMultiple02Icon,
	UserRemove01Icon,
} from '@hugeicons/core-free-icons'
import { HugeiconsIcon } from '@hugeicons/react'
import { useMutation, useQuery } from 'convex/react'
import { useState } from 'react'
import { toast } from 'sonner'
import { useRequireSession } from '@/components/social/social-buttons'
import { Button } from '@/components/ui/button'
import {
	DropdownMenu,
	DropdownMenuContent,
	DropdownMenuItem,
	DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu'
import { api } from '@/convex/_generated/api'
import { userFacingError } from '@/lib/user-facing-error'

const friends = api.functions.social.friends

/**
 * Add, accept or manage a friend from their profile. Friends are private:
 * the button only shows where you stand, never anyone's friend count.
 */
export function FriendButton({
	userId,
	username,
}: {
	userId: string
	username: string
}) {
	const [pending, setPending] = useState(false)
	const requireSession = useRequireSession()
	const relationship = useQuery(friends.getRelationship, { userId })
	const sendRequest = useMutation(friends.sendRequest)
	const acceptRequest = useMutation(friends.acceptRequest)
	const declineRequest = useMutation(friends.declineRequest)
	const cancelRequest = useMutation(friends.cancelRequest)
	const removeFriend = useMutation(friends.removeFriend)
	const block = useMutation(friends.block)
	const unblock = useMutation(friends.unblock)

	if (relationship === 'self') {
		return null
	}

	const run = async (action: () => Promise<unknown>, done: string) => {
		setPending(true)
		try {
			await action()
			toast.success(done)
		} catch (error) {
			toast.error(userFacingError(error, 'Could not update friends'))
		} finally {
			setPending(false)
		}
	}

	const add = async () => {
		if (!requireSession('Sign in to add friends')) {
			return
		}
		setPending(true)
		try {
			const result = await sendRequest({ username })
			toast.success(
				result.status === 'sent'
					? 'Friend request sent'
					: `You and ${result.user.displayName} are now friends`,
			)
		} catch (error) {
			toast.error(userFacingError(error, 'Could not send the request'))
		} finally {
			setPending(false)
		}
	}

	const main = (() => {
		switch (relationship) {
			case 'friends':
				return (
					<Button disabled type="button" variant="secondary">
						<HugeiconsIcon icon={UserMultiple02Icon} />
						Friends
					</Button>
				)
			case 'outgoing':
				return (
					<Button disabled type="button" variant="secondary">
						<HugeiconsIcon icon={Clock01Icon} />
						Request sent
					</Button>
				)
			case 'incoming':
				return (
					<Button
						disabled={pending}
						onClick={() =>
							run(
								() => acceptRequest({ userId }),
								'Friend request accepted',
							)
						}
						type="button"
					>
						<HugeiconsIcon icon={Tick02Icon} />
						Accept friend request
					</Button>
				)
			case 'blocked':
				return (
					<Button disabled type="button" variant="secondary">
						<HugeiconsIcon icon={UserBlock01Icon} />
						Blocked
					</Button>
				)
			default:
				return (
					<Button
						disabled={pending || relationship === undefined}
						onClick={add}
						type="button"
						variant="outline"
					>
						<HugeiconsIcon icon={UserAdd01Icon} />
						Add friend
					</Button>
				)
		}
	})()

	if (relationship === undefined || relationship === 'signedOut') {
		return main
	}

	return (
		<div className="flex items-center gap-1.5">
			{main}
			<DropdownMenu>
				<DropdownMenuTrigger
					render={
						<Button
							aria-label="More friend options"
							disabled={pending}
							size="icon"
							type="button"
							variant="outline"
						/>
					}
				>
					<HugeiconsIcon icon={MoreHorizontalIcon} />
				</DropdownMenuTrigger>
				<DropdownMenuContent align="end" className="w-52">
					{relationship === 'incoming' ? (
						<DropdownMenuItem
							onClick={() =>
								run(
									() => declineRequest({ userId }),
									'Request declined',
								)
							}
						>
							<HugeiconsIcon icon={Cancel01Icon} />
							Decline request
						</DropdownMenuItem>
					) : null}
					{relationship === 'outgoing' ? (
						<DropdownMenuItem
							onClick={() =>
								run(
									() => cancelRequest({ userId }),
									'Request cancelled',
								)
							}
						>
							<HugeiconsIcon icon={Cancel01Icon} />
							Cancel request
						</DropdownMenuItem>
					) : null}
					{relationship === 'friends' ? (
						<DropdownMenuItem
							onClick={() =>
								run(
									() => removeFriend({ userId }),
									'Friend removed',
								)
							}
						>
							<HugeiconsIcon icon={UserRemove01Icon} />
							Remove friend
						</DropdownMenuItem>
					) : null}
					{relationship === 'blocked' ? (
						<DropdownMenuItem
							onClick={() =>
								run(() => unblock({ userId }), 'Unblocked')
							}
						>
							<HugeiconsIcon icon={UserBlock01Icon} />
							Unblock
						</DropdownMenuItem>
					) : (
						<DropdownMenuItem
							onClick={() =>
								run(() => block({ userId }), 'Blocked')
							}
							variant="destructive"
						>
							<HugeiconsIcon icon={UserBlock01Icon} />
							Block
						</DropdownMenuItem>
					)}
				</DropdownMenuContent>
			</DropdownMenu>
		</div>
	)
}
