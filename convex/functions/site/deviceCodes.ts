import { v } from 'convex/values'
import { components, internal } from '../../_generated/api'
import { internalMutation } from '../../_generated/server'

const BATCH_SIZE = 200

/**
 * Removes expired desktop-app sign-in codes (deviceAuthorization in
 * convex/auth.ts). Better Auth only deletes one when the app polls it after
 * it expires, so codes from abandoned sign-ins would otherwise stay.
 */
export const cleanupExpired = internalMutation({
	args: {},
	returns: v.null(),
	handler: async (ctx) => {
		const result = await ctx.runMutation(
			components.betterAuth.adapter.deleteMany,
			{
				input: {
					model: 'deviceCode',
					where: [{ field: 'expiresAt', operator: 'lt', value: Date.now() }],
				},
				paginationOpts: { numItems: BATCH_SIZE, cursor: null },
			},
		)
		if (result.count === BATCH_SIZE) {
			await ctx.scheduler.runAfter(
				0,
				internal.functions.site.deviceCodes.cleanupExpired,
				{},
			)
		}
		return null
	},
})
