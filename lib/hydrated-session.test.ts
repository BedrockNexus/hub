import { expect, test } from 'bun:test'
import { createElement } from 'react'
import { renderToString } from 'react-dom/server'
import { hydratedSession } from './hydrated-session'

function renderWith(session: {
	data: { name: string } | null
	error: null
	isPending: boolean
}) {
	const useSession = hydratedSession(() => session)
	function Account() {
		const { data, isPending } = useSession()
		return createElement(
			'p',
			null,
			isPending ? 'loading' : (data?.name ?? 'signed out'),
		)
	}
	return renderToString(createElement(Account))
}

// renderToString reads the same server snapshot React hydrates with.
test('hydrates as pending even when the session has already arrived', () => {
	const pending = renderWith({ data: null, error: null, isPending: true })
	const signedOut = renderWith({ data: null, error: null, isPending: false })
	const signedIn = renderWith({
		data: { name: 'Steve' },
		error: null,
		isPending: false,
	})
	expect(pending).toBe('<p>loading</p>')
	expect(signedOut).toBe(pending)
	expect(signedIn).toBe(pending)
})
