import 'server-only'
import type { Metadata } from 'next'
import { notFound, permanentRedirect } from 'next/navigation'
import { PluginDetailShell } from '@/components/plugins/detail/plugin-detail-shell'
import { api } from '@/convex/_generated/api'
import { cachedQuery } from '@/lib/cached-query'
import { canonicalPlugin } from '@/lib/canonical-content'
import {
	type ContentSearchParams,
	withContentSearch,
} from '@/lib/content-routes'
import { type PluginContentKind, pluginHref } from '@/lib/plugins/plugin-href'
import { pluginReadmeUrlBase } from '@/lib/plugins/readme-urls'
import { renderMarkdown } from '@/lib/rendered-markdown'
import { absoluteUrl, truncateDescription } from '@/lib/seo'
import { socialMetadata } from '@/lib/social-metadata'

/*
 * The pages of a plugin or mod. /plugins/[slug] and /mods/[slug] are thin
 * routes over these; each passes its section so a listing opened under the
 * wrong one redirects to its canonical URL.
 */

export interface PluginRouteProps {
	params: Promise<{ slug: string }>
	searchParams?: Promise<ContentSearchParams>
}

export interface PluginReleaseRouteProps {
	params: Promise<{ slug: string; version: string }>
	searchParams?: Promise<ContentSearchParams>
}

export async function pluginMetadata(
	{ params }: Pick<PluginRouteProps, 'params'>,
	kind: PluginContentKind,
): Promise<Metadata> {
	const { slug } = await params
	const result = await cachedQuery(api.functions.plugins.catalog.getProject, {
		slug,
	})
	if (!result) {
		return {
			title: kind === 'mods' ? 'Mod not found' : 'Plugin not found',
			robots: { index: false, follow: false },
		}
	}
	const { project } = result
	const title = project.name
	const description = truncateDescription(project.summary)
	const path = pluginHref(project.kind, project.publicId)
	return {
		title,
		description,
		alternates: { canonical: absoluteUrl(path) },
		...(await socialMetadata(title, description, path, {
			iconUrl: project.iconUrl,
		})),
	}
}

export async function PluginDescriptionRoute({
	params,
	searchParams,
	kind,
}: PluginRouteProps & { kind: PluginContentKind }) {
	const { slug } = await params
	const result = await canonicalPlugin(
		slug,
		'',
		(await searchParams) ?? {},
		kind,
	)
	const { project } = result

	const jsonLd = {
		'@context': 'https://schema.org',
		'@type': 'SoftwareApplication',
		name: project.name,
		description: project.summary,
		url: absoluteUrl(pluginHref(project.kind, project.publicId)),
		image: project.iconUrl,
		applicationCategory: 'GameApplication',
		operatingSystem: project.platform.name,
		softwareVersion: project.latestVersion?.version,
		aggregateRating:
			project.ratingCount > 0
				? {
						'@type': 'AggregateRating',
						ratingValue: project.ratingAverage,
						reviewCount: project.ratingCount,
					}
				: undefined,
	}

	return (
		<>
			<script
				// biome-ignore lint/security/noDangerouslySetInnerHtml: JSON-LD is serialized and escapes '<'.
				dangerouslySetInnerHTML={{
					__html: JSON.stringify(jsonLd).replace(/</g, '<'),
				}}
				type="application/ld+json"
			/>
			<PluginDetailShell
				activeTab="description"
				kind={kind}
				renderedMarkdown={renderMarkdown([
					{
						content: result.description,
						relativeUrlBase: pluginReadmeUrlBase(result.repository),
					},
				])}
				slug={slug}
			/>
		</>
	)
}

export async function PluginTabRoute({
	params,
	searchParams,
	kind,
	tab,
}: PluginRouteProps & {
	kind: PluginContentKind
	tab: 'gallery' | 'reviews'
}) {
	const { slug } = await params
	await canonicalPlugin(slug, `/${tab}`, (await searchParams) ?? {}, kind)
	return <PluginDetailShell activeTab={tab} kind={kind} slug={slug} />
}

export async function PluginVersionsRoute({
	params,
	searchParams,
	kind,
}: PluginRouteProps & { kind: PluginContentKind }) {
	const { slug } = await params
	const detail = await canonicalPlugin(
		slug,
		'/versions',
		(await searchParams) ?? {},
		kind,
	)
	const relativeUrlBase = pluginReadmeUrlBase(detail.repository)
	return (
		<PluginDetailShell
			activeTab="versions"
			kind={kind}
			renderedMarkdown={renderMarkdown(
				detail.versions.map((version) => ({
					content: version.changelog,
					relativeUrlBase,
				})),
			)}
			slug={slug}
		/>
	)
}

/** The old changelog tab: its content moved to Versions. */
export async function redirectToPluginVersions(
	{ params, searchParams }: PluginRouteProps,
	kind: PluginContentKind,
): Promise<never> {
	const { slug } = await params
	const search = (await searchParams) ?? {}
	const detail = await canonicalPlugin(slug, '/versions', search, kind)
	permanentRedirect(
		withContentSearch(
			pluginHref(
				detail.project.kind,
				detail.project.publicId,
				'/versions',
			),
			search,
		),
	)
}

async function releaseData(
	{ params, searchParams }: PluginReleaseRouteProps,
	kind: PluginContentKind,
) {
	const { slug, version } = await params
	const section = `/versions/${encodeURIComponent(version)}`
	const detail = await canonicalPlugin(
		slug,
		section,
		(await searchParams) ?? {},
		kind,
	)
	const release = detail.versions.find(
		(item) => item.normalizedVersion === version,
	)
	if (!release) {
		notFound()
	}
	return { slug, version, detail, release, section }
}

export async function pluginReleaseMetadata(
	props: PluginReleaseRouteProps,
	kind: PluginContentKind,
): Promise<Metadata> {
	const { detail, release, section } = await releaseData(props, kind)
	return {
		title: `${detail.project.name} ${release.version}`,
		alternates: {
			canonical: absoluteUrl(
				pluginHref(
					detail.project.kind,
					detail.project.publicId,
					section,
				),
			),
		},
	}
}

export async function PluginReleaseRoute({
	kind,
	...props
}: PluginReleaseRouteProps & { kind: PluginContentKind }) {
	const { slug, version, detail, release } = await releaseData(props, kind)
	return (
		<PluginDetailShell
			activeTab="versions"
			kind={kind}
			releaseVersion={version}
			renderedMarkdown={renderMarkdown([
				{
					content: release.changelog,
					relativeUrlBase: pluginReadmeUrlBase(detail.repository),
				},
			])}
			slug={slug}
		/>
	)
}
