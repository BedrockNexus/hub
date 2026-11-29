import {
	LockKeyIcon,
	Notification03Icon,
	SecurityCheckIcon,
	SmartPhone01Icon,
	UserCircleIcon,
	UserShield01Icon,
} from '@hugeicons/core-free-icons'

/**
 * The settings pages under /account/settings, in sidebar order. The settings
 * layout takes each page's title and description from here.
 */
export const ACCOUNT_SETTINGS: {
	title: string
	url: string
	icon: typeof UserCircleIcon
	description: string
	/** The page draws its own title (the profile form does). */
	ownHeader?: boolean
}[] = [
	{
		title: 'Profile',
		url: '/account/settings/profile',
		icon: UserCircleIcon,
		description: 'Your picture, name and bio, as others see them.',
		ownHeader: true,
	},
	{
		title: 'Account & security',
		url: '/account/settings/account',
		icon: SecurityCheckIcon,
		description:
			'Email, password, two-step login, and deleting your account.',
	},
	{
		title: 'Sign-in methods',
		url: '/account/settings/sign-in-methods',
		icon: LockKeyIcon,
		description:
			'Other accounts linked to this one that you can log in with.',
	},
	{
		title: 'Devices',
		url: '/account/settings/devices',
		icon: SmartPhone01Icon,
		description:
			'Where you are signed in, including the BedrockNexus app. Sign out anywhere you no longer use.',
	},
	{
		title: 'Notification settings',
		url: '/account/settings/notifications',
		icon: Notification03Icon,
		description: 'What you are told about, and how often by email.',
	},
	{
		title: 'Privacy',
		url: '/account/settings/privacy',
		icon: UserShield01Icon,
		description: 'What friends can see, and who can reach you.',
	},
]
