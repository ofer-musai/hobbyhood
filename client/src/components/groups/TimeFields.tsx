import { Group, NativeSelect, SimpleGrid, Stack, TextInput, Textarea } from '@mantine/core'
import { Clock } from 'lucide-react'
import { weekdays, type TimeDraft } from '../../utils/groups'

const TimeFields = ({
    value,
    onChange,
    notes = true,
}: {
    value: TimeDraft
    onChange: (value: TimeDraft) => void
    notes?: boolean
}) => {
    return (
        <Stack gap={12}>
            <SimpleGrid cols={{ base: 1, xs: 2 }} spacing={12}>
                <NativeSelect
                    label="Day of the week"
                    value={value.dayOfWeek}
                    onChange={(event) =>
                        onChange({ ...value, dayOfWeek: Number(event.target.value) })
                    }
                    data={weekdays.map((day, index) => ({ value: String(index), label: day }))}
                />
                <TextInput
                    label="Time"
                    required
                    type="time"
                    step={60}
                    value={value.time}
                    onChange={(event) => onChange({ ...value, time: event.target.value })}
                />
            </SimpleGrid>
            <NativeSelect
                label="Duration"
                value={value.durationMinutes}
                onChange={(event) =>
                    onChange({ ...value, durationMinutes: Number(event.target.value) })
                }
                data={[15, 30, 45, 60, 90, 120, 180, 240, 480].map((minutes) => ({
                    value: String(minutes),
                    label: `${minutes} min`,
                }))}
            />
            <Group gap={5} fz={10} c="dimmed">
                <Clock size={12} />
                {Intl.DateTimeFormat().resolvedOptions().timeZone}
            </Group>
            {notes && (
                <Textarea
                    label="Note"
                    description="Optional"
                    rows={2}
                    maxLength={500}
                    value={value.notes}
                    onChange={(event) => onChange({ ...value, notes: event.target.value })}
                />
            )}
        </Stack>
    )
}

export default TimeFields
