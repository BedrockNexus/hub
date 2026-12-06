import { describe, expect, it } from 'vitest'
import { markdownKey } from '@/lib/markdown-key'

describe('markdownKey', () => {
	it('is stable for the same content', () => {
		expect(markdownKey('# Hello\n\nWorld')).toBe(
			markdownKey('# Hello\n\nWorld'),
		)
	})

	it('changes when the content changes, even by one character', () => {
		expect(markdownKey('# Hello\n\nWorld')).not.toBe(
			markdownKey('# Hello\n\nWorld!'),
		)
		expect(markdownKey('ab')).not.toBe(markdownKey('ba'))
	})

	it('depends on where relative URLs resolve', () => {
		const content = '![demo](images/demo.png)'
		const main = {
			images: 'https://raw.githubusercontent.com/a/b/main/',
			links: 'https://github.com/a/b/blob/main/',
		}
		const dev = {
			images: 'https://raw.githubusercontent.com/a/b/dev/',
			links: 'https://github.com/a/b/blob/dev/',
		}
		expect(markdownKey(content, main)).not.toBe(markdownKey(content, dev))
		expect(markdownKey(content, main)).not.toBe(markdownKey(content))
	})

	it('handles long content without losing precision', () => {
		const long = 'x'.repeat(200_000)
		expect(markdownKey(long)).toBe(markdownKey(long))
		expect(markdownKey(long)).not.toBe(markdownKey(`${long}y`))
	})
})
