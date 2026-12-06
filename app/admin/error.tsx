'use client'

import { captureException } from '@sentry/nextjs'
import { useEffect } from 'react'
import { AdminRouteErrorState } from '@/components/admin-dashboard/admin-route-state'

export default function AdminError({
	error,
	reset,
}: {
	error: Error & { digest?: string }
	reset: () => void
}) {
	useEffect(() => {
		captureException(error)
	}, [error])

	return <AdminRouteErrorState onReset={reset} />
}
