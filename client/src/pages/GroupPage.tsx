import { lazy, Suspense, useLayoutEffect, useRef, useState } from 'react'

import {
    ActionIcon,
    Alert,
    Anchor,
    Box,
    Button,
    Center,
    Divider,
    Flex,
    Group,
    Loader,
    Stack,
    Text,
    Title,
} from '@mantine/core'

import { useMediaQuery } from '@mantine/hooks'

import { ArrowLeft, ExternalLink, MapPin, MessageCircle, Pencil, Trash2, Users, X } from 'lucide-react'

import { Link, useNavigate, useParams } from 'react-router-dom'

import { communityApi, type Profile } from '../api/communityApi'

import { line } from '../app/theme'

import useGroupDetail from '../hooks/useGroupDetail'

import GroupCover from '../components/groups/GroupCover'

import GroupEditor from '../components/groups/GroupEditor'

import GroupMembers from '../components/groups/GroupMembers'

import GroupChat from '../components/groups/GroupChat'

import ConfirmDialog from '../components/shared/ConfirmDialog'

import Eyebrow from '../components/shared/Eyebrow'

import IconText from '../components/shared/IconText'

import { type PanelSection } from '../components/groups/GroupPanel.types'

import { GroupJoinStatus } from '../components/groups/GroupJoinStatus'

import { GroupMeetingContent } from '../components/groups/GroupMeetingContent'

import { GroupInformationLayout, PanelSectionTitle } from '../components/groups/GroupInformationLayout'

import { GroupPanelControls } from '../components/groups/GroupPanelControls'

const GroupVenueMap = lazy(() => import('../components/groups/GroupVenueMap'))

type GroupPageProps = {
    current: Profile
    hobbies: string[]
    onSessionChange: (profile: Profile | null) => void
    panelCollapsed: boolean
    onPanelCollapsedChange: (collapsed: boolean) => void
}

const GroupPage = ({ current, hobbies, onSessionChange, panelCollapsed, onPanelCollapsedChange }: GroupPageProps) => {
    const { id } = useParams()
    return (
        <GroupDetailPage
            key={id}
            id={Number(id)}
            current={current}
            hobbies={hobbies}
            onSessionChange={onSessionChange}
            panelCollapsed={panelCollapsed}
            onPanelCollapsedChange={onPanelCollapsedChange}
        />
    )
}

type GroupDetailPageProps = {
    id: number
    current: Profile
    hobbies: string[]
    onSessionChange: (profile: Profile | null) => void
    panelCollapsed: boolean
    onPanelCollapsedChange: (collapsed: boolean) => void
}

