import assert from 'node:assert/strict'
import { test } from 'node:test'
import { fixture, registration } from './helpers/server.mjs'

test('verified registration, password reset, and one-use tokens revoke old sessions', async context => {
    const app = fixture(context, { Accounts__RequireConfirmedEmail: 'true' })
    await app.start()
    const account = app.client()
    assert.equal((await account('register', 'POST', registration)).status, 202)
    assert.equal((await account('login', 'POST', registration)).status, 401)
    const verification = app.email('verify')
    assert.equal((await account('verify-email', 'POST', { ...verification, token: 'invalid' })).status, 400)
    assert.equal((await account('verify-email', 'POST', verification)).status, 200)
    assert.equal((await account('verify-email', 'POST', verification)).status, 400)
    assert.equal((await account('login', 'POST', registration)).status, 200)
    assert.equal((await account('me')).status, 200)
    assert.equal((await account('forgot-password', 'POST', { email: registration.email })).status, 202)
    const reset = app.email('reset')
    const newPassword = 'ReplacementPassword789!'
    assert.equal((await app.client()('reset-password', 'POST', { ...reset, newPassword })).status, 200)
    assert.equal((await account('me')).status, 401)
    assert.equal((await app.client()('reset-password', 'POST', { ...reset, newPassword })).status, 400)
    assert.equal((await account('login', 'POST', registration)).status, 401)
    assert.equal((await account('login', 'POST', { ...registration, password: newPassword })).status, 200)
    const existing = await account('register', 'POST', registration)
    assert.equal(existing.status, 202)
    const unknown = await account('forgot-password', 'POST', { email: 'unknown@example.test' })
    assert.equal(unknown.status, 202)
    assert.equal((await account('revoke-sessions', 'POST')).status, 204)
    assert.equal((await account('me')).status, 401)
})

test('persistent keys survive restarts; password changes revoke every signed-in session', async context => {
    const app = fixture(context)
    await app.start()
    const first = app.client()
    const second = app.client()
    assert.equal((await first('register', 'POST', registration)).status, 200)
    assert.equal((await second('login', 'POST', registration)).status, 200)
    await app.stop()
    await app.start()
    assert.equal((await first('me')).status, 200)
    assert.equal((await second('me')).status, 200)
    assert.equal((await first('change-password', 'POST', { currentPassword: registration.password, newPassword: 'AnotherUniquePassword123!' })).status, 200)
    assert.equal((await second('me')).status, 401)
    assert.equal((await first('me')).status, 401)
})

test('per-account lockout and per-IP authentication limits are enforced', async context => {
    const app = fixture(context)
    await app.start()
    const account = app.client()
    await account('register', 'POST', registration)
    for (let attempt = 0; attempt < 5; attempt++)
        assert.equal((await account('login', 'POST', { ...registration, password: 'WrongPassword123!' })).status, 401)
    assert.equal((await account('login', 'POST', registration)).status, 401)
    let last
    for (let attempt = 0; attempt < 14; attempt++)
        last = await account('login', 'POST', { email: 'unknown@example.test', password: 'WrongPassword123!' })
    assert.equal(last.status, 429)
    assert.equal(last.headers.get('retry-after'), '60')
})

test('concurrent password failures cannot lose account lockout increments', async context => {
    const app = fixture(context)
    await app.start()
    await app.client()('register', 'POST', registration)
    const failures = await Promise.all(Array.from({ length: 5 }, () =>
        app.client()('login', 'POST', { ...registration, password: 'WrongPassword123!' })))
    assert.ok(failures.every(response => response.status === 401))
    assert.equal((await app.client()('login', 'POST', registration)).status, 401)
})

