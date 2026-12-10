import type { Metadata } from 'next'
import {
	type ExploreSearchParams,
	PluginExplore,
} from '@/components/plugins/plugin-explore'
import { socialMetadata } from '@/lib/social-metadata'

export async function generateMetadata(): Promise<Metadata> {
	const title = 'Minecraft Bedrock Mods'
	const description =
		'Find Minecraft Bedrock mods for the game and for servers, built from public source code.'

	return {
		title,
		description,
		alternates: { canonical: '/mods' },
		...(await socialMetadata(title, description, '/mods')),
	}
}

export default function ModsPage({
	searchParams,
}: {
	searchParams: ExploreSearchParams
}) {
	return <PluginExplore kind="mods" searchParams={searchParams} />
}
