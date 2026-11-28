import type { Metadata } from 'next'
import { Suspense } from 'react'
import { DeviceApproval } from '@/components/auth/device-approval'
import { Spinner } from '@/components/ui/spinner'

export const metadata: Metadata = {
	title: 'Sign in to the app',
}

/** Where the desktop app sends people to approve its sign-in code. */
export default function Device() {
	return (
		<div className="container mx-auto flex items-center justify-center p-4">
			<div className="flex w-full max-w-md justify-center">
				<Suspense fallback={<Spinner className="size-5" />}>
					<DeviceApproval />
				</Suspense>
			</div>
		</div>
	)
}
