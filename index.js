import { assertSessionId, buildScope, executeScope, listTrash, resolveDshHome, restoreTrash } from './core.js'

export const name = 'dsh-delete-category'
export const inject = ['connection']

const ROUTE = '/api/dsh-delete-category'
const JSON_HEADERS = { 'cache-control': 'no-store' }

function reply(payload, status = 200) {
  return Response.json(payload, { status, headers: JSON_HEADERS })
}

function fail(error, status = 400) {
  return reply({ ok: false, message: error?.message || String(error) }, status)
}

export function apply(ctx) {
  ctx.inject(['connection'], (c) => {
    const register = c.get('connection')?.fetch?.register?.bind(c.get('connection').fetch)
    if (typeof register !== 'function') return

    const handler = async (request) => {
      try {
        const body = await request.json()
        const action = body?.action
        if (action === 'list-trash') {
          return reply({ ok: true, home: resolveDshHome(), entries: await listTrash() })
        }
        if (action === 'restore') {
          const result = await restoreTrash(c, body.entryId)
          return reply(result, result.ok === false ? 409 : 200)
        }
        if (action === 'preview' || action === 'execute') {
          const sessionId = assertSessionId(body.sessionId)
          const mode = body.mode
          if (!['light', 'normal', 'deep'].includes(mode)) throw new Error(`invalid mode: ${mode}`)
          const scope = await buildScope(c, { sessionId, mode })
          if (scope.active.length > 0) {
            return reply({
              ok: false,
              code: 'SESSION_ACTIVE',
              message: '会话仍在运行，请先停止后再删除',
              active: scope.active,
            }, 409)
          }
          if (action === 'preview') {
            return reply({ ok: true, scope })
          }
          if (mode !== 'light' && body.confirm !== true) {
            return reply({ ok: false, code: 'CONFIRM_REQUIRED', message: '需要确认删除清单' }, 409)
          }
          if (body.digest !== scope.digest) {
            return reply({ ok: false, code: 'STALE_SCOPE', message: '删除范围已变化，请重新确认' }, 409)
          }
          const result = await executeScope(c, scope)
          return reply(result, result.ok === false ? 409 : 200)
        }
        return reply({ ok: false, message: `unknown action: ${String(action)}` }, 400)
      } catch (error) {
        return fail(error)
      }
    }

    c.effect(
      () => register({ path: ROUTE, methods: ['POST'], requestBody: 'buffered', fetch: handler }),
      'dsh-delete-category: route',
    )
  })
}

export default { name, inject, apply }
