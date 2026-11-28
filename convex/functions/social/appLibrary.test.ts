import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { api } from '../../_generated/api'
import {
	createTest,
	insertProject,
	insertServer,
	signIn,
} from '../../test.setup'

beforeEach(() => {
	vi.useFakeTimers()
})
afterEach(() => {
	vi.useRealTimers()
})

const page = { paginationOpts: { numItems: 50, cursor: null } }
const library = api.functions.social.appLibrary

describe('app library', () => {
	it('needs a signed-in user', async () => {
		const t = createTest()
		await expect(t.query(library.viewer, {})).rejects.toThrow()
		await expect(t.query(library.list, page)).rejects.toThrow()
	})

	it('describes the signed-in user', async () => {
		const t = createTest()
		const me = await signIn(t, 'me')
		const viewer = await me.query(library.viewer, {})
		expect(viewer.id).toBe(me.userId)
		expect(viewer.name).toBeTruthy()
	})

	it('saves by catalog section and ID, and repeats are harmless', async () => {
		const t = createTest()
		const me = await signIn(t, 'me')
		const addon = await insertProject(t, { slug: 'addon' })
		const pack = await insertProject(t, {
			slug: 'pack',
			type: 'resource_pack',
		})
		const server = await insertServer(t, { slug: 'server' })

		const save = { section: 'addons' as const, id: addon, saved: true }
		expect(await me.mutation(library.setSaved, save)).toEqual({ saved: true })
		expect(await me.mutation(library.setSaved, save)).toEqual({ saved: true })
		await me.mutation(library.setSaved, {
			section: 'resource-packs',
			id: pack,
			saved: true,
		})
		vi.advanceTimersByTime(1000)
		await me.mutation(library.setSaved, {
			section: 'servers',
			id: server,
			saved: true,
		})

		const { page: items, isDone } = await me.query(library.list, page)
		expect(isDone).toBe(true)
		expect(items.map((item) => [item.section, item.id])).toEqual([
			['servers', server],
			['resource-packs', pack],
			['addons', addon],
		])
		expect(items[0]).toMatchObject({
			name: 'server',
			summary: 'A test server',
		})

		expect(
			await me.query(library.getSaved, { section: 'addons', id: addon }),
		).toEqual({ saved: true })
		await me.mutation(library.setSaved, { ...save, saved: false })
		await me.mutation(library.setSaved, { ...save, saved: false })
		expect(
			await me.query(library.getSaved, { section: 'addons', id: addon }),
		).toEqual({ saved: false })
	})

	it('refuses the wrong section and private listings', async () => {
		const t = createTest()
		const me = await signIn(t, 'me')
		const addon = await insertProject(t, { slug: 'addon' })
		const draft = await insertProject(t, { slug: 'draft', status: 'draft' })

		expect(
			await me.query(library.getSaved, { section: 'resource-packs', id: addon }),
		).toBeNull()
		expect(
			await me.query(library.getSaved, { section: 'addons', id: 'nonsense' }),
		).toBeNull()
		await expect(
			me.mutation(library.setSaved, {
				section: 'addons',
				id: draft,
				saved: true,
			}),
		).rejects.toThrow()
	})

	it('leaves out items that stopped being public', async () => {
		const t = createTest()
		const me = await signIn(t, 'me')
		const addon = await insertProject(t, { slug: 'addon' })
		await me.mutation(library.setSaved, {
			section: 'addons',
			id: addon,
			saved: true,
		})
		await t.run((ctx) => ctx.db.patch(addon, { status: 'draft' }))
		expect((await me.query(library.list, page)).page).toEqual([])
	})

	it('keeps each library to its owner', async () => {
		const t = createTest()
		const me = await signIn(t, 'me')
		const other = await signIn(t, 'other')
		const addon = await insertProject(t, { slug: 'addon' })
		await me.mutation(library.setSaved, {
			section: 'addons',
			id: addon,
			saved: true,
		})
		expect((await other.query(library.list, page)).page).toEqual([])
		expect(
			await other.query(library.getSaved, { section: 'addons', id: addon }),
		).toEqual({ saved: false })
	})
})
