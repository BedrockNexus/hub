import { v } from 'convex/values'
import type { Doc, Id } from '../../_generated/dataModel'
import { type QueryCtx, query } from '../../_generated/server'
import { authComponent } from '../../auth'
import { isPublicServer } from '../../lib/contentVisibility'
import {
	APP_ROOM,
	addFriendship,
	findUserByUsername,
	getAuthUser,
	getBlock,
	getFriendship,
	getFriendUser,
	getRequest,
	getStatusRow,
	HEARTBEAT_INTERVAL_MS,
	hasMaxFriends,
	isFull,
	MAX_BLOCKS,
	MAX_FRIENDS,
	MAX_INCOMING_REQUESTS,
	MAX_OUTGOING_REQUESTS,
	notFound,
	presence,
	refuse,
	removeFriendship,
	removeRequestsBetween,
	toFriendUser,
} from '../../lib/friends'
import { appMutation, appQuery } from '../../lib/functions'
import { resolveCdnObjectUrl } from '../../lib/r2'
import { enforceRateLimit } from '../../lib/rateLimits'

/**
 * Friends between BedrockNexus accounts. A request is sent by username and
 * accepted or declined by the other person; either side can remove the
 * friendship, and blocking stops requests and hides status both ways.
 *
 * The desktop app reports whether the game is running and the server the
 * person joined from the app (heartbeat); friends see that only in the app.
 * The website manages requests and friends but never shows status.
 *
 * Every function the app uses is an appQuery/appMutation, so a signed-out
 * call becomes a 401 in the public API (`/v1/me/friends`).
 */

const MAX_ID_LENGTH = 64
const MAX_USERNAME_LENGTH = 64
const SESSION_ID = /^[A-Za-z0-9_-]{8,64}$/
// Bedrock version numbers such as 1.26.65 or 1.26.70.22.
const GAME_VERSION = /^\d{1,3}(\.\d{1,5}){1,3}$/
const MAX_TOKEN_LENGTH = 256
const IMAGE_URL_EXPIRES_IN = 60 * 60 * 24 * 7

const friendUser = v.object({
	userId: v.string(),
	username: v.string(),
	displayName: v.string(),
	imageUrl: v.union(v.string(), v.null()),
})

const friendServer = v.object({
	id: v.string(),
	name: v.string(),
	host: v.string(),
	port: v.number(),
	iconUrl: v.union(v.string(), v.null()),
})

const gameVersion = v.object({
	edition: v.union(v.literal('release'), v.literal('preview')),
	version: v.string(),
})

const friendStatus = v.object({
	online: v.boolean(),
	playing: v.boolean(),
	// The game version they're playing, so the app can offer to switch to it.
	game: v.union(gameVersion, v.null()),
	// When they were last seen in the app; null while online or hidden.
	lastOnlineAt: v.union(v.number(), v.null()),
	server: v.union(friendServer, v.null()),
})

const pendingRequest = v.object({
	user: friendUser,
	createdAt: v.number(),
})

const settings = v.object({
	appearOffline: v.boolean(),
	shareServer: v.boolean(),
})

const relationship = v.union(
	v.literal('signedOut'),
	v.literal('self'),
	v.literal('none'),
	v.literal('friends'),
	v.literal('outgoing'),
	v.literal('incoming'),
	v.literal('blocked'),
)

const userArgs = { userId: v.string() }

function checkUserId(userId: string) {
	if (!userId || userId.length > MAX_ID_LENGTH) {
		throw notFound('No one has that account.')
	}
}

const DEFAULT_SETTINGS = { appearOffline: false, shareServer: true }

async function readSettings(ctx: QueryCtx, userId: string) {
	const row = await getStatusRow(ctx, userId)
	return row
		? { appearOffline: row.appearOffline, shareServer: row.shareServer }
		: DEFAULT_SETTINGS
}

async function toFriendServer(
	ctx: QueryCtx,
	serverId: Id<'servers'>,
): Promise<typeof friendServer.type | null> {
	const server = await ctx.db.get(serverId)
	if (!server || !isPublicServer(server)) {
		return null
	}
	return {
		id: server._id,
		name: server.name,
		host: server.ipAddress,
		port: server.port,
		iconUrl: server.logoR2Key
			? await resolveCdnObjectUrl(server.logoR2Key, IMAGE_URL_EXPIRES_IN)
			: null,
	}
}

