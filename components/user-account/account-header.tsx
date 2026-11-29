'use client'

import { useAccountLinks } from '@/components/layout/account-links'
import { WorkspaceHeader } from '@/components/workspace-header'

export function AccountHeader() {
	const links = useAccountLinks()
	return <WorkspaceHeader label="Your account" links={links} />
}
