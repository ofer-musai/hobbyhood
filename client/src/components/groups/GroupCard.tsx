import { Card } from '@mantine/core'

import { Link } from 'react-router-dom'

import { type GroupCardProps } from './GroupCard.types'

import { GroupMembershipIndicator } from './GroupMembershipIndicator'

import { GroupCardContent } from './GroupCardContent'

const GroupCard = ({ group, compact = false, active = false, onHoverChange, onFocusChange }: GroupCardProps) => {
    const status =
        group.membershipStatus === 'owner'
            ? 'Your group'
            : group.membershipStatus === 'member'
              ? 'Member'
              : group.membershipStatus === 'pending'
                ? 'Request pending'
                : ''
    return (
        <Card
            component={Link}
            to={`/groups/${group.id}`}
            withBorder
            radius="md"
            padding={compact ? 10 : 0}
            shadow={active ? 'sm' : undefined}
            aria-label={`Open ${group.name}${status ? `, ${status}` : ''}`}
            style={{
                borderColor: active ? '#6a9b80' : undefined,
                boxShadow: active ? '0 0 0 1px #6a9b80' : undefined,
            }}
            onMouseEnter={() => onHoverChange?.(true)}
            onMouseLeave={() => onHoverChange?.(false)}
            onFocus={() => onFocusChange?.(true)}
            onBlur={(event) => {
                if (!event.currentTarget.contains(event.relatedTarget)) onFocusChange?.(false)
            }}
        >
            <GroupMembershipIndicator membershipStatus={group.membershipStatus} status={status} />
            <GroupCardContent group={group} compact={compact} />
        </Card>
    )
}

export default GroupCard
