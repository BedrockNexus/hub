import type { Metadata } from 'next'
import { notFound } from 'next/navigation'
import { AddPluginFlow } from '@/components/plugins/publishing/publishing-wizard'
import { getSiteFeatures } from '@/lib/site-settings'

export const metadata: Metadata = {
	title: 'Add mod',
	robots: { index: false, follow: false },
}

/** A mod starts like a plugin, but is offered only mod loader workflows. */
export default async function NewModPage() {
	const features = await getSiteFeatures()
	if (!features.modsEnabled) {
		notFound()
	}
	return (
		<AddPluginFlow
			projectType="mod"
			showMods
			showPlugins={features.pluginsEnabled}
		/>
	)
}
