import { Anchor, Button, Chip, Group } from '@mantine/core'
import { Check, ExternalLink } from 'lucide-react'
import type { GroupMeetup, HobbyGroup } from '../../api/communityApi'
import { calendarLink } from '../../utils/groupMeetups'
import IconText from '../shared/IconText'

type MeetingActionsProps = {
    group: HobbyGroup
    meeting: GroupMeetup
    compact: boolean
    busy: boolean
    canConfirm: boolean
    slotLabel: string
    onRsvp: (meeting: GroupMeetup, going: boolean) => void
    onConfirm: (meeting: GroupMeetup) => void
}

const MeetingActions = (props: MeetingActionsProps) => {
    const { group, meeting, compact, busy, canConfirm, slotLabel, onRsvp, onConfirm } = props
    return (
        <Group justify="space-between" gap={8}>
            <Chip
                checked={meeting.isGoing}
                disabled={busy}
                variant="outline"
                radius="sm"
                w={compact ? '100%' : undefined}
                aria-label={`Available ${slotLabel.toLowerCase()}`}
                onChange={(going) => onRsvp(meeting, going)}
            >
                Works for me
            </Chip>
            {canConfirm && (
                <Button
                    size="xs"
                    fullWidth={compact}
                    disabled={busy}
                    leftSection={<Check size={15} />}
                    onClick={() => onConfirm(meeting)}
                >
                    Confirm weekly time
                </Button>
            )}
            {meeting.status === 'confirmed' && (
                <Anchor href={calendarLink(group, meeting)} target="_blank" rel="noopener noreferrer" fz="sm" fw={600}>
                    <IconText icon={ExternalLink}>Add to calendar</IconText>
                </Anchor>
            )}
        </Group>
    )
}

export default MeetingActions
