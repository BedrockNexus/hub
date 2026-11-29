'use client'

import { ArrowRight01Icon } from '@hugeicons/core-free-icons'
import { HugeiconsIcon } from '@hugeicons/react'
import Link from 'next/link'
import {
	SidebarFooter,
	SidebarMenu,
	SidebarMenuButton,
	SidebarMenuItem,
} from '@/components/ui/sidebar'

type HugeIcon = typeof ArrowRight01Icon

/**
 * The link at the foot of a workspace sidebar to the other workspace: your
 * account (/account) from the creator dashboard, and back. Collapsed to
 * icons, only the square icon tile shows, like the organization switcher.
 */
export function SidebarWorkspaceLink({
	href,
	icon,
	title,
	description,
}: {
	href: '/account' | '/dashboard'
	icon: HugeIcon
	title: string
	description: string
}) {
	return (
		<SidebarFooter>
			<SidebarMenu>
				<SidebarMenuItem>
					<SidebarMenuButton
						render={<Link href={href} />}
						size="lg"
						tooltip={title}
					>
						<span className="flex aspect-square size-8 shrink-0 items-center justify-center rounded-md bg-sidebar-accent text-sidebar-accent-foreground">
							<HugeiconsIcon icon={icon} size={16} />
						</span>
						<span className="grid min-w-0 flex-1 text-left leading-tight">
							<span className="truncate font-semibold">
								{title}
							</span>
							<span className="truncate text-muted-foreground text-xs">
								{description}
							</span>
						</span>
						<HugeiconsIcon
							className="ml-auto text-muted-foreground"
							icon={ArrowRight01Icon}
							size={16}
						/>
					</SidebarMenuButton>
				</SidebarMenuItem>
			</SidebarMenu>
		</SidebarFooter>
	)
}
