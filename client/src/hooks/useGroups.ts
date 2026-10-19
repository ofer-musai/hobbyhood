import { useDeferredValue, useEffect, useState } from 'react'
import { ApiError, communityApi, type HobbyGroup, type Profile } from '../api/communityApi'

export default function useGroups(
    current: Profile,
    mine: boolean,
    revision: number,
    onSessionChange: (profile: Profile | null) => void,
) {
    const [groups, setGroups] = useState<HobbyGroup[]>([])
    const [search, setSearch] = useState('')
    const deferredSearch = useDeferredValue(search)
    const [hobbySelection, setSelectedHobbies] = useState<string[] | null>(null)
    const selectedHobbies = hobbySelection ?? current.hobbies
    const [radius, setRadius] = useState(25)
    const [sort, setSort] = useState('recommended')
    const [loading, setLoading] = useState(true)
    const [error, setError] = useState('')
    const [retry, setRetry] = useState(0)
    useEffect(() => {
        const controller = new AbortController()
        const refresh = () => {
            setLoading(true)
            const query = new URLSearchParams({
                search: deferredSearch,
                radius: String(radius),
                sort,
            })
            communityApi<HobbyGroup[]>(mine ? 'groups/mine' : `groups?${query}`, {
                signal: controller.signal,
            })
                .then((result) => {
                    if (!controller.signal.aborted) {
                        setGroups(result)
                        setError('')
                    }
                })
                .catch((error) => {
                    if (controller.signal.aborted) return
                    if (error instanceof ApiError && error.status === 401) onSessionChange(null)
                    else setError(error instanceof Error ? error.message : 'Unable to load groups.')
                })
                .finally(() => {
                    if (!controller.signal.aborted) setLoading(false)
                })
        }
        const timer = setTimeout(refresh, 200)
        const interval = setInterval(refresh, 20000)
        window.addEventListener('focus', refresh)
        return () => {
            controller.abort()
            clearTimeout(timer)
            clearInterval(interval)
            window.removeEventListener('focus', refresh)
        }
    }, [current, mine, deferredSearch, radius, sort, revision, retry, onSessionChange])
    const visibleGroups = mine
        ? groups
        : groups.filter((group) => selectedHobbies.includes(group.hobby))
    return {
        groups: visibleGroups,
        search,
        setSearch,
        selectedHobbies,
        setSelectedHobbies,
        radius,
        setRadius,
        sort,
        setSort,
        loading,
        error,
        reload: () => setRetry((value) => value + 1),
    }
}
