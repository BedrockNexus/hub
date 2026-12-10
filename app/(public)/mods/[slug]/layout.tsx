import type { ReactNode } from 'react'
import {
	type PluginRouteProps,
	pluginMetadata,
} from '@/components/plugins/detail/plugin-routes'

export function generateMetadata(props: PluginRouteProps) {
	return pluginMetadata(props, 'mods')
}

export default function ModLayout({ children }: { children: ReactNode }) {
	return children
}
