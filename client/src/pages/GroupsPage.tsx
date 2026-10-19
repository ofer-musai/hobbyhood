import { lazy, Suspense, useState, type ReactNode } from 'react'
import {
    ActionIcon,
    Alert,
    Box,
    Button,
    Center,
    Checkbox,
    CloseButton,
    Flex,
    Group,
    Loader,
    NativeSelect,
    Popover,
    SegmentedControl,
    SimpleGrid,
    Slider,
    Stack,
    Text,
    TextInput,
    Title,
} from '@mantine/core'
import { ArrowDownUp, ChevronDown, Compass, MapPin, Plus, Search, Users } from 'lucide-react'
import type { HobbyGroup, Profile } from '../api/communityApi'
import { line } from '../app/theme'
import useGroups from '../hooks/useGroups'
import GroupCard from '../components/groups/GroupCard'
import Eyebrow from '../components/shared/Eyebrow'
import IconText from '../components/shared/IconText'

const GroupDiscoveryMap = lazy(() => import('../components/groups/GroupDiscoveryMap'))

interface Props {
    current: Profile
    hobbies: string[]
    mine?: boolean
    revision: number
    onSessionChange: (profile: Profile | null) => void
    onCreate: () => void
    onProfile: () => void
}

interface GroupListProps {
    data: ReturnType<typeof useGroups>
    mine: boolean
    visible: HobbyGroup[]
    activeGroupId: number | null
    onHoveredGroupChange: (id: number | null) => void
    onFocusedGroupChange: (id: number | null) => void
    onCreate: () => void
}

const GroupListLayout = ({
    mine,
    loading,
    children,
}: {
    mine: boolean
    loading: boolean
    children: ReactNode
}) => {
    if (mine) {
        return (
            <SimpleGrid cols={{ base: 1, sm: 2, lg: 3, xl: 4 }} spacing={24} aria-busy={loading}>
                {children}
            </SimpleGrid>
        )
    }

    return (
        <Stack gap={8} aria-busy={loading}>
            {children}
        </Stack>
    )
}

const GroupList = ({
    data,
    mine,
    visible,
    activeGroupId,
    onHoveredGroupChange,
    onFocusedGroupChange,
    onCreate,
}: GroupListProps) => {
    if (data.error) {
        return (
            <Stack align="center" py={55}>
                <Alert color="red">{data.error}</Alert>
                <Button variant="default" onClick={data.reload}>
                    Try again
                </Button>
            </Stack>
        )
    }

    if (!visible.length && !data.loading) {
        return (
            <Stack align="center" ta="center" gap={16} py={55} c="dimmed">
                <Users size={35} />
                <Title order={2} fz={17} c="var(--mantine-color-text)">
                    {mine ? 'Your next circle starts here.' : 'No groups here yet.'}
                </Title>
                <Button leftSection={<Plus size={16} />} onClick={onCreate}>
                    Create a group
                </Button>
            </Stack>
        )
    }

    return (
        <GroupListLayout mine={mine} loading={data.loading}>
            {visible.map((group) => (
                <GroupCard
                    key={group.id}
                    group={group}
                    compact={!mine}
                    active={!mine && activeGroupId === group.id}
                    onHoverChange={
                        mine
                            ? undefined
                            : (hovered) => onHoveredGroupChange(hovered ? group.id : null)
                    }
                    onFocusChange={
                        mine
                            ? undefined
                            : (focused) => onFocusedGroupChange(focused ? group.id : null)
                    }
                />
            ))}
        </GroupListLayout>
    )
}

const GroupResults = ({ current, ...props }: GroupListProps & { current: Profile }) => {
    if (props.mine) return <GroupList {...props} />

    return (
        <Flex
            direction={{ base: 'column-reverse', md: 'row' }}
            gap={24}
            align={{ base: 'stretch', md: 'flex-start' }}
        >
            <Box w={{ base: '100%', md: 420 }} miw={0} style={{ flexShrink: 0 }}>
                <GroupList {...props} />
            </Box>
            <Box
                component="section"
                aria-label="Nearby groups map"
                flex={1}
                miw={0}
                h={{ base: 280, sm: 320, md: 'clamp(360px, calc(100dvh - 300px), 760px)' }}
                pos={{ base: 'static', md: 'sticky' }}
                top={100}
            >
                <Suspense
                    fallback={
                        <Center h="100%" bg="#e3ebe3" style={{ borderRadius: 6 }}>
                            <Loader size="sm" />
                        </Center>
                    }
                >
                    <GroupDiscoveryMap
                        groups={props.data.error ? [] : props.visible}
                        current={current}
                        activeGroupId={props.activeGroupId}
                    />
                </Suspense>
            </Box>
        </Flex>
    )
}

const MembershipFilters = ({
    mine,
    filter,
    onChange,
    count,
}: {
    mine: boolean
    filter: string
    onChange: (value: string) => void
    count: number
}) => {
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

const GroupsPage = ({
    current,
    hobbies,
    mine = false,
    revision,
    onSessionChange,
    onCreate,
    onProfile,
}: Props) => {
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
            <Group
                component="section"
                justify="space-between"
                align="center"
                gap={mine ? 20 : 10}
                mb={mine ? 26 : 12}
            >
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
                <Button
                    size={mine ? 'md' : 'sm'}
                    leftSection={<Plus size={17} />}
                    onClick={onCreate}
                >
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
                                <Checkbox.Group
                                    value={data.selectedHobbies}
                                    onChange={data.setSelectedHobbies}
                                >
                                    <SimpleGrid
                                        cols={2}
                                        spacing={8}
                                        verticalSpacing={10}
                                        pt={10}
                                        mah={280}
                                        style={{ overflowY: 'auto' }}
                                    >
                                        {hobbies.map((hobby) => (
                                            <Checkbox
                                                key={hobby}
                                                value={hobby}
                                                label={hobby}
                                                size="xs"
                                            />
                                        ))}
                                    </SimpleGrid>
                                </Checkbox.Group>
                            </Popover.Dropdown>
                        </Popover>
                        <Stack
                            gap={3}
                            w={{ base: 'auto', xs: 220 }}
                            flex={{ base: 1, xs: 'none' }}
                            miw={140}
                            px={12}
                        >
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
                <MembershipFilters
                    mine={mine}
                    filter={filter}
                    onChange={setFilter}
                    count={visible.length}
                />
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
