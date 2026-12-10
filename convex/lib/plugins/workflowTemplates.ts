import type { Doc, Id } from '../../_generated/dataModel'
import type { MutationCtx, QueryCtx } from '../../_generated/server'

/**
 * Reactive read model of BedrockNexus/plugin-workflows. A scheduled action
 * refreshes this cache atomically from one repository commit. Legacy rows stay
 * available until the first successful refresh; retired entries are retained
 * for history but cannot be selected or installed.
 */

type DatabaseCtx = QueryCtx | MutationCtx

export type ResolvedWorkflowTemplate = {
	key: string
	// Plugin templates build for a server software, mod templates for a mod
	// loader; exactly one of the ids is set.
	projectType: 'plugin' | 'mod'
	softwareId?: Id<'serverSoftware'>
	loaderId?: Id<'modLoaders'>
	// The server software's or mod loader's name and slug.
	platformName: string
	platformSlug: string
	label: string
	content: string
	version: number
	updatedAt?: number
	sourceCommit?: string
	sourcePath?: string
}

const TEMPLATE_LIMIT = 200

async function toResolved(
	ctx: DatabaseCtx,
	template: Doc<'pluginWorkflowTemplates'>,
): Promise<ResolvedWorkflowTemplate | null> {
	if (template.active === false) {
		return null
	}
	const common = {
		key: template.key,
		label: template.label ?? template.key,
		content: template.content,
		version: template.version,
		updatedAt: template.updatedAt,
		sourceCommit: template.sourceCommit,
		sourcePath: template.sourcePath,
	}
	if (template.loaderId) {
		const loader = await ctx.db.get('modLoaders', template.loaderId)
		return loader
			? {
					...common,
					projectType: 'mod',
					loaderId: loader._id,
					platformName: loader.name,
					platformSlug: loader.slug,
				}
			: null
	}
	const software = template.softwareId
		? await ctx.db.get('serverSoftware', template.softwareId)
		: null
	if (!software) {
		return null
	}
	return {
		...common,
		projectType: 'plugin',
		softwareId: software._id,
		platformName: software.name,
		platformSlug: software.slug,
	}
}

export async function listResolvedWorkflowTemplates(ctx: DatabaseCtx) {
	const stored = await ctx.db
		.query('pluginWorkflowTemplates')
		.take(TEMPLATE_LIMIT)
	const resolved = await Promise.all(
		stored.map((template) => toResolved(ctx, template)),
	)
	return resolved
		.filter(
			(template): template is ResolvedWorkflowTemplate =>
				template !== null,
		)
		.sort(
			(left, right) =>
				left.platformName.localeCompare(right.platformName) ||
				left.label.localeCompare(right.label),
		)
}

export async function resolveWorkflowTemplate(ctx: DatabaseCtx, key: string) {
	const stored = await ctx.db
		.query('pluginWorkflowTemplates')
		.withIndex('by_key', (query) => query.eq('key', key))
		.unique()
	return stored ? await toResolved(ctx, stored) : null
}

/** Software that has at least one workflow, so plugins can be published for it. */
export async function softwareIdsWithWorkflows(
	ctx: DatabaseCtx,
): Promise<ReadonlySet<string>> {
	const templates = await ctx.db
		.query('pluginWorkflowTemplates')
		.take(TEMPLATE_LIMIT)
	return new Set(
		templates
			.filter((template) => template.active !== false)
			.flatMap((template) =>
				template.softwareId ? [template.softwareId] : [],
			),
	)
}
