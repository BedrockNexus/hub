import { ArrowRight02Icon } from '@hugeicons/core-free-icons'
import { HugeiconsIcon } from '@hugeicons/react'
import Link from 'next/link'
import { SideCard } from '@/components/detail/detail-parts'

/** A small pointer to the desktop app on addon and resource pack pages. */
export function GetAppCard() {
	return (
		<SideCard title="BedrockNexus app">
			<p className="text-muted-foreground text-sm leading-relaxed">
				Install packs into any game version in one click, and update
				them all at once.
			</p>
			<Link
				className="inline-flex items-center gap-1.5 self-start font-semibold text-primary text-sm hover:underline"
				href="/download"
			>
				Get the app for Windows
				<HugeiconsIcon
					aria-hidden
					className="size-4"
					icon={ArrowRight02Icon}
				/>
			</Link>
		</SideCard>
	)
}
