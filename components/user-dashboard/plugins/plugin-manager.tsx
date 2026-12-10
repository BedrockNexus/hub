'use client'

import {
	Add01Icon,
	Alert02Icon,
	CheckmarkCircle02Icon,
	GithubIcon,
	Package01Icon,
	RepositoryIcon,
} from '@hugeicons/core-free-icons'
import { HugeiconsIcon } from '@hugeicons/react'
import { useConvexAuth, useQuery } from 'convex/react'
import type { Route } from 'next'
import Link from 'next/link'
import {
	Stat,
	StatDescription,
	StatIndicator,
	StatLabel,
	StatValue,
} from '@/components/dice-ui/stat'
import { DashboardPageShell } from '@/components/plugins/dashboard-page-shell'
import {
	type PluginListRow,
	PluginListTable,
} from '@/components/plugins/plugin-list-table'
import { buttonVariants } from '@/components/ui/button'
import { Card, CardContent } from '@/components/ui/card'
import { DashboardTableSkeleton } from '@/components/user-dashboard/dashboard-table-skeleton'
import { api } from '@/convex/_generated/api'
import { creatorListingState } from '@/lib/creator-listing-state'
import { createPluginDashboardId } from '@/lib/plugins/plugin-dashboard-id'
import {
	type PluginContentKind,
	pluginDashboardHref,
	pluginHref,
} from '@/lib/plugins/plugin-href'
import { cn } from '@/lib/utils'

const statusIcons = { connected: CheckmarkCircle02Icon, processing: GithubIcon }

const statusMessages = {
	processing:
		'GitHub installation is in progress. Check your connected repositories in a moment.',
	connected:
		'The GitHub App is connected and its public repositories are synchronized.',
	'configuration-error': 'The GitHub App credentials are not configured yet.',
	'invalid-callback': 'GitHub returned an incomplete installation callback.',
	'connection-failed':
		'The installation could not be verified. Start the GitHub flow again.',
	'install-failed':
		'The GitHub connection could not be started. Try again in a moment.',
	'rate-limited':
		'Too many GitHub connection attempts. Wait a few minutes, then try again.',
} as const

/** Wording for the plugin and mod sections of the dashboard. */
const COPY = {
	plugins: {
		title: 'Plugins',
		noun: 'plugin',
		addHref: '/dashboard/plugins/new',
		addLabel: 'Add plugin',
		countDetail: 'Drafts and published plugins',
		emptyTitle: 'Add your first plugin',
	},
	mods: {
		title: 'Mods',
		noun: 'mod',
		addHref: '/dashboard/mods/new',
		addLabel: 'Add mod',
		countDetail: 'Drafts and published mods',
		emptyTitle: 'Add your first mod',
	},
} as const

/** A row's settings link, and its public page (under /mods for a mod). */
function rowLinks(
	row: {
		draft?: { projectType?: 'plugin' | 'mod' }
		project:
			| (Parameters<typeof creatorListingState>[0] & {
					slug: string
					platform: { type: 'software' | 'loader' } | null
			  })
			| null
	},
	dashboardKey: string | null,
) {
	const kind = rowKind(row)
	const published = creatorListingState(row.project ?? {}).published
	return {
		manageHref:
			row.draft && dashboardKey
				? pluginDashboardHref(kind, dashboardKey)
				: null,
		publicHref:
			published && row.project
				? pluginHref(kind, dashboardKey ?? row.project.slug)
				: null,
	}
}

function rowKind(row: {
	draft?: { projectType?: 'plugin' | 'mod' }
	project: { platform: { type: 'software' | 'loader' } | null } | null
}): PluginContentKind {
	return row.draft?.projectType === 'mod' ||
		row.project?.platform?.type === 'loader'
		? 'mods'
		: 'plugins'
}

