import { init, serveTunnelIntegration } from '@sentry/nextjs'

// Edge runtime SDK, loaded from instrumentation.ts.
init({
	dsn: process.env.NEXT_PUBLIC_SENTRY_DSN,
	environment: process.env.NODE_ENV,

	// Every trace in development, 10% in production.
	tracesSampleRate: process.env.NODE_ENV === 'development' ? 1.0 : 0.1,

	integrations: [serveTunnelIntegration()],
})
