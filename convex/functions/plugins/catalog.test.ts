import { describe, expect, it } from 'vitest'
import { getProjectDownloadCount, getOwnerDownloadCount } from '../../lib/plugins/downloadCounts'

import { createTest as createBackend, signIn } from '../../test.setup'
import { api } from '../../_generated/api'
import {
	insertProjectAggregates,
	replaceProjectAggregates,
} from '../../lib/plugins/aggregates'
import { writePluginDescription } from '../../lib/pluginDescriptions'

const redirectSecret = 'test-download-redirect-secret'

type TestClient = ReturnType<typeof createTest>

async function createPublishedFixture(t: TestClient) {
	return await t.run(async (ctx) => {
		const now = Date.now()
		await ctx.db.insert('siteSettings', { key: 'features', value: { pluginsEnabled: true }, updatedAt: now })
		const installationId = await ctx.db.insert('githubInstallations', {
			installationId: 7_001,
			accountId: 8_001,
			accountLogin: 'BedrockNexus',
			accountType: 'Organization',
			ownerType: 'user',
			ownerId: 'auth-catalog',
			connectedBy: 'auth-catalog',
			status: 'active',
			createdAt: now,
			updatedAt: now,
		})
		const repositoryId = await ctx.db.insert('githubRepositories', {
			installationId,
			githubRepositoryId: 9_001,
			ownerLogin: 'BedrockNexus',
			name: 'trusted-plugin',
			fullName: 'BedrockNexus/trusted-plugin',
			htmlUrl: 'https://github.com/BedrockNexus/trusted-plugin',
			defaultBranch: 'main',
			isPrivate: false,
			isArchived: false,
			accessStatus: 'granted',
			createdAt: now,
			updatedAt: now,
		})
		const softwareId = await ctx.db.insert('serverSoftware', {
			slug: 'powernukkitx',
			name: 'PowerNukkitX',
			description: 'PowerNukkitX plugins',
			websiteUrl: 'https://powernukkitx.org/',
			enabled: true,
			sortOrder: 10,
			createdAt: now,
			updatedAt: now,
		})
		const projectId = await ctx.db.insert('plugins', {
			ownerType: 'user',
			ownerId: 'auth-catalog',
			createdBy: 'auth-catalog',
			repositoryId,
			softwareId,
			slug: 'trusted-plugin',
			name: 'Trusted Plugin',
			summary: 'A trusted project fixture.',
			searchText: 'trusted plugin useful powernukkitx',
			visibility: 'public',
			status: 'published',
			downloadCount: 0,
			downloadCounterReadyAt: now,
			ratingAverage: 4.5,
			ratingCount: 2,
			publishedAt: now,
			createdAt: now,
			updatedAt: now,
		})
		await writePluginDescription(
			ctx,
			projectId,
			"<script>alert('no')</script>\n\nSafe documentation.",
		)
		const versionId = await ctx.db.insert('pluginVersions', {
			projectId,
			version: '1.0.0',
			normalizedVersion: '1.0.0',
			changelog: 'Fixed bugs. [Unsafe](javascript:alert(1))',
			minecraftVersion: '1.21',
			status: 'published',
			publishedAt: now,
			createdAt: now,
			updatedAt: now,
		})
		const buildId = await ctx.db.insert('pluginBuilds', {
			projectId,
			repositoryId,
			workflowRunId: 10_001,
			workflowName: 'BedrockNexus Publish',
			event: 'push',
			commitSha: 'abc123abc123abc123abc123abc123abc123abcd',
			branch: 'main',
			status: 'completed',
			conclusion: 'success',
			logsUrl:
				'https://github.com/BedrockNexus/trusted-plugin/actions/runs/10001',
			artifactId: 12_001,
			workflowBlobSha: 'workflow-blob',
			traceable: true,
			completedAt: now,
			createdAt: now,
			updatedAt: now,
		})
		const releaseId = await ctx.db.insert('pluginReleases', {
			projectId,
			repositoryId,
			buildId,
			versionId,
			version: '1.0.0',
			normalizedVersion: '1.0.0',
			changelog: 'Fixed bugs.',
			commitSha: 'abc123abc123abc123abc123abc123abc123abcd',
			branch: 'main',
			traceable: true,
			status: 'published',
			fileName: 'TrustedPlugin.jar',
			size: 1_024,
			sha256: 'f'.repeat(64),
			cdnKey: `plugins/${projectId}/versions/1.0.0/TrustedPlugin.jar`,
			submittedBy: 'auth-catalog',
			submittedAt: now,
			publishedAt: now,
			createdAt: now,
			updatedAt: now,
		})
		await ctx.db.patch(projectId, { latestVersionId: versionId })
		const project = await ctx.db.get('plugins', projectId)
		if (!project) throw new Error('Published project fixture is missing.')
		await insertProjectAggregates(ctx, project)
		return { releaseId, projectId }
	})
}

