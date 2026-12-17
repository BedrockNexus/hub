'use client'

import {
	Alert02Icon,
	Cancel01Icon,
	InformationCircleIcon,
	Tick02Icon,
} from '@hugeicons/core-free-icons'
import { HugeiconsIcon } from '@hugeicons/react'
import { useAction, useQuery } from 'convex/react'
import type { FunctionReturnType } from 'convex/server'
import { type ReactNode, useEffect, useState } from 'react'
import {
	DependencyName,
	KIND_HEADINGS,
} from '@/components/projects/detail/release-trust'
import { Button } from '@/components/ui/button'
import { Skeleton } from '@/components/ui/skeleton'
import { Spinner } from '@/components/ui/spinner'
import { api } from '@/convex/_generated/api'
import type { Id } from '@/convex/_generated/dataModel'
import { formatBytes } from '@/lib/plugins/format-registry'
import { cn } from '@/lib/utils'
import { ReviewSection } from './review-layout'

type ProjectVersion = NonNullable<
	FunctionReturnType<typeof api.functions.projects.projects.getAdminReview>
>['versions'][number]

type Tone = 'pass' | 'warning' | 'info' | 'fail'

const TONE_ICON = {
	pass: { icon: Tick02Icon, className: 'bg-online/15 text-online' },
	warning: { icon: Alert02Icon, className: 'bg-primary/15 text-primary' },
	info: {
		icon: InformationCircleIcon,
		className: 'bg-muted text-muted-foreground',
	},
	fail: {
		icon: Cancel01Icon,
		className: 'bg-destructive/15 text-destructive',
	},
}

function CheckRow({
	tone,
	label,
	value,
	paths,
}: {
	tone: Tone
	label: ReactNode
	value?: ReactNode
	paths?: string[]
}) {
	const { icon, className } = TONE_ICON[tone]
	return (
		<li className="flex items-start gap-3 border-b px-4.5 py-3 last:border-b-0">
			<span
				aria-hidden
				className={cn(
					'mt-0.5 flex size-5 shrink-0 items-center justify-center rounded-full',
					className,
				)}
			>
				<HugeiconsIcon icon={icon} size={12} strokeWidth={2.5} />
			</span>
			<span className="sr-only">
				{
					{
						pass: 'Passed',
						warning: 'Look at this',
						info: 'Note',
						fail: 'Failed',
					}[tone]
				}
				:
			</span>
			<div className="flex min-w-0 flex-1 flex-col gap-1">
				<span className="text-[14.5px]">{label}</span>
				{paths?.length ? (
					<ul className="flex flex-col gap-0.5 font-mono text-muted-foreground text-xs">
						{paths.map((path) => (
							<li className="break-all" key={path}>
								{path}
							</li>
						))}
					</ul>
				) : null}
			</div>
			{value ? (
				<span className="shrink-0 text-right font-mono text-[13px] text-muted-foreground">
					{value}
				</span>
			) : null}
		</li>
	)
}

function compareVersions(a: string, b: string) {
	const left = a.split('.').map(Number)
	const right = b.split('.').map(Number)
	for (let index = 0; index < Math.max(left.length, right.length); index++) {
		const difference = (left[index] ?? 0) - (right[index] ?? 0)
		if (difference) {
			return difference
		}
	}
	return a.localeCompare(b)
}

function gameVersionRange(versions?: string[]) {
	if (!versions?.length) {
		return undefined
	}
	const sorted = [...versions].sort(compareVersions)
	return sorted.length === 1 ? sorted[0] : `${sorted[0]} – ${sorted.at(-1)}`
}

export const FILE_MISSING_TEXT =
	"The file is missing from storage, so this version can't be approved or downloaded. Its creator has been asked to upload it again."

/**
 * Looks for a release's file in storage once, when a moderator opens it. A
 * missing file comes back on the release as `fileMissingAt`.
 */
export function ReleaseFileCheck({
	versionId,
}: {
	versionId: Id<'projectVersions'>
}) {
	const checkFile = useAction(
		api.functions.projects.artifactDelivery.checkFile,
	)
	useEffect(() => {
		checkFile({ versionId }).catch(() => undefined)
	}, [checkFile, versionId])
	return null
}

/** What the validator found in a release's file. */
export function AutomaticChecks({ version }: { version: ProjectVersion }) {
	return (
		<>
			<ReleaseFileCheck versionId={version._id} />
			{version.fileMissingAt ? (
				<ReviewSection
					aside={
						<span className="font-semibold text-[13.5px] text-destructive">
							Failed
						</span>
					}
					title="Automatic checks"
				>
					<ul>
						<CheckRow label={FILE_MISSING_TEXT} tone="fail" />
					</ul>
				</ReviewSection>
			) : (
				<ValidatorChecks version={version} />
			)}
		</>
	)
}

