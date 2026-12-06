import type { Metadata } from 'next'
import { notFound, permanentRedirect } from 'next/navigation'
import { cache } from 'react'
import { api } from '@/convex/_generated/api'
import { cachedQuery } from '@/lib/cached-query'
import { projectReference } from '@/lib/content-reference'
import {
	type ContentSearchParams,
	contentHref,
	legacyContentSection,
	withContentSearch,
} from '@/lib/content-routes'
import { normalizeProjectType, type ProjectType } from '@/lib/project-artifacts'
import { projectMetadataSeoProperties } from '@/lib/project-metadata'
import { renderMarkdown } from '@/lib/rendered-markdown'
import { absoluteUrl, truncateDescription } from '@/lib/seo'
import { socialMetadata } from '@/lib/social-metadata'
import {
	ProjectDetailShell,
	type ProjectDetailTab,
} from './project-detail-shell'

export interface ContentPageProps {
	params: Promise<{ slug: string; section?: string[] }>
	searchParams?: Promise<ContentSearchParams>
}

const getContent = cache(async (slug: string, type: ProjectType) => {
	const project = await cachedQuery(
		api.functions.projects.projects.getPublishedBySlug,
		{ slug },
	)
	if (!project || normalizeProjectType(project.type) !== type) {
		notFound()
	}
	return project
})

function resolveSection(section: string[] = []): {
	tab: ProjectDetailTab
	version?: string
} {
	if (!section.length) {
		return { tab: 'description' }
	}
	if (
		section.length === 1 &&
		['gallery', 'reviews', 'releases', 'versions', 'changelog'].includes(
			section[0],
		)
	) {
		return {
			tab:
				section[0] === 'versions' || section[0] === 'changelog'
					? 'releases'
					: (section[0] as ProjectDetailTab),
		}
	}
	if (
		section.length === 2 &&
		(section[0] === 'releases' || section[0] === 'versions')
	) {
		return { tab: 'releases', version: section[1] }
	}
	notFound()
}

export async function contentMetadata(
	{ params }: ContentPageProps,
	type: ProjectType,
): Promise<Metadata> {
	const { slug, section } = await params
	const { tab, version } = resolveSection(section)
	const project = await getContent(slug, type)
	const release = version
		? await cachedQuery(
				api.functions.projects.versions.getPublicByVersion,
				{
					slug,
					version,
				},
			)
		: null
	if (version && !release) {
		notFound()
	}
	const sectionTitles = {
		description: '',
		releases: 'Versions',
		gallery: 'Gallery',
		reviews: 'Reviews',
	}
	let title = project.name
	if (version) {
		title = `${project.name} ${version}`
	} else if (tab !== 'description') {
		title = `${project.name} - ${sectionTitles[tab]}`
	}

	const description = truncateDescription(
		release?.changelog || project.summary,
	)
	const path =
		contentHref(type, project.slug, project._id, project.publicId) +
		legacyContentSection(section)
	return {
		title,
		description,
		alternates: { canonical: absoluteUrl(path) },
		...(await socialMetadata(title, description, path, {
			bannerUrl: project.bannerUrl,
			iconUrl: project.iconUrl,
		})),
	}
}

/** The Markdown the active tab shows, rendered here instead of in the browser. */
async function tabMarkdown(
	project: Awaited<ReturnType<typeof getContent>>,
	tab: ProjectDetailTab,
	version: string | undefined,
) {
	if (tab === 'description') {
		return renderMarkdown([{ content: project.description }])
	}
	if (tab !== 'releases') {
		return undefined
	}
	const releases = await cachedQuery(
		api.functions.projects.versions.listPublic,
		{ projectId: project._id },
	)
	return renderMarkdown(
		(releases ?? [])
			.filter((release) => !version || release.version === version)
			.map((release) => ({ content: release.changelog })),
	)
}

export async function ContentPage({
	params,
	searchParams,
	type,
}: ContentPageProps & { type: ProjectType }) {
	const { slug, section } = await params
	const { tab, version } = resolveSection(section)
	const project = await getContent(slug, type)
	if (version) {
		const release = await cachedQuery(
			api.functions.projects.versions.getPublicByVersion,
			{ slug, version },
		)
		if (!release) {
			notFound()
		}
	}
	if (
		slug !== projectReference(type, project._id, project.publicId) ||
		section?.[0] === 'versions' ||
		section?.[0] === 'changelog'
	) {
		permanentRedirect(
			withContentSearch(
				contentHref(type, project.slug, project._id, project.publicId) +
					legacyContentSection(section),
				(await searchParams) ?? {},
			),
		)
	}
	const jsonLd = {
		'@context': 'https://schema.org',
		'@type': 'SoftwareApplication',
		name: project.name,
		description: project.summary,
		url: absoluteUrl(
			contentHref(type, project.slug, project._id, project.publicId),
		),
		image: project.bannerUrl || project.iconUrl || undefined,
		applicationCategory: 'GameApplication',
		operatingSystem: 'Minecraft Bedrock Edition',
		softwareVersion: project.latestVersion?.version,
		additionalProperty: project.metadata
			? projectMetadataSeoProperties(project.metadata)
			: undefined,
		aggregateRating:
			project.reviewCount > 0
				? {
						'@type': 'AggregateRating',
						ratingValue: project.averageRating,
						reviewCount: project.reviewCount,
					}
				: undefined,
	}

	return (
		<>
			{tab === 'description' ? (
				<script
					// biome-ignore lint/security/noDangerouslySetInnerHtml: JSON-LD escapes '<'.
					dangerouslySetInnerHTML={{
						__html: JSON.stringify(jsonLd).replace(/</g, '\\u003c'),
					}}
					type="application/ld+json"
				/>
			) : null}
			<ProjectDetailShell
				activeTab={tab}
				expectedType={type}
				releaseVersion={version}
				renderedMarkdown={await tabMarkdown(project, tab, version)}
				slug={slug}
			/>
		</>
	)
}
