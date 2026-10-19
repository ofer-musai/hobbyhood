import { useState } from 'react'

import {
    ActionIcon,
    Box,
    Button,
    Checkbox,
    CloseButton,
    Group,
    Loader,
    NativeSelect,
    Popover,
    SimpleGrid,
    Slider,
    Stack,
    Text,
    TextInput,
    Title,
} from '@mantine/core'

import { ArrowDownUp, ChevronDown, MapPin, Plus, Search } from 'lucide-react'

import type { Profile } from '../api/communityApi'

import { line } from '../app/theme'

import useGroups from '../hooks/useGroups'

import Eyebrow from '../components/shared/Eyebrow'

import { MembershipFilters } from '../components/groups/GroupMembershipFilters'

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

const GroupsPage = (componentProps: GroupsPageProps) => {
    const { current, hobbies, mine = false, revision, onSessionChange, onCreate, onProfile } = componentProps

    const data = useGroups(current, mine, revision, onSessionChange)
    const [filter, setFilter] = useState('all')
    const [hoveredGroupId, setHoveredGroupId] = useState<number | null>(null)
    const [focusedGroupId, setFocusedGroupId] = useState<number | null>(null)
    const activeGroupId = hoveredGroupId ?? focusedGroupId
    const visible = mine
        ? data.groups.filter(
              (group) =>
                  (filter === 'all' || group.membershipStatus === filter) &&
                  `${group.name} ${group.hobby}`.toLowerCase().includes(data.search.toLowerCase()),
          )
        : data.groups
    return (
        <Box
            maw={mine ? 1440 : undefined}
            mx="auto"
            px={{ base: 18, sm: 28, lg: 40 }}
            pt={mine ? { base: 25, sm: 40 } : 16}
            pb={56}
        >
            <Group component="section" justify="space-between" align="center" gap={mine ? 20 : 10} mb={mine ? 26 : 12}>
                <div>
                    {mine && <Eyebrow>YOUR CIRCLES</Eyebrow>}
                    <Title
                        order={1}
                        fz={mine ? { base: 27, sm: 36 } : 22}
                        lh={1.25}
                        my={mine ? 10 : 0}
                        mb={mine ? 10 : 3}
                    >
                        {mine ? 'My groups' : 'Find your group'}
                        <Text span inherit c="forest.7">
                            .
                        </Text>
                    </Title>
                    <Text fz={mine ? 'sm' : 'xs'} c="dimmed">
                        {mine ? `${data.groups.length} groups in your corner` : current.location}
                    </Text>
                </div>
                <Button size={mine ? 'md' : 'sm'} leftSection={<Plus size={17} />} onClick={onCreate}>
                    Create group
                </Button>
            </Group>
            <Group
                component="section"
                aria-label="Group search"
                gap={10}
                pb={mine ? 24 : 10}
                style={{ borderBottom: `1px solid ${line}` }}
            >
                <TextInput
                    flex="1 1 200px"
                    miw={200}
                    size="md"
                    aria-label="Search groups"
                    placeholder="Search groups, hobbies, or places"
                    leftSection={<Search size={18} />}
                    value={data.search}
                    onChange={(event) => data.setSearch(event.target.value)}
                    rightSection={
                        data.search && (
                            <CloseButton
                                title="Clear search"
                                aria-label="Clear search"
                                onClick={() => data.setSearch('')}
                            />
                        )
                    }
                />
                {!mine && (
                    <>
                        <Popover width={264} position="bottom-end" shadow="md" trapFocus>
                            <Popover.Target>
                                <Button
                                    variant="default"
                                    size="md"
                                    w={{ base: '100%', xs: 200 }}
                                    justify="space-between"
                                    aria-label="Filter hobbies"
                                    rightSection={<ChevronDown size={14} />}
                                    fw={500}
                                >
                                    Hobbies&nbsp;
                                    <Text span fz={10} c="dimmed">
                                        {data.selectedHobbies.length} selected
                                    </Text>
                                </Button>
                            </Popover.Target>
                            <Popover.Dropdown role="group" aria-label="Hobbies">
                                <Group
                                    justify="space-between"
                                    gap={8}
                                    pb={10}
                                    style={{ borderBottom: `1px solid ${line}` }}
                                >
                                    <Button
                                        variant="subtle"
                                        size="compact-xs"
                                        onClick={() => data.setSelectedHobbies([...hobbies])}
                                    >
                                        Select all
                                    </Button>
                                    <Button
                                        variant="subtle"
                                        size="compact-xs"
                                        onClick={() => data.setSelectedHobbies([])}
                                    >
                                        Clear
                                    </Button>
                                    <Button
                                        variant="subtle"
                                        size="compact-xs"
                                        onClick={() => data.setSelectedHobbies(null)}
                                    >
                                        My hobbies
                                    </Button>
                                </Group>
                                <Checkbox.Group value={data.selectedHobbies} onChange={data.setSelectedHobbies}>
                                    <SimpleGrid
                                        cols={2}
                                        spacing={8}
                                        verticalSpacing={10}
                                        pt={10}
                                        mah={280}
                                        style={{ overflowY: 'auto' }}
                                    >
                                        {hobbies.map((hobby) => (
                                            <Checkbox key={hobby} value={hobby} label={hobby} size="xs" />
                                        ))}
                                    </SimpleGrid>
                                </Checkbox.Group>
                            </Popover.Dropdown>
                        </Popover>
                        <Stack gap={3} w={{ base: 'auto', xs: 220 }} flex={{ base: 1, xs: 'none' }} miw={140} px={12}>
                            <Group justify="space-between" fz="sm">
                                <span>Distance</span>
                                <Text inherit fw={600} c="forest.7">
                                    {data.radius} km
                                </Text>
                            </Group>
                            <Slider
                                min={1}
                                max={100}
                                step={1}
                                value={data.radius}
                                onChange={data.setRadius}
                                thumbLabel="Search radius"
                                thumbValueText={(value) => `Within ${value} kilometers`}
                                label={null}
                            />
                        </Stack>
                        <ActionIcon
                            variant="subtle"
                            color="gray"
                            size={44}
                            title="Change your location"
                            aria-label="Change your location"
                            onClick={onProfile}
                        >
                            <MapPin size={19} />
                        </ActionIcon>
                    </>
                )}
            </Group>
            <Group justify="space-between" gap={14} mih={mine ? 64 : 44} py={8} fz="sm" c="dimmed">
                <MembershipFilters mine={mine} filter={filter} onChange={setFilter} count={visible.length} />
                <Group gap={8}>
                    {data.loading && <Loader size={16} />}
                    {!mine && (
                        <NativeSelect
                            aria-label="Sort groups"
                            variant="unstyled"
                            size="xs"
                            leftSection={<ArrowDownUp size={14} />}
                            value={data.sort}
                            onChange={(event) => data.setSort(event.target.value)}
                            data={[
                                { value: 'recommended', label: 'For your interests' },
                                { value: 'distance', label: 'Nearest first' },
                            ]}
                        />
                    )}
                </Group>
            </Group>
            <GroupResults
                current={current}
                data={data}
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
