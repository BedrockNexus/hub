import { convexBetterAuthNextJs } from '@convex-dev/better-auth/nextjs'
import { getSessionCookie } from 'better-auth/cookies'
import { fetchQuery, preloadQuery } from 'convex/nextjs'
import { ConvexError } from 'convex/values'
import { headers } from 'next/headers'
import { cache } from 'react'

function requireEnv(name: string): string {
	const value = process.env[name]
	if (!value) {
		throw new Error(`Missing required env var: ${name}`)
	}
	return value
}

const AUTH_ERROR_MESSAGE =
	/unauthenticated|signed in|invalid token|token expired/i

/**
 * True when Convex rejected the token itself, so a fresh token is worth one
 * retry (see jwtCache below). Matches the structured error from
 * convex/lib/functions.ts and the plain "You must be signed in" errors.
 */
function isAuthError(error: unknown): boolean {
	if (error instanceof ConvexError) {
		const data = error.data as { code?: unknown } | string | undefined
		if (typeof data === 'object' && data?.code === 'UNAUTHENTICATED') {
			return true
		}
		if (typeof data === 'string' && data.includes('signed in')) {
			return true
		}
	}
	return error instanceof Error && AUTH_ERROR_MESSAGE.test(error.message)
}

const auth = convexBetterAuthNextJs({
	convexUrl: requireEnv('NEXT_PUBLIC_CONVEX_URL'),
	convexSiteUrl: requireEnv('NEXT_PUBLIC_CONVEX_SITE_URL'),
	// Reuse the Convex JWT cookie that Better Auth sets on sign-in and on
	// every session refresh, instead of asking Convex for a new token on
	// every server render. Only an expired or missing cookie costs a call.
	jwtCache: { enabled: true, isAuthError },
})

/**
 * Whether the request carries a Better Auth session cookie. Without one there
 * is no session to turn into a token, so signed-out visitors (most traffic)
 * skip the token request to Convex entirely.
 */
const hasSessionCookie = cache(
	async () => getSessionCookie(new Headers(await headers())) !== null,
)

export const { handler, fetchAuthMutation, fetchAuthAction } = auth

export async function getToken(): Promise<string | undefined> {
	return (await hasSessionCookie()) ? auth.getToken() : undefined
}

export async function isAuthenticated(): Promise<boolean> {
	return (await hasSessionCookie()) ? auth.isAuthenticated() : false
}

export const fetchAuthQuery: typeof auth.fetchAuthQuery = async (
	query,
	...args
) =>
	(await hasSessionCookie())
		? auth.fetchAuthQuery(query, ...args)
		: fetchQuery(query, ...args)

export const preloadAuthQuery: typeof auth.preloadAuthQuery = async (
	query,
	...args
) =>
	(await hasSessionCookie())
		? auth.preloadAuthQuery(query, ...args)
		: preloadQuery(query, ...args)
