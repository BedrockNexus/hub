import { describe, expect, it } from 'vitest'
import { TEST_WORKFLOW_TEMPLATE } from '../../../lib/plugins/workflow-templates.fixtures'
import { api, internal } from '../../_generated/api'
import { createTest, signIn } from '../../test.setup'

type TestClient = ReturnType<typeof createTest>

const SUMMARY = 'Lets older clients join newer servers.'

async function addWorkflow(t: TestClient) {
	await t.run(async (ctx) => {
		const now = Date.now()
		const softwareId = await ctx.db.insert('serverSoftware', {
			slug: 'pocketmine',
			name: 'PocketMine-MP',
			description: 'Software',
			enabled: true,
			sortOrder: 1,
			createdAt: now,
			updatedAt: now,
		})
		await ctx.db.insert('pluginWorkflowTemplates', {
			key: 'pocketmine:default',
			softwareId,
			label: 'Build',
			content: TEST_WORKFLOW_TEMPLATE,
			version: 1,
			updatedBy: 'admin',
			createdAt: now,
			updatedAt: now,
		})
	})
}

/** A plugin someone started from their own repository, named after it. */
async function startPlugin(
	t: TestClient,
	username: string,
	githubRepositoryId: number,
	listing = { name: 'LittleBrother', slug: 'littlebrother' },
) {
	const owner = await signIn(t, username)
	const repositoryId = await t.run(async (ctx) => {
		const now = Date.now()
		const installationId = await ctx.db.insert('githubInstallations', {
			installationId: githubRepositoryId,
			accountId: githubRepositoryId,
			accountLogin: username,
			accountType: 'User',
			ownerType: 'user',
			ownerId: owner.userId,
			connectedBy: owner.userId,
			status: 'active',
			createdAt: now,
			updatedAt: now,
		})
		return await ctx.db.insert('githubRepositories', {
			installationId,
			githubRepositoryId,
			ownerLogin: username,
			name: listing.name,
			fullName: `${username}/${listing.name}`,
			htmlUrl: `https://github.com/${username}/${listing.name}`,
			defaultBranch: 'main',
			isPrivate: false,
			isArchived: false,
			accessStatus: 'granted',
			createdAt: now,
			updatedAt: now,
		})
	})
	const draftId = await t.mutation(
		internal.functions.plugins.publishing.model.createDraft,
		{
			tokenIdentifier: `https://convex.test|${owner.userId}`,
			repositoryId,
			...listing,
			summary: SUMMARY,
		},
	)
	const projectId = await owner.mutation(
		api.functions.plugins.publishing.model.selectWorkflow,
		{ draftId, key: 'pocketmine:default' },
	)
	return { owner, draftId, projectId }
}

async function publish(
	t: TestClient,
	projectId: Awaited<ReturnType<typeof startPlugin>>['projectId'],
) {
	await t.run((ctx) =>
		ctx.db.patch('plugins', projectId, {
			status: 'published',
			visibility: 'public',
			moderationStatus: 'approved',
		}),
	)
}

describe('plugins that share a name', () => {
	it('lets a fork install its workflow, each at its own address', async () => {
		const t = createTest()
		await addWorkflow(t)
		const original = await startPlugin(t, 'nicholas', 1001)
		const fork = await startPlugin(t, 'nhan', 1002)
		await publish(t, original.projectId)
		await publish(t, fork.projectId)

		const find = async (slug: string) =>
			(await t.query(api.functions.plugins.catalog.getProject, { slug }))
				?.project.publicId
		expect(await find('p_rt')).toBe('p_rt')
		expect(await find('p_ru')).toBe('p_ru')
		// The old link stays with whoever had it first.
		expect(await find('littlebrother')).toBe('p_rt')
	})

	it('starts a plugin whose name makes no usable slug', async () => {
		const t = createTest()
		await addWorkflow(t)
		const plugin = await startPlugin(t, 'someone', 1001, {
			name: '__',
			slug: '',
		})
		expect(plugin.projectId).toBeTruthy()
	})

	it('renames to a taken name without moving either old link', async () => {
		const t = createTest()
		await addWorkflow(t)
		const original = await startPlugin(t, 'nicholas', 1001)
		const other = await startPlugin(t, 'nhan', 1002, {
			name: 'Other',
			slug: 'other',
		})
		await other.owner.mutation(
			api.functions.plugins.publishing.model.saveMetadata,
			// An open dashboard from before still sends a slug.
			{
				draftId: other.draftId,
				name: 'LittleBrother',
				slug: 'littlebrother',
				summary: SUMMARY,
			},
		)
		const saved = await t.run(async (ctx) => [
			await ctx.db.get('plugins', original.projectId),
			await ctx.db.get('plugins', other.projectId),
		])
		expect(saved).toMatchObject([
			{ name: 'LittleBrother', slug: 'littlebrother' },
			{ name: 'LittleBrother', slug: 'other' },
		])
	})

	it('confirms a deletion by name', async () => {
		const t = createTest()
		await addWorkflow(t)
		const { owner, draftId, projectId } = await startPlugin(t, 'nhan', 1001)
		const remove = (confirmName: string) =>
			owner.mutation(api.functions.plugins.deletion.deleteProject, {
				draftId,
				confirmName,
			})
		await expect(remove('littlebrother')).rejects.toThrow(
			'Type LittleBrother to confirm deletion',
		)
		await expect(
			owner.mutation(api.functions.plugins.deletion.deleteProject, {
				draftId,
			}),
		).rejects.toThrow('to confirm deletion')
		await remove(' LittleBrother ')
		expect(await t.run((ctx) => ctx.db.get('plugins', projectId))).toBeNull()
	})
})
