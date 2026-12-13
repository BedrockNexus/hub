'use client'

import {
	ArrowLeft02Icon,
	BookOpen01Icon,
	Bug01Icon,
	Clock01Icon,
	DiscordIcon,
	Download01Icon,
	FavouriteIcon,
	GlobeIcon,
	PlugSocketIcon,
	SourceCodeIcon,
} from '@hugeicons/core-free-icons'
import { HugeiconsIcon } from '@hugeicons/react'
import { useQuery } from 'convex/react'
import type { FunctionReturnType } from 'convex/server'
import { format, formatDistanceToNowStrict } from 'date-fns'
import type { Route } from 'next'
import Image from 'next/image'
import Link from 'next/link'
import { RecordView } from '@/components/analytics/record-view'
import {
	DetailTabs,
	ExternalLinkRow,
	KeyValue,
	SideCard,
} from '@/components/detail/detail-parts'
import { GalleryGrid } from '@/components/detail/gallery-grid'
import { OpenInApp } from '@/components/detail/open-in-app'
import { ReleaseHistory } from '@/components/detail/release-history'
import { VersionActions } from '@/components/detail/version-actions'
import { Markdown, type RenderedMarkdown } from '@/components/editor/markdown'
import { OwnerCard } from '@/components/owner/owner-card'
import { PluginReviews } from '@/components/plugins/detail/plugin-reviews'
import { RatingLabel, TagChip } from '@/components/servers/server-bits'
import { ListingSocialActions } from '@/components/social/social-buttons'
import { SoftwareLogo } from '@/components/software/software-logo'
import { buttonVariants } from '@/components/ui/button'
import { Card, CardContent } from '@/components/ui/card'
import { Skeleton } from '@/components/ui/skeleton'
import { api } from '@/convex/_generated/api'
import { appLink } from '@/lib/app-links'
import { formatBytes } from '@/lib/plugins/format-registry'
import { MOD_TARGET_LABELS, runsOnLabel } from '@/lib/plugins/mod-targets'
import {
	type PluginContentKind,
	pluginHref,
	pluginSectionPath,
} from '@/lib/plugins/plugin-href'
import { pluginReadmeUrlBase } from '@/lib/plugins/readme-urls'

export type PluginDetailTab = 'description' | 'gallery' | 'versions' | 'reviews'

type PluginDetail = NonNullable<
	FunctionReturnType<typeof api.functions.plugins.catalog.getProject>
>
type PluginVersion = PluginDetail['versions'][number]

type PluginProject = PluginDetail['project']
type ModFile = NonNullable<PluginVersion['release']>['files'][number]

/** A section of this plugin's (or mod's) page. */
function projectHref(project: PluginProject, section = '') {
	return pluginHref(project.kind, project.publicId, section) as Route
}

function tabHref(project: PluginProject, tab: PluginDetailTab) {
	return projectHref(project, tab === 'description' ? '' : `/${tab}`)
}

function versionHref(project: PluginProject, version: PluginVersion) {
	return projectHref(
		project,
		`/versions/${encodeURIComponent(version.normalizedVersion)}`,
	)
}

// Downloads stay under /plugins for every kind: the route serves both, and
// published download links must keep working. A mod picks its game or server
// build with ?target=.
function downloadHref(
	project: PluginProject,
	version: PluginVersion,
	target?: ModFile['target'],
) {
	const path = `/plugins/${project.publicId}/download/${version.normalizedVersion}`
	return (target ? `${path}?target=${target}` : path) as Route
}

/** A mod's game and server builds; empty for plugins. */
function modFiles(version: PluginVersion | undefined) {
	return version?.release?.files ?? []
}

/** README-style markdown: relative images and links point into the repo. */
function DetailSkeleton() {
	return (
		<div className="flex-1">
			<div className="border-b bg-surface-sunken">
				<div className="container mx-auto flex flex-wrap items-center gap-6 px-4 py-10 md:px-6">
					<Skeleton className="size-32" />
					<div className="flex flex-1 flex-col gap-3">
						<Skeleton className="h-4 w-40" />
						<Skeleton className="h-12 w-80 max-w-full" />
						<Skeleton className="h-5 w-full max-w-lg" />
					</div>
				</div>
			</div>
			<div className="container mx-auto grid gap-6 px-4 py-8 md:px-6 lg:grid-cols-[minmax(0,1fr)_18rem]">
				<Skeleton className="h-96" />
				<Skeleton className="h-96" />
			</div>
		</div>
	)
}

