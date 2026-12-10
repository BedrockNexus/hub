import {
	type PluginRouteProps,
	redirectToPluginVersions,
} from '@/components/plugins/detail/plugin-routes'

export default function PluginChangelogPage(props: PluginRouteProps) {
	return redirectToPluginVersions(props, 'plugins')
}
