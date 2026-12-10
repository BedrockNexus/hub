import type { PluginContentKind } from '@/lib/plugins/plugin-href'

/**
 * GitHub sends everyone back to one callback URL, so the section the install
 * started from (Plugins or Mods) rides along in a short-lived cookie.
 */
export const GITHUB_RETURN_COOKIE = 'bn_github_return'

export function githubReturnKind(
	value: string | null | undefined,
): PluginContentKind {
	return value === 'mods' ? 'mods' : 'plugins'
}

/** `/dashboard/plugins` or `/dashboard/mods`, plus an optional `?github=` status. */
export function githubReturnPath(kind: PluginContentKind, status?: string) {
	return `/dashboard/${kind}${status ? `?github=${status}` : ''}`
}
