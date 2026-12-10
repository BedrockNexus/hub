import type { ReactNode } from 'react'
import { PluginEditLayout } from '@/components/user-dashboard/plugins/plugin-edit-layout'

export default async function PluginSettingsLayout({
	children,
	params,
}: {
	children: ReactNode
	params: Promise<{ id: string }>
}) {
	const { id } = await params
	return (
		<PluginEditLayout id={id} kind="plugins">
			{children}
		</PluginEditLayout>
	)
}
