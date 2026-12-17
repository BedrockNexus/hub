import { describe, expect, it } from 'vitest'
import { api, internal } from '../../_generated/api'
import type { Id } from '../../_generated/dataModel'
import {
	createTest,
	insertProject,
	insertRelease,
	signIn,
	type TestClient,
} from '../../test.setup'

/** A public add-on by a signed-in creator, with a release waiting for review. */
async function pendingRelease(t: TestClient) {
	const owner = await signIn(t, 'creator')
	const moderator = await signIn(t, 'moderator', 'moderator')
	const projectId = await insertProject(t, {
		slug: 'lost',
		ownerId: owner.userId,
		createdBy: owner.userId,
	})
	const versionId = await insertRelease(t, projectId, '1.1.0', {
		cdnR2Key: undefined,
		reviewStatus: 'pending',
		standaloneReviewPending: true,
	})
	return { owner, moderator, projectId, versionId }
}

async function release(t: TestClient, id: Id<'projectVersions'>) {
	const row = await t.run((ctx) => ctx.db.get(id))
	if (!row) throw new Error('missing release')
	return row
}

function missing(t: TestClient, versionId: Id<'projectVersions'>, key: string) {
	return t.mutation(
		internal.functions.projects.artifactValidation.recordFileCheck,
		{ versionId, key, present: false },
	)
}

describe('a release whose file is missing from storage', () => {
	it('is marked, tells its creator once, and cannot be approved', async () => {
		const t = createTest()
		const { owner, moderator, projectId, versionId } = await pendingRelease(t)
		const key = (await release(t, versionId)).uploadR2Key ?? ''

		await missing(t, versionId, key)
		await missing(t, versionId, key)
		expect((await release(t, versionId)).fileMissingAt).toBeTypeOf('number')
		const notices = await t.run((ctx) =>
			ctx.db
				.query('notifications')
				.withIndex('by_userId_and_createdAt', (q) =>
					q.eq('userId', owner.userId),
				)
				.collect(),
		)
		expect(notices).toMatchObject([
			{
				kind: 'review',
				subjectId: projectId,
				version: '1.1.0',
				detail: 'File missing from storage. Upload this version again',
			},
		])

		await expect(
			moderator.mutation(api.functions.projects.versions.reviewRelease, {
				versionId,
				decision: 'approved',
			}),
		).rejects.toThrow('missing from storage')
		// It can still be rejected.
		await moderator.mutation(api.functions.projects.versions.reviewRelease, {
			versionId,
			decision: 'rejected',
			reason: 'The file was lost, please upload it again.',
		})

		const [mine] = await owner.query(api.functions.projects.versions.list, {
			projectId,
		})
		expect(mine?.fileMissing).toBe(true)
		expect(mine?.downloadUrl).toBeUndefined()
	})

	it('ignores a check of a file the release no longer uses, and clears a file found again', async () => {
		const t = createTest()
		const { versionId } = await pendingRelease(t)
		const key = (await release(t, versionId)).uploadR2Key ?? ''

		await missing(t, versionId, 'uploads/some-other-file.mcaddon')
		expect((await release(t, versionId)).fileMissingAt).toBeUndefined()

		await missing(t, versionId, key)
		await t.mutation(
			internal.functions.projects.artifactValidation.recordFileCheck,
			{ versionId, key, present: true },
		)
		expect((await release(t, versionId)).fileMissingAt).toBeUndefined()
	})

	it('is not promoted to the CDN', async () => {
		const t = createTest()
		const { versionId } = await pendingRelease(t)
		await t.run((ctx) =>
			ctx.db.patch(versionId, {
				reviewStatus: 'approved',
				fileMissingAt: Date.now(),
			}),
		)
		expect(
			await t.query(
				internal.functions.projects.artifactValidation
					.getVersionForPromotion,
				{ versionId },
			),
		).toBeNull()
	})
})

describe('where a release file is looked for', () => {
	it('uses the CDN copy once promoted, since the private copy is deleted then', async () => {
		const t = createTest()
		const { moderator, projectId } = await pendingRelease(t)
		const promoted = await insertRelease(t, projectId, '1.0.0')
		expect(
			await moderator.query(
				api.functions.projects.releaseReview.getReleaseFile,
				{ versionId: promoted },
			),
		).toEqual({ bucket: 'cdn', key: 'downloads/1.0.0.mcaddon' })
	})
})

describe('the missing files list', () => {
	it('lists lost files for moderators until the release is deleted', async () => {
		const t = createTest()
		const { owner, moderator, projectId, versionId } = await pendingRelease(t)
		await missing(t, versionId, (await release(t, versionId)).uploadR2Key ?? '')

		const list = await moderator.query(
			api.functions.moderation.work.missingFiles,
			{},
		)
		expect(list).toMatchObject({
			more: false,
			rows: [
				{ versionId, version: '1.1.0', projectId, name: 'lost', live: true },
			],
		})
		await expect(
			owner.query(api.functions.moderation.work.missingFiles, {}),
		).rejects.toThrow('Moderator role required')

		await t.run((ctx) =>
			ctx.db.patch(versionId, { deletionRequestedAt: Date.now() }),
		)
		expect(
			(await moderator.query(api.functions.moderation.work.missingFiles, {}))
				.rows,
		).toEqual([])
	})
})
