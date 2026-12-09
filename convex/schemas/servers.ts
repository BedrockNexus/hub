import { submissionFields } from './submissions'
import { defineTable } from 'convex/server'
import { v } from 'convex/values'

export const pluginContentKind = v.union(v.literal('plugins'), v.literal('mods'))

// Lifecycle (parity with projects)
export const serverLifecycleStatus = v.union(
	v.literal('draft'),
	v.literal('published'),
	v.literal('under_review'),
)

export const serverModerationStatus = v.union(
	v.literal('approved'),
	v.literal('pending'),
	v.literal('flagged'),
	v.literal('rejected'),
)

export const serverVerificationMethod = v.union(
	v.literal('motd_token'),
	v.literal('dns_txt'),
	v.literal('manual'),
)

// =============================================================================
// SERVER TABLES
// =============================================================================

export const tables = {
	// ===========================================================================
	// SERVER CATEGORIES
	// ===========================================================================
	serverCategories: defineTable({
		name: v.string(),
		slug: v.string(),
		description: v.optional(v.string()),
		icon: v.optional(v.string()),
		color: v.optional(v.string()),
		sortOrder: v.number(),
		isActive: v.boolean(),
		// Usage counters maintained by lib/categoryCounts.ts.
		serverCount: v.optional(v.number()),
		publishedServerCount: v.optional(v.number()),
	})
		.index('by_slug', ['slug'])
		.index('by_active', ['isActive'])
		.index('by_sort_order', ['sortOrder']),

	// ===========================================================================
	// SERVER SOFTWARE (PocketMine-MP, PowerNukkitX, ...)
	// Declared by the server owner: the Bedrock ping does not reveal it.
	// ===========================================================================
	serverSoftware: defineTable({
		slug: v.string(),
		name: v.string(),
		description: v.string(),
		websiteUrl: v.optional(v.string()),
		repositoryUrl: v.optional(v.string()),
		// CDN URL of the logo (functions/servers/software:confirmLogoUpload).
		logoUrl: v.optional(v.string()),
		// Which section entries built for it belong to: 'mods' (LeviLamina)
		// lists them at /mods, anything else at /plugins. Unset means plugins.
		contentKind: v.optional(pluginContentKind),
		enabled: v.boolean(),
		sortOrder: v.number(),
		createdAt: v.number(),
		updatedAt: v.number(),
	})
		.index('by_slug', ['slug'])
		.index('by_enabled_and_sortOrder', ['enabled', 'sortOrder']),

	// Per-software totals for /software, recounted every few minutes by
	// functions/site/aggregates:refresh (see lib/siteAggregates.ts).
	serverSoftwareStats: defineTable({
		softwareId: v.id('serverSoftware'),
		serverCount: v.number(), // listed servers declaring it
		onlineServers: v.number(),
		playersOnline: v.number(),
		// Most declared Minecraft versions first, at most 8.
		versions: v.array(
			v.object({ version: v.string(), servers: v.number() }),
		),
		updatedAt: v.number(),
	}).index('by_softwareId', ['softwareId']),

	// ===========================================================================
	// SERVERS
	// ===========================================================================
	servers: defineTable({
		...submissionFields,
		// Basic Info
		name: v.string(),
		slug: v.string(),
		smallDescription: v.string(),
		description: v.optional(v.string()),

		// Connection
		ipAddress: v.string(),
		port: v.number(),
		// Normalized `host:port`; one listing per address. Set by every create
		// and address change; every stored server has one.
		addressKey: v.optional(v.string()),

		// Media
		logoR2Key: v.optional(v.string()),
		bannerR2Key: v.optional(v.string()),

		// Categorization
		categoryIds: v.array(v.id('serverCategories')),
		tags: v.optional(v.array(v.string())),
		softwareId: v.optional(v.id('serverSoftware')),

		// Links
		website: v.optional(v.string()),
		discordUrl: v.optional(v.string()),
		storeUrl: v.optional(v.string()),
		wikiUrl: v.optional(v.string()),

		// Ownership
		ownerType: v.union(v.literal('user'), v.literal('organization')),
		ownerId: v.string(), // userId or organizationId based on ownerType
		registeredBy: v.string(), // Original creator (audit trail)

		// Lifecycle
		status: serverLifecycleStatus,
		publishedAt: v.optional(v.number()),
		moderationStatus: v.optional(serverModerationStatus),
		moderationReason: v.optional(v.string()),
		moderatedAt: v.optional(v.number()),
		moderatedBy: v.optional(v.string()),

		// Server metadata
		region: v.optional(v.string()),
		language: v.optional(v.array(v.string())),
		gameVersions: v.optional(v.array(v.string())),

		// Ownership verification
		verifiedAt: v.optional(v.number()),
		verifiedBy: v.optional(v.string()),
		verificationMethod: v.optional(serverVerificationMethod),

		// When it was left out of listings for being offline too long; cleared by
		// its next successful status check. See isListedServer.
		offlineHiddenAt: v.optional(v.number()),
		// No longer used: networks were removed (2026-11-28). Kept, with the
		// serverNetworks table, so existing data still matches the schema.
		networkId: v.optional(v.id('serverNetworks')),

		// Name, summary, tags, category and software names; see lib/discovery.ts.
		searchText: v.optional(v.string()),

		// Timestamps
		updatedAt: v.optional(v.number()),
	})
		.index('by_slug', ['slug'])
		.index('by_owner', ['ownerType', 'ownerId'])
		.index('by_registered_by', ['registeredBy'])
		.index('by_status', ['status'])
		.index('by_submission_status', ['submissionStatus', 'submittedAt'])
		.index('by_address_key', ['addressKey'])
		.index('by_ipAddress_and_port', ['ipAddress', 'port'])
		.index('by_softwareId', ['softwareId'])
		.index('by_networkId', ['networkId'])
		.searchIndex('search_servers', {
			searchField: 'name',
			filterFields: ['status', 'categoryIds', 'tags'],
		})
		.searchIndex('search_text', {
			searchField: 'searchText',
			filterFields: ['status', 'softwareId'],
		}),

	serverVerificationProofs: defineTable({
		userId: v.string(),
		ipAddress: v.string(),
		port: v.number(),
		method: serverVerificationMethod,
		verifiedAt: v.number(),
		expiresAt: v.number(),
	})
		.index('by_user_address', ['userId', 'ipAddress', 'port'])
		.index('by_expiry', ['expiresAt']),

	// One active ownership-verification code per user. The code is issued and
	// checked server-side so a token copied from another server's public DNS
	// record or MOTD cannot be replayed by a different account.
	serverVerificationChallenges: defineTable({
		userId: v.string(),
		code: v.string(),
		createdAt: v.number(),
		expiresAt: v.number(),
	})
		.index('by_user', ['userId'])
		.index('by_expiry', ['expiresAt']),

	// ===========================================================================
	// SERVER GALLERY
	// ===========================================================================
	serverGallery: defineTable({
		serverId: v.id('servers'),
		ownerId: v.string(),
		r2Key: v.string(),
		fileName: v.string(),
		fileSize: v.number(),
		mimeType: v.string(),
		caption: v.optional(v.string()),
		sortOrder: v.number(),
		createdAt: v.number(),
		updatedAt: v.number(),
	})
		.index('by_server', ['serverId'])
		.index('by_server_sort', ['serverId', 'sortOrder'])
		.index('by_owner', ['ownerId']),

	// ===========================================================================
	// SERVER STATS (Denormalized counters)
	// ===========================================================================
	serverStats: defineTable({
		serverId: v.id('servers'),

		// Counters
		totalIpCopies: v.number(),
		totalIpCopiesToday: v.optional(v.number()),
		totalIpCopiesThisMonth: v.optional(v.number()),

		// Date keys (UTC) for today/month counters
		dailyKey: v.optional(v.string()), // YYYY-MM-DD
		monthlyKey: v.optional(v.string()), // YYYY-MM

		// Reviews
		averageRating: v.number(), // 0-5
		reviewCount: v.number(),

		// Discovery fields, maintained by lib/discovery.ts and the hourly
		// trending job so public listings read in index order.
		isPublic: v.optional(v.boolean()),
		softwareId: v.optional(v.id('serverSoftware')),
		publishedAt: v.optional(v.number()),
		// Library saves (private; no longer read by any listing order).
		favouriteCount: v.optional(v.number()),
		// Public follows (lib/follows.ts); the "Most followed" order.
		followerCount: v.optional(v.number()),
		avgPlayers7d: v.optional(v.number()),
		peakPlayers7d: v.optional(v.number()),
		uptime7d: v.optional(v.number()), // 0-1
		// Latest daily health score, 0-100; undefined until enough history.
		healthScore: v.optional(v.number()),
		trendingScore: v.optional(v.number()),

		// What a server card shows from the latest status check, copied from
		// serverStatus only when it changes (lib/discovery.ts:
		// syncServerLiveStatus). serverStatus changes on every check; listings
		// read these instead so a check that changes nothing visible does not
		// re-run every open listing. Unset until the first check.
		online: v.optional(v.boolean()),
		playerCount: v.optional(v.number()),
		maxPlayers: v.optional(v.number()),

		// Timestamps
		updatedAt: v.number(),
	})
		.index('by_server', ['serverId'])
		.index('by_isPublic_and_online_and_playerCount', [
			'isPublic',
			'online',
			'playerCount',
		])
		.index('by_rating', ['averageRating'])
		.index('by_isPublic_and_trendingScore', ['isPublic', 'trendingScore'])
		.index('by_isPublic_and_publishedAt', ['isPublic', 'publishedAt'])
		.index('by_isPublic_and_averageRating', ['isPublic', 'averageRating'])
		.index('by_isPublic_and_followerCount', ['isPublic', 'followerCount'])
		.index('by_isPublic_and_avgPlayers7d', ['isPublic', 'avgPlayers7d'])
		.index('by_isPublic_and_softwareId_and_avgPlayers7d', [
			'isPublic',
			'softwareId',
			'avgPlayers7d',
		]),

	// The long rich-text description, kept off the server document: servers are
	// read by every listing and every status check, and only the detail, edit
	// and review pages need this text (lib/serverDescriptions.ts).
	serverDescriptions: defineTable({
		serverId: v.id('servers'),
		description: v.string(),
	}).index('by_serverId', ['serverId']),

	// One row per server per UTC day, updated on every status check. Sums are
	// stored instead of averages so a day can be extended one check at a time:
	// average players = playerSum / checks, uptime = checksOnline / checks.
	serverDailyStats: defineTable({
		serverId: v.id('servers'),
		dayKey: v.string(), // YYYY-MM-DD
		checks: v.number(),
		checksOnline: v.number(),
		playerSum: v.number(),
		peakPlayers: v.number(),
		latencySum: v.number(),
		latencySamples: v.number(),
		// One per visitor per day each (functions/site/engagement). A row can
		// exist with zero checks when a visit came before the first check.
		views: v.optional(v.number()),
		addressCopies: v.optional(v.number()),
	})
		.index('by_serverId_and_dayKey', ['serverId', 'dayKey'])
		// Site analytics rollup (functions/site/siteAnalytics.ts).
		.index('by_dayKey', ['dayKey']),

	// One row per server per hour (start of the hour, ms), like the daily
	// rows. Feeds the 24-hour and 7-day charts; purged after 35 days.
	serverHourlyStats: defineTable({
		serverId: v.id('servers'),
		hourStart: v.number(),
		checks: v.number(),
		checksOnline: v.number(),
		playerSum: v.number(),
		peakPlayers: v.number(),
		latencySum: v.number(),
		latencySamples: v.number(),
	})
		.index('by_serverId_and_hourStart', ['serverId', 'hourStart'])
		.index('by_hourStart', ['hourStart']),

	// What happened to a server, detected from its status checks.
	serverEvents: defineTable({
		serverId: v.id('servers'),
		kind: v.union(
			v.literal('offline'),
			v.literal('online'),
			v.literal('version_changed'),
			v.literal('player_record'),
		),
		at: v.number(),
		// `online`: how long it was down. `player_record`: the new record.
		durationMs: v.optional(v.number()),
		players: v.optional(v.number()),
		// `version_changed`: from and to.
		fromVersion: v.optional(v.string()),
		toVersion: v.optional(v.string()),
	})
		.index('by_serverId_and_at', ['serverId', 'at'])
		.index('by_at', ['at']),

	// Daily health score per server (lib/serverHealth.ts); the latest one is
	// also on serverStats.healthScore.
	serverHealthSnapshots: defineTable({
		serverId: v.id('servers'),
		dayKey: v.string(),
		score: v.number(), // 0-100
		uptime30d: v.number(), // 0-1
		avgLatency30d: v.optional(v.number()),
		incidents30d: v.number(),
	}).index('by_serverId_and_dayKey', ['serverId', 'dayKey']),

	// No longer used: networks were removed (2026-11-28). Kept so existing
	// rows still match the schema; nothing reads or writes it.
	serverNetworks: defineTable({
		ownerType: v.union(v.literal('user'), v.literal('organization')),
		ownerId: v.string(),
		publicId: v.string(), // route reference, `n_...`
		name: v.string(),
		description: v.optional(v.string()),
		website: v.optional(v.string()),
		createdBy: v.string(),
		createdAt: v.number(),
		updatedAt: v.number(),
	})
		.index('by_owner', ['ownerType', 'ownerId'])
		.index('by_publicId', ['publicId']),

	// ===========================================================================
	// SERVER STATUS CACHE
	// ===========================================================================
	serverStatus: defineTable({
		serverId: v.id('servers'),

		// Status info
		online: v.boolean(),
		playerCount: v.number(),
		maxPlayers: v.number(),
		motd: v.optional(v.string()),
		version: v.optional(v.string()),
		gameMode: v.optional(v.string()),

		// Ping info
		latency: v.optional(v.number()),

		// Timing
		lastChecked: v.number(),
		lastOnline: v.optional(v.number()),

		// Reliability tracking
		checksTotal: v.number(),
		checksOnline: v.number(),
		uptimePercent: v.number(),

		// Incident detection (lib/serverEvents.ts). A streak of failed checks
		// opens an incident once it is long enough; the next success closes it.
		failingSince: v.optional(v.number()),
		consecutiveFailures: v.optional(v.number()),
		incidentOpenSince: v.optional(v.number()),
		// Highest player count seen, and when a record was last announced.
		peakPlayersEver: v.optional(v.number()),
		lastRecordEventAt: v.optional(v.number()),

		// Whether the server is published. Maintained by lib/discovery.ts;
		// listings read serverStats instead, which changes far less often.
		isPublic: v.optional(v.boolean()),
	})
		// Written on every check, so it keeps only the index lookups need.
		.index('by_server', ['serverId']),

	// ===========================================================================
	// SERVER REVIEWS
	// ===========================================================================
	serverReviews: defineTable({
		serverId: v.id('servers'),
		userId: v.string(),

		// Review content
		rating: v.number(), // 1-5
		content: v.optional(v.string()),

		// Engagement
		helpfulCount: v.optional(v.number()),
		isEdited: v.optional(v.boolean()),

		// Status
		isActive: v.boolean(), // For moderation

		// Timestamps
		createdAt: v.number(),
		updatedAt: v.optional(v.number()),
	})
		.index('by_server', ['serverId'])
		.index('by_user', ['userId'])
		.index('by_server_user', ['serverId', 'userId']) // One review per user per server
		.index('by_server_rating', ['serverId', 'rating']),

	// ===========================================================================
	// SERVER STATUS HISTORY (one row per ping for graphs / uptime trends)
	// Written by status.internalUpdateStatus; the `purge-server-status-history`
	// cron keeps the last 30 days.
	// ===========================================================================
	serverStatusHistory: defineTable({
		serverId: v.id('servers'),
		online: v.boolean(),
		playerCount: v.number(),
		maxPlayers: v.optional(v.number()),
		latency: v.optional(v.number()),
		checkedAt: v.number(),
	})
		.index('by_server_time', ['serverId', 'checkedAt'])
		.index('by_time', ['checkedAt']),
}
