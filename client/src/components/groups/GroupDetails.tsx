import { Text } from '@mantine/core'

import { CalendarDays, MapPin } from 'lucide-react'

import { meetingDate } from '../../utils/groups'

import IconText from '../shared/IconText'

import { type GroupCardProps } from './GroupCard.types'

type GroupDetailsProps = Pick<GroupCardProps, 'group' | 'compact'>

export const GroupDetails = ({ group, compact = false }: GroupDetailsProps) => {
    return (
        <>
            <IconText icon={MapPin} fz={compact ? 11 : 'xs'} c="dimmed">
                <Text inherit truncate>
                    {group.location}
                </Text>
            </IconText>
            <IconText icon={CalendarDays} fz={compact ? 11 : 'xs'} c="dimmed">
                {group.timeOptions[0] ? meetingDate(group.timeOptions[0].startsAtUtc) : 'No upcoming times'}
            </IconText>
        </>
    )
}
