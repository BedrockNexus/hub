import type { ReactNode } from 'react'
import { NextAuthProvider } from '@/components/ba-ui/provider/next-auth-provider'

/**
 * Better Auth UI's context (sign-in forms, settings, organizations and the
 * account menu). Only the sections that use those components wrap their
 * pages in it: the auth pages, /account, /dashboard, /moderation and /admin.
 * Public pages leave it out, so visitors don't download it; their navbar
 * loads the signed-in account menu on its own (components/layout/account-menu.tsx).
 */
export function AuthUiProvider({ children }: { children: ReactNode }) {
	return (
		<NextAuthProvider
			turnstileSiteKey={process.env.TURNSTILE_SITE_KEY || undefined}
		>
			{children}
		</NextAuthProvider>
	)
}
