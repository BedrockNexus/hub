import { AboutSection } from '@/components/detail/about-section'
import type { RenderedMarkdown } from '@/components/editor/markdown'

export function ProjectAbout(props: {
	description?: string | null
	renderedMarkdown?: RenderedMarkdown
}) {
	return (
		<AboutSection
			description={props.description}
			renderedMarkdown={props.renderedMarkdown}
		/>
	)
}
