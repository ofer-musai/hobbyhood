import { lazy, Suspense, type ReactNode } from 'react'

import { Alert, Box, Button, Center, Flex, Loader, SimpleGrid, Stack, Title } from '@mantine/core'

import { Plus, Users } from 'lucide-react'

import type { HobbyGroup, Profile } from '../../api/communityApi'

import GroupCard from './GroupCard'

const GroupDiscoveryMap = lazy(() => import('./GroupDiscoveryMap'))

interface GroupListProps {
    loading: boolean
    error: string
    onRetry: () => void
    mine: boolean
    visible: HobbyGroup[]
    activeGroupId: number | null
    onHoveredGroupChange: (id: number | null) => void
    onFocusedGroupChange: (id: number | null) => void
    onCreate: () => void
}

type GroupListLayoutProps = {
    mine: boolean
    loading: boolean
    children: ReactNode
}

const GroupListLayout = ({ mine, loading, children }: GroupListLayoutProps) => {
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

const GroupList = (componentProps: GroupListProps) => {
    const {
        loading,
        error,
        onRetry,
        mine,
        visible,
        activeGroupId,
        onHoveredGroupChange,
        onFocusedGroupChange,
        onCreate,
    } = componentProps

    if (error) {
        return (
            <Stack align="center" py={55}>
                <Alert color="red">{error}</Alert>
                <Button variant="default" onClick={onRetry}>
                    Try again
                </Button>
            </Stack>
        )
    }

    if (!visible.length && !loading) {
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
        <GroupListLayout mine={mine} loading={loading}>
            {visible.map((group) => (
                <GroupCard
                    key={group.id}
                    group={group}
                    compact={!mine}
                    active={!mine && activeGroupId === group.id}
                    onHoverChange={mine ? undefined : (hovered) => onHoveredGroupChange(hovered ? group.id : null)}
                    onFocusChange={mine ? undefined : (focused) => onFocusedGroupChange(focused ? group.id : null)}
                />
            ))}
        </GroupListLayout>
    )
}

type GroupResultsProps = GroupListProps & { current: Profile }

export const GroupResults = ({ current, ...props }: GroupResultsProps) => {
    if (props.mine) return <GroupList {...props} />

    return (
        <Flex direction={{ base: 'column-reverse', md: 'row' }} gap={24} align={{ base: 'stretch', md: 'flex-start' }}>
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
                        groups={props.error ? [] : props.visible}
                        current={current}
                        activeGroupId={props.activeGroupId}
                    />
                </Suspense>
            </Box>
        </Flex>
    )
}
