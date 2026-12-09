'use client'

import { NextAuthProvider } from '@/components/ba-ui/provider/next-auth-provider'
import {
	UserButton,
	type UserButtonProps,
} from '@/components/ba-ui/user/user-button'

/**
 * The full account menu with its own Better Auth UI context. The public
 * navbar loads this module only for signed-in visitors (see account-menu.tsx).
 */
export function SignedInAccountMenu(props: UserButtonProps) {
	return (
		<NextAuthProvider>
			<UserButton {...props} />
		</NextAuthProvider>
	)
}
