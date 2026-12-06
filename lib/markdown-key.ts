import type { RelativeUrlBase } from '@/components/editor/rich-text-viewer'

const MOD_A = 1_000_000_007
const MOD_B = 998_244_353

/**
 * A short key for one piece of Markdown and the URLs it resolves against.
 * The server renders Markdown ahead of time under this key (see
 * lib/rendered-markdown.tsx); the browser looks its live copy up by the same
 * key, so content that changed since the server rendered it is never shown
 * stale. Two polynomial hashes plus the length: not cryptographic, but
 * collisions are vanishingly rare for the few entries on one page.
 */
export function markdownKey(
	content: string,
	relativeUrlBase?: RelativeUrlBase,
): string {
	const input = relativeUrlBase
		? `${relativeUrlBase.images}\n${relativeUrlBase.links}\n${content}`
		: content
	let a = 0
	let b = 0
	for (let i = 0; i < input.length; i++) {
		const code = input.charCodeAt(i)
		a = (a * 131 + code) % MOD_A
		b = (b * 137 + code) % MOD_B
	}
	return `${a.toString(36)}${b.toString(36)}${input.length.toString(36)}`
}
