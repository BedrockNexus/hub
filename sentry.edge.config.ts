import { init, serveTunnelIntegration } from '@sentry/nextjs'

// Edge runtime SDK, loaded from instrumentation.ts.
init({
	dsn: process.env.NEXT_PUBLIC_SENTRY_DSN,
	environment: process.env.NODE_ENV,
	// No IP addresses, user details or cookies (see the privacy policy); the
	// project also has IP storage turned off in Sentry.
	dataCollection: { userInfo: false, cookies: false },

	// Every trace in development, 10% in production.
	tracesSampleRate: process.env.NODE_ENV === 'development' ? 1.0 : 0.1,

	integrations: [serveTunnelIntegration()],
})
