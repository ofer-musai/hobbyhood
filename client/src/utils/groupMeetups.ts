import { type GroupMeetup, type HobbyGroup } from '../api/communityApi'

import { weekdays } from './groups'

export function calendarLink(group: HobbyGroup, meeting: GroupMeetup) {
    const zone = meeting.timeZoneId ?? 'UTC'
    const format = (date: Date) => {
        const parts = Object.fromEntries(
            new Intl.DateTimeFormat('en-US', {
                timeZone: zone,
                year: 'numeric',
                month: '2-digit',
                day: '2-digit',
                hour: '2-digit',
                minute: '2-digit',
                second: '2-digit',
                hourCycle: 'h23',
            })
                .formatToParts(date)
                .map((part) => [part.type, part.value]),
        )
        return `${parts.year}${parts.month}${parts.day}T${parts.hour}${parts.minute}${parts.second}`
    }
    const start = new Date(meeting.startsAtUtc)
    return `https://calendar.google.com/calendar/render?${new URLSearchParams({ action: 'TEMPLATE', text: group.name, location: group.location, details: meeting.notes, dates: `${format(start)}/${format(new Date(start.getTime() + meeting.durationMinutes * 60000))}`, ctz: zone, recur: 'RRULE:FREQ=WEEKLY' })}`
}

export function slotDay(meeting: GroupMeetup) {
    return weekdays.indexOf(
        new Intl.DateTimeFormat('en-US', {
            weekday: 'long',
            timeZone: meeting.timeZoneId ?? 'UTC',
        }).format(new Date(meeting.startsAtUtc)),
    )
}