async function readStatus(
	ctx: QueryCtx,
	userId: string,
): Promise<typeof friendStatus.type> {
	const offline = {
		online: false,
		playing: false,
		game: null,
		lastOnlineAt: null,
		server: null,
	}
	const row: Doc<'friendStatus'> | null = await getStatusRow(ctx, userId)
	if (row?.appearOffline) {
		return offline
	}
	const rooms = await presence.listUser(ctx, userId, false, 10)
	const room = rooms.find((entry) => entry.roomId === APP_ROOM)
	if (!room) {
		return offline
	}
	if (!room.online) {
		return {
			...offline,
			lastOnlineAt: room.lastDisconnected > 0 ? room.lastDisconnected : null,
		}
	}
	const playing = row?.playing ?? false
	const server =
		playing && row?.shareServer && row.serverId
			? await toFriendServer(ctx, row.serverId)
			: null
	const game = playing && row?.game ? row.game : null
	return { online: true, playing, game, lastOnlineAt: null, server }
}

async function listFriendRows(ctx: QueryCtx, userId: string) {
	return ctx.db
		.query('friendships')
		.withIndex('by_userId_and_createdAt', (q) => q.eq('userId', userId))
		.order('desc')
		.take(MAX_FRIENDS)
}

/** Your friends, newest first. The website's list; it has no status. */
export const list = appQuery({
	args: {},
	returns: v.array(v.object({ user: friendUser, since: v.number() })),
	handler: async (ctx) => {
		const rows = await listFriendRows(ctx, ctx.user._id)
		const friends = await Promise.all(
			rows.map(async (row) => {
				const user = await getFriendUser(ctx, row.friendId)
				return user ? { user, since: row.createdAt } : null
			}),
		)
		return friends.filter((friend) => friend !== null)
	},
})

/** Your friends with what the desktop app reports about them. */
export const listWithStatus = appQuery({
	args: {},
	returns: v.array(
		v.object({ user: friendUser, since: v.number(), status: friendStatus }),
	),
	handler: async (ctx) => {
		const rows = await listFriendRows(ctx, ctx.user._id)
		const friends = await Promise.all(
			rows.map(async (row) => {
				const user = await getFriendUser(ctx, row.friendId)
				if (!user) return null
				const status = await readStatus(ctx, row.friendId)
				return { user, since: row.createdAt, status }
			}),
		)
		return friends.filter((friend) => friend !== null)
	},
})

/** Requests waiting for you, and the ones you sent. Newest first. */
export const listRequests = appQuery({
	args: {},
	returns: v.object({
		incoming: v.array(pendingRequest),
		outgoing: v.array(pendingRequest),
	}),
	handler: async (ctx) => {
		const userId = ctx.user._id
		const [received, sent] = await Promise.all([
			ctx.db
				.query('friendRequests')
				.withIndex('by_toUserId_and_createdAt', (q) => q.eq('toUserId', userId))
				.order('desc')
				.take(MAX_INCOMING_REQUESTS),
			ctx.db
				.query('friendRequests')
				.withIndex('by_fromUserId_and_createdAt', (q) =>
					q.eq('fromUserId', userId),
				)
				.order('desc')
				.take(MAX_OUTGOING_REQUESTS),
		])
		const resolve = async (otherId: string, createdAt: number) => {
			const user = await getFriendUser(ctx, otherId)
			return user ? { user, createdAt } : null
		}
		const [incoming, outgoing] = await Promise.all([
			Promise.all(received.map((row) => resolve(row.fromUserId, row.createdAt))),
			Promise.all(sent.map((row) => resolve(row.toUserId, row.createdAt))),
		])
		return {
			incoming: incoming.filter((entry) => entry !== null),
			outgoing: outgoing.filter((entry) => entry !== null),
		}
	},
})

