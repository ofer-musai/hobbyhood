import { act, cleanup, renderHook } from '@testing-library/react'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { ApiError, communityApi, emptyProfile, type HobbyGroup, type Profile } from '../api/communityApi'
import useGroupDetail from './useGroupDetail'
import useGroups from './useGroups'

const request = vi.hoisted(() => vi.fn())
vi.mock('../api/communityApi', async (original) => ({
    ...(await original<typeof import('../api/communityApi')>()),
    communityApi: request,
    communityPages: request,
    groupDetailPages: (id: number, options: RequestInit) => request(`groups/${id}`, options),
}))

const current: Profile = { ...emptyProfile, id: 1, avatar: '', email: 'member@example.test', isAdministrator: false }
const group: HobbyGroup = {
    id: 1,
    name: 'Test group',
    description: '',
    hobby: 'Hiking',
    location: 'Park',
    latitude: 32,
    longitude: 34,
    owner: current,
    memberCount: 1,
    membershipStatus: 'owner',
    distance: 0,
    timeOptions: [],
}

beforeEach(() => {
    vi.useFakeTimers()
    vi.mocked(communityApi).mockReset()
})
afterEach(() => {
    cleanup()
    vi.useRealTimers()
})

describe('group polling integration', () => {
    it('debounces search and aborts the previous query lifecycle', async () => {
        vi.mocked(communityApi).mockResolvedValue([])
        const onSessionChange = vi.fn()
        const { result, unmount } = renderHook(() => useGroups(current, false, 0, onSessionChange))
        expect(communityApi).not.toHaveBeenCalled()
        await act(() => vi.advanceTimersByTimeAsync(200))
        const firstSignal = vi.mocked(communityApi).mock.calls[0][1]?.signal
        act(() => result.current.setSearch('coffee'))
        expect(firstSignal?.aborted).toBe(true)
        await act(() => vi.advanceTimersByTimeAsync(200))
        expect(vi.mocked(communityApi).mock.calls[1][0]).toContain('search=coffee')
        const nextSignal = vi.mocked(communityApi).mock.calls[1][1]?.signal
        expect(nextSignal?.aborted).toBe(false)
        unmount()
        expect(nextSignal?.aborted).toBe(true)
    })

    it('notifies the session owner when list authorization expires', async () => {
        vi.mocked(communityApi).mockRejectedValue(new ApiError('Session expired', 401))
        const onSessionChange = vi.fn()
        renderHook(() => useGroups(current, false, 0, onSessionChange))
        await act(() => vi.advanceTimersByTimeAsync(200))
        expect(onSessionChange).toHaveBeenCalledWith(null)
    })

    it('loads meetings only for members and refreshes detail on focus', async () => {
        vi.mocked(communityApi).mockImplementation(async (path) =>
            path.endsWith('/meetups') ? [] : { group, members: [], requests: [] },
        )
        const onSessionChange = vi.fn()
        const { result } = renderHook(() => useGroupDetail(1, onSessionChange))
        await act(async () => {})
        expect(result.current.detail?.group.id).toBe(1)
        expect(vi.mocked(communityApi).mock.calls.map(([path]) => path)).toEqual(['groups/1', 'groups/1/meetups'])
        await act(async () => {
            window.dispatchEvent(new Event('focus'))
        })
        expect(communityApi).toHaveBeenCalledTimes(4)
    })

    it('does not request member-only meetings for non-members', async () => {
        vi.mocked(communityApi).mockResolvedValue({
            group: { ...group, membershipStatus: 'none' },
            members: [],
            requests: [],
        })
        const onSessionChange = vi.fn()
        renderHook(() => useGroupDetail(1, onSessionChange))
        await act(async () => {})
        expect(communityApi).toHaveBeenCalledOnce()
    })
})
