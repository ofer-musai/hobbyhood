import { afterEach, describe, expect, it, vi } from 'vitest'
import { communityApi, communityPages, groupDetailPages } from './communityApi'

afterEach(() => vi.unstubAllGlobals())

describe('bounded API page loaders', () => {
    it('follows every page and passes cancellation to each fetch', async () => {
        const fetch = vi.fn()
        fetch.mockResolvedValueOnce(new Response(JSON.stringify([{ id: 1 }]), { headers: { 'X-Has-More': 'true' } }))
        fetch.mockResolvedValueOnce(new Response(JSON.stringify([{ id: 2 }]), { headers: { 'X-Has-More': 'false' } }))
        vi.stubGlobal('fetch', fetch)
        const signal = new AbortController().signal
        expect(await communityPages('groups?sort=distance', { signal })).toEqual([{ id: 1 }, { id: 2 }])
        expect(fetch.mock.calls.map(([path]) => path)).toEqual([
            '/api/community/groups?sort=distance&page=1&pageSize=100',
            '/api/community/groups?sort=distance&page=2&pageSize=100',
        ])
        expect(fetch.mock.calls.every(([, options]) => options.signal === signal)).toBe(true)
    })

    it('combines both roster streams instead of hiding members after the first page', async () => {
        const fetch = vi.fn()
        fetch.mockResolvedValueOnce(
            new Response(JSON.stringify({ group: { id: 1 }, members: [{ id: 1, name: 'Z' }], requests: [] }), {
                headers: { 'X-Has-More': 'true' },
            }),
        )
        fetch.mockResolvedValueOnce(
            new Response(JSON.stringify({ group: { id: 1 }, members: [{ id: 2, name: 'A' }], requests: [{ id: 3 }] })),
        )
        vi.stubGlobal('fetch', fetch)
        const detail = await groupDetailPages(1)
        expect(detail.members.map((profile) => profile.id)).toEqual([2, 1])
        expect(detail.requests.map((profile) => profile.id)).toEqual([3])
    })

    it('uses safe ProblemDetails text as well as existing domain messages', async () => {
        const fetch = vi.fn()
        fetch.mockResolvedValueOnce(
            new Response(JSON.stringify({ detail: 'Safe detail', title: 'Failure' }), { status: 400 }),
        )
        fetch.mockResolvedValueOnce(new Response(JSON.stringify({ title: 'Unavailable' }), { status: 503 }))
        fetch.mockResolvedValueOnce(new Response(JSON.stringify({ message: 'Domain conflict' }), { status: 409 }))
        vi.stubGlobal('fetch', fetch)
        await expect(communityApi('groups')).rejects.toThrow('Safe detail')
        await expect(communityApi('groups')).rejects.toThrow('Unavailable')
        await expect(communityApi('groups')).rejects.toThrow('Domain conflict')
    })
})
