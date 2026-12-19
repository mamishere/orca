import { useCallback, useRef } from 'react'
import { appStoreActions } from '@/store/actions'
import { APP_RAIL_ITEM_ATTRIBUTE } from './AppRailButton'
import {
  applyVisibleRailLayout,
  joinRailLayout,
  moveRailLayoutItem,
  type AppRailLayoutId,
  type AppRailMovableId
} from '../../../../shared/settings/app-rail-destination-order'

const HOLD_MS = 250
const MOVE_TOLERANCE_PX = 5
const RAIL_GAP_PX = 14
const RAIL_TOP_PADDING_PX = 8

type Group = 'top' | 'bottom'
type Slot = {
  id: AppRailMovableId
  element: HTMLElement
  center: number
  group: Group
  index: number
}
type Drag = {
  id: AppRailMovableId
  pointerId: number
  startY: number
  holdTimer: number
  held: boolean
  slots: Slot[]
  tail: HTMLElement | null
  from: Slot
  pitch: number
  gapMid: number
  minCenter: number
  maxCenter: number
  targetGroup: Group
  targetIndex: number
}

function itemElement(toolbar: Element, id: string): HTMLElement | null {
  return toolbar.querySelector<HTMLElement>(`[${APP_RAIL_ITEM_ATTRIBUTE}="${id}"]`)
}

