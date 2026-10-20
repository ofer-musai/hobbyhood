import type { Profile } from '../api/communityApi'
import AboutDialog from '../components/layout/AboutDialog'
import ProfileDialog from '../components/profile/ProfileDialog'
import GroupEditor from '../components/groups/GroupEditor'
import Toast from '../components/shared/Toast'

type WorkspaceDialogsProps = {
    current: Profile
    hobbies: string[]
    profileOpen: boolean
    creating: boolean
    helpOpen: boolean
    toast: string
    onCloseProfile: () => void
    onProfileSaved: (profile: Profile) => void
    onLogout: () => void
    onAccountEnded: () => void
    onCloseCreate: () => void
    onGroupSaved: (id: number) => void
    onCloseHelp: () => void
    onDismissToast: () => void
}

const WorkspaceDialogs = (props: WorkspaceDialogsProps) => {
    const {
        current,
        hobbies,
        profileOpen,
        creating,
        helpOpen,
        toast,
        onCloseProfile,
        onProfileSaved,
        onLogout,
        onAccountEnded,
        onCloseCreate,
        onGroupSaved,
        onCloseHelp,
        onDismissToast,
    } = props
    return (
        <>
            {profileOpen && (
                <ProfileDialog
                    current={current}
                    hobbies={hobbies}
                    onClose={onCloseProfile}
                    onSaved={onProfileSaved}
                    onLogout={onLogout}
                    onAccountEnded={onAccountEnded}
                />
            )}
            {creating && (
                <GroupEditor current={current} hobbies={hobbies} onClose={onCloseCreate} onSaved={onGroupSaved} />
            )}
            {helpOpen && <AboutDialog onClose={onCloseHelp} />}
            <Toast message={toast} onDismiss={onDismissToast} />
        </>
    )
}

export default WorkspaceDialogs
