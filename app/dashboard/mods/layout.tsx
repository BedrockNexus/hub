import { notFound } from 'next/navigation'
import type { ReactNode } from 'react'
import { getSiteFeatures } from '@/lib/site-settings'

/** The mod publishing pages exist only while the Mods feature is switched on. */
export default async function DashboardModsLayout({
	children,
}: {
	children: ReactNode
}) {
	const features = await getSiteFeatures()
	if (!features.modsEnabled) {
		notFound()
	}
	return children
}
