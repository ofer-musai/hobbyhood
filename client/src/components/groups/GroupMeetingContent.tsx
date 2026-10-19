import { Badge, Box, Group, Text, Title } from '@mantine/core'

import { CalendarDays, LockKeyhole } from 'lucide-react'

import { type GroupMeetup, type HobbyGroup, type Profile } from '../../api/communityApi'

import { line } from '../../app/theme'

import { meetingDate } from '../../utils/groups'

import GroupMeetups from './GroupMeetups'

import IconText from '../shared/IconText'

type CandidateMeetingTimesProps = { group: HobbyGroup }

const CandidateMeetingTimes = ({ group }: CandidateMeetingTimesProps) => {
    if (!group.timeOptions.length)
        return (
            <Text fz="sm" c="dimmed">
                No upcoming times.
            </Text>
        )

    return (
        <>
            {group.timeOptions.map((time) => (
                <Group key={time.id} gap={9} fz="xs" py={16} style={{ borderBottom: `1px solid ${line}` }}>
                    <CalendarDays size={17} />
                    <span>
                        {meetingDate(time.startsAtUtc)} &middot; {time.durationMinutes} min
                    </span>
                    <Badge
                        size="sm"
                        radius="sm"
                        tt="none"
                        variant="light"
                        color={time.status === 'confirmed' ? 'forest' : 'yellow'}
                    >
                        {time.status === 'confirmed' ? 'Confirmed' : 'Suggested'}
                    </Badge>
                </Group>
            ))}
        </>
    )
}

type GroupMeetingContentProps = {
    group: HobbyGroup
    member: boolean
    meetings: GroupMeetup[]
    current: Profile
    onChanged: () => void
}

export const GroupMeetingContent = ({ group, member, meetings, current, onChanged }: GroupMeetingContentProps) => {
    if (member) return <GroupMeetups group={group} meetings={meetings} current={current} onChanged={onChanged} />

    return (
        <Box component="section" py={22}>
            <IconText icon={LockKeyhole} size={18} gap={9} fz="xs" c="dimmed" pb={25}>
                {group.membershipStatus === 'pending'
                    ? 'Your request is with the owner.'
                    : 'Join this group to take part.'}
            </IconText>
            <Title order={2} fz={15} mb={10}>
                Candidate meeting times
            </Title>
            <CandidateMeetingTimes group={group} />
        </Box>
    )
}
