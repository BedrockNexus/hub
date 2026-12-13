'use client'

import { ComputerIcon } from '@hugeicons/core-free-icons'
import { HugeiconsIcon } from '@hugeicons/react'
import type { VariantProps } from 'class-variance-authority'
import { useRouter } from 'next/navigation'
import type { ReactNode } from 'react'
import { toast } from 'sonner'
import { buttonVariants } from '@/components/ui/button'
import { APP_LINKS_ENABLED } from '@/lib/app-links'

// A browser never says whether an app took a link. When the page still has
// the focus after this long, most likely none did.
const NOTHING_OPENED_MS = 1500

/** Click handler for a link to the app: offers the app when nothing opened. */
export function useAppLinkFallback() {
	const router = useRouter()
	return () => {
		window.setTimeout(() => {
			if (!document.hasFocus()) {
				return
			}
			toast('Nothing opened?', {
				action: {
					label: 'Get the app',
					onClick: () => router.push('/launcher'),
				},
				description: 'You need the BedrockNexus app for this.',
				id: 'app-link',
			})
		}, NOTHING_OPENED_MS)
	}
}

/** Shows nothing until app links are switched on. */
export function OpenInApp({
	href,
	children,
	className,
	size = 'lg',
	variant = 'outline',
}: {
	href: string | null
	children: ReactNode
	className?: string
} & Pick<VariantProps<typeof buttonVariants>, 'size' | 'variant'>) {
	const onClick = useAppLinkFallback()
	if (!(APP_LINKS_ENABLED && href)) {
		return null
	}
	return (
		<a
			className={buttonVariants({ className, size, variant })}
			href={href}
			onClick={onClick}
		>
			<HugeiconsIcon
				aria-hidden
				data-icon="inline-start"
				icon={ComputerIcon}
			/>
			{children}
		</a>
	)
}
