import 'server-only'

import type { Route } from 'next'
import { notFound, redirect } from 'next/navigation'

import { api } from '@/convex/_generated/api'
import { fetchAuthQuery } from '@/lib/auth-server'
import {
	type PluginContentKind,
	pluginDashboardHref,
} from '@/lib/plugins/plugin-href'
import { requireSignedIn } from '@/lib/require-signed-in'

export async function resolveProjectDraftId(reference: string) {
	await requireSignedIn()
	const draftId = await fetchAuthQuery(
		api.functions.plugins.publishing.model.resolveMine,
		{
			reference,
		},
	)
	if (!draftId) {
		notFound()
	}
	return draftId
}

/**
 * The draft behind a settings URL under /dashboard/plugins or /dashboard/mods.
 * A listing opened under the wrong section is sent to its own one.
 */
export async function resolveProjectDraftRoute(
	reference: string,
	kind: PluginContentKind,
) {
	await requireSignedIn()
	const route = await fetchAuthQuery(
		api.functions.plugins.publishing.model.resolveMineRoute,
		{ reference },
	)
	if (!route) {
		notFound()
	}
	if (route.kind !== kind) {
		redirect(pluginDashboardHref(route.kind, reference) as Route)
	}
	return route.draftId
}
