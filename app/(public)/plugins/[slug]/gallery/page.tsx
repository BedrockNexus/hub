import {
	type PluginRouteProps,
	PluginTabRoute,
} from '@/components/plugins/detail/plugin-routes'

export default function PluginGalleryPage(props: PluginRouteProps) {
	return <PluginTabRoute {...props} kind="plugins" tab="gallery" />
}
