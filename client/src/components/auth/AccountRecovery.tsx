import { useState } from 'react'
import { Alert, Button, Group } from '@mantine/core'
import { communityApi } from '../../api/communityApi'

type AccountRecoveryProps = { email: string; disabled: boolean }

const AccountRecovery = ({ email, disabled }: AccountRecoveryProps) => {
    const [busy, setBusy] = useState(false)
    const [notice, setNotice] = useState('')
    const [error, setError] = useState('')
    const send = async (endpoint: string) => {
        setBusy(true)
        setNotice('')
        setError('')
        try {
            const result = await communityApi<{ message: string }>(endpoint, {
                method: 'POST',
                body: JSON.stringify({ email }),
            })
            setNotice(result.message)
        } catch (error) {
            setError(error instanceof Error ? error.message : 'Unable to send account email.')
        } finally {
            setBusy(false)
        }
    }
    return (
        <>
            <Group gap="xs" mt="sm">
                <Button
                    variant="subtle"
                    size="xs"
                    disabled={disabled || busy || !email}
                    onClick={() => void send('forgot-password')}
                >
                    Forgot password?
                </Button>
                <Button
                    variant="subtle"
                    size="xs"
                    disabled={disabled || busy || !email}
                    onClick={() => void send('verification-email')}
                >
                    Resend verification
                </Button>
            </Group>
            {notice && (
                <Alert color="blue" mt="sm">
                    {notice}
                </Alert>
            )}
            {error && (
                <Alert color="red" mt="sm">
                    {error}
                </Alert>
            )}
        </>
    )
}

export default AccountRecovery
