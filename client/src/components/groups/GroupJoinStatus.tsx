import { Badge, Button } from '@mantine/core'

import { Check, Users } from 'lucide-react'

import { type HobbyGroup } from '../../api/communityApi'

type GroupJoinStatusProps = {
    group: HobbyGroup
    busy: boolean
    onJoin: () => void
}

export const GroupJoinStatus = ({ group, busy, onJoin }: GroupJoinStatusProps) => {
    if (group.membershipStatus === 'none') {
        return (
            <Button disabled={busy} leftSection={<Users size={17} />} onClick={onJoin}>
                Request to join
            </Button>
        )
    }

    return (
        <Badge
            size="lg"
            radius="sm"
            tt="none"
            fw={500}
            variant="light"
            color={group.membershipStatus === 'pending' ? 'yellow' : 'forest'}
            leftSection={<Check size={14} />}
        >
            {group.membershipStatus === 'owner'
                ? 'Group owner'
                : group.membershipStatus === 'member'
                  ? 'Member'
                  : 'Awaiting owner approval'}
        </Badge>
    )
}
