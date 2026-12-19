import { useCallback, useRef } from 'react'
import { appStoreActions } from '@/store/actions'
import { APP_RAIL_ITEM_ATTRIBUTE } from './AppRailButton'
import {
  reorderRailDestinations,
  type AppRailDestinationId
} from '../../../../shared/settings/app-rail-destination-order'

const HOLD_MS = 250
const MOVE_TOLERANCE_PX = 5

type DragItem = { id: AppRailDestinationId; element: HTMLElement; center: number }
type Drag = {
  id: AppRailDestinationId
  pointerId: number
  startY: number
  holdTimer: number
  held: boolean
  items: DragItem[]
  fromIndex: number
  targetIndex: number
}

/** Press and hold a rail page, then drag it; Alt+Up/Down moves the focused page. Persisted as the rail order. */
export function useAppRailReorder(
  fullOrder: readonly AppRailDestinationId[],
  visible: readonly AppRailDestinationId[]
) {
  const dragRef = useRef<Drag | null>(null)
  const suppressClickRef = useRef(false)

  const commit = useCallback(
    (id: AppRailDestinationId, toIndex: number) => {
      appStoreActions.updateAppRailPreferences({
        appRailDestinationOrder: reorderRailDestinations(fullOrder, visible, id, toIndex)
      })
    },
    [fullOrder, visible]
  )

  const finish = useCallback(
    (button: HTMLElement, apply: boolean) => {
      const drag = dragRef.current
      if (!drag) {
        return
      }
      dragRef.current = null
      window.clearTimeout(drag.holdTimer)
      if (!drag.held) {
        return
      }
      if (button.hasPointerCapture(drag.pointerId)) {
        button.releasePointerCapture(drag.pointerId)
      }
      for (const item of drag.items) {
        item.element.style.transform = ''
        item.element.style.transition = ''
        item.element.style.zIndex = ''
        item.element.style.cursor = ''
      }
      // The click that ends a drag must not open the page; the click fires before this timer.
      window.setTimeout(() => (suppressClickRef.current = false), 0)
      if (apply && drag.targetIndex !== drag.fromIndex) {
        commit(drag.id, drag.targetIndex)
      }
    },
    [commit]
  )

  const reorderProps = useCallback(
    (id: AppRailDestinationId) => ({
      onPointerDown: (event: React.PointerEvent<HTMLButtonElement>) => {
        const toolbar = event.currentTarget.closest('[role="toolbar"]')
        if (event.button !== 0 || !toolbar || visible.length < 2) {
          return
        }
        const items = visible.flatMap((itemId) => {
          const element = toolbar.querySelector<HTMLElement>(
            `[${APP_RAIL_ITEM_ATTRIBUTE}="${itemId}"]`
          )
          if (!element) {
            return []
          }
          const rect = element.getBoundingClientRect()
          return [{ id: itemId, element, center: rect.top + rect.height / 2 }]
        })
        const fromIndex = items.findIndex((item) => item.id === id)
        if (fromIndex === -1) {
          return
        }
        const button = event.currentTarget
        const pointerId = event.pointerId
        const holdTimer = window.setTimeout(() => {
          const drag = dragRef.current
          if (!drag) {
            return
          }
          drag.held = true
          suppressClickRef.current = true
          try {
            button.setPointerCapture(pointerId)
          } catch {
            // The pointer already ended; the release below still finishes the drag.
          }
          for (const item of drag.items) {
            item.element.style.transition = item.id === id ? 'none' : 'transform 150ms ease'
          }
          button.style.zIndex = '10'
          button.style.cursor = 'grabbing'
        }, HOLD_MS)
        dragRef.current = {
          id,
          pointerId,
          startY: event.clientY,
          holdTimer,
          held: false,
          items,
          fromIndex,
          targetIndex: fromIndex
        }
      },
      onPointerMove: (event: React.PointerEvent<HTMLButtonElement>) => {
        const drag = dragRef.current
        if (!drag || drag.pointerId !== event.pointerId) {
          return
        }
        const dy = event.clientY - drag.startY
        if (!drag.held) {
          if (Math.abs(dy) > MOVE_TOLERANCE_PX) {
            window.clearTimeout(drag.holdTimer)
            dragRef.current = null
          }
          return
        }
        const { items, fromIndex } = drag
        const first = items[0].center
        const last = items.at(-1)?.center ?? first
        const from = items[fromIndex].center
        const clamped = Math.min(Math.max(dy, first - from), last - from)
        const draggedCenter = from + clamped
        const targetIndex = items.filter(
          (item, index) => index !== fromIndex && item.center <= draggedCenter
        ).length
        const step = items.length > 1 ? (last - first) / (items.length - 1) : 0
        drag.targetIndex = targetIndex
        items.forEach((item, index) => {
          let shift = clamped
          if (index !== fromIndex) {
            shift =
              fromIndex < index && index <= targetIndex
                ? -step
                : targetIndex <= index && index < fromIndex
                  ? step
                  : 0
          }
          item.element.style.transform = shift === 0 ? '' : `translateY(${shift}px)`
        })
      },
      onPointerUp: (event: React.PointerEvent<HTMLButtonElement>) =>
        finish(event.currentTarget, true),
      onPointerCancel: (event: React.PointerEvent<HTMLButtonElement>) =>
        finish(event.currentTarget, false),
      onClickCapture: (event: React.MouseEvent<HTMLButtonElement>) => {
        if (suppressClickRef.current) {
          event.preventDefault()
          event.stopPropagation()
        }
      }
    }),
    [finish, visible]
  )

  /** Alt+Up/Down on a focused rail page moves it one place; returns whether the key was taken. */
  const moveByKey = useCallback(
    (event: React.KeyboardEvent): boolean => {
      if (!event.altKey || (event.key !== 'ArrowUp' && event.key !== 'ArrowDown')) {
        return false
      }
      const itemId =
        event.target instanceof HTMLElement
          ? event.target.getAttribute(APP_RAIL_ITEM_ATTRIBUTE)
          : null
      const id = visible.find((candidate) => candidate === itemId)
      if (!id) {
        return false
      }
      event.preventDefault()
      const to = visible.indexOf(id) + (event.key === 'ArrowDown' ? 1 : -1)
      if (to < 0 || to >= visible.length) {
        return true
      }
      const focusTarget = event.target
      commit(id, to)
      // Re-ordering moves the button in the DOM, which drops its focus.
      requestAnimationFrame(() => focusTarget instanceof HTMLElement && focusTarget.focus())
      return true
    },
    [commit, visible]
  )

  return { reorderProps, moveByKey }
}
