import {
	type ContentSearchParams,
	withContentSearch,
} from '@/lib/content-routes'
import 'server-only'
import { notFound, permanentRedirect, redirect } from 'next/navigation'
import { api } from '@/convex/_generated/api'
import { fetchAuthQuery } from '@/lib/auth-server'
import { cachedQuery } from '@/lib/cached-query'
import { type PluginContentKind, pluginHref } from '@/lib/plugins/plugin-href'
import { requireSignedIn } from '@/lib/require-signed-in'
import { decodeRouteParam } from '@/lib/route-params'
import { serverHref, serverReference } from '@/lib/server-routes'

/**
 * Loads a public plugin or mod, or 404s. Old references (the slug) and the
 * wrong section (a mod opened under /plugins) redirect to its canonical URL.
 */
export async function canonicalPlugin(
	encodedReference: string,
	section = '',
	search: ContentSearchParams = {},
	kind: PluginContentKind = 'plugins',
) {
	const reference = decodeRouteParam(encodedReference)
	const result = await cachedQuery(api.functions.plugins.catalog.getProject, {
		slug: reference,
	})
	if (!result) {
		notFound()
	}
	if (reference !== result.project.publicId || kind !== result.project.kind) {
		permanentRedirect(
			withContentSearch(
				pluginHref(
					result.project.kind,
					result.project.publicId,
					section,
				),
				search,
			),
		)
	}
	return result
}

export async function canonicalServer(
	encodedReference: string,
	section = '',
	search: ContentSearchParams = {},
) {
	const reference = decodeRouteParam(encodedReference)
	const server = await cachedQuery(
		api.functions.servers.servers.getPublishedBySlug,
		{ slug: reference },
	)
	if (!server) {
		notFound()
	}
	if (reference !== serverReference(server)) {
		permanentRedirect(
			withContentSearch(serverHref(server) + section, search),
		)
	}
	return server
}

export async function legacyServer(
	encodedReference: string,
	section = '',
	search: ContentSearchParams = {},
) {
	const reference = decodeRouteParam(encodedReference)
	const server = await cachedQuery(
		api.functions.servers.servers.getPublishedBySlug,
		{ slug: reference },
	)
	if (!server) {
		notFound()
	}
	permanentRedirect(withContentSearch(serverHref(server) + section, search))
}

export async function canonicalServerSettings(
	encodedReference: string,
	section = '',
) {
	const reference = decodeRouteParam(encodedReference)
	await requireSignedIn()
	const server = await fetchAuthQuery(
		api.functions.servers.servers.getForEdit,
		{ id: reference },
	)
	if (!server) {
		notFound()
	}
	if (reference !== serverReference(server)) {
		redirect(`/dashboard/servers/${serverReference(server)}${section}`)
	}
	return server
}
