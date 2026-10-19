import { useLayoutEffect, useRef, useState } from 'react'
import { Alert, Box, Button, Center, Flex, Loader, Stack, Text, Title } from '@mantine/core'
import { useMediaQuery } from '@mantine/hooks'
import { Link, useNavigate, useParams } from 'react-router-dom'
import { communityApi, type HobbyGroup, type Profile } from '../api/communityApi'
import useGroupDetail from '../hooks/useGroupDetail'
import GroupDetailHeader from '../components/groups/GroupDetailHeader'
import GroupEditor from '../components/groups/GroupEditor'
import GroupInformationPanel from '../components/groups/GroupInformationPanel'
import ConfirmDialog from '../components/shared/ConfirmDialog'
import { type PanelSection } from '../components/groups/GroupPanel.types'
import { GroupMeetingContent } from '../components/groups/GroupMeetingContent'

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

type GroupConfirmation = {
    title: string
    message: string
    path: string
    leave?: boolean
}

type GroupDetailDialogsProps = {
    group: HobbyGroup
    current: Profile
    hobbies: string[]
    editing: boolean
    confirmation: GroupConfirmation | null
    busy: boolean
    onCloseEditor: () => void
    onSaved: () => void
    onCloseConfirmation: () => void
    onConfirm: () => void
}

type GroupPanelOptions = Pick<GroupPageProps, 'panelCollapsed' | 'onPanelCollapsedChange'>
type GroupActionsOptions = {
    id: number
    currentId: number
    membershipStatus: HobbyGroup['membershipStatus']
    onChanged: () => void
}

const useGroupPanel = ({ panelCollapsed, onPanelCollapsedChange }: GroupPanelOptions) => {
    const stacked = useMediaQuery('(max-width: 48em)') ?? false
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
    return { stacked, collapsed, panelRef, expandPanel, collapsePanel: () => onPanelCollapsedChange(true) }
}

const useGroupActions = ({ id, currentId, membershipStatus, onChanged }: GroupActionsOptions) => {
    const navigate = useNavigate()
    const [busy, setBusy] = useState(false)
    const [error, setError] = useState('')
    const [confirmation, setConfirmation] = useState<GroupConfirmation | null>(null)
    const act = async (path: string, method = 'POST', body?: unknown) => {
        if (busy) return false
        setBusy(true)
        setError('')
        try {
            await communityApi(path, {
                method,
                body: body === undefined ? undefined : JSON.stringify(body),
            })
            onChanged()
            return true
        } catch (error) {
            setError(error instanceof Error ? error.message : 'Unable to update this group.')
            return false
        } finally {
            setBusy(false)
        }
    }
    const confirmAction = () => {
        if (!confirmation) return
        const pending = confirmation
        void act(pending.path, 'DELETE').then((ok) => {
            setConfirmation(null)
            if (ok && pending.leave) navigate('/my-groups')
        })
    }
    const requestDelete = () =>
        setConfirmation({
            title: 'Delete this group?',
            message: 'Members, meeting proposals, RSVPs, and chat messages will be permanently removed.',
            path: `groups/${id}`,
            leave: true,
        })
    const requestLeave = () =>
        setConfirmation({
            title: membershipStatus === 'pending' ? 'Withdraw your request?' : 'Leave this group?',
            message: 'Your membership and RSVPs will be removed. You will need approval to join again.',
            path: `groups/${id}/members/${currentId}`,
            leave: true,
        })
    const requestRemove = (memberId: number, name: string) =>
        setConfirmation({
            title: `Remove ${name}?`,
            message: 'They will lose access to this group and will need approval to return.',
            path: `groups/${id}/members/${memberId}`,
        })
    return {
        busy,
        error,
        confirmation,
        cancelConfirmation: () => setConfirmation(null),
        confirmAction,
        requestDelete,
        requestLeave,
        requestRemove,
        joinGroup: () => void act(`groups/${id}/join`),
        respondToMember: (memberId: number, action: 'approve' | 'decline') =>
            void act(`groups/${id}/members/${memberId}/respond`, 'POST', { action }),
    }
}

const useGroupDetailPage = (props: GroupDetailPageProps) => {
    const { id, current, onSessionChange } = props
    const data = useGroupDetail(id, onSessionChange)
    const panel = useGroupPanel(props)
    const actions = useGroupActions({
        id,
        currentId: current.id,
        membershipStatus: data.detail?.group.membershipStatus ?? 'none',
        onChanged: data.reload,
    })
    const [editing, setEditing] = useState(false)
    return {
        data,
        ...panel,
        ...actions,
        editing,
        openEditor: () => setEditing(true),
        closeEditor: () => setEditing(false),
        saveGroup: () => {
            setEditing(false)
            data.reload()
        },
    }
}

const GroupDetailPage = (componentProps: GroupDetailPageProps) => {
    const { current, hobbies } = componentProps
    const {
        data,
        stacked,
        editing,
        openEditor,
        closeEditor,
        collapsed,
        panelRef,
        expandPanel,
        collapsePanel,
        busy,
        error,
        confirmation,
        cancelConfirmation,
        confirmAction,
        requestDelete,
        requestLeave,
        requestRemove,
        saveGroup,
        joinGroup,
        respondToMember,
    } = useGroupDetailPage(componentProps)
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
    const member = group.membershipStatus === 'owner' || group.membershipStatus === 'member'
    return (
        <Box px={{ base: 18, sm: 28, lg: 40 }} pt={24} pb={56}>
            <Flex direction="column">
                <Box flex={1} miw={0}>
                    <GroupDetailHeader
                        group={group}
                        stacked={stacked}
                        busy={busy}
                        onEdit={openEditor}
                        onDelete={requestDelete}
                        onLeave={requestLeave}
                        onJoin={joinGroup}
                    />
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
                <GroupInformationPanel
                    detail={data.detail}
                    current={current}
                    stacked={stacked}
                    collapsed={collapsed}
                    panelRef={panelRef}
                    busy={busy}
                    onExpand={expandPanel}
                    onCollapse={collapsePanel}
                    onDecision={respondToMember}
                    onRemove={requestRemove}
                />
            </Flex>
            <GroupDetailDialogs
                group={group}
                current={current}
                hobbies={hobbies}
                editing={editing}
                confirmation={confirmation}
                busy={busy}
                onCloseEditor={closeEditor}
                onSaved={saveGroup}
                onCloseConfirmation={cancelConfirmation}
                onConfirm={confirmAction}
            />
        </Box>
    )
}

const GroupDetailDialogs = (props: GroupDetailDialogsProps) => {
    const {
        group,
        current,
        hobbies,
        editing,
        confirmation,
        busy,
        onCloseEditor,
        onSaved,
        onCloseConfirmation,
        onConfirm,
    } = props
    return (
        <>
            {editing && (
                <GroupEditor
                    current={current}
                    hobbies={hobbies}
                    existing={group}
                    onClose={onCloseEditor}
                    onSaved={onSaved}
                />
            )}
            {confirmation && (
                <ConfirmDialog
                    title={confirmation.title}
                    message={confirmation.message}
                    busy={busy}
                    onClose={onCloseConfirmation}
                    onConfirm={onConfirm}
                />
            )}
        </>
    )
}

export default GroupPage
