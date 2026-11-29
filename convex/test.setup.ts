import type { FunctionReference } from 'convex/server'
/// <reference types="vite/client" />

import aggregate from '@convex-dev/aggregate/test'
import presence from '@convex-dev/presence/test'
import rateLimiter from '@convex-dev/rate-limiter/test'
import shardedCounter from '@convex-dev/sharded-counter/test'
import { convexTest } from 'convex-test'
import { components } from './_generated/api'
import type { Doc, Id } from './_generated/dataModel'
import betterAuthSchema from './betterAuth/schema'
import schema from './schema'
import { syncServer } from './lib/discovery'

const modules = import.meta.glob('./**/*.ts')
const betterAuthModules = import.meta.glob('./betterAuth/**/*.ts')

export type TestClient = ReturnType<typeof createTest>

/** A Convex test backend with the components the app's functions call. */
export function createTest() {
	const t = convexTest(schema, modules)
	rateLimiter.register(t)
	t.registerComponent('betterAuth', betterAuthSchema, betterAuthModules)
	presence.register(t)
	// Plugin registry counters (convex/lib/plugins).
	aggregate.register(t, 'pluginsBySoftware')
	aggregate.register(t, 'pluginsByOwner')
	shardedCounter.register(t, 'pluginDownloadCounts')
	shardedCounter.register(t, 'pluginOwnerDownloadCounts')
	return t
}

/** Creates a Better Auth user and session; pass the result to `t.withIdentity`. */
export async function insertUser(
	t: TestClient,
	label: string,
	role: 'user' | 'moderator' | 'admin' = 'user',
) {
	const now = Date.now()
	const user = await t.mutation(components.betterAuth.adapter.create, {
		input: {
			model: 'user',
			data: {
				emailVerified: true,
				name: label,
				email: `${label}@example.com`,
				username: label,
				role,
				createdAt: now,
				updatedAt: now,
			},
		},
	})
	const subject = user._id as string
	const session = await t.mutation(components.betterAuth.adapter.create, {
		input: {
			model: 'session',
			data: {
				token: `session-${label}`,
				userId: subject,
				expiresAt: now + 60_000,
				createdAt: now,
				updatedAt: now,
			},
		},
	})
	return { subject, sessionId: session._id as string }
}

/** Creates a user and returns a client that calls functions as them. */
export async function signIn(
	t: TestClient,
	label: string,
	role: 'user' | 'moderator' | 'admin' = 'user',
) {
	const identity = await insertUser(t, label, role)
	const client = t.withIdentity({
		...identity,
		tokenIdentifier: `test|${identity.subject}`,
	})
	return Object.assign(client, { userId: identity.subject })
}

export async function insertProject(
	t: TestClient,
	overrides: Partial<Doc<'projects'>> & { slug: string },
) {
	return await t.run(async (ctx) =>
		ctx.db.insert('projects', {
			type: 'addon',
			name: overrides.slug,
			summary: 'A test project',
			description: 'A test project',
			categoryIds: [],
			ownerType: 'user',
			ownerId: 'owner',
			createdBy: 'owner',
			status: 'published',
			moderationStatus: 'approved',
			updatedAt: Date.now(),
			...overrides,
		}),
	)
}

export async function insertRelease(
	t: TestClient,
	projectId: Id<'projects'>,
	version: string,
	overrides: Partial<Doc<'projectVersions'>> = {},
) {
	return await t.run(async (ctx) =>
		ctx.db.insert('projectVersions', {
			projectId,
			version,
			r2Key: `uploads/${version}.mcaddon`,
			uploadR2Key: `uploads/${version}.mcaddon`,
			cdnR2Key: `downloads/${version}.mcaddon`,
			fileName: `pack-${version}.mcaddon`,
			fileSize: 1024,
			validationStatus: 'valid',
			reviewStatus: 'approved',
			downloads: 0,
			createdAt: Date.now(),
			...overrides,
		}),
	)
}

export async function insertServer(
	t: TestClient,
	overrides: {
		slug: string
		status?: 'draft' | 'published' | 'under_review'
		categoryIds?: Id<'serverCategories'>[]
		ownerId?: string
		region?: string
	},
) {
	return await t.run(async (ctx) => {
		const id = await ctx.db.insert('servers', {
			name: overrides.slug,
			slug: overrides.slug,
			smallDescription: 'A test server',
			ipAddress: `${overrides.slug}.example.com`,
			port: 19_132,
			categoryIds: overrides.categoryIds ?? [],
			ownerType: 'user',
			ownerId: overrides.ownerId ?? 'owner',
			registeredBy: overrides.ownerId ?? 'owner',
			status: overrides.status ?? 'published',
			region: overrides.region,
		})
		// Real server writes keep the listing row in step (lib/discovery.ts).
		const server = await ctx.db.get(id)
		if (server) await syncServer(ctx, server)
		return id
	})
}

/** Simulate a moderator deciding on the revision they just loaded. */
export async function reviewMutation(
	t: TestClient,
	client: Pick<TestClient, 'mutation'>,
	fn: FunctionReference<'mutation', 'public'>,
	args: Record<string, unknown>,
) {
	const input = args as {
		id?: string
		releaseId?: Id<'pluginReleases'>
		expectedRevision?: number
	}
	const revision = await t.run(async (ctx) => {
		if (input.releaseId) {
			const release = await ctx.db.get('pluginReleases', input.releaseId)
			return release
				? (await ctx.db.get('plugins', release.projectId))
						?.submissionRevision
				: undefined
		}
		for (const table of ['projects', 'servers', 'plugins'] as const) {
			const id = ctx.db.normalizeId(table, input.id ?? '')
			if (id) return (await ctx.db.get(id))?.submissionRevision
		}
		return undefined
	})
	return client.mutation(fn, { expectedRevision: revision ?? 0, ...args })
}
