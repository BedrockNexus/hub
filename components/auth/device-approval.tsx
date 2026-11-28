'use client'

import Link from 'next/link'
import { usePathname, useRouter, useSearchParams } from 'next/navigation'
import { type FormEvent, useEffect, useState } from 'react'
import { Button } from '@/components/ui/button'
import {
	Card,
	CardContent,
	CardDescription,
	CardHeader,
	CardTitle,
} from '@/components/ui/card'
import { Input } from '@/components/ui/input'
import { Spinner } from '@/components/ui/spinner'
import { authClient } from '@/lib/auth-client'

/**
 * Approving a sign-in from the BedrockNexus desktop app (OAuth device
 * authorization, convex/auth.ts). The app shows a code and opens this page
 * with it; the person checks the code matches, then approves or denies.
 *
 * Checking the code while logged in ties it to this account (GET /device),
 * so only this account can approve it, and the app is signed in as them.
 */

type State =
	| { status: 'checking' }
	| { status: 'confirm' }
	| { status: 'working' }
	| { status: 'approved' }
	| { status: 'denied' }
	| { status: 'error'; message: string }

const CODE_LENGTH = 8

/** Uppercase letters and digits only, the way the Hub stores codes. */
function normalizeCode(value: string) {
	return value.toUpperCase().replace(/[^A-Z0-9]/g, '')
}

function formatCode(code: string) {
	return code.length === CODE_LENGTH
		? `${code.slice(0, 4)}-${code.slice(4)}`
		: code
}

function errorMessage(error: unknown) {
	const { error: code, error_description: description } = (error ?? {}) as {
		error?: string
		error_description?: string
	}
	if (code === 'expired_token') {
		return 'This code has expired. Start signing in again in the app.'
	}
	if (code === 'invalid_request' || code === 'access_denied') {
		return (
			description ??
			'This code is not valid. Check it matches the one in the app.'
		)
	}
	return 'Something went wrong. Try again in a moment.'
}

const TITLES: Record<State['status'], string> = {
	checking: 'Sign in to the BedrockNexus app?',
	confirm: 'Sign in to the BedrockNexus app?',
	working: 'Sign in to the BedrockNexus app?',
	approved: 'The app is signed in',
	denied: 'Sign-in denied',
	error: 'This code did not work',
}

export function DeviceApproval() {
	const searchParams = useSearchParams()
	const code = normalizeCode(searchParams.get('user_code') ?? '')
	// A new code starts over, so no state carries across codes.
	return <DeviceFlow code={code} key={code} />
}

