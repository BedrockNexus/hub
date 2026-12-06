'use client'

import dynamic from 'next/dynamic'
import type { ReactNode } from 'react'
import type { RelativeUrlBase } from '@/components/editor/rich-text-viewer'
import { Skeleton } from '@/components/ui/skeleton'
import { markdownKey } from '@/lib/markdown-key'

/** Markdown the server rendered ahead of time, keyed by markdownKey. */
export type RenderedMarkdown = Record<string, ReactNode>

// Only loaded when the server copy is missing or out of date, for example
// right after the owner edits a description.
const LazyRichTextViewer = dynamic(
	() =>
		import('@/components/editor/rich-text-viewer').then(
			(module) => module.RichTextViewer,
		),
	{ loading: () => <Skeleton className="h-24 w-full" /> },
)

/**
 * Shows Markdown on public pages: the server-rendered copy when it matches
 * the live content, otherwise the full renderer, loaded on demand.
 */
export function Markdown({
	content,
	relativeUrlBase,
	rendered,
}: {
	content?: string | null
	relativeUrlBase?: RelativeUrlBase
	rendered?: RenderedMarkdown
}) {
	if (!content?.trim()) {
		return null
	}
	const prerendered = rendered?.[markdownKey(content, relativeUrlBase)]
	if (prerendered) {
		return prerendered
	}
	return (
		<LazyRichTextViewer
			content={content}
			relativeUrlBase={relativeUrlBase}
		/>
	)
}
