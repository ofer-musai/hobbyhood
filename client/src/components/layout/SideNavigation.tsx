import { ActionIcon, Flex } from '@mantine/core'
import { CircleHelp, Compass, LogOut, UserRound, Users, type LucideIcon } from 'lucide-react'

interface Props {
    view: string
    horizontal?: boolean
    onNavigate: (view: 'discover' | 'groups') => void
    onProfile: () => void
    onHelp: () => void
    onLogout: () => void
}

export default function SideNavigation({
    view,
    horizontal = false,
    onNavigate,
    onProfile,
    onHelp,
    onLogout,
}: Props) {
    const item = (label: string, Icon: LucideIcon, onClick: () => void, active = false) => (
        <ActionIcon
            size={44}
            variant={active ? 'light' : 'subtle'}
            color={active ? 'forest' : 'gray'}
            title={label}
            aria-label={label}
            aria-current={active ? 'page' : undefined}
            onClick={onClick}
        >
            <Icon size={22} />
        </ActionIcon>
    )
    const direction = horizontal ? 'row' : 'column'
    return (
        <Flex
            component="nav"
            aria-label="Quick navigation"
            direction={direction}
            justify="space-between"
            align="center"
            h="100%"
        >
            <Flex direction={direction} gap={horizontal ? 10 : 16}>
                {item(
                    'Discover groups',
                    Compass,
                    () => onNavigate('discover'),
                    view === 'discover',
                )}
                {item('My groups', Users, () => onNavigate('groups'), view === 'groups')}
                {item('My profile', UserRound, onProfile)}
            </Flex>
            <Flex direction={direction} gap={10}>
                {item('About hobbyhood', CircleHelp, onHelp)}
                {item('Log out', LogOut, onLogout)}
            </Flex>
        </Flex>
    )
}
