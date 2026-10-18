import { after, before, test } from 'node:test'
import assert from 'node:assert/strict'
import { spawn } from 'node:child_process'
import { existsSync, mkdtempSync, rmSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { dirname, join, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'

const serverFolder = resolve(dirname(fileURLToPath(import.meta.url)), '..')
const temporaryFolder = mkdtempSync(join(tmpdir(), 'hobbyhood-test-'))
const localDotnet = join(process.env.LOCALAPPDATA ?? '', 'Microsoft', 'dotnet', 'dotnet.exe')
let server
let baseUrl

before(async () => {
  const executable = process.env.DOTNET_ROOT
    ? join(process.env.DOTNET_ROOT, process.platform === 'win32' ? 'dotnet.exe' : 'dotnet')
    : existsSync(localDotnet) ? localDotnet : 'dotnet'
  server = spawn(executable, [join(serverFolder, 'bin', 'Debug', 'net8.0', 'BaseWebApp.Server.dll'), '--urls', 'http://127.0.0.1:0'], {
    cwd: serverFolder,
    env: {
      ...process.env,
      ASPNETCORE_ENVIRONMENT: 'Development',
      ConnectionStrings__Default: `Data Source=${join(temporaryFolder, 'items.db')}`,
      ConnectionStrings__Community: `Data Source=${join(temporaryFolder, 'community.db')}`,
      Logging__LogLevel__Default: 'Warning',
      'Logging__LogLevel__Microsoft.Hosting.Lifetime': 'Information',
    },
    stdio: ['ignore', 'pipe', 'pipe'],
  })
  await new Promise((resolveReady, reject) => {
    let output = ''
    const timeout = setTimeout(() => reject(new Error(`Server startup timed out: ${output}`)), 20000)
    const capture = data => {
      output += data.toString()
      const match = output.match(/Now listening on: (http:\/\/127\.0\.0\.1:\d+)/)
      if (match) { baseUrl = `${match[1]}/api/community/`; clearTimeout(timeout); resolveReady() }
    }
    server.stdout.on('data', capture)
    server.stderr.on('data', capture)
    server.once('error', error => { clearTimeout(timeout); reject(error) })
    server.once('exit', code => { clearTimeout(timeout); reject(new Error(`Server exited (${code}): ${output}`)) })
  })
})

after(async () => {
  if (server && server.exitCode === null) {
    await new Promise(resolveExit => { server.once('exit', resolveExit); server.kill() })
  }
  rmSync(temporaryFolder, { recursive: true, force: true, maxRetries: 5, retryDelay: 100 })
})

function client() {
  let cookie = ''
  return async (path, method = 'GET', body, expected = 200) => {
    const response = await fetch(`${baseUrl}${path}`, {
      method,
      headers: { 'Content-Type': 'application/json', 'X-Community-Request': '1', Cookie: cookie },
      body: body === undefined ? undefined : JSON.stringify(body),
    })
    const setCookie = response.headers.get('set-cookie')
    if (setCookie) cookie = setCookie.split(';')[0]
    const text = await response.text()
    assert.equal(response.status, expected, `${method} ${path}: ${text}`)
    return text ? JSON.parse(text) : undefined
  }
}

test('community accounts, matching, privacy, profiles, and connections', async context => {
  const demo = client()
  const member = client()
  const profile = { name: 'Integration Neighbor', bio: 'Coffee and hiking on the weekend.', location: 'Florentin, Tel Aviv', latitude: 32.0567, longitude: 34.77, hobbies: ['Hiking', 'Coffee'] }
  const credentials = { email: 'neighbor@example.test', password: 'TestOnlyPassword123!' }
  let demoProfile
  let memberProfile

  await context.test('anonymous access and cross-site mutations are rejected', async () => {
    await client()('people', 'GET', undefined, 401)
    assert.equal((await fetch(`${baseUrl}demo`, { method: 'POST' })).status, 403)
  })

  await context.test('demo login returns seeded nearby matches without private data', async () => {
    demoProfile = await demo('demo', 'POST')
    assert.equal(demoProfile.name, 'Alex Morgan')
    const people = await demo('people')
    assert.equal(people.length, 10)
    assert.equal(people[0].profile.name, 'Maya Levi')
    for (const person of people) {
      assert.ok(person.sharedHobbies.length > 0)
      assert.ok(person.distance <= 10)
      assert.notEqual(person.profile.id, demoProfile.id)
      assert.equal(person.profile.email, undefined)
      assert.equal(person.profile.passwordHash, undefined)
      assert.equal(person.profile.latitude, Number(person.profile.latitude.toFixed(3)))
    }
  })

  await context.test('name, hobby, radius, and distance sort control results', async () => {
    assert.equal((await demo('people?search=Maya')).length, 1)
    assert.equal((await demo('people?search=nobodymatches')).length, 0)
    assert.ok((await demo('people?radius=1')).length < 10)
    const hikers = await demo('people?hobby=Hiking')
    assert.ok(hikers.length > 0)
    assert.ok(hikers.every(person => person.profile.hobbies.includes('Hiking')))
    const nearest = await demo('people?sort=distance')
    assert.deepEqual(nearest.map(person => person.distance), nearest.map(person => person.distance).sort((first, second) => first - second))
    await demo('people?radius=-1', 'GET', undefined, 400)
    await demo('people?radius=101', 'GET', undefined, 400)
  })

  await context.test('registration validates passwords, hobbies, locations, and duplicate emails', async () => {
    await member('register', 'POST', { ...profile, ...credentials, password: 'short' }, 400)
    await member('register', 'POST', { ...profile, ...credentials, hobbies: [] }, 400)
    await member('register', 'POST', { ...profile, ...credentials, hobbies: ['Unknown'] }, 400)
    await member('register', 'POST', { ...profile, ...credentials, latitude: 100 }, 400)
    memberProfile = await member('register', 'POST', { ...profile, ...credentials })
    assert.equal((await member('me')).id, memberProfile.id)
    await member('register', 'POST', { ...profile, ...credentials }, 409)
  })

  await context.test('connection requests persist, require recipient acceptance, and are idempotent', async () => {
    assert.equal((await member(`connections/${demoProfile.id}`, 'POST')).status, 'pending')
    assert.equal((await member(`connections/${demoProfile.id}`, 'POST')).status, 'pending')
    const incoming = await demo('connections')
    assert.equal(incoming.length, 1)
    assert.equal(incoming[0].incoming, true)
    assert.equal((await demo(`connections/${memberProfile.id}`, 'POST')).status, 'accepted')
    assert.equal((await member('connections'))[0].status, 'accepted')
    await member(`connections/${memberProfile.id}`, 'POST', undefined, 400)
    await member(`connections/${demoProfile.id}`, 'DELETE', undefined, 204)
    assert.equal((await demo('connections')).length, 0)
  })

  await context.test('activity proposals require a connection, validate details, and negotiate before confirmation', async () => {
    const startsAt = new Date(Date.now() + 86400000).toISOString()
    const details = { partnerId: memberProfile.id, hobby: 'Coffee', place: 'Neighborhood cafe', startsAt, durationMinutes: 60, notes: 'An afternoon coffee.' }
    await demo('meetups', 'POST', details, 400)
    await member(`connections/${demoProfile.id}`, 'POST')
    await demo('meetups', 'POST', details, 400)
    await demo(`connections/${memberProfile.id}`, 'POST')
    await demo('meetups', 'POST', { ...details, startsAt: '2020-01-01T00:00:00Z' }, 400)
    await demo('meetups', 'POST', { ...details, hobby: 'Cycling' }, 400)
    await demo('meetups', 'POST', { ...details, durationMinutes: 0 }, 400)
    const proposal = await demo('meetups', 'POST', details)
    const pending = (await member('meetups'))[0]
    assert.equal(pending.awaitingYourResponse, true)
    assert.equal(pending.partner.id, demoProfile.id)
    assert.equal(pending.partner.email, undefined)
    assert.equal(Date.parse(pending.startsAtUtc), Date.parse(startsAt))
    assert.ok(pending.startsAtUtc.endsWith('Z'))
    const outsider = client()
    await outsider('register', 'POST', { ...profile, name: 'Outside Neighbor', email: 'outsider@example.test', password: credentials.password })
    assert.equal((await outsider('meetups')).length, 0)
    await outsider(`meetups/${proposal.id}/respond`, 'POST', { action: 'accept', revision: 1 }, 404)
    await outsider(`meetups/${proposal.id}`, 'PUT', { ...details, revision: 1 }, 404)
    await demo(`meetups/${proposal.id}/respond`, 'POST', { action: 'accept', revision: 1 }, 409)
    await member(`meetups/${proposal.id}/respond`, 'POST', { action: 'accept', revision: 99 }, 409)
    await member(`meetups/${proposal.id}`, 'PUT', { ...details, startsAt: new Date(Date.now() + 90000000).toISOString(), revision: 1 })
    const counter = (await demo('meetups'))[0]
    assert.equal(counter.revision, 2)
    assert.equal(counter.awaitingYourResponse, true)
    const competing = await demo('meetups', 'POST', { ...details, startsAt: counter.startsAtUtc })
    await member(`meetups/${proposal.id}/respond`, 'POST', { action: 'accept', revision: 2 }, 409)
    assert.equal((await demo(`meetups/${proposal.id}/respond`, 'POST', { action: 'accept', revision: 2 })).status, 'confirmed')
    await member(`meetups/${competing.id}/respond`, 'POST', { action: 'accept', revision: 1 }, 409)
    await demo(`meetups/${competing.id}/respond`, 'POST', { action: 'cancel', revision: 1 })
    await demo('meetups', 'POST', { ...details, startsAt: counter.startsAtUtc }, 409)
    await member(`meetups/${proposal.id}/respond`, 'POST', { action: 'cancel', revision: 3 })
    assert.equal((await demo('meetups'))[0].status, 'cancelled')
    const declined = await demo('meetups', 'POST', details)
    await member(`meetups/${declined.id}/respond`, 'POST', { action: 'decline', revision: 1 })
    assert.equal((await member('meetups')).find(meetup => meetup.id === declined.id).status, 'declined')
    const abandoned = await demo('meetups', 'POST', details)
    await demo(`connections/${memberProfile.id}`, 'DELETE', undefined, 204)
    assert.equal((await member('meetups')).find(meetup => meetup.id === abandoned.id).status, 'cancelled')
    await member(`meetups/${abandoned.id}/respond`, 'POST', { action: 'accept', revision: 1 }, 409)
  })

  await context.test('profile edits persist across logout and password login and update geographic matches', async () => {
    await member('me', 'PUT', { ...profile, name: 'Updated Neighbor', location: 'London', latitude: 51.5074, longitude: -0.1278 })
    assert.equal((await member('people')).length, 0)
    await member('logout', 'POST', undefined, 204)
    await member('me', 'GET', undefined, 401)
    await member('login', 'POST', { ...credentials, password: 'incorrect' }, 401)
    const restored = await member('login', 'POST', credentials)
    assert.equal(restored.name, 'Updated Neighbor')
    assert.equal(restored.location, 'London')
    assert.deepEqual(restored.hobbies, profile.hobbies)
  })
})