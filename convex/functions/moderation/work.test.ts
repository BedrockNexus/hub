import { afterProjectWrite } from '../../lib/activity'
import { reviewWork } from '../../lib/reviewWork'
import { beforeEach, afterEach, describe, it, expect, vi } from 'vitest'
import { api, internal } from '../../_generated/api'
import {
	createTest,
	signIn,
	insertProject,
	insertRelease,
	reviewMutation,
} from '../../test.setup'
beforeEach(() => vi.useFakeTimers())

/** The caller's review decisions, as the notification bell lists them. */
async function reviewNotifications(client: {
	query: ReturnType<typeof createTest>['query']
}) {
	const result = await client.query(
		api.functions.social.notifications.listMine,
		{ paginationOpts: { cursor: null, numItems: 20 } },
	)
	return result.page.filter((row) => row.kind === 'review')
}
afterEach(() => vi.useRealTimers())
describe('review assignment and notifications', () => {
	it('blocks competing decisions, releases claims, and delivers private creator feedback', async () => {
		const t = createTest()
		const owner = await signIn(t, 'owner')
		const first = await signIn(t, 'first', 'admin')
		const second = await signIn(t, 'second', 'admin')
		const id = await insertProject(t, {
			slug: 'claimed',
			ownerId: owner.userId,
			createdBy: owner.userId,
			status: 'under_review',
			moderationStatus: 'pending',
			submissionStatus: 'pending',
			submissionRevision: 1,
		})
		await insertRelease(t, id, '1.0.0')
		await expect(
			owner.query(api.functions.moderation.work.queue, {}),
		).rejects.toThrow('Moderator role required')
		await first.mutation(api.functions.moderation.work.claim, {
			contentId: id,
			revision: 1,
		})
		await expect(
			owner.query(api.functions.moderation.work.assignment, {
				contentId: id,
				revision: 1,
			}),
		).rejects.toThrow('Moderator role required')
		expect(
			await first.query(api.functions.moderation.work.assignment, {
				contentId: id,
				revision: 1,
			}),
		).toMatchObject({ assignee: 'first', mine: true })
		expect(
			await second.query(api.functions.moderation.work.assignment, {
				contentId: id,
				revision: 1,
			}),
		).toMatchObject({ assignee: 'first', mine: false })
		expect(
			await second.query(api.functions.moderation.work.assignment, {
				contentId: id,
				revision: 2,
			}),
		).toEqual({ mine: false })
		await expect(
			second.mutation(api.functions.moderation.work.claim, {
				contentId: id,
				revision: 1,
			}),
		).rejects.toThrow('Another moderator')
		await expect(
			reviewMutation(
				t,
				second,
				api.functions.projects.projects.adminUpdate,
				{ id, status: 'published', moderationStatus: 'approved' },
			),
		).rejects.toThrow('assigned to another')
		expect((await t.run((ctx) => ctx.db.get(id)))?.status).toBe(
			'under_review',
		)
		await reviewMutation(
			t,
			first,
			api.functions.projects.projects.requestChanges,
			{ id, reason: 'Add installation instructions.' },
		)
		const notices = await reviewNotifications(owner)
		expect(notices[0]).toMatchObject({
			detail: 'Changes requested',
			// The owner's view: the dashboard page, even while unpublished.
			subject: { targetId: id, href: expect.stringContaining('/dashboard/') },
		})
		expect(notices[0].readAt).toBeUndefined()
		expect(await reviewNotifications(second)).toEqual([])
		await owner.mutation(api.functions.social.notifications.markRead, {
			notificationIds: [notices[0]._id],
		})
		expect((await reviewNotifications(owner))[0].readAt).toBeDefined()
		expect(
			(await first.query(api.functions.moderation.work.queue, {})).rows,
		).toEqual([])
	})
	it('folds the actions of one decision into one named notice', async () => {
		const t = createTest()
		const owner = await signIn(t, 'owner')
		const moderator = await signIn(t, 'moderator', 'admin')
		const id = await insertProject(t, {
			slug: 'folded',
			ownerId: owner.userId,
			createdBy: owner.userId,
			status: 'under_review',
			moderationStatus: 'pending',
			submissionStatus: 'pending',
			submissionRevision: 1,
		})
		const name = (await t.run((ctx) => ctx.db.get(id)))?.name
		await t.run(async (ctx) => {
			// Approving a plugin records the version approval, then the
			// listing approval, in the same mutation.
			await reviewWork(ctx, moderator.userId, {
				action: 'plugin.approve',
				targetType: 'project',
				targetId: id,
				reason: 'Version approved for publication.',
			})
			await reviewWork(ctx, moderator.userId, {
				action: 'plugin.approve',
				targetType: 'project',
				targetId: id,
			})
		})
		const notices = await reviewNotifications(owner)
		expect(notices).toHaveLength(1)
		expect(notices[0]).toMatchObject({
			detail: 'Approved for publication',
			subject: { name },
		})

		// A later decision on the same listing is a new notice.
		vi.advanceTimersByTime(11_000)
		await t.run((ctx) =>
			reviewWork(ctx, moderator.userId, {
				action: 'project.requestChanges',
				targetType: 'project',
				targetId: id,
				reason: 'Add screenshots.',
			}),
		)
		expect(await reviewNotifications(owner)).toHaveLength(2)
	})
	it('moves unread old review notices to the bell and drops read ones', async () => {
		const t = createTest()
		const owner = await signIn(t, 'owner')
		const id = await insertProject(t, {
			slug: 'moved',
			ownerId: owner.userId,
			createdBy: owner.userId,
		})
		await t.run(async (ctx) => {
			for (const read of [false, true]) {
				await ctx.db.insert('reviewNotices', {
					userId: owner.userId,
					contentId: id,
					contentType: 'project',
					title: read ? 'Old and read' : 'Changes requested',
					read,
					createdAt: Date.now(),
				})
			}
		})
		await t.mutation(internal.functions.moderation.work.moveReviewNotices, {})
		const notices = await reviewNotifications(owner)
		expect(notices).toHaveLength(1)
		expect(notices[0]).toMatchObject({ detail: 'Changes requested' })
		expect(
			await t.run((ctx) => ctx.db.query('reviewNotices').collect()),
		).toEqual([])
	})
	it('expires abandoned claims after thirty minutes', async () => {
		const t = createTest()
		const first = await signIn(t, 'first', 'admin')
		await signIn(t, 'second', 'admin')
		const id = await insertProject(t, {
			slug: 'expires',
			submissionStatus: 'pending',
			submissionRevision: 1,
		})
		await first.mutation(api.functions.moderation.work.claim, {
			contentId: id,
			revision: 1,
		})
		await t.finishAllScheduledFunctions(vi.runAllTimers)
		const refreshed = await signIn(t, 'refreshed', 'admin')
		await refreshed.mutation(api.functions.moderation.work.claim, {
			contentId: id,
			revision: 1,
		})
		expect(
			(await refreshed.query(api.functions.moderation.work.queue, {}))
				.rows[0].mine,
		).toBe(true)
	})
})

