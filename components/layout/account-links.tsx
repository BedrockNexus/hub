'use client'

import {
	Bookmark02Icon,
	CheckmarkCircle01Icon,
	DashboardBrowsingIcon,
	Notification01Icon,
	Settings01Icon,
	Shield01Icon,
	UserIcon,
	UserMultiple02Icon,
} from '@hugeicons/core-free-icons'
import { HugeiconsIcon } from '@hugeicons/react'
import type { ReactElement } from 'react'
import type { UserButtonLink } from '@/components/ba-ui/user/user-button'
import { DropdownMenuSeparator } from '@/components/ui/dropdown-menu'
import { canModerate, isAdminRole } from '@/convex/lib/roles'
import { authClient } from '@/lib/auth-client'

function linkIcon(icon: typeof UserIcon) {
	return <HugeiconsIcon className="text-muted-foreground" icon={icon} />
}

export type AccountMenuEntry = UserButtonLink | ReactElement

/** Your own things, all under /account. */
const PERSONAL_LINKS: UserButtonLink[] = [
	{
		label: 'Library',
		href: '/account/library',
		icon: linkIcon(Bookmark02Icon),
		visibility: 'authenticated',
	},
	{
		label: 'Friends',
		href: '/account/friends',
		icon: linkIcon(UserMultiple02Icon),
		visibility: 'authenticated',
	},
	{
		label: 'Notifications',
		href: '/account/notifications',
		icon: linkIcon(Notification01Icon),
		visibility: 'authenticated',
	},
	{
		label: 'Settings',
		href: '/account/settings/profile',
		icon: linkIcon(Settings01Icon),
		visibility: 'authenticated',
	},
]

const CREATOR_LINK: UserButtonLink = {
	label: 'Creator dashboard',
	href: '/dashboard',
	icon: linkIcon(DashboardBrowsingIcon),
	visibility: 'authenticated',
}

const MODERATION_LINK: UserButtonLink = {
	label: 'Moderation',
	href: '/moderation',
	icon: linkIcon(CheckmarkCircle01Icon),
	visibility: 'authenticated',
}

const ADMIN_LINK: UserButtonLink = {
	label: 'Admin',
	href: '/admin',
	icon: linkIcon(Shield01Icon),
	visibility: 'authenticated',
}

/**
 * The account menu, the same in the site navbar and every workspace header:
 * your public profile and your own things (/account), then the places you
 * work in: the creator dashboard, and Moderation and Admin for the roles that
 * can open them (the pages check the role again). Pass `hideSettings` to the
 * UserButton, since this list has its own Settings entry.
 */
export function useAccountLinks(): AccountMenuEntry[] {
	const { data: session } = authClient.useSession()
	if (!session) {
		return []
	}
	const username = (session.user as { username?: string | null }).username
	const links: AccountMenuEntry[] = [
		{
			label: 'Your profile',
			href: username
				? `/user/${encodeURIComponent(username)}`
				: '/account/settings/profile',
			icon: linkIcon(UserIcon),
			visibility: 'authenticated',
		},
		...PERSONAL_LINKS,
		<DropdownMenuSeparator key="workspaces" />,
		CREATOR_LINK,
	]
	if (canModerate(session.user.role)) {
		links.push(MODERATION_LINK)
	}
	if (isAdminRole(session.user.role)) {
		links.push(ADMIN_LINK)
	}
	return links
}
