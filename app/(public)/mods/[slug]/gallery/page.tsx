import {
	type PluginRouteProps,
	PluginTabRoute,
} from '@/components/plugins/detail/plugin-routes'

export default function ModGalleryPage(props: PluginRouteProps) {
	return <PluginTabRoute {...props} kind="mods" tab="gallery" />
}
