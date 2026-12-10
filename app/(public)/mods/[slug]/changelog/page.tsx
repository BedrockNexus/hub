import {
	type PluginRouteProps,
	redirectToPluginVersions,
} from '@/components/plugins/detail/plugin-routes'

export default function ModChangelogPage(props: PluginRouteProps) {
	return redirectToPluginVersions(props, 'mods')
}
