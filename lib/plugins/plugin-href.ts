/**
 * Plugins and LeviLamina mods share one table and one publishing pipeline.
 * What decides which section an entry belongs to is its server software
 * (`serverSoftware.contentKind`): mods live under /mods, everything else under
 * /plugins. Used by both the site and Convex, so it imports nothing.
 */
export type PluginContentKind = 'plugins' | 'mods'

/** Software without a kind predates mods and is plugin software. */
export function softwareContentKind(software: {
	contentKind?: PluginContentKind
}): PluginContentKind {
	return software.contentKind ?? 'plugins'
}

/** `/plugins` or `/mods`. */
export function pluginSectionPath(kind: PluginContentKind) {
	return kind === 'mods' ? '/mods' : '/plugins'
}

/** Public page of a plugin or mod, plus an optional `/section`. */
export function pluginHref(
	kind: PluginContentKind,
	publicId: string,
	section = '',
) {
	return `${pluginSectionPath(kind)}/${publicId}${section}`
}
