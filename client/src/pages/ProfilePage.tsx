import { useState, type FormEvent } from 'react'
import { Alert, Box, Button, Divider, Group, Paper, Text, Title } from '@mantine/core'
import { Check } from 'lucide-react'
import { communityApi, type Profile, type ProfileInput } from '../api/communityApi'
import Avatar from '../components/shared/Avatar'
import ProfileForm from '../components/profile/ProfileForm'
import AccountSecurity from '../components/profile/AccountSecurity'
import SafetyPanel from '../components/profile/SafetyPanel'

interface ProfilePageProps {
    current: Profile
    hobbies: string[]
    onSaved: (profile: Profile) => void
    onAccountEnded: () => void
}

const ProfilePage = ({ current, hobbies, onSaved, onAccountEnded }: ProfilePageProps) => {
    const [draft, setDraft] = useState<ProfileInput>({ ...current, hobbies: [...current.hobbies] })
    const [error, setError] = useState('')
    const [saving, setSaving] = useState(false)
    const save = async (event: FormEvent) => {
        event.preventDefault()
        setSaving(true)
        setError('')
        try {
            const profile = await communityApi<Profile>('me', { method: 'PUT', body: JSON.stringify(draft) })
            setDraft({ ...profile, hobbies: [...profile.hobbies] })
            onSaved(profile)
        } catch (error) {
            setError(error instanceof Error ? error.message : 'Unable to save your profile.')
        } finally {
            setSaving(false)
        }
    }
    return (
        <Box maw={880} mx="auto" px={{ base: 18, sm: 28 }} py={{ base: 25, sm: 40 }}>
            <Title order={1} mb="xs">
                Your profile
            </Title>
            <Text c="dimmed" size="sm" mb="xl">
                Your little corner. Manage your profile, security, and community settings.
            </Text>
            <Paper p={{ base: 'md', sm: 'xl' }} withBorder>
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
                        <Button
                            variant="default"
                            disabled={saving}
                            onClick={() => {
                                setDraft({ ...current, hobbies: [...current.hobbies] })
                                setError('')
                            }}
                        >
                            Reset changes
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
            </Paper>
        </Box>
    )
}

export default ProfilePage