describe.each(['addon', 'resource_pack'] as const)(
	'%s standalone release reviews',
	(type) => {
		it('includes versions in queue counts, assignments, independent claims and creator notices', async () => {
			const t = createTest()
			const owner = await signIn(t, 'creator')
			const first = await signIn(t, 'reviewer-one', 'admin')
			const second = await signIn(t, 'reviewer-two', 'admin')
			const projectId = await insertProject(t, {
				slug: 'release-project',
				type,
				ownerId: owner.userId,
				createdBy: owner.userId,
			})
			const older = await insertRelease(t, projectId, '2.0.0', {
				reviewStatus: 'pending',
				createdAt: Date.now() - 90_000_000,
			})
			const newer = await insertRelease(t, projectId, '3.0.0', {
				reviewStatus: 'pending',
			})
			await t.mutation(
				internal.functions.moderation.work.backfillReleaseQueue,
				{},
			)
			expect(
				(
					await owner.query(
						api.functions.projects.projects.listMyContent,
						{},
					)
				)[0],
			).toMatchObject({ hasPendingVersions: true })
			let rows = (
				await first.query(api.functions.moderation.work.queue, {})
			).rows
			expect(rows.map((row) => row.id)).toEqual([older, newer])
			expect(rows[0]).toMatchObject({
				projectId,
				version: '2.0.0',
				packType: type,
				submittedAt: Date.now() - 90_000_000,
			})
			await expect(
				owner.mutation(api.functions.moderation.work.claim, {
					contentId: older,
					revision: rows[0].revision,
				}),
			).rejects.toThrow('Moderator role required')
			await expect(
				first.mutation(api.functions.moderation.work.claim, {
					contentId: older,
					revision: 0,
				}),
			).rejects.toThrow('Reload')
			await first.mutation(api.functions.moderation.work.claim, {
				contentId: older,
				revision: rows[0].revision,
			})
			await expect(
				second.mutation(api.functions.moderation.work.claim, {
					contentId: older,
					revision: rows[0].revision,
				}),
			).rejects.toThrow('Another moderator')
			await second.mutation(api.functions.moderation.work.claim, {
				contentId: newer,
				revision: rows[1].revision,
			})
			rows = (await first.query(api.functions.moderation.work.queue, {}))
				.rows
			expect(rows.map((row) => row.mine)).toEqual([true, false])
			for (const decision of ['approved', 'rejected'] as const) {
				await expect(
					second.mutation(
						api.functions.projects.versions.reviewRelease,
						{
							versionId: older,
							decision,
							reason: 'Please fix the content.',
						},
					),
				).rejects.toThrow('assigned to another')
				expect(
					(await t.run((ctx) => ctx.db.get(older)))?.reviewStatus,
				).toBe('pending')
			}
			await first.mutation(
				api.functions.projects.versions.reviewRelease,
				{
					versionId: older,
					decision: 'rejected',
					reason: 'Fix the installation instructions.',
				},
			)
			const notices = await reviewNotifications(owner)
			expect(notices[0]).toMatchObject({
				subject: { targetId: projectId },
				version: '2.0.0',
				detail: 'Release rejected',
			})
			expect(await reviewNotifications(second)).toEqual([])
			expect(
				await t.run((ctx) =>
					ctx.db
						.query('reviewClaims')
						.withIndex('by_contentId', (q) =>
							q.eq('contentId', older),
						)
						.unique(),
				),
			).toBeNull()
			expect(
				(
					await first.query(api.functions.moderation.work.queue, {})
				).rows.map((row) => row.id),
			).toEqual([newer])
			await second.mutation(
				api.functions.projects.versions.reviewRelease,
				{ versionId: newer, decision: 'approved' },
			)
			expect(
				(await first.query(api.functions.moderation.work.queue, {}))
					.rows,
			).toEqual([])
			expect(
				(
					await owner.query(
						api.functions.projects.projects.listMyContent,
						{},
					)
				)[0],
			).toMatchObject({ hasPendingVersions: false })
			expect(
				(await t.run((ctx) => ctx.db.get(newer)))
					?.standaloneReviewPending,
			).toBe(false)
		})
		it('groups listing submissions, hides private or deleting releases, and restores eligibility after moderation', async () => {
			const t = createTest()
			const admin = await signIn(t, 'reviewer', 'admin')
			const projectId = await insertProject(t, {
				slug: 'transitioning',
				type,
			})
			const versionId = await insertRelease(t, projectId, '2.0.0', {
				reviewStatus: 'pending',
			})
			const revision = (await t.run((ctx) => ctx.db.get(versionId)))!
				.createdAt
			await t.mutation(
				internal.functions.moderation.work.syncProjectReleases,
				{ projectId },
			)
			await admin.mutation(api.functions.moderation.work.claim, {
				contentId: versionId,
				revision,
			})
			await t.run((ctx) =>
				ctx.db.patch(projectId, {
					submissionStatus: 'pending',
					submissionRevision: 2,
				}),
			)
			// Queue and decisions check current parent state even before the scheduled index refresh.
			expect(
				(
					await admin.query(api.functions.moderation.work.queue, {})
				).rows.map((row) => row.id),
			).toEqual([projectId])
			await expect(
				admin.mutation(api.functions.projects.versions.reviewRelease, {
					versionId,
					decision: 'approved',
				}),
			).rejects.toThrow('together')
			await t.mutation(
				internal.functions.moderation.work.syncProjectReleases,
				{ projectId },
			)
			expect(
				await t.run((ctx) =>
					ctx.db
						.query('reviewClaims')
						.withIndex('by_contentId', (q) =>
							q.eq('contentId', versionId),
						)
						.unique(),
				),
			).toBeNull()
			for (const patch of [
				{
					submissionStatus: 'approved' as const,
					moderationStatus: 'flagged' as const,
				},
				{
					moderationStatus: 'approved' as const,
					status: 'draft' as const,
				},
			]) {
				await t.run((ctx) => ctx.db.patch(projectId, patch))
				await t.mutation(
					internal.functions.moderation.work.syncProjectReleases,
					{ projectId },
				)
				expect(
					(await admin.query(api.functions.moderation.work.queue, {}))
						.rows,
				).toEqual([])
				await expect(
					admin.mutation(
						api.functions.projects.versions.reviewRelease,
						{ versionId, decision: 'approved' },
					),
				).rejects.toThrow('approved public')
			}
			await t.run((ctx) =>
				ctx.db.patch(projectId, {
					status: 'published',
					moderationStatus: 'approved',
				}),
			)
			await t.mutation(
				internal.functions.moderation.work.syncProjectReleases,
				{ projectId },
			)
			expect(
				(
					await admin.query(api.functions.moderation.work.queue, {})
				).rows.map((row) => row.id),
			).toEqual([versionId])
			await t.run((ctx) =>
				ctx.db.patch(versionId, { deletionRequestedAt: Date.now() }),
			)
			expect(
				(await admin.query(api.functions.moderation.work.queue, {}))
					.rows,
			).toEqual([])
			await expect(
				admin.mutation(api.functions.moderation.work.claim, {
					contentId: versionId,
					revision,
				}),
			).rejects.toThrow('Reload')
			await expect(
				admin.mutation(api.functions.projects.versions.reviewRelease, {
					versionId,
					decision: 'rejected',
					reason: 'No longer needed',
				}),
			).rejects.toThrow('not waiting')
		})
	},
)
it('backfills past draft releases without starving eligible releases and stays idempotent', async () => {
	const t = createTest()
	await signIn(t, 'reviewer', 'admin')
	const draft = await insertProject(t, {
		slug: 'draft-release',
		status: 'draft',
		moderationStatus: 'pending',
	})
	for (let i = 0; i < 105; i++)
		await insertRelease(t, draft, String(i), { reviewStatus: 'pending' })
	const publicId = await insertProject(t, { slug: 'public-release' })
	const versionId = await insertRelease(t, publicId, '2.0.0', {
		reviewStatus: 'pending',
	})
	await t.mutation(
		internal.functions.moderation.work.backfillReleaseQueue,
		{},
	)
	await t.finishAllScheduledFunctions(vi.runAllTimers)
	const refreshed = await signIn(t, 'refreshed', 'admin')
	expect(
		(
			await refreshed.query(api.functions.moderation.work.queue, {})
		).rows.map((row) => row.id),
	).toEqual([versionId])
	await t.mutation(
		internal.functions.moderation.work.backfillReleaseQueue,
		{},
	)
	await t.finishAllScheduledFunctions(vi.runAllTimers)
	expect(
		(await t.run((ctx) => ctx.db.get(versionId)))?.standaloneReviewPending,
	).toBe(true)
})

