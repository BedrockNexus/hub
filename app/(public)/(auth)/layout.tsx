import type { Metadata } from 'next'
import { AuthUiProvider } from '@/components/auth-ui-provider'

export const metadata: Metadata = {
	robots: {
		index: false,
		follow: false,
	},
}

export default function AuthLayout({
	children,
}: Readonly<{
	children: React.ReactNode
}>) {
	return <AuthUiProvider>{children}</AuthUiProvider>
}
