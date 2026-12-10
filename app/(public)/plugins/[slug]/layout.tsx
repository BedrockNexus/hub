import type { ReactNode } from 'react'
import {
	type PluginRouteProps,
	pluginMetadata,
} from '@/components/plugins/detail/plugin-routes'

export function generateMetadata(props: PluginRouteProps) {
	return pluginMetadata(props, 'plugins')
}

export default function PluginLayout({ children }: { children: ReactNode }) {
	return children
}
