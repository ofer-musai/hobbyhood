import { SegmentedControl } from '@mantine/core'

import { Compass } from 'lucide-react'

import IconText from '../shared/IconText'

type MembershipFiltersProps = {
    mine: boolean
    filter: string
    onChange: (value: string) => void
    count: number
}

export const MembershipFilters = ({ mine, filter, onChange, count }: MembershipFiltersProps) => {
    if (mine) {
        return (
            <SegmentedControl
                aria-label="Membership filters"
                value={filter}
                onChange={onChange}
                data={[
                    { value: 'all', label: 'All groups' },
                    { value: 'owner', label: 'Owned' },
                    { value: 'member', label: 'Joined' },
                    { value: 'pending', label: 'Pending' },
                ]}
            />
        )
    }

    return (
        <IconText icon={Compass} size={15}>
            {count} groups nearby
        </IconText>
    )
}
