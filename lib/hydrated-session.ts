import { useSyncExternalStore } from 'react'

interface SessionState {
	data: unknown
	error: unknown
	isPending: boolean
}

const neverChanges = () => () => undefined
const onClient = () => true
const onServer = () => false

/**
 * Wraps Better Auth's `useSession` so a page always hydrates as "pending",
 * the way the server rendered it. Better Auth gives React its current state
 * as the server snapshot, so a session that arrives before hydration ends
 * renders differently from the HTML, and React redraws the whole page
 * (Sentry: BEDROCKNEXUS-HUB-2). The real state follows right after.
 */
export function hydratedSession<State extends SessionState>(
	useSession: () => State,
): () => State {
	return function useHydratedSession() {
		const session = useSession()
		const hydrated = useSyncExternalStore(neverChanges, onClient, onServer)
		if (hydrated || session.isPending) {
			return session
		}
		return { ...session, data: null, error: null, isPending: true }
	}
}