/** Press and hold any rail item, then drag it up, down or into the other group; Alt+Up/Down moves the focused item. */
export function useAppRailReorder(
  fullLayout: readonly AppRailLayoutId[],
  top: readonly AppRailMovableId[],
  bottom: readonly AppRailMovableId[]
) {
  const dragRef = useRef<Drag | null>(null)
  const suppressClickRef = useRef(false)

  const commit = useCallback(
    (next: readonly AppRailLayoutId[]) => {
      const visible = joinRailLayout(top, bottom)
      appStoreActions.updateAppRailPreferences({
        appRailDestinationOrder: applyVisibleRailLayout(fullLayout, visible, next)
      })
    },
    [fullLayout, top, bottom]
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
      for (const element of [...drag.slots.map((slot) => slot.element), drag.tail]) {
        if (element) {
          element.style.transform = ''
          element.style.transition = ''
          element.style.zIndex = ''
          element.style.cursor = ''
        }
      }
      // The click that ends a drag must not open the page; the click fires before this timer.
      window.setTimeout(() => (suppressClickRef.current = false), 0)
      const unchanged = drag.targetGroup === drag.from.group && drag.targetIndex === drag.from.index
      if (apply && !unchanged) {
        commit(
          moveRailLayoutItem(
            joinRailLayout(top, bottom),
            drag.id,
            drag.targetGroup,
            drag.targetIndex
          )
        )
      }
    },
    [commit, top, bottom]
  )

  const reorderProps = useCallback(
    (id: AppRailMovableId) => ({
      onPointerDown: (event: React.PointerEvent<HTMLButtonElement>) => {
        const toolbar = event.currentTarget.closest('[role="toolbar"]')
        if (event.button !== 0 || !toolbar) {
          return
        }
        const slots = (
          [
            ...top.map((itemId, index) => [itemId, 'top', index] as const),
            ...bottom.map((itemId, index) => [itemId, 'bottom', index] as const)
          ] as const
        ).flatMap(([itemId, group, index]) => {
          const element = itemElement(toolbar, itemId)
          if (!element) {
            return []
          }
          const rect = element.getBoundingClientRect()
          return [{ id: itemId, element, center: rect.top + rect.height / 2, group, index }]
        })
        const from = slots.find((slot) => slot.id === id)
        const account = itemElement(toolbar, 'account')
        if (!from || !account) {
          return
        }
        const tail = itemElement(toolbar, 'more') ?? itemElement(toolbar, 'customize')
        const height = from.element.getBoundingClientRect().height
        const hasTopSlots = slots.some((slot) => slot.group === 'top')
        const firstBottom = slots.find((slot) => slot.group === 'bottom')
        const toolbarTop = toolbar.getBoundingClientRect().top
        const accountTop = account.getBoundingClientRect().top
        const topEdge = tail?.getBoundingClientRect().bottom ?? toolbarTop + RAIL_TOP_PADDING_PX
        const bottomEdge = firstBottom?.element.getBoundingClientRect().top ?? accountTop
        const pitch = height + RAIL_GAP_PX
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
          for (const slot of drag.slots) {
            slot.element.style.transition = slot.id === id ? 'none' : 'transform 150ms ease'
          }
          if (drag.tail) {
            drag.tail.style.transition = 'transform 150ms ease'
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
          slots,
          tail,
          from,
          pitch,
          gapMid: (topEdge + bottomEdge) / 2,
          minCenter: hasTopSlots ? toolbarTop + RAIL_TOP_PADDING_PX + height / 2 : from.center,
          maxCenter: accountTop - RAIL_GAP_PX - height / 2,
          targetGroup: from.group,
          targetIndex: from.index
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
        const { slots, from, pitch } = drag
        const minCenter = Math.min(drag.minCenter, from.center)
        const draggedCenter = Math.min(Math.max(from.center + dy, minCenter), drag.maxCenter)
        const group: Group = draggedCenter > drag.gapMid ? 'bottom' : 'top'
        const index = slots.filter(
          (slot) => slot.id !== from.id && slot.group === group && slot.center <= draggedCenter
        ).length
        drag.targetGroup = group
        drag.targetIndex = index
        const crossing = group !== from.group
        const shiftOf = (slot: Slot): number => {
          if (slot.id === from.id) {
            return draggedCenter - from.center
          }
          if (!crossing) {
            if (slot.group !== group) {
              return 0
            }
            return from.index < slot.index && slot.index <= index
              ? -pitch
              : index <= slot.index && slot.index < from.index
                ? pitch
                : 0
          }
          if (slot.group === from.group) {
            return from.group === 'top'
              ? slot.index > from.index
                ? -pitch
                : 0
              : slot.index < from.index
                ? pitch
                : 0
          }
          return group === 'top'
            ? slot.index >= index
              ? pitch
              : 0
            : slot.index < index
              ? -pitch
              : 0
        }
        for (const slot of slots) {
          const shift = shiftOf(slot)
          slot.element.style.transform = shift === 0 ? '' : `translateY(${shift}px)`
        }
        if (drag.tail) {
          const tailShift = !crossing
            ? 0
            : group === 'top'
              ? pitch
              : from.group === 'top'
                ? -pitch
                : 0
          drag.tail.style.transform = tailShift === 0 ? '' : `translateY(${tailShift}px)`
        }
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
    [finish, top, bottom]
  )

  /** Alt+Up/Down on a focused rail item moves it one place, across the gap into the other group; returns whether the key was taken. */
  const moveByKey = useCallback(
    (event: React.KeyboardEvent): boolean => {
      if (!event.altKey || (event.key !== 'ArrowUp' && event.key !== 'ArrowDown')) {
        return false
      }
      const itemId =
        event.target instanceof HTMLElement
          ? event.target.getAttribute(APP_RAIL_ITEM_ATTRIBUTE)
          : null
      const sequence = joinRailLayout(top, bottom)
      const id = [...top, ...bottom].find((candidate) => candidate === itemId)
      if (!id) {
        return false
      }
      event.preventDefault()
      const from = sequence.indexOf(id)
      const to = from + (event.key === 'ArrowDown' ? 1 : -1)
      if (to < 0 || to >= sequence.length) {
        return true
      }
      const next = [...sequence]
      next[from] = sequence[to]
      next[to] = id
      const focusTarget = event.target
      commit(next)
      // Re-ordering moves the button in the DOM, which drops its focus.
      requestAnimationFrame(() => focusTarget instanceof HTMLElement && focusTarget.focus())
      return true
    },
    [commit, top, bottom]
  )

  return { reorderProps, moveByKey }
}
