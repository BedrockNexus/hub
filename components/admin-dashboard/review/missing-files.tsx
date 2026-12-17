'use client'

import { useQuery } from 'convex/react'
import type { Route } from 'next'
import Link from 'next/link'
import { Badge } from '@/components/ui/badge'
import { api } from '@/convex/_generated/api'
import { moderationReviewHref } from '@/lib/admin-review-navigation'
import { formatDate } from '@/lib/format'

/**
 * Releases whose file was lost from storage. Their creators were told to
 * upload them again; this shows moderators which listings are affected,
 * since nothing else in the queue points to a live listing with a lost file.
 */
export function MissingFiles() {
	const data = useQuery(api.functions.moderation.work.missingFiles, {})
	if (!data?.rows.length) {
		return null
	}
	return (
		<section
			aria-labelledby="missing-files-heading"
			className="rounded-lg border border-destructive/40 bg-destructive/5"
		>
			<div className="space-y-1 border-destructive/20 border-b px-4.5 py-3.5">
				<h2
					className="font-semibold text-destructive"
					id="missing-files-heading"
				>
					Missing files
				</h2>
				<p className="text-muted-foreground text-sm">
					These versions were lost from storage, so they can&apos;t be
					approved or downloaded. Their creators have been asked to
					upload them again. A version leaves this list once it is
					deleted.
				</p>
			</div>
			<ul className="divide-y divide-destructive/15">
				{data.rows.map((row) => (
					<li
						className="flex flex-wrap items-center justify-between gap-3 px-4.5 py-3"
						key={row.versionId}
					>
						<div className="flex min-w-0 flex-wrap items-center gap-2">
							<Link
								className="truncate font-medium hover:underline"
								href={
									moderationReviewHref(
										'projects',
										row.projectId,
										{
											projectType: row.projectType,
											releaseId: row.versionId,
										},
									) as Route
								}
							>
								{row.name}
							</Link>
							<span className="font-mono text-muted-foreground text-sm">
								{row.version}
							</span>
							{row.live ? (
								<Badge variant="outline">Public listing</Badge>
							) : null}
						</div>
						<span className="text-muted-foreground text-sm">
							Missing since {formatDate(row.missingSince)}
						</span>
					</li>
				))}
			</ul>
			{data.more ? (
				<p className="border-destructive/20 border-t px-4.5 py-3 text-muted-foreground text-xs">
					Showing the {data.rows.length} most recent.
				</p>
			) : null}
		</section>
	)
}
