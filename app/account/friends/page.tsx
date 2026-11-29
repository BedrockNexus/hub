'use client'

import {
	Cancel01Icon,
	MoreHorizontalIcon,
	Tick02Icon,
	UserAdd01Icon,
	UserBlock01Icon,
	UserMultiple02Icon,
	UserRemove01Icon,
} from '@hugeicons/core-free-icons'
import { HugeiconsIcon } from '@hugeicons/react'
import { useMutation, useQuery } from 'convex/react'
import Link from 'next/link'
import { type FormEvent, type ReactNode, useState } from 'react'
import { toast } from 'sonner'
import { TargetRow, type TargetSummary } from '@/components/social/target-row'
import { Button } from '@/components/ui/button'
import {
	DropdownMenu,
	DropdownMenuContent,
	DropdownMenuItem,
	DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu'
import {
	Empty,
	EmptyDescription,
	EmptyHeader,
	EmptyMedia,
	EmptyTitle,
} from '@/components/ui/empty'
import { Input } from '@/components/ui/input'
import { Skeleton } from '@/components/ui/skeleton'
import { DashboardPageHeader } from '@/components/user-dashboard/dashboard-page-header'
import { api } from '@/convex/_generated/api'
import { userFacingError } from '@/lib/user-facing-error'

const friends = api.functions.social.friends

interface FriendUser {
	userId: string
	username: string
	displayName: string
	imageUrl: string | null
}

function toSummary(user: FriendUser, kind: string): TargetSummary {
	return {
		targetType: 'user',
		targetId: user.userId,
		kind,
		name: user.displayName,
		href: `/user/${encodeURIComponent(user.username)}`,
		imageUrl: user.imageUrl ?? undefined,
	}
}

const sinceFormat = new Intl.DateTimeFormat(undefined, {
	month: 'short',
	year: 'numeric',
})

/** Runs a friends mutation with a toast for the outcome. */
function useAction() {
	const [pending, setPending] = useState<string | null>(null)
	const run = async (
		key: string,
		action: () => Promise<unknown>,
		done: string,
	) => {
		setPending(key)
		try {
			await action()
			toast.success(done)
		} catch (error) {
			toast.error(userFacingError(error, 'Could not update friends'))
		} finally {
			setPending(null)
		}
	}
	return { pending, run }
}

function Section({
	title,
	count,
	children,
}: {
	title: string
	count?: number
	children: ReactNode
}) {
	return (
		<section className="space-y-3">
			<h2 className="flex items-center gap-2 font-semibold text-lg">
				{title}
				{count ? (
					<span className="rounded-sm bg-muted px-1.5 font-mono text-muted-foreground text-xs">
						{count}
					</span>
				) : null}
			</h2>
			{children}
		</section>
	)
}

function AddFriendForm() {
	const [username, setUsername] = useState('')
	const [pending, setPending] = useState(false)
	const sendRequest = useMutation(friends.sendRequest)

	const onSubmit = async (event: FormEvent) => {
		event.preventDefault()
		if (!username.trim()) {
			return
		}
		setPending(true)
		try {
			const result = await sendRequest({ username })
			toast.success(
				result.status === 'sent'
					? `Friend request sent to ${result.user.displayName}`
					: `You and ${result.user.displayName} are friends`,
			)
			setUsername('')
		} catch (error) {
			toast.error(userFacingError(error, 'Could not send the request'))
		} finally {
			setPending(false)
		}
	}

	return (
		<form className="flex flex-wrap gap-2" onSubmit={onSubmit}>
			<Input
				aria-label="Username"
				autoComplete="off"
				className="max-w-sm flex-1"
				maxLength={64}
				onChange={(event) => setUsername(event.target.value)}
				placeholder="Their username"
				value={username}
			/>
			<Button disabled={pending || !username.trim()} type="submit">
				<HugeiconsIcon icon={UserAdd01Icon} />
				Send request
			</Button>
		</form>
	)
}

export default function FriendsPage() {
	const list = useQuery(friends.list, {})
	const requests = useQuery(friends.listRequests, {})
	const acceptRequest = useMutation(friends.acceptRequest)
	const declineRequest = useMutation(friends.declineRequest)
	const cancelRequest = useMutation(friends.cancelRequest)
	const removeFriend = useMutation(friends.removeFriend)
	const block = useMutation(friends.block)
	const { pending, run } = useAction()

	return (
		<div className="space-y-8">
			<DashboardPageHeader
				description="Friends are private. Add people by username; in the BedrockNexus app you can see when friends are playing and join their server."
				title="Friends"
			/>

			<AddFriendForm />
			<p className="text-muted-foreground text-sm">
				Choose what friends see, and manage blocked people, in{' '}
				<Link
					className="font-medium text-primary hover:underline"
					href="/account/settings/privacy"
				>
					Privacy settings
				</Link>
				.
			</p>

			{requests && requests.incoming.length > 0 ? (
				<Section count={requests.incoming.length} title="Requests">
					<ul className="space-y-2">
						{requests.incoming.map(({ user }) => (
							<TargetRow
								actions={
									<>
										<Button
											disabled={pending === user.userId}
											onClick={() =>
												run(
													user.userId,
													() =>
														acceptRequest({
															userId: user.userId,
														}),
													`You and ${user.displayName} are now friends`,
												)
											}
											size="sm"
											type="button"
										>
											<HugeiconsIcon icon={Tick02Icon} />
											Accept
										</Button>
										<Button
											disabled={pending === user.userId}
											onClick={() =>
												run(
													user.userId,
													() =>
														declineRequest({
															userId: user.userId,
														}),
													'Request declined',
												)
											}
											size="sm"
											type="button"
											variant="outline"
										>
											Decline
										</Button>
									</>
								}
								key={user.userId}
								summary={toSummary(user, `@${user.username}`)}
							/>
						))}
					</ul>
				</Section>
			) : null}

			<Section count={list?.length} title="Friends">
				{list === undefined ? (
					<div className="space-y-2">
						<Skeleton className="h-17" />
						<Skeleton className="h-17" />
					</div>
				) : null}
				{list?.length === 0 ? (
					<Empty className="border border-dashed">
						<EmptyHeader>
							<EmptyMedia variant="icon">
								<HugeiconsIcon icon={UserMultiple02Icon} />
							</EmptyMedia>
							<EmptyTitle>No friends yet</EmptyTitle>
							<EmptyDescription>
								Send a request by username, or use Add friend on
								someone’s profile.
							</EmptyDescription>
						</EmptyHeader>
					</Empty>
				) : null}
				{list && list.length > 0 ? (
					<ul className="space-y-2">
						{list.map(({ user, since }) => (
							<TargetRow
								actions={
									<DropdownMenu>
										<DropdownMenuTrigger
											render={
												<Button
													aria-label={`Options for ${user.displayName}`}
													disabled={
														pending === user.userId
													}
													size="icon-sm"
													type="button"
													variant="outline"
												/>
											}
										>
											<HugeiconsIcon
												icon={MoreHorizontalIcon}
											/>
										</DropdownMenuTrigger>
										<DropdownMenuContent
											align="end"
											className="w-48"
										>
											<DropdownMenuItem
												onClick={() =>
													run(
														user.userId,
														() =>
															removeFriend({
																userId: user.userId,
															}),
														'Friend removed',
													)
												}
											>
												<HugeiconsIcon
													icon={UserRemove01Icon}
												/>
												Remove friend
											</DropdownMenuItem>
											<DropdownMenuItem
												onClick={() =>
													run(
														user.userId,
														() =>
															block({
																userId: user.userId,
															}),
														'Blocked',
													)
												}
												variant="destructive"
											>
												<HugeiconsIcon
													icon={UserBlock01Icon}
												/>
												Block
											</DropdownMenuItem>
										</DropdownMenuContent>
									</DropdownMenu>
								}
								key={user.userId}
								summary={toSummary(
									user,
									`@${user.username} · friends since ${sinceFormat.format(since)}`,
								)}
							/>
						))}
					</ul>
				) : null}
			</Section>

			{requests && requests.outgoing.length > 0 ? (
				<Section count={requests.outgoing.length} title="Sent">
					<ul className="space-y-2">
						{requests.outgoing.map(({ user }) => (
							<TargetRow
								actions={
									<Button
										disabled={pending === user.userId}
										onClick={() =>
											run(
												user.userId,
												() =>
													cancelRequest({
														userId: user.userId,
													}),
												'Request cancelled',
											)
										}
										size="sm"
										type="button"
										variant="outline"
									>
										<HugeiconsIcon icon={Cancel01Icon} />
										Cancel
									</Button>
								}
								key={user.userId}
								summary={toSummary(
									user,
									`@${user.username} · waiting`,
								)}
							/>
						))}
					</ul>
				</Section>
			) : null}
		</div>
	)
}
