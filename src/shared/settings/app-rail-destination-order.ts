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

/** A saved order with unknown and repeated ids dropped; pages it does not name keep their default place at the end. */
export function orderAppRailDestinations(saved: unknown): AppRailDestinationId[] {
  const ordered: AppRailDestinationId[] = []
  const known = Array.isArray(saved) ? saved : []
  for (const id of [...known, ...APP_RAIL_DESTINATION_IDS]) {
    const match = APP_RAIL_DESTINATION_IDS.find((candidate) => candidate === id)
    if (match && !ordered.includes(match)) {
      ordered.push(match)
    }
  }
  return ordered
}

/** Move one destination to a new place among the visible ones; hidden and folded pages keep their slots. */
export function reorderRailDestinations(
  fullOrder: readonly AppRailDestinationId[],
  visible: readonly AppRailDestinationId[],
  id: AppRailDestinationId,
  toIndex: number
): AppRailDestinationId[] {
  const moved = visible.filter((candidate) => candidate !== id)
  moved.splice(Math.max(0, Math.min(toIndex, moved.length)), 0, id)
  const slots = new Set(visible)
  let next = 0
  return fullOrder.map((candidate) => (slots.has(candidate) ? moved[next++] : candidate))
}
