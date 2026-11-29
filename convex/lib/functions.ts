import {
	customCtx,
	customMutation,
	customQuery,
} from 'convex-helpers/server/customFunctions'
import { ConvexError } from 'convex/values'
import type { MutationCtx, QueryCtx } from '../_generated/server'
import { mutation, query } from '../_generated/server'
import { authComponent } from '../auth'
import { canModerate } from './roles'

/**
 * Builders for functions that need a caller. The check runs before the
 * handler, so a protected function cannot be exported without one.
 *
 * - `adminQuery` / `adminMutation`: site admins only; the admin is
 *   `ctx.admin`. Use for everything under the admin area.
 * - `moderatorQuery` / `moderatorMutation`: admins and moderators; the
 *   caller is `ctx.moderator`. Use for review and moderation (/moderation).
 * - `authedQuery` / `authedMutation`: any signed-in user, as `ctx.user`.
 *   What that user may do to a particular document is still the handler's
 *   job (lib/permissions.ts, lib/plugins/authorization.ts).
 */

export type AuthUser = NonNullable<
	Awaited<ReturnType<typeof authComponent.safeGetAuthUser>>
>

export async function requireUser(
	ctx: QueryCtx | MutationCtx,
): Promise<AuthUser> {
	const user = await authComponent.safeGetAuthUser(ctx)
	if (!user) {
		throw new ConvexError('You must be signed in')
	}
	// Sessions are only created for verified accounts (auth.ts); this also
	// stops any session that predates that rule.
	if (!user.emailVerified) {
		throw new ConvexError('Verify your email address to continue')
	}
	return user
}

async function requireAdmin(ctx: QueryCtx | MutationCtx) {
	const user = await requireUser(ctx)
	if (user.role !== 'admin') {
		throw new ConvexError('Admin role required')
	}
	return user
}

async function requireModerator(ctx: QueryCtx | MutationCtx) {
	const user = await requireUser(ctx)
	if (!canModerate(user.role)) {
		throw new ConvexError('Moderator role required')
	}
	return user
}

export const adminQuery = customQuery(
	query,
	customCtx(async (ctx) => ({ admin: await requireAdmin(ctx) })),
)

export const adminMutation = customMutation(
	mutation,
	customCtx(async (ctx) => ({ admin: await requireAdmin(ctx) })),
)

export const moderatorQuery = customQuery(
	query,
	customCtx(async (ctx) => ({ moderator: await requireModerator(ctx) })),
)

export const moderatorMutation = customMutation(
	mutation,
	customCtx(async (ctx) => ({ moderator: await requireModerator(ctx) })),
)

export const authedQuery = customQuery(
	query,
	customCtx(async (ctx) => ({ user: await requireUser(ctx) })),
)

export const authedMutation = customMutation(
	mutation,
	customCtx(async (ctx) => ({ user: await requireUser(ctx) })),
)

/**
 * Like authedQuery and authedMutation, but a missing or unverified session
 * is a structured error (`code: 'UNAUTHENTICATED'`) that the public API turns
 * into a 401, so the desktop app signs out. Use for functions the app calls
 * through `/v1/me`; the website handles the error like any other.
 */
async function requireAppUser(ctx: QueryCtx | MutationCtx) {
	try {
		return await requireUser(ctx)
	} catch {
		throw new ConvexError({
			code: 'UNAUTHENTICATED',
			message: 'Sign in to BedrockNexus.',
		})
	}
}

export const appQuery = customQuery(
	query,
	customCtx(async (ctx) => ({ user: await requireAppUser(ctx) })),
)

export const appMutation = customMutation(
	mutation,
	customCtx(async (ctx) => ({ user: await requireAppUser(ctx) })),
)
