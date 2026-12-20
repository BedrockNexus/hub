'use client'

import { RefreshIcon, UnavailableIcon } from '@hugeicons/core-free-icons'
import { HugeiconsIcon } from '@hugeicons/react'
import { captureException } from '@sentry/nextjs'
import { useEffect } from 'react'
import { Button } from '@/components/ui/button'
import {
	Empty,
	EmptyContent,
	EmptyDescription,
	EmptyHeader,
	EmptyMedia,
	EmptyTitle,
} from '@/components/ui/empty'

/**
 * Error page for the signed-in sections (/account and /dashboard). It takes
 * the page's place and leaves the header and sidebar up. A full reload, not
 * a retry: when the session has ended, the server then sends them to login.
 */
export function WorkspaceError({
	error,
}: {
	error: Error & { digest?: string }
}) {
	useEffect(() => {
		captureException(error)
	}, [error])

	return (
		<Empty className="min-h-105 border">
			<EmptyHeader>
				<EmptyMedia variant="icon">
					<HugeiconsIcon className="size-5" icon={UnavailableIcon} />
				</EmptyMedia>
				<EmptyTitle>This page could not finish loading</EmptyTitle>
				<EmptyDescription>
					Reload to try again. If you were signed out, you’ll be asked
					to sign in.
				</EmptyDescription>
			</EmptyHeader>
			<EmptyContent className="flex-row justify-center">
				<Button onClick={() => window.location.reload()}>
					<HugeiconsIcon className="size-4" icon={RefreshIcon} />
					Reload
				</Button>
			</EmptyContent>
		</Empty>
	)
}
