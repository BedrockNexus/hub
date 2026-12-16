'use client'

import { useMutation, useQuery } from 'convex/react'
import { useId, useState } from 'react'
import { toast } from 'sonner'
import {
	AlertDialog,
	AlertDialogAction,
	AlertDialogCancel,
	AlertDialogContent,
	AlertDialogDescription,
	AlertDialogFooter,
	AlertDialogHeader,
	AlertDialogTitle,
	AlertDialogTrigger,
} from '@/components/ui/alert-dialog'
import { Button } from '@/components/ui/button'
import { Spinner } from '@/components/ui/spinner'
import { Textarea } from '@/components/ui/textarea'
import { api } from '@/convex/_generated/api'
import type { Id } from '@/convex/_generated/dataModel'
import { userFacingError } from '@/lib/user-facing-error'
import { FeedbackCard, RailCard } from './review-rail'

function FeedbackEditor({
	initial,
	onCancel,
	onSave,
}: {
	initial: string
	onCancel: () => void
	onSave: (message: string) => Promise<void>
}) {
	const id = useId()
	const [message, setMessage] = useState(initial)
	const [saving, setSaving] = useState(false)
	const blank = !message.trim()
	return (
		<div className="flex flex-col gap-2">
			<label className="font-medium text-sm" htmlFor={id}>
				Message to the creator
			</label>
			<Textarea
				className="min-h-28"
				disabled={saving}
				id={id}
				maxLength={500}
				onChange={(event) => setMessage(event.target.value)}
				value={message}
			/>
			<span className="self-end text-muted-foreground text-xs">
				{message.length}/500
			</span>
			<div className="flex justify-end gap-2">
				<Button disabled={saving} onClick={onCancel} variant="ghost">
					Cancel
				</Button>
				<Button
					disabled={blank || saving}
					onClick={async () => {
						setSaving(true)
						try {
							await onSave(message.trim())
						} finally {
							setSaving(false)
						}
					}}
				>
					{saving ? <Spinner className="size-4" /> : null}
					Save feedback
				</Button>
			</div>
		</div>
	)
}

type ChangeRequestTarget =
	| { contentType: 'project'; contentId: Id<'projects'> }
	| { contentType: 'server'; contentId: Id<'servers'> }
	| { contentType: 'plugin'; contentId: Id<'plugins'> }

/** The state and actions for one listing's change request. */
function useChangeRequest(target: ChangeRequestTarget) {
	const projects = api.functions.projects.changeRequests
	const servers = api.functions.servers.changeRequests
	const plugins = api.functions.plugins.changeRequests
	const projectState = useQuery(
		projects.getState,
		target.contentType === 'project' ? { id: target.contentId } : 'skip',
	)
	const serverState = useQuery(
		servers.getState,
		target.contentType === 'server' ? { id: target.contentId } : 'skip',
	)
	const pluginState = useQuery(
		plugins.getState,
		target.contentType === 'plugin' ? { id: target.contentId } : 'skip',
	)
	const editProject = useMutation(projects.editFeedback)
	const editServer = useMutation(servers.editFeedback)
	const editPlugin = useMutation(plugins.editFeedback)
	const takeBackProject = useMutation(projects.takeBack)
	const takeBackServer = useMutation(servers.takeBack)

	const edit = (reason: string, expectedRevision?: number) => {
		if (target.contentType === 'project') {
			return editProject({
				id: target.contentId,
				reason,
				expectedRevision,
			})
		}
		if (target.contentType === 'server') {
			return editServer({
				id: target.contentId,
				reason,
				expectedRevision,
			})
		}
		return editPlugin({ id: target.contentId, reason, expectedRevision })
	}
	const takeBack =
		target.contentType === 'plugin'
			? undefined
			: (expectedRevision?: number) =>
					target.contentType === 'project'
						? takeBackProject({
								id: target.contentId,
								expectedRevision,
							})
						: takeBackServer({
								id: target.contentId,
								expectedRevision,
							})
	return {
		state: projectState ?? serverState ?? pluginState,
		edit,
		takeBack,
	}
}

/**
 * The feedback the creator was last given. While a change request is still
 * with the creator, it can be corrected, and for add-ons, resource packs and
 * servers taken back, from here.
 */
export function ChangeRequestCard({
	revision,
	text,
	onTakenBack,
	...target
}: ChangeRequestTarget & {
	revision?: number
	text?: string
	/** Called after the submission returned to the review queue. */
	onTakenBack?: () => void
}) {
	const { state, edit, takeBack } = useChangeRequest(
		target as ChangeRequestTarget,
	)
	const [editing, setEditing] = useState(false)
	const [busy, setBusy] = useState(false)

	if (!state) {
		return <FeedbackCard text={text} />
	}

	const save = async (message: string) => {
		try {
			await edit(message, revision)
			setEditing(false)
			toast.success('Feedback updated. The creator sees the new message.')
		} catch (error) {
			toast.error(userFacingError(error, 'Could not update the feedback'))
		}
	}
	const withdraw = async () => {
		if (!takeBack) {
			return
		}
		setBusy(true)
		try {
			await takeBack(revision)
			toast.success('Taken back. It is in the review queue again.')
			onTakenBack?.()
		} catch (error) {
			toast.error(userFacingError(error, 'Could not take it back'))
		} finally {
			setBusy(false)
		}
	}

	return (
		<RailCard className="flex flex-col gap-3 px-4 py-3.5">
			<h2 className="font-semibold text-sm">Changes requested</h2>
			{editing ? (
				<FeedbackEditor
					initial={text ?? ''}
					onCancel={() => setEditing(false)}
					onSave={save}
				/>
			) : (
				<>
					<p className="whitespace-pre-wrap text-muted-foreground text-sm">
						{text}
					</p>
					<div className="flex flex-wrap gap-2">
						<Button
							disabled={busy}
							onClick={() => setEditing(true)}
							variant="outline"
						>
							Edit feedback
						</Button>
						{takeBack ? (
							<AlertDialog>
								<AlertDialogTrigger
									disabled={busy || !state.canTakeBack}
									render={<Button variant="outline" />}
								>
									{busy ? (
										<Spinner className="size-4" />
									) : null}
									Take back
								</AlertDialogTrigger>
								<AlertDialogContent>
									<AlertDialogHeader>
										<AlertDialogTitle>
											Take back this change request?
										</AlertDialogTitle>
										<AlertDialogDescription>
											The submission goes back to the
											review queue as it was, so you or
											another moderator can decide again.
											The creator is told it is back in
											review.
										</AlertDialogDescription>
									</AlertDialogHeader>
									<AlertDialogFooter>
										<AlertDialogCancel>
											Cancel
										</AlertDialogCancel>
										<AlertDialogAction onClick={withdraw}>
											Take back
										</AlertDialogAction>
									</AlertDialogFooter>
								</AlertDialogContent>
							</AlertDialog>
						) : null}
					</div>
					{state.takeBackBlocked ? (
						<p className="text-[13px] text-muted-foreground">
							{state.takeBackBlocked}
						</p>
					) : null}
				</>
			)}
		</RailCard>
	)
}
