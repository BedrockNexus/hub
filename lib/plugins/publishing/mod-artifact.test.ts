import { zipSync } from 'fflate'
import { describe, expect, it } from 'vitest'

import { extractModFiles, sameModVersion } from './mod-artifact'

const bytes = (text: string) => new TextEncoder().encode(text)

function modZip(
	manifest: Record<string, unknown> | string,
	files: Record<string, string> = { 'my-mod.dll': 'MZ' },
) {
	return zipSync({
		'manifest.json': bytes(
			typeof manifest === 'string' ? manifest : JSON.stringify(manifest),
		),
		...Object.fromEntries(
			Object.entries(files).map(([name, text]) => [name, bytes(text)]),
		),
	})
}

const manifest = (platform: string, extra: Record<string, unknown> = {}) => ({
	name: 'my-mod',
	entry: 'my-mod.dll',
	version: '1.2.0',
	type: 'native',
	platform,
	...extra,
})

describe('mod artifacts', () => {
	it('returns the game and server ZIPs, game first', () => {
		const files = extractModFiles(
			zipSync({
				'MyMod-server.zip': modZip(manifest('server')),
				'MyMod-client.zip': modZip(manifest('client')),
			}),
		)
		expect(files.map((file) => [file.target, file.fileName])).toEqual([
			['client', 'MyMod-client.zip'],
			['server', 'MyMod-server.zip'],
		])
		expect(files[0]?.manifest).toEqual({
			name: 'my-mod',
			version: '1.2.0',
			entry: 'my-mod.dll',
		})
	})

	it('accepts a mod built for one target only', () => {
		const files = extractModFiles(
			zipSync({ 'MyMod-server.zip': modZip(manifest('server')) }),
		)
		expect(files.map((file) => file.target)).toEqual(['server'])
	})

	it('refuses files that are not named per target', () => {
		expect(() =>
			extractModFiles(
				zipSync({ 'MyMod.zip': modZip(manifest('client')) }),
			),
		).toThrow('-client.zip')
		expect(() =>
			extractModFiles(
				zipSync({
					'a-client.zip': modZip(manifest('client')),
					'b-client.zip': modZip(manifest('client')),
				}),
			),
		).toThrow('more than one client')
		expect(() => extractModFiles(zipSync({}))).toThrow('one or two')
	})

	it('checks manifest.json and the entry DLL', () => {
		const one = (zip: Uint8Array) =>
			extractModFiles(zipSync({ 'MyMod-client.zip': zip }))
		expect(() => one(zipSync({ 'my-mod.dll': bytes('MZ') }))).toThrow(
			'manifest.json at its root',
		)
		expect(() => one(modZip('{not json'))).toThrow('not valid JSON')
		expect(() =>
			one(modZip(manifest('client', { type: 'script' }))),
		).toThrow('"type": "native"')
		expect(() =>
			one(modZip(manifest('client'), { 'other.dll': 'MZ' })),
		).toThrow('"entry" must name a DLL')
		expect(() =>
			one(modZip(manifest('client', { entry: '../my-mod.dll' }))),
		).toThrow('"entry" must name a DLL')
		expect(() => one(modZip(manifest('server')))).toThrow(
			'--target_type=client',
		)
		expect(() => one(bytes('not a zip'))).toThrow('not a valid ZIP')
	})

	it('refuses unsafe paths inside a mod ZIP', () => {
		expect(() =>
			extractModFiles(
				zipSync({
					'MyMod-client.zip': modZip(manifest('client'), {
						'my-mod.dll': 'MZ',
						'../evil.dll': 'MZ',
					}),
				}),
			),
		).toThrow('unsafe file path')
	})

	it('requires the same name and version on both targets', () => {
		expect(() =>
			extractModFiles(
				zipSync({
					'MyMod-client.zip': modZip(manifest('client')),
					'MyMod-server.zip': modZip(
						manifest('server', { version: '1.3.0' }),
					),
				}),
			),
		).toThrow('same mod name and version')
	})

	it('compares versions with or without a leading v', () => {
		expect(sameModVersion('1.2.0', 'v1.2.0')).toBe(true)
		expect(sameModVersion('0.0.0', '1.2.0')).toBe(false)
	})
})
