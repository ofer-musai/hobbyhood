import {
    ActionIcon,
    Anchor,
    Badge,
    Box,
    Button,
    Chip,
    Group,
    Paper,
    Progress,
    Text,
    ThemeIcon,
    Title,
    VisuallyHidden,
} from '@mantine/core'

import { Check, Clock, ExternalLink, Repeat2, Users, X } from 'lucide-react'

import { type GroupMeetup, type HobbyGroup, type Profile } from '../../api/communityApi'

import { weekdays } from '../../utils/groups'

import IconText from '../shared/IconText'

import { calendarLink, slotDay } from '../../utils/groupMeetups'

type MeetingHeadingProps = {
    meeting: GroupMeetup
    compact: boolean
    dayLabel: string
}

const MeetingHeading = ({ meeting, compact, dayLabel }: MeetingHeadingProps) => {
    if (compact) {
        return (
            <VisuallyHidden component="h3" id={`meeting-${meeting.id}-title`}>
                Every {dayLabel}
            </VisuallyHidden>
        )
    }

    return (
        <Title order={3} id={`meeting-${meeting.id}-title`} fz={12} fw={500} c="dimmed">
            Every {dayLabel}
        </Title>
    )
}

type MeetingStatusBadgeProps = { confirmed: boolean; leading: boolean }

const MeetingStatusBadge = ({ confirmed, leading }: MeetingStatusBadgeProps) => {
    if (confirmed) {
        return (
            <Badge variant="light" radius="sm" tt="none" leftSection={<Check size={13} />}>
                Weekly
            </Badge>
        )
    }

    if (leading) {
        return (
            <Badge variant="light" color="yellow" radius="sm" tt="none" leftSection={<Users size={13} />}>
                Most availability
            </Badge>
        )
    }

    return null
}

interface MeetingCardProps {
    group: HobbyGroup
    meeting: GroupMeetup
    current: Profile
    compact?: boolean
    busy: boolean
    uniqueLeader: boolean
    highestAvailability: number
    timeZone: string
    onCancel: (meeting: GroupMeetup) => void
    onAction: (path: string, method: string, body: unknown) => Promise<void>
}

