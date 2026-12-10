import {
	PluginReleaseRoute,
	type PluginReleaseRouteProps,
	pluginReleaseMetadata,
} from '@/components/plugins/detail/plugin-routes'

export function generateMetadata(props: PluginReleaseRouteProps) {
	return pluginReleaseMetadata(props, 'plugins')
}

export default function PluginReleasePage(props: PluginReleaseRouteProps) {
	return <PluginReleaseRoute {...props} kind="plugins" />
}
