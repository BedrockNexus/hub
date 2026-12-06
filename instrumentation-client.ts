import {
	captureRouterTransitionStart,
	init,
	replayIntegration,
} from '@sentry/nextjs'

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

	integrations: [replayIntegration()],
	// Replays only for sessions with an error (masked text and media).
	replaysSessionSampleRate: 0,
	replaysOnErrorSampleRate: 1.0,
})

export const onRouterTransitionStart = captureRouterTransitionStart
