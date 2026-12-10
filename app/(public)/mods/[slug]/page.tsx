import {
	PluginDescriptionRoute,
	type PluginRouteProps,
} from '@/components/plugins/detail/plugin-routes'

export default function ModPage(props: PluginRouteProps) {
	return <PluginDescriptionRoute {...props} kind="mods" />
}
