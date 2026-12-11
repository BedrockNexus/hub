import { describe, expect, it } from 'vitest'
import { internal } from '../../_generated/api'
import { createTest } from '../../test.setup'
import { featureReleases } from './gameVersions'

describe('site.gameVersions sync', () => {
	it('folds hotfix builds into their feature release', () => {
		expect(
			featureReleases([
				'1.26.60.5',
				'1.26.62.1',
				'1.26.65.1',
				'1.26.70.3',
				'1.21.131.1',
				'1.26.0.2',
				'not-a-version',
			]),
		).toEqual(['1.21.130', '1.26.0', '1.26.60', '1.26.70'])
	})

	it('adds only releases newer than the newest one listed', async () => {
		const t = createTest()
		await t.run(async (ctx) => {
			await ctx.db.insert('gameVersions', {
				version: '26.60',
				isActive: true,
				createdAt: 1,
			})
		})

		const added = await t.mutation(
			internal.functions.site.gameVersions.addNewReleases,
			{ versions: ['1.26.50', '1.26.60', '1.26.70'] },
		)

		expect(added).toEqual(['1.26.70'])
		const versions = await t.run((ctx) =>
			ctx.db.query('gameVersions').collect(),
		)
		expect(versions.map((item) => item.version).sort()).toEqual([
			'1.26.70',
			'26.60',
		])
	})
})
