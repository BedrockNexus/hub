import { notFound } from 'next/navigation'
import type { ReactNode } from 'react'
import { getSiteFeatures } from '@/lib/site-settings'

/**
 * The plugin publishing pages exist only while the Plugins or Mods feature is
 * switched on in admin settings. Mods are edited on these pages too.
 */
export default async function DashboardPluginsLayout({
	children,
}: {
	children: ReactNode
}) {
	const features = await getSiteFeatures()
	if (!(features.pluginsEnabled || features.modsEnabled)) {
		notFound()
	}
	return children
}
