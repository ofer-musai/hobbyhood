import { useEffect, useState } from 'react'
import { ApiError, communityApi, defaultHobbies, type Profile } from '../api/communityApi'

export default function useSession() {
    const [current, setCurrent] = useState<Profile | null>(null)
    const [initializing, setInitializing] = useState(true)
    const [hobbies, setHobbies] = useState(defaultHobbies)
    const [error, setError] = useState('')

    useEffect(() => {
        const controller = new AbortController()
        communityApi<Profile>('me', { signal: controller.signal })
            .then(setCurrent)
            .catch((error) => {
                if (
                    !controller.signal.aborted &&
                    !(error instanceof ApiError && error.status === 401)
                )
                    setError(
                        'The server is unavailable. Please check that the API is running and try again.',
                    )
            })
            .finally(() => {
                if (!controller.signal.aborted) setInitializing(false)
            })
        communityApi<string[]>('hobbies', { signal: controller.signal })
            .then(setHobbies)
            .catch(() => {})
        return () => controller.abort()
    }, [])

    const login = (profile: Profile) => {
        setCurrent(profile)
        setError('')
    }
    return { current, setCurrent, initializing, hobbies, error, login }
}
