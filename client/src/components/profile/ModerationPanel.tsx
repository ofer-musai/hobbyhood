import { useState } from 'react'
import { Alert, Button, Divider, Group, NumberInput, Stack, Text } from '@mantine/core'
import { communityApi } from '../../api/communityApi'

type Report = {
    id: number
    reporterId: number
    groupId: number | null
    subjectProfileId: number | null
    reason: string
}

const ModerationPanel = () => {
    const [reports, setReports] = useState<Report[]>([])
    const [afterId, setAfterId] = useState(0)
    const [profileId, setProfileId] = useState<string | number>('')
    const [busy, setBusy] = useState(false)
    const [error, setError] = useState('')
    const act = async (action: string, id = 0) => {
        setBusy(true)
        setError('')
        try {
            if (action === 'load') {
                const page = await communityApi<Report[]>(`admin/reports?afterId=${id}`)
                setReports(page)
                setAfterId(page[page.length - 1]?.id ?? id)
                return
            }
            if (action === 'resolve') {
                await communityApi(`admin/reports/${id}/resolve`, { method: 'POST' })
                setReports((current) => current.filter((report) => report.id !== id))
                return
            }
            await communityApi(`admin/profiles/${profileId}/suspend`, {
                method: 'POST',
                body: JSON.stringify({ suspended: action === 'suspend' }),
            })
        } catch (error) {
            setError(error instanceof Error ? error.message : 'Unable to complete moderation action.')
        } finally {
            setBusy(false)
        }
    }
    return (
        <Stack>
            <Divider label="Administrator moderation" />
            <Group>
                <Button disabled={busy} onClick={() => void act('load')}>
                    Refresh reports
                </Button>
                <Button disabled={busy || reports.length < 50} onClick={() => void act('load', afterId)}>
                    Next 50
                </Button>
            </Group>
            {reports.map((report) => (
                <Stack key={report.id} gap="xs">
                    <Text size="sm">
                        Report {report.id}: group {report.groupId ?? 'none'}, profile{' '}
                        {report.subjectProfileId ?? 'none'}
                    </Text>
                    <Text size="sm">{report.reason}</Text>
                    <Button variant="light" disabled={busy} onClick={() => void act('resolve', report.id)}>
                        Resolve report
                    </Button>
                </Stack>
            ))}
            <NumberInput
                label="Account profile ID"
                min={1}
                allowDecimal={false}
                value={profileId}
                onChange={setProfileId}
            />
            <Group>
                <Button color="red" disabled={busy || !profileId} onClick={() => void act('suspend')}>
                    Suspend account
                </Button>
                <Button disabled={busy || !profileId} onClick={() => void act('restore')}>
                    Restore account access
                </Button>
            </Group>
            {error && <Alert color="red">{error}</Alert>}
        </Stack>
    )
}

export default ModerationPanel
