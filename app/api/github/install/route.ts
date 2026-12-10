import { type NextRequest, NextResponse } from 'next/server'

import { api } from '@/convex/_generated/api'
import {
	fetchAuthAction,
	fetchAuthQuery,
	isAuthenticated,
} from '@/lib/auth-server'
import { githubConnectFailureStatus } from '@/lib/plugins/github-connect-status'
import {
	GITHUB_RETURN_COOKIE,
	githubReturnKind,
	githubReturnPath,
} from '@/lib/plugins/github-return'
import { absoluteUrl } from '@/lib/seo'

export async function GET(request: NextRequest) {
	// `?for=mods` when started from the Mods section.
	const kind = githubReturnKind(request.nextUrl.searchParams.get('for'))
	if (!(await isAuthenticated())) {
		return NextResponse.redirect(
			new URL(absoluteUrl(`/login?redirectTo=/dashboard/${kind}/new`)),
		)
	}

	try {
		const organizationSlug = new URL(request.url).searchParams.get(
			'organization',
		)
		// Throws unless the caller manages the organization.
		const organizationId = organizationSlug
			? await fetchAuthQuery(
					api.functions.plugins.organizations.getManagedIdBySlug,
					{ slug: organizationSlug },
				)
			: undefined
		if (organizationSlug && !organizationId) {
			return NextResponse.redirect(
				new URL(
					absoluteUrl(
						'/dashboard/organizations?github=organization-not-found',
					),
				),
			)
		}
		const { url } = await fetchAuthAction(
			api.functions.plugins.github.actions.createInstallUrl,
			{
				...(organizationId ? { organizationId } : {}),
			},
		)
		const response = NextResponse.redirect(url)
		response.cookies.set(GITHUB_RETURN_COOKIE, kind, {
			httpOnly: true,
			maxAge: 60 * 60,
			path: '/api/github',
			sameSite: 'lax',
			secure: process.env.NODE_ENV === 'production',
		})
		return response
	} catch (error) {
		return NextResponse.redirect(
			new URL(
				absoluteUrl(
					githubReturnPath(
						kind,
						githubConnectFailureStatus(error, 'install-failed'),
					),
				),
			),
		)
	}
}
