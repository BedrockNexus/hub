import {
	Alert02Icon,
	ArrowUpRight01Icon,
	CubeIcon,
	Download04Icon,
	FolderLibraryIcon,
	GithubIcon,
	Layers01Icon,
	PuzzleIcon,
	RefreshIcon,
	UserMultiple02Icon,
	WindowsNewIcon,
} from '@hugeicons/core-free-icons'
import { HugeiconsIcon, type IconSvgElement } from '@hugeicons/react'
import type { Metadata } from 'next'
import { OpenInApp } from '@/components/detail/open-in-app'
import { PageShell } from '@/components/page-shell'
import { buttonVariants } from '@/components/ui/button'
import { OPEN_APP_LINK } from '@/lib/app-links'
import {
	getLatestLauncherRelease,
	LAUNCHER_RELEASES_URL,
} from '@/lib/launcher-release'
import { socialMetadata } from '@/lib/social-metadata'

export async function generateMetadata(): Promise<Metadata> {
	const title = 'Launcher'
	const description =
		'The BedrockNexus app for Windows: install any Minecraft Bedrock version, add addons and resource packs in one click, and join your friends.'
	return {
		title,
		description,
		alternates: { canonical: '/launcher' },
		...(await socialMetadata(title, description, '/launcher')),
	}
}

const FEATURES: Array<{
	icon: IconSvgElement
	title: string
	body: string
}> = [
	{
		icon: Layers01Icon,
		title: 'Every game version',
		body: 'Install any release or preview side by side, without Developer Mode. Each version keeps its own worlds, and you can copy or back them up.',
	},
	{
		icon: PuzzleIcon,
		title: 'One-click addons and packs',
		body: 'Browse addons, resource packs and servers from BedrockNexus, filtered to what works with the version you play.',
	},
	{
		icon: FolderLibraryIcon,
		title: 'Your library',
		body: 'See what is installed in each version, update everything at once, and keep your saved items in sync with your account.',
	},
	{
		icon: UserMultiple02Icon,
		title: 'Play with friends',
		body: 'See which friends are online and on which version, and join their server in one click.',
	},
	{
		icon: CubeIcon,
		title: 'LeviLamina mods',
		body: 'Create a separate modded copy of the game with its own worlds. Your normal versions are never changed.',
	},
	{
		icon: RefreshIcon,
		title: 'Stays up to date',
		body: 'The app updates itself, and offers new Minecraft releases with your worlds and setups moved over.',
	},
]

function formatSize(bytes: number) {
	return `${(bytes / (1024 * 1024)).toFixed(1)} MB`
}

function formatDate(iso: string) {
	return new Date(iso).toLocaleDateString('en-US', {
		day: 'numeric',
		month: 'long',
		year: 'numeric',
	})
}

export default async function DownloadPage() {
	const release = await getLatestLauncherRelease()
	const downloadUrl = release?.windows?.url ?? LAUNCHER_RELEASES_URL

	return (
		<PageShell
			description="Install any Minecraft Bedrock version, add addons and resource packs in one click, and join your friends, all in one app."
			headerContent={
				<div className="flex flex-wrap items-center gap-x-5 gap-y-3">
					<a
						className={buttonVariants({
							variant: 'brand',
							size: 'xl',
						})}
						href={downloadUrl}
					>
						<HugeiconsIcon aria-hidden icon={WindowsNewIcon} />
						Download for Windows
					</a>
					<OpenInApp href={OPEN_APP_LINK} size="xl">
						Open the app
					</OpenInApp>
					<p className="text-muted-foreground text-sm">
						{release ? (
							<>
								Version {release.version}
								{release.windows
									? ` · ${formatSize(release.windows.sizeBytes)}`
									: null}
								{` · ${formatDate(release.publishedAt)}`}
								{' · '}
							</>
						) : null}
						<a
							className="font-medium text-foreground hover:text-primary hover:underline"
							href={release?.url ?? LAUNCHER_RELEASES_URL}
							rel="noopener"
							target="_blank"
						>
							Release notes
						</a>
					</p>
				</div>
			}
			title="BedrockNexus app"
		>
			<div className="flex flex-col gap-12">
				<ul className="grid gap-4 sm:grid-cols-2">
					{FEATURES.map((feature) => (
						<li
							className="flex gap-4 rounded-lg border bg-card p-6"
							key={feature.title}
						>
							<HugeiconsIcon
								aria-hidden
								className="size-11 shrink-0 rounded-md bg-primary/12 p-2.5 text-primary"
								icon={feature.icon}
							/>
							<div className="flex flex-col gap-1.5">
								<h2 className="font-bold text-lg">
									{feature.title}
								</h2>
								<p className="text-muted-foreground text-sm leading-relaxed">
									{feature.body}
								</p>
							</div>
						</li>
					))}
				</ul>

				<div className="grid gap-4 lg:grid-cols-2">
					<section className="flex flex-col gap-4 rounded-lg border bg-card p-6">
						<h2 className="font-bold text-lg">
							Before you install
						</h2>
						<ul className="flex flex-col gap-3 text-muted-foreground text-sm leading-relaxed">
							<li>
								<span className="font-medium text-foreground">
									Windows 10 or 11, 64-bit.
								</span>
							</li>
							<li>
								<span className="font-medium text-foreground">
									You need to own Minecraft for Windows.
								</span>{' '}
								The game signs in to your Microsoft account and
								checks your copy itself, as it always does.
							</li>
							<li className="flex gap-2.5 rounded-md border border-amber-500/30 bg-amber-500/10 p-3">
								<HugeiconsIcon
									aria-hidden
									className="mt-0.5 size-4 shrink-0 text-amber-500"
									icon={Alert02Icon}
								/>
								<span>
									The installer isn’t code-signed yet, so
									Windows may say it “protected your PC”.
									Choose{' '}
									<span className="font-medium text-foreground">
										More info
									</span>
									, then{' '}
									<span className="font-medium text-foreground">
										Run anyway
									</span>
									.
								</span>
							</li>
						</ul>
					</section>

					<section className="flex flex-col gap-4 rounded-lg border bg-card p-6">
						<h2 className="font-bold text-lg">
							Coming from another launcher?
						</h2>
						<p className="text-muted-foreground text-sm leading-relaxed">
							The app copies your worlds, packs and mods from
							LeviLauncher, Bedrock Launcher or any folder.
							Nothing changes in the other launcher.
						</p>
						<a
							className="mt-auto inline-flex items-center gap-1.5 self-start font-medium text-sm hover:text-primary hover:underline"
							href="https://github.com/BedrockNexus/app"
							rel="noopener"
							target="_blank"
						>
							<HugeiconsIcon
								aria-hidden
								className="size-4"
								icon={GithubIcon}
							/>
							Source code on GitHub
							<HugeiconsIcon
								aria-hidden
								className="size-3.5"
								icon={ArrowUpRight01Icon}
							/>
						</a>
					</section>
				</div>

				<div className="flex flex-col items-center gap-3 rounded-lg border bg-surface-sunken px-6 py-10 text-center">
					<h2 className="text-balance font-bold text-[clamp(1.4rem,2.4vw,1.75rem)] leading-tight">
						Ready to play?
					</h2>
					<a
						className={buttonVariants({
							variant: 'brand',
							size: 'xl',
						})}
						href={downloadUrl}
					>
						<HugeiconsIcon aria-hidden icon={Download04Icon} />
						Download the app
					</a>
				</div>
			</div>
		</PageShell>
	)
}
