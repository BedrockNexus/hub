import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { api } from '../../_generated/api'
import type { Id } from '../../_generated/dataModel'
import {
	createTest,
	insertProject,
	insertRelease,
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

const description =
	'A detailed community creation with features, requirements, and clear installation instructions.'

/** A never-published resource pack, submitted and sent back by a moderator. */
async function sentBack(t: TestClient) {
	const owner = await signIn(t, 'creator')
	const moderator = await signIn(t, 'moderator', 'moderator')
	const category = await t.run((ctx) =>
		ctx.db.insert('projectCategories', {
			projectType: 'resource_pack',
			name: 'Textures',
			slug: 'textures',
			sortOrder: 0,
			isActive: true,
			createdAt: 1,
			updatedAt: 1,
		}),
	)
	const id = await insertProject(t, {
		slug: 'pack',
		type: 'resource_pack',
		description,
		categoryIds: [category],
		ownerId: owner.userId,
		createdBy: owner.userId,
		status: 'draft',
		moderationStatus: 'pending',
	})
	await insertRelease(t, id, '1.0.0')
	await owner.mutation(api.functions.projects.projects.update, {
		id,
		status: 'under_review',
	})
	const submitted = await get(t, id)
	tick()
	await reviewMutation(
		t,
		moderator,
		api.functions.projects.projects.requestChanges,
		{ id, reason: 'Wrong screenshots' },
	)
	tick()
	return { owner, moderator, id, submitted }
}

async function reviewNotices(t: TestClient, userId: string) {
	const rows = await t.run((ctx) =>
		ctx.db
			.query('notifications')
			.withIndex('by_userId_and_createdAt', (q) => q.eq('userId', userId))
			.order('desc')
			.collect(),
	)
	return rows
		.filter((row) => row.kind === 'review')
		.map((row) => ({ detail: row.detail, read: row.readAt !== undefined }))
}

async function get(t: TestClient, id: Id<'projects'>) {
	const item = await t.run((ctx) => ctx.db.get(id))
	if (!item) throw new Error('missing project')
	return item
}

describe('fixing a change request', () => {
	it('edits the feedback the creator sees without allowing a take back later', async () => {
		const t = createTest()
		const { moderator, id } = await sentBack(t)
		await reviewMutation(
			t,
			moderator,
			api.functions.projects.changeRequests.editFeedback,
			{ id, reason: 'Replace the second screenshot' },
		)
		expect(await get(t, id)).toMatchObject({
			submissionStatus: 'changes_requested',
			submissionReason: 'Replace the second screenshot',
			moderationReason: 'Replace the second screenshot',
		})
		expect(
			await moderator.query(api.functions.projects.changeRequests.getState, {
				id,
			}),
		).toEqual({ canTakeBack: true })
	})

	it('takes a change request back into the queue as it was submitted', async () => {
		const t = createTest()
		const { owner, moderator, id, submitted } = await sentBack(t)
		await reviewMutation(
			t,
			moderator,
			api.functions.projects.changeRequests.takeBack,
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
		expect(restored.moderationReason).toBeUndefined()
		expect(restored.submissionReason).toBeUndefined()
		const queue = await moderator.query(api.functions.moderation.work.queue, {})
		expect(queue.rows.map((row) => row.id)).toContain(id)
		// The creator never opened the request, so it is simply withdrawn.
		expect(await reviewNotices(t, owner.userId)).toEqual([])
		// It can be decided again, at the restored revision.
		await reviewMutation(
			t,
			moderator,
			api.functions.projects.projects.adminUpdate,
			{ id, status: 'published', moderationStatus: 'approved' },
		)
		expect(await get(t, id)).toMatchObject({
			status: 'published',
			submissionStatus: 'approved',
		})
	})

	it('tells a creator who already read the request that it was withdrawn', async () => {
		const t = createTest()
		const { owner, moderator, id } = await sentBack(t)
		expect(await reviewNotices(t, owner.userId)).toEqual([
			{ detail: 'Changes requested', read: false },
		])
		await t.run(async (ctx) => {
			const rows = await ctx.db
				.query('notifications')
				.withIndex('by_userId_and_createdAt', (q) =>
					q.eq('userId', owner.userId),
				)
				.collect()
			for (const row of rows) await ctx.db.patch(row._id, { readAt: Date.now() })
		})
		tick()
		await reviewMutation(
			t,
			moderator,
			api.functions.projects.changeRequests.takeBack,
			{ id },
		)
		expect(await reviewNotices(t, owner.userId)).toEqual([
			{ detail: 'Change request withdrawn. Back in review', read: false },
			{ detail: 'Changes requested', read: true },
		])
	})

	it('cannot be taken back once the creator has started on the changes', async () => {
		const t = createTest()
		const { owner, moderator, id } = await sentBack(t)
		await owner.mutation(api.functions.projects.projects.update, {
			id,
			summary: 'Started fixing the screenshots',
		})
		expect(
			await moderator.query(api.functions.projects.changeRequests.getState, {
				id,
			}),
		).toMatchObject({
			canTakeBack: false,
			takeBackBlocked: expect.stringContaining('started on the changes'),
		})
		await expect(
			reviewMutation(
				t,
				moderator,
				api.functions.projects.changeRequests.takeBack,
				{ id },
			),
		).rejects.toThrow('can no longer be taken back')
		// The message can still be corrected.
		await reviewMutation(
			t,
			moderator,
			api.functions.projects.changeRequests.editFeedback,
			{ id, reason: 'Only the second screenshot' },
		)
		expect((await get(t, id)).submissionReason).toBe(
			'Only the second screenshot',
		)
	})

	it('does not apply to an unpublished listing or to non-moderators', async () => {
		const t = createTest()
		const { owner, moderator, id } = await sentBack(t)
		await expect(
			owner.mutation(api.functions.projects.changeRequests.takeBack, {
				id,
			}),
		).rejects.toThrow('Moderator role required')

		const live = await insertProject(t, { slug: 'live' })
		await insertRelease(t, live, '1.0.0')
		await reviewMutation(
			t,
			moderator,
			api.functions.projects.projects.adminUpdate,
			{
				id: live,
				status: 'draft',
				moderationStatus: 'approved',
				moderationReason: 'Broken download',
			},
		)
		expect(await get(t, live)).toMatchObject({
			submissionStatus: 'changes_requested',
		})
		expect(
			await moderator.query(api.functions.projects.changeRequests.getState, {
				id: live,
			}),
		).toBeNull()
		await expect(
			reviewMutation(
				t,
				moderator,
				api.functions.projects.changeRequests.editFeedback,
				{ id: live, reason: 'Something else' },
			),
		).rejects.toThrow('Only a change request')
	})
})
