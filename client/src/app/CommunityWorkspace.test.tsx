import { MantineProvider } from '@mantine/core'
import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react'
import { MemoryRouter, useLocation } from 'react-router-dom'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { communityApi, emptyProfile, type Profile } from '../api/communityApi'
import CommunityWorkspace from './CommunityWorkspace'

vi.mock('../api/communityApi', async (importOriginal) => ({
    ...(await importOriginal<typeof import('../api/communityApi')>()),
    communityApi: vi.fn(),
}))
vi.mock('../pages/GroupsPage', () => ({ default: vi.fn() }))
vi.mock('../pages/GroupPage', () => ({ default: vi.fn() }))

const current: Profile = {
    ...emptyProfile,
    id: 1,
    name: 'Alex Morgan',
    email: 'alex@example.test',
    avatar: '',
    location: 'Neighborhood',
    hobbies: ['Coffee'],
    isAdministrator: false,
}

const LocationProbe = () => {
    const { pathname } = useLocation()
    return <output aria-label="Current path">{pathname}</output>
}

function renderWorkspace(path = '/groups', onSessionChange = vi.fn()) {
    render(
        <MantineProvider env="test">
            <MemoryRouter initialEntries={[path]}>
                <CommunityWorkspace
                    current={current}
                    hobbies={['Coffee', 'Hiking']}
                    onSessionChange={onSessionChange}
                />
                <LocationProbe />
            </MemoryRouter>
        </MantineProvider>,
    )
    return onSessionChange
}

beforeEach(() => {
    vi.stubGlobal(
        'ResizeObserver',
        class ResizeObserver {
            observe = vi.fn()
            unobserve = vi.fn()
            disconnect = vi.fn()
        },
    )
    vi.stubGlobal(
        'matchMedia',
        vi.fn(() => ({ matches: false, addEventListener: vi.fn(), removeEventListener: vi.fn() })),
    )
})

afterEach(() => {
    cleanup()
    vi.resetAllMocks()
    vi.unstubAllGlobals()
})

describe('profile page and avatar menu', () => {
    it('opens an account menu before navigating to the profile page', async () => {
        renderWorkspace()
        fireEvent.click(screen.getByRole('button', { name: 'Account menu' }))
        expect(await screen.findByRole('menuitem', { name: 'View profile' })).toBeTruthy()
        expect(screen.getByRole('menuitem', { name: 'Log out' })).toBeTruthy()
        expect(screen.getByLabelText('Current path').textContent).toBe('/groups')
        fireEvent.click(screen.getByRole('menuitem', { name: 'View profile' }))
        expect(await screen.findByRole('heading', { name: 'Your profile' })).toBeTruthy()
        expect(screen.getByLabelText('Current path').textContent).toBe('/profile')
        expect(screen.queryByRole('dialog')).toBeNull()
        expect(screen.getByRole('button', { name: 'My profile' }).getAttribute('aria-current')).toBe('page')
        expect(screen.getByRole('button', { name: 'Discover groups' }).getAttribute('aria-current')).toBeNull()
        expect(screen.getByRole('button', { name: 'Download my account data' })).toBeTruthy()
        expect(screen.getByRole('button', { name: 'Submit report' })).toBeTruthy()
    })

    it('supports opening the profile URL directly and saving without leaving it', async () => {
        const onSessionChange = renderWorkspace('/profile')
        const saved = { ...current, name: 'Alex Updated' }
        vi.mocked(communityApi).mockResolvedValue(saved)
        fireEvent.change(screen.getByRole('textbox', { name: 'Full name' }), { target: { value: saved.name } })
        fireEvent.click(screen.getByRole('button', { name: 'Save profile' }))
        await waitFor(() => expect(onSessionChange).toHaveBeenCalledWith(saved))
        expect(communityApi).toHaveBeenCalledWith(
            'me',
            expect.objectContaining({
                method: 'PUT',
                body: expect.stringContaining('"name":"Alex Updated"'),
            }),
        )
        expect(screen.getByLabelText('Current path').textContent).toBe('/profile')
        expect(screen.getByText('Profile updated.')).toBeTruthy()
    })

    it('shows save errors and resets unsaved changes to the saved profile', async () => {
        const onSessionChange = renderWorkspace('/profile')
        vi.mocked(communityApi).mockRejectedValue(new Error('Unable to save right now.'))
        fireEvent.change(screen.getByRole('textbox', { name: 'Full name' }), { target: { value: 'Unsaved name' } })
        fireEvent.click(screen.getByRole('button', { name: 'Save profile' }))
        expect(await screen.findByText('Unable to save right now.')).toBeTruthy()
        expect(onSessionChange).not.toHaveBeenCalled()
        fireEvent.click(screen.getByRole('button', { name: 'Reset changes' }))
        expect(screen.getByRole('textbox', { name: 'Full name' }).getAttribute('value')).toBe(current.name)
        expect(screen.queryByText('Unable to save right now.')).toBeNull()
    })

    it('opens the same profile page from side navigation', async () => {
        renderWorkspace('/my-groups')
        fireEvent.click(screen.getByRole('button', { name: 'My profile' }))
        expect(await screen.findByRole('heading', { name: 'Your profile' })).toBeTruthy()
        expect(screen.getByLabelText('Current path').textContent).toBe('/profile')
    })

    it('logs out from the avatar menu and clears the session', async () => {
        const onSessionChange = renderWorkspace('/profile')
        vi.mocked(communityApi).mockResolvedValue(undefined)
        fireEvent.click(screen.getByRole('button', { name: 'Account menu' }))
        fireEvent.click(await screen.findByRole('menuitem', { name: 'Log out' }))
        await waitFor(() => expect(onSessionChange).toHaveBeenCalledWith(null))
        expect(communityApi).toHaveBeenCalledWith('logout', { method: 'POST' })
        await waitFor(() => expect(screen.getByLabelText('Current path').textContent).toBe('/groups'))
    })

    it('keeps the session and shows feedback if menu logout fails', async () => {
        const onSessionChange = renderWorkspace('/profile')
        vi.mocked(communityApi).mockRejectedValue(new Error('Network unavailable.'))
        fireEvent.click(screen.getByRole('button', { name: 'Account menu' }))
        fireEvent.click(await screen.findByRole('menuitem', { name: 'Log out' }))
        expect(await screen.findByText('Unable to log out. Please try again.')).toBeTruthy()
        expect(onSessionChange).not.toHaveBeenCalled()
        expect(screen.getByLabelText('Current path').textContent).toBe('/profile')
    })

    it('still clears the session when profile security revokes sessions', async () => {
        const onSessionChange = renderWorkspace('/profile')
        vi.mocked(communityApi).mockResolvedValue(undefined)
        fireEvent.click(screen.getByRole('button', { name: 'Sign out all sessions' }))
        await waitFor(() => expect(onSessionChange).toHaveBeenCalledWith(null))
        expect(communityApi).toHaveBeenCalledWith('revoke-sessions', { method: 'POST' })
        await waitFor(() => expect(screen.getByLabelText('Current path').textContent).toBe('/groups'))
    })
})
