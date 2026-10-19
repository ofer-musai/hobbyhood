import { type ReactNode, type Ref } from 'react'

import { AppShell, Box, Title } from '@mantine/core'

import { MapPin } from 'lucide-react'

import { line } from '../../app/theme'

import { type PanelSection } from './GroupPanel.types'

type PanelSectionTitleProps = {
    section: PanelSection
    Icon: typeof MapPin
    label: string
    collapsed: boolean
    stacked: boolean
}

export const PanelSectionTitle = ({ section, Icon, label, collapsed, stacked }: PanelSectionTitleProps) => {
    return (
        <Title
            order={2}
            fz={16}
            mih={44}
            pr={collapsed || stacked ? 0 : 52}
            data-panel-section={section}
            tabIndex={-1}
            display="flex"
            style={{ alignItems: 'center', gap: 8 }}
        >
            <Icon size={18} />
            {label}
        </Title>
    )
}

type GroupInformationLayoutProps = {
    stacked: boolean
    collapsed: boolean
    panelRef: Ref<HTMLElement>
    children: ReactNode
}

export const GroupInformationLayout = ({ stacked, collapsed, panelRef, children }: GroupInformationLayoutProps) => {
    if (stacked) {
        return (
            <Box
                component="section"
                ref={panelRef}
                aria-label="Group information"
                miw={0}
                pt={25}
                mt={24}
                style={{ borderTop: `1px solid ${line}` }}
            >
                {children}
            </Box>
        )
    }

    return (
        <AppShell.Aside
            ref={panelRef}
            aria-label="Group information"
            miw={0}
            p={collapsed ? 4 : 20}
            style={{ overflowY: 'auto', overscrollBehavior: 'contain' }}
        >
            {children}
        </AppShell.Aside>
    )
}
