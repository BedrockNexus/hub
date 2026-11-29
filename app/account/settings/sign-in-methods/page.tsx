import { redirect } from 'next/navigation'

/**
 * Sign-in methods (linked accounts) is hidden for now. To bring it back,
 * render <LinkedAccounts /> from components/ba-ui/settings/linked-accounts
 * here again and re-add the entry in account-settings-nav.tsx.
 */
export default function SignInMethodsPage() {
	redirect('/account/settings/account')
}
