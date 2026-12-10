import {
	Download04Icon,
	Home01Icon,
	Package01Icon,
	PaintBrush01Icon,
	PlugSocketIcon,
	PuzzleIcon,
	ServerStack01Icon,
	Wifi01Icon,
} from '@hugeicons/core-free-icons'
import { siteBrand } from './site-brand'

export const siteConfig = {
	name: siteBrand.name,
	description: siteBrand.description,
	url: 'https://bedrocknexus.com',
	githubUrl: 'https://github.com/BedrockNexus/hub',
} as const

export const homeNavigation = {
	href: '/',
	label: 'Home',
	icon: Home01Icon,
} as const

/** The Discover menu in the header: these, plus Plugins and Mods when on. */
export const publicNavigation = [
	{
		href: '/servers',
		label: 'Servers',
		description: 'Bedrock servers with live player counts.',
		icon: ServerStack01Icon,
	},
	{
		href: '/addons',
		label: 'Addons',
		description: 'New mobs, blocks and gameplay for your worlds.',
		icon: Package01Icon,
	},
	{
		href: '/resource-packs',
		label: 'Resource Packs',
		description: 'Textures, sounds and UI for the game.',
		icon: PaintBrush01Icon,
	},
] as const

/** The Tools menu in the header. */
export const toolsNavigation = [
	{
		href: '/tools/server-ping',
		label: 'Server Ping',
		description: 'Check whether a Bedrock server is online.',
		icon: Wifi01Icon,
	},
] as const

/** The desktop launcher's page: its own link in the header, after Discover. */
export const launcherNavigation = {
	href: '/launcher',
	label: 'Launcher',
	icon: Download04Icon,
} as const

/** Shown in navigation only while the Plugins feature is switched on. */
export const pluginsNavigation = {
	href: '/plugins',
	label: 'Plugins',
	description: 'Extend your server software.',
	icon: PlugSocketIcon,
} as const

export const modsNavigation = {
	href: '/mods',
	label: 'Mods',
	description: 'Mods for the game and servers, run by a mod loader.',
	icon: PuzzleIcon,
} as const

export const legalNavigation = [
	{ href: '/privacy', label: 'Privacy Policy' },
	{ href: '/terms', label: 'Terms of Service' },
] as const
