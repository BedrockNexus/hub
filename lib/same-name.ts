function normalized(name: string) {
	return name.normalize('NFC').replace(/\s+/g, ' ').trim()
}

/**
 * Whether someone typed a listing's name to confirm deleting it. Pages show
 * repeated spaces as one, so spacing doesn't count; capitals do.
 */
export function isSameName(name: string, typed: string) {
	return normalized(name) === normalized(typed)
}
