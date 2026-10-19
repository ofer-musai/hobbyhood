import { lazy, Suspense, useLayoutEffect, useRef, useState } from 'react'
import {
    ActionIcon,
    Alert,
    Anchor,
    Badge,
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
import {
    ArrowLeft,
    CalendarDays,
    Check,
    ExternalLink,
    LockKeyhole,
    MapPin,
    MessageCircle,
    PanelRightClose,
    PanelRightOpen,
    Pencil,
    Trash2,
    Users,
    X,
} from 'lucide-react'
import { Link, useNavigate, useParams } from 'react-router-dom'
import { communityApi, type Profile } from '../api/communityApi'
import { line } from '../app/theme'
import useGroupDetail from '../hooks/useGroupDetail'
import { meetingDate } from '../utils/groups'
import GroupCover from '../components/groups/GroupCover'
import GroupEditor from '../components/groups/GroupEditor'
import GroupMeetups from '../components/groups/GroupMeetups'
import GroupMembers from '../components/groups/GroupMembers'
import GroupChat from '../components/groups/GroupChat'
import ConfirmDialog from '../components/shared/ConfirmDialog'
import Eyebrow from '../components/shared/Eyebrow'
import IconText from '../components/shared/IconText'

const GroupVenueMap = lazy(() => import('../components/groups/GroupVenueMap'))

export default function GroupPage({
    current,
    hobbies,
    onSessionChange,
}: {
    current: Profile
    hobbies: string[]
    onSessionChange: (profile: Profile | null) => void
}) {
    const { id } = useParams()
    return (
        <GroupDetailPage
            key={id}
            id={Number(id)}
            current={current}
            hobbies={hobbies}
            onSessionChange={onSessionChange}
        />
    )
}

function GroupDetailPage({
    id,
    current,
    hobbies,
    onSessionChange,
}: {
    id: number
    current: Profile
    hobbies: string[]
    onSessionChange: (profile: Profile | null) => void
}) {
    const navigate = useNavigate()
    const data = useGroupDetail(id, onSessionChange)
    const stacked = useMediaQuery('(max-width: 48em)') ?? false
    const [editing, setEditing] = useState(false)
    const [panelCollapsed, setPanelCollapsed] = useState(false)
    const collapsed = panelCollapsed && !stacked
    const panelRef = useRef<HTMLElement>(null)
    const panelTarget = useRef<'chat' | 'members' | 'location' | undefined>(undefined)
    const expandPanel = (section?: 'chat' | 'members' | 'location') => {
        panelTarget.current = section
        setPanelCollapsed(false)
    }
    useLayoutEffect(() => {
        const section = panelTarget.current
        const selector = panelCollapsed
            ? '[data-panel-rail] button'
            : section
              ? `[data-panel-section="${section}"]`
              : '[data-panel-toggle]'
        const target = panelRef.current?.querySelector<HTMLElement>(selector)
        target?.focus({ preventScroll: true })
        if (!panelCollapsed && section) target?.scrollIntoView({ block: 'nearest' })
    }, [panelCollapsed])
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
    const railButton = (
        label: string,
        title: string,
        Icon: typeof MapPin,
        onClick: () => void,
        expanded?: boolean,
    ) => (
        <ActionIcon
            variant="subtle"
            color="gray"
            size={44}
            aria-label={label}
            title={title}
            aria-controls={panelId}
            aria-expanded={expanded}
            onClick={onClick}
        >
            <Icon size={20} />
        </ActionIcon>
    )
    const sectionTitle = (section: string, Icon: typeof MapPin, label: string) => (
        <Title
            order={2}
            fz={16}
            mih={44}
            pr={collapsed || stacked ? 0 : 52}
            data-panel-section={section}
            tabIndex={-1}
            display="flex"
            style={{ alignItems: 'center', gap: 8 }}
        >
            <Icon size={18} />
            {label}
        </Title>
    )

    return (
        <Box maw={1440} mx="auto" px={{ base: 18, sm: 28, lg: 40 }} pt={24} pb={56}>
            <Flex direction={stacked ? 'column' : 'row'} gap={collapsed ? 12 : stacked ? 24 : 40}>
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
                                        {group.memberCount}{' '}
                                        {group.memberCount === 1 ? 'member' : 'members'}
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
                                        {group.membershipStatus === 'pending'
                                            ? 'Withdraw request'
                                            : 'Leave group'}
                                    </Button>
                                )}
                                {group.membershipStatus === 'none' ? (
                                    <Button
                                        disabled={busy}
                                        leftSection={<Users size={17} />}
                                        onClick={() => void act(`groups/${id}/join`)}
                                    >
                                        Request to join
                                    </Button>
                                ) : (
                                    <Badge
                                        size="lg"
                                        radius="sm"
                                        tt="none"
                                        fw={500}
                                        variant="light"
                                        color={
                                            group.membershipStatus === 'pending'
                                                ? 'yellow'
                                                : 'forest'
                                        }
                                        leftSection={<Check size={14} />}
                                    >
                                        {owner
                                            ? 'Group owner'
                                            : member
                                              ? 'Member'
                                              : 'Awaiting owner approval'}
                                    </Badge>
                                )}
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
                    {!member ? (
                        <Box component="section" py={22}>
                            <IconText
                                icon={LockKeyhole}
                                size={18}
                                gap={9}
                                fz="xs"
                                c="dimmed"
                                pb={25}
                            >
                                {group.membershipStatus === 'pending'
                                    ? 'Your request is with the owner.'
                                    : 'Join this group to take part.'}
                            </IconText>
                            <Title order={2} fz={15} mb={10}>
                                Candidate meeting times
                            </Title>
                            {group.timeOptions.length ? (
                                group.timeOptions.map((time) => (
                                    <Group
                                        key={time.id}
                                        gap={9}
                                        fz="xs"
                                        py={16}
                                        style={{ borderBottom: `1px solid ${line}` }}
                                    >
                                        <CalendarDays size={17} />
                                        <span>
                                            {meetingDate(time.startsAtUtc)} &middot;{' '}
                                            {time.durationMinutes} min
                                        </span>
                                        <Badge
                                            size="sm"
                                            radius="sm"
                                            tt="none"
                                            variant="light"
                                            color={
                                                time.status === 'confirmed' ? 'forest' : 'yellow'
                                            }
                                        >
                                            {time.status === 'confirmed'
                                                ? 'Confirmed'
                                                : 'Suggested'}
                                        </Badge>
                                    </Group>
                                ))
                            ) : (
                                <Text fz="sm" c="dimmed">
                                    No upcoming times.
                                </Text>
                            )}
                        </Box>
                    ) : (
                        <GroupMeetups
                            group={group}
                            meetings={data.meetups}
                            current={current}
                            onChanged={data.reload}
                        />
                    )}
                </Box>
                <Box
                    component="aside"
                    ref={panelRef}
                    aria-label="Group information"
                    pos="relative"
                    miw={0}
                    w={stacked ? '100%' : collapsed ? 52 : 'clamp(300px, 28vw, 380px)'}
                    style={{
                        flexShrink: 0,
                        ...(stacked
                            ? { borderTop: `1px solid ${line}`, paddingBlock: 25 }
                            : { borderLeft: `1px solid ${line}`, paddingLeft: collapsed ? 7 : 28 }),
                    }}
                >
                    {!stacked &&
                        (collapsed ? (
                            <Stack
                                data-panel-rail
                                gap={8}
                                align="center"
                                component="nav"
                                aria-label="Group panel sections"
                            >
                                {railButton(
                                    'Expand group panel',
                                    'Expand group panel',
                                    PanelRightOpen,
                                    () => expandPanel(),
                                    false,
                                )}
                                {member && (
                                    <>
                                        {railButton(
                                            'Open group chat',
                                            'Group chat',
                                            MessageCircle,
                                            () => expandPanel('chat'),
                                        )}
                                        {railButton('Open members', 'Members', Users, () =>
                                            expandPanel('members'),
                                        )}
                                    </>
                                )}
                                {railButton(
                                    'Open meeting location',
                                    'Meeting location',
                                    MapPin,
                                    () => expandPanel('location'),
                                )}
                            </Stack>
                        ) : (
                            <ActionIcon
                                data-panel-toggle
                                variant="subtle"
                                color="gray"
                                size={44}
                                pos="absolute"
                                top={0}
                                right={0}
                                aria-label="Collapse group panel"
                                title="Collapse group panel"
                                aria-expanded
                                aria-controls={panelId}
                                onClick={() => setPanelCollapsed(true)}
                            >
                                <PanelRightClose size={20} />
                            </ActionIcon>
                        ))}
                    <Box id={panelId} display={collapsed ? 'none' : undefined}>
                        {member && (
                            <>
                                <Box component="section" aria-label="Group chat panel">
                                    {sectionTitle('chat', MessageCircle, 'Group chat')}
                                    <GroupChat key={id} group={group} current={current} />
                                </Box>
                                <Divider mt={24} mb={20} />
                                <GroupMembers
                                    detail={data.detail}
                                    busy={busy}
                                    onDecision={(memberId, action) =>
                                        void act(
                                            `groups/${id}/members/${memberId}/respond`,
                                            'POST',
                                            { action },
                                        )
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
                            {sectionTitle('location', MapPin, 'Meeting location')}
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
                </Box>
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
