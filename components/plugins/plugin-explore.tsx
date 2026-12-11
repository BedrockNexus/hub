import { SearchMinusIcon } from '@hugeicons/core-free-icons'
import type { Route } from 'next'
import Link from 'next/link'
import { Suspense } from 'react'
import { ListingLayout } from '@/components/listings/listing-layout'
import { EmptyState } from '@/components/plugins/empty-state'
import { PluginGrid } from '@/components/plugins/plugin-card'
import { PluginSearchFilters } from '@/components/plugins/plugin-search-filters'
import { buttonVariants } from '@/components/ui/button'
import { api } from '@/convex/_generated/api'
import { cachedQuery } from '@/lib/cached-query'
import type { ModTarget } from '@/lib/plugins/mod-targets'
import {
	type PluginContentKind,
	pluginSectionPath,
} from '@/lib/plugins/plugin-href'

const MOD_TARGETS = new Set<string>(['client', 'server'])

export type ExploreSearchParams = Promise<
	Record<string, string | string[] | undefined>
>

const COPY = {
	plugins: {
		title: 'Plugins',
		description:
			'Plugins for Bedrock server software, built from public source code.',
		noun: 'plugin',
		publishHref: '/dashboard/plugins/new',
		tone: 'redstone',
	},
	mods: {
		title: 'Mods',
		description:
			'Mods for the Bedrock game and for servers, built from public source code. Each one needs its mod loader installed.',
		noun: 'mod',
		publishHref: '/dashboard/mods/new',
		tone: 'amethyst',
	},
} as const
type RegistrySort = 'relevance' | 'latest' | 'rating'
function first(value: string | string[] | undefined) {
	return Array.isArray(value) ? value[0] : value
}
/** A comma-separated list, as the filters write it; unknown values dropped. */
function list(value: string | string[] | undefined, known: Set<string>) {
	const values = (Array.isArray(value) ? value : [value ?? ''])
		.flatMap((item) => item.split(','))
		.filter((item) => known.has(item))
	return [...new Set(values)]
}

/** The /plugins and /mods listing: search, filters and pages of cards. */
export async function PluginExplore({
	kind,
	searchParams,
}: {
	kind: PluginContentKind
	searchParams: ExploreSearchParams
}) {
	const copy = COPY[kind]
	const basePath = pluginSectionPath(kind)
	const params = await searchParams
	const search = first(params.q)?.trim().slice(0, 100) || undefined
	const requestedSort = first(params.sort)
	const cursor = first(params.cursor) || null
	const [allSoftware, categories] = await Promise.all([
		kind === 'plugins'
			? cachedQuery(api.functions.plugins.catalog.listSoftware, {})
			: Promise.resolve([]),
		cachedQuery(
			api.functions.plugins.categories.list,
			kind === 'mods' ? { kind } : {},
		),
	])
	const software = allSoftware.filter((item) => item.supportsPlugins)
	const categorySlugs = list(
		params.category,
		new Set(categories.map((item) => item.slug)),
	)
	const softwareSlugs = list(
		params.software,
		new Set(software.map((item) => item.slug)),
	)
	// Mods: where they run, game (client) or server.
	const targets =
		kind === 'mods' ? (list(params.runs, MOD_TARGETS) as ModTarget[]) : []
	const sort: RegistrySort = search
		? 'relevance'
		: requestedSort === 'rating'
			? 'rating'
			: 'latest'
	const queryArgs = {
		kind,
		paginationOpts: { numItems: 20, cursor },
		search,
		softwareSlugs,
		categorySlugs,
		targets,
		sort,
	}
	const result = await cachedQuery(
		api.functions.plugins.catalog.explore,
		queryArgs,
	).catch((error: unknown) => {
		if (!cursor) {
			throw error
		}
		return cachedQuery(api.functions.plugins.catalog.explore, {
			...queryArgs,
			paginationOpts: { ...queryArgs.paginationOpts, cursor: null },
		})
	})
	const filters = new URLSearchParams()
	if (search) {
		filters.set('q', search)
	}
	if (softwareSlugs.length) {
		filters.set('software', softwareSlugs.join(','))
	}
	if (categorySlugs.length) {
		filters.set('category', categorySlugs.join(','))
	}
	if (targets.length) {
		filters.set('runs', targets.join(','))
	}
	if (requestedSort === 'rating') {
		filters.set('sort', 'rating')
	}
	const firstHref = (
		filters.size ? `${basePath}?${filters}` : basePath
	) as Route
	if (!result.isDone) {
		filters.set('cursor', result.continueCursor)
	}
	const hasFilters = !!(
		search ||
		softwareSlugs.length ||
		categorySlugs.length ||
		targets.length
	)
	return (
		<ListingLayout
			description={copy.description}
			title={copy.title}
			tone={copy.tone}
		>
			<Suspense>
				<PluginSearchFilters
					categories={categories.map((item) => ({
						value: item.slug,
						label: item.name,
					}))}
					kind={kind}
					software={software.map((item) => ({
						value: item.slug,
						label: item.name,
					}))}
				/>
			</Suspense>
			<section aria-label="Results" className="min-w-0 space-y-4">
				<p aria-live="polite" className="text-muted-foreground text-sm">
					{!result.isDone || cursor ? 'Showing ' : ''}
					{result.page.length} {copy.noun}
					{result.page.length === 1 ? '' : 's'}
					{search ? ` matching “${search}”` : ''}
				</p>
				{result.page.length ? (
					<>
						<PluginGrid plugins={result.page} />
						{cursor || !result.isDone ? (
							<div className="flex justify-center gap-2 border-t pt-6">
								{cursor ? (
									<Link
										className={buttonVariants({
											variant: 'ghost',
										})}
										href={firstHref}
									>
										First page
									</Link>
								) : null}
								{result.isDone ? null : (
									<Link
										className={buttonVariants({
											variant: 'outline',
										})}
										href={`${basePath}?${filters}` as Route}
									>
										Next page
									</Link>
								)}
							</div>
						) : null}
					</>
				) : (
					<EmptyState
						action={
							<Link
								className={buttonVariants({
									variant: 'outline',
								})}
								href={
									(hasFilters
										? basePath
										: copy.publishHref) as Route
								}
							>
								{hasFilters
									? 'Clear all filters'
									: `Publish a ${copy.noun}`}
							</Link>
						}
						description={
							hasFilters
								? 'Try a broader search or remove one of your filters.'
								: 'Reviewed releases appear here as soon as they are approved.'
						}
						icon={SearchMinusIcon}
						title={
							hasFilters
								? `No ${copy.noun}s found`
								: `No ${copy.noun}s published yet`
						}
					/>
				)}
			</section>
		</ListingLayout>
	)
}
