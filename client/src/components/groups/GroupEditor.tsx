import { useState, type FormEvent } from 'react'
import { Alert, Button, Group, Stack } from '@mantine/core'
import { Check } from 'lucide-react'
import { communityApi, type HobbyGroup, type Profile } from '../../api/communityApi'
import { newTimeDraft, serializeTime } from '../../utils/groups'
import Dialog from '../shared/Dialog'
import {
    CandidateMeetingTimesFields,
    GroupDetailsFields,
    MeetingCoordinatesFields,
    type GroupDraft,
} from './GroupEditorFields'

interface GroupEditorProps {
    current: Profile
    hobbies: string[]
    existing?: HobbyGroup
    onClose: () => void
    onSaved: (id: number) => void
}

const useGroupEditor = ({ current, hobbies, existing, onSaved }: GroupEditorProps) => {
    const [draft, setDraft] = useState({
        name: existing?.name ?? '',
        description: existing?.description ?? '',
        hobby: existing?.hobby ?? current.hobbies[0] ?? hobbies[0],
        location: existing?.location ?? '',
        latitude: existing?.latitude ?? current.latitude,
        longitude: existing?.longitude ?? current.longitude,
    })
    const [times, setTimes] = useState([newTimeDraft()])
    const [saving, setSaving] = useState(false)
    const [locating, setLocating] = useState(false)
    const [error, setError] = useState('')
    const locate = () => {
        if (!navigator.geolocation) {
            setError('Location is unavailable. Enter meeting coordinates.')
            return
        }
        setLocating(true)
        navigator.geolocation.getCurrentPosition(
            (position) => {
                setDraft((value) => ({
                    ...value,
                    latitude: Number(position.coords.latitude.toFixed(5)),
                    longitude: Number(position.coords.longitude.toFixed(5)),
                }))
                setLocating(false)
            },
            () => {
                setLocating(false)
                setError('Location permission was unavailable. Enter coordinates manually.')
            },
            { timeout: 12000 },
        )
    }
    const submit = async (event: FormEvent) => {
        event.preventDefault()
        setSaving(true)
        setError('')
        try {
            const result = await communityApi<{ id: number }>(existing ? `groups/${existing.id}` : 'groups', {
                method: existing ? 'PUT' : 'POST',
                body: JSON.stringify({
                    ...draft,
                    ...(existing ? {} : { timeOptions: times.map(serializeTime) }),
                }),
            })
            onSaved(result.id)
        } catch (error) {
            setError(error instanceof Error ? error.message : 'Unable to save the group.')
        } finally {
            setSaving(false)
        }
    }
    const updateDraft = (changes: Partial<GroupDraft>) => setDraft((value) => ({ ...value, ...changes }))
    const addTime = () => setTimes((values) => [...values, newTimeDraft()])
    const removeTime = (index: number) => setTimes((values) => values.filter((_, position) => position !== index))
    const changeTime = (index: number, value: ReturnType<typeof newTimeDraft>) =>
        setTimes((values) => values.map((item, position) => (position === index ? value : item)))
    return { draft, times, saving, locating, error, locate, submit, updateDraft, addTime, removeTime, changeTime }
}

const GroupEditor = (props: GroupEditorProps) => {
    const { hobbies, existing, onClose } = props
    const { draft, times, saving, locating, error, locate, submit, updateDraft, addTime, removeTime, changeTime } =
        useGroupEditor(props)
    return (
        <Dialog title={existing ? 'Edit group' : 'Create a group'} size={580} onClose={onClose} busy={saving}>
            <form onSubmit={(event) => void submit(event)}>
                <Stack gap={16}>
                    <GroupDetailsFields draft={draft} hobbies={hobbies} onChange={updateDraft} />
                    <MeetingCoordinatesFields
                        draft={draft}
                        locating={locating}
                        onChange={updateDraft}
                        onLocate={locate}
                    />
                    {!existing && (
                        <CandidateMeetingTimesFields
                            times={times}
                            onAdd={addTime}
                            onRemove={removeTime}
                            onChange={changeTime}
                        />
                    )}
                    {error && <Alert color="red">{error}</Alert>}
                    <Group
                        justify="flex-end"
                        gap={9}
                        pt={16}
                        style={{ borderTop: '1px solid var(--mantine-color-default-border)' }}
                    >
                        <Button variant="default" disabled={saving} onClick={onClose}>
                            Cancel
                        </Button>
                        <Button type="submit" loading={saving} disabled={locating} leftSection={<Check size={16} />}>
                            {existing ? 'Save changes' : 'Create group'}
                        </Button>
                    </Group>
                </Stack>
            </form>
        </Dialog>
    )
}

export default GroupEditor