function PluginHero({
	detail,
	downloadable,
}: {
	detail: PluginDetail
	downloadable: PluginVersion | undefined
}) {
	const { project } = detail
	const asset = downloadable?.release?.asset
	const files = modFiles(downloadable)
	const extension = asset?.name.split('.').pop()
	const releaseFacts = [
		downloadable ? `v${downloadable.version}` : null,
		files.length > 0
			? runsOnLabel(files.map((file) => file.target))
			: extension
				? `.${extension}`
				: null,
		asset && files.length === 0 ? formatBytes(asset.size) : null,
	].filter(Boolean)
	const updatedAt = project.latestVersion?.publishedAt ?? project.updatedAt

	return (
		<section className="border-b bg-surface-sunken">
			<div className="container mx-auto flex flex-col gap-5 px-4 pt-7 pb-8 md:px-6">
				<div className="flex flex-wrap items-center gap-6">
					<div className="relative grid size-32 shrink-0 place-items-center overflow-hidden rounded-md bg-stone text-white">
						{project.iconUrl ? (
							<Image
								alt=""
								className="object-cover"
								fill
								priority
								sizes="128px"
								src={project.iconUrl}
							/>
						) : (
							<HugeiconsIcon
								aria-hidden
								className="size-14"
								icon={PlugSocketIcon}
							/>
						)}
					</div>
					<div className="flex min-w-0 flex-[1_1_24rem] flex-col gap-2.5">
						<h1 className="font-bold text-[clamp(2rem,4vw,3.25rem)] leading-none">
							{project.name}
						</h1>
						<p className="max-w-2xl text-[17px] text-muted-foreground">
							{project.summary}
						</p>
						<div className="flex flex-wrap items-center gap-x-5 gap-y-1.5 text-muted-foreground text-sm">
							{project.organization ? (
								<span>
									by{' '}
									<Link
										className="font-semibold text-ember-text hover:text-foreground"
										href={`/organizations/${project.organization.slug}`}
									>
										{project.organization.name}
									</Link>
								</span>
							) : project.creator ? (
								<span>
									by{' '}
									<Link
										className="font-semibold text-ember-text hover:text-foreground"
										href={`/user/${project.creator.username}`}
									>
										{project.creator.displayName}
									</Link>
								</span>
							) : null}
							<RatingLabel
								averageRating={project.ratingAverage}
								className="text-sm"
								reviewCount={project.ratingCount}
							/>
							<span className="inline-flex items-center gap-1.5">
								<HugeiconsIcon
									aria-hidden
									className="size-4"
									icon={Clock01Icon}
								/>
								Updated{' '}
								{formatDistanceToNowStrict(updatedAt, {
									addSuffix: true,
								})}
							</span>
						</div>
					</div>
					<div className="flex w-full flex-col gap-2.5 lg:w-72">
						<div className="flex gap-2">
							{downloadable ? (
								<Link
									className={buttonVariants({
										size: 'xl',
										variant: 'brand',
										className: 'min-w-0 flex-1',
									})}
									data-track="download_clicked"
									href={downloadHref(
										project,
										downloadable,
										files[0]?.target,
									)}
									prefetch={false}
									rel="nofollow"
								>
									<HugeiconsIcon
										data-icon="inline-start"
										icon={Download01Icon}
									/>
									{files.length > 1
										? `Download for ${MOD_TARGET_LABELS[files[0].target].toLowerCase()}`
										: 'Download'}
								</Link>
							) : (
								<p className="flex min-w-0 flex-1 items-center justify-center rounded-sm border border-dashed px-3 text-center text-muted-foreground text-sm">
									No downloadable version yet
								</p>
							)}
							<ListingSocialActions
								targetId={project.projectId}
								targetType="plugin"
							/>
						</div>
						{project.kind === 'mods' &&
						files.some((file) => file.target === 'client') ? (
							<OpenInApp
								href={appLink(
									'mods',
									project.publicId,
									'install',
								)}
							>
								Install with BedrockNexus
							</OpenInApp>
						) : null}
						{downloadable
							? files.slice(1).map((file) => (
									<Link
										className={buttonVariants({
											size: 'lg',
											variant: 'outline',
										})}
										data-track="download_clicked"
										href={downloadHref(
											project,
											downloadable,
											file.target,
										)}
										key={file.target}
										prefetch={false}
										rel="nofollow"
									>
										<HugeiconsIcon
											data-icon="inline-start"
											icon={Download01Icon}
										/>
										Download for{' '}
										{MOD_TARGET_LABELS[
											file.target
										].toLowerCase()}
									</Link>
								))
							: null}
						{releaseFacts.length > 0 ? (
							<p className="flex flex-wrap justify-center gap-x-3 font-mono text-muted-foreground text-xs">
								{releaseFacts.map((fact) => (
									<span key={fact}>{fact}</span>
								))}
							</p>
						) : null}
					</div>
				</div>
			</div>
		</section>
	)
}

