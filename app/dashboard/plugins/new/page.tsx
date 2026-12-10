import type { Metadata } from 'next'
import { notFound } from 'next/navigation'
import { AddPluginFlow } from '@/components/plugins/publishing/publishing-wizard'
import { getSiteFeatures } from '@/lib/site-settings'

export const metadata: Metadata = {
	title: 'Add plugin',
	robots: { index: false, follow: false },
}

export default async function NewProjectPage() {
	const features = await getSiteFeatures()
	if (!features.pluginsEnabled) {
		notFound()
	}
	return <AddPluginFlow showMods={features.modsEnabled} />
}
