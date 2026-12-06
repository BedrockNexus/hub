import { ReleaseHistory } from '@/components/detail/release-history'
import { Markdown, type RenderedMarkdown } from '@/components/editor/markdown'
import { ProjectVersionActions } from '@/components/projects/detail/project-version-actions'
import type { Id } from '@/convex/_generated/dataModel'
import { contentHref } from '@/lib/content-routes'
import type { ProjectType } from '@/lib/project-artifacts'

export interface PublicProjectRelease {
	_id: Id<'projectVersions'>
	version: string
	downloadUrl: string
	downloads: number
	fileName: string
	fileSize: number
	gameVersions?: string[]
	minEngineVersion?: string
	breakingChanges: boolean
	validated: boolean
	reviewed: boolean
	sha256?: string
	changelog?: string
	createdAt: number
}

export function formatReleaseBytes(bytes: number) {
	if (bytes < 1024) {
		return `${bytes} B`
	}
	if (bytes < 1024 * 1024) {
		return `${(bytes / 1024).toFixed(1)} KB`
	}
	return `${(bytes / (1024 * 1024)).toFixed(1)} MB`
}

export function ProjectReleases({
	projectType,
	projectSlug,
	releases,
	renderedMarkdown,
}: {
	projectType: ProjectType
	projectSlug: string
	releases: PublicProjectRelease[] | undefined
	renderedMarkdown?: RenderedMarkdown
}) {
	return (
		<ReleaseHistory
			entries={releases?.map((release) => ({
				id: release._id,
				version: release.version,
				href: `${contentHref(projectType, projectSlug)}/releases/${encodeURIComponent(release.version)}`,
				gameVersions: release.gameVersions ?? [],
				platform: 'Bedrock',
				publishedAt: release.createdAt,
				downloads: release.downloads,
				size: formatReleaseBytes(release.fileSize),
				notes: release.changelog?.trim() ? (
					<Markdown
						content={release.changelog}
						rendered={renderedMarkdown}
					/>
				) : (
					<p className="text-muted-foreground text-sm">
						No changelog was provided for this release.
					</p>
				),
				actions: (
					<ProjectVersionActions
						downloadUrl={release.downloadUrl}
						fileName={release.fileName}
						projectSlug={projectSlug}
						projectType={projectType}
						version={release.version}
					/>
				),
			}))}
			showPlatformFilter={false}
		/>
	)
}
