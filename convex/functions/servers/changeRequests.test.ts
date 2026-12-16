import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { api } from '../../_generated/api'
import type { Id } from '../../_generated/dataModel'
import {
	createTest,
	insertServer,
	reviewMutation,
	signIn,
	type TestClient,
} from '../../test.setup'

beforeEach(() => {
	vi.useFakeTimers()
})
afterEach(() => {
	vi.useRealTimers()
})

/** Moves the clock on a second (test sign-ins last one minute). */
function tick() {
	vi.setSystemTime(Date.now() + 1000)
}

async function get(t: TestClient, id: Id<'servers'>) {
	const item = await t.run((ctx) => ctx.db.get(id))
	if (!item) throw new Error('missing server')
	return item
}

/** A new server, submitted by its owner and sent back by a moderator. */
async function sentBack(t: TestClient) {
	const owner = await signIn(t, 'owner')
	const moderator = await signIn(t, 'moderator', 'moderator')
	const categoryId = await t.run((ctx) =>
		ctx.db.insert('serverCategories', {
			name: 'Survival',
			slug: 'survival',
			sortOrder: 0,
			isActive: true,
		}),
	)
	const id = await insertServer(t, {
		slug: 'first-server',
		ownerId: owner.userId,
		status: 'draft',
		categoryIds: [categoryId],
	})
	await t.run((ctx) => ctx.db.patch(id, { verifiedAt: 1 }))
	await owner.mutation(api.functions.servers.servers.update, {
		id,
		status: 'published',
	})
	const submitted = await get(t, id)
	tick()
	await reviewMutation(t, moderator, api.functions.servers.servers.updateAdmin, {
		id,
		status: 'draft',
		moderationStatus: 'pending',
		moderationReason: 'Add your server rules',
	})
	tick()
	return { owner, moderator, id, submitted }
}

describe('fixing a server change request', () => {
	it('takes it back into the queue as it was submitted', async () => {
		const t = createTest()
		const { moderator, id, submitted } = await sentBack(t)
		expect(
			await moderator.query(api.functions.servers.changeRequests.getState, {
				id,
			}),
		).toEqual({ canTakeBack: true })
		await reviewMutation(
			t,
			moderator,
			api.functions.servers.changeRequests.editFeedback,
			{ id, reason: 'Add your server rules and a Discord link' },
		)
		expect(await get(t, id)).toMatchObject({
			submissionReason: 'Add your server rules and a Discord link',
			moderationReason: 'Add your server rules and a Discord link',
		})
		await reviewMutation(
			t,
			moderator,
			api.functions.servers.changeRequests.takeBack,
			{ id },
		)
		const restored = await get(t, id)
		expect(restored).toMatchObject({
			status: 'under_review',
			moderationStatus: 'pending',
			submissionStatus: 'pending',
			submissionRevision: submitted.submissionRevision,
			submittedAt: submitted.submittedAt,
		})
		expect(restored.submissionReason).toBeUndefined()
		const queue = await moderator.query(api.functions.moderation.work.queue, {})
		expect(queue.rows.map((row) => row.id)).toContain(id)
	})

	it('only edits once the owner has started on the changes', async () => {
		const t = createTest()
		const { owner, moderator, id } = await sentBack(t)
		await owner.mutation(api.functions.servers.servers.update, {
			id,
			smallDescription: 'Now with rules',
		})
		const state = await moderator.query(
			api.functions.servers.changeRequests.getState,
			{ id },
		)
		expect(state?.canTakeBack).toBe(false)
		await expect(
			reviewMutation(
				t,
				moderator,
				api.functions.servers.changeRequests.takeBack,
				{ id },
			),
		).rejects.toThrow('can no longer be taken back')
	})

	it('does not apply to an unpublished server', async () => {
		const t = createTest()
		const moderator = await signIn(t, 'moderator', 'moderator')
		const id = await insertServer(t, { slug: 'live-server' })
		await t.run((ctx) =>
			ctx.db.patch(id, {
				verifiedAt: 1,
				publishedAt: 1,
				moderationStatus: 'approved',
			}),
		)
		await reviewMutation(
			t,
			moderator,
			api.functions.servers.servers.updateAdmin,
			{
				id,
				status: 'draft',
				moderationStatus: 'approved',
				moderationReason: 'Offline for a month',
			},
		)
		expect(await get(t, id)).toMatchObject({
			submissionStatus: 'changes_requested',
		})
		expect(
			await moderator.query(api.functions.servers.changeRequests.getState, {
				id,
			}),
		).toBeNull()
	})
})
