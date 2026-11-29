import {
	type AuthFunctions,
	createClient,
	type GenericCtx,
} from '@convex-dev/better-auth'
import { convex } from '@convex-dev/better-auth/plugins'
import { type BetterAuthOptions, betterAuth } from 'better-auth'
import { APIError, createAuthMiddleware } from 'better-auth/api'
import {
	admin,
	bearer,
	captcha,
	deviceAuthorization,
	organization,
	twoFactor,
	username,
} from 'better-auth/plugins'
import { runqora } from 'runqora/better-auth'
import { api, components, internal } from './_generated/api'
import type { GenericMutationCtx } from 'convex/server'
import type { DataModel } from './_generated/dataModel'
import { query } from './_generated/server'
import authConfig from './auth.config'
import authSchema from './betterAuth/schema'
import { AUTH_CLIENT_IP_HEADER } from './lib/authProxy'
import {
	removeCreatorListing,
	syncOrganizationListing,
	syncUserListing,
} from './lib/creatorListings'
import { recordOrgEvent } from './lib/orgAudit'
import { afterOwnerPictureWrite } from './lib/ownerPictures'

const siteUrl = process.env.SITE_URL || 'http://localhost:3000'

/** The OAuth client ID the desktop app (BedrockNexus/app) signs in with. */
export const DESKTOP_APP_CLIENT_ID = 'bedrocknexus-app'

// Lets Runqora (runqora.dev) list and manage users, sessions and
// organizations through signed requests to /api/auth/runqora. Off until the
// deployment has RUNQORA_AUTH_SECRET: the plugin refuses a missing or short
// secret, and that would fail every auth request.
const runqoraSecret = process.env.RUNQORA_AUTH_SECRET

// Cloudflare Turnstile on password sign-in (against password guessing) and on
// the requests that send email to an address the visitor typed, so bots cannot
// use the site to mail other people. The launcher signs in through the device
// flow (/device/*), which a browser approves, so it is not checked. Set it
// together with TURNSTILE_SITE_KEY on the Hub (lib/captcha-plugin.tsx): with
// only the secret, those forms send no token and every request is refused.
const turnstileSecret = process.env.TURNSTILE_SECRET_KEY

type ActionCapableCtx = GenericCtx<DataModel> & {
	runAction?: (ref: unknown, args: unknown) => Promise<unknown>
}

async function runInternalAction(
	ctx: GenericCtx<DataModel>,
	ref: unknown,
	args: unknown,
): Promise<void> {
	const actionCtx = ctx as ActionCapableCtx
	if (actionCtx.runAction) {
		await actionCtx.runAction(ref, args)
		return
	}

	throw new Error('runAction is not available in this context')
}

/**
 * The link in a verification email opens the site's /verify-email page, not
 * Better Auth's endpoint. The page confirms the token from the browser, logs
 * the person in and shows what happened. A direct link to the endpoint is
 * used up by mail scanners that open links before the person does, and it
 * redirects without a word when the token has expired.
 */
function verificationPageUrl(endpointUrl: string, token: string): string {
	const page = new URL('/verify-email', siteUrl)
	page.searchParams.set('token', token)
	const callbackURL = new URL(endpointUrl).searchParams.get('callbackURL')
	if (callbackURL) {
		page.searchParams.set('callbackURL', callbackURL)
	}
	return page.toString()
}

const authFunctions: AuthFunctions = internal.auth

