import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { api, internal } from '../../_generated/api'
import { createTest, insertServer, signIn } from '../../test.setup'

beforeEach(() => {
	vi.useFakeTimers()
})
afterEach(() => {
	vi.useRealTimers()
})

const friends = api.functions.social.friends

describe('friends', () => {
	it('needs a signed-in user', async () => {
		const t = createTest()
		await expect(t.query(friends.list, {})).rejects.toThrow()
		await expect(
			t.mutation(friends.sendRequest, { username: 'someone' }),
		).rejects.toThrow()
		expect(await t.query(friends.incomingCount, {})).toBe(0)
		expect(await t.query(friends.getRelationship, { userId: 'x' })).toBe(
			'signedOut',
		)
	})

	it('sends, accepts and removes a friend request', async () => {
		const t = createTest()
		const alex = await signIn(t, 'alex')
		const sam = await signIn(t, 'sam')

		const sent = await alex.mutation(friends.sendRequest, { username: '@Sam ' })
		expect(sent).toMatchObject({ status: 'sent', user: { username: 'sam' } })
		// Sending again while it waits changes nothing.
		expect(
			await alex.mutation(friends.sendRequest, { username: 'sam' }),
		).toMatchObject({ status: 'sent' })

		expect(
			await alex.query(friends.getRelationship, { userId: sam.userId }),
		).toBe('outgoing')
		expect(
			await sam.query(friends.getRelationship, { userId: alex.userId }),
		).toBe('incoming')
		expect(await sam.query(friends.incomingCount, {})).toBe(1)
		const requests = await sam.query(friends.listRequests, {})
		expect(requests.incoming.map((r) => r.user.username)).toEqual(['alex'])
		expect(requests.outgoing).toEqual([])

		await sam.mutation(friends.acceptRequest, { userId: alex.userId })
		expect(await sam.query(friends.incomingCount, {})).toBe(0)
		expect(
			(await alex.query(friends.list, {})).map((f) => f.user.username),
		).toEqual(['sam'])
		expect(
			(await sam.query(friends.list, {})).map((f) => f.user.username),
		).toEqual(['alex'])
		expect(
			await alex.query(friends.getRelationship, { userId: sam.userId }),
		).toBe('friends')

		await sam.mutation(friends.removeFriend, { userId: alex.userId })
		expect(await alex.query(friends.list, {})).toEqual([])
		expect(await sam.query(friends.list, {})).toEqual([])
	})

	it('accepts when both people ask each other', async () => {
		const t = createTest()
		const alex = await signIn(t, 'alex')
		const sam = await signIn(t, 'sam')
		await alex.mutation(friends.sendRequest, { username: 'sam' })
		expect(
			await sam.mutation(friends.sendRequest, { username: 'alex' }),
		).toMatchObject({ status: 'accepted' })
		expect(await alex.query(friends.list, {})).toHaveLength(1)
		const requests = await alex.query(friends.listRequests, {})
		expect(requests).toEqual({ incoming: [], outgoing: [] })
	})

	it('declines and cancels quietly', async () => {
		const t = createTest()
		const alex = await signIn(t, 'alex')
		const sam = await signIn(t, 'sam')
		await alex.mutation(friends.sendRequest, { username: 'sam' })
		await sam.mutation(friends.declineRequest, { userId: alex.userId })
		expect(
			await alex.query(friends.getRelationship, { userId: sam.userId }),
		).toBe('none')

		await alex.mutation(friends.sendRequest, { username: 'sam' })
		await alex.mutation(friends.cancelRequest, { userId: sam.userId })
		expect(await sam.query(friends.incomingCount, {})).toBe(0)
		await expect(
			sam.mutation(friends.acceptRequest, { userId: alex.userId }),
		).rejects.toThrow()
	})

	it('refuses unknown people and yourself', async () => {
		const t = createTest()
		const alex = await signIn(t, 'alex')
		await expect(
			alex.mutation(friends.sendRequest, { username: 'nobody' }),
		).rejects.toThrow('No one has that username')
		await expect(
			alex.mutation(friends.sendRequest, { username: 'alex' }),
		).rejects.toThrow("You can't add yourself")
	})

	it('blocking ends the friendship and stops requests', async () => {
		const t = createTest()
		const alex = await signIn(t, 'alex')
		const sam = await signIn(t, 'sam')
		await alex.mutation(friends.sendRequest, { username: 'sam' })
		await sam.mutation(friends.acceptRequest, { userId: alex.userId })

		await sam.mutation(friends.block, { userId: alex.userId })
		expect(await alex.query(friends.list, {})).toEqual([])
		expect(
			await sam.query(friends.getRelationship, { userId: alex.userId }),
		).toBe('blocked')
		// The blocked person isn't told; their request just fails.
		expect(
			await alex.query(friends.getRelationship, { userId: sam.userId }),
		).toBe('none')
		await expect(
			alex.mutation(friends.sendRequest, { username: 'sam' }),
		).rejects.toThrow("can't send this person")
		await expect(
			sam.mutation(friends.sendRequest, { username: 'alex' }),
		).rejects.toThrow('Unblock them first')
		expect(
			(await sam.query(friends.listBlocked, {})).map((b) => b.user.username),
		).toEqual(['alex'])

		await sam.mutation(friends.unblock, { userId: alex.userId })
		expect(
			await alex.mutation(friends.sendRequest, { username: 'sam' }),
		).toMatchObject({ status: 'sent' })
	})

	it('shows status from the app, and respects the sharing settings', async () => {
		const t = createTest()
		const alex = await signIn(t, 'alex')
		const sam = await signIn(t, 'sam')
		await alex.mutation(friends.sendRequest, { username: 'sam' })
		await sam.mutation(friends.acceptRequest, { userId: alex.userId })
		const server = await insertServer(t, { slug: 'hive' })
		const draft = await insertServer(t, { slug: 'draft', status: 'draft' })

		const statusOfSam = async () =>
			(await alex.query(friends.listWithStatus, {}))[0]?.status

		expect(await statusOfSam()).toMatchObject({ online: false, server: null })

		const beat = await sam.mutation(friends.heartbeat, {
			sessionId: 'session-one',
			playing: true,
			serverId: server,
			game: { edition: 'preview', version: '1.26.70.22' },
		})
		expect(beat.intervalMs).toBe(60_000)
		expect(await statusOfSam()).toMatchObject({
			online: true,
			playing: true,
			game: { edition: 'preview', version: '1.26.70.22' },
			server: { id: server, name: 'hive', host: 'hive.example.com', port: 19_132 },
		})

		// Servers that aren't public are never shown, nor versions that aren't one.
		await sam.mutation(friends.heartbeat, {
			sessionId: 'session-one',
			playing: true,
			serverId: draft,
			game: { edition: 'release', version: 'not a version' },
		})
		expect(await statusOfSam()).toMatchObject({
			playing: true,
			game: null,
			server: null,
		})

		await sam.mutation(friends.heartbeat, {
			sessionId: 'session-one',
			playing: true,
			serverId: server,
		})
		await sam.mutation(friends.updateSettings, { shareServer: false })
		expect(await statusOfSam()).toMatchObject({ playing: true, server: null })

		await sam.mutation(friends.updateSettings, { appearOffline: true })
		expect(await statusOfSam()).toEqual({
			online: false,
			playing: false,
			game: null,
			lastOnlineAt: null,
			server: null,
		})
		expect(await sam.query(friends.getSettings, {})).toEqual({
			appearOffline: true,
			shareServer: false,
		})

		await sam.mutation(friends.updateSettings, { appearOffline: false })
		await sam.mutation(friends.disconnect, { sessionToken: beat.sessionToken })
		expect(await statusOfSam()).toMatchObject({ online: false, playing: false })

		// Strangers never see it.
		const stranger = await signIn(t, 'stranger')
		expect(await stranger.query(friends.listWithStatus, {})).toEqual([])
	})

	it('removes friends data with the account', async () => {
		const t = createTest()
		const alex = await signIn(t, 'alex')
		const sam = await signIn(t, 'sam')
		const kim = await signIn(t, 'kim')
		await alex.mutation(friends.sendRequest, { username: 'sam' })
		await sam.mutation(friends.acceptRequest, { userId: alex.userId })
		await alex.mutation(friends.sendRequest, { username: 'kim' })
		await kim.mutation(friends.block, { userId: alex.userId })
		await alex.mutation(friends.heartbeat, {
			sessionId: 'session-one',
			playing: false,
		})

		await t.mutation(internal.functions.social.cleanup.removeUserData, {
			userId: alex.userId,
		})
		await t.finishAllScheduledFunctions(vi.runAllTimers)

		const left = await t.run(async (ctx) => ({
			friendships: await ctx.db.query('friendships').take(10),
			requests: await ctx.db.query('friendRequests').take(10),
			blocks: await ctx.db.query('friendBlocks').take(10),
			status: await ctx.db.query('friendStatus').take(10),
		}))
		expect(left).toEqual({
			friendships: [],
			requests: [],
			blocks: [],
			status: [],
		})
	})
})