function DeviceFlow({ code }: { code: string }) {
	const router = useRouter()
	const pathname = usePathname()
	const { data: session, isPending: sessionPending } = authClient.useSession()
	const userId = session?.user.id

	const [state, setState] = useState<State>({ status: 'checking' })
	const [draft, setDraft] = useState('')

	useEffect(() => {
		if (!(code && userId)) {
			return
		}
		let cancelled = false
		authClient
			.$fetch<{ status: 'pending' | 'approved' | 'denied' }>('/device', {
				method: 'GET',
				query: { user_code: code },
			})
			.then(({ data, error }) => {
				if (cancelled) {
					return
				}
				if (error || !data) {
					setState({ status: 'error', message: errorMessage(error) })
				} else if (data.status === 'pending') {
					setState({ status: 'confirm' })
				} else {
					setState({
						status: 'error',
						message: 'This code has already been used.',
					})
				}
			})
			.catch(() => {
				if (!cancelled) {
					setState({
						status: 'error',
						message:
							'We could not reach the server. Check your connection.',
					})
				}
			})
		return () => {
			cancelled = true
		}
	}, [code, userId])

	const decide = async (approve: boolean) => {
		setState({ status: 'working' })
		try {
			const { error } = await authClient.$fetch(
				approve ? '/device/approve' : '/device/deny',
				{ method: 'POST', body: { userCode: code } },
			)
			if (error) {
				setState({ status: 'error', message: errorMessage(error) })
				return
			}
			setState({ status: approve ? 'approved' : 'denied' })
		} catch {
			setState({
				status: 'error',
				message:
					'We could not reach the server. Check your connection.',
			})
		}
	}

	const submitCode = (event: FormEvent) => {
		event.preventDefault()
		const entered = normalizeCode(draft)
		if (entered.length !== CODE_LENGTH) {
			return
		}
		router.replace(`${pathname}?user_code=${entered}`)
	}

	if (!code) {
		return (
			<Card className="w-full max-w-sm">
				<CardHeader>
					<CardTitle className="font-semibold text-xl">
						Sign in to the app
					</CardTitle>
					<CardDescription>
						Enter the code shown in the BedrockNexus app.
					</CardDescription>
				</CardHeader>
				<CardContent>
					<form className="flex flex-col gap-4" onSubmit={submitCode}>
						<Input
							aria-label="Code"
							autoCapitalize="characters"
							autoComplete="off"
							autoFocus
							className="text-center font-mono text-lg uppercase tracking-widest"
							maxLength={9}
							onChange={(event) => setDraft(event.target.value)}
							placeholder="ABCD-2345"
							spellCheck={false}
							value={draft}
						/>
						<Button
							disabled={
								normalizeCode(draft).length !== CODE_LENGTH
							}
							type="submit"
						>
							Continue
						</Button>
					</form>
				</CardContent>
			</Card>
		)
	}

	if (sessionPending) {
		return <Spinner className="size-5" />
	}

	if (!session) {
		const back = `${pathname}?user_code=${code}`
		return (
			<Card className="w-full max-w-sm">
				<CardHeader>
					<CardTitle className="font-semibold text-xl">
						Log in to continue
					</CardTitle>
					<CardDescription>
						Log in to BedrockNexus to sign in to the app with code{' '}
						<span className="font-mono text-foreground">
							{formatCode(code)}
						</span>
						.
					</CardDescription>
				</CardHeader>
				<CardContent>
					<Button
						className="w-full"
						nativeButton={false}
						render={
							<Link
								href={`/login?redirectTo=${encodeURIComponent(back)}`}
							/>
						}
					>
						Log in
					</Button>
				</CardContent>
			</Card>
		)
	}

	return (
		<Card className="w-full max-w-sm">
			<CardHeader>
				<CardTitle className="font-semibold text-xl">
					{TITLES[state.status]}
				</CardTitle>
				{(state.status === 'confirm' || state.status === 'working') && (
					<CardDescription>
						The app will be signed in as{' '}
						<span className="text-foreground">
							{session.user.name}
						</span>
						. Only continue if you started this in the app and it
						shows the same code.
					</CardDescription>
				)}
			</CardHeader>
			<CardContent className="flex flex-col gap-4">
				{state.status === 'checking' && (
					<p
						className="flex items-center gap-2 text-muted-foreground text-sm"
						role="status"
					>
						<Spinner />
						Checking the code.
					</p>
				)}

				{(state.status === 'confirm' || state.status === 'working') && (
					<>
						<p className="rounded-lg border bg-muted/40 py-3 text-center font-mono text-2xl tracking-widest">
							{formatCode(code)}
						</p>
						<div className="flex gap-2">
							<Button
								className="flex-1"
								disabled={state.status === 'working'}
								onClick={() => decide(false)}
								variant="outline"
							>
								Deny
							</Button>
							<Button
								className="flex-1"
								disabled={state.status === 'working'}
								onClick={() => decide(true)}
							>
								{state.status === 'working' && <Spinner />}
								Approve
							</Button>
						</div>
					</>
				)}

				{state.status === 'approved' && (
					<p className="text-muted-foreground text-sm" role="status">
						You can close this page and go back to the app.
					</p>
				)}

				{state.status === 'denied' && (
					<p className="text-muted-foreground text-sm" role="status">
						The app was not signed in. If you did not start this,
						you can ignore it.
					</p>
				)}

				{state.status === 'error' && (
					<>
						<p
							className="text-muted-foreground text-sm"
							role="alert"
						>
							{state.message}
						</p>
						<Button
							nativeButton={false}
							render={<Link href={pathname} />}
							variant="outline"
						>
							Enter a different code
						</Button>
					</>
				)}
			</CardContent>
		</Card>
	)
}
