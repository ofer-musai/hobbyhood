import { ActionIcon, Stack } from '@mantine/core'

import { MapPin, MessageCircle, PanelRightClose, PanelRightOpen, Users } from 'lucide-react'

import { type PanelSection } from './GroupPanel.types'

type PanelRailButtonProps = {
    label: string
    title: string
    Icon: typeof MapPin
    onClick: () => void
    expanded?: boolean
    panelId: string
}

const PanelRailButton = ({ label, title, Icon, onClick, expanded, panelId }: PanelRailButtonProps) => {
    return (
        <ActionIcon
            variant="subtle"
            color="gray"
            size={44}
            aria-label={label}
            title={title}
            aria-controls={panelId}
            aria-expanded={expanded}
            onClick={onClick}
        >
            <Icon size={20} />
        </ActionIcon>
    )
}

type GroupPanelControlsProps = {
    collapsed: boolean
    member: boolean
    panelId: string
    onExpand: (section?: PanelSection) => void
    onCollapse: () => void
}

export const GroupPanelControls = ({ collapsed, member, panelId, onExpand, onCollapse }: GroupPanelControlsProps) => {
    if (collapsed) {
        return (
            <Stack data-panel-rail gap={8} align="center" component="nav" aria-label="Group panel sections">
                <PanelRailButton
                    label="Expand group panel"
                    title="Expand group panel"
                    Icon={PanelRightOpen}
                    onClick={() => onExpand()}
                    expanded={false}
                    panelId={panelId}
                />
                {member && (
                    <>
                        <PanelRailButton
                            label="Open group chat"
                            title="Group chat"
                            Icon={MessageCircle}
                            onClick={() => onExpand('chat')}
                            panelId={panelId}
                        />
                        <PanelRailButton
                            label="Open members"
                            title="Members"
                            Icon={Users}
                            onClick={() => onExpand('members')}
                            panelId={panelId}
                        />
                    </>
                )}
                <PanelRailButton
                    label="Open meeting location"
                    title="Meeting location"
                    Icon={MapPin}
                    onClick={() => onExpand('location')}
                    panelId={panelId}
                />
            </Stack>
        )
    }

    return (
        <ActionIcon
            data-panel-toggle
            variant="subtle"
            color="gray"
            size={44}
            pos="absolute"
            top={0}
            right={0}
            aria-label="Collapse group panel"
            title="Collapse group panel"
            aria-expanded
            aria-controls={panelId}
            onClick={onCollapse}
        >
            <PanelRightClose size={20} />
        </ActionIcon>
    )
}
