import { ActionIcon, Badge, Box, Group, Paper, Progress, Text, ThemeIcon } from '@mantine/core'

import { Check, Repeat2, Users, X } from 'lucide-react'

import { type GroupMeetup, type HobbyGroup, type Profile } from '../../api/communityApi'

import IconText from '../shared/IconText'

import { meetingPresentation } from '../../utils/groupMeetups'
import MeetingTimeDetails from './MeetingTimeDetails'
import MeetingActions from './MeetingActions'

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
    onRsvp: (meeting: GroupMeetup, going: boolean) => void
    onConfirm: (meeting: GroupMeetup) => void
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
        onRsvp,
        onConfirm,
    } = componentProps

    const presentation = meetingPresentation(group, meeting, current.id, { uniqueLeader, highestAvailability })
    const {
        confirmed: isConfirmed,
        leading,
        dayLabel,
        startLabel,
        endLabel,
        slotLabel,
        canCancel,
        canConfirm,
    } = presentation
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
                <MeetingTimeDetails
                    meeting={meeting}
                    compact={compact}
                    timeZone={timeZone}
                    dayLabel={dayLabel}
                    startLabel={startLabel}
                    endLabel={endLabel}
                />
                <Group gap={6} justify={compact ? 'space-between' : 'flex-end'} w={compact ? '100%' : undefined}>
                    <MeetingStatusBadge confirmed={isConfirmed} leading={leading} />
                    {canCancel && (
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
            <MeetingAttendance
                meeting={meeting}
                memberCount={group.memberCount}
                compact={compact}
                available={presentation.available}
                percent={presentation.percent}
            />
            <MeetingActions
                group={group}
                meeting={meeting}
                compact={compact}
                busy={busy}
                canConfirm={canConfirm}
                slotLabel={slotLabel}
                onRsvp={onRsvp}
                onConfirm={onConfirm}
            />
            <Text fz={compact ? 10 : 11} c="dimmed" mt={12} style={{ overflowWrap: 'anywhere' }}>
                Suggested by {meeting.proposedBy.name}
            </Text>
        </Paper>
    )
}

type MeetingAttendanceProps = {
    meeting: GroupMeetup
    memberCount: number
    compact: boolean
    available: string
    percent: number
}

const MeetingAttendance = ({ meeting, memberCount, compact, available, percent }: MeetingAttendanceProps) => {
    return (
        <Box mt={compact ? 12 : 18} mb={10}>
            <Group justify="space-between" gap={4} fz={compact ? 11 : 12} c="dimmed">
                <IconText icon={Users}>
                    <Text span inherit fw={700} c="var(--mantine-color-text)">
                        {meeting.goingCount}
                    </Text>{' '}
                    / {memberCount} {available}
                </IconText>
                <span>{meeting.goingCount === memberCount && memberCount > 0 ? 'Everyone' : `${percent}%`}</span>
            </Group>
            <Progress.Root size={6} mt={8}>
                <Progress.Section
                    value={percent}
                    aria-label={`${meeting.goingCount} of ${memberCount} members ${available}`}
                />
            </Progress.Root>
        </Box>
    )
}