/** The plugins or the mods you publish: one section each. */
export function PluginManager({
	github,
	account,
	kind,
}: {
	github?: string
	account?: string
	kind: PluginContentKind
}) {
	const copy = COPY[kind]
	const params = { github, account }
	const { isAuthenticated } = useConvexAuth()
	const projects = useQuery(
		api.functions.plugins.projects.listMine,
		isAuthenticated ? {} : 'skip',
	)
	const drafts = useQuery(
		api.functions.plugins.publishing.model.listMine,
		isAuthenticated ? {} : 'skip',
	)
	const installations = useQuery(
		api.functions.plugins.github.installations.listMine,
		isAuthenticated ? {} : 'skip',
	)
	if (!(projects && drafts && installations)) {
		return <DashboardTableSkeleton />
	}
	const draftByProjectId = new Map(
		drafts
			.filter(({ draft }) => draft.projectId)
			.map((entry) => [entry.draft.projectId as string, entry]),
	)
	const projectIds = new Set(
		projects.map((project) => project.projectId as string),
	)
	const rows = [
		...projects.map((project) => {
			const draftEntry = draftByProjectId.get(project.projectId as string)
			return {
				key: project.projectId as string,
				project,
				draft: draftEntry?.draft,
				stage: draftEntry?.stage,
				latestDraftVersion: draftEntry?.latestVersion,
				repository: draftEntry?.repository,
			}
		}),
		...drafts
			.filter(
				({ draft }) =>
					!(
						draft.projectId &&
						projectIds.has(draft.projectId as string)
					),
			)
			.map(({ draft, repository, stage, latestVersion }) => ({
				key: draft._id as string,
				project: null,
				draft,
				stage,
				latestDraftVersion: latestVersion,
				repository,
			})),
	]
		.filter((row) => rowKind(row) === kind)
		.sort(
			(left, right) =>
				(right.project?.updatedAt ?? right.draft?.updatedAt ?? 0) -
				(left.project?.updatedAt ?? left.draft?.updatedAt ?? 0),
		)
	const tableRows: PluginListRow[] = rows.map((row) => {
		const dashboardKey = row.repository
			? createPluginDashboardId(row.repository.githubRepositoryId)
			: null
		const { manageHref, publicHref } = rowLinks(row, dashboardKey)
		return {
			key: row.key,
			listingId: row.key,
			draftId: row.draft?._id,
			slug: row.draft?.slug ?? row.project?.slug ?? row.key,
			status: row.project?.status ?? 'draft',
			visibility: row.project?.visibility,
			moderationStatus: row.project?.moderationStatus,
			submissionStatus: row.project?.submissionStatus,
			submissionReason: row.project?.submissionReason,
			moderationReason: row.project?.moderationReason,
			hasDraftChanges: row.project?.hasDraftChanges,
			releaseStage: row.stage,
			name:
				row.project?.name ?? row.draft?.name ?? `Unnamed ${copy.noun}`,
			dashboardKey,
			repository: row.repository
				? {
						fullName: row.repository.fullName,
						htmlUrl: row.repository.htmlUrl,
					}
				: (row.project?.repository ?? null),
			version:
				row.project?.latestVersion?.version ??
				row.latestDraftVersion ??
				null,
			updatedAt: row.project?.updatedAt ?? row.draft?.updatedAt ?? 0,
			manageHref,
			publicHref,
		}
	})
	const connectedRepositories = installations.reduce(
		(total, installation) => total + installation.repositories.length,
		0,
	)
	const publishedProjects = rows.filter(
		(row) => row.project && creatorListingState(row.project).published,
	)
	const status =
		params.github && Object.hasOwn(statusMessages, params.github)
			? statusMessages[params.github as keyof typeof statusMessages]
			: null

	return (
		<DashboardPageShell
			actions={
				<Link className={buttonVariants()} href={copy.addHref as Route}>
					<HugeiconsIcon className="size-4" icon={Add01Icon} />
					{copy.addLabel}
				</Link>
			}
			description="Connect repositories, build on every push, and send the builds you choose to moderator review."
			eyebrow="GitHub-native publishing"
			title={copy.title}
		>
			{status ? (
				<div className="flex items-start gap-3 rounded-md border bg-card p-4 text-sm">
					<HugeiconsIcon
						className={cn('mt-0.5 size-5 shrink-0', {
							'text-primary': github === 'connected',
							'text-muted-foreground': github === 'processing',
							'text-destructive':
								github !== 'connected' &&
								github !== 'processing',
						})}
						icon={
							statusIcons[github as keyof typeof statusIcons] ??
							Alert02Icon
						}
					/>
					<p>
						{status}
						{params.account
							? ` Connected account: ${params.account}.`
							: ''}
					</p>
				</div>
			) : null}

			<div className="grid gap-4 sm:grid-cols-3">
				{[
					{
						label: copy.title,
						value: rows.length.toString(),
						detail: copy.countDetail,
						icon: Package01Icon,
						color: 'default' as const,
					},
					{
						label: 'Connected repositories',
						value: connectedRepositories.toString(),
						detail: 'Public repositories available',
						icon: RepositoryIcon,
						color: 'info' as const,
					},
					{
						label: 'Published',
						value: publishedProjects.length.toString(),
						detail: 'Approved listings',
						icon: CheckmarkCircle02Icon,
						color: 'success' as const,
					},
				].map((metric) => (
					<Stat className="shadow-none" key={metric.label}>
						<StatLabel>{metric.label}</StatLabel>
						<StatIndicator color={metric.color} variant="icon">
							<HugeiconsIcon icon={metric.icon} />
						</StatIndicator>
						<StatValue>{metric.value}</StatValue>
						<StatDescription>{metric.detail}</StatDescription>
					</Stat>
				))}
			</div>

			{rows.length === 0 ? (
				<Card className="border-dashed shadow-none">
					<CardContent className="flex min-h-72 flex-col items-center justify-center p-8 text-center">
						<span className="grid size-14 place-items-center rounded-md bg-primary text-primary-foreground">
							<HugeiconsIcon
								className="size-6"
								icon={Package01Icon}
							/>
						</span>
						<h2 className="mt-5 font-semibold text-lg">
							{copy.emptyTitle}
						</h2>
						<p className="mt-2 max-w-md text-muted-foreground text-sm leading-6">
							Choose a repository already granted to the GitHub
							App, or install the App during setup. Nothing
							becomes public until a moderator approves a version.
						</p>
						<Link
							className={cn(buttonVariants(), 'mt-5')}
							href={copy.addHref as Route}
						>
							<HugeiconsIcon
								className="size-4"
								icon={Add01Icon}
							/>
							{copy.addLabel}
						</Link>
					</CardContent>
				</Card>
			) : (
				<div className="flex flex-col gap-3">
					<PluginListTable rows={tableRows} />
					<a
						className="inline-flex items-center gap-1.5 self-end text-muted-foreground text-xs hover:text-foreground"
						href={`/api/github/install?for=${kind}`}
					>
						<HugeiconsIcon className="size-4" icon={GithubIcon} />
						Configure GitHub App
					</a>
				</div>
			)}
		</DashboardPageShell>
	)
}
