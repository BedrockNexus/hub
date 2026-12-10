import {
	type PluginRouteProps,
	PluginTabRoute,
} from '@/components/plugins/detail/plugin-routes'

export default function PluginReviewsPage(props: PluginRouteProps) {
	return <PluginTabRoute {...props} kind="plugins" tab="reviews" />
}
