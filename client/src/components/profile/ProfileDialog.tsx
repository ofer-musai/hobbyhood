import { useState, type FormEvent } from 'react'
import { ActionIcon, Alert, Box, Button, Divider, Group, Text } from '@mantine/core'
import { Check, LogOut } from 'lucide-react'
import { communityApi, type Profile, type ProfileInput } from '../../api/communityApi'
import Avatar from '../shared/Avatar'
import Dialog from '../shared/Dialog'
import ProfileForm from './ProfileForm'
import AccountSecurity from './AccountSecurity'
import SafetyPanel from './SafetyPanel'

interface ProfileDialogProps {
    current: Profile
    hobbies: string[]
    onClose: () => void
    onSaved: (profile: Profile) => void
    onLogout: () => void
    onAccountEnded: () => void
}

const ProfileDialog = ({ current, hobbies, onClose, onSaved, onLogout, onAccountEnded }: ProfileDialogProps) => {
    const [draft, setDraft] = useState<ProfileInput>({ ...current, hobbies: [...current.hobbies] })
    const [error, setError] = useState('')
    const [saving, setSaving] = useState(false)
    const save = async (event: FormEvent) => {
        event.preventDefault()
        setSaving(true)
        setError('')
        try {
            onSaved(await communityApi<Profile>('me', { method: 'PUT', body: JSON.stringify(draft) }))
        } catch (error) {
            setError(error instanceof Error ? error.message : 'Unable to save your profile.')
        } finally {
            setSaving(false)
        }
    }
    return (
        <Dialog title="Your little corner" onClose={onClose} busy={saving}>
            <Group gap={13} wrap="nowrap">
                <Avatar profile={current} />
                <Box flex={1} miw={0}>
                    <Text fz="sm" fw={600}>
                        {current.name}
                    </Text>
                    <Text fz="xs" c="dimmed" style={{ overflowWrap: 'anywhere' }}>
                        {current.email}
                    </Text>
                </Box>
                <ActionIcon
                    variant="subtle"
                    color="gray"
                    size={44}
                    title="Log out"
                    aria-label="Log out"
                    disabled={saving}
                    onClick={onLogout}
                >
                    <LogOut size={19} />
                </ActionIcon>
            </Group>
            <Divider my={18} />
            <form onSubmit={(event) => void save(event)}>
                <ProfileForm value={draft} onChange={setDraft} hobbies={hobbies} />
                {error && (
                    <Alert color="red" mt="sm">
                        {error}
                    </Alert>
                )}
                <Divider mt={24} mb={19} />
                <Group justify="flex-end" gap={9}>
                    <Button variant="default" disabled={saving} onClick={onClose}>
                        Cancel
                    </Button>
                    <Button
                        type="submit"
                        loading={saving}
                        disabled={!draft.hobbies.length}
                        leftSection={<Check size={16} />}
                    >
                        Save profile
                    </Button>
                </Group>
            </form>
            <AccountSecurity onSignedOut={onAccountEnded} />
            <SafetyPanel administrator={current.isAdministrator} />
        </Dialog>
    )
}

export default ProfileDialog
