'use client'

import {
	parseAsArrayOf,
	parseAsString,
	parseAsStringLiteral,
	useQueryStates,
} from 'nuqs'
import { useTransition } from 'react'
import {
	ListingChipsCombobox,
	ListingCombobox,
	ListingFilters,
	type ListingOption,
	ListingSort,
} from '@/components/listings/listing-filters'
import { ListingSearch } from '@/components/listings/listing-search'
import type { PluginContentKind } from '@/lib/plugins/plugin-href'

export function PluginSearchFilters({
	kind = 'plugins',
	software,
	categories,
}: {
	kind?: PluginContentKind
	/** Server software to filter by; mods have none. */
	software: ListingOption[]
	categories: ListingOption[]
}) {
	// Mods filter by where they run instead of by server software.
	const targets: ListingOption[] =
		kind === 'mods'
			? [
					{ value: 'client', label: 'Game' },
					{ value: 'server', label: 'Server' },
				]
			: []
	const noun = kind === 'mods' ? 'mod' : 'plugin'
	const [pending, startTransition] = useTransition()
	const [filters, setFilters] = useQueryStates(
		{
			q: parseAsString.withDefault(''),
			software: parseAsArrayOf(parseAsString).withDefault([]),
			runs: parseAsArrayOf(parseAsString).withDefault([]),
			category: parseAsArrayOf(parseAsString).withDefault([]),
			sort: parseAsStringLiteral([
				'latest',
				'rating',
			] as const).withDefault('latest'),
			cursor: parseAsString,
		},
		{ history: 'replace', shallow: false, scroll: false, startTransition },
	)
	const known = (options: ListingOption[], values: string[]) =>
		values.filter((value) =>
			options.some((option) => option.value === value),
		)
	const softwareValues = known(software, filters.software)
	const categoryValues = known(categories, filters.category)
	const targetValues = known(targets, filters.runs)
	const update = (next: Partial<typeof filters>) =>
		setFilters({ ...next, cursor: null })
	return (
		<div className="space-y-3 rounded-lg border bg-card/60 p-3 shadow-[0_16px_40px_-28px_rgb(0_0_0/0.6)]">
			<ListingSearch
				label={`Search ${noun}s`}
				maxLength={100}
				onChange={(q) => update({ q })}
				value={filters.q}
			/>
			<ListingFilters
				active={
					!!(
						filters.q ||
						softwareValues.length ||
						targetValues.length ||
						categoryValues.length ||
						filters.sort !== 'latest'
					)
				}
				disabled={pending}
				onClear={() =>
					update({
						q: '',
						software: [],
						runs: [],
						category: [],
						sort: 'latest',
					})
				}
			>
				<ListingChipsCombobox
					label="Categories"
					onChange={(category) => update({ category })}
					options={categories}
					placeholder="Filter by category..."
					values={categoryValues}
				/>
				{targets.length > 0 ? (
					<ListingCombobox
						label="Runs on"
						onChange={(value) => update({ runs: value })}
						options={targets}
						values={targetValues}
					/>
				) : null}
				{software.length > 0 ? (
					<ListingCombobox
						label="Server software"
						onChange={(value) => update({ software: value })}
						options={software}
						values={softwareValues}
					/>
				) : null}
				<ListingSort
					onChange={(sort) =>
						update({ sort: sort as 'latest' | 'rating' })
					}
					options={[
						{ value: 'latest', label: 'Recently updated' },
						{ value: 'rating', label: 'Top rated' },
					]}
					searching={filters.q.trim() !== ''}
					value={filters.sort}
				/>
			</ListingFilters>
			<span aria-live="polite" className="sr-only">
				{pending ? `Updating ${noun} results` : ''}
			</span>
		</div>
	)
}
