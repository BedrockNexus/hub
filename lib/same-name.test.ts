import { expect, test } from 'bun:test'
import { isSameName } from './same-name'

test('ignores spacing but not capitals when confirming a name', () => {
	expect(isSameName('Cozy  Pack ', ' Cozy Pack')).toBe(true)
	expect(isSameName('Cafe\u0301', 'Café')).toBe(true)
	expect(isSameName('LittleBrother', 'littlebrother')).toBe(false)
	expect(isSameName('LittleBrother', '')).toBe(false)
})
