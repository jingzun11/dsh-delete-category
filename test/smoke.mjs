import assert from 'node:assert/strict'
import { mkdtemp, mkdir, readdir, readFile, rm, utimes, writeFile } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { createHash } from 'node:crypto'

const base = await mkdtemp(join(tmpdir(), 'dsh-delete-category-test-'))
const home = join(base, 'home')
const work = join(base, 'work')
const temp = join(base, 'temp')
const rootId = 'session-11111111-1111-1111-1111-111111111111'
const childId = 'session-22222222-2222-2222-2222-222222222222'
const survivorId = 'session-33333333-3333-3333-3333-333333333333'
const exclusiveHex = createHash('sha256').update('exclusive').digest('hex')
const sharedHex = createHash('sha256').update('shared').digest('hex')
const logDir = join(home, 'sessions', '--D-test--', rootId)
const childLogDir = join(home, 'sessions', '--D-test--', childId)
const proj = join(home, 'storages', 'session_projcache', 'sessions', `${rootId}.json`)
const spill = join(temp, 'dsh-spill-abc', `session-${createHash('sha256').update(rootId).digest('hex').slice(0, 12)}`)
const artifact = join(work, 'new.txt')

async function findBackups(dir) {
  const out = []
  const queue = [dir]
  while (queue.length) {
    const current = queue.shift()
    let entries = []
    try { entries = await readdir(current, { withFileTypes: true }) } catch { continue }
    for (const entry of entries) {
      const full = join(current, entry.name)
      if (entry.isDirectory()) queue.push(full)
      else if (entry.name.includes('.bak-dsh-delete-category-')) out.push(full)
    }
  }
  return out
}
const existing = join(work, 'existing.txt')
const exclusiveAttachment = join(home, 'attachments', 'v1', 'objects', exclusiveHex.slice(0, 2), exclusiveHex)
const sharedAttachment = join(home, 'attachments', 'v1', 'objects', sharedHex.slice(0, 2), sharedHex)
const ledger = join(home, 'storages', 'cost-meter', 'ledger.json')
const recent = join(home, 'storages', 'cost-meter', 'ledger.json.details-cache', 'recent.json')

process.env.DSH_HOME = home
process.env.TEMP = temp
process.env.TMP = temp
process.env.TMPDIR = temp

const core = await import('../core.js')

