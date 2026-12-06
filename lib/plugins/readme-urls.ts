import type { RelativeUrlBase } from '@/components/editor/rich-text-viewer'

/**
 * Where relative links and images in a plugin's README and changelogs point:
 * the repository's default branch on GitHub.
 */
export function pluginReadmeUrlBase(repository: {
	fullName: string
	defaultBranch: string
}): RelativeUrlBase {
	const branch = encodeURIComponent(repository.defaultBranch)
	return {
		images: `https://raw.githubusercontent.com/${repository.fullName}/${branch}/`,
		links: `https://github.com/${repository.fullName}/blob/${branch}/`,
	}
}
