import {
	PluginDescriptionRoute,
	type PluginRouteProps,
} from '@/components/plugins/detail/plugin-routes'

export default function PluginPage(props: PluginRouteProps) {
	return <PluginDescriptionRoute {...props} kind="plugins" />
}
