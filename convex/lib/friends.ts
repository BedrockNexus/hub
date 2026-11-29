import { Presence } from '@convex-dev/presence'
import { ConvexError } from 'convex/values'
import { components } from '../_generated/api'
import type { MutationCtx, QueryCtx } from '../_generated/server'
import { authComponent } from '../auth'

/**
 * Friends (functions/social/friends.ts): requests, friendships, blocks and
 * what the desktop app reports. Friends are private: nothing here is shown on
 * profiles, counted publicly or used for rankings.
 */

/** Who is online in the desktop app. One room for the whole app. */
export const presence = new Presence(components.presence)
export const APP_ROOM = 'app'
/** How often the desktop app beats; presence drops it after 2.5 intervals. */
export const HEARTBEAT_INTERVAL_MS = 60_000

export const MAX_FRIENDS = 250
export const MAX_OUTGOING_REQUESTS = 50
export const MAX_INCOMING_REQUESTS = 100
export const MAX_BLOCKS = 500

interface AuthUserDoc {
	_id: string
	username?: string | null
	displayUsername?: string | null
	image?: string | null
	banned?: boolean | null
}

export interface FriendUser {
	userId: string
	username: string
	displayName: string
	imageUrl: string | null
}

/** Refused for a reason the person can act on; the API answers 400. */
export function refuse(message: string) {
	return new ConvexError({ code: 'INVALID_REQUEST', message })
}

export function notFound(message: string) {
	return new ConvexError({ code: 'NOT_FOUND', message })
}

// Pictures still saved inline as data URLs are tens of kilobytes; skip them.
function publicPicture(picture: string | null | undefined) {
	return picture && /^https?:\/\//.test(picture) ? picture : null
}

export async function getAuthUser(ctx: QueryCtx | MutationCtx, userId: string) {
	return (await authComponent.getAnyUserById(ctx, userId)) as AuthUserDoc | null
}

/**
 * How a person appears in friend lists. Null for deleted and banned
 * accounts, and for accounts without a username (they have no profile).
 */
export function toFriendUser(user: AuthUserDoc | null): FriendUser | null {
	if (!user?.username || user.banned) {
		return null
	}
	return {
		userId: user._id,
		username: user.username,
		displayName: user.displayUsername || user.username,
		imageUrl: publicPicture(user.image),
	}
}

export async function getFriendUser(
	ctx: QueryCtx | MutationCtx,
	userId: string,
) {
	return toFriendUser(await getAuthUser(ctx, userId))
}

export async function findUserByUsername(
	ctx: QueryCtx | MutationCtx,
	username: string,
) {
	return (await ctx.runQuery(components.betterAuth.adapter.findOne, {
		model: 'user',
		where: [{ field: 'username', value: username }],
	})) as AuthUserDoc | null
}

export function getFriendship(
	ctx: QueryCtx | MutationCtx,
	userId: string,
	friendId: string,
) {
	return ctx.db
		.query('friendships')
		.withIndex('by_userId_and_friendId', (q) =>
			q.eq('userId', userId).eq('friendId', friendId),
		)
		.unique()
}

export function getRequest(
	ctx: QueryCtx | MutationCtx,
	fromUserId: string,
	toUserId: string,
) {
	return ctx.db
		.query('friendRequests')
		.withIndex('by_fromUserId_and_toUserId', (q) =>
			q.eq('fromUserId', fromUserId).eq('toUserId', toUserId),
		)
		.unique()
}

export function getBlock(
	ctx: QueryCtx | MutationCtx,
	userId: string,
	blockedId: string,
) {
	return ctx.db
		.query('friendBlocks')
		.withIndex('by_userId_and_blockedId', (q) =>
			q.eq('userId', userId).eq('blockedId', blockedId),
		)
		.unique()
}

export function getStatusRow(ctx: QueryCtx | MutationCtx, userId: string) {
	return ctx.db
		.query('friendStatus')
		.withIndex('by_userId', (q) => q.eq('userId', userId))
		.unique()
}

/** Whether the list has reached `max` rows, without reading past it. */
export async function isFull(rows: { take: (n: number) => Promise<unknown[]> }, max: number) {
	return (await rows.take(max)).length >= max
}

export function hasMaxFriends(ctx: QueryCtx | MutationCtx, userId: string) {
	return isFull(
		ctx.db
			.query('friendships')
			.withIndex('by_userId_and_createdAt', (q) => q.eq('userId', userId)),
		MAX_FRIENDS,
	)
}

/** Makes two people friends; a no-op when they already are. */
export async function addFriendship(
	ctx: MutationCtx,
	userId: string,
	friendId: string,
) {
	const now = Date.now()
	if (!(await getFriendship(ctx, userId, friendId))) {
		await ctx.db.insert('friendships', { userId, friendId, createdAt: now })
	}
	if (!(await getFriendship(ctx, friendId, userId))) {
		await ctx.db.insert('friendships', {
			userId: friendId,
			friendId: userId,
			createdAt: now,
		})
	}
}

export async function removeFriendship(
	ctx: MutationCtx,
	userId: string,
	friendId: string,
) {
	for (const [a, b] of [
		[userId, friendId],
		[friendId, userId],
	] as const) {
		const row = await getFriendship(ctx, a, b)
		if (row) await ctx.db.delete(row._id)
	}
}

/** Deletes pending requests between two people, in both directions. */
export async function removeRequestsBetween(
	ctx: MutationCtx,
	userId: string,
	otherId: string,
) {
	for (const [from, to] of [
		[userId, otherId],
		[otherId, userId],
	] as const) {
		const row = await getRequest(ctx, from, to)
		if (row) await ctx.db.delete(row._id)
	}
}

/**
 * Removes a deleted account's friends data in bounded batches: friendships
 * from both sides, requests and blocks in both directions, its status and
 * presence. Returns true when there is more left for another run.
 */
export async function removeFriendDataOf(
	ctx: MutationCtx,
	userId: string,
	batch: number,
) {
	const friendships = await ctx.db
		.query('friendships')
		.withIndex('by_userId_and_createdAt', (q) => q.eq('userId', userId))
		.take(batch)
	for (const row of friendships) {
		await removeFriendship(ctx, userId, row.friendId)
	}
	if (friendships.length === batch) return true

	const sent = await ctx.db
		.query('friendRequests')
		.withIndex('by_fromUserId_and_createdAt', (q) => q.eq('fromUserId', userId))
		.take(batch)
	for (const row of sent) await ctx.db.delete(row._id)
	if (sent.length === batch) return true

	const received = await ctx.db
		.query('friendRequests')
		.withIndex('by_toUserId_and_createdAt', (q) => q.eq('toUserId', userId))
		.take(batch)
	for (const row of received) await ctx.db.delete(row._id)
	if (received.length === batch) return true

	const blocks = await ctx.db
		.query('friendBlocks')
		.withIndex('by_userId_and_createdAt', (q) => q.eq('userId', userId))
		.take(batch)
	for (const row of blocks) await ctx.db.delete(row._id)
	if (blocks.length === batch) return true

	const blockedBy = await ctx.db
		.query('friendBlocks')
		.withIndex('by_blockedId', (q) => q.eq('blockedId', userId))
		.take(batch)
	for (const row of blockedBy) await ctx.db.delete(row._id)
	if (blockedBy.length === batch) return true

	const status = await getStatusRow(ctx, userId)
	if (status) await ctx.db.delete(status._id)
	await presence.removeRoomUser(ctx, APP_ROOM, userId)
	return false
}