const cdnUrl = 'https://cdn.example.com'

function createTest() {
	process.env.DOWNLOAD_REDIRECT_SECRET = redirectSecret
	process.env.R2_CDN_PUBLIC_URL = cdnUrl
	return createBackend()
}

describe('public registry catalog', () => {
	it('lists mods, built for a mod loader, under mods and not plugins', async () => {
		const t = createTest()
		const { projectId } = await createPublishedFixture(t)
		await t.run(async (ctx) => {
			const now = Date.now()
			const loaderId = await ctx.db.insert('modLoaders', {
				slug: 'levilamina',
				name: 'LeviLamina',
				description: 'Mod loader for Minecraft Bedrock.',
				websiteUrl: 'https://levimc.org',
				targets: ['client', 'server'],
				enabled: true,
				sortOrder: 1,
				createdAt: now,
				updatedAt: now,
			})
			const before = await ctx.db.get('plugins', projectId)
			if (!before) throw new Error('Project fixture is missing.')
			await ctx.db.patch('plugins', projectId, {
				projectType: 'mod',
				softwareId: undefined,
				loaderId,
				modTargets: ['server'],
			})
			const after = await ctx.db.get('plugins', projectId)
			if (!after) throw new Error('Project fixture is missing.')
			await replaceProjectAggregates(ctx, before, after)
		})

		const explore = (
			kind: 'plugins' | 'mods',
			extra: {
				search?: string
				softwareSlugs?: string[]
				targets?: ('client' | 'server')[]
			} = {},
		) =>
			t.query(api.functions.plugins.catalog.explore, {
				paginationOpts: { cursor: null, numItems: 12 },
				sort: extra.search ? 'relevance' : 'latest',
				kind,
				...extra,
			})

		expect((await explore('plugins')).page).toHaveLength(0)
		expect((await explore('plugins', { search: 'trusted' })).page).toHaveLength(0)
		expect(
			(await explore('plugins', { softwareSlugs: ['powernukkitx'] })).page,
		).toHaveLength(0)
		const mods = await explore('mods')
		expect(mods.page).toHaveLength(1)
		expect(mods.page[0]).toMatchObject({
			kind: 'mods',
			platform: {
				type: 'loader',
				slug: 'levilamina',
				name: 'LeviLamina',
				websiteUrl: 'https://levimc.org',
			},
		})
		expect((await explore('mods', { search: 'trusted' })).page).toHaveLength(1)
		expect(mods.page[0]?.modTargets).toEqual(['server'])
		// Server owners can list only the mods that run on a server.
		expect((await explore('mods', { targets: ['server'] })).page).toHaveLength(1)
		expect((await explore('mods', { targets: ['client'] })).page).toHaveLength(0)
		expect(
			(await explore('mods', { targets: ['client', 'server'] })).page,
		).toHaveLength(1)

		// Mods never count towards a server software.
		const software = await t.query(
			api.functions.plugins.catalog.listSoftware,
			{},
		)
		expect(software.find((item) => item.slug === 'powernukkitx')).toMatchObject(
			{ projectCount: 0 },
		)
		expect(
			await t.query(api.functions.plugins.loaders.list, {}),
		).toMatchObject([{ slug: 'levilamina', modCount: 1 }])

		const sitemap = await t.query(
			api.functions.plugins.catalog.sitemapEntries,
			{},
		)
		expect(sitemap[0]).toMatchObject({ kind: 'mods' })
	})

	it('returns live public records and sanitized project content', async () => {
		const t = createTest()
		await createPublishedFixture(t)

		const explored = await t.query(api.functions.plugins.catalog.explore, {
			paginationOpts: { cursor: null, numItems: 12 },
			search: 'trusted',
			softwareSlugs: ['powernukkitx'],
			sort: 'relevance',
		})
		const project = await t.query(
			api.functions.plugins.catalog.getProject,
			{
				slug: 'trusted-plugin',
			},
		)
		const software = await t.query(
			api.functions.plugins.catalog.listSoftware,
			{},
		)

		expect(explored.page).toHaveLength(1)
		expect(explored.page[0]).toMatchObject({
			slug: 'trusted-plugin',
			kind: 'plugins',
			platform: { type: 'software', slug: 'powernukkitx' },
			latestVersion: { verifiedBuild: true },
		})
		// Markdown is returned as written; the page renders it without raw
		// HTML or unsafe links (components/editor/rich-text-viewer.test.tsx).
		expect(project?.description).toBe(
			"<script>alert('no')</script>\n\nSafe documentation.",
		)
		expect(project?.versions[0]?.release).toMatchObject({
			verifiedBuild: true,
			asset: { name: 'TrustedPlugin.jar', sha256: 'f'.repeat(64) },
			build: { workflowRunId: 10_001, branch: 'main' },
		})
		expect(software).toEqual([
			expect.objectContaining({
				slug: 'powernukkitx',
				projectCount: 1,
			}),
		])
	})
})

