import { describe, expect, it } from 'vitest'
import {
  applyVisibleRailLayout,
  moveRailLayoutItem,
  orderAppRailDestinations,
  orderAppRailLayout
} from './app-rail-destination-order'

describe('app rail layout', () => {
  it('lists every item once, whatever was saved', () => {
    expect(orderAppRailLayout(['mobile', 'nope', 'tasks', 'mobile', 7])).toEqual([
      'workspaces',
      'activity',
      'mobile',
      'tasks',
      'automations',
      'artifacts',
      'skills',
      'plugins',
      'spacer',
      'revealCurrent',
      'workspaceBoard',
      'floatingWorkspace'
    ])
    expect(orderAppRailDestinations(['mobile', 'tasks'])).toEqual([
      'mobile',
      'tasks',
      'automations',
      'artifacts',
      'skills',
      'plugins'
    ])
  })

  it('moves an item to the bottom group and keeps hidden items in their slots', () => {
    const full = orderAppRailLayout(undefined)
    const visible = full.filter((id) => id !== 'activity' && id !== 'workspaceBoard')
    const next = moveRailLayoutItem(visible, 'tasks', 'bottom', 1)
    expect(next.slice(next.indexOf('spacer') + 1)).toEqual([
      'revealCurrent',
      'tasks',
      'floatingWorkspace'
    ])
    expect(applyVisibleRailLayout(full, visible, next)).toEqual([
      'workspaces',
      'activity',
      'automations',
      'artifacts',
      'skills',
      'plugins',
      'mobile',
      'spacer',
      'revealCurrent',
      'workspaceBoard',
      'tasks',
      'floatingWorkspace'
    ])
  })
})
