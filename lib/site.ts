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

export const publicNavigation = [
	{
		href: '/servers',
		label: 'Servers',
		icon: ServerStack01Icon,
	},
	{
		href: '/addons',
		label: 'Addons',
		icon: Package01Icon,
	},
	{
		href: '/resource-packs',
		label: 'Resource Packs',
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
	{
		href: '/download',
		label: 'Desktop app',
		description: 'Install versions, addons and packs in one click.',
		icon: Download04Icon,
	},
] as const

/** Shown in navigation only while the Plugins feature is switched on. */
export const pluginsNavigation = {
	href: '/plugins',
	label: 'Plugins',
	icon: PlugSocketIcon,
} as const

export const modsNavigation = {
	href: '/mods',
	label: 'Mods',
	icon: PuzzleIcon,
} as const

export const legalNavigation = [
	{ href: '/privacy', label: 'Privacy Policy' },
	{ href: '/terms', label: 'Terms of Service' },
] as const
