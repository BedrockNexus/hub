'use client'

import {
	Add01Icon,
	Delete02Icon,
	ImageUpload01Icon,
	PencilEdit02Icon,
	PuzzleIcon,
} from '@hugeicons/core-free-icons'
import { HugeiconsIcon } from '@hugeicons/react'
import { useMutation, useQuery } from 'convex/react'
import type { FunctionReturnType } from 'convex/server'
import { type FormEvent, useState } from 'react'
import { toast } from 'sonner'
import { UserAvatarImage } from '@/components/auth/user-avatar-image'
import {
	AlertDialog,
	AlertDialogAction,
	AlertDialogCancel,
	AlertDialogContent,
	AlertDialogDescription,
	AlertDialogFooter,
	AlertDialogHeader,
	AlertDialogTitle,
	AlertDialogTrigger,
} from '@/components/ui/alert-dialog'
import { Badge } from '@/components/ui/badge'
import { Button, buttonVariants } from '@/components/ui/button'
import {
	Card,
	CardContent,
	CardDescription,
	CardHeader,
	CardTitle,
} from '@/components/ui/card'
import { Checkbox } from '@/components/ui/checkbox'
import {
	Dialog,
	DialogContent,
	DialogDescription,
	DialogFooter,
	DialogHeader,
	DialogTitle,
} from '@/components/ui/dialog'
import {
	Empty,
	EmptyDescription,
	EmptyHeader,
	EmptyMedia,
	EmptyTitle,
} from '@/components/ui/empty'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { Skeleton } from '@/components/ui/skeleton'
import {
	Table,
	TableBody,
	TableCell,
	TableHead,
	TableHeader,
	TableRow,
} from '@/components/ui/table'
import { Textarea } from '@/components/ui/textarea'
import { api } from '@/convex/_generated/api'
import type { Id } from '@/convex/_generated/dataModel'
import { useModLoaderLogoUpload } from '@/hooks/use-picture-upload'
import { resizeSquareImage } from '@/lib/resize-image'
import { userFacingError } from '@/lib/user-facing-error'

type Loader = FunctionReturnType<
	typeof api.functions.plugins.loaders.listAdmin
>[number]
type Target = 'client' | 'server'

const TARGETS: { value: Target; label: string }[] = [
	{ value: 'client', label: 'Game (client)' },
	{ value: 'server', label: 'Server (BDS)' },
]

const TARGET_LABELS: Record<Target, string> = {
	client: 'Game',
	server: 'Server',
}

interface LoaderDraft {
	name: string
	slug: string
	description: string
	websiteUrl: string
	repositoryUrl: string
	targets: Target[]
	/** A new logo picked in the form, uploaded when the entry is saved. */
	logoFile: File | null
	removeLogo: boolean
}

const EMPTY_DRAFT: LoaderDraft = {
	name: '',
	slug: '',
	description: '',
	websiteUrl: '',
	repositoryUrl: '',
	targets: ['client', 'server'],
	logoFile: null,
	removeLogo: false,
}

function slugFromName(name: string) {
	return name
		.toLowerCase()
		.replace(/[^a-z0-9]+/g, '-')
		.replace(/^-+|-+$/g, '')
}

function draftFor(editing: Loader | null): LoaderDraft {
	return editing
		? {
				name: editing.name,
				slug: editing.slug,
				description: editing.description,
				websiteUrl: editing.websiteUrl,
				repositoryUrl: editing.repositoryUrl ?? '',
				targets: editing.targets,
				logoFile: null,
				removeLogo: false,
			}
		: EMPTY_DRAFT
}

interface LoaderFormProps {
	editing: Loader | null
	isSaving: boolean
	onClose: () => void
	onSave: (draft: LoaderDraft) => void
}

