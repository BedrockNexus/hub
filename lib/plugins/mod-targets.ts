/** Where a mod build runs: the game (client) or Bedrock Dedicated Server. */
export type ModTarget = 'client' | 'server'

export const MOD_TARGET_LABELS: Record<ModTarget, string> = {
	client: 'Game',
	server: 'Server',
}

/** "Game", "Server" or "Game and server", in that order. */
export function runsOnLabel(targets: readonly ModTarget[]) {
	const known = (['client', 'server'] as const).filter((target) =>
		targets.includes(target),
	)
	if (known.length === 2) {
		return 'Game and server'
	}
	return known[0] ? MOD_TARGET_LABELS[known[0]] : null
}
