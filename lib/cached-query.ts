import { fetchQuery } from 'convex/nextjs'
import {
	type FunctionArgs,
	type FunctionReference,
	type FunctionReturnType,
	getFunctionName,
} from 'convex/server'
import { unstable_cache } from 'next/cache'

type PublicQuery = FunctionReference<'query', 'public'>

/** Thrown inside the cache so an empty result is not stored. */
class EmptyResult extends Error {}

/**
 * Runs a public Convex query from the server through Next.js's data cache,
 * so pages don't make a round trip to Convex on every request. Use it only
 * for queries that need no signed-in user: the result is shared by every
 * visitor. Browsers still get live data from their own Convex subscriptions.
 *
 * A null result is never cached, so a listing that was just published (or a
 * slug that 404'd a moment ago) shows up on the next request. Entries are
 * tagged `convex` and `convex:<function name>` for revalidateTag.
 */
export async function cachedQuery<Query extends PublicQuery>(
	query: Query,
	args: FunctionArgs<Query>,
	{ revalidate = 60 }: { revalidate?: number } = {},
): Promise<FunctionReturnType<Query>> {
	const name = getFunctionName(query)
	const load = unstable_cache(
		async (queryArgs: FunctionArgs<Query>) => {
			const result = await fetchQuery(query, queryArgs)
			if (result === null || result === undefined) {
				throw new EmptyResult()
			}
			return result
		},
		['convex-query', name],
		{ revalidate, tags: ['convex', `convex:${name}`] },
	)
	try {
		return await load(args)
	} catch (error) {
		if (error instanceof EmptyResult) {
			return null as FunctionReturnType<Query>
		}
		throw error
	}
}
