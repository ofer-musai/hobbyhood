import { useState } from 'react'

import { Box, Button, Group, Text, Title } from '@mantine/core'

import { Plus } from 'lucide-react'

import type { Profile } from '../api/communityApi'

import useGroups from '../hooks/useGroups'

import Eyebrow from '../components/shared/Eyebrow'

import GroupSearchControls, { GroupResultsToolbar } from '../components/groups/GroupSearchControls'

import { GroupResults } from '../components/groups/GroupResults'

interface GroupsPageProps {
    current: Profile
    hobbies: string[]
    mine?: boolean
    revision: number
    onSessionChange: (profile: Profile | null) => void
    onCreate: () => void
    onProfile: () => void
}

const useGroupsPage = ({ current, mine = false, revision, onSessionChange }: GroupsPageProps) => {
    const data = useGroups(current, mine, revision, onSessionChange)
    const [filter, setFilter] = useState('all')
    const [hoveredGroupId, setHoveredGroupId] = useState<number | null>(null)
    const [focusedGroupId, setFocusedGroupId] = useState<number | null>(null)
    const visible = mine
        ? data.groups.filter(
              (group) =>
                  (filter === 'all' || group.membershipStatus === filter) &&
                  `${group.name} ${group.hobby}`.toLowerCase().includes(data.search.toLowerCase()),
          )
        : data.groups
    return {
        data,
        filter,
        setFilter,
        activeGroupId: hoveredGroupId ?? focusedGroupId,
        setHoveredGroupId,
        setFocusedGroupId,
        visible,
    }
}

type GroupsPageHeadingProps = {
    mine: boolean
    count: number
    location: string
    onCreate: () => void
}

const GroupsPageHeading = ({ mine, count, location, onCreate }: GroupsPageHeadingProps) => {
    return (
        <Group component="section" justify="space-between" align="center" gap={mine ? 20 : 10} mb={mine ? 26 : 12}>
            <div>
                {mine && <Eyebrow>YOUR CIRCLES</Eyebrow>}
                <Title order={1} fz={mine ? { base: 27, sm: 36 } : 22} lh={1.25} my={mine ? 10 : 0} mb={mine ? 10 : 3}>
                    {mine ? 'My groups' : 'Find your group'}
                    <Text span inherit c="forest.7">
                        .
                    </Text>
                </Title>
                <Text fz={mine ? 'sm' : 'xs'} c="dimmed">
                    {mine ? `${count} groups in your corner` : location}
                </Text>
            </div>
            <Button size={mine ? 'md' : 'sm'} leftSection={<Plus size={17} />} onClick={onCreate}>
                Create group
            </Button>
        </Group>
    )
}

const GroupsPage = (componentProps: GroupsPageProps) => {
    const { current, hobbies, mine = false, onCreate, onProfile } = componentProps
    const { data, filter, setFilter, activeGroupId, setHoveredGroupId, setFocusedGroupId, visible } =
        useGroupsPage(componentProps)
    return (
        <Box
            maw={mine ? 1440 : undefined}
            mx="auto"
            px={{ base: 18, sm: 28, lg: 40 }}
            pt={mine ? { base: 25, sm: 40 } : 16}
            pb={56}
        >
            <GroupsPageHeading mine={mine} count={data.groups.length} location={current.location} onCreate={onCreate} />
            <GroupSearchControls
                search={data.search}
                onSearchChange={data.setSearch}
                selectedHobbies={data.selectedHobbies}
                onHobbiesChange={data.setSelectedHobbies}
                radius={data.radius}
                onRadiusChange={data.setRadius}
                hobbies={hobbies}
                mine={mine}
                onProfile={onProfile}
            />
            <GroupResultsToolbar
                loading={data.loading}
                sort={data.sort}
                onSortChange={data.setSort}
                mine={mine}
                filter={filter}
                count={visible.length}
                onFilterChange={setFilter}
            />
            <GroupResults
                current={current}
                loading={data.loading}
                error={data.error}
                onRetry={data.reload}
                mine={mine}
                visible={visible}
                activeGroupId={activeGroupId}
                onHoveredGroupChange={setHoveredGroupId}
                onFocusedGroupChange={setFocusedGroupId}
                onCreate={onCreate}
            />
        </Box>
    )
}

export default GroupsPage
