import { Group, Menu, Text, UnstyledButton } from '@mantine/core'
import { ChevronDown, LogOut, UserRound } from 'lucide-react'
import type { Profile } from '../../api/communityApi'
import Avatar from '../shared/Avatar'
import Brand from '../shared/Brand'

interface AppHeaderProps {
    current: Profile
    onProfile: () => void
    onLogout: () => void
}

const AppHeader = ({ current, onProfile, onLogout }: AppHeaderProps) => {
    return (
        <Group h="100%" px={{ base: 17, sm: 32 }} justify="space-between" wrap="nowrap" gap={25}>
            <Brand size={25} />
            <Group gap={26} wrap="nowrap">
                <Text fz={9} c="dimmed" visibleFrom="lg">
                    A LITTLE MORE LOCAL
                </Text>
                <Menu position="bottom-end" width={190} shadow="md" withinPortal>
                    <Menu.Target>
                        <UnstyledButton title="Account menu" aria-label="Account menu">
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
                    </Menu.Target>
                    <Menu.Dropdown>
                        <Menu.Item leftSection={<UserRound size={16} />} onClick={onProfile}>
                            View profile
                        </Menu.Item>
                        <Menu.Divider />
                        <Menu.Item leftSection={<LogOut size={16} />} onClick={onLogout}>
                            Log out
                        </Menu.Item>
                    </Menu.Dropdown>
                </Menu>
            </Group>
        </Group>
    )
}

export default AppHeader
