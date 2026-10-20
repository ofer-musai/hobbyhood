import { useState, type FormEvent } from 'react'
import { Alert, Button, Center, Paper, PasswordInput, Stack, Title } from '@mantine/core'
import { communityApi } from '../api/communityApi'

type AccountActionPageProps = { action: string; email: string; token: string }

const AccountActionPage = ({ action, email, token }: AccountActionPageProps) => {
    const [password, setPassword] = useState('')
    const [busy, setBusy] = useState(false)
    const [notice, setNotice] = useState('')
    const [error, setError] = useState('')
    const reset = action === 'reset'
    const submit = async (event: FormEvent) => {
        event.preventDefault()
        setBusy(true)
        setError('')
        try {
            const result = await communityApi<{ message: string }>(reset ? 'reset-password' : 'verify-email', {
                method: 'POST',
                body: JSON.stringify({ email, token, newPassword: password }),
            })
            setNotice(result.message)
            window.history.replaceState(null, '', '/groups')
        } catch (error) {
            setError(error instanceof Error ? error.message : 'Unable to complete this account action.')
        } finally {
            setBusy(false)
        }
    }
    return (
        <Center mih="100dvh" p="md">
            <Paper withBorder p="xl" maw={440} w="100%">
                <Stack>
                    <Title order={2}>{reset ? 'Reset your password' : 'Verify your email'}</Title>
                    {notice && <Alert color="blue">{notice}</Alert>}
                    {error && <Alert color="red">{error}</Alert>}
                    {!notice && (
                        <form onSubmit={(event) => void submit(event)}>
                            <Stack>
                                {reset && (
                                    <PasswordInput
                                        label="New password"
                                        autoComplete="new-password"
                                        minLength={12}
                                        maxLength={128}
                                        required
                                        value={password}
                                        onChange={(event) => setPassword(event.currentTarget.value)}
                                    />
                                )}
                                <Button type="submit" loading={busy}>
                                    {reset ? 'Reset password' : 'Verify email'}
                                </Button>
                            </Stack>
                        </form>
                    )}
                    <Button variant="subtle" component="a" href="/groups">
                        Return to sign in
                    </Button>
                </Stack>
            </Paper>
        </Center>
    )
}

export default AccountActionPage
