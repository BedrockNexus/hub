import { Markdown, type RenderedMarkdown } from '@/components/editor/markdown'
import { Card, CardContent } from '@/components/ui/card'

interface AboutSectionProps {
	description?: string | null
	/** The description, rendered by the page on the server. */
	renderedMarkdown?: RenderedMarkdown
}

export function AboutSection({
	description,
	renderedMarkdown,
}: AboutSectionProps) {
	return (
		<Card>
			<CardContent>
				<Markdown content={description} rendered={renderedMarkdown} />
			</CardContent>
		</Card>
	)
}
