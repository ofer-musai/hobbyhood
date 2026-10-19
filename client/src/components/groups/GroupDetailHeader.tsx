import { ActionIcon, Box, Button, Flex, Group, Stack, Title } from '@mantine/core'
import { ArrowLeft, MapPin, Pencil, Trash2, Users, X } from 'lucide-react'
import { Link } from 'react-router-dom'
import type { HobbyGroup } from '../../api/communityApi'
import { line } from '../../app/theme'
import Eyebrow from '../shared/Eyebrow'
import IconText from '../shared/IconText'
import GroupCover from './GroupCover'
import { GroupJoinStatus } from './GroupJoinStatus'

type GroupDetailHeaderProps = {
    group: HobbyGroup
    stacked: boolean
    busy: boolean
    onEdit: () => void
    onDelete: () => void
    onLeave: () => void
    onJoin: () => void
}

type GroupDetailNavigationProps = {
    owner: boolean
    onEdit: () => void
    onDelete: () => void
}

type GroupMembershipActionsProps = {
    group: HobbyGroup
    stacked: boolean
    busy: boolean
    onLeave: () => void
    onJoin: () => void
}

const GroupDetailNavigation = ({ owner, onEdit, onDelete }: GroupDetailNavigationProps) => {
    return (
        <Group justify="space-between" gap={12} mb={12}>
            <Button
                component={Link}
                to="/groups"
                variant="subtle"
                size="compact-sm"
                leftSection={<ArrowLeft size={16} />}
            >
                All groups
            </Button>
            {owner && (
                <Group gap={8}>
                    <ActionIcon
                        variant="subtle"
                        color="gray"
                        size={44}
                        title="Edit group"
                        aria-label="Edit group"
                        onClick={onEdit}
                    >
                        <Pencil size={18} />
                    </ActionIcon>
                    <ActionIcon
                        variant="subtle"
                        color="gray"
                        size={44}
                        title="Delete group"
                        aria-label="Delete group"
                        onClick={onDelete}
                    >
                        <Trash2 size={18} />
                    </ActionIcon>
                </Group>
            )}
        </Group>
    )
}

const GroupMembershipActions = ({ group, stacked, busy, onLeave, onJoin }: GroupMembershipActionsProps) => {
    return (
        <Stack gap={8} align={stacked ? 'flex-start' : 'flex-end'} style={{ alignSelf: 'flex-start' }}>
            {group.membershipStatus !== 'owner' && group.membershipStatus !== 'none' && (
                <Button
                    variant="default"
                    size="compact-xs"
                    disabled={busy}
                    leftSection={<X size={13} />}
                    onClick={onLeave}
                >
                    {group.membershipStatus === 'pending' ? 'Withdraw request' : 'Leave group'}
                </Button>
            )}
            <GroupJoinStatus group={group} busy={busy} onJoin={onJoin} />
        </Stack>
    )
}

const GroupDetailHeader = (props: GroupDetailHeaderProps) => {
    const { group, stacked, busy, onEdit, onDelete, onLeave, onJoin } = props
    return (
        <>
            <GroupDetailNavigation owner={group.membershipStatus === 'owner'} onEdit={onEdit} onDelete={onDelete} />
            <Group
                component="section"
                align={stacked ? 'flex-start' : 'center'}
                gap={stacked ? 12 : 20}
                pb={20}
                wrap="nowrap"
                style={{ borderBottom: `1px solid ${line}` }}
            >
                <GroupCover
                    hobby={group.hobby}
                    name={group.name}
                    w={stacked ? 72 : 120}
                    h={stacked ? 72 : 112}
                    radius={6}
                />
                <Flex
                    flex={1}
                    miw={0}
                    gap={stacked ? 12 : 20}
                    direction={stacked ? 'column' : 'row'}
                    align={stacked ? 'flex-start' : 'center'}
                >
                    <Box flex={1} miw={0}>
                        <Eyebrow>
                            {group.hobby.toUpperCase()} &middot; {group.distance} KM AWAY
                        </Eyebrow>
                        <Title
                            order={1}
                            fz={{ base: 20, sm: 24 }}
                            lh={1.3}
                            mt={6}
                            mb={10}
                            style={{ overflowWrap: 'anywhere' }}
                        >
                            {group.name}
                        </Title>
                        <Group gap={18} fz="xs" c="dimmed">
                            <IconText icon={Users} size={15}>
                                {group.memberCount} {group.memberCount === 1 ? 'member' : 'members'}
                            </IconText>
                            <IconText icon={MapPin} size={15}>
                                {group.location}
                            </IconText>
                        </Group>
                    </Box>
                    <GroupMembershipActions
                        group={group}
                        stacked={stacked}
                        busy={busy}
                        onLeave={onLeave}
                        onJoin={onJoin}
                    />
                </Flex>
            </Group>
        </>
    )
}

export default GroupDetailHeader
