import { afterEach, describe, expect, it, vi } from 'vitest'
import { api } from '../../_generated/api'
import { createTest, insertProject, insertRelease, signIn } from '../../test.setup'
import { allocateProjectPublicId } from '../../lib/projectPublicIds'

afterEach(() => { vi.restoreAllMocks(); vi.useRealTimers() })

describe('short public project IDs', () => {
	it.each(['addon', 'resource_pack'] as const)('finds a %s by its short ID and every older reference', async (type) => {
		const t = createTest()
		const prefix = type === 'addon' ? 'a_' : 'rp_'
		const publicId = `${prefix}k3v9m2p8`
		const id = await insertProject(t, { slug: `legacy-${type}`, type, publicId })
		await insertRelease(t, id, '1.0.0')
		for (const slug of [id, `${prefix}${id}`, `legacy-${type}`, publicId]) {
			expect(await t.query(api.functions.projects.projects.getPublishedBySlug, { slug })).toMatchObject({ _id: id, publicId })
			expect(await t.query(api.functions.projects.versions.getPublicByVersion, { slug, version: '1.0.0' })).toMatchObject({ project: { reference: publicId } })
		}
		await t.run(ctx => ctx.db.patch('projects', id, { name: 'Renamed', slug: 'renamed' }))
		expect(await t.query(api.functions.projects.projects.getPublishedBySlug, { slug: publicId })).toMatchObject({ _id: id, publicId, name: 'Renamed' })
		const wrongType = (type === 'addon' ? 'rp_' : 'a_') + publicId.slice(prefix.length)
		expect(await t.query(api.functions.projects.projects.getPublishedBySlug, { slug: wrongType })).toBeNull()
	})
	it.each(['addon', 'resource_pack'] as const)('assigns %s a short ID during authenticated creation', async (type) => {
		const t = createTest()
		const owner = await signIn(t, `creator_${type}`)
		const categoryId = await t.run(ctx => ctx.db.insert('projectCategories', {
			projectType: type, name: 'Gameplay', slug: 'gameplay', sortOrder: 0, isActive: true, createdAt: Date.now(), updatedAt: Date.now(),
		}))
		const result = await owner.mutation(api.functions.projects.projects.create, {
			type, name: `New ${type}`, summary: 'A newly created project',
			description: 'This project has a complete description explaining its content, installation and features.',
			categoryIds: [categoryId], ownerType: 'user', ownerId: owner.userId,
		})
		expect(result.publicId).toMatch(type === 'addon' ? /^a_[a-z0-9]{8}$/ : /^rp_[a-z0-9]{8}$/)
		expect(await owner.query(api.functions.projects.projects.getForEdit, { id: result.publicId })).toMatchObject({ _id: result.id, publicId: result.publicId })
		expect(await t.query(api.functions.projects.projects.getPublishedBySlug, { slug: result.publicId })).toBeNull()
	})
	it('lets listings share a name, and leaves old links with the first', async () => {
		const t = createTest()
		const owner = await signIn(t, 'creator')
		const firstId = await insertProject(t, { slug: 'cozy-pack', name: 'Cozy Pack', publicId: 'a_aaaaaaaa' })
		const categoryId = await t.run(ctx => ctx.db.insert('projectCategories', {
			projectType: 'addon', name: 'Gameplay', slug: 'gameplay', sortOrder: 0, isActive: true, createdAt: Date.now(), updatedAt: Date.now(),
		}))
		const create = (name: string) => owner.mutation(api.functions.projects.projects.create, {
			type: 'addon', name, summary: 'A newly created project',
			description: 'This project has a complete description explaining its content, installation and features.',
			categoryIds: [categoryId], ownerType: 'user', ownerId: owner.userId,
		})
		const same = await create('Cozy Pack')
		const renamed = await create('Something Else')
		await owner.mutation(api.functions.projects.projects.update, { id: renamed.id, name: 'Cozy Pack' })
		// Neither name leaves a Latin letter or digit for a slug.
		await create('家具包')
		await create('龙之怒')
		await t.run(async (ctx) => {
			for (const id of [same.id, renamed.id]) await ctx.db.patch('projects', id, { status: 'published', moderationStatus: 'approved' })
		})
		const find = async (slug: string) => await t.query(api.functions.projects.projects.getPublishedBySlug, { slug })
		expect(await find('cozy-pack')).toMatchObject({ _id: firstId })
		expect(await find(same.publicId)).toMatchObject({ _id: same.id, name: 'Cozy Pack' })
		expect(await find('something-else')).toMatchObject({ _id: renamed.id, name: 'Cozy Pack' })
	})
	it('keeps unpublished and unapproved short IDs private', async () => {
		const t = createTest()
		await insertProject(t, { slug: 'draft', status: 'draft', publicId: 'a_12345678' })
		await insertProject(t, { slug: 'pending', moderationStatus: 'pending', publicId: 'a_abcdefgh' })
		for (const slug of ['a_12345678', 'a_abcdefgh']) expect(await t.query(api.functions.projects.projects.getPublishedBySlug, { slug })).toBeNull()
	})
	it('retries a candidate already reserved in the unique lookup index', async () => {
		const t = createTest()
		await insertProject(t, { slug: 'reserved', publicId: 'a_00000000' })
		const random = vi.spyOn(Math, 'random').mockReturnValue(0.5)
		for (let i = 0; i < 8; i++) random.mockReturnValueOnce(0)
		expect(await t.run(ctx => allocateProjectPublicId(ctx, 'addon'))).toBe('a_iiiiiiii')
	})
})
