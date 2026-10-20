import type { Profile } from '../api/communityApi'
import AboutDialog from '../components/layout/AboutDialog'
import GroupEditor from '../components/groups/GroupEditor'
import Toast from '../components/shared/Toast'

type WorkspaceDialogsProps = {
    current: Profile
    hobbies: string[]
    creating: boolean
    helpOpen: boolean
    toast: string
    onCloseCreate: () => void
    onGroupSaved: (id: number) => void
    onCloseHelp: () => void
    onDismissToast: () => void
}

const WorkspaceDialogs = (props: WorkspaceDialogsProps) => {
    const { current, hobbies, creating, helpOpen, toast, onCloseCreate, onGroupSaved, onCloseHelp, onDismissToast } =
        props
    return (
        <>
            {creating && (
                <GroupEditor current={current} hobbies={hobbies} onClose={onCloseCreate} onSaved={onGroupSaved} />
            )}
            {helpOpen && <AboutDialog onClose={onCloseHelp} />}
            <Toast message={toast} onDismiss={onDismissToast} />
        </>
    )
}

export default WorkspaceDialogs
