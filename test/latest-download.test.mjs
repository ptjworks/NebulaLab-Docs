import test from 'node:test'
import assert from 'node:assert/strict'
import { onRequest } from '../functions/download/latest.js'

const releases = 'https://github.com/ptjworks/NebulaLab-Releases/releases'
const latest = releases + '/latest'
const request = (method = 'GET') => new Request('https://nebulalab.app/download/latest?version=beta', { method })

for (const [method, version] of [['GET', '0.9.4'], ['HEAD', '1.12.3']]) {
  test(`${method} redirects to the matching stable installer for ${version}`, async t => {
    const installer = `${releases}/download/v${version}/NebulaLab-${version}-windows-x64-setup.exe`
    const calls = []
    t.mock.method(globalThis, 'fetch', async (url, options) => {
      calls.push([url, options.method, options.redirect])
      return Response.redirect(url === latest ? releases + '/tag/v' + version : 'https://release-assets.githubusercontent.com/signed')
    })
    const response = await onRequest({ request: request(method) })
    assert.deepEqual(calls, [[latest, 'HEAD', 'manual'], [installer, 'HEAD', 'manual']])
    assert.equal(response.status, 302)
    assert.equal(response.headers.get('Location'), installer)
    assert.equal(response.headers.get('Cache-Control'), 'no-store')
  })
}

for (const [scenario, upstream] of [
  ['beta', () => Response.redirect(releases + '/tag/v0.9.5-beta.1')],
  ['foreign origin', () => Response.redirect('https://example.org/tag/v0.9.4')],
  ['missing installer', url => url === latest ? Response.redirect(releases + '/tag/v0.9.4') : new Response(null, { status: 404 })],
  ['timeout', () => { throw new Error('timeout') }],
]) {
  test(`${scenario} falls back to the official release page`, async t => {
    t.mock.method(globalThis, 'fetch', upstream)
    const response = await onRequest({ request: request() })
    assert.equal(response.status, 302)
    assert.equal(response.headers.get('Location'), latest)
    assert.equal(response.headers.get('Cache-Control'), 'no-store')
  })
}

test('rejects writes', async () => {
  const response = await onRequest({ request: request('POST') })
  assert.equal(response.status, 405)
  assert.equal(response.headers.get('Allow'), 'GET, HEAD')
})
