import { useState } from 'react'
import { Alert, Button, Checkbox, Divider, PasswordInput, Stack, Text } from '@mantine/core'
import { communityApi } from '../../api/communityApi'

type AccountSecurityProps = { onSignedOut: () => void }

const AccountSecurity = ({ onSignedOut }: AccountSecurityProps) => {
    const [password, setPassword] = useState('')
    const [newPassword, setNewPassword] = useState('')
    const [confirmed, setConfirmed] = useState(false)
    const [busy, setBusy] = useState(false)
    const [error, setError] = useState('')
    const act = async (action: 'password' | 'sessions' | 'export' | 'delete') => {
        setBusy(true)
        setError('')
        try {
            if (action === 'export') {
                const data = await communityApi<unknown>('me/export')
                const url = URL.createObjectURL(new Blob([JSON.stringify(data, null, 2)], { type: 'application/json' }))
                const link = document.createElement('a')
                link.href = url
                link.download = 'hobbyhood-account.json'
                link.click()
                setTimeout(() => URL.revokeObjectURL(url), 1000)
                return
            }
            if (action === 'password')
                await communityApi('change-password', {
                    method: 'POST',
                    body: JSON.stringify({ currentPassword: password, newPassword }),
                })
            if (action === 'sessions') await communityApi('revoke-sessions', { method: 'POST' })
            if (action === 'delete') await communityApi('me', { method: 'DELETE', body: JSON.stringify({ password }) })
            onSignedOut()
        } catch (error) {
            setError(error instanceof Error ? error.message : 'Unable to complete account action.')
        } finally {
            setBusy(false)
        }
    }
    return (
        <Stack gap="sm" mt="xl">
            <Divider label="Security and privacy" />
            <Text size="sm">Personal coordinates are private. Only meeting venues are shared with other users.</Text>
            <PasswordInput
                label="Current password"
                autoComplete="current-password"
                maxLength={128}
                value={password}
                onChange={(event) => setPassword(event.currentTarget.value)}
            />
            <PasswordInput
                label="New password (at least 12 characters)"
                autoComplete="new-password"
                minLength={12}
                maxLength={128}
                value={newPassword}
                onChange={(event) => setNewPassword(event.currentTarget.value)}
            />
            <Button
                variant="light"
                disabled={busy || !password || newPassword.length < 12}
                onClick={() => void act('password')}
            >
                Change password and sign out everywhere
            </Button>
            <Button variant="default" disabled={busy} onClick={() => void act('sessions')}>
                Sign out all sessions
            </Button>
            <Button variant="default" disabled={busy} onClick={() => void act('export')}>
                Download my account data
            </Button>
            <Alert color="orange">
                Account deletion permanently removes your profile, owned groups, proposals, messages, memberships,
                votes, and submitted reports. Private backups expire separately under the operator&apos;s retention
                policy.
            </Alert>
            <Checkbox
                label="I understand and want to permanently delete my account"
                checked={confirmed}
                onChange={(event) => setConfirmed(event.currentTarget.checked)}
            />
            <Button color="red" disabled={busy || !confirmed || !password} onClick={() => void act('delete')}>
                Permanently delete account
            </Button>
            {error && <Alert color="red">{error}</Alert>}
        </Stack>
    )
}

export default AccountSecurity
