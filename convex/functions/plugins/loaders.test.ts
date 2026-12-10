import { describe, expect, it } from 'vitest'

import { api } from '../../_generated/api'
import { createTest, signIn } from '../../test.setup'

const LEVILAMINA = {
	name: 'LeviLamina',
	slug: 'levilamina',
	description: 'Mod loader for Minecraft Bedrock.',
	websiteUrl: 'https://levimc.org',
	targets: ['server', 'client'] as Array<'client' | 'server'>,
	enabled: true,
	sortOrder: 0,
}

describe('mod loaders', () => {
	it('lets admins add loaders, separate from server software', async () => {
		const t = createTest()
		const admin = await signIn(t, 'loader-admin', 'admin')
		const user = await signIn(t, 'loader-user', 'user')

		await expect(
			user.mutation(api.functions.plugins.loaders.create, LEVILAMINA),
		).rejects.toThrow()

		await admin.mutation(api.functions.plugins.loaders.create, LEVILAMINA)
		expect(await t.query(api.functions.plugins.loaders.list, {})).toEqual([
			expect.objectContaining({
				slug: 'levilamina',
				// Stored in a fixed order: game first.
				targets: ['client', 'server'],
				modCount: 0,
			}),
		])
		// Not offered to server owners.
		expect(
			await t.query(api.functions.servers.software.listEnabled, {}),
		).toEqual([])

		await expect(
			admin.mutation(api.functions.plugins.loaders.create, LEVILAMINA),
		).rejects.toThrow('already exists')
	})

	it('requires a website and at least one target', async () => {
		const t = createTest()
		const admin = await signIn(t, 'loader-admin', 'admin')
		await expect(
			admin.mutation(api.functions.plugins.loaders.create, {
				...LEVILAMINA,
				websiteUrl: ' ',
			}),
		).rejects.toThrow('website')
		await expect(
			admin.mutation(api.functions.plugins.loaders.create, {
				...LEVILAMINA,
				targets: [],
			}),
		).rejects.toThrow('where its mods run')
	})
})