function PluginVersions({
	detail,
	selectedVersion,
	renderedMarkdown,
}: {
	detail: PluginDetail
	selectedVersion?: string
	renderedMarkdown?: RenderedMarkdown
}) {
	const { project } = detail
	const entries = detail.versions
		.filter(
			(version) =>
				!selectedVersion ||
				version.normalizedVersion === selectedVersion,
		)
		.map((version) => ({
			id: version.normalizedVersion,
			version: version.version,
			title: `${project.name} ${version.version}`,
			href: versionHref(project, version),
			gameVersions: version.minecraftVersion
				? [version.minecraftVersion]
				: [],
			platform: project.platform.name,
			publishedAt: version.publishedAt,
			size: version.release?.asset
				? formatBytes(version.release.asset.size)
				: undefined,
			notes: (
				<div className="space-y-5">
					<section className="space-y-3">
						{selectedVersion ? (
							<h2 className="font-semibold text-lg">Changelog</h2>
						) : null}
						{version.changelog?.trim() ? (
							<Markdown
								content={version.changelog}
								relativeUrlBase={pluginReadmeUrlBase(
									detail.repository,
								)}
								rendered={renderedMarkdown}
							/>
						) : (
							<p className="text-muted-foreground text-sm">
								No changelog was provided for this release.
							</p>
						)}
					</section>
					{selectedVersion && version.release ? (
						<div className="space-y-2 border-t pt-4 text-sm">
							{version.release.files.length > 0 ? (
								<ul className="space-y-1">
									{version.release.files.map((file) => (
										<li key={file.target}>
											<a
												className="hover:underline"
												href={downloadHref(
													project,
													version,
													file.target,
												)}
												rel="nofollow"
											>
												{MOD_TARGET_LABELS[file.target]}
												: {file.name}
											</a>{' '}
											- {formatBytes(file.size)}
										</li>
									))}
								</ul>
							) : version.release.asset ? (
								<p>
									{version.release.asset.name} -{' '}
									{formatBytes(version.release.asset.size)}
								</p>
							) : null}
							<p>
								{project.platform.name}
								{version.minecraftVersion
									? ` - Minecraft ${version.minecraftVersion}`
									: ''}
							</p>
							<a
								className="font-mono hover:underline"
								href={`${detail.repository.htmlUrl}/commit/${version.release.commitSha}`}
								rel="noreferrer"
								target="_blank"
							>
								Commit {version.release.commitSha.slice(0, 7)}
							</a>
						</div>
					) : null}
				</div>
			),
			actions: (
				<VersionActions
					detailsHref={versionHref(project, version)}
					downloadUrl={
						version.release?.asset
							? downloadHref(project, version)
							: undefined
					}
					fileName={version.release?.asset?.name}
					version={version.version}
				/>
			),
		}))
	return (
		<div className="space-y-4">
			{selectedVersion ? (
				<Link
					className="text-muted-foreground text-sm hover:underline"
					href={projectHref(project, '/versions')}
				>
					Back to all versions
				</Link>
			) : null}
			{selectedVersion && entries[0] ? (
				<article className="overflow-hidden rounded-md border bg-card">
					<header className="flex flex-wrap items-start justify-between gap-4 border-b bg-muted/25 p-5 sm:p-6">
						<div>
							<h2 className="font-semibold text-2xl">
								{entries[0].title}
							</h2>
							<p className="mt-1 text-muted-foreground text-sm">
								{entries[0].publishedAt
									? format(
											entries[0].publishedAt,
											'MMM d, yyyy',
										)
									: 'Publication date unavailable'}
							</p>
						</div>
						{entries[0].actions}
					</header>
					<div className="p-5 sm:p-6">{entries[0].notes}</div>
				</article>
			) : (
				<ReleaseHistory entries={entries} />
			)}
		</div>
	)
}

