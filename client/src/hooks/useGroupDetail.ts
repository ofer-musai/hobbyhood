import { useEffect, useState } from 'react'
import {
    ApiError,
    communityPages,
    groupDetailPages,
    type GroupDetail,
    type GroupMeetup,
    type Profile,
} from '../api/communityApi'
import { startPolling } from '../utils/polling'

export default function useGroupDetail(id: number, onSessionChange: (profile: Profile | null) => void) {
    const [detail, setDetail] = useState<GroupDetail | null>(null)
    const [meetups, setMeetups] = useState<GroupMeetup[]>([])
    const [error, setError] = useState('')
    const [revision, setRevision] = useState(0)
    useEffect(() => {
        const refresh = async (signal: AbortSignal) => {
            try {
                const result = await groupDetailPages(id, {
                    signal,
                })
                const times =
                    result.group.membershipStatus === 'member' || result.group.membershipStatus === 'owner'
                        ? await communityPages<GroupMeetup>(`groups/${id}/meetups`, {
                              signal,
                          })
                        : []
                if (!signal.aborted) {
                    setDetail(result)
                    setMeetups(times.sort((first, second) => first.startsAtUtc.localeCompare(second.startsAtUtc)))
                    setError('')
                }
            } catch (error) {
                if (signal.aborted) return
                if (error instanceof ApiError && error.status === 401) onSessionChange(null)
                else {
                    if (error instanceof ApiError && (error.status === 403 || error.status === 404)) {
                        setDetail(null)
                        setMeetups([])
                    }
                    setError(error instanceof Error ? error.message : 'Unable to load this group.')
                }
            }
        }
        return startPolling(refresh, { intervalMs: 10000 })
    }, [id, revision, onSessionChange])
    return { detail, meetups, error, reload: () => setRevision((value) => value + 1) }
}
