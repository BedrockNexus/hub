import { ConvexError, v } from 'convex/values'
import { components } from './_generated/api'
import { internalMutation, type MutationCtx } from './_generated/server'
import { isPublicServer } from './lib/contentVisibility'
import {
	APP_ROOM,
	addFriendship,
	findUserByUsername,
	getRequest,
	getStatusRow,
	presence,
} from './lib/friends'

const DEV_URL = 'https://original-crocodile-504.convex.cloud'
/** The demo friend stays "online" this long without the app running. */
const DEMO_ONLINE_MS = 60 * 60 * 1000

async function ensureDemoUser(
	ctx: MutationCtx,
	username: string,
	displayUsername: string,
) {
	const existing = await findUserByUsername(ctx, username)
	if (existing) return existing._id
	const now = Date.now()
	const created = await ctx.runMutation(components.betterAuth.adapter.create, {
		input: {
			model: 'user',
			data: {
				name: displayUsername,
				username,
				displayUsername,
				email: `${username}@example.invalid`,
				emailVerified: false,
				role: 'user',
				createdAt: now,
				updatedAt: now,
			},
		},
	})
	return String(created._id)
}

/**
 * Development only: lets you log in as Demo Friend
 * (nexus-demo-friend@example.invalid) to try the account pages. Pass a
 * Better Auth password hash (`hashPassword` from better-auth/crypto).
 */
export const enableDemoLogin = internalMutation({
	args: { passwordHash: v.string() },
	returns: v.string(),
	handler: async (ctx, args) => {
		if (process.env.CONVEX_CLOUD_URL !== DEV_URL) {
			throw new ConvexError('Development only')
		}
		const userId = await ensureDemoUser(ctx, 'nexus-demo-friend', 'Demo Friend')
		const now = Date.now()
		await ctx.runMutation(components.betterAuth.adapter.updateOne, {
			input: {
				model: 'user',
				where: [{ field: '_id', value: userId }],
				update: { emailVerified: true, updatedAt: now },
			},
		})
		const account = await ctx.runQuery(components.betterAuth.adapter.findOne, {
			model: 'account',
			where: [{ field: 'userId', value: userId }],
		})
		if (account) {
			await ctx.runMutation(components.betterAuth.adapter.updateOne, {
				input: {
					model: 'account',
					where: [{ field: '_id', value: String(account._id) }],
					update: { password: args.passwordHash, updatedAt: now },
				},
			})
		} else {
			await ctx.runMutation(components.betterAuth.adapter.create, {
				input: {
					model: 'account',
					data: {
						accountId: userId,
						providerId: 'credential',
						userId,
						password: args.passwordHash,
						createdAt: now,
						updatedAt: now,
					},
				},
			})
		}
		return 'nexus-demo-friend@example.invalid'
	},
})

/**
 * Development only: gives an account two demo people to try friends with.
 * "Demo Friend" is a friend playing on a public server, so the launcher shows
 * Join; "Demo Pal" has sent a request to accept or decline. Safe to rerun;
 * rerunning also puts Demo Friend back online for an hour.
 *
 *   bun x convex run devFriendsSeed:seedFriends '{"username":"you"}'
 */
export const seedFriends = internalMutation({
	args: { username: v.string() },
	returns: v.object({
		friend: v.string(),
		requester: v.string(),
		server: v.union(v.string(), v.null()),
	}),
	handler: async (ctx, args) => {
		if (process.env.CONVEX_CLOUD_URL !== DEV_URL) {
			throw new ConvexError('Development only')
		}
		const target = await findUserByUsername(
			ctx,
			args.username.trim().replace(/^@/, '').toLowerCase(),
		)
		if (!target) {
			throw new ConvexError('No user has that username')
		}
		const friendId = await ensureDemoUser(ctx, 'nexus-demo-friend', 'Demo Friend')
		const palId = await ensureDemoUser(ctx, 'nexus-demo-pal', 'Demo Pal')

		await addFriendship(ctx, target._id, friendId)
		if (
			!(await getRequest(ctx, palId, target._id)) &&
			!(await getRequest(ctx, target._id, palId))
		) {
			await ctx.db.insert('friendRequests', {
				fromUserId: palId,
				toUserId: target._id,
				createdAt: Date.now(),
			})
		}

		const servers = await ctx.db
			.query('servers')
			.withIndex('by_status', (q) => q.eq('status', 'published'))
			.take(20)
		const server = servers.find((candidate) => isPublicServer(candidate))
		const status = await getStatusRow(ctx, friendId)
		const fields = {
			playing: true,
			serverId: server?._id,
			appearOffline: false,
			shareServer: true,
			updatedAt: Date.now(),
		}
		if (status) {
			await ctx.db.patch(status._id, fields)
		} else {
			await ctx.db.insert('friendStatus', { userId: friendId, ...fields })
		}
		await presence.heartbeat(
			ctx,
			APP_ROOM,
			friendId,
			'demo-friend-session',
			DEMO_ONLINE_MS,
		)
		return { friend: friendId, requester: palId, server: server?.name ?? null }
	},
})
