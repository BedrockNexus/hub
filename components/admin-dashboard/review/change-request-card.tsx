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

/**
 * The feedback the creator was last given. While a change request is still
 * with the creator, it can be corrected or taken back from here.
 */
export function ChangeRequestCard({
	projectId,
	revision,
	text,
	onTakenBack,
}: {
	projectId: Id<'projects'>
	revision?: number
	text?: string
	/** Called after the submission returned to the review queue. */
	onTakenBack: () => void
}) {
	const state = useQuery(api.functions.projects.changeRequests.getState, {
		id: projectId,
	})
	const editFeedback = useMutation(
		api.functions.projects.changeRequests.editFeedback,
	)
	const takeBack = useMutation(api.functions.projects.changeRequests.takeBack)
	const [editing, setEditing] = useState(false)
	const [busy, setBusy] = useState(false)

	if (!state) {
		return <FeedbackCard text={text} />
	}

	const save = async (message: string) => {
		try {
			await editFeedback({
				id: projectId,
				expectedRevision: revision,
				reason: message,
			})
			setEditing(false)
			toast.success('Feedback updated. The creator sees the new message.')
		} catch (error) {
			toast.error(userFacingError(error, 'Could not update the feedback'))
		}
	}
	const withdraw = async () => {
		setBusy(true)
		try {
			await takeBack({ id: projectId, expectedRevision: revision })
			toast.success('Taken back. It is in the review queue again.')
			onTakenBack()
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
						<AlertDialog>
							<AlertDialogTrigger
								disabled={busy || !state.canTakeBack}
								render={<Button variant="outline" />}
							>
								{busy ? <Spinner className="size-4" /> : null}
								Take back
							</AlertDialogTrigger>
							<AlertDialogContent>
								<AlertDialogHeader>
									<AlertDialogTitle>
										Take back this change request?
									</AlertDialogTitle>
									<AlertDialogDescription>
										The submission goes back to the review
										queue as it was, so you or another
										moderator can decide again. The creator
										is told it is back in review.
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
					</div>
					{state.canTakeBack ? null : (
						<p className="text-[13px] text-muted-foreground">
							The creator has started on the changes, so this can
							no longer be taken back. You can still edit the
							feedback.
						</p>
					)}
				</>
			)}
		</RailCard>
	)
}
