import {
	type PluginRouteProps,
	PluginVersionsRoute,
} from '@/components/plugins/detail/plugin-routes'

export default function ModVersionsPage(props: PluginRouteProps) {
	return <PluginVersionsRoute {...props} kind="mods" />
}
