import { after, before, test } from 'node:test'
import assert from 'node:assert/strict'
import { spawn } from 'node:child_process'
import { existsSync, mkdtempSync, rmSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { dirname, join, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'

const serverFolder = resolve(dirname(fileURLToPath(import.meta.url)), '..')
const temporaryFolder = mkdtempSync(join(tmpdir(), 'hobbyhood-groups-'))
const localDotnet = join(process.env.LOCALAPPDATA ?? '', 'Microsoft', 'dotnet', 'dotnet.exe')
let server
let baseUrl

before(async () => {
    const executable = process.env.DOTNET_ROOT
        ? join(process.env.DOTNET_ROOT, process.platform === 'win32' ? 'dotnet.exe' : 'dotnet')
        : existsSync(localDotnet)
          ? localDotnet
          : 'dotnet'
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
                ConnectionStrings__Community: `Data Source=${join(temporaryFolder, 'community.db')}`,
                Logging__LogLevel__Default: 'Warning',
                'Logging__LogLevel__Microsoft.Hosting.Lifetime': 'Information',
            },
            stdio: ['ignore', 'pipe', 'pipe'],
        },
    )
    await new Promise((resolveReady, reject) => {
        let output = ''
        const timeout = setTimeout(() => reject(new Error(`Startup timed out: ${output}`)), 20000)
        const capture = (data) => {
            output += data.toString()
            const match = output.match(/Now listening on: (http:\/\/127\.0\.0\.1:\d+)/)
            if (match) {
                baseUrl = `${match[1]}/api/community/`
                clearTimeout(timeout)
                resolveReady()
            }
        }
        server.stdout.on('data', capture)
        server.stderr.on('data', capture)
        server.once('error', (error) => {
            clearTimeout(timeout)
            reject(error)
        })
        server.once('exit', (code) => {
            clearTimeout(timeout)
            reject(new Error(`Server exited (${code}): ${output}`))
        })
    })
})

after(async () => {
    if (server && server.exitCode === null)
        await new Promise((resolveExit) => {
            server.once('exit', resolveExit)
            server.kill()
        })
    rmSync(temporaryFolder, { recursive: true, force: true, maxRetries: 5, retryDelay: 100 })
})

function client() {
    let cookie = ''
    return async (path, method = 'GET', body, expected = 200) => {
        const response = await fetch(`${baseUrl}${path}`, {
            method,
            headers: {
                'Content-Type': 'application/json',
                'X-Community-Request': '1',
                Cookie: cookie,
            },
            body: body === undefined ? undefined : JSON.stringify(body),
        })
        const setCookie = response.headers.get('set-cookie')
        if (setCookie) cookie = setCookie.split(';')[0]
        const text = await response.text()
        assert.equal(response.status, expected, `${method} ${path}: ${text}`)
        return text ? JSON.parse(text) : undefined
    }
}

