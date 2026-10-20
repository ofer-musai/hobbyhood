import { useState, type ComponentProps } from 'react'
import { AppShell } from '@mantine/core'
import { useMediaQuery } from '@mantine/hooks'
import { useLocation, useMatch, useNavigate } from 'react-router-dom'
import { communityApi, type Profile } from '../api/communityApi'
import AppHeader from '../components/layout/AppHeader'
import SideNavigation from '../components/layout/SideNavigation'
import WorkspaceRoutes from './WorkspaceRoutes'
import WorkspaceDialogs from './WorkspaceDialogs'

type WorkspaceNavigationProps = ComponentProps<typeof SideNavigation> & { mobile: boolean }

const WorkspaceNavigation = ({ mobile, ...props }: WorkspaceNavigationProps) => {
    if (mobile) {
        return (
            <AppShell.Footer px={16}>
                <SideNavigation {...props} horizontal />
            </AppShell.Footer>
        )
    }

    return (
        <AppShell.Navbar py={25}>
            <SideNavigation {...props} />
        </AppShell.Navbar>
    )
}

type CommunityWorkspaceProps = {
    current: Profile
    hobbies: string[]
    onSessionChange: (profile: Profile | null) => void
}

type WorkspaceOptions = Pick<CommunityWorkspaceProps, 'onSessionChange'>
type WorkspaceView = 'discover' | 'groups'

const useCommunityWorkspace = ({ onSessionChange }: WorkspaceOptions) => {
    const navigate = useNavigate()
    const { pathname } = useLocation()
    const mobile = useMediaQuery('(max-width: 36em)') ?? false
    const compactPanel = useMediaQuery('(max-width: 48em)') ?? false
    const groupPage = useMatch('/groups/:id') !== null
    const [panelCollapsed, setPanelCollapsed] = useState(false)
    const view: WorkspaceView = pathname === '/my-groups' ? 'groups' : 'discover'
    const [profileOpen, setProfileOpen] = useState(false)
    const [helpOpen, setHelpOpen] = useState(false)
    const [creating, setCreating] = useState(false)
    const [revision, setRevision] = useState(0)
    const [toast, setToast] = useState('')
    const onProfile = () => setProfileOpen(true)
    const onNavigate = (next: WorkspaceView) => navigate(next === 'groups' ? '/my-groups' : '/groups')
    const logout = async () => {
        try {
            await communityApi('logout', { method: 'POST' })
            onSessionChange(null)
            navigate('/groups', { replace: true })
        } catch {
            setToast('Unable to log out. Please try again.')
        }
    }
    return {
        mobile,
        compactPanel,
        groupPage,
        panelCollapsed,
        view,
        revision,
        onProfile,
        onNavigate,
        changePanelCollapsed: (collapsed: boolean) => setPanelCollapsed(collapsed),
        openCreate: () => setCreating(true),
        openHelp: () => setHelpOpen(true),
        logout: () => void logout(),
        dialogs: {
            profileOpen,
            creating,
            helpOpen,
            toast,
            onCloseProfile: () => setProfileOpen(false),
            onProfileSaved: (profile: Profile) => {
                onSessionChange(profile)
                setProfileOpen(false)
                setToast('Profile updated.')
            },
            onLogout: () => void logout(),
            onAccountEnded: () => {
                onSessionChange(null)
                navigate('/groups', { replace: true })
            },
            onCloseCreate: () => setCreating(false),
            onGroupSaved: (id: number) => {
                setCreating(false)
                setRevision((value) => value + 1)
                navigate(`/groups/${id}`)
            },
            onCloseHelp: () => setHelpOpen(false),
            onDismissToast: () => setToast(''),
        },
    }
}

const CommunityWorkspace = (props: CommunityWorkspaceProps) => {
    const { current, hobbies, onSessionChange } = props
    const {
        mobile,
        compactPanel,
        groupPage,
        panelCollapsed,
        view,
        revision,
        onProfile,
        onNavigate,
        changePanelCollapsed,
        openCreate,
        openHelp,
        logout,
        dialogs,
    } = useCommunityWorkspace(props)
    return (
        <AppShell
            header={{ height: { base: 65, xs: 76 } }}
            navbar={{ width: 80, breakpoint: 'xs', collapsed: { mobile: true } }}
            footer={{ height: 64, collapsed: !mobile }}
            aside={{
                width: panelCollapsed ? 52 : 380,
                breakpoint: 0,
                collapsed: {
                    desktop: !groupPage || compactPanel,
                    mobile: !groupPage || compactPanel,
                },
            }}
        >
            <AppShell.Header>
                <AppHeader current={current} onProfile={onProfile} />
            </AppShell.Header>
            <WorkspaceNavigation
                mobile={mobile}
                view={view}
                onNavigate={onNavigate}
                onProfile={onProfile}
                onHelp={openHelp}
                onLogout={logout}
            />
            <AppShell.Main
                style={{
                    background: 'linear-gradient(180deg, #edf2f4 0, #f7f9fa 340px)',
                }}
            >
                <WorkspaceRoutes
                    current={current}
                    hobbies={hobbies}
                    revision={revision}
                    onSessionChange={onSessionChange}
                    onCreate={openCreate}
                    onProfile={onProfile}
                    panelCollapsed={panelCollapsed}
                    onPanelCollapsedChange={changePanelCollapsed}
                />
            </AppShell.Main>
            <WorkspaceDialogs current={current} hobbies={hobbies} {...dialogs} />
        </AppShell>
    )
}

export default CommunityWorkspace
