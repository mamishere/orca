import React from 'react'
import { Layers } from 'lucide-react'
import { useAppStore } from '@/store/index'
import { ActivityRailButton } from './ActivityRailButton'
import { RevealCurrentRailButton } from './RevealCurrentRailButton'
import { WorkspaceBoardRailButton } from './WorkspaceBoardRailButton'
import { FloatingWorkspaceRailButton } from './FloatingWorkspaceRailButton'
import {
  APP_RAIL_ICON_SIZE,
  APP_RAIL_ICON_STROKE_WIDTH,
  AppRailButton,
  RailItem
} from './AppRailButton'
import { WORKSPACE_LIST_REGION_ID } from './app-rail-layout'
import { activateListRailItem, navigateFromRail } from './app-rail-navigation'
import { activateRailDestination, type AppRailDestinationId } from './app-rail-destinations'
import { railDestinationIcon } from './app-rail-destination-presentation'
import {
  APP_RAIL_DESTINATION_IDS,
  type AppRailMovableId
} from '../../../../shared/settings/app-rail-destination-order'

export type AppRailLayoutItemContext = {
  tabStopItem: string
  workspacesLabel: string
  workspacesActive: boolean
  activityActive: boolean
  listShowsWorkspaces: boolean
  listVisible: boolean
  listRegionPresent: boolean
  floatingWorkspaceOpen: boolean
  currentDestination: AppRailDestinationId | null
  label: (id: AppRailDestinationId) => string
  reorder: (id: AppRailMovableId) => React.ComponentProps<'button'>
}

function isDestination(id: AppRailMovableId): id is AppRailDestinationId {
  return APP_RAIL_DESTINATION_IDS.some((candidate) => candidate === id)
}

/** One movable rail item; the rail decides which are shown and in which group. */
export function AppRailLayoutItem({
  id,
  ctx
}: {
  id: AppRailMovableId
  ctx: AppRailLayoutItemContext
}): React.JSX.Element | null {
  const tabStop = ctx.tabStopItem === id
  const reorder = ctx.reorder(id)
  if (isDestination(id)) {
    return (
      <RailItem tooltip={ctx.label(id)}>
        <AppRailButton
          itemId={id}
          icon={railDestinationIcon(id, APP_RAIL_ICON_SIZE, APP_RAIL_ICON_STROKE_WIDTH)}
          label={ctx.label(id)}
          active={id === ctx.currentDestination}
          tabStop={tabStop}
          onClick={() => activateRailDestination(id)}
          {...reorder}
        />
      </RailItem>
    )
  }
  switch (id) {
    case 'workspaces':
      return (
        <RailItem tooltip={ctx.workspacesLabel}>
          <AppRailButton
            itemId="workspaces"
            icon={
              <Layers
                size={APP_RAIL_ICON_SIZE}
                strokeWidth={APP_RAIL_ICON_STROKE_WIDTH}
                aria-hidden
              />
            }
            label={ctx.workspacesLabel}
            active={ctx.workspacesActive}
            // Expansion describes only the content actually in the list column.
            aria-expanded={ctx.listShowsWorkspaces ? ctx.listVisible : undefined}
            aria-controls={
              ctx.listShowsWorkspaces && ctx.listRegionPresent
                ? WORKSPACE_LIST_REGION_ID
                : undefined
            }
            tabStop={tabStop}
            onClick={() => navigateFromRail(() => activateListRailItem(useAppStore, 'workspaces'))}
            {...reorder}
          />
        </RailItem>
      )
    case 'activity':
      return (
        <ActivityRailButton
          active={ctx.activityActive}
          expanded={ctx.listShowsWorkspaces ? undefined : ctx.listVisible}
          controls={
            !ctx.listShowsWorkspaces && ctx.listRegionPresent ? WORKSPACE_LIST_REGION_ID : undefined
          }
          tabStop={tabStop}
          onClick={() => navigateFromRail(() => activateListRailItem(useAppStore, 'activity'))}
          reorder={reorder}
        />
      )
    case 'revealCurrent':
      return <RevealCurrentRailButton tabStop={tabStop} reorder={reorder} />
    case 'workspaceBoard':
      return <WorkspaceBoardRailButton tabStop={tabStop} reorder={reorder} />
    case 'floatingWorkspace':
      return (
        <FloatingWorkspaceRailButton
          open={ctx.floatingWorkspaceOpen}
          tabStop={tabStop}
          reorder={reorder}
        />
      )
    default:
      return null
  }
}
