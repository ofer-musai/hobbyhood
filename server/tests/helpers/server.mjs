import assert from 'node:assert/strict'
import { spawn } from 'node:child_process'
import { existsSync, mkdtempSync, readFileSync, readdirSync, rmSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { dirname, join, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'
import { request as httpRequest } from 'node:http'

const root = resolve(dirname(fileURLToPath(import.meta.url)), '..', '..', '..')
const dotnetName = process.platform === 'win32' ? 'dotnet.exe' : 'dotnet'
const localDotnet = join(process.env.LOCALAPPDATA ?? '', 'Microsoft', 'dotnet', dotnetName)
const dotnet = process.env.DOTNET_ROOT ? join(process.env.DOTNET_ROOT, dotnetName) : existsSync(localDotnet) ? localDotnet : 'dotnet'
const dll = process.env.COMMUNITY_TEST_SERVER_DLL ?? join(root, 'server', 'bin', 'Debug', 'net10.0', 'BaseWebApp.Server.dll')

export function fixture(context, extra = {}) {
    const folder = mkdtempSync(join(tmpdir(), 'hobbyhood-production-checks-'))
    const env = {
        ...process.env,
        ASPNETCORE_ENVIRONMENT: 'Development',
        DOTNET_ENVIRONMENT: 'Development',
        ConnectionStrings__Community: `Data Source=${join(folder, 'community.db')}`,
        Production__DataProtectionKeysPath: join(folder, 'keys'),
        Email__DevelopmentOutboxPath: join(folder, 'outbox'),
        Logging__LogLevel__Default: 'Warning',
        'Logging__LogLevel__Microsoft.Hosting.Lifetime': 'Information',
        ...extra,
    }
    let child
    let exit
    let origin
    let output = ''
    const stop = async () => {
        if (child?.exitCode === null) child.kill()
        if (exit) await exit
    }
    context.after(async () => {
        await stop()
        rmSync(folder, { recursive: true, force: true, maxRetries: 5, retryDelay: 100 })
    })
    const start = async (changes = {}) => {
        output = ''
        child = spawn(dotnet, [dll, '--urls', 'http://127.0.0.1:0'], {
            cwd: join(root, 'server'), env: { ...env, ...changes }, stdio: ['ignore', 'pipe', 'pipe'],
        })
        exit = new Promise(resolveExit => child.once('exit', resolveExit))
        origin = await new Promise((resolveReady, reject) => {
            const timeout = setTimeout(() => reject(new Error(`Server startup timeout: ${output}`)), 20000)
            const capture = data => {
                output += data.toString()
                const match = output.match(/Now listening on: (http:\/\/127\.0\.0\.1:\d+)/)
                if (match) { clearTimeout(timeout); resolveReady(match[1]) }
            }
            child.stdout.on('data', capture)
            child.stderr.on('data', capture)
            child.once('error', error => { clearTimeout(timeout); reject(error) })
            child.once('exit', code => { clearTimeout(timeout); reject(new Error(`Server exited ${code}: ${output}`)) })
        })
        return origin
    }
    const cli = async (...args) => {
        const process = spawn(dotnet, [dll, ...args], { cwd: join(root, 'server'), env, stdio: ['ignore', 'pipe', 'pipe'] })
        let text = ''
        process.stdout.on('data', data => { text += data })
        process.stderr.on('data', data => { text += data })
        const code = await new Promise((resolveExit, reject) => { process.once('error', reject); process.once('exit', resolveExit) })
        assert.equal(code, 0, text)
    }
    const client = (headers = {}) => {
        let cookie = ''
        return async (path, method = 'GET', body) => {
            const url = `${origin}${path.startsWith('/') ? path : `/api/community/${path}`}`
            const options = {
                method, redirect: 'manual',
                headers: { 'Content-Type': 'application/json', 'X-Community-Request': '1', Cookie: cookie, ...headers },
                body: body === undefined ? undefined : JSON.stringify(body),
            }
            const response = headers.Host ? await new Promise((resolveResponse, reject) => {
                const request = httpRequest(url, { method, headers: options.headers }, incoming => {
                    const chunks = []
                    incoming.on('data', chunk => chunks.push(chunk))
                    incoming.once('error', reject)
                    incoming.once('end', () => {
                        const responseHeaders = new Headers()
                        for (const [key, value] of Object.entries(incoming.headers))
                            if (value !== undefined) responseHeaders.set(key, Array.isArray(value) ? value.join(', ') : value)
                        resolveResponse(new Response(incoming.statusCode === 204 ? null : Buffer.concat(chunks), { status: incoming.statusCode, headers: responseHeaders }))
                    })
                })
                request.once('error', reject)
                request.end(options.body)
            }) : await fetch(url, options)
            const setCookie = response.headers.get('set-cookie')
            if (setCookie) cookie = setCookie.split(';')[0]
            return response
        }
    }
    const email = purpose => {
        const files = readdirSync(join(folder, 'outbox')).map(file => JSON.parse(readFileSync(join(folder, 'outbox', file), 'utf8')))
        const message = files.filter(file => file.purpose === purpose).at(-1)
        assert.ok(message, `No ${purpose} email was delivered`)
        const link = new URL(message.link)
        return { email: link.searchParams.get('email'), token: link.searchParams.get('token') }
    }
    return { folder, env, start, stop, cli, client, email, output: () => output }
}

export const registration = {
    name: 'Production Neighbor', email: 'production@example.test', password: 'UniqueTestPassword456!',
    bio: '', location: 'Public neighborhood', latitude: 32.05, longitude: 34.77, hobbies: ['Coffee'],
}
