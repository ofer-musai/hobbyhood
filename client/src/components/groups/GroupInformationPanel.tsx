import { lazy, Suspense, type RefObject } from 'react'
import { Anchor, Box, Center, Divider, Loader } from '@mantine/core'
import { ExternalLink, MapPin, MessageCircle } from 'lucide-react'
import type { GroupDetail, HobbyGroup, Profile } from '../../api/communityApi'
import IconText from '../shared/IconText'
import GroupChat from './GroupChat'
import GroupMembers from './GroupMembers'
import { GroupInformationLayout, PanelSectionTitle } from './GroupInformationLayout'
import { GroupPanelControls } from './GroupPanelControls'
import type { PanelSection } from './GroupPanel.types'

const GroupVenueMap = lazy(() => import('./GroupVenueMap'))

type GroupInformationPanelProps = {
    detail: GroupDetail
    current: Profile
    stacked: boolean
    collapsed: boolean
    panelRef: RefObject<HTMLElement | null>
    busy: boolean
    onExpand: (section?: PanelSection) => void
    onCollapse: () => void
    onDecision: (memberId: number, action: 'approve' | 'decline') => void
    onRemove: (memberId: number, name: string) => void
}

type GroupLocationSectionProps = {
    group: HobbyGroup
    collapsed: boolean
    stacked: boolean
}

const GroupLocationSection = ({ group, collapsed, stacked }: GroupLocationSectionProps) => {
    return (
        <Box component="section" miw={0}>
            <PanelSectionTitle
                section="location"
                Icon={MapPin}
                label="Meeting location"
                collapsed={collapsed}
                stacked={stacked}
            />
            <IconText
                icon={MapPin}
                size={16}
                align="flex-start"
                fz="xs"
                lh={1.7}
                c="dimmed"
                mb={16}
                style={{ overflowWrap: 'anywhere' }}
            >
                {group.location}
            </IconText>
            <Suspense
                fallback={
                    <Center h={200}>
                        <Loader size="sm" />
                    </Center>
                }
            >
                <GroupVenueMap group={group} />
            </Suspense>
            <Anchor
                href={`https://www.openstreetmap.org/?mlat=${group.latitude}&mlon=${group.longitude}#map=16/${group.latitude}/${group.longitude}`}
                target="_blank"
                rel="noopener noreferrer"
                fz="sm"
                fw={600}
                display="inline-block"
                mt={10}
                mb={30}
            >
                <IconText icon={ExternalLink} size={13}>
                    Open map
                </IconText>
            </Anchor>
        </Box>
    )
}

const GroupInformationPanel = (props: GroupInformationPanelProps) => {
    const { detail, current, stacked, collapsed, panelRef, busy, onExpand, onCollapse, onDecision, onRemove } = props
    const { group } = detail
    const member = group.membershipStatus === 'owner' || group.membershipStatus === 'member'
    const panelId = `group-panel-${group.id}`
    return (
        <GroupInformationLayout stacked={stacked} collapsed={collapsed} panelRef={panelRef}>
            {!stacked && (
                <GroupPanelControls
                    collapsed={collapsed}
                    member={member}
                    panelId={panelId}
                    onExpand={onExpand}
                    onCollapse={onCollapse}
                />
            )}
            <Box id={panelId} display={collapsed ? 'none' : undefined}>
                {member && (
                    <>
                        <Box component="section" aria-label="Group chat panel">
                            <PanelSectionTitle
                                section="chat"
                                Icon={MessageCircle}
                                label="Group chat"
                                collapsed={collapsed}
                                stacked={stacked}
                            />
                            <GroupChat key={group.id} group={group} current={current} />
                        </Box>
                        <Divider mt={24} mb={20} />
                        <GroupMembers detail={detail} busy={busy} onDecision={onDecision} onRemove={onRemove} />
                        <Divider mt={24} mb={20} />
                    </>
                )}
                <GroupLocationSection group={group} collapsed={collapsed} stacked={stacked} />
            </Box>
        </GroupInformationLayout>
    )
}

export default GroupInformationPanel
