import { Group, Text, UnstyledButton, Button } from '@mantine/core'
import { ChevronDown, Compass, Users } from 'lucide-react'
import type { Profile } from '../../api/communityApi'
import Avatar from '../shared/Avatar'
import Brand from '../shared/Brand'

interface Props {
    current: Profile
    view: string
    onNavigate: (view: 'discover' | 'groups') => void
    onProfile: () => void
}

const NavigationButton = ({
    target,
    label,
    Icon,
    view,
    onNavigate,
}: Pick<Props, 'view' | 'onNavigate'> & {
    target: 'discover' | 'groups'
    label: string
    Icon: typeof Compass
}) => {
    return (
        <Button
            variant={view === target ? 'light' : 'subtle'}
            color={view === target ? 'forest' : 'gray'}
            leftSection={<Icon size={17} />}
            aria-current={view === target ? 'page' : undefined}
            onClick={() => onNavigate(target)}
        >
            {label}
        </Button>
    )
}

const AppHeader = ({ current, view, onNavigate, onProfile }: Props) => {
    return (
        <Group h="100%" px={{ base: 17, sm: 32 }} justify="space-between" wrap="nowrap" gap={25}>
            <Brand size={25} />
            <Group component="nav" aria-label="Main navigation" gap="md" visibleFrom="xs">
                <NavigationButton
                    target="discover"
                    label="Discover"
                    Icon={Compass}
                    view={view}
                    onNavigate={onNavigate}
                />
                <NavigationButton
                    target="groups"
                    label="My groups"
                    Icon={Users}
                    view={view}
                    onNavigate={onNavigate}
                />
            </Group>
            <Group gap={26} wrap="nowrap">
                <Text fz={9} c="dimmed" visibleFrom="lg">
                    A LITTLE MORE LOCAL
                </Text>
                <UnstyledButton
                    onClick={onProfile}
                    title="Edit your profile"
                    aria-label="Edit your profile"
                >
                    <Group gap={10} wrap="nowrap">
                        <Avatar profile={current} size={34} />
                        <Group gap={6} visibleFrom="sm">
                            <Text fz="xs" fw={600}>
                                {current.name.split(' ')[0]}
                            </Text>
                            <ChevronDown size={13} />
                        </Group>
                    </Group>
                </UnstyledButton>
            </Group>
        </Group>
    )
}

export default AppHeader
