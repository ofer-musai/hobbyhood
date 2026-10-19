import { useState, type FormEvent } from 'react'

import { Alert, Box, Button, Divider, Group, Title } from '@mantine/core'

import { Plus, Repeat2 } from 'lucide-react'

import { communityApi, type GroupMeetup, type HobbyGroup, type Profile } from '../../api/communityApi'

import { newTimeDraft, serializeTime } from '../../utils/groups'

import Dialog from '../shared/Dialog'

import ConfirmDialog from '../shared/ConfirmDialog'

import IconText from '../shared/IconText'

import TimeFields from './TimeFields'

import { slotDay } from '../../utils/groupMeetups'

import WeeklyAvailability, { ConfirmedMeetings, type MeetingListProps } from './WeeklyAvailability'

type GroupMeetupsProps = {
    group: HobbyGroup
    meetings: GroupMeetup[]
    current: Profile
    onChanged: () => void
}

const useGroupMeetups = ({ group, meetings, current, onChanged }: GroupMeetupsProps) => {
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
    const confirmCancel = () => {
        if (!cancel) return
        void act(`groups/${group.id}/meetups/${cancel.id}/respond`, 'POST', {
            action: 'cancel',
            revision: cancel.revision,
        })
    }
    const cardProps: Omit<MeetingListProps, 'meetings'> = {
        group,
        current,
        busy,
        uniqueLeader,
        highestAvailability,
        timeZone,
        onCancel: setCancel,
        onRsvp: (meeting, going) => void act(`groups/${group.id}/meetups/${meeting.id}/rsvp`, 'PUT', { going }),
        onConfirm: (meeting) =>
            void act(`groups/${group.id}/meetups/${meeting.id}/respond`, 'POST', {
                action: 'confirm',
                revision: meeting.revision,
            }),
    }
    return {
        editor,
        setEditor,
        draft,
        setDraft,
        busy,
        error,
        cancel,
        setCancel,
        proposed,
        confirmed,
        timeZone,
        suggestTime,
        propose,
        confirmCancel,
        cardProps,
    }
}

type MeetingProposalDialogProps = {
    draft: ReturnType<typeof newTimeDraft>
    busy: boolean
    error: string
    onChange: (draft: ReturnType<typeof newTimeDraft>) => void
    onClose: () => void
    onSubmit: (event: FormEvent) => Promise<void>
}

const MeetingProposalDialog = (props: MeetingProposalDialogProps) => {
    const { draft, busy, error, onChange, onClose, onSubmit } = props
    return (
        <Dialog title="Suggest a weekly time" onClose={onClose} busy={busy}>
            <form onSubmit={(event) => void onSubmit(event)}>
                <TimeFields value={draft} onChange={onChange} />
                {error && (
                    <Alert color="red" mt="sm">
                        {error}
                    </Alert>
                )}
                <Divider mt={24} mb={19} />
                <Group justify="flex-end" gap={9}>
                    <Button variant="default" disabled={busy} onClick={onClose}>
                        Cancel
                    </Button>
                    <Button type="submit" loading={busy} leftSection={<Plus size={15} />}>
                        Send proposal
                    </Button>
                </Group>
            </form>
        </Dialog>
    )
}

const GroupMeetups = (props: GroupMeetupsProps) => {
    const {
        editor,
        setEditor,
        draft,
        setDraft,
        busy,
        error,
        cancel,
        setCancel,
        proposed,
        confirmed,
        timeZone,
        suggestTime,
        propose,
        confirmCancel,
        cardProps,
    } = useGroupMeetups(props)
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
            <ConfirmedMeetings meetings={confirmed} {...cardProps} />
            <WeeklyAvailability meetings={proposed} onSuggest={suggestTime} {...cardProps} />
            {editor && (
                <MeetingProposalDialog
                    draft={draft}
                    busy={busy}
                    error={error}
                    onChange={setDraft}
                    onClose={() => setEditor(false)}
                    onSubmit={propose}
                />
            )}
            {cancel && (
                <ConfirmDialog
                    title="Remove this weekly time?"
                    message="This recurring time and its availability votes will be removed for the whole group."
                    busy={busy}
                    onClose={() => setCancel(null)}
                    onConfirm={confirmCancel}
                />
            )}
        </Box>
    )
}

export default GroupMeetups
