import { ArrowRight02Icon } from '@hugeicons/core-free-icons'
import { HugeiconsIcon } from '@hugeicons/react'
import Link from 'next/link'
import { UserAvatarImage } from '@/components/auth/user-avatar-image'
import { cn } from '@/lib/utils'

export interface CreatorDirectoryItem {
	ownerType: 'user' | 'organization'
	slug: string
	name: string
	pictureUrl?: string
}

// Gold, silver and bronze for the first three places.
const PODIUM = [
	'bg-primary text-primary-foreground',
	'bg-zinc-300 text-zinc-900',
	'bg-amber-700 text-amber-50',
]

/**
 * Ranked cards for /creators, /organizations and the home page. `showKind`
 * labels each card as a creator or an organization, for lists with both.
 */
export function CreatorDirectory({
	items,
	ownerType,
	showKind = false,
}: {
	items: CreatorDirectoryItem[]
	/** Only for the empty message; each item links by its own type. */
	ownerType?: 'user' | 'organization'
	showKind?: boolean
}) {
	if (items.length === 0) {
		return (
			<p className="rounded-lg border border-dashed px-6 py-14 text-center text-muted-foreground">
				{ownerType === 'organization'
					? 'No organizations have published anything yet.'
					: 'No creators have published anything yet.'}
			</p>
		)
	}

	return (
		<ol className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
			{items.map((item, index) => (
				<li key={`${item.ownerType}:${item.slug}`}>
					<Link
						className="card-lift group flex h-full items-center gap-4 rounded-lg border bg-card p-5 focus-visible:border-primary"
						href={
							item.ownerType === 'user'
								? `/user/${item.slug}`
								: `/organizations/${item.slug}`
						}
					>
						<div className="relative shrink-0">
							<UserAvatarImage
								avatarClassName="rounded-lg"
								image={item.pictureUrl}
								size={56}
								username={item.name}
							/>
							<span
								className={cn(
									'absolute -top-2 -left-2 grid h-6 min-w-6 place-items-center rounded-full px-1.5 font-bold font-mono text-[11px] tabular-nums ring-2 ring-card',
									PODIUM[index] ??
										'bg-muted text-muted-foreground',
								)}
							>
								<span className="sr-only">Rank </span>
								{index + 1}
							</span>
						</div>
						<div className="flex min-w-0 flex-1 flex-col gap-0.5">
							<span className="truncate font-bold font-display text-lg leading-tight">
								{item.name}
							</span>
							{showKind ? (
								<span className="text-muted-foreground text-sm">
									{item.ownerType === 'user'
										? 'Creator'
										: 'Organization'}
								</span>
							) : null}
						</div>
						<HugeiconsIcon
							aria-hidden
							className="size-5 shrink-0 text-muted-foreground transition-[color,translate] group-hover:translate-x-1 group-hover:text-foreground"
							icon={ArrowRight02Icon}
						/>
					</Link>
				</li>
			))}
		</ol>
	)
}

/** The same plain-language note under both directories. */
export function RankingNote() {
	return (
		<p className="mt-8 max-w-2xl text-muted-foreground text-sm">
			Ordered by counted downloads, the average number of players on their
			servers over the last 7 days, and how much they have published.
			Refreshed every hour. Nobody can pay for a position.
		</p>
	)
}
