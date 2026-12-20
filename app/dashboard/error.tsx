'use client'

import { WorkspaceError } from '@/components/workspace-error'

export default function DashboardError({
	error,
}: {
	error: Error & { digest?: string }
}) {
	return <WorkspaceError error={error} />
}
