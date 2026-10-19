export const groupImages: Record<string, string> = {
    Hiking: 'photo-1551632811-561732d1e306',
    Photography: 'photo-1452587925148-ce544e77e70d',
    Coffee: 'photo-1501339847302-ac426a4a7cbb',
    Cycling: 'photo-1532298229144-0ec0c57515c7',
    Running: 'photo-1476480862126-209bfaa8edc8',
    Yoga: 'photo-1544367567-0f2fcb009e0b',
    Cooking: 'photo-1556911220-bff31c812dba',
    Music: 'photo-1511379938547-c1f69419868d',
    Art: 'photo-1460661419201-fd4cecdf8a8b',
    'Board games': 'photo-1610890716171-6b1bb98ffd09',
    Surfing: 'photo-1502680390469-be75c86b636f',
    Reading: 'photo-1507842217343-583bb7270b66',
}

export function groupImage(hobby: string) {
    return `https://images.unsplash.com/${groupImages[hobby] ?? groupImages.Hiking}?auto=format&fit=crop&w=900&q=80`
}

export function localDateTime(value: Date) {
    const pad = (part: number) => String(part).padStart(2, '0')
    return `${value.getFullYear()}-${pad(value.getMonth() + 1)}-${pad(value.getDate())}T${pad(value.getHours())}:${pad(value.getMinutes())}`
}

export const weekdays = [
    'Sunday',
    'Monday',
    'Tuesday',
    'Wednesday',
    'Thursday',
    'Friday',
    'Saturday',
]

export function newTimeDraft() {
    return {
        dayOfWeek: (new Date().getDay() + 1) % 7,
        time: '18:00',
        durationMinutes: 60,
        notes: '',
    }
}

export type TimeDraft = ReturnType<typeof newTimeDraft>

export function serializeTime(time: TimeDraft) {
    if (
        !Number.isInteger(time.dayOfWeek) ||
        time.dayOfWeek < 0 ||
        time.dayOfWeek > 6 ||
        !/^([01]\d|2[0-3]):[0-5]\d$/.test(time.time)
    )
        throw new Error('Choose a weekday and a valid time.')
    const [hours, minutes] = time.time.split(':').map(Number)
    const date = new Date()
    date.setDate(date.getDate() + ((time.dayOfWeek - date.getDay() + 7) % 7))
    date.setHours(hours, minutes, 0, 0)
    while (
        date.getTime() <= Date.now() ||
        date.getHours() !== hours ||
        date.getMinutes() !== minutes
    ) {
        date.setDate(date.getDate() + 7)
        date.setHours(hours, minutes, 0, 0)
    }
    return {
        startsAt: date.toISOString(),
        timeZoneId: Intl.DateTimeFormat().resolvedOptions().timeZone,
        durationMinutes: time.durationMinutes,
        notes: time.notes,
    }
}

export function meetingDate(value: string) {
    return new Intl.DateTimeFormat(undefined, {
        weekday: 'long',
        hour: 'numeric',
        minute: '2-digit',
    }).format(new Date(value))
}
