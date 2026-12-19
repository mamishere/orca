import { describe, expect, it } from 'vitest'
import { orderAppRailDestinations, reorderRailDestinations } from './app-rail-destination-order'

describe('app rail destination order', () => {
  it('lists every page once, whatever was saved', () => {
    expect(orderAppRailDestinations(['mobile', 'nope', 'tasks', 'mobile', 7])).toEqual([
      'mobile',
      'tasks',
      'automations',
      'artifacts',
      'skills',
      'plugins'
    ])
    expect(orderAppRailDestinations(undefined)).toEqual([
      'tasks',
      'automations',
      'artifacts',
      'skills',
      'plugins',
      'mobile'
    ])
  })

  it('moves a visible page without disturbing hidden or folded ones', () => {
    const full = ['tasks', 'automations', 'artifacts', 'skills', 'plugins', 'mobile'] as const
    // automations is hidden, so it keeps its slot while skills moves to the front of the visible pages.
    expect(
      reorderRailDestinations(full, ['tasks', 'artifacts', 'skills', 'plugins'], 'skills', 0)
    ).toEqual(['skills', 'automations', 'tasks', 'artifacts', 'plugins', 'mobile'])
  })
})
