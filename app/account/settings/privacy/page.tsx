'use client'

import { ComputerIcon } from '@hugeicons/core-free-icons'
import { HugeiconsIcon } from '@hugeicons/react'
import { useMutation, useQuery } from 'convex/react'
import Link from 'next/link'
import { useState } from 'react'
import { toast } from 'sonner'
import { TargetRow } from '@/components/social/target-row'
import { Button } from '@/components/ui/button'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import {
	Field,
	FieldContent,
	FieldDescription,
	FieldGroup,
	FieldLabel,
} from '@/components/ui/field'
import { Skeleton } from '@/components/ui/skeleton'
import { Switch } from '@/components/ui/switch'
import { api } from '@/convex/_generated/api'
import { userFacingError } from '@/lib/user-facing-error'

const friends = api.functions.social.friends

/** What the BedrockNexus app shows friends about you. */
function AppStatusSettings() {
	const current = useQuery(friends.getSettings, {})
	const update = useMutation(friends.updateSettings)
	const [pending, setPending] = useState(false)

	const set = async (change: {
		appearOffline?: boolean
		shareServer?: boolean
	}) => {
		setPending(true)
		try {
			await update(change)
		} catch (error) {
			toast.error(userFacingError(error, 'Could not save the setting'))
		} finally {
			setPending(false)
		}
	}

	return (
		<Card>
			<CardHeader>
				<CardTitle>In the BedrockNexus app</CardTitle>
			</CardHeader>
			<CardContent className="space-y-4">
				<FieldGroup>
					<Field orientation="horizontal">
						<FieldContent>
							<FieldLabel htmlFor="appear-offline">
								Appear offline
							</FieldLabel>
							<FieldDescription>
								Friends see you as offline, even while the app
								or the game is open.
							</FieldDescription>
						</FieldContent>
						<Switch
							checked={current?.appearOffline ?? false}
							disabled={pending || current === undefined}
							id="appear-offline"
							onCheckedChange={(checked) =>
								set({ appearOffline: checked })
							}
						/>
					</Field>
					<Field orientation="horizontal">
						<FieldContent>
							<FieldLabel htmlFor="share-server">
								Show the server I’m on
							</FieldLabel>
							<FieldDescription>
								When you join a server from the app, friends can
								see it and join you.
							</FieldDescription>
						</FieldContent>
						<Switch
							checked={current?.shareServer ?? true}
							disabled={pending || current === undefined}
							id="share-server"
							onCheckedChange={(checked) =>
								set({ shareServer: checked })
							}
						/>
					</Field>
				</FieldGroup>
				<p className="text-muted-foreground text-sm">
					Friends never appear on your public profile, and nobody else
					can see who your friends are.
				</p>
			</CardContent>
		</Card>
	)
}

function BlockedPeople() {
	const blocked = useQuery(friends.listBlocked, {})
	const unblock = useMutation(friends.unblock)
	const [pending, setPending] = useState<string | null>(null)

	const onUnblock = async (userId: string) => {
		setPending(userId)
		try {
			await unblock({ userId })
			toast.success('Unblocked')
		} catch (error) {
			toast.error(userFacingError(error, 'Could not unblock'))
		} finally {
			setPending(null)
		}
	}

	return (
		<Card>
			<CardHeader>
				<CardTitle>Blocked people</CardTitle>
			</CardHeader>
			<CardContent className="space-y-3">
				<p className="text-muted-foreground text-sm">
					They can’t send you friend requests or see your status in
					the app. They aren’t told. Block someone from their profile
					or your friends list.
				</p>
				{blocked === undefined ? <Skeleton className="h-17" /> : null}
				{blocked?.length === 0 ? (
					<p className="rounded-md border border-dashed px-4 py-6 text-center text-muted-foreground text-sm">
						You haven’t blocked anyone.
					</p>
				) : null}
				{blocked && blocked.length > 0 ? (
					<ul className="space-y-2">
						{blocked.map(({ user }) => (
							<TargetRow
								actions={
									<Button
										disabled={pending === user.userId}
										onClick={() => onUnblock(user.userId)}
										size="sm"
										type="button"
										variant="outline"
									>
										Unblock
									</Button>
								}
								key={user.userId}
								summary={{
									targetType: 'user',
									targetId: user.userId,
									kind: `@${user.username}`,
									name: user.displayName,
									href: `/user/${encodeURIComponent(user.username)}`,
									imageUrl: user.imageUrl ?? undefined,
								}}
							/>
						))}
					</ul>
				) : null}
			</CardContent>
		</Card>
	)
}

export default function PrivacyPage() {
	return (
		<div className="space-y-4">
			<AppStatusSettings />
			<BlockedPeople />
			<div className="flex flex-wrap items-center gap-3 rounded-md border bg-card px-4 py-3 text-sm">
				<HugeiconsIcon
					aria-hidden
					className="size-5 text-muted-foreground"
					icon={ComputerIcon}
				/>
				<span className="min-w-60 flex-1 text-muted-foreground">
					Signed in to the BedrockNexus app somewhere you no longer
					use?
				</span>
				<Link
					className="font-medium text-primary hover:underline"
					href="/account/settings/devices"
				>
					Manage devices
				</Link>
			</div>
		</div>
	)
}
