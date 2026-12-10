import type { ReactNode } from 'react'
import { PluginChecklist } from '@/components/user-dashboard/finish-listing'
import { ListingEditFrame } from '@/components/user-dashboard/listing-edit-frame'
import type { PluginContentKind } from '@/lib/plugins/plugin-href'
import { resolveProjectDraftRoute } from '@/lib/plugins/resolve-project-draft'

/**
 * A plugin's or mod's settings pages: one column, with the checklist beside
 * it. Used by /dashboard/plugins/[id] and /dashboard/mods/[id].
 */
export async function PluginEditLayout({
	children,
	id,
	kind,
}: {
	children: ReactNode
	id: string
	kind: PluginContentKind
}) {
	const draftId = await resolveProjectDraftRoute(id, kind)
	return (
		<ListingEditFrame
			rail={<PluginChecklist draftId={draftId} variant="rail" />}
			strip={<PluginChecklist draftId={draftId} variant="strip" />}
		>
			{children}
		</ListingEditFrame>
	)
}
