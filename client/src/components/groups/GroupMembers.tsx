import type { ReactNode } from 'react'
import { ActionIcon, Box, Button, Group, Stack, Text, Title } from '@mantine/core'
import { Check, Trash2, Users, X } from 'lucide-react'
import type { GroupDetail, Profile } from '../../api/communityApi'
import { line } from '../../app/theme'
import Avatar from '../shared/Avatar'

interface Props {
    detail: GroupDetail
    busy: boolean
    onDecision: (id: number, action: 'approve' | 'decline') => void
    onRemove: (id: number, name: string) => void
}

const MemberRow = ({
    profile,
    children,
    label,
}: {
    profile: Profile
    children?: ReactNode
    label?: string
}) => {
    return (
        <Group
            component="article"
            gap={12}
            py={17}
            wrap="wrap"
            style={{ borderBottom: `1px solid ${line}` }}
        >
            <Avatar profile={profile} />
            <Box flex="1 1 130px" miw={0}>
                <Group gap={8}>
                    <Text fz={13} fw={600}>
                        {profile.name}
                    </Text>
                    {label && (
                        <Text fz={9} c="forest.6">
                            {label}
                        </Text>
                    )}
                </Group>
                <Text fz={11} c="dimmed" mt={3} style={{ overflowWrap: 'anywhere' }}>
                    {profile.bio || profile.location}
                </Text>
            </Box>
            {children}
        </Group>
    )
}

const GroupMembers = ({ detail, busy, onDecision, onRemove }: Props) => {
    const owner = detail.group.membershipStatus === 'owner'
    const members = [
        detail.group.owner,
        ...detail.members.filter((profile) => profile.id !== detail.group.owner.id),
    ]
    return (
        <Stack component="section" aria-label="Group members" gap={0}>
            {owner && (
                <>
                    <Title order={2} fz={16} mt={4} mb={13}>
                        Join requests{' '}
                        <Text span fz={11} c="dimmed">
                            {detail.requests.length}
                        </Text>
                    </Title>
                    {!detail.requests.length && (
                        <Text fz="xs" c="dimmed">
                            No pending requests.
                        </Text>
                    )}
                    {detail.requests.map((profile) => (
                        <MemberRow key={profile.id} profile={profile}>
                            <Button
                                size="compact-sm"
                                disabled={busy}
                                leftSection={<Check size={14} />}
                                onClick={() => onDecision(profile.id, 'approve')}
                            >
                                Approve
                            </Button>
                            <ActionIcon
                                variant="subtle"
                                color="gray"
                                disabled={busy}
                                title={`Decline ${profile.name}`}
                                aria-label={`Decline ${profile.name}`}
                                onClick={() => onDecision(profile.id, 'decline')}
                            >
                                <X size={17} />
                            </ActionIcon>
                        </MemberRow>
                    ))}
                </>
            )}
            <Title
                order={2}
                fz={16}
                mt={owner ? 27 : 0}
                mb={13}
                data-panel-section="members"
                tabIndex={-1}
            >
                <Group gap={7} component="span">
                    <Users size={18} />
                    Members{' '}
                    <Text span fz={11} c="dimmed">
                        {members.length}
                    </Text>
                </Group>
            </Title>
            {members.map((profile) => (
                <MemberRow
                    key={profile.id}
                    profile={profile}
                    label={profile.id === detail.group.owner.id ? 'Owner' : undefined}
                >
                    {owner && profile.id !== detail.group.owner.id && (
                        <ActionIcon
                            variant="subtle"
                            color="gray"
                            disabled={busy}
                            title={`Remove ${profile.name}`}
                            aria-label={`Remove ${profile.name}`}
                            onClick={() => onRemove(profile.id, profile.name)}
                        >
                            <Trash2 size={16} />
                        </ActionIcon>
                    )}
                </MemberRow>
            ))}
        </Stack>
    )
}

export default GroupMembers
