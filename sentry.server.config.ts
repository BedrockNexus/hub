import { init, serveTunnelIntegration } from '@sentry/nextjs'

// Node.js server SDK, loaded from instrumentation.ts. It also answers the
// browser's tunnel requests before they reach the app's routes or proxy.ts.
init({
	dsn: process.env.NEXT_PUBLIC_SENTRY_DSN,
	environment: process.env.NODE_ENV,

	// Every trace in development, 10% in production.
	tracesSampleRate: process.env.NODE_ENV === 'development' ? 1.0 : 0.1,

	integrations: [serveTunnelIntegration()],
})
