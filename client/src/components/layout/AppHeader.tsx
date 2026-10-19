import { Group, Text, UnstyledButton } from '@mantine/core'
import { ChevronDown } from 'lucide-react'
import type { Profile } from '../../api/communityApi'
import Avatar from '../shared/Avatar'
import Brand from '../shared/Brand'

interface AppHeaderProps {
    current: Profile
    onProfile: () => void
}

const AppHeader = ({ current, onProfile }: AppHeaderProps) => {
    return (
        <Group h="100%" px={{ base: 17, sm: 32 }} justify="space-between" wrap="nowrap" gap={25}>
            <Brand size={25} />
            <Group gap={26} wrap="nowrap">
                <Text fz={9} c="dimmed" visibleFrom="lg">
                    A LITTLE MORE LOCAL
                </Text>
                <UnstyledButton onClick={onProfile} title="Edit your profile" aria-label="Edit your profile">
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
