import { after, before, test } from 'node:test'
import assert from 'node:assert/strict'
import { spawn, spawnSync } from 'node:child_process'
import { randomUUID } from 'node:crypto'
import { existsSync, mkdirSync, rmSync } from 'node:fs'
import { dirname, join, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'

const serverFolder = resolve(dirname(fileURLToPath(import.meta.url)), '..')
const fixtureFolder = join(serverFolder, `.pagination-fixture-${randomUUID()}`)
const database = join(fixtureFolder, 'community.db')
const localDotnet = join(process.env.LOCALAPPDATA ?? '', 'Microsoft', 'dotnet', 'dotnet.exe')
const executable = process.env.DOTNET_ROOT
    ? join(process.env.DOTNET_ROOT, process.platform === 'win32' ? 'dotnet.exe' : 'dotnet')
    : existsSync(localDotnet)
      ? localDotnet
      : 'dotnet'
let server
let baseUrl
let serverOutput = ''

before(async () => {
    mkdirSync(fixtureFolder)
    server = spawn(
        executable,
        [
            process.env.COMMUNITY_TEST_SERVER_DLL ??
                join(serverFolder, 'bin', 'Debug', 'net10.0', 'BaseWebApp.Server.dll'),
            '--urls',
            'http://127.0.0.1:0',
        ],
        {
            cwd: serverFolder,
            env: {
                ...process.env,
                ASPNETCORE_ENVIRONMENT: 'Development',
                ConnectionStrings__Community: `Data Source=${database}`,
                Logging__LogLevel__Default: 'Warning',
                'Logging__LogLevel__Microsoft.Hosting.Lifetime': 'Information',
            },
            stdio: ['ignore', 'pipe', 'pipe'],
        },
    )
    await new Promise((ready, reject) => {
        let output = ''
        const timer = setTimeout(() => reject(new Error(`Startup timed out: ${output}`)), 20000)
        const capture = (data) => {
            output += data.toString()
            serverOutput += data.toString()
            const match = output.match(/Now listening on: (http:\/\/127\.0\.0\.1:\d+)/)
            if (match) {
                clearTimeout(timer)
                baseUrl = `${match[1]}/api/community/`
                ready()
            }
        }
        server.stdout.on('data', capture)
        server.stderr.on('data', capture)
        server.once('error', (error) => {
            clearTimeout(timer)
            reject(error)
        })
        server.once('exit', (code) => {
            clearTimeout(timer)
            reject(new Error(`Server exited (${code}): ${output}`))
        })
    })
})

after(async () => {
    if (server && server.exitCode === null)
        await new Promise((done) => {
            server.once('exit', done)
            server.kill()
        })
    rmSync(fixtureFolder, { recursive: true, force: true, maxRetries: 5, retryDelay: 100 })
})

function client() {
    let cookie = ''
    return async (path, method = 'GET', body, status = 200) => {
        const response = await fetch(`${baseUrl}${path}`, {
            method,
            headers: { 'Content-Type': 'application/json', 'X-Community-Request': '1', Cookie: cookie },
            body: body === undefined ? undefined : JSON.stringify(body),
        })
        if (response.headers.get('set-cookie')) cookie = response.headers.get('set-cookie').split(';')[0]
        const text = await response.text()
        assert.equal(response.status, status, `${method} ${path}: ${text}${response.status >= 500 ? serverOutput.slice(-6000) : ''}`)
        return { body: text ? JSON.parse(text) : undefined, more: response.headers.get('X-Has-More') === 'true' }
    }
}

async function pages(request, path, size, selector = (body) => body) {
    const items = []
    let more = true
    for (let page = 1; more; page++) {
        assert.ok(page < 1000, 'pagination must terminate')
        const response = await request(`${path}${path.includes('?') ? '&' : '?'}page=${page}&pageSize=${size}`)
        const rows = selector(response.body)
        assert.ok(rows.length <= size)
        items.push(...rows)
        more = response.more
    }
    assert.equal(new Set(items.map((item) => item.id)).size, items.length, 'pages must not repeat rows')
    return items
}

function assertPublic(profile) {
    for (const field of ['email', 'latitude', 'longitude', 'passwordHash', 'securityStamp'])
        assert.equal(Object.hasOwn(profile, field), false, `${field} must not be public`)
}

test('bounded SQL pages, public profile privacy, and resource quotas', async (context) => {
    const owner = client()
    const other = client()
    const own = (await owner('demo', 'POST')).body
    const second = (await other('login', 'POST', { email: 'sara@hobbyhood.demo', password: 'Hobbyhood123!' })).body
    assert.equal(typeof own.latitude, 'number')
    assert.equal(typeof own.longitude, 'number')
    assert.equal(typeof own.email, 'string')
    assert.equal(typeof own.isAdministrator, 'boolean')
    const seed = spawnSync(executable, [join(serverFolder, '..', 'tests', 'PaginationFixtures', 'bin', 'Debug', 'net10.0', 'PaginationFixtures.dll')], {
        input: JSON.stringify([database, own.id, second.id]),
        encoding: 'utf8',
    })
    assert.equal(seed.status, 0, seed.stderr || seed.error?.message)

    await context.test('discovery and mine pages have no gaps, duplicates, or leaked coordinates', async () => {
        const first = await owner('groups')
        assert.equal(first.body.length, 100)
        assert.equal(first.more, true)
        const all = await pages(owner, 'groups', 100)
        const small = await pages(owner, 'groups', 17)
        assert.deepEqual(small.map((item) => item.id), all.map((item) => item.id))
        for (const group of all) {
            assertPublic(group.owner)
            assert.equal(typeof group.latitude, 'number', 'venue coordinates remain public')
            assert.ok(group.timeOptions.length <= 8)
        }
        const mine = await pages(owner, 'groups/mine', 19)
        assert.ok(mine.length > 100)
        const nearest = await pages(owner, 'groups?sort=distance', 29)
        assert.deepEqual(nearest.map((item) => item.distance), nearest.map((item) => item.distance).sort((a, b) => a - b))
        assert.ok((await pages(owner, 'groups?search=Paged%20fixture', 31)).length >= 130)
    })

    await context.test('rosters and historical meetings remain fully accessible in bounded pages', async () => {
        const members = await pages(owner, 'groups/9000', 37, (body) => body.members)
        const requests = await pages(owner, 'groups/9000', 37, (body) => body.requests)
        assert.equal(members.length, 122)
        assert.equal(requests.length, 121)
        members.concat(requests).forEach(assertPublic)
        const meetings = await pages(owner, 'groups/9000/meetups', 41)
        assert.equal(meetings.length, 225)
        meetings.forEach((meeting) => assertPublic(meeting.proposedBy))
        const chat = (await owner('groups/9000/messages')).body
        assert.equal(chat.messages.length, 50)
        assert.equal(chat.hasMore, true)
        chat.messages.forEach((message) => assertPublic(message.author))
    })

    await context.test('invalid pagination and discovery inputs fail without oversized responses', async () => {
        for (const path of ['groups', 'groups/mine', 'groups/9000', 'groups/9000/meetups']) {
            for (const query of ['page=0', 'page=-1', 'page=2147483647', 'pageSize=0', 'pageSize=101'])
                await owner(`${path}?${query}`, 'GET', undefined, 400)
        }
        for (const query of ['sort=anything', `search=${'x'.repeat(201)}`, `hobby=${'x'.repeat(41)}`, 'radius=NaN'])
            await owner(`groups?${query}`, 'GET', undefined, 400)
        assert.deepEqual((await owner('groups?page=21474836')).body, [])
    })

    await context.test('quotas return conflicts and never silently delete history', async () => {
        const time = { startsAt: new Date(Date.now() + 86400000).toISOString(), timeZoneId: 'UTC', durationMinutes: 60 }
        await other('groups', 'POST', {
            name: 'Over quota', hobby: 'Coffee', location: 'Park', latitude: 32.0621, longitude: 34.7712, timeOptions: [time],
        }, 409)
        await owner('groups/10129/join', 'POST', undefined, 409)
        await owner('groups/9000/meetups', 'POST', time, 409)
        await owner('groups/9000/messages', 'POST', { text: 'Over quota' }, 409)
        const newest = (await owner('groups/9000/messages')).body
        assert.equal(newest.messages.at(-1).text, 'Retained history 9999')
        const oldest = (await owner(`groups/9000/messages?beforeId=${newest.messages[0].id}`)).body
        assert.equal(oldest.messages.length, 50)
    })
})
