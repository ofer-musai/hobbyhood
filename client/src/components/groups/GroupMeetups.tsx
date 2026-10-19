import { useState, type FormEvent } from 'react'
import {
    ActionIcon,
    Alert,
    Anchor,
    Badge,
    Box,
    Button,
    Center,
    Chip,
    Divider,
    Group,
    Paper,
    Progress,
    SimpleGrid,
    Stack,
    Text,
    ThemeIcon,
    Title,
    VisuallyHidden,
} from '@mantine/core'
import { Check, Clock, ExternalLink, Plus, Repeat2, Users, X } from 'lucide-react'
import {
    communityApi,
    type GroupMeetup,
    type HobbyGroup,
    type Profile,
} from '../../api/communityApi'
import { accent } from '../../app/theme'
import { newTimeDraft, serializeTime, weekdays } from '../../utils/groups'
import Dialog from '../shared/Dialog'
import ConfirmDialog from '../shared/ConfirmDialog'
import IconText from '../shared/IconText'
import TimeFields from './TimeFields'

function calendarLink(group: HobbyGroup, meeting: GroupMeetup) {
    const zone = meeting.timeZoneId ?? 'UTC'
    const format = (date: Date) => {
        const parts = Object.fromEntries(
            new Intl.DateTimeFormat('en-US', {
                timeZone: zone,
                year: 'numeric',
                month: '2-digit',
                day: '2-digit',
                hour: '2-digit',
                minute: '2-digit',
                second: '2-digit',
                hourCycle: 'h23',
            })
                .formatToParts(date)
                .map((part) => [part.type, part.value]),
        )
        return `${parts.year}${parts.month}${parts.day}T${parts.hour}${parts.minute}${parts.second}`
    }
    const start = new Date(meeting.startsAtUtc)
    return `https://calendar.google.com/calendar/render?${new URLSearchParams({ action: 'TEMPLATE', text: group.name, location: group.location, details: meeting.notes, dates: `${format(start)}/${format(new Date(start.getTime() + meeting.durationMinutes * 60000))}`, ctz: zone, recur: 'RRULE:FREQ=WEEKLY' })}`
}

function slotDay(meeting: GroupMeetup) {
    return weekdays.indexOf(
        new Intl.DateTimeFormat('en-US', {
            weekday: 'long',
            timeZone: meeting.timeZoneId ?? 'UTC',
        }).format(new Date(meeting.startsAtUtc)),
    )
}