async function fixture() {
  await rm(base, { recursive: true, force: true })
  await Promise.all([mkdir(home, { recursive: true }), mkdir(work, { recursive: true }), mkdir(temp, { recursive: true })])
  await Promise.all([
    mkdir(logDir, { recursive: true }), mkdir(childLogDir, { recursive: true }),
    mkdir(spill, { recursive: true }), mkdir(join(home, 'storages', 'session_projcache', 'sessions'), { recursive: true }),
    mkdir(join(home, 'storages', 'cost-meter', 'ledger.json.details-cache'), { recursive: true }),
    mkdir(join(home, 'attachments', 'v1', 'objects', exclusiveHex.slice(0, 2)), { recursive: true }),
    mkdir(join(home, 'attachments', 'v1', 'objects', sharedHex.slice(0, 2)), { recursive: true }),
  ])
  const now = Date.now() - 5000
  await writeFile(join(logDir, 'session.v4.jsonl.zstd'), 'fake')
  await writeFile(join(childLogDir, 'session.v4.jsonl.zstd'), 'fake')
  await writeFile(join(spill, 'chunk.txt'), 'spill')
  await writeFile(proj, '{}')
  await writeFile(exclusiveAttachment, 'exclusive')
  await writeFile(sharedAttachment, 'shared')
  await writeFile(artifact, 'hello\n')
  await writeFile(existing, 'original\n')
  await utimes(artifact, new Date(now), new Date(now))
  await writeFile(ledger, JSON.stringify({ version: 1, days: [{ date: '2026-12-25', input: 10, output: 5, calls: 2, cost: 1, apiCost: 1, byProviderModel: {}, sessions: [{ id: rootId, input: 10, output: 5, calls: 2, cost: 1, apiCost: 1 }, { id: survivorId, input: 4, output: 2, calls: 1, cost: 0.4, apiCost: 0.4 }] }] }, null, 2))
  await writeFile(recent, JSON.stringify({ version: 1, sessions: [{ sessionId: rootId, at: now }, { sessionId: survivorId, at: now }] }, null, 2))

  const rootEvents = [
    { type: 'user/message', seq: 0, time: now - 100, data: { content: [{ type: 'image', attachment: { attachmentId: `sha256:${exclusiveHex}`, mediaType: 'image/png', bytes: 9, width: 2, height: 2 } }, { type: 'image', attachment: { attachmentId: `sha256:${sharedHex}`, mediaType: 'image/png', bytes: 6, width: 2, height: 2 } }] } },
    { type: 'tool/call', seq: 1, time: now, data: { callId: 'c1', name: 'write', arguments: JSON.stringify({ file_path: artifact, content: 'hello\n' }) } },
    { type: 'tool/result', seq: 2, time: now + 10, data: { toolCallId: 'c1', message: { isError: false, content: [] }, meta: { operation: 'create', path: artifact } } },
    { type: 'tool/call', seq: 3, time: now + 20, data: { callId: 'c2', name: 'edit', arguments: JSON.stringify({ file_path: existing, old_string: 'a', new_string: 'b' }) } },
    { type: 'tool/result', seq: 4, time: now + 30, data: { toolCallId: 'c2', message: { isError: false, content: [] }, meta: { path: existing } } },
  ]
  const survivorEvents = [
    { type: 'user/message', seq: 0, time: now, data: { content: [{ type: 'image', attachment: { attachmentId: `sha256:${sharedHex}`, mediaType: 'image/png', bytes: 6, width: 2, height: 2 } }] } },
  ]

  const snapshots = [
    { header: { id: rootId, cwd: work }, location: { path: join(logDir, 'session.v4.jsonl.zstd') } },
    { header: { id: childId, cwd: work, parentSession: rootId }, location: { path: join(childLogDir, 'session.v4.jsonl.zstd') } },
    { header: { id: survivorId, cwd: work }, location: { path: join(home, 'sessions', '--D-test--', survivorId, 'session.v4.jsonl.zstd') } },
  ]
  const eventsMap = new Map([[rootId, rootEvents], [childId, []], [survivorId, survivorEvents]])

  const workspace = {
    id: 'ws-1', path: work, sessionIds: [rootId, childId, survivorId],
    async detachSession(id) { this.sessionIds = this.sessionIds.filter(x => x !== id) },
    async attachSession(id) { if (!this.sessionIds.includes(id)) this.sessionIds.push(id) },
  }
  const emitted = []
  const ctx = {
    get(key) {
      if (key === 'sessionPersistence') return {
        list: async () => snapshots,
        stat: async (id) => snapshots.find(s => s.header.id === id),
        open: async (id) => {
          const events = eventsMap.get(id) || []
          return { read: async (offset, length) => ({ events: events.slice(offset, offset + length) }), close: async () => {} }
        },
      }
      if (key === 'workspaceRegistry') return {
        list: () => [workspace],
        get: () => workspace,
        unarchiveSession: async () => {},
        unpinSession: async () => {},
        archiveSession: async () => {},
        pinSession: async () => {},
      }
      if (key === 'workspaceController') return {
        follow: async function* () { yield { type: 'baseline', pinnedSessionIds: [rootId], archivedSessionIds: [] } },
      }
      if (key === 'sessionController') return { list: async () => ({ items: [{ sessionId: rootId }, { sessionId: childId }] }) }
      return undefined
    },
    waterfall: async () => [],
    emit: (name, value) => emitted.push([name, value]),
  }
  return { ctx, emitted, workspace }
}