// The component client has methods needed for integrating Convex with Better Auth,
// as well as helper methods for general use.
export const authComponent = createClient<DataModel, typeof authSchema>(
	components.betterAuth,
	{
		local: {
			schema: authSchema,
		},
		authFunctions,
		// Renames, bans, deletions and picture changes alter who can be found
		// by name and how they look (lib/creatorListings.ts). Pictures are
		// checked on every write (lib/ownerPictures.ts). These run in the same
		// transaction as the account write, so the two cannot drift.
		triggers: {
			user: {
				onCreate: async (ctx, user) => {
					await afterOwnerPictureWrite(
						ctx,
						'user',
						user._id,
						user.image,
						null,
					)
				},
				onUpdate: async (ctx, user, previous) => {
					if (user.image !== previous.image) {
						await afterOwnerPictureWrite(
							ctx,
							'user',
							user._id,
							user.image,
							previous.image,
						)
					}
					if (
						user.username !== previous.username ||
						user.displayUsername !== previous.displayUsername ||
						user.image !== previous.image ||
						Boolean(user.banned) !== Boolean(previous.banned)
					) {
						await syncUserListing(ctx, user)
					}
				},
				onDelete: async (ctx, user) => {
					await afterOwnerPictureWrite(
						ctx,
						'user',
						user._id,
						null,
						user.image,
					)
					await removeCreatorListing(ctx, 'user', user._id)
					await ctx.scheduler.runAfter(
						0,
						internal.functions.social.cleanup.removeUserData,
						{ userId: user._id },
					)
				},
			},
			// Organization audit history (lib/orgAudit.ts).
			member: {
				onCreate: async (ctx, member) => {
					await auditMember(ctx, member, 'member.added', member.role)
				},
				onUpdate: async (ctx, member, previous) => {
					if (member.role !== previous.role) {
						await auditMember(ctx, member, 'member.role_changed', member.role)
					}
				},
				onDelete: async (ctx, member) => {
					await auditMember(ctx, member, 'member.removed')
				},
			},
			organization: {
				onCreate: async (ctx, organization) => {
					await afterOwnerPictureWrite(
						ctx,
						'organization',
						organization._id,
						organization.logo,
						null,
					)
				},
				onUpdate: async (ctx, organization, previous) => {
					if (organization.logo !== previous.logo) {
						await afterOwnerPictureWrite(
							ctx,
							'organization',
							organization._id,
							organization.logo,
							previous.logo,
						)
					}
					if (
						organization.name !== previous.name ||
						organization.slug !== previous.slug ||
						organization.logo !== previous.logo
					) {
						await syncOrganizationListing(ctx, organization)
					}
				},
				onDelete: async (ctx, organization) => {
					await afterOwnerPictureWrite(
						ctx,
						'organization',
						organization._id,
						null,
						organization.logo,
					)
					await removeCreatorListing(
						ctx,
						'organization',
						organization._id,
					)
					await ctx.scheduler.runAfter(
						0,
						internal.functions.social.cleanup.removeTargetFollows,
						{ targetType: 'organization', targetId: organization._id },
					)
				},
			},
		},
	},
)

export const { onCreate, onUpdate, onDelete } = authComponent.triggersApi()

async function auditMember(
	ctx: GenericMutationCtx<DataModel>,
	member: { organizationId: string; userId: string },
	action: 'member.added' | 'member.removed' | 'member.role_changed',
	detail?: string,
) {
	const user = (await authComponent.getAnyUserById(ctx, member.userId)) as {
		username?: string | null
		name?: string | null
	} | null
	await recordOrgEvent(ctx, {
		organizationId: member.organizationId,
		action,
		targetType: 'member',
		targetId: member.userId,
		targetLabel: user?.username ?? user?.name ?? 'A member',
		detail,
	})
}

