import { useEffect, useRef, useState } from 'react'

type Coordinates = { latitude: number; longitude: number }

type GeolocationOptions = {
    precision: number
    onLocated: (coordinates: Coordinates) => void
    onError: (reason: 'unavailable' | 'failed') => void
    onStart?: () => void
}

export default function useGeolocation(options: GeolocationOptions) {
    const [locating, setLocating] = useState(false)
    const callbacks = useRef(options)
    const requestId = useRef(0)
    useEffect(() => {
        callbacks.current = options
    }, [options])
    useEffect(
        () => () => {
            requestId.current += 1
        },
        [],
    )

    const locate = () => {
        if (!navigator.geolocation) {
            callbacks.current.onError('unavailable')
            return
        }
        const request = ++requestId.current
        setLocating(true)
        callbacks.current.onStart?.()
        navigator.geolocation.getCurrentPosition(
            (position) => {
                if (request !== requestId.current) return
                const { precision, onLocated } = callbacks.current
                onLocated({
                    latitude: Number(position.coords.latitude.toFixed(precision)),
                    longitude: Number(position.coords.longitude.toFixed(precision)),
                })
                setLocating(false)
            },
            () => {
                if (request !== requestId.current) return
                callbacks.current.onError('failed')
                setLocating(false)
            },
            { timeout: 12000 },
        )
    }
    return { locating, locate }
}