/** The software's or loader's logo, when an admin uploaded one. */
function PlatformLogo({ logoUrl }: { logoUrl?: string }) {
	return logoUrl ? (
		<SoftwareLogo
			className="size-4 rounded-sm"
			logoUrl={logoUrl}
			size={16}
		/>
	) : null
}

function PluginSidebar({
	detail,
	downloadable,
}: {
	detail: PluginDetail
	downloadable: PluginVersion | undefined
}) {
	const { project, repository } = detail
	const runsOn = runsOnLabel(
		modFiles(downloadable).map((file) => file.target),
	)
	return (
		<aside className="flex min-w-0 flex-col gap-4">
			{project.categories.length > 0 ? (
				<SideCard title="Categories">
					<div className="flex flex-wrap gap-1.5">
						{project.categories.map((category) => (
							<Link
								href={
									`${pluginSectionPath(project.kind)}?category=${category.slug}` as Route
								}
								key={category.slug}
							>
								<TagChip>{category.name}</TagChip>
							</Link>
						))}
					</div>
				</SideCard>
			) : null}
			<SideCard title="Links">
				<div className="flex flex-col gap-2">
					{[
						{
							label: 'Report issues',
							href:
								detail.links.issues ??
								`${repository.htmlUrl}/issues`,
							icon: Bug01Icon,
						},
						{
							label: 'View source',
							href: repository.htmlUrl,
							icon: SourceCodeIcon,
						},
						{
							label: 'Visit wiki',
							href: detail.links.wiki,
							icon: BookOpen01Icon,
						},
						{
							label: 'Join Discord server',
							href: detail.links.discord,
							icon: DiscordIcon,
						},
						{
							label: 'Website',
							href: detail.links.website,
							icon: GlobeIcon,
						},
						{
							label: 'Support the creator',
							href: detail.links.donation,
							icon: FavouriteIcon,
						},
					].flatMap((link) =>
						link.href ? (
							<ExternalLinkRow
								href={link.href}
								icon={link.icon}
								key={link.label}
								label={link.label}
							/>
						) : (
							[]
						),
					)}
				</div>
			</SideCard>

			<SideCard title="Details">
				<dl>
					{project.platform.type === 'loader' ? (
						<KeyValue label="Mod loader">
							{project.platform.websiteUrl ? (
								<a
									className="inline-flex items-center gap-1.5 hover:underline"
									href={project.platform.websiteUrl}
									rel="noreferrer"
									target="_blank"
								>
									<PlatformLogo
										logoUrl={project.platform.logoUrl}
									/>
									{project.platform.name}
								</a>
							) : (
								<span className="inline-flex items-center gap-1.5">
									<PlatformLogo
										logoUrl={project.platform.logoUrl}
									/>
									{project.platform.name}
								</span>
							)}
						</KeyValue>
					) : (
						<KeyValue label="Server software">
							<Link
								className="inline-flex items-center gap-1.5 hover:underline"
								href={`/software/${project.platform.slug}`}
							>
								<PlatformLogo
									logoUrl={project.platform.logoUrl}
								/>
								{project.platform.name}
							</Link>
						</KeyValue>
					)}
					{runsOn ? (
						<KeyValue label="Runs on">{runsOn}</KeyValue>
					) : null}
					<KeyValue label="License">
						{project.license ?? 'Not specified'}
					</KeyValue>
					{detail.licenseCustom ? (
						<p className="whitespace-pre-line py-2 text-muted-foreground text-xs leading-5">
							{detail.licenseCustom}
						</p>
					) : null}
					{project.publishedAt ? (
						<KeyValue label="Published">
							{format(
								new Date(project.publishedAt),
								'MMM d, yyyy',
							)}
						</KeyValue>
					) : null}
					<KeyValue label="Updated">
						{format(
							new Date(
								project.latestVersion?.publishedAt ??
									project.updatedAt,
							),
							'MMM d, yyyy',
						)}
					</KeyValue>
				</dl>
				{project.platform.type === 'loader' ? (
					<p className="pt-2 text-muted-foreground text-xs leading-5">
						Needs {project.platform.name} installed. This mod is not
						made by or affiliated with the {project.platform.name}{' '}
						team.
					</p>
				) : null}
			</SideCard>

			<OwnerCard
				listing={{ targetType: 'plugin', targetId: project.projectId }}
				owner={
					project.organization
						? {
								type: 'organization',
								name: project.organization.name,
								slug: project.organization.slug,
								logo: project.organization.avatarUrl,
							}
						: project.creator
							? {
									type: 'user',
									username: project.creator.username,
									displayUsername:
										project.creator.displayName,
									image: project.creator.avatarUrl,
								}
							: null
				}
			/>
		</aside>
	)
}

