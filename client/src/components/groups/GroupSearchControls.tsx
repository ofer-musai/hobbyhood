import {
    ActionIcon,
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
} from '@mantine/core'
import { ArrowDownUp, ChevronDown, MapPin, Search } from 'lucide-react'
import { line } from '../../app/theme'
import { MembershipFilters } from './GroupMembershipFilters'

type HobbyFilterProps = {
    hobbies: string[]
    selected: string[]
    onChange: (hobbies: string[] | null) => void
}

type GroupSearchControlsProps = {
    search: string
    onSearchChange: (search: string) => void
    selectedHobbies: string[]
    onHobbiesChange: (hobbies: string[] | null) => void
    radius: number
    onRadiusChange: (radius: number) => void
    hobbies: string[]
    mine: boolean
    onProfile: () => void
}

type GroupResultsToolbarProps = {
    loading: boolean
    sort: string
    onSortChange: (sort: string) => void
    mine: boolean
    filter: string
    count: number
    onFilterChange: (filter: string) => void
}

const HobbyFilter = ({ hobbies, selected, onChange }: HobbyFilterProps) => {
    return (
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
                        {selected.length} selected
                    </Text>
                </Button>
            </Popover.Target>
            <Popover.Dropdown role="group" aria-label="Hobbies">
                <Group justify="space-between" gap={8} pb={10} style={{ borderBottom: `1px solid ${line}` }}>
                    <Button variant="subtle" size="compact-xs" onClick={() => onChange([...hobbies])}>
                        Select all
                    </Button>
                    <Button variant="subtle" size="compact-xs" onClick={() => onChange([])}>
                        Clear
                    </Button>
                    <Button variant="subtle" size="compact-xs" onClick={() => onChange(null)}>
                        My hobbies
                    </Button>
                </Group>
                <Checkbox.Group value={selected} onChange={onChange}>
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
    )
}

export const GroupResultsToolbar = (props: GroupResultsToolbarProps) => {
    const { loading, sort, onSortChange, mine, filter, count, onFilterChange } = props
    return (
        <Group justify="space-between" gap={14} mih={mine ? 64 : 44} py={8} fz="sm" c="dimmed">
            <MembershipFilters mine={mine} filter={filter} onChange={onFilterChange} count={count} />
            <Group gap={8}>
                {loading && <Loader size={16} />}
                {!mine && (
                    <NativeSelect
                        aria-label="Sort groups"
                        variant="unstyled"
                        size="xs"
                        leftSection={<ArrowDownUp size={14} />}
                        value={sort}
                        onChange={(event) => onSortChange(event.target.value)}
                        data={[
                            { value: 'recommended', label: 'For your interests' },
                            { value: 'distance', label: 'Nearest first' },
                        ]}
                    />
                )}
            </Group>
        </Group>
    )
}

const GroupSearchControls = (props: GroupSearchControlsProps) => {
    const {
        search,
        onSearchChange,
        selectedHobbies,
        onHobbiesChange,
        radius,
        onRadiusChange,
        hobbies,
        mine,
        onProfile,
    } = props
    return (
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
                value={search}
                onChange={(event) => onSearchChange(event.target.value)}
                rightSection={
                    search && (
                        <CloseButton
                            title="Clear search"
                            aria-label="Clear search"
                            onClick={() => onSearchChange('')}
                        />
                    )
                }
            />
            {!mine && (
                <>
                    <HobbyFilter hobbies={hobbies} selected={selectedHobbies} onChange={onHobbiesChange} />
                    <Stack gap={3} w={{ base: 'auto', xs: 220 }} flex={{ base: 1, xs: 'none' }} miw={140} px={12}>
                        <Group justify="space-between" fz="sm">
                            <span>Distance</span>
                            <Text inherit fw={600} c="forest.7">
                                {radius} km
                            </Text>
                        </Group>
                        <Slider
                            min={1}
                            max={100}
                            step={1}
                            value={radius}
                            onChange={onRadiusChange}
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
    )
}

export default GroupSearchControls
