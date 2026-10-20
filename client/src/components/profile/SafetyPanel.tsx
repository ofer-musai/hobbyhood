import { useState } from 'react'
import { Alert, Button, Divider, NumberInput, Select, Stack, Textarea } from '@mantine/core'
import { communityApi } from '../../api/communityApi'
import ModerationPanel from './ModerationPanel'

type SafetyPanelProps = { administrator: boolean }

const SafetyPanel = ({ administrator }: SafetyPanelProps) => {
    const [target, setTarget] = useState('group')
    const [id, setId] = useState<string | number>('')
    const [reason, setReason] = useState('')
    const [busy, setBusy] = useState(false)
    const [notice, setNotice] = useState('')
    const [error, setError] = useState('')
    const report = async () => {
        setBusy(true)
        setNotice('')
        setError('')
        try {
            await communityApi('reports', {
                method: 'POST',
                body: JSON.stringify({
                    groupId: target === 'group' ? Number(id) : null,
                    profileId: target === 'profile' ? Number(id) : null,
                    reason,
                }),
            })
            setNotice('Report submitted for administrator review.')
            setReason('')
        } catch (error) {
            setError(error instanceof Error ? error.message : 'Unable to submit report.')
        } finally {
            setBusy(false)
        }
    }
    return (
        <Stack mt="xl">
            <Divider label="Report a concern" />
            <Select
                label="Report type"
                value={target}
                data={[
                    { value: 'group', label: 'Group' },
                    { value: 'profile', label: 'Profile' },
                ]}
                onChange={(value) => setTarget(value ?? 'group')}
            />
            <NumberInput
                label="Group or profile ID"
                description="Group IDs appear in the group URL. Profile IDs appear in the account data export."
                min={1}
                allowDecimal={false}
                value={id}
                onChange={setId}
            />
            <Textarea
                label="Describe the concern"
                minLength={10}
                maxLength={1000}
                value={reason}
                onChange={(event) => setReason(event.currentTarget.value)}
            />
            <Button disabled={busy || !id || reason.trim().length < 10} onClick={() => void report()}>
                Submit report
            </Button>
            {notice && <Alert color="blue">{notice}</Alert>}
            {error && <Alert color="red">{error}</Alert>}
            {administrator && <ModerationPanel />}
        </Stack>
    )
}

export default SafetyPanel
