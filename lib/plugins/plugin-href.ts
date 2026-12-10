/**
 * Plugins and mods are separate content types that share one table and the
 * GitHub publishing pipeline. A plugin runs on a server software; a mod is
 * loaded by a mod loader (LeviLamina). The listing's `projectType` decides its
 * section: mods live under /mods, plugins under /plugins. Used by both the
 * site and Convex, so it imports nothing.
 */
export type PluginContentKind = 'plugins' | 'mods'
export type PluginProjectType = 'plugin' | 'mod'

/** Listings without a type predate mods and are plugins. */
export function pluginKind(project: {
	projectType?: PluginProjectType
}): PluginContentKind {
	return project.projectType === 'mod' ? 'mods' : 'plugins'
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

/** A plugin's or mod's settings in the dashboard, plus an optional `/section`. */
export function pluginDashboardHref(
	kind: PluginContentKind,
	dashboardId: string,
	section = '',
) {
	return `/dashboard/${kind}/${dashboardId}${section}`
}
