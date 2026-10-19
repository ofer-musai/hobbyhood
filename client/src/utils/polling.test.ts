import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { startPolling } from './polling'

const cleanups: Array<() => void> = []
beforeEach(() => vi.useFakeTimers())
afterEach(() => {
    for (const stop of cleanups.splice(0)) stop()
    vi.useRealTimers()
})

describe('polling lifecycle', () => {
    it('refreshes immediately, on the interval, and on focus', async () => {
        const refresh = vi.fn<(signal: AbortSignal) => Promise<void>>(async () => {})
        cleanups.push(startPolling(refresh, { intervalMs: 1000 }))
        expect(refresh).toHaveBeenCalledOnce()
        await vi.advanceTimersByTimeAsync(1000)
        expect(refresh).toHaveBeenCalledTimes(2)
        window.dispatchEvent(new Event('focus'))
        expect(refresh).toHaveBeenCalledTimes(3)
    })

    it('preserves a delayed initial refresh', async () => {
        const refresh = vi.fn<(signal: AbortSignal) => Promise<void>>(async () => {})
        cleanups.push(startPolling(refresh, { intervalMs: 20000, delayMs: 200 }))
        expect(refresh).not.toHaveBeenCalled()
        await vi.advanceTimersByTimeAsync(199)
        expect(refresh).not.toHaveBeenCalled()
        await vi.advanceTimersByTimeAsync(1)
        expect(refresh).toHaveBeenCalledOnce()
    })

    it('does not overlap in-flight requests', async () => {
        let finish: () => void = () => {}
        const refresh = vi.fn<(signal: AbortSignal) => Promise<void>>(
            () =>
                new Promise<void>((resolve) => {
                    finish = resolve
                }),
        )
        cleanups.push(startPolling(refresh, { intervalMs: 1000 }))
        window.dispatchEvent(new Event('focus'))
        await vi.advanceTimersByTimeAsync(3000)
        expect(refresh).toHaveBeenCalledOnce()
        finish()
        await vi.advanceTimersByTimeAsync(1000)
        expect(refresh).toHaveBeenCalledTimes(2)
    })

    it('aborts and removes timers and focus listeners on cleanup', async () => {
        const refresh = vi.fn<(signal: AbortSignal) => Promise<void>>(async () => {})
        const stop = startPolling(refresh, { intervalMs: 1000 })
        const signal = refresh.mock.calls[0][0]
        stop()
        expect(signal.aborted).toBe(true)
        window.dispatchEvent(new Event('focus'))
        await vi.advanceTimersByTimeAsync(3000)
        expect(refresh).toHaveBeenCalledOnce()
        expect(vi.getTimerCount()).toBe(0)
    })

    it('cancels a delayed initial refresh on cleanup', async () => {
        const refresh = vi.fn<(signal: AbortSignal) => Promise<void>>(async () => {})
        const stop = startPolling(refresh, { intervalMs: 20000, delayMs: 200 })
        stop()
        await vi.advanceTimersByTimeAsync(20000)
        expect(refresh).not.toHaveBeenCalled()
    })
})