/** A plugin's public page: the same layout and tabs as a project's. */
export function PluginDetailShell({
	activeTab,
	kind = 'plugins',
	slug,
	releaseVersion,
	renderedMarkdown,
}: {
	activeTab: PluginDetailTab
	/** The section the page was opened from, for the not-found message. */
	kind?: PluginContentKind
	slug: string
	releaseVersion?: string
	/** The description and changelogs, rendered by the page on the server. */
	renderedMarkdown?: RenderedMarkdown
}) {
	const detail = useQuery(api.functions.plugins.catalog.getProject, { slug })
	const gallery = useQuery(
		api.functions.plugins.gallery.listPublic,
		detail ? { pluginId: detail.project.projectId } : 'skip',
	)

	const noun = kind === 'mods' ? 'mod' : 'plugin'
	if (detail === undefined) {
		return <DetailSkeleton />
	}
	if (detail === null) {
		return (
			<main className="container mx-auto flex max-w-xl flex-col items-center gap-3 px-4 py-20 text-center">
				<h1 className="font-bold text-3xl">
					{noun === 'mod' ? 'Mod' : 'Plugin'} not found
				</h1>
				<p className="text-muted-foreground">
					This {noun} doesn&apos;t exist or is no longer published.
				</p>
				<Link
					className={buttonVariants({ className: 'mt-2' })}
					href={pluginSectionPath(kind)}
				>
					<HugeiconsIcon icon={ArrowLeft02Icon} />
					Back to {kind}
				</Link>
			</main>
		)
	}

	const { project } = detail
	const downloadable = detail.versions.find(
		(version) => version.release?.asset,
	)

	const tabContent = (() => {
		switch (activeTab) {
			case 'gallery':
				return (
					<GalleryGrid
						emptyDescription="The creator has not added screenshots yet."
						emptyTitle="No gallery images"
						items={gallery}
					/>
				)
			case 'versions':
				return (
					<PluginVersions
						detail={detail}
						renderedMarkdown={renderedMarkdown}
						selectedVersion={releaseVersion}
					/>
				)
			case 'reviews':
				return (
					<PluginReviews
						pluginId={project.projectId}
						pluginName={project.name}
						reviewCount={project.ratingCount}
					/>
				)
			default:
				return (
					<Card>
						<CardContent>
							{detail.description?.trim() ? (
								<Markdown
									content={detail.description}
									relativeUrlBase={pluginReadmeUrlBase(
										detail.repository,
									)}
									rendered={renderedMarkdown}
								/>
							) : (
								<p className="text-muted-foreground">
									{project.summary}
								</p>
							)}
						</CardContent>
					</Card>
				)
		}
	})()

	return (
		<main className="flex-1">
			<RecordView id={project.projectId} kind="plugin" />
			<PluginHero detail={detail} downloadable={downloadable} />

			<div className="container mx-auto grid gap-7 px-4 pt-7 pb-18 md:px-6 lg:grid-cols-[minmax(0,1fr)_18rem]">
				<div className="flex min-w-0 flex-col gap-6">
					<DetailTabs
						active={activeTab}
						label={`${project.kind === 'mods' ? 'Mod' : 'Plugin'} sections`}
						tabs={[
							{
								value: 'description',
								label: 'Description',
								href: tabHref(project, 'description'),
							},
							{
								value: 'gallery',
								label: 'Gallery',
								href: tabHref(project, 'gallery'),
								count: gallery?.length,
							},

							{
								value: 'versions',
								label: 'Versions',
								href: tabHref(project, 'versions'),
								count: detail.versions.length,
							},
							{
								value: 'reviews',
								label: 'Reviews',
								href: tabHref(project, 'reviews'),
								count: project.ratingCount,
							},
						]}
					/>
					{tabContent}
				</div>

				<PluginSidebar detail={detail} downloadable={downloadable} />
			</div>
		</main>
	)
}
