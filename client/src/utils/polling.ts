type PollingOptions = { intervalMs: number; delayMs?: number }

export function startPolling(refresh: (signal: AbortSignal) => Promise<void>, options: PollingOptions) {
    const controller = new AbortController()
    let running = false
    const run = async () => {
        if (running || controller.signal.aborted) return
        running = true
        try {
            await refresh(controller.signal)
        } finally {
            running = false
        }
    }
    const onRefresh = () => void run()
    const delay = options.delayMs ?? 0
    const timeout = delay > 0 ? window.setTimeout(onRefresh, delay) : undefined
    if (delay === 0) onRefresh()
    const timer = window.setInterval(onRefresh, options.intervalMs)
    window.addEventListener('focus', onRefresh)
    return () => {
        controller.abort()
        if (timeout !== undefined) window.clearTimeout(timeout)
        window.clearInterval(timer)
        window.removeEventListener('focus', onRefresh)
    }
}
