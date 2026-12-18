/**
 * Browser translation (Google Translate in Chrome, for example) swaps the
 * page's text nodes for <font> elements. React still holds the original nodes,
 * so its next removeChild or insertBefore throws and takes the page down
 * (https://github.com/facebook/react/issues/11538).
 *
 * These versions behave exactly like the browser's own, except where the
 * browser would throw because a node is no longer a child of this parent.
 */

type ChildMethods = Pick<Node, 'insertBefore' | 'removeChild'>

const GUARDED = Symbol.for('bedrocknexus.translated-page-guard')

/** The translation's <font> directly under `parent` that now holds `node`. */
function translatedWrapper(parent: Node, node: Node): Node | null {
	let current = node.parentNode
	while (current?.nodeName === 'FONT') {
		if (current.parentNode === parent) {
			return current
		}
		current = current.parentNode
	}
	return null
}

export function guardAgainstTranslatedPages(prototype: ChildMethods) {
	const target = prototype as ChildMethods & { [GUARDED]?: true }
	if (target[GUARDED]) {
		return
	}
	target[GUARDED] = true
	const { insertBefore, removeChild } = prototype

	prototype.removeChild = function <T extends Node>(this: Node, child: T): T {
		if (!child || child.parentNode === this) {
			return removeChild.call(this, child) as T
		}
		const wrapper = translatedWrapper(this, child)
		if (wrapper) {
			removeChild.call(this, wrapper)
		}
		// Otherwise translation already took the node out of the page.
		return child
	}

	prototype.insertBefore = function <T extends Node>(
		this: Node,
		node: T,
		reference: Node | null,
	): T {
		if (!reference || reference.parentNode === this) {
			return insertBefore.call(this, node, reference) as T
		}
		// With the reference gone, the end of the parent keeps the new content
		// on the page, even if it is out of order.
		return insertBefore.call(
			this,
			node,
			translatedWrapper(this, reference),
		) as T
	}
}
