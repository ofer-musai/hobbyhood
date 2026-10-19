import { Badge, Box, Card, Group, Stack, Text, Title, VisuallyHidden } from '@mantine/core'
import { CalendarDays, CircleCheck, Clock3, Crown, MapPin, Users } from 'lucide-react'
import { Link } from 'react-router-dom'
import type { HobbyGroup } from '../../api/communityApi'
import { meetingDate } from '../../utils/groups'
import IconText from '../shared/IconText'
import GroupCover from './GroupCover'

interface Props {
    group: HobbyGroup
    compact?: boolean
    active?: boolean
    onHoverChange?: (hovered: boolean) => void
    onFocusChange?: (focused: boolean) => void
}

const MembershipIcon = ({
    membershipStatus,
}: {
    membershipStatus: HobbyGroup['membershipStatus']
}) => {
    if (membershipStatus === 'owner') return <Crown size={16} aria-hidden="true" />
    if (membershipStatus === 'pending') return <Clock3 size={16} aria-hidden="true" />
    return <CircleCheck size={16} aria-hidden="true" />
}

const GroupMembershipIndicator = ({
    membershipStatus,
    status,
}: {
    membershipStatus: HobbyGroup['membershipStatus']
    status: string
}) => {
    if (!status) return null

    return (
        <Box
            component="span"
            pos="absolute"
            top={8}
            right={8}
            c={membershipStatus === 'pending' ? 'yellow.8' : 'forest.8'}
            title={status}
        >
            <MembershipIcon membershipStatus={membershipStatus} />
            <VisuallyHidden>{status}</VisuallyHidden>
        </Box>
    )
}

const GroupDetails = ({ group, compact = false }: Pick<Props, 'group' | 'compact'>) => {
    return (
        <>
            <IconText icon={MapPin} fz={compact ? 11 : 'xs'} c="dimmed">
                <Text inherit truncate>
                    {group.location}
                </Text>
            </IconText>
            <IconText icon={CalendarDays} fz={compact ? 11 : 'xs'} c="dimmed">
                {group.timeOptions[0]
                    ? meetingDate(group.timeOptions[0].startsAtUtc)
                    : 'No upcoming times'}
            </IconText>
        </>
    )
}

interface GroupContentProps {
    group: HobbyGroup
    members: string
}

const CompactGroupContent = ({ group, members }: GroupContentProps) => {
    return (
        <Group wrap="nowrap" align="flex-start" gap={10}>
            <GroupCover
                hobby={group.hobby}
                name={group.name}
                w={{ base: 72, xs: 88 }}
                h={{ base: 72, xs: 88 }}
                radius={4}
            />
            <Stack gap={2} miw={0} flex={1}>
                <Group gap={6} pr={26}>
                    <Badge size="sm" radius="sm" tt="none" variant="light" color="blue">
                        {group.hobby}
                    </Badge>
                    <Badge
                        size="sm"
                        radius="sm"
                        tt="none"
                        variant="light"
                        leftSection={<Users size={11} />}
                    >
                        {members}
                    </Badge>
                    <Badge size="sm" radius="sm" tt="none" variant="light" color="yellow">
                        {group.distance} km away
                    </Badge>
                </Group>
                <Title order={2} fz={14} lh={1.4} my={4} style={{ overflowWrap: 'anywhere' }}>
                    {group.name}
                </Title>
                <GroupDetails group={group} compact />
            </Stack>
        </Group>
    )
}

const GroupContent = ({ group, members }: GroupContentProps) => {
    return (
        <>
            <Card.Section>
                <GroupCover hobby={group.hobby} name={group.name} badge />
            </Card.Section>
            <Stack gap={8} p={19} flex={1}>
                <Group justify="space-between" gap={8} fz="xs" c="dimmed">
                    <IconText icon={Users} size={13}>
                        {members}
                    </IconText>
                    <span>{group.distance} km away</span>
                </Group>
                <Title
                    order={2}
                    fz={17}
                    lh={1.4}
                    mt={5}
                    pr={20}
                    style={{ overflowWrap: 'anywhere' }}
                >
                    {group.name}
                </Title>
                <Text fz="sm" c="dimmed" lineClamp={2} mb={8}>
                    {group.description || 'A new group in the neighborhood.'}
                </Text>
                <GroupDetails group={group} />
            </Stack>
        </>
    )
}

const GroupCardContent = ({ group, compact = false }: Pick<Props, 'group' | 'compact'>) => {
    const members = `${group.memberCount} ${group.memberCount === 1 ? 'member' : 'members'}`

    if (compact) {
        return <CompactGroupContent group={group} members={members} />
    }

    return <GroupContent group={group} members={members} />
}

const GroupCard = ({
    group,
    compact = false,
    active = false,
    onHoverChange,
    onFocusChange,
}: Props) => {
    const status =
        group.membershipStatus === 'owner'
            ? 'Your group'
            : group.membershipStatus === 'member'
              ? 'Member'
              : group.membershipStatus === 'pending'
                ? 'Request pending'
                : ''
    return (
        <Card
            component={Link}
            to={`/groups/${group.id}`}
            withBorder
            radius="md"
            padding={compact ? 10 : 0}
            shadow={active ? 'sm' : undefined}
            aria-label={`Open ${group.name}${status ? `, ${status}` : ''}`}
            style={{
                borderColor: active ? '#6a9b80' : undefined,
                boxShadow: active ? '0 0 0 1px #6a9b80' : undefined,
            }}
            onMouseEnter={() => onHoverChange?.(true)}
            onMouseLeave={() => onHoverChange?.(false)}
            onFocus={() => onFocusChange?.(true)}
            onBlur={(event) => {
                if (!event.currentTarget.contains(event.relatedTarget)) onFocusChange?.(false)
            }}
        >
            <GroupMembershipIndicator membershipStatus={group.membershipStatus} status={status} />
            <GroupCardContent group={group} compact={compact} />
        </Card>
    )
}

export default GroupCard
