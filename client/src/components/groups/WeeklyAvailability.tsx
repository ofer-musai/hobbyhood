import { Box, Button, Center, Group, SimpleGrid, Stack, Text, Title } from '@mantine/core'
import { Plus } from 'lucide-react'
import type { GroupMeetup, HobbyGroup, Profile } from '../../api/communityApi'
import { accent } from '../../app/theme'
import { weekdays } from '../../utils/groups'
import { slotDay } from '../../utils/groupMeetups'
import { MeetingCard } from './MeetingCard'

export type MeetingListProps = {
    meetings: GroupMeetup[]
    group: HobbyGroup
    current: Profile
    busy: boolean
    uniqueLeader: boolean
    highestAvailability: number
    timeZone: string
    onCancel: (meeting: GroupMeetup) => void
    onRsvp: (meeting: GroupMeetup, going: boolean) => void
    onConfirm: (meeting: GroupMeetup) => void
}

type WeeklyAvailabilityProps = MeetingListProps & {
    onSuggest: (day?: number) => void
}

export const ConfirmedMeetings = ({ meetings, ...cardProps }: MeetingListProps) => {
    if (!meetings.length) return null
    return (
        <Box component="section" aria-label="Confirmed weekly times" mb={24}>
            <Group gap={8} mb={12}>
                <Title order={3} fz={14}>
                    Confirmed weekly times
                </Title>
                <Text fz="xs" c="dimmed">
                    {meetings.length}
                </Text>
            </Group>
            <SimpleGrid cols={{ base: 1, md: 2 }} spacing={14}>
                {meetings.map((meeting) => (
                    <MeetingCard key={meeting.id} meeting={meeting} {...cardProps} />
                ))}
            </SimpleGrid>
        </Box>
    )
}

const WeeklyAvailability = ({ meetings, onSuggest, ...cardProps }: WeeklyAvailabilityProps) => {
    return (
        <Box component="section" aria-label="Proposed weekly times" mb={24}>
            <Group justify="space-between" gap={8} mb={12}>
                <Title order={3} fz={14}>
                    Proposed weekly times{' '}
                    <Text span fz="xs" fw={400} c="dimmed">
                        {meetings.length}
                    </Text>
                </Title>
                {!!meetings.length && (
                    <Text fz="xs" c="dimmed">
                        Your availability: {meetings.filter((meeting) => meeting.isGoing).length} of {meetings.length}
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
                        const dayMeetings = meetings.filter((meeting) => slotDay(meeting) === index)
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
                                        <MeetingCard key={meeting.id} meeting={meeting} compact {...cardProps} />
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
                                    onClick={() => onSuggest(index)}
                                >
                                    <Plus size={16} />
                                </Button>
                            </Stack>
                        )
                    })}
                </SimpleGrid>
            </Box>
        </Box>
    )
}

export default WeeklyAvailability
