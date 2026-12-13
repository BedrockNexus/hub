/**
 * Links that open the BedrockNexus app (`bedrocknexus://`). The app only ever
 * opens a page or asks; installing and joining still take a click there.
 */

/** Off until a launcher release that understands the links is out. */
export const APP_LINKS_ENABLED = process.env.NEXT_PUBLIC_APP_LINKS === '1'

export type AppLinkSection = 'addons' | 'resource-packs' | 'mods' | 'servers'

// What the app accepts; anything else there reads as an unknown link.
const ID = /^[A-Za-z0-9_-]{1,64}$/
const VERSION = /^[A-Za-z0-9._+-]{1,64}$/

export const OPEN_APP_LINK = 'bedrocknexus://open'

/** Null when the app wouldn't accept the id or version. */
export function appLink(
	section: AppLinkSection,
	id: string,
	action?: 'install' | 'join',
	version?: string,
) {
	if (!ID.test(id) || (version !== undefined && !VERSION.test(version))) {
		return null
	}
	const path = `bedrocknexus://${section}/${id}${action ? `/${action}` : ''}`
	return version === undefined
		? path
		: `${path}?version=${encodeURIComponent(version)}`
}
