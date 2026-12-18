import 'server-only'

import { redirect } from 'next/navigation'
import { isAuthenticated } from '@/lib/auth-server'

/**
 * Call this before any dashboard lookup that needs an account. The dashboard
 * layout redirects signed-out visitors too, but Next renders nested layouts
 * and pages in parallel, so the page's own query would already have failed.
 */
export async function requireSignedIn() {
	if (!(await isAuthenticated())) {
		redirect('/login')
	}
}
