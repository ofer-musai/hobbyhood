import { useState, type FormEvent } from 'react'
import {
    ActionIcon,
    Alert,
    Button,
    Divider,
    Fieldset,
    Group,
    NativeSelect,
    NumberInput,
    SimpleGrid,
    Stack,
    Text,
    TextInput,
    Textarea,
} from '@mantine/core'
import { Check, LocateFixed, Plus, Trash2 } from 'lucide-react'
import { communityApi, type HobbyGroup, type Profile } from '../../api/communityApi'
import { newTimeDraft, serializeTime } from '../../utils/groups'
import Dialog from '../shared/Dialog'
import TimeFields from './TimeFields'

interface Props {
    current: Profile
    hobbies: string[]
    existing?: HobbyGroup
    onClose: () => void
    onSaved: (id: number) => void
}

const GroupEditor = ({ current, hobbies, existing, onClose, onSaved }: Props) => {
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
            const result = await communityApi<{ id: number }>(
                existing ? `groups/${existing.id}` : 'groups',
                {
                    method: existing ? 'PUT' : 'POST',
                    body: JSON.stringify({
                        ...draft,
                        ...(existing ? {} : { timeOptions: times.map(serializeTime) }),
                    }),
                },
            )
            onSaved(result.id)
        } catch (error) {
            setError(error instanceof Error ? error.message : 'Unable to save the group.')
        } finally {
            setSaving(false)
        }
    }
    return (
        <Dialog
            title={existing ? 'Edit group' : 'Create a group'}
            size={580}
            onClose={onClose}
            busy={saving}
        >
            <form onSubmit={(event) => void submit(event)}>
                <Stack gap={16}>
                    <TextInput
                        label="Group name"
                        required
                        maxLength={100}
                        value={draft.name}
                        onChange={(event) => setDraft({ ...draft, name: event.target.value })}
                        placeholder="Saturday trail club"
                    />
                    <NativeSelect
                        label="Hobby"
                        value={draft.hobby}
                        onChange={(event) => setDraft({ ...draft, hobby: event.target.value })}
                        data={hobbies}
                    />
                    <Textarea
                        label="Description"
                        rows={3}
                        maxLength={1500}
                        value={draft.description}
                        onChange={(event) =>
                            setDraft({ ...draft, description: event.target.value })
                        }
                        placeholder="What brings your group together?"
                    />
                    <TextInput
                        label="Meeting location"
                        required
                        maxLength={160}
                        value={draft.location}
                        onChange={(event) => setDraft({ ...draft, location: event.target.value })}
                        placeholder="Public venue, address, or park entrance"
                    />
                    <Stack gap={6}>
                        <Group justify="space-between" gap={8}>
                            <Text fz="sm" fw={500}>
                                Meeting coordinates
                            </Text>
                            <Button
                                variant="subtle"
                                size="compact-xs"
                                loading={locating}
                                leftSection={<LocateFixed size={14} />}
                                onClick={locate}
                            >
                                Use my location
                            </Button>
                        </Group>
                        <SimpleGrid cols={{ base: 1, xs: 2 }} spacing={12}>
                            <NumberInput
                                label="Latitude"
                                required
                                min={-90}
                                max={90}
                                hideControls
                                value={draft.latitude}
                                onChange={(latitude) =>
                                    setDraft({ ...draft, latitude: Number(latitude) })
                                }
                            />
                            <NumberInput
                                label="Longitude"
                                required
                                min={-180}
                                max={180}
                                hideControls
                                value={draft.longitude}
                                onChange={(longitude) =>
                                    setDraft({ ...draft, longitude: Number(longitude) })
                                }
                            />
                        </SimpleGrid>
                    </Stack>
                    {!existing && (
                        <Fieldset
                            variant="unstyled"
                            legend={
                                <Text span fz="sm" fw={600}>
                                    Candidate meeting times
                                </Text>
                            }
                            pt={15}
                            style={{ borderTop: '1px solid var(--mantine-color-default-border)' }}
                        >
                            <Stack gap={15}>
                                {times.map((time, index) => (
                                    <Stack key={index} gap={8}>
                                        <Group justify="space-between">
                                            <Text fz="sm" fw={600}>
                                                Option {index + 1}
                                            </Text>
                                            <ActionIcon
                                                variant="subtle"
                                                color="gray"
                                                title={`Remove time ${index + 1}`}
                                                aria-label={`Remove time ${index + 1}`}
                                                disabled={times.length === 1}
                                                onClick={() =>
                                                    setTimes(
                                                        times.filter(
                                                            (_, position) => position !== index,
                                                        ),
                                                    )
                                                }
                                            >
                                                <Trash2 size={15} />
                                            </ActionIcon>
                                        </Group>
                                        <TimeFields
                                            value={time}
                                            notes={false}
                                            onChange={(value) =>
                                                setTimes(
                                                    times.map((item, position) =>
                                                        position === index ? value : item,
                                                    ),
                                                )
                                            }
                                        />
                                        <Divider />
                                    </Stack>
                                ))}
                                <Button
                                    variant="subtle"
                                    size="compact-sm"
                                    w="fit-content"
                                    disabled={times.length >= 8}
                                    leftSection={<Plus size={15} />}
                                    onClick={() => setTimes([...times, newTimeDraft()])}
                                >
                                    Add another time
                                </Button>
                            </Stack>
                        </Fieldset>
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
                        <Button
                            type="submit"
                            loading={saving}
                            disabled={locating}
                            leftSection={<Check size={16} />}
                        >
                            {existing ? 'Save changes' : 'Create group'}
                        </Button>
                    </Group>
                </Stack>
            </form>
        </Dialog>
    )
}

export default GroupEditor
