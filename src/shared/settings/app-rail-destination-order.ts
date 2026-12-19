/** Pages that live on the rail below Workspaces, in their default order. */
export const APP_RAIL_DESTINATION_IDS = [
  'tasks',
  'automations',
  'artifacts',
  'skills',
  'plugins',
  'mobile'
] as const
export type AppRailDestinationId = (typeof APP_RAIL_DESTINATION_IDS)[number]

/** Marks where the rail's top group ends and its bottom group (above the account button) begins. */
export const APP_RAIL_SPACER = 'spacer'

/** Every rail item the user can place, in the default top-to-bottom order; items after the spacer sit at the bottom. */
export const APP_RAIL_LAYOUT_IDS = [
  'workspaces',
  'activity',
  ...APP_RAIL_DESTINATION_IDS,
  APP_RAIL_SPACER,
  'revealCurrent',
  'workspaceBoard',
  'floatingWorkspace'
] as const
export type AppRailLayoutId = (typeof APP_RAIL_LAYOUT_IDS)[number]
export type AppRailMovableId = Exclude<AppRailLayoutId, typeof APP_RAIL_SPACER>

export function joinRailLayout(
  top: readonly AppRailMovableId[],
  bottom: readonly AppRailMovableId[]
): AppRailLayoutId[] {
  return [...top, APP_RAIL_SPACER, ...bottom]
}

export function splitRailLayout(shown: readonly AppRailLayoutId[]): {
  top: AppRailMovableId[]
  bottom: AppRailMovableId[]
} {
  const isMovable = (id: AppRailLayoutId): id is AppRailMovableId => id !== APP_RAIL_SPACER
  const at = shown.indexOf(APP_RAIL_SPACER)
  return {
    top: shown.slice(0, at).filter(isMovable),
    bottom: shown.slice(at + 1).filter(isMovable)
  }
}

/** A saved layout with unknown and repeated ids dropped; Workspaces and Activity it does not name lead, pages join the top group's end, the rest the bottom group. */
export function orderAppRailLayout(saved: unknown): AppRailLayoutId[] {
  const ordered: AppRailLayoutId[] = []
  for (const id of Array.isArray(saved) ? saved : []) {
    const match = APP_RAIL_LAYOUT_IDS.find((candidate) => candidate === id)
    if (match && !ordered.includes(match)) {
      ordered.push(match)
    }
  }
  const front = APP_RAIL_LAYOUT_IDS.filter(
    (id) => (id === 'workspaces' || id === 'activity') && !ordered.includes(id)
  )
  ordered.unshift(...front)
  for (const id of APP_RAIL_LAYOUT_IDS) {
    if (ordered.includes(id)) {
      continue
    }
    const spacerAt = ordered.indexOf(APP_RAIL_SPACER)
    const isDestination = APP_RAIL_DESTINATION_IDS.some((candidate) => candidate === id)
    ordered.splice(isDestination && spacerAt !== -1 ? spacerAt : ordered.length, 0, id)
  }
  return ordered
}

/** The pages from a saved layout, in order; the rest of the layout is not part of it. */
export function orderAppRailDestinations(saved: unknown): AppRailDestinationId[] {
  return orderAppRailLayout(saved).filter((id): id is AppRailDestinationId =>
    APP_RAIL_DESTINATION_IDS.some((candidate) => candidate === id)
  )
}

/** Put the shown items in a new order and groups; each hidden or folded item stays in its group, after the item that preceded it. */
export function applyVisibleRailLayout(
  full: readonly AppRailLayoutId[],
  visible: readonly AppRailLayoutId[],
  next: readonly AppRailLayoutId[]
): AppRailLayoutId[] {
  const shown = new Set(visible)
  const lists = splitRailLayout(next)
  const spacerAt = full.indexOf(APP_RAIL_SPACER)
  const placed = (id: AppRailLayoutId): boolean =>
    lists.top.some((item) => item === id) || lists.bottom.some((item) => item === id)
  full.forEach((id, index) => {
    if (shown.has(id) || id === APP_RAIL_SPACER) {
      return
    }
    const group = index < spacerAt ? 'top' : 'bottom'
    const groupStart = group === 'top' ? 0 : spacerAt + 1
    const before = full.slice(groupStart, index).toReversed().find(placed)
    const target = before && lists.top.some((item) => item === before) ? lists.top : lists.bottom
    const movable = id as AppRailMovableId
    if (!before) {
      lists[group].unshift(movable)
      return
    }
    target.splice(target.indexOf(before as AppRailMovableId) + 1, 0, movable)
  })
  return joinRailLayout(lists.top, lists.bottom)
}

/** The shown items with one moved into the top or bottom group at a place among that group's other items. */
export function moveRailLayoutItem(
  visible: readonly AppRailLayoutId[],
  id: AppRailMovableId,
  group: 'top' | 'bottom',
  index: number
): AppRailLayoutId[] {
  const { top, bottom } = splitRailLayout(visible.filter((candidate) => candidate !== id))
  const target = group === 'top' ? top : bottom
  target.splice(Math.max(0, Math.min(index, target.length)), 0, id)
  return joinRailLayout(top, bottom)
}
