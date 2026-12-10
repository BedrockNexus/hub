'use client'

import {
	Analytics01Icon,
	Image02Icon,
	InformationCircleIcon,
	LicenseIcon,
	Link04Icon,
	Package01Icon,
	TextIcon,
	WorkflowSquare01Icon,
} from '@hugeicons/core-free-icons'
import { useConvexAuth, useMutation, useQuery } from 'convex/react'
import type { Route } from 'next'
import { useRouter } from 'next/navigation'
import type * as React from 'react'
import type { Sidebar } from '@/components/ui/sidebar'
import {
	type EditSection,
	ListingEditSidebar,
} from '@/components/user-dashboard/edit-sidebar/listing-edit-sidebar'
import { ListingSwitcher } from '@/components/user-dashboard/edit-sidebar/listing-switcher'
import { listingNoun } from '@/components/user-dashboard/plugins/edit/plugin-edit-data'
import { api } from '@/convex/_generated/api'
import {
	creatorListingState,
	creatorSidebarStatus,
} from '@/lib/creator-listing-state'
import { createPluginDashboardId } from '@/lib/plugins/plugin-dashboard-id'
import {
	type PluginContentKind,
	pluginHref,
	pluginKind,
} from '@/lib/plugins/plugin-href'

const LABELS = {
	plugins: { back: 'Back to Plugins', add: 'Add Plugin', noun: 'plugin' },
	mods: { back: 'Back to Mods', add: 'Add Mod', noun: 'mod' },
} as const

const SECTIONS: readonly EditSection[] = [
	{
		id: '',
		title: 'General',
		icon: InformationCircleIcon,
		exactMatch: true,
		group: 'Listing',
	},
	{
		id: '/description',
		title: 'Description',
		icon: TextIcon,
		group: 'Listing',
	},
	{
		id: '/gallery',
		title: 'Gallery',
		icon: Image02Icon,
		group: 'Listing',
	},
	{
		id: '/links',
		title: 'Links',
		icon: Link04Icon,
		group: 'Listing',
	},
	{
		id: '/license',
		title: 'License',
		icon: LicenseIcon,
		group: 'Listing',
	},
	{
		id: '/workflow',
		title: 'Workflow',
		icon: WorkflowSquare01Icon,
		group: 'Releases',
	},
	{
		id: '/versions',
		title: 'Versions',
		icon: Package01Icon,
		group: 'Releases',
	},
	{
		id: '/analytics',
		title: 'Analytics',
		icon: Analytics01Icon,
		group: 'Insights',
	},
]

/**
 * `id` is the plugin's dashboard id from the URL (lib/plugins/plugin-dashboard-id);
 * `kind` is the section it was opened under, /dashboard/plugins or /dashboard/mods.
 */
export function PluginEditSidebar({
	id,
	kind,
	...props
}: React.ComponentProps<typeof Sidebar> & {
	id: string
	kind: PluginContentKind
}) {
	const basePath = `/dashboard/${kind}`
	const labels = LABELS[kind]
	const router = useRouter()
	const auth = useConvexAuth()
	const draftId = useQuery(
		api.functions.plugins.publishing.model.resolveMine,
		auth.isAuthenticated ? { reference: id } : 'skip',
	)
	const plugin = useQuery(
		api.functions.plugins.publishing.model.getMine,
		draftId ? { draftId } : 'skip',
	)
	const plugins = useQuery(
		api.functions.plugins.publishing.model.listMine,
		auth.isAuthenticated ? {} : 'skip',
	)
	const deletePlugin = useMutation(
		api.functions.plugins.deletion.deleteProject,
	)

	const input = { ...plugin?.project, locked: plugin?.locked }
	const state = creatorListingState(input)
	const status = plugin ? creatorSidebarStatus(input) : undefined
	const noun = plugin ? listingNoun(plugin) : labels.noun
	return (
		<ListingEditSidebar
			backLabel={labels.back}
			basePath={basePath}
			deletion={
				plugin && !state.locked
					? {
							name: plugin.draft.name,
							confirmText: plugin.draft.slug,
							description: `This permanently removes the ${noun}, its versions, files, reviews, gallery and download history from BedrockNexus. Recorded submission history and its images are retained. Your GitHub repository and its releases are not changed.`,
							onDelete: async (confirmation) => {
								await deletePlugin({
									draftId: plugin.draft._id,
									confirmSlug: confirmation,
								})
								router.push(basePath as Route)
							},
						}
					: undefined
			}
			header={
				<ListingSwitcher
					addHref={`${basePath}/new`}
					addLabel={labels.add}
					basePath={basePath}
					current={
						plugin
							? {
									name: plugin.draft.name,
									imageUrl: plugin.draft.iconUrl,
									subtitle:
										plugin.platformName ??
										plugin.repository.fullName,
								}
							: undefined
					}
					currentId={id}
					items={plugins
						?.filter((entry) => pluginKind(entry.draft) === kind)
						.map((entry) => ({
							id: createPluginDashboardId(
								entry.repository.githubRepositoryId,
							),
							name: entry.draft.name,
							imageUrl: entry.draft.iconUrl,
							subtitle: entry.repository.fullName,
						}))}
				/>
			}
			id={id}
			moderationNote={plugin?.moderationNote}
			publicHref={
				state.published && plugin
					? pluginHref(
							noun === 'mod' ? 'mods' : 'plugins',
							createPluginDashboardId(
								plugin.repository.githubRepositoryId,
							),
						)
					: undefined
			}
			sections={SECTIONS}
			status={status}
			{...props}
		/>
	)
}
