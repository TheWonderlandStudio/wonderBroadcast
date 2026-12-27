const HISTORY_LIMIT = 50

export function createStudioHistory(limit = HISTORY_LIMIT) {
  const past = []
  const future = []
  let lastGroup
  return {
    get canUndo() { return past.length > 0 },
    get canRedo() { return future.length > 0 },
    snapshots: () => [...past, ...future],
    record(snapshot, group) {
      if (group != null && group === lastGroup) return false
      lastGroup = group
      past.push(snapshot)
      const discarded = future.length > 0 || past.length > limit
      future.length = 0
      if (past.length > limit) past.shift()
      return discarded
    },
    step(direction, current) {
      const from = direction === 'undo' ? past : future
      const to = direction === 'undo' ? future : past
      if (!from.length) return null
      lastGroup = undefined
      to.push(current)
      return from.pop()
    },
  }
}

export function restoreSceneLayout(scenes, currentScenes) {
  const currentSources = new Map(currentScenes.flatMap((scene) =>
    scene.sources.map((source) => [source.id, source]),
  ))
  return scenes.map((scene) => ({
    ...scene,
    sources: scene.sources.map((source) => {
      const { stream, aiVtuberController, guestVoiceController, guestVoiceError, peerSession, speaking, ...layout } = source
      const current = currentSources.get(source.id)
      // Only the current source can own a live feed. A capture revision changes
      // when its capture settings change, so older settings require reconnecting.
      if (!current || current.captureRevision !== layout.captureRevision) return layout
      return {
        ...layout,
        stream: current.stream,
        aiVtuberController: current.aiVtuberController,
        guestVoiceController: current.guestVoiceController,
        guestVoiceError: current.guestVoiceError,
        peerSession: current.peerSession,
        speaking: current.speaking,
      }
    }),
  }))
}

export function studioHistoryShortcut(event) {
  if (event.defaultPrevented || event.isComposing || event.altKey || (!event.ctrlKey && !event.metaKey)) return null
  if (event.target?.isContentEditable ||
      event.target?.closest?.('input, textarea, select, [role="textbox"], [role="dialog"]')) return null
  const key = event.key.toLowerCase()
  if (key === 'z') return event.shiftKey ? 'redo' : 'undo'
  if (key === 'y' && !event.shiftKey) return 'redo'
  return null
}
