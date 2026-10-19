import { useState, type FormEvent } from 'react'

import { Alert, Box, Button, Center, Divider, Group, SimpleGrid, Stack, Text, Title } from '@mantine/core'

import { Plus, Repeat2 } from 'lucide-react'

import { communityApi, type GroupMeetup, type HobbyGroup, type Profile } from '../../api/communityApi'

import { accent } from '../../app/theme'

import { newTimeDraft, serializeTime, weekdays } from '../../utils/groups'

import Dialog from '../shared/Dialog'

import ConfirmDialog from '../shared/ConfirmDialog'

import IconText from '../shared/IconText'

import TimeFields from './TimeFields'

import { slotDay } from '../../utils/groupMeetups'

import { MeetingCard } from './MeetingCard'

type GroupMeetupsProps = {
    group: HobbyGroup
    meetings: GroupMeetup[]
    current: Profile
    onChanged: () => void
}

const GroupMeetups = ({ group, meetings, current, onChanged }: GroupMeetupsProps) => {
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
        .sort((first, second) => slotDay(first) - slotDay(second) || slotTime(first).localeCompare(slotTime(second)))
    const proposed = visible.filter((meeting) => meeting.status === 'proposed')
    const confirmed = visible.filter((meeting) => meeting.status === 'confirmed')
    const highestAvailability = Math.max(0, ...proposed.map((meeting) => meeting.goingCount))
    const uniqueLeader =
        highestAvailability > 0 && proposed.filter((meeting) => meeting.goingCount === highestAvailability).length === 1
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
                            Your availability: {proposed.filter((meeting) => meeting.isGoing).length} of{' '}
                            {proposed.length}
                        </Text>
                    )}
                </Group>
                <Box
                    role="region"
                    aria-label="Weekly availability"
                    pos="relative"
                    tabIndex={0}
                    maw="100%"
                    pb={10}
                    style={{ overflowX: 'auto', scrollbarWidth: 'thin' }}
                >
                    <SimpleGrid cols={7} spacing={8} miw={7 * 168}>
                        {weekdays.map((day, index) => {
                            const dayMeetings = proposed.filter((meeting) => slotDay(meeting) === index)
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
                            <Button variant="default" disabled={busy} onClick={() => setEditor(false)}>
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
