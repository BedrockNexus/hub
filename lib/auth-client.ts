import { convexClient } from '@convex-dev/better-auth/client/plugins'
import {
	adminClient,
	organizationClient,
	twoFactorClient,
	usernameClient,
} from 'better-auth/client/plugins'
import { createAuthClient } from 'better-auth/react'
import { hydratedSession } from '@/lib/hydrated-session'

const client = createAuthClient({
	plugins: [
		convexClient(),
		usernameClient(),
		organizationClient(),
		adminClient(),
		twoFactorClient(),
	],
})

const useSession = hydratedSession(client.useSession)

// The client is itself a proxy that builds its methods on access, so the
// hook is swapped on the way out instead of assigned.
export const authClient = new Proxy(client, {
	get: (target, property) =>
		property === 'useSession' ? useSession : Reflect.get(target, property),
})