function LoaderForm({ editing, isSaving, onClose, onSave }: LoaderFormProps) {
	const [draft, setDraft] = useState<LoaderDraft>(() => draftFor(editing))
	const [logoPreview, setLogoPreview] = useState<string | null>(null)

	const set = (
		field: Exclude<
			keyof LoaderDraft,
			'targets' | 'logoFile' | 'removeLogo'
		>,
		value: string,
	) => setDraft((current) => ({ ...current, [field]: value }))

	const toggleTarget = (target: Target, checked: boolean) =>
		setDraft((current) => ({
			...current,
			targets: checked
				? [...new Set([...current.targets, target])]
				: current.targets.filter((item) => item !== target),
		}))

	const handleSubmit = (event: FormEvent<HTMLFormElement>) => {
		event.preventDefault()
		onSave({
			...draft,
			slug: draft.slug.trim() || slugFromName(draft.name),
		})
	}

	const shownLogo =
		logoPreview ?? (draft.removeLogo ? null : (editing?.logoUrl ?? null))

	return (
		<form className="flex flex-col gap-4" onSubmit={handleSubmit}>
			<DialogHeader>
				<DialogTitle>
					{editing ? `Edit ${editing.name}` : 'Add mod loader'}
				</DialogTitle>
				<DialogDescription>
					Mods are published for a mod loader once it has a publishing
					workflow. BedrockNexus never hosts the loader itself:
					players get it from its website.
				</DialogDescription>
			</DialogHeader>
			<div className="flex flex-col gap-2">
				<Label>Logo</Label>
				<div className="flex items-center gap-3">
					<UserAvatarImage
						avatarClassName="size-12"
						image={shownLogo}
						size={48}
						username={draft.name || '?'}
					/>
					<label
						className={buttonVariants({
							variant: 'outline',
							size: 'sm',
						})}
					>
						<HugeiconsIcon
							data-icon="inline-start"
							icon={ImageUpload01Icon}
						/>
						{shownLogo ? 'Change logo' : 'Upload logo'}
						<input
							accept="image/png,image/jpeg,image/webp,image/gif"
							className="sr-only"
							onChange={async (event) => {
								const file = event.target.files?.[0]
								event.target.value = ''
								if (!file) {
									return
								}
								const resized = await resizeSquareImage(file)
								setLogoPreview(URL.createObjectURL(resized))
								setDraft((current) => ({
									...current,
									logoFile: resized,
									removeLogo: false,
								}))
							}}
							type="file"
						/>
					</label>
					{shownLogo ? (
						<Button
							onClick={() => {
								setLogoPreview(null)
								setDraft((current) => ({
									...current,
									logoFile: null,
									removeLogo: true,
								}))
							}}
							size="sm"
							type="button"
							variant="ghost"
						>
							Remove
						</Button>
					) : null}
				</div>
			</div>
			<div className="flex flex-col gap-2">
				<Label htmlFor="loader-name">Name</Label>
				<Input
					id="loader-name"
					maxLength={50}
					onChange={(event) => set('name', event.target.value)}
					placeholder="LeviLamina"
					required
					value={draft.name}
				/>
			</div>
			<div className="flex flex-col gap-2">
				<Label htmlFor="loader-slug">Slug</Label>
				<Input
					id="loader-slug"
					maxLength={40}
					onChange={(event) => set('slug', event.target.value)}
					placeholder={slugFromName(draft.name) || 'levilamina'}
					value={draft.slug}
				/>
				<p className="text-muted-foreground text-xs">
					Must match <code>loaderSlug</code> in the workflow catalog.
					Leave empty to derive it from the name.
				</p>
			</div>
			<div className="flex flex-col gap-2">
				<Label htmlFor="loader-description">Description</Label>
				<Textarea
					id="loader-description"
					maxLength={300}
					onChange={(event) => set('description', event.target.value)}
					rows={3}
					value={draft.description}
				/>
			</div>
			<div className="flex flex-col gap-2">
				<Label htmlFor="loader-website">Website</Label>
				<Input
					id="loader-website"
					onChange={(event) => set('websiteUrl', event.target.value)}
					placeholder="https://levimc.org"
					required
					type="url"
					value={draft.websiteUrl}
				/>
				<p className="text-muted-foreground text-xs">
					Mod pages link here so players can install the loader.
				</p>
			</div>
			<div className="flex flex-col gap-2">
				<Label htmlFor="loader-repository">Source code</Label>
				<Input
					id="loader-repository"
					onChange={(event) =>
						set('repositoryUrl', event.target.value)
					}
					placeholder="https://github.com/"
					type="url"
					value={draft.repositoryUrl}
				/>
			</div>
			<fieldset className="flex flex-col gap-2">
				<legend className="mb-2 font-medium text-sm">
					Where its mods run
				</legend>
				{TARGETS.map((target) => (
					<div className="flex items-center gap-2" key={target.value}>
						<Checkbox
							checked={draft.targets.includes(target.value)}
							id={`loader-target-${target.value}`}
							onCheckedChange={(checked) =>
								toggleTarget(target.value, checked === true)
							}
						/>
						<Label htmlFor={`loader-target-${target.value}`}>
							{target.label}
						</Label>
					</div>
				))}
			</fieldset>
			<DialogFooter>
				<Button onClick={onClose} type="button" variant="outline">
					Cancel
				</Button>
				<Button
					disabled={isSaving || draft.targets.length === 0}
					type="submit"
				>
					{isSaving ? 'Saving...' : 'Save'}
				</Button>
			</DialogFooter>
		</form>
	)
}

