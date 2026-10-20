import { ActionIcon, Flex } from '@mantine/core'
import { CircleHelp, Compass, LogOut, UserRound, Users, type LucideIcon } from 'lucide-react'

interface SideNavigationProps {
    view: string
    horizontal?: boolean
    onNavigate: (view: 'discover' | 'groups') => void
    onProfile: () => void
    onHelp: () => void
    onLogout: () => void
}

type NavigationIconProps = {
    label: string
    Icon: LucideIcon
    onClick: () => void
    active?: boolean
}

const NavigationIcon = ({ label, Icon, onClick, active = false }: NavigationIconProps) => {
    return (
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
}

const SideNavigation = (componentProps: SideNavigationProps) => {
    const { view, horizontal = false, onNavigate, onProfile, onHelp, onLogout } = componentProps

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
                <NavigationIcon
                    label="Discover groups"
                    Icon={Compass}
                    onClick={() => onNavigate('discover')}
                    active={view === 'discover'}
                />
                <NavigationIcon
                    label="My groups"
                    Icon={Users}
                    onClick={() => onNavigate('groups')}
                    active={view === 'groups'}
                />
                <NavigationIcon label="My profile" Icon={UserRound} onClick={onProfile} active={view === 'profile'} />
            </Flex>
            <Flex direction={direction} gap={10}>
                <NavigationIcon label="About hobbyhood" Icon={CircleHelp} onClick={onHelp} />
                <NavigationIcon label="Log out" Icon={LogOut} onClick={onLogout} />
            </Flex>
        </Flex>
    )
}

export default SideNavigation