const MeetingHeading = ({
    meeting,
    compact,
    dayLabel,
}: {
    meeting: GroupMeetup
    compact: boolean
    dayLabel: string
}) => {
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

const MeetingStatusBadge = ({ confirmed, leading }: { confirmed: boolean; leading: boolean }) => {
    if (confirmed) {
        return (
            <Badge variant="light" radius="sm" tt="none" leftSection={<Check size={13} />}>
                Weekly
            </Badge>
        )
    }

    if (leading) {
        return (
            <Badge
                variant="light"
                color="yellow"
                radius="sm"
                tt="none"
                leftSection={<Users size={13} />}
            >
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

const MeetingCard = ({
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
}: MeetingCardProps) => {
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
                boxShadow: meeting.isGoing
                    ? 'inset 0 3px var(--mantine-primary-color-filled)'
                    : undefined,
            }}
        >
            <Group align="flex-start" gap={compact ? 6 : 12} wrap={compact ? 'wrap' : 'nowrap'}>
                {!compact && (
                    <ThemeIcon
                        size={48}
                        h={58}
                        variant="light"
                        color="blue"
                        radius="sm"
                        aria-hidden="true"
                    >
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
                <Group
                    gap={6}
                    justify={compact ? 'space-between' : 'flex-end'}
                    w={compact ? '100%' : undefined}
                >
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
                <Text
                    fz={13}
                    c="dimmed"
                    mt={12}
                    style={{ whiteSpace: 'pre-wrap', overflowWrap: 'anywhere' }}
                >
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
                        {meeting.goingCount === group.memberCount && group.memberCount > 0
                            ? 'Everyone'
                            : `${percent}%`}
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
                            void onAction(
                                `groups/${group.id}/meetups/${meeting.id}/respond`,
                                'POST',
                                { action: 'confirm', revision: meeting.revision },
                            )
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

const GroupMeetups = ({
    group,
    meetings,
    current,
    onChanged,
}: {
    group: HobbyGroup
    meetings: GroupMeetup[]
    current: Profile
    onChanged: () => void
}) => {
    const [editor, setEditor] = useState(false)
    const [draft, setDraft] = useState(newTimeDraft)
    const [busy, setBusy] = useState(false)
    const [error, setError] = useState('')
    const [cancel, setCancel] = useState<GroupMeetup | null>(null)
    const slotTime = (meeting: GroupMeetup) =>
        new Intl.DateTimeFormat('en-GB', {
            timeZone: meeting.timeZoneId ?? 'UTC',
            hour: '2-digit',
            minute: '2-digit',
            hourCycle: 'h23',
        }).format(new Date(meeting.startsAtUtc))
    const visible = meetings
        .filter((meeting) => meeting.status !== 'cancelled')
        .sort(
            (first, second) =>
                slotDay(first) - slotDay(second) || slotTime(first).localeCompare(slotTime(second)),
        )
    const proposed = visible.filter((meeting) => meeting.status === 'proposed')
    const confirmed = visible.filter((meeting) => meeting.status === 'confirmed')
    const highestAvailability = Math.max(0, ...proposed.map((meeting) => meeting.goingCount))
    const uniqueLeader =
        highestAvailability > 0 &&
        proposed.filter((meeting) => meeting.goingCount === highestAvailability).length === 1
    const timeZone = Intl.DateTimeFormat().resolvedOptions().timeZone
    const suggestTime = (day?: number) => {
        const next = newTimeDraft()
        if (day !== undefined) next.dayOfWeek = day
        setDraft(next)
        setError('')
        setEditor(true)
    }
    const act = async (path: string, method: string, body: unknown) => {
        if (busy) return
        setBusy(true)
        setError('')
        try {
            await communityApi(path, { method, body: JSON.stringify(body) })
            setCancel(null)
            onChanged()
        } catch (error) {
            setError(error instanceof Error ? error.message : 'Unable to update this meeting.')
            onChanged()
        } finally {
            setBusy(false)
        }
    }
    const propose = async (event: FormEvent) => {
        event.preventDefault()
        setBusy(true)
        setError('')
        try {
            await communityApi(`groups/${group.id}/meetups`, {
                method: 'POST',
                body: JSON.stringify(serializeTime(draft)),
            })
            setEditor(false)
            onChanged()
        } catch (error) {
            setError(error instanceof Error ? error.message : 'Unable to propose this time.')
        } finally {
            setBusy(false)
        }
    }
    return (
        <Box component="section" aria-label="Group meetings">
            <Group justify="space-between" gap={16} pt={18} pb={22}>
                <div>
                    <Title order={2} fz={{ base: 20, xs: 22 }} lh={1.3}>
                        Find a weekly time
                    </Title>
                    <IconText icon={Repeat2} size={13} fz="xs" c="dimmed" mt={6}>
                        Every week &middot; {timeZone.replace(/_/g, ' ')}
                    </IconText>
                </div>
                <Button leftSection={<Plus size={16} />} onClick={() => suggestTime()}>
                    Suggest a time
                </Button>
            </Group>
            {error && !editor && (
                <Alert color="red" mb="md">
                    {error}
                </Alert>
            )}
            {!!confirmed.length && (
                <Box component="section" aria-label="Confirmed weekly times" mb={24}>
                    <Group gap={8} mb={12}>
                        <Title order={3} fz={14}>
                            Confirmed weekly times
                        </Title>
                        <Text fz="xs" c="dimmed">
                            {confirmed.length}
                        </Text>
                    </Group>
                    <SimpleGrid cols={{ base: 1, md: 2 }} spacing={14}>
                        {confirmed.map((meeting) => (
                            <MeetingCard
                                key={meeting.id}
                                meeting={meeting}
                                group={group}
                                current={current}
                                busy={busy}
                                uniqueLeader={uniqueLeader}
                                highestAvailability={highestAvailability}
                                timeZone={timeZone}
                                onCancel={setCancel}
                                onAction={act}
                            />
                        ))}
                    </SimpleGrid>
                </Box>
            )}
            <Box component="section" aria-label="Proposed weekly times" mb={24}>
                <Group justify="space-between" gap={8} mb={12}>
                    <Title order={3} fz={14}>
                        Proposed weekly times{' '}
                        <Text span fz="xs" fw={400} c="dimmed">
                            {proposed.length}
                        </Text>
                    </Title>
                    {!!proposed.length && (
                        <Text fz="xs" c="dimmed">
                            Your availability:{' '}
                            {proposed.filter((meeting) => meeting.isGoing).length} of{' '}
                            {proposed.length}
                        </Text>
                    )}
                </Group>
                <Box
                    role="region"
                    aria-label="Weekly availability"
                    tabIndex={0}
                    maw="100%"
                    pb={10}
                    style={{ overflowX: 'auto', scrollbarWidth: 'thin' }}
                >
                    <SimpleGrid cols={7} spacing={8} miw={7 * 168}>
                        {weekdays.map((day, index) => {
                            const dayMeetings = proposed.filter(
                                (meeting) => slotDay(meeting) === index,
                            )
                            return (
                                <Stack
                                    component="section"
                                    key={day}
                                    aria-label={day}
                                    gap={10}
                                    p={8}
                                    bg="#edf2f5"
                                    miw={0}
                                    style={{ borderTop: '2px solid #d5dfe6' }}
                                >
                                    <Text ta="center" ff="heading" fz={13} fw={700} pt={5} pb={4}>
                                        {day}
                                    </Text>
                                    <Stack gap={10} mih={176} flex={1}>
                                        {dayMeetings.map((meeting) => (
                                            <MeetingCard
                                                key={meeting.id}
                                                meeting={meeting}
                                                group={group}
                                                current={current}
                                                compact
                                                busy={busy}
                                                uniqueLeader={uniqueLeader}
                                                highestAvailability={highestAvailability}
                                                timeZone={timeZone}
                                                onCancel={setCancel}
                                                onAction={act}
                                            />
                                        ))}
                                        {!dayMeetings.length && (
                                            <Center mih={140} fz="xs" c="dimmed">
                                                No times
                                            </Center>
                                        )}
                                    </Stack>
                                    <Button
                                        variant="outline"
                                        color="blue"
                                        c={accent}
                                        fullWidth
                                        h={44}
                                        style={{ borderStyle: 'dashed' }}
                                        title={`Suggest a weekly time for ${day}`}
                                        aria-label={`Suggest a weekly time for ${day}`}
                                        onClick={() => suggestTime(index)}
                                    >
                                        <Plus size={16} />
                                    </Button>
                                </Stack>
                            )
                        })}
                    </SimpleGrid>
                </Box>
            </Box>
            {editor && (
                <Dialog title="Suggest a weekly time" onClose={() => setEditor(false)} busy={busy}>
                    <form onSubmit={(event) => void propose(event)}>
                        <TimeFields value={draft} onChange={setDraft} />
                        {error && (
                            <Alert color="red" mt="sm">
                                {error}
                            </Alert>
                        )}
                        <Divider mt={24} mb={19} />
                        <Group justify="flex-end" gap={9}>
                            <Button
                                variant="default"
                                disabled={busy}
                                onClick={() => setEditor(false)}
                            >
                                Cancel
                            </Button>
                            <Button type="submit" loading={busy} leftSection={<Plus size={15} />}>
                                Send proposal
                            </Button>
                        </Group>
                    </form>
                </Dialog>
            )}
            {cancel && (
                <ConfirmDialog
                    title="Remove this weekly time?"
                    message="This recurring time and its availability votes will be removed for the whole group."
                    busy={busy}
                    onClose={() => setCancel(null)}
                    onConfirm={() =>
                        void act(`groups/${group.id}/meetups/${cancel.id}/respond`, 'POST', {
                            action: 'cancel',
                            revision: cancel.revision,
                        })
                    }
                />
            )}
        </Box>
    )
}

export default GroupMeetups