export function ModLoaderManager() {
	const loaders = useQuery(api.functions.plugins.loaders.listAdmin, {})
	const createLoader = useMutation(api.functions.plugins.loaders.create)
	const updateLoader = useMutation(api.functions.plugins.loaders.update)
	const removeLoader = useMutation(api.functions.plugins.loaders.remove)
	const removeLogo = useMutation(api.functions.plugins.loaders.removeLogo)
	const uploadLogo = useModLoaderLogoUpload()
	const [dialogOpen, setDialogOpen] = useState(false)
	const [editing, setEditing] = useState<Loader | null>(null)
	const [pendingAction, setPendingAction] = useState<string | null>(null)

	const openDialog = (item: Loader | null) => {
		setEditing(item)
		setDialogOpen(true)
	}

	const fieldsOf = (item: Loader) => ({
		name: item.name,
		slug: item.slug,
		description: item.description,
		websiteUrl: item.websiteUrl,
		repositoryUrl: item.repositoryUrl,
		targets: item.targets,
		enabled: item.enabled,
		sortOrder: item.sortOrder,
	})

	const handleSave = async (draft: LoaderDraft) => {
		setPendingAction('save')
		try {
			const fields = {
				name: draft.name,
				slug: draft.slug,
				description: draft.description,
				websiteUrl: draft.websiteUrl,
				repositoryUrl: draft.repositoryUrl || undefined,
				targets: draft.targets,
			}
			let id: Id<'modLoaders'>
			if (editing) {
				id = await updateLoader({
					id: editing._id,
					...fields,
					enabled: editing.enabled,
					sortOrder: editing.sortOrder,
				})
			} else {
				id = await createLoader({
					...fields,
					enabled: true,
					sortOrder:
						Math.max(
							-1,
							...(loaders ?? []).map((l) => l.sortOrder),
						) + 1,
				})
			}
			if (draft.logoFile) {
				await uploadLogo(id, draft.logoFile)
			} else if (draft.removeLogo) {
				await removeLogo({ id })
			}
			toast.success(`Saved ${draft.name}`)
			setDialogOpen(false)
		} catch (error) {
			toast.error(userFacingError(error, 'Could not save the mod loader'))
		} finally {
			setPendingAction(null)
		}
	}

	const handleToggle = async (item: Loader) => {
		setPendingAction(`toggle:${item._id}`)
		try {
			await updateLoader({
				id: item._id,
				...fieldsOf(item),
				enabled: !item.enabled,
			})
			toast.success(
				`${item.name} is now ${item.enabled ? 'disabled' : 'enabled'}`,
			)
		} catch (error) {
			toast.error(
				userFacingError(error, 'Could not update the mod loader'),
			)
		} finally {
			setPendingAction(null)
		}
	}

	const handleRemove = async (item: Loader) => {
		setPendingAction(`delete:${item._id}`)
		try {
			await removeLoader({ id: item._id })
			toast.success(`Removed ${item.name}`)
		} catch (error) {
			toast.error(
				userFacingError(error, 'Could not remove the mod loader'),
			)
		} finally {
			setPendingAction(null)
		}
	}

	const renderRows = () => {
		if (loaders === undefined) {
			return (
				<div className="space-y-2 rounded-md border p-3">
					{['one', 'two'].map((key) => (
						<div
							className="flex items-center justify-between gap-4"
							key={key}
						>
							<Skeleton className="h-5 w-40" />
							<Skeleton className="h-8 w-32" />
						</div>
					))}
				</div>
			)
		}
		if (loaders.length === 0) {
			return (
				<Empty>
					<EmptyHeader>
						<EmptyMedia variant="icon">
							<HugeiconsIcon icon={PuzzleIcon} />
						</EmptyMedia>
						<EmptyTitle>No mod loaders yet</EmptyTitle>
						<EmptyDescription>
							Add LeviLamina so mods can be published for it.
						</EmptyDescription>
					</EmptyHeader>
				</Empty>
			)
		}
		return (
			<div className="rounded-md border">
				<Table>
					<TableHeader>
						<TableRow>
							<TableHead>Loader</TableHead>
							<TableHead>Slug</TableHead>
							<TableHead>Runs on</TableHead>
							<TableHead className="text-right">Mods</TableHead>
							<TableHead>Status</TableHead>
							<TableHead className="text-right">
								Actions
							</TableHead>
						</TableRow>
					</TableHeader>
					<TableBody>
						{loaders.map((item) => (
							<TableRow key={item._id}>
								<TableCell>
									<div className="flex items-center gap-3">
										<UserAvatarImage
											avatarClassName="size-9"
											image={item.logoUrl}
											size={36}
											username={item.name}
										/>
										<div className="min-w-0">
											<div className="font-medium">
												{item.name}
											</div>
											<div className="max-w-md truncate text-muted-foreground text-xs">
												{item.websiteUrl}
											</div>
										</div>
									</div>
								</TableCell>
								<TableCell className="font-mono text-xs">
									{item.slug}
								</TableCell>
								<TableCell>
									<div className="flex gap-1">
										{item.targets.map((target) => (
											<Badge
												key={target}
												variant="outline"
											>
												{TARGET_LABELS[target]}
											</Badge>
										))}
									</div>
								</TableCell>
								<TableCell className="text-right tabular-nums">
									{item.modCount}
								</TableCell>
								<TableCell>
									<Badge
										variant={
											item.enabled
												? 'default'
												: 'secondary'
										}
									>
										{item.enabled ? 'Enabled' : 'Disabled'}
									</Badge>
								</TableCell>
								<TableCell>
									<div className="flex justify-end gap-2">
										<Button
											aria-label={`Edit ${item.name}`}
											disabled={Boolean(pendingAction)}
											onClick={() => openDialog(item)}
											size="icon-sm"
											variant="outline"
										>
											<HugeiconsIcon
												className="size-4"
												icon={PencilEdit02Icon}
											/>
										</Button>
										<Button
											disabled={Boolean(pendingAction)}
											onClick={() => {
												handleToggle(item)
											}}
											variant="outline"
										>
											{item.enabled
												? 'Disable'
												: 'Enable'}
										</Button>
										<AlertDialog>
											<AlertDialogTrigger
												render={
													<Button
														aria-label={`Remove ${item.name}`}
														disabled={
															Boolean(
																pendingAction,
															) ||
															item.modCount > 0
														}
														size="icon-sm"
														variant="destructive"
													/>
												}
											>
												<HugeiconsIcon
													className="size-4"
													icon={Delete02Icon}
												/>
											</AlertDialogTrigger>
											<AlertDialogContent>
												<AlertDialogHeader>
													<AlertDialogTitle>
														Remove {item.name}?
													</AlertDialogTitle>
													<AlertDialogDescription>
														A loader that mods or
														workflows still use
														cannot be removed;
														disable it instead.
													</AlertDialogDescription>
												</AlertDialogHeader>
												<AlertDialogFooter>
													<AlertDialogCancel>
														Cancel
													</AlertDialogCancel>
													<AlertDialogAction
														onClick={() => {
															handleRemove(item)
														}}
														variant="destructive"
													>
														Remove
													</AlertDialogAction>
												</AlertDialogFooter>
											</AlertDialogContent>
										</AlertDialog>
									</div>
								</TableCell>
							</TableRow>
						))}
					</TableBody>
				</Table>
			</div>
		)
	}

	return (
		<>
			<Card>
				<CardHeader className="flex flex-col gap-4 sm:flex-row sm:items-start sm:justify-between">
					<div className="space-y-1.5">
						<CardTitle className="text-2xl tracking-tight">
							Mod Loaders
						</CardTitle>
						<CardDescription>
							What mods are built for, like LeviLamina. A loader
							is not server software: servers never choose one.
							Disabled loaders stay on mods that already use them
							but cannot be newly selected.
						</CardDescription>
					</div>
					<Button onClick={() => openDialog(null)}>
						<HugeiconsIcon className="size-4" icon={Add01Icon} />
						Add loader
					</Button>
				</CardHeader>
				<CardContent>{renderRows()}</CardContent>
			</Card>
			<Dialog
				onOpenChange={(nextOpen) => {
					if (!nextOpen) {
						setDialogOpen(false)
					}
				}}
				open={dialogOpen}
			>
				<DialogContent>
					{/* Keyed so the fields start from the entry being edited. */}
					<LoaderForm
						editing={editing}
						isSaving={pendingAction === 'save'}
						key={editing?._id ?? 'new'}
						onClose={() => setDialogOpen(false)}
						onSave={handleSave}
					/>
				</DialogContent>
			</Dialog>
		</>
	)
}
