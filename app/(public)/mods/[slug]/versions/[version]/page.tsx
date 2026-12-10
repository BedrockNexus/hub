import {
	PluginReleaseRoute,
	type PluginReleaseRouteProps,
	pluginReleaseMetadata,
} from '@/components/plugins/detail/plugin-routes'

export function generateMetadata(props: PluginReleaseRouteProps) {
	return pluginReleaseMetadata(props, 'mods')
}

export default function ModReleasePage(props: PluginReleaseRouteProps) {
	return <PluginReleaseRoute {...props} kind="mods" />
}