try {
  const makeReleaseCtx = (baseCtx, running = false) => {
    const sessionStore = new Map([[rootId, { id: rootId, detach() { sessionStore.delete(rootId) } }]])
    const agentStore = new Map([[rootId, {
      id: rootId,
      status: running ? 'running' : 'idle',
      cancel() { this.status = 'idle' },
      whenIdle: async () => {},
    }]])
    return {
      ...baseCtx,
      get(key) {
        if (key === 'sessions') return {
          get: id => sessionStore.get(id),
          list: () => [...sessionStore.values()],
          store: sessionStore,
        }
        if (key === 'agents') return {
          get: id => agentStore.get(id),
          store: agentStore,
          detachEntered(entry) { agentStore.delete(entry.id) },
        }
        return baseCtx.get(key)
      },
      parallel: async () => {},
      waterfall: async () => [],
    }
  }

  // 1. light -> trash -> restore
  let env = await fixture()
  let scope = await core.buildScope(env.ctx, { sessionId: rootId, mode: 'light' })
  assert.ok(scope.items.some(i => i.action === 'trash' && i.path === logDir))
  assert.equal(scope.active.length, 0)
  let res = await core.executeScope(env.ctx, scope)
  assert.equal(res.ok, true)
  assert.equal(await core.pathExists(logDir), false)
  assert.equal(await core.pathExists(artifact), true)
  assert.equal(await core.pathExists(exclusiveAttachment), true)
  assert.equal(env.workspace.sessionIds.includes(rootId), false)
  const trash = await core.listTrash()
  assert.equal(trash.length, 1)
  res = await core.restoreTrash(env.ctx, trash[0].entryId)
  assert.equal(res.ok, true)
  assert.equal(await core.pathExists(logDir), true)
  assert.equal(env.workspace.sessionIds.includes(rootId), true)
  assert.equal(await core.listTrash().then(a => a.length), 0)
  console.log('PASS light trash + restore')

  // 2. normal
  env = await fixture()
  scope = await core.buildScope(env.ctx, { sessionId: rootId, mode: 'normal' })
  assert.ok(scope.items.some(i => i.path === exclusiveAttachment))
  assert.ok(!scope.items.some(i => i.path === sharedAttachment))
  assert.ok(!scope.items.some(i => i.action === 'delete' && i.path === artifact))
  res = await core.executeScope(env.ctx, scope)
  assert.equal(res.ok, true)
  assert.equal(await core.pathExists(logDir), false)
  assert.equal(await core.pathExists(childLogDir), false)
  assert.equal(await core.pathExists(proj), false)
  assert.equal(await core.pathExists(spill), false)
  assert.equal(await core.pathExists(exclusiveAttachment), false)
  assert.equal(await core.pathExists(sharedAttachment), true)
  assert.equal(await core.pathExists(artifact), true)
  assert.ok(env.emitted.some(([name, id]) => name === 'api-session/removed' && id === rootId))
  assert.deepEqual(await findBackups(home), [])
  console.log('PASS normal delete')

  // 3. deep
  env = await fixture()
  scope = await core.buildScope(env.ctx, { sessionId: rootId, mode: 'deep' })
  assert.ok(scope.items.some(i => i.action === 'delete' && i.path === artifact))
  assert.ok(scope.items.some(i => i.action === 'skip' && i.path === existing))
  assert.ok(scope.items.some(i => i.action === 'rewrite-json' && i.path === ledger))
  res = await core.executeScope(env.ctx, scope)
  assert.equal(res.ok, true)
  assert.equal(await core.pathExists(artifact), false)
  assert.equal(await core.pathExists(existing), true)
  assert.equal(JSON.parse(await readFile(recent, 'utf8')).sessions.length, 1)
  assert.equal(JSON.parse(await readFile(ledger, 'utf8')).days[0].input, 4)
  assert.deepEqual(await findBackups(home), [])
  console.log('PASS deep delete')

  // 4. active session blocked
  env = await fixture()
  const busyCtx = { ...env.ctx, waterfall: async () => [{ kind: 'turn' }] }
  scope = await core.buildScope(busyCtx, { sessionId: rootId, mode: 'deep' })
  assert.equal(scope.active.length, 2)
  res = await core.executeScope(busyCtx, scope)
  assert.equal(res.ok, false)
  assert.equal(res.code, 'RELEASE_FAILED')
  assert.equal(await core.pathExists(logDir), true)
  assert.ok((await core.loadPending(home)).some(e => e.sessionId === rootId))
  const drained = await core.drainPendingRetries(makeReleaseCtx(env.ctx, true))
  assert.equal(drained.remaining, 0)
  assert.equal(await core.pathExists(logDir), false)
  assert.equal((await core.loadPending(home)).length, 0)
  console.log('PASS active-session retry queue')

  // 4b. live session released directly then deleted
  env = await fixture()
  const releaseCtx = makeReleaseCtx(env.ctx, true)
  scope = await core.buildScope(releaseCtx, { sessionId: rootId, mode: 'normal' })
  res = await core.executeScope(releaseCtx, scope)
  assert.equal(res.ok, true)
  assert.equal(releaseCtx.get('sessions').store.size, 0)
  assert.equal(releaseCtx.get('agents').store.size, 0)
  assert.equal(await core.pathExists(logDir), false)
  assert.equal(await core.pathExists(proj), false)
  console.log('PASS live-session direct release')

  // 5. trash retention 1-7 days / never
  env = await fixture()
  assert.equal(await core.loadRetentionDays(home), 0)
  assert.equal(await core.saveRetentionDays(2, home), 2)
  assert.equal(await core.loadRetentionDays(home), 2)
  const oldName = `1000-${core.shortId(rootId)}`
  const freshName = `2000-${core.shortId(childId)}`
  const oldEntry = join(core.trashRoot(home), oldName)
  const freshEntry = join(core.trashRoot(home), freshName)
  await mkdir(oldEntry, { recursive: true })
  await mkdir(freshEntry, { recursive: true })
  await writeFile(join(oldEntry, 'manifest.json'), JSON.stringify({ entryId: oldName, sessionId: rootId, createdAt: Date.now() - 3 * 86400000 }))
  await writeFile(join(freshEntry, 'manifest.json'), JSON.stringify({ entryId: freshName, sessionId: childId, createdAt: Date.now() }))
  const removed = await core.cleanExpiredTrash(home)
  assert.ok(removed.includes(oldName))
  assert.equal(await core.pathExists(oldEntry), false)
  assert.equal(await core.pathExists(freshEntry), true)
  await core.saveRetentionDays(0, home)
  assert.equal(await core.cleanExpiredTrash(home).then(r => r.length), 0)
  assert.equal(await core.pathExists(freshEntry), true)
  console.log('PASS trash retention')

  // 6. v1.0.4: recycle delete stores expiresAt + normalItems, expiry runs normal delete
  env = await fixture()
  const saved = await core.saveSettings({ retentionDays: 2, confirmAfter: { deep: true, normal: true, light: false } }, home)
  assert.equal(saved.retentionDays, 2)
  assert.deepEqual(saved.confirmAfter, { deep: true, normal: true, light: false })
  scope = await core.buildScope(env.ctx, { sessionId: rootId, mode: 'light' })
  res = await core.executeScope(env.ctx, scope, { displayTitle: '测试会话名称' })
  const entry = (await core.listTrash())[0]
  assert.equal(entry.displayTitle, '测试会话名称')
  assert.equal(typeof entry.expiresAt, 'number')
  assert.equal(entry.hasNormalItems, true)
  const manifest = JSON.parse(await readFile(join(core.trashRoot(home), entry.entryId, 'manifest.json'), 'utf8'))
  assert.equal(manifest.expiresAt, manifest.createdAt + 2 * 86400000)
  assert.ok(Array.isArray(manifest.normalItems))
  manifest.expiresAt = Date.now() - 1
  await writeFile(join(core.trashRoot(home), entry.entryId, 'manifest.json'), JSON.stringify(manifest, null, 2))
  const expired = await core.cleanExpiredTrash(env.ctx, home)
  assert.deepEqual(expired, [entry.entryId])
  assert.equal(await core.pathExists(exclusiveAttachment), false)
  assert.equal(await core.pathExists(sharedAttachment), true)
  assert.equal(await core.listTrash().then(a => a.length), 0)
  assert.equal((await findBackups(home)).length, 0)
  console.log('PASS recycle delete expiry normal-delete chain')

  // 7. restore conflict ask/overwrite/skip + dismiss + remove-trash
  env = await fixture()
  scope = await core.buildScope(env.ctx, { sessionId: rootId, mode: 'light' })
  res = await core.executeScope(env.ctx, scope)
  const conflictEntry = (await core.listTrash())[0]
  await writeFile(proj, 'regenerated')
  let conflict = await core.restoreTrash(env.ctx, conflictEntry.entryId)
  assert.equal(conflict.ok, false)
  assert.equal(conflict.code, 'RESTORE_CONFLICT')
  assert.ok(conflict.conflicts.includes(proj))
  conflict = await core.restoreTrash(env.ctx, conflictEntry.entryId, { onConflict: 'skip' })
  assert.equal(conflict.ok, true)
  assert.equal(await readFile(proj, 'utf8'), 'regenerated')
  assert.equal(await core.pathExists(logDir), true)
  assert.equal(await core.listTrash().then(a => a.length), 0)

  env = await fixture()
  scope = await core.buildScope(env.ctx, { sessionId: rootId, mode: 'light' })
  res = await core.executeScope(env.ctx, scope)
  const dismissEntry = (await core.listTrash())[0]
  const trashedLog = join(core.trashRoot(home), dismissEntry.entryId, 'logs', rootId)
  await core.dismissTrashEntry(dismissEntry.entryId)
  assert.equal(await core.listTrash().then(a => a.length), 0)
  assert.equal(await core.pathExists(trashedLog), true)
  env = await fixture()
  scope = await core.buildScope(env.ctx, { sessionId: rootId, mode: 'light' })
  res = await core.executeScope(env.ctx, scope)
  const removeEntry = (await core.listTrash())[0]
  await core.removeTrashEntry(env.ctx, removeEntry.entryId)
  assert.equal(await core.pathExists(logDir), false)
  assert.equal(await core.pathExists(join(core.trashRoot(home), removeEntry.entryId)), false)
  assert.equal(await core.pathExists(exclusiveAttachment), false)
  console.log('PASS restore conflict + dismiss + remove-trash')

  // 8. v1.0.4 defaults: post-delete confirmations all ON, independent toggles
  env = await fixture()
  assert.deepEqual((await core.loadSettings(home)).confirmAfter, { deep: true, normal: true, light: true })
  await core.saveSettings({ confirmAfter: { deep: false } }, home)
  assert.deepEqual((await core.loadSettings(home)).confirmAfter, { deep: false, normal: true, light: true })
  await core.saveSettings({ confirmAfter: { deep: true } }, home)
  assert.deepEqual((await core.loadSettings(home)).confirmAfter, { deep: true, normal: true, light: true })
  console.log('PASS post-delete confirmation defaults')

  // 9. live session in host registry blocks deletion (no resurrection)
  env = await fixture()
  const liveCtx = {
    ...env.ctx,
    get(key) {
      if (key === 'sessions') return { get: (id) => (id === rootId ? { id } : undefined), list: () => [{ id: rootId }] }
      return env.ctx.get(key)
    },
  }
  scope = await core.buildScope(liveCtx, { sessionId: rootId, mode: 'normal' })
  assert.equal(scope.active.length, 1)
  assert.equal(scope.active[0].activity[0].kind, 'live-session')
  res = await core.executeScope(liveCtx, scope)
  assert.equal(res.ok, false)
  assert.equal(res.code, 'RELEASE_FAILED')
  assert.equal(await core.pathExists(logDir), true)
  const info = await core.inspectSession(liveCtx, rootId)
  assert.equal(info.live, true)
  console.log('PASS live-session release failure retry')
} finally {
  await rm(base, { recursive: true, force: true }).catch(() => {})
}
