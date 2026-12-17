'use client'

import {
	Delete02Icon,
	Download04Icon,
	Package01Icon,
	Refresh01Icon,
} from '@hugeicons/core-free-icons'
import { HugeiconsIcon } from '@hugeicons/react'
import { useAction, useMutation, useQuery } from 'convex/react'
import type { FunctionReturnType } from 'convex/server'
import Link from 'next/link'
import { useState } from 'react'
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
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import {
	Empty,
	EmptyDescription,
	EmptyHeader,
	EmptyTitle,
} from '@/components/ui/empty'
import { Skeleton } from '@/components/ui/skeleton'
import { Spinner } from '@/components/ui/spinner'
import { ListingReviewBadge } from '@/components/user-dashboard/listing-review-state'
import { ReleaseDetailsDialog } from '@/components/user-dashboard/projects/versions/release-details-dialog'
import { api } from '@/convex/_generated/api'
import type { Id } from '@/convex/_generated/dataModel'
import { contentEditHref } from '@/lib/content-routes'
import { formatDate } from '@/lib/format'
import type { ProjectType } from '@/lib/project-artifacts'
import { userFacingError } from '@/lib/user-facing-error'

function formatBytes(bytes: number): string {
	if (bytes === 0) {
		return '0 B'
	}
	const sizes = ['B', 'KB', 'MB', 'GB']
	const i = Math.floor(Math.log(bytes) / Math.log(1024))
	return `${(bytes / 1024 ** i).toFixed(i ? 1 : 0)} ${sizes[i]}`
}

interface ProjectVersionsFormProps {
	projectType: ProjectType
	projectId: Id<'projects'>
}

function VersionValidationBadge({ status }: { status?: string }) {
	let label = 'Valid'
	let variant: 'destructive' | 'outline' | 'secondary' = 'outline'
	if (status === 'invalid') {
		label = 'Rejected'
		variant = 'destructive'
	} else if (status === 'validating') {
		label = 'Validating'
		variant = 'secondary'
	} else if (status === 'pending') {
		label = 'Pending'
		variant = 'secondary'
	}

	return <Badge variant={variant}>{label}</Badge>
}

function VersionDownloadButton({
	downloadUrl,
	fileName,
}: {
	downloadUrl?: string
	fileName: string
}) {
	if (!downloadUrl) {
		return null
	}

	return (
		<Button
			nativeButton={false}
			render={
				<a
					aria-label={`Download ${fileName}`}
					href={downloadUrl}
					rel="noreferrer"
					target="_blank"
				/>
			}
			size="sm"
			variant="outline"
		>
			<HugeiconsIcon className="size-4" icon={Download04Icon} />
			Download
		</Button>
	)
}

function RetryValidationButton({
	isLoading,
	onRetry,
	visible,
}: {
	isLoading: boolean
	onRetry: () => void
	visible: boolean
}) {
	if (!visible) {
		return null
	}

	return (
		<Button
			disabled={isLoading}
			onClick={onRetry}
			size="sm"
			type="button"
			variant="outline"
		>
			{isLoading ? (
				<Spinner className="size-4" />
			) : (
				<HugeiconsIcon className="size-4" icon={Refresh01Icon} />
			)}
			Retry
		</Button>
	)
}

type CreatorRelease = NonNullable<
	FunctionReturnType<typeof api.functions.projects.versions.list>
>[number]

/** A version's number, its badges, and a note when its file was lost. */
function VersionStatus({ version }: { version: CreatorRelease }) {
	return (
		<>
			<div className="flex items-center gap-2">
				<span className="font-mono font-semibold text-sm">
					v{version.version}
				</span>
				<VersionValidationBadge status={version.validationStatus} />
				{version.reviewStatus === 'pending' ? (
					<ListingReviewBadge status="pending" />
				) : null}
				{version.reviewStatus === 'rejected' ? (
					<Badge title={version.reviewReason} variant="destructive">
						Rejected
					</Badge>
				) : null}
				{version.fileMissing ? (
					<Badge variant="destructive">File missing</Badge>
				) : null}
				{version.breakingChanges ? (
					<Badge variant="destructive">Breaking</Badge>
				) : null}
				{version.gameVersions && version.gameVersions.length > 0 && (
					<div className="flex flex-wrap gap-1">
						{version.gameVersions.map((gv) => (
							<Badge key={gv} variant="secondary">
								{gv}
							</Badge>
						))}
					</div>
				)}
			</div>
			{version.fileMissing ? (
				<p className="text-destructive text-xs">
					This version&apos;s file was lost from storage, so it
					can&apos;t be downloaded. Delete this version and upload the
					file again.
				</p>
			) : null}
		</>
	)
}

