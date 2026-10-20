import { MantineProvider } from '@mantine/core'
import { cleanup, fireEvent, render, screen } from '@testing-library/react'
import type { ComponentProps, ReactNode } from 'react'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { emptyProfile, type GroupMeetup, type HobbyGroup, type Profile } from '../../api/communityApi'
import { meetingPresentation } from '../../utils/groupMeetups'
import { MeetingCard } from './MeetingCard'

const current: Profile = { ...emptyProfile, id: 1, avatar: '', email: 'member@example.test', isAdministrator: false }
const group: HobbyGroup = {
    id: 1,
    name: 'Test group',
    description: '',
    hobby: 'Hiking',
    location: 'Park',
    latitude: 32,
    longitude: 34,
    owner: current,
    memberCount: 4,
    membershipStatus: 'owner',
    distance: 0,
    timeOptions: [],
}
const meeting: GroupMeetup = {
    id: 2,
    startsAtUtc: '2026-10-19T15:00:00Z',
    timeZoneId: 'UTC',
    durationMinutes: 60,
    status: 'proposed',
    proposedBy: { ...current, id: 3 },
    notes: '',
    revision: 5,
    goingCount: 2,
    isGoing: false,
}
const availability = { uniqueLeader: true, highestAvailability: 2 }
type ProviderProps = { children: ReactNode }
type MeetingCardInput = ComponentProps<typeof MeetingCard>
const Provider = ({ children }: ProviderProps) => <MantineProvider>{children}</MantineProvider>

beforeEach(() => {
    vi.stubGlobal(
        'matchMedia',
        vi.fn(() => ({ matches: false, addEventListener: vi.fn(), removeEventListener: vi.fn() })),
    )
})
afterEach(() => {
    cleanup()
    vi.unstubAllGlobals()
})

function cardProps(): MeetingCardInput {
    return {
        group,
        meeting,
        current,
        ...availability,
        busy: false,
        timeZone: 'UTC',
        onCancel: vi.fn(),
        onRsvp: vi.fn(),
        onConfirm: vi.fn(),
    }
}

describe('meeting presentation', () => {
    it.each([
        ['owner', 'proposed', 1, true, true],
        ['owner', 'confirmed', 1, true, false],
        ['member', 'proposed', 3, true, false],
        ['member', 'confirmed', 3, false, false],
        ['member', 'proposed', 4, false, false],
    ] as const)(
        'preserves %s permissions for %s meetings and user %i',
        (membershipStatus, status, currentId, canCancel, canConfirm) => {
            const result = meetingPresentation(
                { ...group, membershipStatus },
                { ...meeting, status },
                currentId,
                availability,
            )
            expect(result.canCancel).toBe(canCancel)
            expect(result.canConfirm).toBe(canConfirm)
        },
    )

    it('identifies a unique availability leader and keeps attendance calculations finite', () => {
        expect(meetingPresentation(group, meeting, 1, availability)).toMatchObject({
            leading: true,
            percent: 50,
            dayLabel: 'Monday',
        })
        expect(meetingPresentation(group, meeting, 1, { ...availability, uniqueLeader: false }).leading).toBe(false)
        expect(
            meetingPresentation({ ...group, memberCount: 0 }, { ...meeting, goingCount: 0 }, 1, availability).percent,
        ).toBe(0)
    })
})

describe('MeetingCard actions', () => {
    it('sends semantic RSVP, confirmation, and removal callbacks', () => {
        const props = cardProps()
        render(<MeetingCard {...props} />, { wrapper: Provider })
        fireEvent.click(screen.getByRole('checkbox', { name: /Available every monday/i }))
        fireEvent.click(screen.getByRole('button', { name: 'Confirm weekly time' }))
        fireEvent.click(screen.getByRole('button', { name: 'Remove weekly time 2' }))
        expect(props.onRsvp).toHaveBeenCalledWith(meeting, true)
        expect(props.onConfirm).toHaveBeenCalledWith(meeting)
        expect(props.onCancel).toHaveBeenCalledWith(meeting)
    })

    it('hides owner controls from other members', () => {
        render(<MeetingCard {...cardProps()} group={{ ...group, membershipStatus: 'member' }} />, { wrapper: Provider })
        expect(screen.queryByRole('button', { name: 'Confirm weekly time' })).toBeNull()
        expect(screen.queryByRole('button', { name: 'Remove weekly time 2' })).toBeNull()
    })

    it('disables mutation controls while busy', () => {
        render(<MeetingCard {...cardProps()} busy />, { wrapper: Provider })
        expect((screen.getByRole('checkbox') as HTMLInputElement).disabled).toBe(true)
        expect((screen.getByRole('button', { name: 'Confirm weekly time' }) as HTMLButtonElement).disabled).toBe(true)
        expect((screen.getByRole('button', { name: 'Remove weekly time 2' }) as HTMLButtonElement).disabled).toBe(true)
    })
})
