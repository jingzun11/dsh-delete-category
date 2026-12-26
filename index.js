import {
  assertSessionId,
  buildScope,
  cleanExpiredTrash,
  dismissTrashEntry,
  drainPendingRetries,
  executeScope,
  inspectSession,
  listTrash,
  loadSettings,
  removeTrashEntry,
  resolveDshHome,
  restoreTrash,
  saveSettings,
} from './core.js'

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
        const home = resolveDshHome()
        if (action === 'get-settings') {
          await cleanExpiredTrash(c, home)
          return reply({ ok: true, ...(await loadSettings(home)) })
        }
        if (action === 'inspect') {
          return reply({ ok: true, info: await inspectSession(c, body.sessionId) })
        }
        if (action === 'set-settings') {
          return reply({ ok: true, ...(await saveSettings(body, home)) })
        }
        if (action === 'list-trash') {
          await cleanExpiredTrash(c, home)
          await drainPendingRetries(c)
          return reply({ ok: true, home, entries: await listTrash() })
        }
        if (action === 'restore') {
          const result = await restoreTrash(c, body.entryId, { onConflict: body.onConflict })
          return reply(result, result.ok === false ? 409 : 200)
        }
        if (action === 'remove-trash') {
          const result = await removeTrashEntry(c, body.entryId)
          return reply(result)
        }
        if (action === 'dismiss-trash') {
          const result = await dismissTrashEntry(body.entryId)
          return reply(result)
        }
        if (action === 'preview' || action === 'execute') {
          await cleanExpiredTrash(c, home)
          const sessionId = assertSessionId(body.sessionId)
          const mode = body.mode
          if (!['light', 'normal', 'deep'].includes(mode)) throw new Error(`invalid mode: ${mode}`)
          const scope = await buildScope(c, { sessionId, mode })
          if (action === 'preview') {
            return reply({ ok: true, scope })
          }
          if (mode !== 'light' && body.confirm !== true) {
            return reply({ ok: false, code: 'CONFIRM_REQUIRED', message: '需要确认删除清单' }, 409)
          }
          if (body.digest !== scope.digest) {
            return reply({ ok: false, code: 'STALE_SCOPE', message: '删除范围已变化，请重新确认' }, 409)
          }
          const result = await executeScope(c, scope, { displayTitle: body.displayTitle })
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
    c.effect(() => {
      let stopped = false
      const tick = async () => {
        if (stopped) return
        try { await cleanExpiredTrash(c, resolveDshHome()) } catch {}
      }
      const timer = setInterval(tick, 60 * 1000)
      timer.unref?.()
      return () => { stopped = true; clearInterval(timer) }
    }, 'dsh-delete-category: trash retention timer')
    c.effect(() => {
      Promise.resolve().then(() => drainPendingRetries(c)).catch(() => {})
      return () => {}
    }, 'dsh-delete-category: pending retries')
  })
}

export default { name, inject, apply }