it('refreshes standalone eligibility when listing visibility changes', async () => {
	const t = createTest()
	const projectId = await insertProject(t, {
		slug: 'hooked',
		status: 'draft',
	})
	const versionId = await insertRelease(t, projectId, '2.0.0', {
		reviewStatus: 'pending',
	})
	const change = async (
		status: 'draft' | 'published',
		moderationStatus: 'approved' | 'flagged',
	) => {
		await t.run(async (ctx) => {
			const before = await ctx.db.get(projectId)
			await ctx.db.patch(projectId, { status, moderationStatus })
			await afterProjectWrite(ctx, before, await ctx.db.get(projectId))
		})
		await t.finishAllScheduledFunctions(vi.runAllTimers)
	}
	await change('published', 'approved')
	expect(
		(await t.run((ctx) => ctx.db.get(versionId)))?.standaloneReviewPending,
	).toBe(true)
	await change('published', 'flagged')
	expect(
		(await t.run((ctx) => ctx.db.get(versionId)))?.standaloneReviewPending,
	).toBe(false)
	await change('published', 'approved')
	expect(
		(await t.run((ctx) => ctx.db.get(versionId)))?.standaloneReviewPending,
	).toBe(true)
	await change('draft', 'approved')
	expect(
		(await t.run((ctx) => ctx.db.get(versionId)))?.standaloneReviewPending,
	).toBe(false)
})