test('group discovery, ownership, membership, meetings, chat, and accounts', async (context) => {
    const owner = client()
    const member = client()
    const outsider = client()
    let alex
    let sara
    let tom
    let groupId
    const time = {
        startsAt: new Date(Date.now() + 3 * 86400000).toISOString(),
        durationMinutes: 60,
        notes: 'A relaxed first meeting.',
    }
    const group = {
        name: 'Integration coffee club',
        description: 'A neighborhood coffee table.',
        hobby: 'Coffee',
        location: 'Rothschild 12, Tel Aviv',
        latitude: 32.0621,
        longitude: 34.7712,
        timeOptions: [time],
    }

    await context.test('development Swagger document remains available', async () => {
        const response = await fetch(new URL('/swagger/v1/swagger.json', baseUrl))
        assert.equal(response.status, 200)
        const document = await response.json()
        assert.ok(document.openapi.startsWith('3.'))
        assert.ok(document.paths['/api/community/groups'].get)
        assert.ok(document.paths['/api/community/login'].post)
        assert.ok(document.components.schemas)
    })

    await context.test('authentication and request-header protection remain enforced', async () => {
        await client()('groups', 'GET', undefined, 401)
        assert.equal((await fetch(`${baseUrl}demo`, { method: 'POST' })).status, 403)
        alex = await owner('demo', 'POST')
        sara = await member('login', 'POST', {
            email: 'sara@hobbyhood.demo',
            password: 'Hobbyhood123!',
        })
        tom = await outsider('login', 'POST', {
            email: 'tom@hobbyhood.demo',
            password: 'Hobbyhood123!',
        })
        assert.equal(alex.name, 'Alex Morgan')
        assert.equal(sara.name, 'Sara Green')
    })

    await context.test('discovery searches groups and does not expose account email', async () => {
        const all = await owner('groups')
        assert.equal(all.length, 4)
        assert.ok(all.every((group) => group.owner.id !== alex.id))
        assert.ok(all.every((group) => group.memberCount >= 1 && group.timeOptions.length > 0))
        assert.ok(
            all.every(
                (group) =>
                    group.owner.email === undefined && group.owner.passwordHash === undefined,
            ),
        )
        assert.equal((await owner('groups?search=golden')).length, 1)
        const coffee = await member('groups?hobby=Coffee')
        assert.equal(coffee.length, 1)
        assert.ok(coffee.every((group) => group.hobby === 'Coffee'))
        const nearest = await owner('groups?sort=distance')
        assert.deepEqual(
            nearest.map((group) => group.distance),
            nearest.map((group) => group.distance).sort((first, second) => first - second),
        )
        await owner('groups?radius=0', 'GET', undefined, 400)
        const mine = await owner('groups/mine')
        assert.equal(mine.filter((group) => group.owner.id === alex.id).length, 2)
        for (const oldRoute of ['people', 'connections', 'meetups'])
            await owner(oldRoute, 'GET', undefined, 404)
        assert.equal((await fetch(baseUrl.replace('/community/', '/items'))).status, 404)
    })

    await context.test(
        'creation requires a venue, valid hobby, and future candidate times',
        async () => {
            await owner('groups', 'POST', { ...group, timeOptions: [] }, 400)
            await owner('groups', 'POST', { ...group, timeOptions: [null] }, 400)
            await owner('groups', 'POST', { ...group, location: ' ' }, 400)
            await owner('groups', 'POST', { ...group, hobby: 'Unknown' }, 400)
            await owner('groups', 'POST', { ...group, latitude: 100 }, 400)
            await owner(
                'groups',
                'POST',
                { ...group, timeOptions: [{ ...time, startsAt: '2020-01-01T00:00:00Z' }] },
                400,
            )
            await owner(
                'groups',
                'POST',
                {
                    ...group,
                    timeOptions: [
                        time,
                        {
                            ...time,
                            startsAt: new Date(
                                Date.parse(time.startsAt) + 7 * 86400000,
                            ).toISOString(),
                        },
                    ],
                },
                400,
            )
            groupId = (await owner('groups', 'POST', group)).id
            const created = await owner(`groups/${groupId}`)
            assert.equal(created.group.membershipStatus, 'owner')
            assert.equal(created.group.memberCount, 1)
            assert.equal(created.group.timeOptions.length, 1)
            assert.equal(
                (await owner('groups')).some((group) => group.id === groupId),
                false,
            )
            assert.equal(
                (await owner('groups/mine')).some((group) => group.id === groupId),
                true,
            )
            assert.equal(
                (await member('groups')).some((group) => group.id === groupId),
                true,
            )
            await member(`groups/${groupId}`, 'PUT', group, 403)
            await owner(`groups/${groupId}`, 'PUT', { ...group, name: 'Updated coffee club' })
            assert.equal((await owner(`groups/${groupId}`)).group.name, 'Updated coffee club')
        },
    )

    await context.test(
        'join requests are idempotent and pending members cannot access private features',
        async () => {
            assert.equal((await member(`groups/${groupId}/join`, 'POST')).status, 'pending')
            await member(`groups/${groupId}/join`, 'POST')
            assert.equal((await owner(`groups/${groupId}`)).requests.length, 1)
            assert.equal((await member(`groups/${groupId}`)).members.length, 0)
            assert.equal((await member(`groups/${groupId}`)).requests.length, 0)
            await member(`groups/${groupId}/messages`, 'GET', undefined, 403)
            await member(`groups/${groupId}/messages`, 'POST', { text: 'Not yet a member' }, 403)
            await member(`groups/${groupId}/meetups`, 'POST', time, 403)
            await outsider(
                `groups/${groupId}/members/${sara.id}/respond`,
                'POST',
                { action: 'approve' },
                403,
            )
            await owner(`groups/${groupId}/members/${sara.id}/respond`, 'POST', {
                action: 'approve',
            })
            assert.equal((await member(`groups/${groupId}`)).group.membershipStatus, 'member')
            assert.equal((await member(`groups/${groupId}`)).members.length, 2)
            await outsider(`groups/${groupId}/join`, 'POST')
            await owner(`groups/${groupId}/members/${tom.id}/respond`, 'POST', {
                action: 'decline',
            })
            assert.equal((await outsider(`groups/${groupId}`)).group.membershipStatus, 'none')
        },
    )

    await context.test(
        'members propose and RSVP while only owners confirm nonoverlapping meetings',
        async () => {
            const original = (await member(`groups/${groupId}/meetups`))[0]
            assert.ok(original.startsAtUtc.endsWith('Z'))
            await member(
                `groups/${groupId}/meetups/${original.id}/respond`,
                'POST',
                { action: 'confirm', revision: 1 },
                403,
            )
            await member(`groups/${groupId}/meetups/${original.id}/rsvp`, 'PUT', { going: true })
            await member(`groups/${groupId}/meetups/${original.id}/rsvp`, 'PUT', { going: true })
            assert.equal((await owner(`groups/${groupId}/meetups`))[0].goingCount, 1)
            await owner(
                `groups/${groupId}/meetups/${original.id}/respond`,
                'POST',
                { action: 'confirm', revision: 99 },
                409,
            )
            await owner(`groups/${groupId}/meetups/${original.id}/respond`, 'POST', {
                action: 'confirm',
                revision: 1,
            })
            const proposal = await member(`groups/${groupId}/meetups`, 'POST', {
                ...time,
                startsAt: new Date(Date.parse(time.startsAt) + 1800000).toISOString(),
            })
            await owner(
                `groups/${groupId}/meetups/${proposal.id}/respond`,
                'POST',
                { action: 'confirm', revision: 1 },
                409,
            )
            await member(`groups/${groupId}/meetups/${proposal.id}/respond`, 'POST', {
                action: 'cancel',
                revision: 1,
            })
            await outsider(
                `groups/${groupId}/meetups/${original.id}/rsvp`,
                'PUT',
                { going: true },
                403,
            )
            await member(`groups/${groupId}/meetups`, 'POST', time, 409)
            await member(
                `groups/${groupId}/meetups`,
                'POST',
                {
                    ...time,
                    startsAt: new Date(Date.parse(time.startsAt) + 7 * 86400000).toISOString(),
                },
                409,
            )
            await member(
                `groups/${groupId}/meetups`,
                'POST',
                { ...time, timeZoneId: 'Invalid/Zone' },
                400,
            )
            const recurring = (await owner(`groups/${groupId}/meetups`)).find(
                (meeting) => meeting.id === original.id,
            )
            assert.equal(recurring.timeZoneId, 'UTC')
            assert.ok(Date.parse(recurring.startsAtUtc) > Date.now())
        },
    )

    await context.test(
        'chat is private, paginated, persistent, and moderated by author or owner',
        async () => {
            await outsider(`groups/${groupId}/messages`, 'GET', undefined, 403)
            await member(`groups/${groupId}/messages`, 'POST', { text: ' ' }, 400)
            await member(`groups/${groupId}/messages`, 'POST', { text: 'x'.repeat(2001) }, 400)
            const sent = await member(`groups/${groupId}/messages`, 'POST', {
                text: '  Hello coffee club!  ',
            })
            assert.equal(sent.text, 'Hello coffee club!')
            assert.equal(sent.author.email, undefined)
            assert.ok(sent.createdAtUtc.endsWith('Z'))
            for (let index = 0; index < 51; index++)
                await owner(`groups/${groupId}/messages`, 'POST', { text: `Message ${index}` })
            const latest = await member(`groups/${groupId}/messages`)
            assert.equal(latest.messages.length, 50)
            assert.equal(latest.hasMore, true)
            const older = await member(
                `groups/${groupId}/messages?beforeId=${latest.messages[0].id}`,
            )
            assert.equal(older.messages.length, 2)
            const incremental = await member(`groups/${groupId}/messages?afterId=${sent.id}`)
            assert.equal(incremental.hasMore, true)
            assert.equal(incremental.messages.length, 50)
            await member(`groups/${groupId}/messages?afterId=1&beforeId=2`, 'GET', undefined, 400)
            await member(
                `groups/${groupId}/messages/${latest.messages[0].id}`,
                'DELETE',
                undefined,
                403,
            )
            await owner(`groups/${groupId}/messages/${sent.id}`, 'DELETE', undefined, 204)
            assert.equal(
                (
                    await member(`groups/${groupId}/messages?beforeId=${latest.messages[0].id}`)
                ).messages.some((message) => message.id === sent.id),
                false,
            )
        },
    )

    await context.test(
        'leaving revokes access, clears RSVPs, and withdraws outstanding proposals',
        async () => {
            const proposal = await member(`groups/${groupId}/meetups`, 'POST', {
                ...time,
                startsAt: new Date(Date.parse(time.startsAt) + 86400000).toISOString(),
            })
            await owner(`groups/${groupId}/members/${alex.id}`, 'DELETE', undefined, 400)
            await member(`groups/${groupId}/members/${tom.id}`, 'DELETE', undefined, 403)
            await member(`groups/${groupId}/members/${sara.id}`, 'DELETE', undefined, 204)
            await member(`groups/${groupId}/messages`, 'GET', undefined, 403)
            const times = await owner(`groups/${groupId}/meetups`)
            assert.equal(times.find((time) => time.id === proposal.id).status, 'cancelled')
            assert.ok(times.every((time) => time.goingCount === 0))
            assert.equal((await member(`groups/${groupId}`)).group.membershipStatus, 'none')
        },
    )

    await context.test('deletion is owner-only and removes group access', async () => {
        await member(`groups/${groupId}`, 'DELETE', undefined, 403)
        await owner(`groups/${groupId}`, 'DELETE', undefined, 204)
        await owner(`groups/${groupId}`, 'GET', undefined, 404)
        await owner(`groups/${groupId}/messages`, 'GET', undefined, 404)
        assert.equal(
            (await owner('groups')).some((group) => group.id === groupId),
            false,
        )
    })

    await context.test(
        'registration and profile updates remain available for group discovery',
        async () => {
            const account = client()
            const profile = {
                name: 'New Neighbor',
                email: 'neighbor@example.test',
                password: 'TestOnlyPassword123!',
                bio: '',
                location: 'London',
                latitude: 51.5074,
                longitude: -0.1278,
                hobbies: ['Reading'],
            }
            await account('register', 'POST', { ...profile, password: 'short' }, 400)
            await account('register', 'POST', profile)
            await account('register', 'POST', profile, 409)
            assert.equal((await account('groups')).length, 0)
            await account('me', 'PUT', {
                ...profile,
                location: 'Tel Aviv',
                latitude: 32.0567,
                longitude: 34.77,
            })
            assert.equal((await account('groups')).length, 6)
            await account('logout', 'POST', undefined, 204)
            await account('me', 'GET', undefined, 401)
            await account('login', 'POST', { email: profile.email, password: profile.password })
            assert.equal((await account('me')).location, 'Tel Aviv')
        },
    )
})
