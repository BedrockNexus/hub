import type { ReactNode } from 'react'
import { PluginEditLayout } from '@/components/user-dashboard/plugins/plugin-edit-layout'

export default async function ModSettingsLayout({
	children,
	params,
}: {
	children: ReactNode
	params: Promise<{ id: string }>
}) {
	const { id } = await params
	return (
		<PluginEditLayout id={id} kind="mods">
			{children}
		</PluginEditLayout>
	)
}
