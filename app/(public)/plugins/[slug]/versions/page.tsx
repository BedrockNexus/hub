import {
	type PluginRouteProps,
	PluginVersionsRoute,
} from '@/components/plugins/detail/plugin-routes'

export default function PluginVersionsPage(props: PluginRouteProps) {
	return <PluginVersionsRoute {...props} kind="plugins" />
}
