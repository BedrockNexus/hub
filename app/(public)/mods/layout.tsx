import { notFound } from 'next/navigation'
import type { ReactNode } from 'react'
import { getSiteFeatures } from '@/lib/site-settings'

/** The public mod pages exist only while the Mods feature is switched on in admin settings. */
export default async function ModsLayout({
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
