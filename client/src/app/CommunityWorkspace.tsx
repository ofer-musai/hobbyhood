import { useState, type ComponentProps } from 'react'
import { AppShell } from '@mantine/core'
import { useMediaQuery } from '@mantine/hooks'
import { Navigate, Route, Routes, useLocation, useNavigate } from 'react-router-dom'
import { communityApi, type Profile } from '../api/communityApi'
import GroupsPage from '../pages/GroupsPage'
import GroupPage from '../pages/GroupPage'
import GroupEditor from '../components/groups/GroupEditor'
import AppHeader from '../components/layout/AppHeader'
import SideNavigation from '../components/layout/SideNavigation'
import AboutDialog from '../components/layout/AboutDialog'
import ProfileDialog from '../components/profile/ProfileDialog'
import Toast from '../components/shared/Toast'

const WorkspaceNavigation = ({
    mobile,
    ...props
}: ComponentProps<typeof SideNavigation> & { mobile: boolean }) => {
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

const CommunityWorkspace = ({
    current,
    hobbies,
    onSessionChange,
}: {
    current: Profile
    hobbies: string[]
    onSessionChange: (profile: Profile | null) => void
}) => {
    const navigate = useNavigate()
    const { pathname } = useLocation()
    const mobile = useMediaQuery('(max-width: 36em)') ?? false
    const view = pathname === '/my-groups' ? 'groups' : 'discover'
    const [profileOpen, setProfileOpen] = useState(false)
    const [helpOpen, setHelpOpen] = useState(false)
    const [creating, setCreating] = useState(false)
    const [revision, setRevision] = useState(0)
    const [toast, setToast] = useState('')
    const onProfile = () => setProfileOpen(true)
    const onNavigate = (next: 'discover' | 'groups') =>
        navigate(next === 'groups' ? '/my-groups' : '/groups')
    const logout = async () => {
        try {
            await communityApi('logout', { method: 'POST' })
            onSessionChange(null)
            navigate('/groups', { replace: true })
        } catch {
            setToast('Unable to log out. Please try again.')
        }
    }
    return (
        <AppShell
            header={{ height: { base: 65, xs: 76 } }}
            navbar={{ width: 80, breakpoint: 'xs', collapsed: { mobile: true } }}
            footer={{ height: 64, collapsed: !mobile }}
        >
            <AppShell.Header>
                <AppHeader
                    current={current}
                    view={view}
                    onNavigate={onNavigate}
                    onProfile={onProfile}
                />
            </AppShell.Header>
            <WorkspaceNavigation
                mobile={mobile}
                view={view}
                onNavigate={onNavigate}
                onProfile={onProfile}
                onHelp={() => setHelpOpen(true)}
                onLogout={() => void logout()}
            />
            <AppShell.Main
                style={{ background: 'linear-gradient(180deg, #edf2f4 0, #f7f9fa 340px)' }}
            >
                <Routes>
                    <Route
                        path="/groups"
                        element={
                            <GroupsPage
                                key="discover"
                                current={current}
                                hobbies={hobbies}
                                revision={revision}
                                onSessionChange={onSessionChange}
                                onCreate={() => setCreating(true)}
                                onProfile={onProfile}
                            />
                        }
                    />
                    <Route
                        path="/my-groups"
                        element={
                            <GroupsPage
                                key="mine"
                                mine
                                current={current}
                                hobbies={hobbies}
                                revision={revision}
                                onSessionChange={onSessionChange}
                                onCreate={() => setCreating(true)}
                                onProfile={onProfile}
                            />
                        }
                    />
                    <Route
                        path="/groups/:id"
                        element={
                            <GroupPage
                                current={current}
                                hobbies={hobbies}
                                onSessionChange={onSessionChange}
                            />
                        }
                    />
                    <Route path="*" element={<Navigate to="/groups" replace />} />
                </Routes>
            </AppShell.Main>
            {profileOpen && (
                <ProfileDialog
                    current={current}
                    hobbies={hobbies}
                    onClose={() => setProfileOpen(false)}
                    onSaved={(profile) => {
                        onSessionChange(profile)
                        setProfileOpen(false)
                        setToast('Profile updated.')
                    }}
                    onLogout={() => void logout()}
                />
            )}
            {creating && (
                <GroupEditor
                    current={current}
                    hobbies={hobbies}
                    onClose={() => setCreating(false)}
                    onSaved={(id) => {
                        setCreating(false)
                        setRevision((value) => value + 1)
                        navigate(`/groups/${id}`)
                    }}
                />
            )}
            {helpOpen && <AboutDialog onClose={() => setHelpOpen(false)} />}
            <Toast message={toast} onDismiss={() => setToast('')} />
        </AppShell>
    )
}

export default CommunityWorkspace
