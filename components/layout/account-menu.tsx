'use client'

import { Login01Icon, UserAdd01Icon } from '@hugeicons/core-free-icons'
import { HugeiconsIcon } from '@hugeicons/react'
import dynamic from 'next/dynamic'
import Link from 'next/link'
import type { UserButtonProps } from '@/components/ba-ui/user/user-button'
import { Avatar, AvatarFallback } from '@/components/ui/avatar'
import { Button } from '@/components/ui/button'
import {
	DropdownMenu,
	DropdownMenuContent,
	DropdownMenuItem,
	DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu'
import { User2 } from '@/components/ui/icons'
import { Skeleton } from '@/components/ui/skeleton'
import { authClient } from '@/lib/auth-client'
import { cn } from '@/lib/utils'

function AvatarSkeleton() {
	return <Skeleton className="size-8 rounded-md" />
}

const SignedInAccountMenu = dynamic(
	() =>
		import('@/components/layout/signed-in-account-menu').then(
			(module) => module.SignedInAccountMenu,
		),
	{ ssr: false, loading: AvatarSkeleton },
)

/**
 * The navbar's account button. Signed-in visitors get the full Better Auth UI
 * menu, loaded on demand with its context; everyone else gets this small
 * Login / Register menu, so most visitors never download Better Auth UI.
 */
export function AccountMenu({
	className,
	align,
	sideOffset,
	variant = 'ghost',
	...props
}: UserButtonProps) {
	const { data: session, isPending } = authClient.useSession()

	if (session) {
		return (
			<SignedInAccountMenu
				align={align}
				className={className}
				sideOffset={sideOffset}
				variant={variant}
				{...props}
			/>
		)
	}

	return (
		<DropdownMenu>
			<DropdownMenuTrigger
				render={
					<Button
						aria-label="Account menu"
						className={cn('rounded-md', className)}
						size="icon"
						variant={variant}
					>
						{isPending ? (
							<AvatarSkeleton />
						) : (
							<Avatar className="size-8 rounded-md bg-muted text-foreground text-sm">
								<AvatarFallback>
									<User2 className="size-4" />
								</AvatarFallback>
							</Avatar>
						)}
					</Button>
				}
			/>
			<DropdownMenuContent
				align={align}
				className="min-w-40 md:min-w-56"
				sideOffset={sideOffset}
			>
				<DropdownMenuItem render={<Link href="/login" />}>
					<HugeiconsIcon
						className="text-muted-foreground"
						icon={Login01Icon}
					/>
					Login
				</DropdownMenuItem>
				<DropdownMenuItem render={<Link href="/register" />}>
					<HugeiconsIcon
						className="text-muted-foreground"
						icon={UserAdd01Icon}
					/>
					Register
				</DropdownMenuItem>
			</DropdownMenuContent>
		</DropdownMenu>
	)
}
