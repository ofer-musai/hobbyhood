import { Navigate, Route, Routes } from 'react-router-dom'
import type { Profile } from '../api/communityApi'
import GroupPage from '../pages/GroupPage'
import GroupsPage from '../pages/GroupsPage'
import ProfilePage from '../pages/ProfilePage'

type WorkspaceRoutesProps = {
    current: Profile
    hobbies: string[]
    revision: number
    onSessionChange: (profile: Profile | null) => void
    onCreate: () => void
    onProfile: () => void
    onProfileSaved: (profile: Profile) => void
    onAccountEnded: () => void
    panelCollapsed: boolean
    onPanelCollapsedChange: (collapsed: boolean) => void
}

const WorkspaceRoutes = (props: WorkspaceRoutesProps) => {
    const {
        current,
        hobbies,
        revision,
        onSessionChange,
        onCreate,
        onProfile,
        onProfileSaved,
        onAccountEnded,
        panelCollapsed,
        onPanelCollapsedChange,
    } = props
    const listProps = { current, hobbies, revision, onSessionChange, onCreate, onProfile }
    return (
        <Routes>
            <Route
                path="/profile"
                element={
                    <ProfilePage
                        current={current}
                        hobbies={hobbies}
                        onSaved={onProfileSaved}
                        onAccountEnded={onAccountEnded}
                    />
                }
            />
            <Route path="/groups" element={<GroupsPage key="discover" {...listProps} />} />
            <Route path="/my-groups" element={<GroupsPage key="mine" mine {...listProps} />} />
            <Route
                path="/groups/:id"
                element={
                    <GroupPage
                        current={current}
                        hobbies={hobbies}
                        onSessionChange={onSessionChange}
                        panelCollapsed={panelCollapsed}
                        onPanelCollapsedChange={onPanelCollapsedChange}
                    />
                }
            />
            <Route path="*" element={<Navigate to="/groups" replace />} />
        </Routes>
    )
}

export default WorkspaceRoutes