test('report permissions, administrator suspension, export and account deletion work', async context => {
    const app = fixture(context)
    await app.start()
    const admin = app.client()
    const member = app.client()
    const outsider = app.client()
    const alex = await (await admin('demo', 'POST')).json()
    const neighbor = await (await member('register', 'POST', registration)).json()
    assert.equal((await member('admin/reports')).status, 403)
    assert.equal((await member('admin/reports/1/resolve', 'POST')).status, 403)
    assert.equal((await member(`admin/profiles/${alex.id}/suspend`, 'POST', { suspended: true })).status, 403)
    const report = await (await member('reports', 'POST', { profileId: alex.id, reason: 'Please investigate this account.' })).json()
    await app.stop()
    await app.cli('--admin-email', 'alex@hobbyhood.demo')
    await app.start()
    assert.equal((await admin('me')).status, 401)
    await admin('demo', 'POST')
    const reports = await (await admin('admin/reports')).json()
    assert.ok(reports.some(item => item.id === report.id))
    assert.deepEqual(await (await admin(`admin/reports?afterId=${report.id}`)).json(), [])
    assert.equal((await admin('admin/reports?afterId=-1')).status, 400)
    assert.equal((await admin('admin/reports/2147483647/resolve', 'POST')).status, 404)
    assert.equal((await admin(`admin/profiles/${alex.id}/suspend`, 'POST', { suspended: true })).status, 400)
    assert.equal((await admin('admin/profiles/2147483647/suspend', 'POST', { suspended: true })).status, 404)
    assert.equal((await admin(`admin/profiles/${neighbor.id}/suspend`, 'POST', {})).status, 400)
    assert.equal((await admin(`admin/profiles/${neighbor.id}/suspend`, 'POST', { suspended: true })).status, 204)
    assert.equal((await member('me')).status, 401)
    assert.equal((await outsider('login', 'POST', registration)).status, 401)
    assert.equal((await admin(`admin/profiles/${neighbor.id}/suspend`, 'POST', { suspended: false })).status, 204)
    await member('login', 'POST', registration)
    const startsAt = new Date(Date.now() + 3 * 86400000).toISOString()
    const owned = await member('groups', 'POST', {
        name: 'Account deletion fixture', description: '', hobby: 'Coffee', location: 'Public cafe',
        latitude: 32.05, longitude: 34.77, timeOptions: [{ startsAt, durationMinutes: 60 }],
    })

    assert.equal(owned.status, 200)
    const ownedId = (await owned.json()).id
    await member(`groups/${ownedId}/messages`, 'POST', { text: 'Remove my owned-group content on account deletion.' })
    const sharedGroup = (await (await admin('groups/mine')).json()).find(group => group.membershipStatus === 'owner')
    await member(`groups/${sharedGroup.id}/join`, 'POST')
    await admin(`groups/${sharedGroup.id}/members/${neighbor.id}/respond`, 'POST', { action: 'approve' })
    await member(`groups/${sharedGroup.id}/messages`, 'POST', { text: 'Remove my authored content from a shared group.' })
    const proposal = await member(`groups/${sharedGroup.id}/meetups`, 'POST', { startsAt, durationMinutes: 45, notes: 'Account deletion fixture' })
    assert.equal(proposal.status, 200)
    const proposalId = (await proposal.json()).id
    assert.equal((await member(`groups/${sharedGroup.id}/meetups/${proposalId}/rsvp`, 'PUT', { going: true })).status, 200)
    const exported = await member('me/export')
    assert.equal(exported.status, 200)
    assert.equal(exported.headers.get('content-disposition'), 'attachment; filename="hobbyhood-account.json"')
    const data = await exported.json()
    assert.deepEqual(Object.keys(data).sort(), ['groups', 'memberships', 'messages', 'profile', 'proposals', 'reports', 'rsvps'])
    assert.equal(data.profile.email, registration.email)
    assert.equal(data.profile.latitude, registration.latitude)
    assert.equal(JSON.stringify(data).includes('passwordHash'), false)
    assert.equal(JSON.stringify(data).includes('securityStamp'), false)
    assert.ok(data.groups.some(group => group.id === ownedId))
    assert.ok(data.groups.every(group => group.ownerId === neighbor.id))
    assert.ok(data.memberships.some(member => member.groupId === sharedGroup.id))
    assert.ok(data.memberships.every(member => member.profileId === neighbor.id))
    assert.ok(data.proposals.some(meeting => meeting.id === proposalId))
    assert.ok(data.proposals.every(meeting => meeting.proposedById === neighbor.id))
    assert.ok(data.rsvps.some(rsvp => rsvp.meetupId === proposalId))
    assert.ok(data.rsvps.every(rsvp => rsvp.profileId === neighbor.id))
    assert.equal(data.messages.length, 2)
    assert.ok(data.messages.every(message => message.authorId === neighbor.id))
    assert.deepEqual(data.reports.map(item => item.id), [report.id])
    assert.equal((await admin(`admin/reports/${report.id}/resolve`, 'POST')).status, 204)
    assert.ok((await (await admin('admin/reports')).json()).every(item => item.id !== report.id))
    assert.equal((await member('me', 'DELETE', { password: 'IncorrectPassword123!' })).status, 401)
    assert.equal((await member('me')).status, 200)
    assert.equal((await member(`groups/${ownedId}`)).status, 200)
    assert.equal((await member('me', 'DELETE', { password: registration.password })).status, 204)
    assert.equal((await admin(`groups/${ownedId}`)).status, 404)
    assert.ok((await (await admin(`groups/${sharedGroup.id}/messages`)).json()).messages.every(message => message.author.id !== neighbor.id))
    assert.ok((await (await admin(`groups/${sharedGroup.id}/meetups`)).json()).every(meeting => meeting.id !== proposalId))
    assert.equal((await member('me')).status, 401)
    assert.equal((await outsider('login', 'POST', registration)).status, 401)
})

