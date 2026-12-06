import { PluginDetailShell } from '@/components/plugins/detail/plugin-detail-shell'
import { canonicalPlugin } from '@/lib/canonical-content'
import type { ContentSearchParams } from '@/lib/content-routes'
import { pluginReadmeUrlBase } from '@/lib/plugins/readme-urls'
import { renderMarkdown } from '@/lib/rendered-markdown'

export default async function PluginVersionsPage({
	params,
	searchParams,
}: {
	params: Promise<{ slug: string }>
	searchParams?: Promise<ContentSearchParams>
}) {
	const { slug } = await params
	const detail = await canonicalPlugin(
		slug,
		'/versions',
		(await searchParams) ?? {},
	)
	const relativeUrlBase = pluginReadmeUrlBase(detail.repository)
	return (
		<PluginDetailShell
			activeTab="versions"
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
