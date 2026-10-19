import { Badge, Card, Group, Stack, Text, Title } from '@mantine/core'

import { Users } from 'lucide-react'

import type { HobbyGroup } from '../../api/communityApi'

import IconText from '../shared/IconText'

import GroupCover from './GroupCover'

import { GroupDetails } from './GroupDetails'

import { type GroupCardProps } from './GroupCard.types'

interface GroupContentProps {
    group: HobbyGroup
    members: string
}

const CompactGroupContent = ({ group, members }: GroupContentProps) => {
    return (
        <Group wrap="nowrap" align="flex-start" gap={10}>
            <GroupCover
                hobby={group.hobby}
                name={group.name}
                w={{ base: 72, xs: 88 }}
                h={{ base: 72, xs: 88 }}
                radius={4}
            />
            <Stack gap={2} miw={0} flex={1}>
                <Group gap={6} pr={26}>
                    <Badge size="sm" radius="sm" tt="none" variant="light" color="blue">
                        {group.hobby}
                    </Badge>
                    <Badge size="sm" radius="sm" tt="none" variant="light" leftSection={<Users size={11} />}>
                        {members}
                    </Badge>
                    <Badge size="sm" radius="sm" tt="none" variant="light" color="yellow">
                        {group.distance} km away
                    </Badge>
                </Group>
                <Title order={2} fz={14} lh={1.4} my={4} style={{ overflowWrap: 'anywhere' }}>
                    {group.name}
                </Title>
                <GroupDetails group={group} compact />
            </Stack>
        </Group>
    )
}

const GroupContent = ({ group, members }: GroupContentProps) => {
    return (
        <>
            <Card.Section>
                <GroupCover hobby={group.hobby} name={group.name} badge />
            </Card.Section>
            <Stack gap={8} p={19} flex={1}>
                <Group justify="space-between" gap={8} fz="xs" c="dimmed">
                    <IconText icon={Users} size={13}>
                        {members}
                    </IconText>
                    <span>{group.distance} km away</span>
                </Group>
                <Title order={2} fz={17} lh={1.4} mt={5} pr={20} style={{ overflowWrap: 'anywhere' }}>
                    {group.name}
                </Title>
                <Text fz="sm" c="dimmed" lineClamp={2} mb={8}>
                    {group.description || 'A new group in the neighborhood.'}
                </Text>
                <GroupDetails group={group} />
            </Stack>
        </>
    )
}

type GroupCardContentProps = Pick<GroupCardProps, 'group' | 'compact'>

export const GroupCardContent = ({ group, compact = false }: GroupCardContentProps) => {
    const members = `${group.memberCount} ${group.memberCount === 1 ? 'member' : 'members'}`

    if (compact) {
        return <CompactGroupContent group={group} members={members} />
    }

    return <GroupContent group={group} members={members} />
}
