import { fireEvent, render, screen, waitFor, cleanup } from '@testing-library/react'
import { MantineProvider } from '@mantine/core'
import { afterEach, beforeAll, describe, expect, it, vi } from 'vitest'
import AccountRecovery from './AccountRecovery'
import { communityApi } from '../../api/communityApi'

vi.mock('../../api/communityApi', () => ({ communityApi: vi.fn() }))

beforeAll(() => {
    Object.defineProperty(window, 'matchMedia', {
        writable: true,
        value: vi.fn().mockImplementation((query: string) => ({
            matches: false,
            media: query,
            onchange: null,
            addListener: vi.fn(),
            removeListener: vi.fn(),
            addEventListener: vi.fn(),
            removeEventListener: vi.fn(),
            dispatchEvent: vi.fn(),
        })),
    })
})
afterEach(() => {
    cleanup()
    vi.clearAllMocks()
})

describe('account recovery', () => {
    it('requests recovery without exposing tokens in the UI', async () => {
        vi.mocked(communityApi).mockResolvedValue({ message: 'If eligible, an email has been sent.' })
        render(
            <MantineProvider>
                <AccountRecovery email="neighbor@example.test" disabled={false} />
            </MantineProvider>,
        )
        fireEvent.click(screen.getByRole('button', { name: 'Forgot password?' }))
        await waitFor(() => expect(screen.getByText('If eligible, an email has been sent.')).toBeTruthy())
        expect(communityApi).toHaveBeenCalledWith('forgot-password', {
            method: 'POST',
            body: JSON.stringify({ email: 'neighbor@example.test' }),
        })
    })

    it('surfaces delivery failures and allows retrying verification', async () => {
        vi.mocked(communityApi).mockRejectedValue(new Error('Email service unavailable.'))
        render(
            <MantineProvider>
                <AccountRecovery email="neighbor@example.test" disabled={false} />
            </MantineProvider>,
        )
        fireEvent.click(screen.getByRole('button', { name: 'Resend verification' }))
        await waitFor(() => expect(screen.getByText('Email service unavailable.')).toBeTruthy())
        expect(communityApi).toHaveBeenCalledWith('verification-email', expect.any(Object))
    })

    it('does not submit an empty email', () => {
        render(
            <MantineProvider>
                <AccountRecovery email="" disabled={false} />
            </MantineProvider>,
        )
        expect(screen.getByRole('button', { name: 'Forgot password?' }).hasAttribute('disabled')).toBe(true)
    })
})
