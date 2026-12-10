import { type NextRequest, NextResponse } from 'next/server'

import { api } from '@/convex/_generated/api'
import { logEvent } from '@/convex/lib/redact'
import { fetchAuthAction, isAuthenticated } from '@/lib/auth-server'
import { githubConnectFailureStatus } from '@/lib/plugins/github-connect-status'
import {
	GITHUB_RETURN_COOKIE,
	githubReturnKind,
	githubReturnPath,
} from '@/lib/plugins/github-return'
import { absoluteUrl } from '@/lib/seo'

export async function GET(request: NextRequest) {
	const url = new URL(request.url)
	const kind = githubReturnKind(
		request.cookies.get(GITHUB_RETURN_COOKIE)?.value,
	)
	const code = url.searchParams.get('code')
	const state = url.searchParams.get('state')
	const installationIdValue = url.searchParams.get('installation_id')
	const installationId = Number(installationIdValue)

	if (!(await isAuthenticated())) {
		return NextResponse.redirect(
			new URL(absoluteUrl(`/login?redirectTo=/dashboard/${kind}/new`)),
		)
	}

	if (
		!(
			code &&
			state &&
			installationIdValue &&
			Number.isSafeInteger(installationId)
		) ||
		installationId <= 0
	) {
		return NextResponse.redirect(
			new URL(absoluteUrl(githubReturnPath(kind, 'invalid-callback'))),
		)
	}

	try {
		const result = await fetchAuthAction(
			api.functions.plugins.github.actions.completeInstallation,
			{
				code,
				state,
				installationId,
			},
		)
		const destination = new URL(absoluteUrl(githubReturnPath(kind)))
		destination.searchParams.set('github', 'connected')
		destination.searchParams.set('account', result.accountLogin)
		return NextResponse.redirect(destination)
	} catch (error) {
		const status = githubConnectFailureStatus(error, 'connection-failed')
		if (status !== 'processing') {
			logEvent('error', 'github_install_callback_failed', { error })
		}
		return NextResponse.redirect(
			new URL(absoluteUrl(githubReturnPath(kind, status))),
		)
	}
}
