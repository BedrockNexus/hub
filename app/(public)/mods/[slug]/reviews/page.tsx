import {
	type PluginRouteProps,
	PluginTabRoute,
} from '@/components/plugins/detail/plugin-routes'

export default function ModReviewsPage(props: PluginRouteProps) {
	return <PluginTabRoute {...props} kind="mods" tab="reviews" />
}
