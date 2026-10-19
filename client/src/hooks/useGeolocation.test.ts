import { act, cleanup, renderHook } from '@testing-library/react'
import { afterEach, describe, expect, it, vi } from 'vitest'
import useGeolocation from './useGeolocation'

afterEach(() => {
    cleanup()
    vi.unstubAllGlobals()
})

const position = {
    coords: { latitude: 32.123456, longitude: 34.987654 },
} as GeolocationPosition

function mockGeolocation() {
    const getCurrentPosition = vi.fn<Geolocation['getCurrentPosition']>()
    vi.stubGlobal('navigator', { geolocation: { getCurrentPosition } })
    return getCurrentPosition
}

describe('useGeolocation', () => {
    it.each([
        [4, 32.1235, 34.9877],
        [5, 32.12346, 34.98765],
    ])('preserves %i decimal precision', (precision, latitude, longitude) => {
        const request = mockGeolocation()
        const onLocated = vi.fn()
        const { result } = renderHook(() => useGeolocation({ precision, onLocated, onError: vi.fn() }))
        act(() => result.current.locate())
        expect(result.current.locating).toBe(true)
        expect(request.mock.calls[0][2]).toEqual({ timeout: 12000 })
        act(() => request.mock.calls[0][0](position))
        expect(onLocated).toHaveBeenCalledWith({ latitude, longitude })
        expect(result.current.locating).toBe(false)
    })

    it('reports unavailable browsers without starting a request', () => {
        vi.stubGlobal('navigator', {})
        const onError = vi.fn()
        const { result } = renderHook(() => useGeolocation({ precision: 4, onLocated: vi.fn(), onError }))
        act(() => result.current.locate())
        expect(onError).toHaveBeenCalledWith('unavailable')
        expect(result.current.locating).toBe(false)
    })

    it('reports request failures and clears loading', () => {
        const request = mockGeolocation()
        const onError = vi.fn()
        const onStart = vi.fn()
        const { result } = renderHook(() => useGeolocation({ precision: 4, onLocated: vi.fn(), onError, onStart }))
        act(() => result.current.locate())
        expect(onStart).toHaveBeenCalledOnce()
        act(() => request.mock.calls[0][1]?.({ code: 1 } as GeolocationPositionError))
        expect(onError).toHaveBeenCalledWith('failed')
        expect(result.current.locating).toBe(false)
    })

    it('uses the latest callback when form values change during a request', () => {
        const request = mockGeolocation()
        const first = vi.fn()
        const latest = vi.fn()
        const { result, rerender } = renderHook(
            (onLocated) => useGeolocation({ precision: 4, onLocated, onError: vi.fn() }),
            { initialProps: first },
        )
        act(() => result.current.locate())
        rerender(latest)
        act(() => request.mock.calls[0][0](position))
        expect(first).not.toHaveBeenCalled()
        expect(latest).toHaveBeenCalledOnce()
    })

    it('ignores callbacks after unmount', () => {
        const request = mockGeolocation()
        const onLocated = vi.fn()
        const { result, unmount } = renderHook(() => useGeolocation({ precision: 4, onLocated, onError: vi.fn() }))
        act(() => result.current.locate())
        unmount()
        act(() => request.mock.calls[0][0](position))
        expect(onLocated).not.toHaveBeenCalled()
    })
})
