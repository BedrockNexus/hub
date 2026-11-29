'use client'

import {
	Bookmark02Icon,
	DashboardBrowsingIcon,
	Folder01Icon,
	Notification01Icon,
	UserCheck01Icon,
	UserMultiple02Icon,
} from '@hugeicons/core-free-icons'
import { useQuery } from 'convex/react'
import type * as React from 'react'
import { SidebarNav } from '@/components/sidebar/sidebar-nav'
import { SidebarWorkspaceLink } from '@/components/sidebar/sidebar-workspace-link'
import { Sidebar, SidebarContent } from '@/components/ui/sidebar'
import { ACCOUNT_SETTINGS } from '@/components/user-account/account-settings-nav'
import { api } from '@/convex/_generated/api'

const UNREAD_CAP = 100

function countBadge(count: number | undefined) {
	if (!count) {
		return undefined
	}
	return count >= UNREAD_CAP ? '99+' : count
}

/**
 * The personal workspace at /account: what you saved, follow and are friends
 * with, and your settings. Creator tools live in the dashboard (/dashboard).
 */
export function AccountSidebar(props: React.ComponentProps<typeof Sidebar>) {
	const unread = useQuery(api.functions.social.notifications.unreadCount, {})
	const requests = useQuery(api.functions.social.friends.incomingCount, {})

	const you = [
		{
			title: 'Notifications',
			url: '/account/notifications',
			icon: Notification01Icon,
			badge: countBadge(unread),
		},
		{
			title: 'Library',
			url: '/account/library',
			icon: Bookmark02Icon,
		},
		{
			title: 'Collections',
			url: '/account/collections',
			icon: Folder01Icon,
		},
		{
			title: 'Following',
			url: '/account/following',
			icon: UserCheck01Icon,
		},
		{
			title: 'Friends',
			url: '/account/friends',
			icon: UserMultiple02Icon,
			badge: countBadge(requests),
		},
	]

	return (
		<Sidebar collapsible="icon" variant="floating" {...props}>
			<SidebarContent>
				<SidebarNav basePath="/account" groupLabel="You" items={you} />
				<SidebarNav
					basePath="/account"
					groupLabel="Settings"
					items={ACCOUNT_SETTINGS}
				/>
			</SidebarContent>
			<SidebarWorkspaceLink
				description="Your servers and add-ons"
				href="/dashboard"
				icon={DashboardBrowsingIcon}
				title="Creator dashboard"
			/>
		</Sidebar>
	)
}
