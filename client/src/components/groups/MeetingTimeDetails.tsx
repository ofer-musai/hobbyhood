import { Box, Text, Title, VisuallyHidden } from '@mantine/core'
import { Clock } from 'lucide-react'
import type { GroupMeetup } from '../../api/communityApi'
import IconText from '../shared/IconText'

type MeetingHeadingProps = { id: number; compact: boolean; dayLabel: string }
type MeetingTimeDetailsProps = {
    meeting: GroupMeetup
    compact: boolean
    timeZone: string
    dayLabel: string
    startLabel: string
    endLabel: string
}

const MeetingHeading = ({ id, compact, dayLabel }: MeetingHeadingProps) => {
    if (compact)
        return (
            <VisuallyHidden component="h3" id={`meeting-${id}-title`}>
                Every {dayLabel}
            </VisuallyHidden>
        )
    return (
        <Title order={3} id={`meeting-${id}-title`} fz={12} fw={500} c="dimmed">
            Every {dayLabel}
        </Title>
    )
}

const MeetingTimeDetails = (props: MeetingTimeDetailsProps) => {
    const { meeting, compact, timeZone, dayLabel, startLabel, endLabel } = props
    return (
        <Box flex={1} miw={0} w={compact ? '100%' : undefined}>
            <MeetingHeading id={meeting.id} compact={compact} dayLabel={dayLabel} />
            <Text
                ff="heading"
                fz={compact ? 14 : 17}
                fw={750}
                lh={1.5}
                my={compact ? 0 : 3}
                style={{ overflowWrap: 'anywhere' }}
            >
                <time>{startLabel}</time> - <time>{endLabel}</time>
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
    )
}

export default MeetingTimeDetails
