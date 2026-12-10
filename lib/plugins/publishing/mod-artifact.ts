import { unzipSync } from 'fflate'

import { ArtifactError, MAX_PLUGIN_FILE_BYTES } from './artifact'

/** Where a LeviLamina mod build runs: the game (client) or the server (BDS). */
export type ModTarget = 'client' | 'server'
export const MOD_TARGETS: readonly ModTarget[] = ['client', 'server']

export interface ModManifest {
	name: string
	version: string
	entry: string
}

export interface ModFile {
	target: ModTarget
	fileName: string
	data: Uint8Array
	manifest: ModManifest
}

const MAX_MANIFEST_BYTES = 64 * 1024
const TARGET_SUFFIX = /-(client|server)\.zip$/i

function isSafeEntryPath(name: string) {
	return (
		!(
			name.startsWith('/') ||
			name.includes('\\') ||
			/^[A-Za-z]:/.test(name)
		) && name.split('/').every((part) => part !== '..')
	)
}

function readManifest(target: ModTarget, data: Uint8Array): ModManifest {
	const names = new Set<string>()
	let manifestBytes: Uint8Array | undefined
	try {
		// Only manifest.json is inflated; the rest is listed by name, so a
		// large or hostile file inside the mod is never decompressed here.
		const entries = unzipSync(data, {
			filter: (file) => {
				if (file.name.endsWith('/')) {
					return false
				}
				if (!isSafeEntryPath(file.name)) {
					throw new ArtifactError(
						`The ${target} ZIP has an unsafe file path: ${file.name}`,
					)
				}
				names.add(file.name)
				return (
					file.name === 'manifest.json' &&
					file.originalSize <= MAX_MANIFEST_BYTES
				)
			},
		})
		manifestBytes = entries['manifest.json']
	} catch (error) {
		if (error instanceof ArtifactError) {
			throw error
		}
		throw new ArtifactError(`The ${target} build is not a valid ZIP file.`)
	}
	if (!names.has('manifest.json')) {
		throw new ArtifactError(
			`The ${target} ZIP must have manifest.json at its root.`,
		)
	}
	if (!manifestBytes) {
		throw new ArtifactError(`The ${target} manifest.json is too large.`)
	}

	let manifest: Record<string, unknown>
	try {
		const parsed: unknown = JSON.parse(
			new TextDecoder().decode(manifestBytes),
		)
		if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) {
			throw new Error('not an object')
		}
		manifest = parsed as Record<string, unknown>
	} catch {
		throw new ArtifactError(
			`The ${target} manifest.json is not valid JSON.`,
		)
	}

	const { name, version, entry, type, platform } = manifest
	if (typeof name !== 'string' || name.trim() === '') {
		throw new ArtifactError(`The ${target} manifest.json has no name.`)
	}
	if (typeof version !== 'string' || version.trim() === '') {
		throw new ArtifactError(`The ${target} manifest.json has no version.`)
	}
	if (type !== 'native') {
		throw new ArtifactError(
			`The ${target} manifest.json must have "type": "native".`,
		)
	}
	if (
		typeof entry !== 'string' ||
		!/^[^/\\]+\.dll$/i.test(entry) ||
		!names.has(entry)
	) {
		throw new ArtifactError(
			`The ${target} manifest.json "entry" must name a DLL at the root of the ZIP.`,
		)
	}
	if (platform !== undefined && platform !== target) {
		throw new ArtifactError(
			`The ${target} ZIP's manifest.json says "platform": "${String(platform)}". Build it with --target_type=${target}.`,
		)
	}
	return { name: name.trim(), version: version.trim(), entry }
}

/**
 * The game and server ZIPs inside a LeviLamina mod's `plugin-package`
 * artifact: one or two files named `<name>-client.zip` / `<name>-server.zip`,
 * each with LeviLamina's `manifest.json` at its root.
 */
export function extractModFiles(archive: Uint8Array): ModFile[] {
	let entries: Record<string, Uint8Array>
	try {
		entries = unzipSync(archive, {
			filter: (file) => !file.name.endsWith('/'),
		})
	} catch {
		throw new ArtifactError('The build artifact is not a valid zip file.')
	}
	const files = Object.entries(entries)
	if (files.length === 0 || files.length > 2) {
		throw new ArtifactError(
			`A mod build must contain one or two ZIPs (game and server); it has ${files.length} files.`,
		)
	}
	const total = files.reduce((sum, [, data]) => sum + data.byteLength, 0)
	if (total > MAX_PLUGIN_FILE_BYTES) {
		throw new ArtifactError('The mod files are larger than 50 MB together.')
	}

	const result: ModFile[] = []
	for (const [path, data] of files) {
		const fileName = path.split('/').pop() ?? path
		const target = TARGET_SUFFIX.exec(fileName)?.[1]?.toLowerCase() as
			| ModTarget
			| undefined
		if (!target) {
			throw new ArtifactError(
				`${fileName} must end in -client.zip (the game) or -server.zip (the server).`,
			)
		}
		if (result.some((file) => file.target === target)) {
			throw new ArtifactError(
				`The build has more than one ${target} ZIP.`,
			)
		}
		if (data.byteLength === 0) {
			throw new ArtifactError(`The ${target} ZIP is empty.`)
		}
		result.push({
			target,
			fileName,
			data,
			manifest: readManifest(target, data),
		})
	}

	const [first, second] = result
	if (
		first &&
		second &&
		(first.manifest.name !== second.manifest.name ||
			first.manifest.version !== second.manifest.version)
	) {
		throw new ArtifactError(
			'The game and server ZIPs must have the same mod name and version in manifest.json.',
		)
	}
	// Game first: it is the file most players want.
	return result.sort(
		(a, b) => MOD_TARGETS.indexOf(a.target) - MOD_TARGETS.indexOf(b.target),
	)
}

/** A manifest version matches a release version, ignoring a leading "v". */
export function sameModVersion(
	manifestVersion: string,
	releaseVersion: string,
) {
	const clean = (value: string) => value.trim().replace(/^v/i, '')
	return clean(manifestVersion) === clean(releaseVersion)
}
