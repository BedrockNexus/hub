'use client'

import { WorkspaceError } from '@/components/workspace-error'

export default function AccountError({
	error,
}: {
	error: Error & { digest?: string }
}) {
	return <WorkspaceError error={error} />
}
