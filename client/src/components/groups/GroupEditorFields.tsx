import {
    ActionIcon,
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
import { LocateFixed, Plus, Trash2 } from 'lucide-react'
import type { HobbyGroup } from '../../api/communityApi'
import type { newTimeDraft } from '../../utils/groups'
import TimeFields from './TimeFields'

export type GroupDraft = Pick<HobbyGroup, 'name' | 'description' | 'hobby' | 'location' | 'latitude' | 'longitude'>
type TimeDraft = ReturnType<typeof newTimeDraft>

type GroupDetailsFieldsProps = {
    draft: GroupDraft
    hobbies: string[]
    onChange: (changes: Partial<GroupDraft>) => void
}

type MeetingCoordinatesFieldsProps = {
    draft: GroupDraft
    locating: boolean
    onChange: (changes: Partial<GroupDraft>) => void
    onLocate: () => void
}

type CandidateMeetingTimesFieldsProps = {
    times: TimeDraft[]
    onAdd: () => void
    onRemove: (index: number) => void
    onChange: (index: number, value: TimeDraft) => void
}

export const GroupDetailsFields = ({ draft, hobbies, onChange }: GroupDetailsFieldsProps) => {
    return (
        <>
            <TextInput
                label="Group name"
                required
                maxLength={100}
                value={draft.name}
                onChange={(event) => onChange({ name: event.target.value })}
                placeholder="Saturday trail club"
            />
            <NativeSelect
                label="Hobby"
                value={draft.hobby}
                onChange={(event) => onChange({ hobby: event.target.value })}
                data={hobbies}
            />
            <Textarea
                label="Description"
                rows={3}
                maxLength={1500}
                value={draft.description}
                onChange={(event) => onChange({ description: event.target.value })}
                placeholder="What brings your group together?"
            />
            <TextInput
                label="Meeting location"
                required
                maxLength={160}
                value={draft.location}
                onChange={(event) => onChange({ location: event.target.value })}
                placeholder="Public venue, address, or park entrance"
            />
        </>
    )
}

export const MeetingCoordinatesFields = (props: MeetingCoordinatesFieldsProps) => {
    const { draft, locating, onChange, onLocate } = props
    return (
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
                    onClick={onLocate}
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
                    onChange={(latitude) => onChange({ latitude: Number(latitude) })}
                />
                <NumberInput
                    label="Longitude"
                    required
                    min={-180}
                    max={180}
                    hideControls
                    value={draft.longitude}
                    onChange={(longitude) => onChange({ longitude: Number(longitude) })}
                />
            </SimpleGrid>
        </Stack>
    )
}

export const CandidateMeetingTimesFields = (props: CandidateMeetingTimesFieldsProps) => {
    const { times, onAdd, onRemove, onChange } = props
    return (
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
                                onClick={() => onRemove(index)}
                            >
                                <Trash2 size={15} />
                            </ActionIcon>
                        </Group>
                        <TimeFields value={time} notes={false} onChange={(value) => onChange(index, value)} />
                        <Divider />
                    </Stack>
                ))}
                <Button
                    variant="subtle"
                    size="compact-sm"
                    w="fit-content"
                    disabled={times.length >= 8}
                    leftSection={<Plus size={15} />}
                    onClick={onAdd}
                >
                    Add another time
                </Button>
            </Stack>
        </Fieldset>
    )
}
