'use client'

import { captureException } from '@sentry/nextjs'
import NextError from 'next/error'
import { useEffect } from 'react'

/** Render errors anywhere in the App Router, reported to Sentry. */
export default function GlobalError({
	error,
}: {
	error: Error & { digest?: string }
}) {
	useEffect(() => {
		captureException(error)
	}, [error])

	return (
		<html lang="en">
			<body>
				{/* The App Router exposes no status code for errors, so 0 renders
				the generic error message. */}
				<NextError statusCode={0} />
			</body>
		</html>
	)
}