export const MeetingCard = (componentProps: MeetingCardProps) => {
    const {
        group,
        meeting,
        current,
        compact = false,
        busy,
        uniqueLeader,
        highestAvailability,
        timeZone,
        onCancel,
        onAction,
    } = componentProps

    const start = new Date(meeting.startsAtUtc)
    const end = new Date(start.getTime() + meeting.durationMinutes * 60000)
    const owner = group.membershipStatus === 'owner'
    const isConfirmed = meeting.status === 'confirmed'
    const leading = !isConfirmed && uniqueLeader && meeting.goingCount === highestAvailability
    const timeFormat = {
        hour: 'numeric',
        minute: '2-digit',
        timeZone: meeting.timeZoneId ?? 'UTC',
    } as const
    const dayLabel = weekdays[slotDay(meeting)]
    const slotLabel = `Every ${dayLabel} at ${start.toLocaleTimeString(undefined, timeFormat)}`
    const available = isConfirmed ? 'going' : 'available'
    const percent = Math.round((meeting.goingCount / Math.max(1, group.memberCount)) * 100)
    return (
        <Paper
            component="article"
            key={meeting.id}
            aria-labelledby={`meeting-${meeting.id}-title`}
            withBorder
            radius="md"
            p={compact ? 10 : 18}
            miw={0}
            bg={isConfirmed ? '#f4faf6' : 'white'}
            style={{
                borderColor: meeting.isGoing || isConfirmed ? '#77a48e' : undefined,
                boxShadow: meeting.isGoing ? 'inset 0 3px var(--mantine-primary-color-filled)' : undefined,
            }}
        >
            <Group align="flex-start" gap={compact ? 6 : 12} wrap={compact ? 'wrap' : 'nowrap'}>
                {!compact && (
                    <ThemeIcon size={48} h={58} variant="light" color="blue" radius="sm" aria-hidden="true">
                        <Repeat2 size={23} />
                    </ThemeIcon>
                )}
                <Box flex={1} miw={0} w={compact ? '100%' : undefined}>
                    <MeetingHeading meeting={meeting} compact={compact} dayLabel={dayLabel} />
                    <Text
                        ff="heading"
                        fz={compact ? 14 : 17}
                        fw={750}
                        lh={1.5}
                        my={compact ? 0 : 3}
                        style={{ overflowWrap: 'anywhere' }}
                    >
                        <time>{start.toLocaleTimeString(undefined, timeFormat)}</time> -{' '}
                        <time>{end.toLocaleTimeString(undefined, timeFormat)}</time>
                    </Text>
                    <IconText icon={Clock} size={13} fz={11} c="dimmed">
                        {meeting.durationMinutes} min
                    </IconText>
                    {meeting.timeZoneId && meeting.timeZoneId !== timeZone && (
                        <Text fz={10} c="dimmed" mt={4} style={{ overflowWrap: 'anywhere' }}>
                            {meeting.timeZoneId.replace(/_/g, ' ')}
                        </Text>
                    )}
                </Box>
                <Group gap={6} justify={compact ? 'space-between' : 'flex-end'} w={compact ? '100%' : undefined}>
                    <MeetingStatusBadge confirmed={isConfirmed} leading={leading} />
                    {(owner || (meeting.proposedBy.id === current.id && !isConfirmed)) && (
                        <ActionIcon
                            variant="subtle"
                            color="gray"
                            size={28}
                            ml="auto"
                            title="Remove weekly time"
                            aria-label={`Remove weekly time ${meeting.id}`}
                            disabled={busy}
                            onClick={() => onCancel(meeting)}
                        >
                            <X size={16} />
                        </ActionIcon>
                    )}
                </Group>
            </Group>
            {meeting.notes && (
                <Text fz={13} c="dimmed" mt={12} style={{ whiteSpace: 'pre-wrap', overflowWrap: 'anywhere' }}>
                    {meeting.notes}
                </Text>
            )}
            <Box mt={compact ? 12 : 18} mb={10}>
                <Group justify="space-between" gap={4} fz={compact ? 11 : 12} c="dimmed">
                    <IconText icon={Users}>
                        <Text span inherit fw={700} c="var(--mantine-color-text)">
                            {meeting.goingCount}
                        </Text>{' '}
                        / {group.memberCount} {available}
                    </IconText>
                    <span>
                        {meeting.goingCount === group.memberCount && group.memberCount > 0 ? 'Everyone' : `${percent}%`}
                    </span>
                </Group>
                <Progress.Root size={6} mt={8}>
                    <Progress.Section
                        value={percent}
                        aria-label={`${meeting.goingCount} of ${group.memberCount} members ${available}`}
                    />
                </Progress.Root>
            </Box>
            <Group justify="space-between" gap={8}>
                <Chip
                    checked={meeting.isGoing}
                    disabled={busy}
                    variant="outline"
                    radius="sm"
                    w={compact ? '100%' : undefined}
                    aria-label={`Available ${slotLabel.toLowerCase()}`}
                    onChange={(going) =>
                        void onAction(`groups/${group.id}/meetups/${meeting.id}/rsvp`, 'PUT', {
                            going,
                        })
                    }
                >
                    Works for me
                </Chip>
                {owner && !isConfirmed && (
                    <Button
                        size="xs"
                        fullWidth={compact}
                        disabled={busy}
                        leftSection={<Check size={15} />}
                        onClick={() =>
                            void onAction(`groups/${group.id}/meetups/${meeting.id}/respond`, 'POST', {
                                action: 'confirm',
                                revision: meeting.revision,
                            })
                        }
                    >
                        Confirm weekly time
                    </Button>
                )}
                {isConfirmed && (
                    <Anchor
                        href={calendarLink(group, meeting)}
                        target="_blank"
                        rel="noopener noreferrer"
                        fz="sm"
                        fw={600}
                    >
                        <IconText icon={ExternalLink}>Add to calendar</IconText>
                    </Anchor>
                )}
            </Group>
            <Text fz={compact ? 10 : 11} c="dimmed" mt={12} style={{ overflowWrap: 'anywhere' }}>
                Suggested by {meeting.proposedBy.name}
            </Text>
        </Paper>
    )
}