it('reads an assignment even when its submission is outside the bounded queue', async () => {
	const t = createTest()
	const admin = await signIn(t, 'backlog-reviewer', 'admin')
	const ids = await t.run(async (ctx) => {
		const ids = []
		for (let i = 0; i < 101; i++)
			ids.push(
				await ctx.db.insert('projects', {
					type: 'addon',
					name: `Backlog ${i}`,
					slug: `backlog-${i}`,
					summary: 'A pending listing',
					description: 'A pending listing',
					categoryIds: [],
					ownerType: 'user',
					ownerId: 'creator',
					createdBy: 'creator',
					status: 'under_review',
					moderationStatus: 'pending',
					submissionStatus: 'pending',
					submissionRevision: 1,
					submittedAt: i,
					updatedAt: Date.now(),
				}),
			)
		return ids
	})
	const last = ids[100]
	await admin.mutation(api.functions.moderation.work.claim, {
		contentId: last,
		revision: 1,
	})
	const queue = await admin.query(api.functions.moderation.work.queue, {})
	expect(queue.more).toBe(true)
	expect(queue.rows.some((row) => row.id === last)).toBe(false)
	expect(
		await admin.query(api.functions.moderation.work.assignment, {
			contentId: last,
			revision: 1,
		}),
	).toMatchObject({ assignee: 'backlog-reviewer', mine: true })
})
