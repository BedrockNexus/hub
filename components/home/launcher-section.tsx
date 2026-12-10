import {
	FolderLibraryIcon,
	Layers01Icon,
	UserMultiple02Icon,
	WindowsNewIcon,
} from '@hugeicons/core-free-icons'
import { HugeiconsIcon } from '@hugeicons/react'
import Link from 'next/link'
import { buttonVariants } from '@/components/ui/button'

const POINTS = [
	{ icon: Layers01Icon, label: 'Any game version, side by side' },
	{ icon: FolderLibraryIcon, label: 'One-click addons and resource packs' },
	{ icon: UserMultiple02Icon, label: 'Join your friends in one click' },
]

/** The desktop app, on the home page. */
export function LauncherSection() {
	return (
		<section className="container mx-auto px-4 pt-16 md:px-6">
			<div className="relative isolate flex flex-col gap-6 overflow-hidden rounded-lg border bg-card p-6 lg:flex-row lg:items-center lg:justify-between lg:p-9">
				<div
					aria-hidden
					className="hero-ambient absolute inset-0 -z-10"
				/>
				<div className="flex flex-col gap-4">
					<div className="flex flex-col gap-2">
						<h2 className="text-balance font-bold text-[clamp(1.5rem,2.6vw,2rem)] leading-tight tracking-[-0.015em]">
							The BedrockNexus app
						</h2>
						<p className="max-w-prose text-muted-foreground">
							Addons, resource packs and servers from this site,
							straight into Minecraft for Windows.
						</p>
					</div>
					<ul className="flex flex-col gap-2.5 sm:flex-row sm:flex-wrap sm:gap-x-6">
						{POINTS.map((point) => (
							<li
								className="flex items-center gap-2 text-sm"
								key={point.label}
							>
								<HugeiconsIcon
									aria-hidden
									className="size-4.5 shrink-0 text-primary"
									icon={point.icon}
								/>
								{point.label}
							</li>
						))}
					</ul>
				</div>
				<Link
					className={buttonVariants({
						variant: 'brand',
						size: 'xl',
						className: 'shrink-0 self-start lg:self-auto',
					})}
					href="/launcher"
				>
					<HugeiconsIcon aria-hidden icon={WindowsNewIcon} />
					Get the app
				</Link>
			</div>
		</section>
	)
}