/** Requests waiting for you, for the navigation badge. 0 when signed out. */
export const incomingCount = query({
	args: {},
	returns: v.number(),
	handler: async (ctx) => {
		const user = await authComponent.safeGetAuthUser(ctx)
		if (!user) return 0
		const rows = await ctx.db
			.query('friendRequests')
			.withIndex('by_toUserId_and_createdAt', (q) => q.eq('toUserId', user._id))
			.take(MAX_INCOMING_REQUESTS)
		return rows.length
	},
})

/**
 * Where you stand with someone, for the button on their profile. Being
 * blocked by them reads as "none"; sending a request then just fails.
 */
export const getRelationship = query({
	args: userArgs,
	returns: relationship,
	handler: async (ctx, args) => {
		const viewer = await authComponent.safeGetAuthUser(ctx)
		if (!viewer) return 'signedOut'
		if (args.userId === viewer._id) return 'self'
		if (!args.userId || args.userId.length > MAX_ID_LENGTH) return 'none'
		if (await getBlock(ctx, viewer._id, args.userId)) return 'blocked'
		if (await getFriendship(ctx, viewer._id, args.userId)) return 'friends'
		if (await getRequest(ctx, viewer._id, args.userId)) return 'outgoing'
		if (await getRequest(ctx, args.userId, viewer._id)) return 'incoming'
		return 'none'
	},
})

/**
 * Sends a friend request by username. If they already asked you, this
 * accepts theirs instead. Sending again while one is waiting is a no-op.
 */
export const sendRequest = appMutation({
	args: { username: v.string() },
	returns: v.object({
		status: v.union(v.literal('sent'), v.literal('accepted'), v.literal('friends')),
		user: friendUser,
	}),
	handler: async (ctx, args) => {
		const me = ctx.user
		if (!me.username) {
			throw refuse(
				'Choose a username in your profile settings before adding friends.',
			)
		}
		const username = args.username.trim().replace(/^@/, '').toLowerCase()
		if (!username || username.length > MAX_USERNAME_LENGTH) {
			throw refuse('Enter a username.')
		}
		await enforceRateLimit(
			ctx,
			'friendRequest',
			me._id,
			'You have sent a lot of friend requests today. Try again tomorrow.',
		)

		const target = await findUserByUsername(ctx, username)
		const user = toFriendUser(target)
		if (!target || !user) {
			throw notFound('No one has that username.')
		}
		if (target._id === me._id) {
			throw refuse("You can't add yourself.")
		}
		if (await getBlock(ctx, me._id, target._id)) {
			throw refuse('You blocked this person. Unblock them first.')
		}
		if (await getBlock(ctx, target._id, me._id)) {
			throw refuse("You can't send this person a friend request.")
		}
		if (await getFriendship(ctx, me._id, target._id)) {
			return { status: 'friends' as const, user }
		}

		const theirs = await getRequest(ctx, target._id, me._id)
		if (theirs) {
			await acceptBetween(ctx, me._id, target._id)
			return { status: 'accepted' as const, user }
		}
		if (await getRequest(ctx, me._id, target._id)) {
			return { status: 'sent' as const, user }
		}

		if (await hasMaxFriends(ctx, me._id)) {
			throw refuse(`You have ${MAX_FRIENDS} friends, the most allowed.`)
		}
		const sent = ctx.db
			.query('friendRequests')
			.withIndex('by_fromUserId_and_createdAt', (q) => q.eq('fromUserId', me._id))
		if (await isFull(sent, MAX_OUTGOING_REQUESTS)) {
			throw refuse(
				'You have too many requests waiting for an answer. Cancel some first.',
			)
		}
		const waiting = ctx.db
			.query('friendRequests')
			.withIndex('by_toUserId_and_createdAt', (q) => q.eq('toUserId', target._id))
		if (await isFull(waiting, MAX_INCOMING_REQUESTS)) {
			throw refuse('This person has too many requests waiting right now.')
		}

		await ctx.db.insert('friendRequests', {
			fromUserId: me._id,
			toUserId: target._id,
			createdAt: Date.now(),
		})
		return { status: 'sent' as const, user }
	},
})

async function acceptBetween(
	ctx: Parameters<typeof addFriendship>[0],
	userId: string,
	otherId: string,
) {
	if (
		(await hasMaxFriends(ctx, userId)) ||
		(await hasMaxFriends(ctx, otherId))
	) {
		throw refuse(`Friend lists can have at most ${MAX_FRIENDS} people.`)
	}
	await addFriendship(ctx, userId, otherId)
	await removeRequestsBetween(ctx, userId, otherId)
}

