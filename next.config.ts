import { withSentryConfig } from '@sentry/nextjs/config'
import type { NextConfig } from 'next'

// Security headers for every response. The page Content-Security-Policy with
// per-request script nonces is set in proxy.ts.
const securityHeaders = [
	{ key: 'X-Content-Type-Options', value: 'nosniff' },
	{ key: 'Referrer-Policy', value: 'strict-origin-when-cross-origin' },
	{ key: 'X-Frame-Options', value: 'DENY' },
	{
		key: 'Permissions-Policy',
		value: 'camera=(), microphone=(), geolocation=(), payment=()',
	},
	{
		key: 'Strict-Transport-Security',
		value: 'max-age=63072000; includeSubDomains',
	},
]

const TRAILING_SLASH = /\/$/

const nextConfig: NextConfig = {
	output: 'standalone',
	poweredByHeader: false,
	async redirects() {
		// Review and content moderation moved from /admin to /moderation.
		return [
			{ source: '/admin/reviews', destination: '/moderation' },
			{ source: '/admin/plugins/reviews', destination: '/moderation' },
			{ source: '/admin/projects', destination: '/moderation/addons' },
			{
				source: '/admin/projects/:id',
				destination: '/moderation/addons/:id',
			},
			{
				source: '/admin/:section(servers|addons|resource-packs)/:path*',
				destination: '/moderation/:section/:path*',
			},
			{ source: '/admin/plugins', destination: '/moderation/plugins' },
			{
				source: '/admin/plugins/:id((?!workflows$|deliveries$)[^/]+)',
				destination: '/moderation/plugins/:id',
			},
			// Personal pages and settings moved from /dashboard (now for creators
			// only) to /account. Old links, bookmarks and digest emails still work.
			{
				source: '/dashboard/:section(notifications|library|collections|following|friends)',
				destination: '/account/:section',
			},
			{ source: '/dashboard/settings', destination: '/account/settings' },
			{
				source: '/dashboard/settings/providers',
				destination: '/account/settings/account',
			},
			{
				source: '/dashboard/settings/sessions',
				destination: '/account/settings/devices',
			},
			{
				source: '/dashboard/settings/:page(profile|account|notifications)',
				destination: '/account/settings/:page',
			},
			// Networks were removed (2026-11-28); their pages led to servers.
			{ source: '/networks/:ref', destination: '/servers' },
			{
				source: '/dashboard/networks',
				destination: '/dashboard/servers',
			},
			// Better Auth UI's organization dialogs send people to
			// <settings>/organizations; organizations live in the creator dashboard.
			{
				source: '/account/settings/organizations',
				destination: '/dashboard/organizations',
			},
		].map((redirect) => ({ ...redirect, permanent: true }))
	},
	async headers() {
		return [{ source: '/:path*', headers: securityHeaders }]
	},
	async rewrites() {
		// Development only: lets the server ping tool reach the status API from
		// any local port (the API's CORS list only has production and :3000).
		if (process.env.NODE_ENV !== 'development') {
			return []
		}
		const api = (
			process.env.NEXT_PUBLIC_API_URL || 'https://api.bedrocknexus.com'
		).replace(TRAILING_SLASH, '')
		return [
			{ source: '/__status-api/:path*', destination: `${api}/:path*` },
		]
	},
	images: {
		unoptimized: true,
		remotePatterns: [
			{
				protocol: 'https',
				hostname: 'cdn.bedrocknexus.com',
				pathname: '/**',
			},
			{
				protocol: 'https',
				hostname: '**.convex.cloud',
				pathname: '/api/storage/**',
			},
			{
				protocol: 'https',
				hostname: '**.r2.cloudflarestorage.com',
				pathname: '/**',
			},
			{
				protocol: 'https',
				hostname: '**.r2.dev',
				pathname: '/**',
			},
		],
	},
	skipTrailingSlashRedirect: true,
}

export default withSentryConfig(nextConfig, {
	org: 'amblydia',
	project: 'bedrocknexus-hub',
	// The commit (a Docker build arg in CI); detected from git otherwise.
	release: { name: process.env.SENTRY_RELEASE || undefined },
	// Source maps are uploaded only when SENTRY_AUTH_TOKEN is set at build time.
	authToken: process.env.SENTRY_AUTH_TOKEN,
	widenClientFileUpload: true,
	// Only print source map upload logs in CI.
	silent: !process.env.CI,
})
