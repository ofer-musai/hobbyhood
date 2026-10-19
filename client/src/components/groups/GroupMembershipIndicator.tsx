import { Box, VisuallyHidden } from '@mantine/core'

import { CircleCheck, Clock3, Crown } from 'lucide-react'

import type { HobbyGroup } from '../../api/communityApi'

type MembershipIconProps = {
    membershipStatus: HobbyGroup['membershipStatus']
}

const MembershipIcon = ({ membershipStatus }: MembershipIconProps) => {
    if (membershipStatus === 'owner') return <Crown size={16} aria-hidden="true" />
    if (membershipStatus === 'pending') return <Clock3 size={16} aria-hidden="true" />
    return <CircleCheck size={16} aria-hidden="true" />
}

type GroupMembershipIndicatorProps = {
    membershipStatus: HobbyGroup['membershipStatus']
    status: string
}

export const GroupMembershipIndicator = ({ membershipStatus, status }: GroupMembershipIndicatorProps) => {
    if (!status) return null

    return (
        <Box
            component="span"
            pos="absolute"
            top={8}
            right={8}
            c={membershipStatus === 'pending' ? 'yellow.8' : 'forest.8'}
            title={status}
        >
            <MembershipIcon membershipStatus={membershipStatus} />
            <VisuallyHidden>{status}</VisuallyHidden>
        </Box>
    )
}
