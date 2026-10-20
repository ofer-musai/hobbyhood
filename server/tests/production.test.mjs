import assert from 'node:assert/strict'
import { writeFileSync } from 'node:fs'
import { join } from 'node:path'
import { test } from 'node:test'
import { fixture, registration } from './helpers/server.mjs'
import { createHash } from 'node:crypto'

test('production refuses incomplete deployment configuration', async context => {
    const app = fixture(context, { ASPNETCORE_ENVIRONMENT: 'Production', DOTNET_ENVIRONMENT: 'Production' })
    await assert.rejects(app.start(), /Production:PublicOrigin/)
})

test('production trusts only configured ingress, enforces HTTPS and disables demo routes', async context => {
    const app = fixture(context, {
        ASPNETCORE_ENVIRONMENT: 'Production', DOTNET_ENVIRONMENT: 'Production',
        AllowedHosts: 'app.example.test', Production__PublicOrigin: 'https://app.example.test',
        Production__TrustedProxies__0: '203.0.113.1',
        Email__Host: 'smtp.example.invalid', Email__From: 'accounts@example.invalid', Accounts__RequireConfirmedEmail: 'true',
    })
    const denylist = join(app.folder, 'password-denylist.txt')
    writeFileSync(denylist, '0'.repeat(64))
    await app.cli('--database', 'migrate')
    await app.start({ Accounts__PasswordDenylistPath: denylist })
    const account = app.client({ Host: 'app.example.test', 'X-Forwarded-Proto': 'https' })
    assert.equal((await account('/health/live')).status, 307)
    await app.stop()
    await app.start({ Accounts__PasswordDenylistPath: denylist, Production__TrustedProxies__0: '127.0.0.1' })
    const health = await account('/health/ready')
    assert.equal(health.status, 200)
    assert.equal(health.headers.get('x-content-type-options'), 'nosniff')
    assert.ok(health.headers.get('strict-transport-security')?.includes('max-age='))
    assert.ok(health.headers.get('x-trace-id'))
    assert.equal((await account('/swagger/v1/swagger.json')).status, 404)
    assert.equal((await account('demo', 'POST')).status, 404)
    assert.equal((await account('groups')).status, 401)
    assert.equal((await account('login', 'POST', { email: 'alex@hobbyhood.demo', password: 'Hobbyhood123!' })).status, 401)
    assert.equal((await app.client({ Host: 'evil.example', 'X-Forwarded-Proto': 'https' })('/health/live')).status, 400)
})

test('oversized requests and expensive-read bursts have explicit limits', async context => {
    const app = fixture(context)
    await app.start()
    const account = app.client()
    assert.equal((await account('login', 'POST', { email: 'x'.repeat(70000), password: 'test' })).status, 413)
    assert.equal((await account('/health/live')).status, 200)
    const responses = []
    for (let batch = 0; batch < 7; batch++) {
        responses.push(...await Promise.all(Array.from({ length: 90 }, () => account('hobbies'))))
    }
    assert.ok(responses.some(response => response.status === 429))
    assert.ok(responses.every(response => response.status === 200 || response.status === 429))
})

test('production cookies are secure and remain valid across a managed restart', async context => {
    const app = fixture(context, {
        AllowedHosts: 'app.example.test', Production__PublicOrigin: 'https://app.example.test',
        Production__TrustedProxies__0: '127.0.0.1',
        Email__Host: 'smtp.example.invalid', Email__From: 'accounts@example.invalid',
    })
    const denylist = join(app.folder, 'password-denylist.txt')
    writeFileSync(denylist, '0'.repeat(64))
    await app.start()
    const account = app.client({ Host: 'app.example.test', 'X-Forwarded-Proto': 'https' })
    assert.equal((await account('register', 'POST', registration)).status, 200)
    await app.stop()
    const production = {
        ASPNETCORE_ENVIRONMENT: 'Production', DOTNET_ENVIRONMENT: 'Production',
        Accounts__RequireConfirmedEmail: 'true', Accounts__PasswordDenylistPath: denylist,
    }
    await app.start(production)
    const login = await account('login', 'POST', registration)
    assert.equal(login.status, 200)
    const cookie = login.headers.get('set-cookie')
    assert.match(cookie, /;\s*secure/i)
    assert.match(cookie, /;\s*httponly/i)
    assert.match(cookie, /;\s*samesite=strict/i)
    await app.stop()
    await app.start(production)
    assert.equal((await account('me')).status, 200)
})

test('password breach checks use the local hash corpus', async context => {
    const app = fixture(context)
    const denylist = join(app.folder, 'password-denylist.txt')
    writeFileSync(denylist, createHash('sha256').update(registration.password).digest('hex'))
    await app.start({ Accounts__PasswordDenylistPath: denylist })
    const response = await app.client()('register', 'POST', registration)
    assert.equal(response.status, 400)
    assert.match((await response.json()).message, /known breach/)
})
