import { describe, expect, it } from 'bun:test'
import { appLink } from './app-links'

describe('links that open the app', () => {
	it('builds page, install and join links', () => {
		expect(appLink('addons', 'a_1')).toBe('bedrocknexus://addons/a_1')
		expect(appLink('resource-packs', 'rp_1', 'install')).toBe(
			'bedrocknexus://resource-packs/rp_1/install',
		)
		expect(appLink('servers', 'my-server', 'join')).toBe(
			'bedrocknexus://servers/my-server/join',
		)
	})

	it('asks for one release by its version', () => {
		expect(appLink('addons', 'a_1', 'install', '1.2.0+build')).toBe(
			'bedrocknexus://addons/a_1/install?version=1.2.0%2Bbuild',
		)
	})

	it('gives no link for what the app would refuse', () => {
		expect(appLink('addons', 'a/b')).toBeNull()
		expect(appLink('addons', 'a_1', 'install', '1.0 beta')).toBeNull()
	})
})
