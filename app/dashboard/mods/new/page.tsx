import type { Metadata } from 'next'
import { AddPluginFlow } from '@/components/plugins/publishing/publishing-wizard'

export const metadata: Metadata = {
	title: 'Add mod',
	robots: { index: false, follow: false },
}

/** A mod starts like a plugin, but is offered only mod loader workflows. */
export default function NewModPage() {
	return <AddPluginFlow projectType="mod" />
}
