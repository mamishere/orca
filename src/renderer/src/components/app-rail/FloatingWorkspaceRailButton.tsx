import React from 'react'
import { PanelsTopLeft } from 'lucide-react'
import { useTranslate } from '@/i18n/use-translate'
import { useAppStore } from '@/store/index'
import { selectFloatingWorkspaceHasUnread } from '@/store/workspaces/floating/floating-workspace-unread-selector'
import { FloatingTerminalIconContextMenu } from '@/components/floating-terminal/trigger/FloatingTerminalIconContextMenu'
import { TOGGLE_FLOATING_TERMINAL_EVENT } from '@/components/floating-terminal/workspace/floating-workspace-open-intent'
import {
  useFloatingWorkspaceShortcutLabel,
  withShortcutHint
} from '@/lib/keyboard/with-shortcut-hint'
import {
  APP_RAIL_ICON_SIZE,
  APP_RAIL_ICON_STROKE_WIDTH,
  AppRailButton,
  RailItem
} from './AppRailButton'

/** The floating workspace's launcher when its location is the left rail. */
export function FloatingWorkspaceRailButton({
  open,
  tabStop,
  reorder
}: {
  open: boolean
  tabStop: boolean
  reorder?: React.ComponentProps<'button'>
}): React.JSX.Element {
  const t = useTranslate()
  const shortcutLabel = useFloatingWorkspaceShortcutLabel('floatingTerminal.toggle')
  const hasUnread = useAppStore(selectFloatingWorkspaceHasUnread)
  const label = open
    ? t('auto.components.app.rail.floatingWorkspace.minimize', 'Minimize floating workspace')
    : t('auto.components.app.rail.floatingWorkspace.show', 'Show floating workspace')
  return (
    <RailItem tooltip={withShortcutHint(label, shortcutLabel)}>
      <FloatingTerminalIconContextMenu
        currentLocation="floating-button"
        className="relative inline-flex"
      >
        <AppRailButton
          itemId="floatingWorkspace"
          icon={
            <PanelsTopLeft
              size={APP_RAIL_ICON_SIZE}
              strokeWidth={APP_RAIL_ICON_STROKE_WIDTH}
              aria-hidden
            />
          }
          label={label}
          pressed={open}
          tabStop={tabStop}
          onClick={() => window.dispatchEvent(new CustomEvent(TOGGLE_FLOATING_TERMINAL_EVENT))}
          {...reorder}
        />
        {!open && hasUnread ? (
          <span
            aria-hidden
            data-floating-terminal-attention
            className="pointer-events-none absolute right-1 top-1 size-1.5 rounded-full bg-amber-500"
          />
        ) : null}
      </FloatingTerminalIconContextMenu>
    </RailItem>
  )
}
