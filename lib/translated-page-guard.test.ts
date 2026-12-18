import { beforeEach, describe, expect, it } from 'bun:test'
import { guardAgainstTranslatedPages } from './translated-page-guard'

/** Just enough of a DOM node to throw where a browser would. */
function createNodeClass() {
	class FakeNode {
		parentNode: FakeNode | null = null
		childNodes: FakeNode[] = []
		readonly nodeName: string

		constructor(nodeName: string) {
			this.nodeName = nodeName
		}

		removeChild(child: FakeNode) {
			const index = this.childNodes.indexOf(child)
			if (index < 0) {
				throw new Error('NotFoundError')
			}
			this.childNodes.splice(index, 1)
			child.parentNode = null
			return child
		}

		insertBefore(node: FakeNode, reference: FakeNode | null) {
			if (reference && !this.childNodes.includes(reference)) {
				throw new Error('NotFoundError')
			}
			node.parentNode?.removeChild(node)
			const index = reference
				? this.childNodes.indexOf(reference)
				: this.childNodes.length
			this.childNodes.splice(index, 0, node)
			node.parentNode = this
			return node
		}
	}
	guardAgainstTranslatedPages(FakeNode.prototype as unknown as Node)
	return FakeNode
}

describe('guardAgainstTranslatedPages', () => {
	let FakeNode: ReturnType<typeof createNodeClass>
	const build = (name: string, ...children: string[]) => {
		const parent = new FakeNode(name)
		const nodes = children.map((child) =>
			parent.insertBefore(new FakeNode(child), null),
		)
		return { parent, nodes }
	}
	const names = (node: { childNodes: { nodeName: string }[] }) =>
		node.childNodes.map((child) => child.nodeName)

	beforeEach(() => {
		FakeNode = createNodeClass()
	})

	it('leaves normal changes alone', () => {
		const { parent, nodes } = build('DIV', 'A', 'B')
		parent.insertBefore(new FakeNode('C'), nodes[1])
		expect(names(parent)).toEqual(['A', 'C', 'B'])
		parent.removeChild(nodes[0])
		expect(names(parent)).toEqual(['C', 'B'])
	})

	it('removes the translation that wraps a removed node', () => {
		const { parent, nodes } = build('DIV', '#text', 'B')
		const outer = new FakeNode('FONT')
		const inner = new FakeNode('FONT')
		parent.insertBefore(outer, nodes[0])
		outer.insertBefore(inner, null)
		inner.insertBefore(nodes[0], null)
		expect(parent.removeChild(nodes[0])).toBe(nodes[0])
		expect(names(parent)).toEqual(['B'])
	})

	it('inserts before the translation that wraps the reference', () => {
		const { parent, nodes } = build('DIV', '#text', 'B')
		const font = new FakeNode('FONT')
		parent.insertBefore(font, nodes[0])
		font.insertBefore(nodes[0], null)
		parent.insertBefore(new FakeNode('NEW'), nodes[0])
		expect(names(parent)).toEqual(['NEW', 'FONT', 'B'])
	})

	it('keeps going when translation took the node out of the page', () => {
		const { parent, nodes } = build('DIV', '#text', 'B')
		parent.removeChild(nodes[0])
		expect(parent.removeChild(nodes[0])).toBe(nodes[0])
		parent.insertBefore(new FakeNode('NEW'), nodes[0])
		expect(names(parent)).toEqual(['B', 'NEW'])
	})

	it('never removes an element that is not a translation', () => {
		const { parent, nodes } = build('DIV', 'SECTION')
		const child = nodes[0].insertBefore(new FakeNode('A'), null)
		parent.removeChild(child)
		expect(names(parent)).toEqual(['SECTION'])
		expect(names(nodes[0])).toEqual(['A'])
	})
})