async function limitChange(ctx: Parameters<typeof addFriendship>[0], userId: string) {
	await enforceRateLimit(
		ctx,
		'friendMutation',
		userId,
		'Too many changes to your friends. Please wait a moment.',
	)
}

/** Accepts the request they sent you. */
export const acceptRequest = appMutation({
	args: userArgs,
	returns: v.null(),
	handler: async (ctx, args) => {
		checkUserId(args.userId)
		await limitChange(ctx, ctx.user._id)
		if (!(await getRequest(ctx, args.userId, ctx.user._id))) {
			throw notFound('That request is no longer waiting.')
		}
		if (!(await getFriendUser(ctx, args.userId))) {
			await removeRequestsBetween(ctx, ctx.user._id, args.userId)
			throw notFound('That account no longer exists.')
		}
		await acceptBetween(ctx, ctx.user._id, args.userId)
		return null
	},
})

/** Declines the request they sent you. They are not told. */
export const declineRequest = appMutation({
	args: userArgs,
	returns: v.null(),
	handler: async (ctx, args) => {
		checkUserId(args.userId)
		await limitChange(ctx, ctx.user._id)
		const row = await getRequest(ctx, args.userId, ctx.user._id)
		if (row) await ctx.db.delete(row._id)
		return null
	},
})

/** Withdraws a request you sent. */
export const cancelRequest = appMutation({
	args: userArgs,
	returns: v.null(),
	handler: async (ctx, args) => {
		checkUserId(args.userId)
		await limitChange(ctx, ctx.user._id)
		const row = await getRequest(ctx, ctx.user._id, args.userId)
		if (row) await ctx.db.delete(row._id)
		return null
	},
})

/** Ends a friendship, for both people. */
export const removeFriend = appMutation({
	args: userArgs,
	returns: v.null(),
	handler: async (ctx, args) => {
		checkUserId(args.userId)
		await limitChange(ctx, ctx.user._id)
		await removeFriendship(ctx, ctx.user._id, args.userId)
		return null
	},
})

/**
 * Blocks someone: ends the friendship and any requests between you, and
 * stops their requests. They are not told.
 */
export const block = appMutation({
	args: userArgs,
	returns: v.null(),
	handler: async (ctx, args) => {
		checkUserId(args.userId)
		const me = ctx.user._id
		if (args.userId === me) {
			throw refuse("You can't block yourself.")
		}
		await limitChange(ctx, me)
		if (!(await getAuthUser(ctx, args.userId))) {
			throw notFound('No one has that account.')
		}
		if (!(await getBlock(ctx, me, args.userId))) {
			const blocks = ctx.db
				.query('friendBlocks')
				.withIndex('by_userId_and_createdAt', (q) => q.eq('userId', me))
			if (await isFull(blocks, MAX_BLOCKS)) {
				throw refuse(`You can block at most ${MAX_BLOCKS} people.`)
			}
			await ctx.db.insert('friendBlocks', {
				userId: me,
				blockedId: args.userId,
				createdAt: Date.now(),
			})
		}
		await removeFriendship(ctx, me, args.userId)
		await removeRequestsBetween(ctx, me, args.userId)
		return null
	},
})

export const unblock = appMutation({
	args: userArgs,
	returns: v.null(),
	handler: async (ctx, args) => {
		checkUserId(args.userId)
		await limitChange(ctx, ctx.user._id)
		const row = await getBlock(ctx, ctx.user._id, args.userId)
		if (row) await ctx.db.delete(row._id)
		return null
	},
})

/** People you blocked, newest first. */
export const listBlocked = appQuery({
	args: {},
	returns: v.array(v.object({ user: friendUser, createdAt: v.number() })),
	handler: async (ctx) => {
		const rows = await ctx.db
			.query('friendBlocks')
			.withIndex('by_userId_and_createdAt', (q) => q.eq('userId', ctx.user._id))
			.order('desc')
			.take(MAX_BLOCKS)
		const blocked = await Promise.all(
			rows.map(async (row) => {
				const user = await getFriendUser(ctx, row.blockedId)
				return user ? { user, createdAt: row.createdAt } : null
			}),
		)
		return blocked.filter((entry) => entry !== null)
	},
})