function ValidatorChecks({ version }: { version: ProjectVersion }) {
	const report = version.validationReport
	if (
		version.validationStatus === 'pending' ||
		version.validationStatus === 'validating'
	) {
		return (
			<ReviewSection title="Automatic checks">
				<p className="flex items-center gap-2.5 px-4.5 py-4 text-muted-foreground text-sm">
					<Spinner className="size-4" />
					The file is being checked.
				</p>
			</ReviewSection>
		)
	}
	if (version.validationStatus === 'invalid') {
		return (
			<ReviewSection
				aside={
					<span className="font-semibold text-[13.5px] text-destructive">
						Failed
					</span>
				}
				title="Automatic checks"
			>
				<ul>
					<CheckRow
						label={
							version.validationError ??
							'The file failed the checks.'
						}
						tone="fail"
						value={version.validationCode}
					/>
				</ul>
			</ReviewSection>
		)
	}
	const findings = report?.findings ?? []
	const warnings = findings.filter((finding) => finding.level === 'warning')
	const range = gameVersionRange(version.gameVersions)
	const modules = report?.scriptModules ?? []
	return (
		<ReviewSection
			aside={
				warnings.length ? (
					<span className="font-semibold text-[13.5px] text-primary">
						{warnings.length === 1
							? '1 thing to look at'
							: `${warnings.length} things to look at`}
					</span>
				) : (
					<span className="font-semibold text-[13.5px] text-online">
						All passed
					</span>
				)
			}
			title="Automatic checks"
		>
			<ul>
				<CheckRow
					label="File opens and every manifest is valid"
					tone="pass"
					value={
						report?.manifestCount
							? `${report.manifestCount} ${report.manifestCount === 1 ? 'manifest' : 'manifests'}`
							: undefined
					}
				/>
				{report?.checksVersion ? (
					<CheckRow
						label="No programs or system scripts inside"
						tone="pass"
						value={
							report.fileCount === undefined
								? undefined
								: `${report.fileCount} files`
						}
					/>
				) : (
					<CheckRow
						label="Uploaded before the content checks, so programs and scripts were not looked for"
						tone="info"
					/>
				)}
				<CheckRow
					label={range ? 'Game versions set' : 'No game versions set'}
					tone={range ? 'pass' : 'info'}
					value={range}
				/>
				{modules.length ? (
					<CheckRow
						label="Script modules"
						tone="pass"
						value={modules
							.map((module) =>
								module.version
									? `${module.name} ${module.version}`
									: module.name,
							)
							.join(', ')}
					/>
				) : null}
				{[
					...warnings,
					...findings.filter((f) => f.level === 'info'),
				].map((finding) => (
					<CheckRow
						key={finding.code}
						label={finding.message}
						paths={finding.paths}
						tone={finding.level}
					/>
				))}
			</ul>
		</ReviewSection>
	)
}

const MARK = {
	added: { sign: '+', className: 'text-online' },
	changed: { sign: '~', className: 'text-primary' },
	removed: { sign: '−', className: 'text-destructive' },
}
const FIRST_ROWS = 8

/** The files in a release compared with the current version's. */
export function FileChanges({
	versionId,
}: {
	versionId: Id<'projectVersions'>
}) {
	const changes = useQuery(
		api.functions.projects.releaseReview.getFileChanges,
		{
			versionId,
		},
	)
	const [all, setAll] = useState(false)
	if (changes === undefined) {
		return <Skeleton className="h-40 w-full rounded-lg" />
	}
	if (!changes) {
		return null
	}
	if (
		!(
			changes.listed &&
			(changes.previousListed || !changes.previousVersion)
		)
	) {
		return (
			<ReviewSection title="Files">
				<p className="px-4.5 py-4 text-muted-foreground text-sm">
					{changes.listed
						? `${changes.previousVersion} was uploaded before file lists were kept, so there is nothing to compare with. This version has ${changes.fileCount} files.`
						: 'This version was uploaded before file lists were kept, so its files cannot be compared.'}
				</p>
			</ReviewSection>
		)
	}
	const rows = all ? changes.rows : changes.rows.slice(0, FIRST_ROWS)
	const hidden = changes.rows.length - FIRST_ROWS
	const title = changes.previousVersion
		? `Files compared to ${changes.previousVersion}`
		: 'Files (first version)'
	return (
		<ReviewSection
			aside={
				<span className="flex flex-wrap gap-3 font-mono text-[13px]">
					<span className="text-online">+{changes.added} added</span>
					<span className="text-primary">
						{changes.changed} changed
					</span>
					<span className="text-destructive">
						{changes.removed} removed
					</span>
				</span>
			}
			title={title}
		>
			{rows.length ? (
				<ul>
					{rows.map((row) => (
						<li
							className="flex items-center gap-3 border-b px-4.5 py-2 font-mono text-[13px]"
							key={`${row.change}:${row.path}`}
						>
							<span
								aria-label={row.change}
								className={cn(
									'w-3.5',
									MARK[row.change].className,
								)}
								role="img"
							>
								{MARK[row.change].sign}
							</span>
							<span
								className="min-w-0 flex-1 truncate"
								title={row.path}
							>
								{row.path}
							</span>
							<span className="text-muted-foreground">
								{formatBytes(row.size)}
							</span>
						</li>
					))}
				</ul>
			) : (
				<p className="px-4.5 py-4 text-muted-foreground text-sm">
					Same files as {changes.previousVersion}.
				</p>
			)}
			<div className="flex flex-wrap items-center justify-between gap-2 px-4.5 py-2.5 text-[13px] text-muted-foreground">
				<span>
					{changes.unchanged} unchanged
					{changes.truncated
						? '. Very large packs are only partly listed.'
						: ''}
					{changes.rowsTruncated
						? ' Only the first 500 changes are shown.'
						: ''}
				</span>
				{hidden > 0 ? (
					<Button
						aria-expanded={all}
						onClick={() => setAll((value) => !value)}
						variant="ghost"
					>
						{all ? 'Show fewer' : `Show ${hidden} more`}
					</Button>
				) : null}
			</div>
		</ReviewSection>
	)
}

