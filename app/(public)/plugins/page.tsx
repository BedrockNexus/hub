import type { Metadata } from 'next'
import {
	type ExploreSearchParams,
	PluginExplore,
} from '@/components/plugins/plugin-explore'
import { socialMetadata } from '@/lib/social-metadata'

export async function generateMetadata(): Promise<Metadata> {
	const title = 'Minecraft Bedrock Server Plugins'
	const description =
		'Find Minecraft Bedrock server plugins for every supported server software, built from public source code.'

	return {
		title,
		description,
		alternates: { canonical: '/plugins' },
		...(await socialMetadata(title, description, '/plugins')),
	}
}
export default function ExplorePage({
	searchParams,
}: {
	searchParams: ExploreSearchParams
}) {
	return <PluginExplore kind="plugins" searchParams={searchParams} />
}
