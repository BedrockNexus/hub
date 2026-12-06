import 'server-only'
import type { RenderedMarkdown as Rendered } from '@/components/editor/markdown'
import {
	type RelativeUrlBase,
	RichTextViewer,
} from '@/components/editor/rich-text-viewer'
import { markdownKey } from '@/lib/markdown-key'

/** Markdown rendered on the server, keyed by markdownKey. */
export type RenderedMarkdown = Rendered

/**
 * Renders descriptions and changelogs on the server for a public detail
 * page. The page passes the result to its client shell, which shows these
 * instead of rendering Markdown in the browser, so visitors don't download
 * the Markdown pipeline (react-markdown, remark, rehype, highlight.js).
 */
export function renderMarkdown(
	entries: Array<{
		content?: string | null
		relativeUrlBase?: RelativeUrlBase
	}>,
): RenderedMarkdown {
	const rendered: RenderedMarkdown = {}
	for (const { content, relativeUrlBase } of entries) {
		if (!content?.trim()) {
			continue
		}
		rendered[markdownKey(content, relativeUrlBase)] = (
			<RichTextViewer
				content={content}
				relativeUrlBase={relativeUrlBase}
			/>
		)
	}
	return rendered
}