/** What friends may see: appear offline, and the server you are on. */
export const getSettings = appQuery({
	args: {},
	returns: settings,
	handler: async (ctx) => readSettings(ctx, ctx.user._id),
})

export const updateSettings = appMutation({
	args: {
		appearOffline: v.optional(v.boolean()),
		shareServer: v.optional(v.boolean()),
	},
	returns: settings,
	handler: async (ctx, args) => {
		await limitChange(ctx, ctx.user._id)
		const row = await getStatusRow(ctx, ctx.user._id)
		const next = {
			appearOffline:
				args.appearOffline ?? row?.appearOffline ?? DEFAULT_SETTINGS.appearOffline,
			shareServer:
				args.shareServer ?? row?.shareServer ?? DEFAULT_SETTINGS.shareServer,
		}
		if (row) {
			await ctx.db.patch(row._id, { ...next, updatedAt: Date.now() })
		} else {
			await ctx.db.insert('friendStatus', {
				userId: ctx.user._id,
				playing: false,
				...next,
				updatedAt: Date.now(),
			})
		}
		return next
	},
})

/**
 * The desktop app's keepalive, once a minute and whenever the game starts,
 * stops or joins a server. `serverId` is the catalog ID of the server joined
 * from the app; it is kept only while the game runs and only if public.
 */
export const heartbeat = appMutation({
	args: {
		sessionId: v.string(),
		playing: v.boolean(),
		serverId: v.optional(v.union(v.string(), v.null())),
		game: v.optional(v.union(gameVersion, v.null())),
	},
	returns: v.object({ sessionToken: v.string(), intervalMs: v.number() }),
	handler: async (ctx, args) => {
		if (!SESSION_ID.test(args.sessionId)) {
			throw refuse('Invalid session.')
		}
		const userId = ctx.user._id
		await enforceRateLimit(
			ctx,
			'presenceHeartbeat',
			userId,
			'Too many status updates. Please wait a moment.',
		)

		let serverId: Id<'servers'> | undefined
		if (args.playing && args.serverId && args.serverId.length <= MAX_ID_LENGTH) {
			const id = ctx.db.normalizeId('servers', args.serverId)
			const server = id ? await ctx.db.get(id) : null
			if (server && isPublicServer(server)) {
				serverId = server._id
			}
		}

		const game =
			args.playing && args.game && GAME_VERSION.test(args.game.version)
				? args.game
				: undefined
		const row = await getStatusRow(ctx, userId)
		if (!row) {
			await ctx.db.insert('friendStatus', {
				userId,
				playing: args.playing,
				serverId,
				game,
				...DEFAULT_SETTINGS,
				updatedAt: Date.now(),
			})
		} else if (
			row.playing !== args.playing ||
			row.serverId !== serverId ||
			row.game?.edition !== game?.edition ||
			row.game?.version !== game?.version
		) {
			await ctx.db.patch(row._id, {
				playing: args.playing,
				serverId,
				game,
				updatedAt: Date.now(),
			})
		}

		const { sessionToken } = await presence.heartbeat(
			ctx,
			APP_ROOM,
			userId,
			args.sessionId,
			HEARTBEAT_INTERVAL_MS,
		)
		return { sessionToken, intervalMs: HEARTBEAT_INTERVAL_MS }
	},
})

/** The app is closing; show the person offline now instead of in 2.5 minutes. */
export const disconnect = appMutation({
	args: { sessionToken: v.string() },
	returns: v.null(),
	handler: async (ctx, args) => {
		if (!args.sessionToken || args.sessionToken.length > MAX_TOKEN_LENGTH) {
			return null
		}
		await presence.disconnect(ctx, args.sessionToken)
		const row = await getStatusRow(ctx, ctx.user._id)
		if (row?.playing) {
			await ctx.db.patch(row._id, {
				playing: false,
				serverId: undefined,
				game: undefined,
				updatedAt: Date.now(),
			})
		}
		return null
	},
})
