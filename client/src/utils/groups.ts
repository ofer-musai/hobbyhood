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

export function newTimeDraft() {
  const tomorrow = new Date()
  tomorrow.setDate(tomorrow.getDate() + 1)
  tomorrow.setHours(18, 0, 0, 0)
  return { startsAt: localDateTime(tomorrow), durationMinutes: 60, notes: '' }
}

export type TimeDraft = ReturnType<typeof newTimeDraft>

export function serializeTime(time: TimeDraft) {
  const date = new Date(time.startsAt)
  if (!Number.isFinite(date.getTime()) || localDateTime(date) !== time.startsAt || date.getTime() <= Date.now())
    throw new Error('Choose a valid future time in your time zone.')
  return { ...time, startsAt: date.toISOString() }
}

export function meetingDate(value: string) {
  return new Intl.DateTimeFormat(undefined, { weekday: 'short', month: 'short', day: 'numeric', hour: 'numeric', minute: '2-digit' }).format(new Date(value))
}