const GroupDetailPage = (componentProps: GroupDetailPageProps) => {
    const { id, current, hobbies, onSessionChange, panelCollapsed, onPanelCollapsedChange } = componentProps

    const navigate = useNavigate()
    const data = useGroupDetail(id, onSessionChange)
    const stacked = useMediaQuery('(max-width: 48em)') ?? false
    const [editing, setEditing] = useState(false)
    const collapsed = panelCollapsed && !stacked
    const panelRef = useRef<HTMLElement>(null)
    const panelTarget = useRef<PanelSection | undefined>(undefined)
    const expandPanel = (section?: PanelSection) => {
        panelTarget.current = section
        onPanelCollapsedChange(false)
    }
    useLayoutEffect(() => {
        if (stacked) return
        const section = panelTarget.current
        const selector = panelCollapsed
            ? '[data-panel-rail] button'
            : section
              ? `[data-panel-section="${section}"]`
              : '[data-panel-toggle]'
        const target = panelRef.current?.querySelector<HTMLElement>(selector)
        target?.focus({ preventScroll: true })
        if (!panelCollapsed && section) target?.scrollIntoView({ block: 'nearest' })
    }, [panelCollapsed, stacked])
    const [busy, setBusy] = useState(false)
    const [error, setError] = useState('')
    const [confirmation, setConfirmation] = useState<{
        title: string
        message: string
        path: string
        leave?: boolean
    } | null>(null)
    const act = async (path: string, method = 'POST', body?: unknown) => {
        if (busy) return false
        setBusy(true)
        setError('')
        try {
            await communityApi(path, {
                method,
                body: body === undefined ? undefined : JSON.stringify(body),
            })
            data.reload()
            return true
        } catch (error) {
            setError(error instanceof Error ? error.message : 'Unable to update this group.')
            return false
        } finally {
            setBusy(false)
        }
    }
    if (data.error && !data.detail)
        return (
            <Stack align="center" ta="center" gap={16} py={55} role="alert">
                <Title order={1} fz={22}>
                    Group unavailable
                </Title>
                <Text fz="sm" c="dimmed">
                    {data.error}
                </Text>
                <Button component={Link} to="/groups" variant="default">
                    Back to groups
                </Button>
            </Stack>
        )
    if (!data.detail)
        return (
            <Center mih="70dvh">
                <Loader size="sm" />
            </Center>
        )
    const { group } = data.detail
    const owner = group.membershipStatus === 'owner'
    const member = owner || group.membershipStatus === 'member'
    const panelId = `group-panel-${id}`
    return (
        <Box px={{ base: 18, sm: 28, lg: 40 }} pt={24} pb={56}>
            <Flex direction="column">
                <Box flex={1} miw={0}>
                    <Group justify="space-between" gap={12} mb={12}>
                        <Button
                            component={Link}
                            to="/groups"
                            variant="subtle"
                            size="compact-sm"
                            leftSection={<ArrowLeft size={16} />}
                        >
                            All groups
                        </Button>
                        {owner && (
                            <Group gap={8}>
                                <ActionIcon
                                    variant="subtle"
                                    color="gray"
                                    size={44}
                                    title="Edit group"
                                    aria-label="Edit group"
                                    onClick={() => setEditing(true)}
                                >
                                    <Pencil size={18} />
                                </ActionIcon>
                                <ActionIcon
                                    variant="subtle"
                                    color="gray"
                                    size={44}
                                    title="Delete group"
                                    aria-label="Delete group"
                                    onClick={() =>
                                        setConfirmation({
                                            title: 'Delete this group?',
                                            message:
                                                'Members, meeting proposals, RSVPs, and chat messages will be permanently removed.',
                                            path: `groups/${id}`,
                                            leave: true,
                                        })
                                    }
                                >
                                    <Trash2 size={18} />
                                </ActionIcon>
                            </Group>
                        )}
                    </Group>
                    <Group
                        component="section"
                        align={stacked ? 'flex-start' : 'center'}
                        gap={stacked ? 12 : 20}
                        pb={20}
                        wrap="nowrap"
                        style={{ borderBottom: `1px solid ${line}` }}
                    >
                        <GroupCover
                            hobby={group.hobby}
                            name={group.name}
                            w={stacked ? 72 : 120}
                            h={stacked ? 72 : 112}
                            radius={6}
                        />
                        <Flex
                            flex={1}
                            miw={0}
                            gap={stacked ? 12 : 20}
                            direction={stacked ? 'column' : 'row'}
                            align={stacked ? 'flex-start' : 'center'}
                        >
                            <Box flex={1} miw={0}>
                                <Eyebrow>
                                    {group.hobby.toUpperCase()} &middot; {group.distance} KM AWAY
                                </Eyebrow>
                                <Title
                                    order={1}
                                    fz={{ base: 20, sm: 24 }}
                                    lh={1.3}
                                    mt={6}
                                    mb={10}
                                    style={{ overflowWrap: 'anywhere' }}
                                >
                                    {group.name}
                                </Title>
                                <Group gap={18} fz="xs" c="dimmed">
                                    <IconText icon={Users} size={15}>
                                        {group.memberCount} {group.memberCount === 1 ? 'member' : 'members'}
                                    </IconText>
                                    <IconText icon={MapPin} size={15}>
                                        {group.location}
                                    </IconText>
                                </Group>
                            </Box>
                            <Stack
                                gap={8}
                                align={stacked ? 'flex-start' : 'flex-end'}
                                style={{ alignSelf: 'flex-start' }}
                            >
                                {!owner && group.membershipStatus !== 'none' && (
                                    <Button
                                        variant="default"
                                        size="compact-xs"
                                        disabled={busy}
                                        leftSection={<X size={13} />}
                                        onClick={() =>
                                            setConfirmation({
                                                title:
                                                    group.membershipStatus === 'pending'
                                                        ? 'Withdraw your request?'
                                                        : 'Leave this group?',
                                                message:
                                                    'Your membership and RSVPs will be removed. You will need approval to join again.',
                                                path: `groups/${id}/members/${current.id}`,
                                                leave: true,
                                            })
                                        }
                                    >
                                        {group.membershipStatus === 'pending' ? 'Withdraw request' : 'Leave group'}
                                    </Button>
                                )}
                                <GroupJoinStatus
                                    group={group}
                                    busy={busy}
                                    onJoin={() => void act(`groups/${id}/join`)}
                                />
                            </Stack>
                        </Flex>
                    </Group>
                    {(error || data.error) && (
                        <Alert color="red" mt="sm">
                            {error || data.error}
                        </Alert>
                    )}
                    <Text
                        fz={{ base: 13, xs: 14 }}
                        lh={1.85}
                        py={group.description ? 25 : 8}
                        c="dimmed"
                        style={{ whiteSpace: 'pre-wrap', overflowWrap: 'anywhere' }}
                    >
                        {group.description}
                    </Text>
                    <GroupMeetingContent
                        group={group}
                        member={member}
                        meetings={data.meetups}
                        current={current}
                        onChanged={data.reload}
                    />
                </Box>
                <GroupInformationLayout stacked={stacked} collapsed={collapsed} panelRef={panelRef}>
                    {!stacked && (
                        <GroupPanelControls
                            collapsed={collapsed}
                            member={member}
                            panelId={panelId}
                            onExpand={expandPanel}
                            onCollapse={() => onPanelCollapsedChange(true)}
                        />
                    )}
                    <Box id={panelId} display={collapsed ? 'none' : undefined}>
                        {member && (
                            <>
                                <Box component="section" aria-label="Group chat panel">
                                    <PanelSectionTitle
                                        section="chat"
                                        Icon={MessageCircle}
                                        label="Group chat"
                                        collapsed={collapsed}
                                        stacked={stacked}
                                    />
                                    <GroupChat key={id} group={group} current={current} />
                                </Box>
                                <Divider mt={24} mb={20} />
                                <GroupMembers
                                    detail={data.detail}
                                    busy={busy}
                                    onDecision={(memberId, action) =>
                                        void act(`groups/${id}/members/${memberId}/respond`, 'POST', { action })
                                    }
                                    onRemove={(memberId, name) =>
                                        setConfirmation({
                                            title: `Remove ${name}?`,
                                            message:
                                                'They will lose access to this group and will need approval to return.',
                                            path: `groups/${id}/members/${memberId}`,
                                        })
                                    }
                                />
                                <Divider mt={24} mb={20} />
                            </>
                        )}
                        <Box component="section" miw={0}>
                            <PanelSectionTitle
                                section="location"
                                Icon={MapPin}
                                label="Meeting location"
                                collapsed={collapsed}
                                stacked={stacked}
                            />
                            <IconText
                                icon={MapPin}
                                size={16}
                                align="flex-start"
                                fz="xs"
                                lh={1.7}
                                c="dimmed"
                                mb={16}
                                style={{ overflowWrap: 'anywhere' }}
                            >
                                {group.location}
                            </IconText>
                            <Suspense
                                fallback={
                                    <Center h={200}>
                                        <Loader size="sm" />
                                    </Center>
                                }
                            >
                                <GroupVenueMap group={group} />
                            </Suspense>
                            <Anchor
                                href={`https://www.openstreetmap.org/?mlat=${group.latitude}&mlon=${group.longitude}#map=16/${group.latitude}/${group.longitude}`}
                                target="_blank"
                                rel="noopener noreferrer"
                                fz="sm"
                                fw={600}
                                display="inline-block"
                                mt={10}
                                mb={30}
                            >
                                <IconText icon={ExternalLink} size={13}>
                                    Open map
                                </IconText>
                            </Anchor>
                        </Box>
                    </Box>
                </GroupInformationLayout>
            </Flex>
            {editing && (
                <GroupEditor
                    current={current}
                    hobbies={hobbies}
                    existing={group}
                    onClose={() => setEditing(false)}
                    onSaved={() => {
                        setEditing(false)
                        data.reload()
                    }}
                />
            )}
            {confirmation && (
                <ConfirmDialog
                    title={confirmation.title}
                    message={confirmation.message}
                    busy={busy}
                    onClose={() => setConfirmation(null)}
                    onConfirm={() => {
                        const pending = confirmation
                        void act(pending.path, 'DELETE').then((ok) => {
                            if (ok) {
                                setConfirmation(null)
                                if (pending.leave) navigate('/my-groups')
                            } else setConfirmation(null)
                        })
                    }}
                />
            )}
        </Box>
    )
}

export default GroupPage