export const createAuthOptions = (ctx: GenericCtx<DataModel>) => {
	return {
		baseURL: siteUrl,
		trustedOrigins: [
			siteUrl,
			'https://dev.bedrocknexus.com',
			'https://bedrocknexus.com',
		],
		database: authComponent.adapter(ctx),
		hooks: {
			before: createAuthMiddleware(async (authContext) => {
				if (!authContext.path.startsWith('/sign-up')) {
					return
				}

				const features = await ctx.runQuery(
					api.functions.site.settings.getFeatures,
					{},
				)

				if (!features.registrationEnabled) {
					throw new APIError('FORBIDDEN', {
						message: 'New account registration is currently disabled',
					})
				}
			}),
		},
		// Configure email/password auth with verification + reset flows
		emailAndPassword: {
			enabled: true,
			requireEmailVerification: true,
			sendResetPassword: async ({ user, url }) => {
				await runInternalAction(
					ctx,
					internal.functions.email.sendResetPasswordEmail,
					{
						to: user.email,
						siteUrl,
						url,
					},
				)
			},
		},
		emailVerification: {
			sendOnSignUp: true,
			sendOnSignIn: false,
			autoSignInAfterVerification: true,
			sendVerificationEmail: async ({ user, url, token }) => {
				await runInternalAction(
					ctx,
					internal.functions.email.sendVerificationEmail,
					{
						to: user.email,
						siteUrl,
						url: verificationPageUrl(url, token),
					},
				)
			},
		},
		user: {
			deleteUser: {
				enabled: true,
				// The plugin registry refuses while the account still owns
				// plugins or an active GitHub App installation.
				beforeDelete: async (user) => {
					if (!('runMutation' in ctx)) {
						throw new APIError('INTERNAL_SERVER_ERROR', {
							message: 'Account deletion is unavailable in this context.',
						})
					}
					const blocker = await ctx.runMutation(
						internal.functions.plugins.accountDeletion.prepare,
						{ userId: user.id },
					)
					if (blocker) {
						throw new APIError('BAD_REQUEST', { message: blocker })
					}
				},
			},
		},
		// No session for an account whose email address is not verified, on
		// any path (password sign-in already refuses; this also covers
		// impersonation, signed requests and anything added later). Verifying
		// marks the account first, so autoSignInAfterVerification still works.
		databaseHooks: {
			session: {
				create: {
					before: async (session, context) => {
						const user = await context?.context.internalAdapter.findUserById(
							session.userId,
						)
						if (context && !user?.emailVerified) {
							throw new APIError('FORBIDDEN', {
								code: 'EMAIL_NOT_VERIFIED',
								message: 'Verify your email address to sign in.',
							})
						}
					},
				},
			},
		},
		// Better Auth also applies built-in limits to /sign-in/*, /sign-up/*,
		// /change-password, /change-email (3 per 10s) and to password-reset and
		// verification emails (3 per minute). Counters are stored in the
		// database because Convex functions do not share memory.
		rateLimit: {
			enabled: true,
			storage: 'database',
			window: 60,
			max: 100,
			customRules: {
				'/sign-in/*': { window: 60, max: 5 },
				'/sign-up/*': { window: 60 * 60, max: 5 },
				'/reset-password': { window: 60, max: 5 },
				'/reset-password/*': { window: 60, max: 10 },
				'/verify-email': { window: 60, max: 10 },
				'/is-username-available': { window: 60, max: 30 },
				// Desktop app sign-in. The app polls /device/token every 5s;
				// user codes are short, so checking them is limited.
				'/device/code': { window: 60, max: 10 },
				'/device/token': { window: 60, max: 30 },
				'/device': { window: 60, max: 20 },
				'/device/approve': { window: 60, max: 10 },
				'/device/deny': { window: 60, max: 10 },
				// Session reads happen on every server render and are only
				// useful with a valid session cookie.
				'/get-session': false,
				'/convex/token': false,
				// Convex fetches these server-to-server to verify every token; a
				// 429 here signs everyone out of Convex queries.
				'/convex/jwks': false,
				'/convex/.well-known/openid-configuration': false,
			},
		},
		advanced: {
			// Only the address vouched for by the Next.js proxy (convex/http.ts).
			ipAddress: {
				ipAddressHeaders: [AUTH_CLIENT_IP_HEADER],
			},
		},
		plugins: [
			// The Convex plugin is required for Convex compatibility
			convex({ authConfig }),
			username(),
			organization(),
			admin(),
			// Codes from an authenticator app, plus one-time backup codes.
			// The issuer is the name shown in the authenticator app.
			twoFactor({ issuer: 'BedrockNexus' }),
			// The desktop app signs in with a code the user approves on
			// /device (app/(public)/device). Only the app's client ID is
			// accepted, and codes expire after 15 minutes.
			deviceAuthorization({
				expiresIn: '15m',
				interval: '5s',
				verificationUri: `${siteUrl}/device`,
				validateClient: (clientId) => clientId === DESKTOP_APP_CLIENT_ID,
			}),
			// The app sends its session token as a bearer token (to
			// /convex/token and /sign-out) because it has no cookie jar.
			// Browsers never attach this header on their own, so it adds no
			// cross-site risk to cookie sessions.
			bearer(),
			...(runqoraSecret ? [runqora({ secret: runqoraSecret })] : []),
			...(turnstileSecret
				? [
						captcha({
							provider: 'cloudflare-turnstile',
							secretKey: turnstileSecret,
							endpoints: [
								'/sign-in/email',
								'/sign-in/username',
								'/sign-up/email',
								'/request-password-reset',
								'/send-verification-email',
							],
							allowedHostnames: [new URL(siteUrl).hostname],
						}),
					]
				: []),
		],
	} satisfies BetterAuthOptions
}

export const createAuth = (ctx: GenericCtx<DataModel>) => {
	return betterAuth(createAuthOptions(ctx))
}

// Example function for getting the current user
// Feel free to edit, omit, etc.
export const getCurrentUser = query({
	args: {},
	handler: async (ctx) => {
		return authComponent.getAuthUser(ctx)
	},
})