type ReviewDependencies = FunctionReturnType<
	typeof api.functions.projects.releaseReview.getDependencies
>
type ReviewDependency = ReviewDependencies['items'][number]

function DependencyRow({ item }: { item: ReviewDependency }) {
	return (
		<li className="flex flex-wrap items-center gap-x-3 gap-y-1 border-b px-4.5 py-2.5 text-sm last:border-b-0">
			<span
				className={cn(
					'w-32 shrink-0 text-[13px]',
					item.kind === 'incompatible'
						? 'text-destructive'
						: 'text-muted-foreground',
				)}
			>
				{KIND_HEADINGS[item.kind]}
			</span>
			<DependencyName item={item} />
			{item.listing ? (
				<span className="text-muted-foreground text-xs">
					{item.listing.kind}
				</span>
			) : null}
			{item.packUuid ? (
				<span className="font-mono text-muted-foreground text-xs [overflow-wrap:anywhere]">
					{item.packUuid}
				</span>
			) : null}
			{item.packVersion ? (
				<span className="font-mono text-muted-foreground text-xs">
					{item.packVersion}
				</span>
			) : null}
			<span className="ml-auto text-muted-foreground text-xs">
				{item.source === 'manifest'
					? 'From the pack manifest'
					: 'Listed by the creator'}
			</span>
		</li>
	)
}

/** What is known, or missing, about each source of dependencies. */
function dependencyNotes({
	items,
	manifestRead,
	hiddenCount,
}: ReviewDependencies) {
	const notes: string[] = []
	const fromCreator = items.filter((item) => item.source === 'creator').length
	if (fromCreator + hiddenCount === 0) {
		notes.push("The creator didn't add any dependencies to this version.")
	}
	if (hiddenCount > 0) {
		notes.push(
			hiddenCount === 1
				? 'One dependency the creator added is a listing that is no longer public, so it is not shown.'
				: `${hiddenCount} dependencies the creator added are listings that are no longer public, so they are not shown.`,
		)
	}
	if (!manifestRead) {
		notes.push(
			"The pack manifest wasn't read for this version: it was checked before pack details were kept.",
		)
	} else if (!items.some((item) => item.source === 'manifest')) {
		notes.push("The pack manifest doesn't name any other packs.")
	}
	return notes
}

function DependencyList({ data }: { data: ReviewDependencies }) {
	const notes = dependencyNotes(data)
	return (
		<>
			{data.items.length ? (
				<ul>
					{(
						['required', 'optional', 'incompatible'] as const
					).flatMap((kind) =>
						data.items
							.filter((item) => item.kind === kind)
							.map((item) => (
								<DependencyRow
									item={item}
									key={`${kind}:${item.source}:${
										item.listing?.targetId ??
										item.packUuid ??
										item.externalName
									}`}
								/>
							)),
					)}
				</ul>
			) : null}
			{notes.length ? (
				<ul
					className={cn(
						'space-y-1 px-4.5 py-3 text-[13px] text-muted-foreground',
						data.items.length && 'border-t',
					)}
				>
					{notes.map((note) => (
						<li key={note}>{note}</li>
					))}
				</ul>
			) : null}
		</>
	)
}

function useReviewDependencies(versionId: Id<'projectVersions'>) {
	return useQuery(api.functions.projects.releaseReview.getDependencies, {
		versionId,
	})
}

/**
 * What the release needs or conflicts with: what the creator listed and what
 * the pack manifest names, and which of the two is empty. Shown while the
 * release is still pending.
 */
export function ReleaseDependencies({
	versionId,
}: {
	versionId: Id<'projectVersions'>
}) {
	const data = useReviewDependencies(versionId)
	if (data === undefined) {
		return <Skeleton className="h-24 w-full rounded-lg" />
	}
	return (
		<ReviewSection
			badge={data.items.length || undefined}
			title="Dependencies"
		>
			<DependencyList data={data} />
		</ReviewSection>
	)
}

/** The same list, for one row of a listing's versions table. */
export function VersionDependencies({
	versionId,
}: {
	versionId: Id<'projectVersions'>
}) {
	const data = useReviewDependencies(versionId)
	return (
		<section className="space-y-3">
			<h3 className="font-semibold text-sm">Dependencies</h3>
			{data === undefined ? (
				<Skeleton className="h-16 w-full rounded-md" />
			) : (
				<div className="rounded-md border bg-card">
					<DependencyList data={data} />
				</div>
			)}
		</section>
	)
}
