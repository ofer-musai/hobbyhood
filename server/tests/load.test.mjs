import assert from 'node:assert/strict'
import { performance } from 'node:perf_hooks'
import { test } from 'node:test'
import { fixture } from './helpers/server.mjs'

test('mixed discovery, membership and chat polling remains responsive under a bounded burst', async context => {
    const app = fixture(context)
    await app.start()
    const account = app.client()
    const login = await account('demo', 'POST')
    assert.equal(login.status, 200)
    const groups = await (await account('groups/mine')).json()
    const group = groups.find(item => item.membershipStatus === 'owner')
    assert.ok(group)
    const latencies = []
    const paths = ['groups?radius=100&pageSize=10', 'groups/mine?pageSize=10', `groups/${group.id}`, `groups/${group.id}/meetups`, `groups/${group.id}/messages`]
    for (let batch = 0; batch < 4; batch++)
        await Promise.all(Array.from({ length: 25 }, async (_, index) => {
            const started = performance.now()
            const response = await account(paths[index % paths.length])
            assert.equal(response.status, 200)
            await response.json()
            latencies.push(performance.now() - started)
        }))
    latencies.sort((first, second) => first - second)
    const p95 = latencies[Math.ceil(latencies.length * 0.95) - 1]
    const budget = Number(process.env.COMMUNITY_LOAD_P95_MS ?? 5000)
    assert.ok(Number.isFinite(budget) && budget > 0, 'The load-test latency budget must be a positive number')
    assert.ok(p95 < budget, `Local burst p95 ${p95.toFixed(0)}ms exceeded ${budget}ms`)
    context.diagnostic(`100 mixed requests, concurrency 25, p95 ${p95.toFixed(0)}ms; this is a smoke budget, not a production capacity guarantee.`)
})
