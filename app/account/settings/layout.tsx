'use client'

import { usePathname } from 'next/navigation'
import type { ReactNode } from 'react'
import { ACCOUNT_SETTINGS } from '@/components/user-account/account-settings-nav'
import { SettingsPageHeader } from '@/components/user-dashboard/settings-card'

const TRAILING_SLASHES = /\/+$/

/**
 * Each settings page gets its title and description from the sidebar list,
 * unless it draws its own (the profile form does, beside its save bar).
 */
export default function SettingsLayout({ children }: { children: ReactNode }) {
	const pathname = usePathname().replace(TRAILING_SLASHES, '')
	const page = ACCOUNT_SETTINGS.find((item) => item.url === pathname)
	return (
		<div className="flex flex-col gap-6">
			{page && !page.ownHeader ? (
				<SettingsPageHeader
					description={page.description}
					title={page.title}
				/>
			) : null}
			{children}
		</div>
	)
}
