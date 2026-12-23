import { describe, expect, it } from 'vitest'
import { api } from '../_generated/api'
import type { Id } from '../_generated/dataModel'
import { ensureProjectStats, ensureServerStats } from '../lib/discovery'
import {
	createTest,
	insertProject,
	insertServer,
	signIn,
	type TestClient,
} from '../test.setup'

/** Admins and moderators removing other people's reviews. */

async function projectStats(t: TestClient, projectId: Id<'projects'>) {
	return await t.run(async (ctx) => {
		const stats = await ensureProjectStats(ctx, projectId)
		return [stats.averageRating, stats.reviewCount]
	})
}

async function removalRecords(t: TestClient, contentId: string) {
	return await t.run(async (ctx) => {
		const audit = await ctx.db
			.query('adminActions')
			.withIndex('by_targetType_and_targetId')
			.collect()
		const events = await ctx.db
			.query('moderationEvents')
			.withIndex('by_contentId_and_createdAt', (q) =>
				q.eq('contentId', contentId),
			)
			.collect()
		return {
			audit: audit.filter((row) => row.targetId === contentId),
			events,
		}
	})
}

describe('project review removal', () => {
	async function setup() {
		const t = createTest()
		const owner = await signIn(t, 'owner')
		const reader = await signIn(t, 'reader')
		const other = await signIn(t, 'other')
		const moderator = await signIn(t, 'moderator', 'moderator')
		const admin = await signIn(t, 'admin', 'admin')
		const projectId = await insertProject(t, {
			slug: 'pack',
			ownerId: owner.userId,
			createdBy: owner.userId,
		})
		await t.run(async (ctx) => {
			await ensureProjectStats(ctx, projectId)
		})
		const reviewId = await reader.mutation(
			api.functions.projects.reviews.upsert,
			{ projectId, rating: 1, content: 'Spam link here' },
		)
		await other.mutation(api.functions.projects.reviews.upsert, {
			projectId,
			rating: 5,
		})
		return { t, owner, reader, other, moderator, admin, projectId, reviewId }
	}

	it('lets a moderator remove a review, with a record of it', async () => {
		const { t, reader, moderator, projectId, reviewId } = await setup()
		expect(await projectStats(t, projectId)).toEqual([3, 2])

		await moderator.mutation(api.functions.projects.reviews.moderatorRemove, {
			id: reviewId,
			reason: 'Spam',
		})

		expect(await projectStats(t, projectId)).toEqual([5, 1])
		const listed = await t.query(api.functions.projects.reviews.list, {
			projectId,
		})
		expect(listed.map((review) => review._id)).not.toContain(reviewId)
		expect(
			await reader.query(api.functions.projects.reviews.getUserReview, {
				projectId,
			}),
		).toBeNull()

		const { audit, events } = await removalRecords(t, projectId)
		expect(audit).toHaveLength(1)
		expect(audit[0]).toMatchObject({
			action: 'review.remove',
			actorId: moderator.userId,
			targetType: 'project',
			reason: 'Spam',
			changes: { reviewer: 'reader', rating: '1', content: 'Spam link here' },
		})
		expect(events.map((event) => event.action)).toEqual(['review.remove'])

		const history = await moderator.query(
			api.functions.moderation.history.list,
			{
				contentId: projectId,
				contentType: 'project',
				paginationOpts: { cursor: null, numItems: 10 },
			},
		)
		expect(history.page.map((row) => row.title)).toEqual(['Review removed'])
	})

	it('lets the author write a new review after a removal', async () => {
		const { t, reader, admin, projectId, reviewId } = await setup()
		await admin.mutation(api.functions.projects.reviews.moderatorRemove, {
			id: reviewId,
		})

		await reader.mutation(api.functions.projects.reviews.upsert, {
			projectId,
			rating: 4,
			content: 'Tried it properly this time.',
		})

		expect(await projectStats(t, projectId)).toEqual([4.5, 2])
		const review = await reader.query(
			api.functions.projects.reviews.getUserReview,
			{ projectId },
		)
		expect(review).toMatchObject({ isActive: true, rating: 4 })
		expect(review?.isEdited).toBeUndefined()
		expect(review?.updatedAt).toBeUndefined()
	})

	it('hides an own deleted review from its author', async () => {
		const { reader, projectId, reviewId } = await setup()
		await reader.mutation(api.functions.projects.reviews.remove, {
			id: reviewId,
		})
		expect(
			await reader.query(api.functions.projects.reviews.getUserReview, {
				projectId,
			}),
		).toBeNull()
	})

	it('refuses users and moderators of their own listing', async () => {
		const { t, other, admin, projectId, reviewId } = await setup()
		await expect(
			other.mutation(api.functions.projects.reviews.moderatorRemove, {
				id: reviewId,
			}),
		).rejects.toThrow('Moderator role required')

		const owningModerator = await signIn(t, 'owning-mod', 'moderator')
		await t.run(async (ctx) => {
			await ctx.db.patch('projects', projectId, {
				ownerId: owningModerator.userId,
				createdBy: owningModerator.userId,
			})
		})
		await expect(
			owningModerator.mutation(
				api.functions.projects.reviews.moderatorRemove,
				{ id: reviewId },
			),
		).rejects.toThrow('Ask an admin')

		// Admins can, even on a listing of their own.
		await t.run(async (ctx) => {
			await ctx.db.patch('projects', projectId, {
				ownerId: admin.userId,
				createdBy: admin.userId,
			})
		})
		await admin.mutation(api.functions.projects.reviews.moderatorRemove, {
			id: reviewId,
		})
		await expect(
			admin.mutation(api.functions.projects.reviews.moderatorRemove, {
				id: reviewId,
			}),
		).rejects.toThrow('Review not found')
	})

	it('rejects an overly long reason', async () => {
		const { moderator, reviewId } = await setup()
		await expect(
			moderator.mutation(api.functions.projects.reviews.moderatorRemove, {
				id: reviewId,
				reason: 'x'.repeat(501),
			}),
		).rejects.toThrow('under 500 characters')
	})
})

describe('server review removal', () => {
	it('hides the review, updates the stats and records it', async () => {
		const t = createTest()
		const owner = await signIn(t, 'owner')
		const reader = await signIn(t, 'reader')
		const moderator = await signIn(t, 'moderator', 'moderator')
		const serverId = await insertServer(t, {
			slug: 'realm',
			ownerId: owner.userId,
		})
		const reviewId = await reader.mutation(
			api.functions.servers.reviews.upsert,
			{ serverId, rating: 1, content: 'Abuse' },
		)
		const stats = () =>
			t.run(async (ctx) => {
				const row = await ensureServerStats(ctx, serverId)
				return [row.averageRating, row.reviewCount]
			})
		expect(await stats()).toEqual([1, 1])

		await moderator.mutation(api.functions.servers.reviews.moderatorRemove, {
			id: reviewId,
		})

		expect(await stats()).toEqual([0, 0])
		expect(
			await t.query(api.functions.servers.reviews.list, { serverId }),
		).toEqual([])
		expect(
			await reader.query(api.functions.servers.reviews.getUserReview, {
				serverId,
			}),
		).toBeNull()
		const { audit } = await removalRecords(t, serverId)
		expect(audit).toMatchObject([
			{ action: 'review.remove', targetType: 'server' },
		])

		await reader.mutation(api.functions.servers.reviews.upsert, {
			serverId,
			rating: 3,
		})
		expect(await stats()).toEqual([3, 1])
	})
})