test('moderation and account data routes require authentication', async context => {
    const app = fixture(context)
    await app.start()
    const anonymous = app.client()
    for (const [path, method, body] of [
        ['reports', 'POST', { profileId: 1, reason: 'Please investigate this account.' }],
        ['admin/reports', 'GET'],
        ['admin/reports/1/resolve', 'POST'],
        ['admin/profiles/1/suspend', 'POST', { suspended: true }],
        ['me/export', 'GET'],
        ['me', 'DELETE', { password: registration.password }],
    ]) {
        assert.equal((await anonymous(path, method, body)).status, 401, `${method} ${path}`)
    }
})

test('reports validate one existing subject and enforce the five-per-day limit', async context => {
    const app = fixture(context)
    await app.start()
    const member = app.client()
    const neighbor = await (await member('register', 'POST', registration)).json()
    const reason = '  Please investigate this community concern.  '
    const group = (await (await member('groups')).json())[0]
    assert.ok(group)
    for (const body of [
        { reason },
        { groupId: group.id, profileId: neighbor.id, reason },
        { groupId: group.id, reason: 'too short' },
        { groupId: group.id, reason: '          ' },
        { profileId: neighbor.id, reason: 'x'.repeat(1001) },
    ]) {
        assert.equal((await member('reports', 'POST', body)).status, 400)
    }
    assert.equal((await member('reports', 'POST', { groupId: 2147483647, reason })).status, 404)
    assert.equal((await member('reports', 'POST', { profileId: 2147483647, reason })).status, 404)
    for (let index = 0; index < 5; index++) {
        const subject = index % 2 === 0 ? { groupId: group.id } : { profileId: neighbor.id }
        const response = await member('reports', 'POST', { ...subject, reason })
        assert.equal(response.status, 200)
        assert.ok(Number.isInteger((await response.json()).id))
    }
    const rejected = await member('reports', 'POST', { groupId: group.id, reason })
    assert.equal(rejected.status, 409)
    assert.match((await rejected.json()).message, /five reports per day/)
    const exported = await (await member('me/export')).json()
    assert.equal(exported.reports.length, 5)
    assert.ok(exported.reports.every(report => report.reason === reason.trim()))
})

test('password-confirmed deletion respects account lockout', async context => {
    const app = fixture(context)
    await app.start()
    const member = app.client()
    assert.equal((await member('register', 'POST', registration)).status, 200)
    for (let attempt = 0; attempt < 5; attempt++)
        assert.equal((await member('me', 'DELETE', { password: 'IncorrectPassword123!' })).status, 401)
    const locked = await member('me', 'DELETE', { password: registration.password })
    assert.equal(locked.status, 401)
    assert.match((await locked.json()).message, /temporarily locked/)
    assert.equal((await member('me')).status, 200)
})
