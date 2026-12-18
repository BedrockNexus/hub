import {
	addIntegration,
	captureRouterTransitionStart,
	init,
} from '@sentry/nextjs'
import { guardAgainstTranslatedPages } from '@/lib/translated-page-guard'

// This file runs before React hydrates, so the guard is in place first.
if (typeof window !== 'undefined') {
	guardAgainstTranslatedPages(Node.prototype)
}

// Browser SDK. Without NEXT_PUBLIC_SENTRY_DSN (set at build time) nothing is
// sent. Events go through the same-origin tunnel that the server SDK answers
// (serveTunnelIntegration), so ad blockers and the page CSP don't drop them.
init({
	dsn: process.env.NEXT_PUBLIC_SENTRY_DSN,
	environment: process.env.NODE_ENV,
	tunnel: true,
	// No IP addresses, user details or cookies (see the privacy policy); the
	// project also has IP storage turned off in Sentry.
	dataCollection: { userInfo: false, cookies: false },

	// Every trace in development, 10% in production.
	tracesSampleRate: process.env.NODE_ENV === 'development' ? 1.0 : 0.1,

	// Replays only for sessions with an error (masked text and media). The
	// integration itself is added below, once the page is idle.
	replaysSessionSampleRate: 0,
	replaysOnErrorSampleRate: 1.0,
})

/**
 * Session Replay is about 40 KB and only matters once something goes wrong,
 * so it loads when the browser is idle instead of with the code every page
 * needs first. It starts buffering from then on; an error in the first
 * moments of a visit is still reported, just without a replay.
 */
function loadReplay() {
	import('@sentry/replay')
		.then(({ replayIntegration }) => addIntegration(replayIntegration()))
		.catch(() => {
			// A failed chunk load only means this visit has no replay.
		})
}

if (process.env.NEXT_PUBLIC_SENTRY_DSN && typeof window !== 'undefined') {
	if ('requestIdleCallback' in window) {
		window.requestIdleCallback(loadReplay, { timeout: 5000 })
	} else {
		setTimeout(loadReplay, 3000)
	}
}

export const onRouterTransitionStart = captureRouterTransitionStart