describe('download redirects', () => {
	it('rejects direct mutation calls without the server-only redirect secret', async () => {
		const t = createTest()
		await createPublishedFixture(t)

		await expect(
			t.mutation(api.functions.plugins.downloads.resolveAndRecord, {
				projectSlug: 'trusted-plugin',
				version: '1.0.0',
				anonymousIdHash: 'a'.repeat(64),
				redirectSecret: 'not-the-server-secret',
			}),
		).rejects.toThrow('Download not found')
	})

	it('counts a published release once per requester and preserves fresh redirects', async () => {
		const t = createTest()
		const fixture = await createPublishedFixture(t)
		const args = {
			projectSlug: 'trusted-plugin',
			version: '1.0.0',
			anonymousIdHash: 'a'.repeat(64),
			userAgentHash: 'c'.repeat(64),
			redirectSecret,
		}

		await expect(
			t.mutation(api.functions.plugins.downloads.resolveAndRecord, args),
		).resolves.toEqual({
			url: `${cdnUrl}/plugins/${fixture.projectId}/versions/1.0.0/TrustedPlugin.jar`,
			counted: true,
		})
		const repeated = await t.mutation(api.functions.plugins.downloads.resolveAndRecord, args)
		expect(repeated.counted).toBe(false)
		const counts = await t.run(async (ctx) => {
			const project = await ctx.db.get(fixture.projectId)
			if (!project) throw new Error('Missing fixture')
			return [await getProjectDownloadCount(ctx, project), await getOwnerDownloadCount(ctx, project.ownerType, project.ownerId)]
		})
		expect(counts).toEqual([1, 1])

		const downloads = await t.run(
			async (ctx) => await ctx.db.query('pluginDownloads').take(10),
		)
		expect(downloads).toHaveLength(0)
	})

	it('serves but does not count crawlers or the plugin team', async () => {
		const t = createTest()
		const fixture = await createPublishedFixture(t)
		const owner = await signIn(t, 'plugin-download-owner')
		await t.run(async (ctx) => {
			await ctx.db.patch(fixture.projectId, { ownerId: owner.userId })
		})
		const args = {
			projectSlug: 'trusted-plugin',
			version: '1.0.0',
			anonymousIdHash: 'a'.repeat(64),
			redirectSecret,
		}
		const crawler = await t.mutation(api.functions.plugins.downloads.resolveAndRecord, { ...args, automated: true })
		expect(crawler.counted).toBe(false)
		const own = await owner.mutation(api.functions.plugins.downloads.resolveAndRecord, { ...args, anonymousIdHash: 'b'.repeat(64) })
		expect(own.counted).toBe(false)
		// The crawler's request did not use up the visitor's daily count.
		const visitor = await t.mutation(api.functions.plugins.downloads.resolveAndRecord, args)
		expect(visitor.counted).toBe(true)
	})

	it('does not serve a version whose release is not published', async () => {
		const t = createTest()
		const fixture = await createPublishedFixture(t)
		await t.run(async (ctx) => {
			await ctx.db.patch(fixture.releaseId, { status: 'publishing' })
		})

		await expect(
			t.mutation(api.functions.plugins.downloads.resolveAndRecord, {
				projectSlug: 'trusted-plugin',
				version: '1.0.0',
				anonymousIdHash: 'b'.repeat(64),
				redirectSecret,
			}),
		).rejects.toThrow('Download not found')
	})
})


describe('plugin public identity',()=>{
 it('resolves the existing dashboard ID publicly and rejects private plugins',async()=>{
  const t=createTest()
  const fixture=await createPublishedFixture(t)
  const ref='p_'+(9001).toString(36)
  const result=await t.query(api.functions.plugins.catalog.getProject,{slug:ref})
  expect(result?.project).toMatchObject({projectId:fixture.projectId,publicId:ref})
  await expect(t.mutation(api.functions.plugins.downloads.resolveAndRecord, {
   projectSlug:ref, version:'1.0.0', anonymousIdHash:'d'.repeat(64), redirectSecret,
  })).resolves.toMatchObject({url:`${cdnUrl}/plugins/${fixture.projectId}/versions/1.0.0/TrustedPlugin.jar`})
  expect(await t.query(api.functions.plugins.projects.getBySlug,{slug:ref})).toMatchObject({_id:fixture.projectId})
  await t.run(ctx=>ctx.db.patch('plugins',fixture.projectId,{visibility:'hidden'}))
  expect(await t.query(api.functions.plugins.catalog.getProject,{slug:ref})).toBeNull()
 })
})
