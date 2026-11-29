import { HOUR, MINUTE, RateLimiter } from '@convex-dev/rate-limiter'
import { ConvexError } from 'convex/values'
import { components } from '../_generated/api'

const limits = {
	verificationCode: {
		kind: 'token bucket',
		rate: 6,
		period: HOUR,
		capacity: 2,
	},
	verificationAttempt: {
		kind: 'token bucket',
		rate: 12,
		period: HOUR,
		capacity: 4,
	},
	serverStatusRefresh: {
		kind: 'token bucket',
		rate: 12,
		period: HOUR,
		capacity: 3,
	},
	contentCreate: {
		kind: 'token bucket',
		rate: 20,
		period: 24 * HOUR,
		capacity: 5,
	},
	uploadUrl: {
		kind: 'token bucket',
		rate: 120,
		period: HOUR,
		capacity: 24,
	},
	fileDelete: {
		kind: 'token bucket',
		rate: 60,
		period: HOUR,
		capacity: 12,
	},
	reviewMutation: {
		kind: 'token bucket',
		rate: 20,
		period: HOUR,
		capacity: 5,
	},
	favouriteMutation: {
		kind: 'token bucket',
		rate: 120,
		period: MINUTE,
		capacity: 20,
	},
	// Follows, collections and notification settings (functions/social).
	followMutation: {
		kind: 'token bucket',
		rate: 120,
		period: MINUTE,
		capacity: 30,
	},
	// Friends (functions/social/friends). Requests reach another person, so
	// they are limited much harder than accepting, removing or blocking.
	friendRequest: {
		kind: 'token bucket',
		rate: 30,
		period: 24 * HOUR,
		capacity: 10,
	},
	friendMutation: {
		kind: 'token bucket',
		rate: 120,
		period: MINUTE,
		capacity: 30,
	},
	// The desktop app beats once a minute and again when the game starts,
	// stops or joins a server.
	presenceHeartbeat: {
		kind: 'token bucket',
		rate: 20,
		period: MINUTE,
		capacity: 10,
	},
	collectionMutation: {
		kind: 'token bucket',
		rate: 240,
		period: HOUR,
		capacity: 60,
	},
	collectionCreate: {
		kind: 'token bucket',
		rate: 20,
		period: 24 * HOUR,
		capacity: 10,
	},
	// Per requester (user or hashed client address), across all releases.
	versionDownload: {
		kind: 'token bucket',
		rate: 60,
		period: MINUTE,
		capacity: 20,
	},
	// Counts one download per requester per release per day.
	versionDownloadCount: {
		kind: 'fixed window',
		rate: 1,
		period: 24 * HOUR,
	},

	// Page views and server address copies, per requester across all content
	// (functions/site/engagement). Over the limit they are dropped, not errors.
	engagement: { kind: 'token bucket', rate: 120, period: MINUTE, capacity: 40 },
	// Counts each event once per requester per item per day.
	engagementCount: { kind: 'fixed window', rate: 1, period: 24 * HOUR },

	// Plugin registry (functions/plugins). Per user unless noted.
	// Per hashed client address and plugin.
	pluginDownload: { kind: 'token bucket', rate: 30, period: MINUTE, capacity: 10 },
	// GitHub App installation starts. Completing the single-use intent consumes no additional token.
	githubInstall: { kind: 'token bucket', rate: 20, period: HOUR, capacity: 10 },
	// Read-heavy GitHub API work: repository analysis and state refreshes.
	githubRead: { kind: 'token bucket', rate: 120, period: HOUR, capacity: 20 },
	// Commits the managed workflow to a repository.
	workflowInstall: { kind: 'token bucket', rate: 10, period: HOUR, capacity: 3 },
	// Draft metadata, workflow, and release selection edits.
	publishingEdit: { kind: 'token bucket', rate: 120, period: HOUR, capacity: 30 },
	publishingSubmit: {
		kind: 'token bucket',
		rate: 20,
		period: 24 * HOUR,
		capacity: 5,
	},
	moderationDecision: {
		kind: 'token bucket',
		rate: 300,
		period: HOUR,
		capacity: 60,
	},
	// Global: requests to the GitHub webhook endpoint that fail signature checks.
	invalidWebhook: { kind: 'token bucket', rate: 60, period: MINUTE, capacity: 60 },
} as const

export const appRateLimiter = new RateLimiter(components.rateLimiter, limits)

type AppRateLimitName = keyof typeof limits
type RateLimitContext = Parameters<typeof appRateLimiter.limit>[0]

export async function enforceRateLimit(
	ctx: RateLimitContext,
	name: AppRateLimitName,
	key: string,
	message: string,
) {
	const result = await appRateLimiter.limit(ctx, name, { key })
	if (result.ok) return

	throw new ConvexError({
		code: 'RATE_LIMITED',
		message,
		retryAfterMs: result.retryAfter ?? 0,
	})
}
