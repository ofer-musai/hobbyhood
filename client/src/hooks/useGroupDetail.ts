import { useEffect, useState } from 'react'
import {
    ApiError,
    communityApi,
    type GroupDetail,
    type GroupMeetup,
    type Profile,
} from '../api/communityApi'

export default function useGroupDetail(
    id: number,
    onSessionChange: (profile: Profile | null) => void,
) {
    const [detail, setDetail] = useState<GroupDetail | null>(null)
    const [meetups, setMeetups] = useState<GroupMeetup[]>([])
    const [error, setError] = useState('')
    const [revision, setRevision] = useState(0)
    useEffect(() => {
        const controller = new AbortController()
        const refresh = async () => {
            try {
                const result = await communityApi<GroupDetail>(`groups/${id}`, {
                    signal: controller.signal,
                })
                const times =
                    result.group.membershipStatus === 'member' ||
                    result.group.membershipStatus === 'owner'
                        ? await communityApi<GroupMeetup[]>(`groups/${id}/meetups`, {
                              signal: controller.signal,
                          })
                        : []
                if (!controller.signal.aborted) {
                    setDetail(result)
                    setMeetups(times)
                    setError('')
                }
            } catch (error) {
                if (controller.signal.aborted) return
                if (error instanceof ApiError && error.status === 401) onSessionChange(null)
                else {
                    if (
                        error instanceof ApiError &&
                        (error.status === 403 || error.status === 404)
                    ) {
                        setDetail(null)
                        setMeetups([])
                    }
                    setError(error instanceof Error ? error.message : 'Unable to load this group.')
                }
            }
        }
        void refresh()
        const interval = setInterval(() => void refresh(), 10000)
        window.addEventListener('focus', refresh)
        return () => {
            controller.abort()
            clearInterval(interval)
            window.removeEventListener('focus', refresh)
        }
    }, [id, revision, onSessionChange])
    return { detail, meetups, error, reload: () => setRevision((value) => value + 1) }
}
