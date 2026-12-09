import type { Metadata } from 'next'
import { redirect } from 'next/navigation'
import { AuthUiProvider } from '@/components/auth-ui-provider'
import { AccountHeader } from '@/components/user-account/account-header'
import { AccountSidebar } from '@/components/user-account/account-sidebar'
import { WorkspaceLayout } from '@/components/workspace-layout'
import { isAuthenticated } from '@/lib/auth-server'

export const metadata: Metadata = {
	title: 'Your account',
	robots: {
		index: false,
		follow: false,
	},
}

/** Everyone's own space: library, follows, friends and settings. */
export default async function AccountLayout({
	children,
}: {
	children: React.ReactNode
}) {
	if (!(await isAuthenticated())) {
		redirect('/login')
	}

	return (
		<AuthUiProvider>
			<WorkspaceLayout
				header={<AccountHeader />}
				sidebar={
					<AccountSidebar className="top-16 h-[calc(100svh-4rem)]" />
				}
			>
				{children}
			</WorkspaceLayout>
		</AuthUiProvider>
	)
}
