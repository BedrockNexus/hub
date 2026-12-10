'use client'

import {
	Analytics01Icon,
	CheckmarkCircle01Icon,
	DashboardBrowsingIcon,
	GridIcon,
	OfficeIcon,
	Package01Icon,
	PlugSocketIcon,
	PuzzleIcon,
	ServerStack03Icon,
	Settings01Icon,
	StarIcon,
	UserGroupIcon,
} from '@hugeicons/core-free-icons'
import type * as React from 'react'
import { SidebarNav } from '@/components/sidebar/sidebar-nav'
import { Sidebar, SidebarContent } from '@/components/ui/sidebar'

const data = {
	navMain: [
		{
			title: 'Dashboard',
			url: '/admin',
			icon: DashboardBrowsingIcon,
			exactMatch: true,
		},
		{
			title: 'Analytics',
			url: '/admin/analytics',
			icon: Analytics01Icon,
		},
		{
			title: 'Moderation',
			url: '/moderation',
			icon: CheckmarkCircle01Icon,
		},
	],
	navPeople: [
		{
			title: 'Picks',
			url: '/admin/picks',
			icon: StarIcon,
		},
		{
			title: 'Users',
			url: '/admin/users',
			icon: UserGroupIcon,
		},
		{
			title: 'Organizations',
			url: '/admin/organizations',
			icon: OfficeIcon,
		},
	],
	navContent: [
		{
			title: 'Game Versions',
			url: '/admin/game-versions',
			icon: Package01Icon,
		},
		{
			title: 'Categories',
			url: '/admin/categories',
			icon: GridIcon,
		},
		{
			title: 'Server Software',
			url: '/admin/server-software',
			icon: ServerStack03Icon,
		},
		{
			title: 'Mod Loaders',
			url: '/admin/mod-loaders',
			icon: PuzzleIcon,
		},
	],
	navSystem: [
		{
			title: 'Plugin Workflows',
			url: '/admin/plugins/workflows',
			icon: PlugSocketIcon,
		},
		{
			title: 'GitHub Deliveries',
			url: '/admin/plugins/deliveries',
			icon: PlugSocketIcon,
		},
		{
			title: 'Settings',
			url: '/admin/settings',
			icon: Settings01Icon,
		},
	],
}

export function AdminDashboardSidebar(
	props: React.ComponentProps<typeof Sidebar>,
) {
	return (
		<Sidebar collapsible="icon" variant="floating" {...props}>
			<SidebarContent>
				<SidebarNav
					basePath="/admin"
					groupLabel="Admin"
					items={data.navMain}
				/>
				<SidebarNav
					basePath="/admin"
					groupLabel="People"
					items={data.navPeople}
				/>
				<SidebarNav
					basePath="/admin"
					groupLabel="Content"
					items={data.navContent}
				/>
				<SidebarNav
					basePath="/admin"
					groupLabel="System"
					items={data.navSystem}
				/>
			</SidebarContent>
		</Sidebar>
	)
}
