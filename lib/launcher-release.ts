import 'server-only'

const REPOSITORY = 'BedrockNexus/app'

/** Where every launcher release lives; also the fallback download link. */
export const LAUNCHER_RELEASES_URL = `https://github.com/${REPOSITORY}/releases`

const TAG_PREFIX = /^v/

export interface LauncherRelease {
	version: string
	publishedAt: string
	/** The release's own page on GitHub. */
	url: string
	windows: { url: string; sizeBytes: number } | null
}

interface GitHubRelease {
	tag_name: string
	published_at: string
	html_url: string
	assets: Array<{
		name: string
		size: number
		browser_download_url: string
	}>
}

/**
 * The newest published launcher release, from GitHub. Cached for ten
 * minutes, so the download page doesn't call GitHub on every visit and a new
 * release shows up soon after it is published. Returns null when GitHub is
 * unreachable; the page then links to the releases list instead.
 */
export async function getLatestLauncherRelease(): Promise<LauncherRelease | null> {
	try {
		const response = await fetch(
			`https://api.github.com/repos/${REPOSITORY}/releases/latest`,
			{
				headers: { Accept: 'application/vnd.github+json' },
				next: { revalidate: 600, tags: ['launcher-release'] },
			},
		)
		if (!response.ok) {
			return null
		}
		const release = (await response.json()) as GitHubRelease
		// The NSIS installer; the release workflow names it *_x64-setup.exe.
		const installer =
			release.assets.find((asset) => asset.name.endsWith('-setup.exe')) ??
			release.assets.find((asset) => asset.name.endsWith('.msi'))
		return {
			version: release.tag_name.replace(TAG_PREFIX, ''),
			publishedAt: release.published_at,
			url: release.html_url,
			windows: installer
				? {
						url: installer.browser_download_url,
						sizeBytes: installer.size,
					}
				: null,
		}
	} catch {
		return null
	}
}