export function ProjectVersionsForm({
	projectType,
	projectId,
}: ProjectVersionsFormProps) {
	const versions = useQuery(api.functions.projects.versions.list, {
		projectId,
	})
	const deleteVersion = useAction(
		api.functions.projects.artifactDelivery.remove,
	)
	const retryValidation = useMutation(
		api.functions.projects.versions.retryValidation,
	)
	const [deletingId, setDeletingId] = useState<Id<'projectVersions'> | null>(
		null,
	)
	const [retryingId, setRetryingId] = useState<Id<'projectVersions'> | null>(
		null,
	)

	const handleDelete = async (id: Id<'projectVersions'>, version: string) => {
		setDeletingId(id)
		try {
			await deleteVersion({ id })
			toast.success(`Release ${version} deleted`)
		} catch (err) {
			toast.error(userFacingError(err, 'Failed to delete release'))
		} finally {
			setDeletingId(null)
		}
	}

	const handleRetryValidation = async (id: Id<'projectVersions'>) => {
		setRetryingId(id)
		try {
			await retryValidation({ versionId: id })
			toast.success('Artifact validation queued again')
		} catch (err) {
			toast.error(userFacingError(err, 'Failed to retry validation'))
		} finally {
			setRetryingId(null)
		}
	}

	const renderVersionsContent = () => {
		if (versions === undefined) {
			return (
				<div className="space-y-3">
					{Array.from({ length: 3 }).map((_, i) => (
						// biome-ignore lint/suspicious/noArrayIndexKey: skeleton list
						<Skeleton className="h-16 w-full rounded-md" key={i} />
					))}
				</div>
			)
		}

		if (versions.length === 0) {
			return (
				<Empty>
					<EmptyHeader>
						<EmptyTitle>No releases yet</EmptyTitle>
						<EmptyDescription>
							Publish your first release to let users download
							your listing.
						</EmptyDescription>
					</EmptyHeader>
				</Empty>
			)
		}

		return (
			<div className="divide-y rounded-md border">
				{versions.map((version) => (
					<div
						className="flex items-center justify-between gap-4 p-4"
						key={version._id}
					>
						<div className="min-w-0 flex-1 space-y-1">
							<VersionStatus version={version} />
							{version.reviewStatus === 'rejected' &&
							version.reviewReason ? (
								<p className="text-destructive text-xs">
									Rejected: {version.reviewReason}
								</p>
							) : null}
							<p className="truncate text-muted-foreground text-xs">
								{version.fileName} &bull;{' '}
								{formatBytes(version.fileSize)} &bull;{' '}
								<HugeiconsIcon
									className="inline size-3"
									icon={Download04Icon}
								/>{' '}
								{version.downloads.toLocaleString()} &bull;{' '}
								{formatDate(version.createdAt)}
							</p>
							{version.validationError && (
								<p className="text-destructive text-xs">
									{version.validationError}
								</p>
							)}
						</div>

						<div className="flex items-center gap-2">
							<RetryValidationButton
								isLoading={retryingId === version._id}
								onRetry={() =>
									handleRetryValidation(version._id)
								}
								visible={
									version.validationCode ===
									'VALIDATOR_UNAVAILABLE'
								}
							/>
							<VersionDownloadButton
								downloadUrl={version.downloadUrl}
								fileName={version.fileName}
							/>
							<ReleaseDetailsDialog
								projectId={projectId}
								version={version.version}
								versionId={version._id}
							/>

							<AlertDialog>
								<AlertDialogTrigger
									render={
										<Button
											className="text-destructive hover:bg-destructive/10 hover:text-destructive"
											disabled={
												deletingId === version._id
											}
											nativeButton={true}
											size="icon"
											variant="ghost"
										/>
									}
								>
									{deletingId === version._id ? (
										<Spinner className="size-4" />
									) : (
										<HugeiconsIcon
											className="size-4"
											icon={Delete02Icon}
										/>
									)}
								</AlertDialogTrigger>
								<AlertDialogContent>
									<AlertDialogHeader>
										<AlertDialogTitle>
											{`Delete release ${version.version}?`}
										</AlertDialogTitle>
										<AlertDialogDescription>
											This will permanently delete the
											release file and all associated
											data. This action cannot be undone.
										</AlertDialogDescription>
									</AlertDialogHeader>
									<AlertDialogFooter>
										<AlertDialogCancel>
											Cancel
										</AlertDialogCancel>
										<AlertDialogAction
											className="bg-destructive text-destructive-foreground hover:bg-destructive/90"
											onClick={() =>
												handleDelete(
													version._id,
													version.version,
												)
											}
										>
											Delete
										</AlertDialogAction>
									</AlertDialogFooter>
								</AlertDialogContent>
							</AlertDialog>
						</div>
					</div>
				))}
			</div>
		)
	}

	return (
		<div className="space-y-6">
			<div className="flex items-center justify-between">
				<div>
					<h2 className="font-semibold text-lg">Releases</h2>
					<p className="text-muted-foreground text-sm">
						Upload versions and track validation and moderator
						review
					</p>
				</div>
				<Button
					nativeButton={false}
					render={
						<Link
							href={`${contentEditHref(projectType, projectId)}/versions/add`}
						/>
					}
				>
					<HugeiconsIcon className="size-4" icon={Package01Icon} />
					Add version
				</Button>
			</div>

			{renderVersionsContent()}
		</div>
	)
}
