import { createHash } from 'node:crypto'
import { cp, lstat, mkdir, readdir, readFile, rename, rm, stat, writeFile } from 'node:fs/promises'
import { homedir, tmpdir } from 'node:os'
import { basename, dirname, isAbsolute, join, relative, resolve, sep } from 'node:path'

const SESSION_ID = /^(?:session-)?[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i
const HEX_ID = /^sha256:([0-9a-f]{64})$/i
const REQUEST_IMAGE_TRANSFORM_VERSION = 'request-image-v7'
const IMAGE_ENCODING_QUALITIES = [85, 75, 60]
const DEFAULT_MIN_SHRINK_FACTOR = 1.1
const DEFAULT_BYTE_HEADROOM = 0.95
const MAX_EVENTS_PER_SESSION = 200000
const MAX_SCAN_NODES = 2000000
const MAX_DERIVED_FILES = 2000
const MAX_DERIVED_BYTES = 2 * 1024 * 1024

export function resolveDshHome() {
  const configured = typeof process.env.DSH_HOME === 'string' ? process.env.DSH_HOME.trim() : ''
  return resolve(configured || join(homedir(), '.dsh'))
}

export function resolveTempRoots() {
  const roots = [process.env.TEMP, process.env.TMP, process.env.TMPDIR, tmpdir()]
  const out = []
  for (const value of roots) {
    if (typeof value !== 'string' || !value.trim()) continue
    const root = resolve(value.trim())
    if (!out.includes(root)) out.push(root)
  }
  return out
}

export function resolveSpillRoots(ctx) {
  const configured = ctx?.get?.('spillStore')?.root
  const roots = []
  if (typeof configured === 'string' && configured.trim()) roots.push(resolve(configured.trim()))
  for (const root of resolveTempRoots()) if (!roots.includes(root)) roots.push(root)
  return roots
}

export function trashRoot(home = resolveDshHome()) {
  return join(home, 'dsh-delete-category', 'trash')
}

export function settingsFile(home = resolveDshHome()) {
  return join(home, 'dsh-delete-category', 'settings.json')
}

export async function loadRetentionDays(home = resolveDshHome()) {
  try {
    const data = JSON.parse(await readFile(settingsFile(home), 'utf8'))
    const days = Number(data?.retentionDays)
    if (Number.isInteger(days) && days >= 0 && days <= 7) return days
  } catch {}
  return 0
}

export async function saveRetentionDays(days, home = resolveDshHome()) {
  const value = Number(days)
  if (!Number.isInteger(value) || value < 0 || value > 7) throw new Error('retentionDays must be an integer from 0 to 7')
  const file = settingsFile(home)
  await mkdir(dirname(file), { recursive: true })
  await writeFile(file, `${JSON.stringify({ retentionDays: value }, null, 2)}\n`, 'utf8')
  return value
}

export async function cleanExpiredTrash(home = resolveDshHome(), days = null) {
  const retention = days === null ? await loadRetentionDays(home) : Number(days)
  if (!Number.isInteger(retention) || retention <= 0 || retention > 7) return []
  const root = trashRoot(home)
  if (!await pathExists(root)) return []
  const cutoff = Date.now() - retention * 24 * 60 * 60 * 1000
  const removed = []
  for (const entry of await readdir(root, { withFileTypes: true })) {
    if (!entry.isDirectory()) continue
    const entryDir = join(root, entry.name)
    let createdAt = 0
    try {
      const manifest = JSON.parse(await readFile(join(entryDir, 'manifest.json'), 'utf8'))
      createdAt = Number(manifest?.createdAt) || 0
    } catch {}
    if (!createdAt) {
      const prefix = Number(entry.name.split('-')[0])
      if (Number.isFinite(prefix)) createdAt = prefix
    }
    if (createdAt && createdAt <= cutoff) {
      await safeRemove(home, entryDir)
      removed.push(entry.name)
    }
  }
  return removed
}

export function assertSessionId(id) {
  if (typeof id !== 'string' || !SESSION_ID.test(id)) {
    throw new Error(`invalid session id: ${String(id)}`)
  }
  return id
}

export function assertInside(root, target) {
  const base = resolve(root)
  const item = resolve(target)
  const rel = relative(base, item)
  if (rel === '' || rel.startsWith('..' + sep) || rel === '..' || isAbsolute(rel)) {
    throw new Error(`path escapes root: ${item}`)
  }
  return item
}

export async function assertNoSymlinkBelow(root, target) {
  const base = resolve(root)
  const item = resolve(target)
  const rel = relative(base, item)
  if (rel === '' || rel.startsWith('..') || isAbsolute(rel)) throw new Error(`path escapes root: ${item}`)
  let current = base
  for (const part of rel.split(sep)) {
    current = join(current, part)
    try {
      const info = await lstat(current)
      if (info.isSymbolicLink()) throw new Error(`refusing symbolic link: ${current}`)
    } catch (error) {
      if (error?.code === 'ENOENT') return
      throw error
    }
  }
}

export async function safeRemove(root, target) {
  const item = assertInside(root, target)
  await assertNoSymlinkBelow(root, item)
  await rm(item, { recursive: true, force: true, maxRetries: 3, retryDelay: 120 })
}

export async function safeMove(root, from, to) {
  return safeMoveBetween(root, from, root, to)
}

export async function safeMoveBetween(srcRoot, from, dstRoot, to) {
  const src = assertInside(srcRoot, from)
  const dst = assertInside(dstRoot, to)
  await assertNoSymlinkBelow(srcRoot, src)
  await mkdir(dirname(dst), { recursive: true })
  try {
    await rename(src, dst)
  } catch (error) {
    if (error?.code !== 'EXDEV') throw error
    await cp(src, dst, { recursive: true, verbatimSymlinks: false })
    await rm(src, { recursive: true, force: true, maxRetries: 3 })
  }
}

export function rootForPath(target, home = resolveDshHome(), extraRoots = []) {
  const resolved = resolve(target)
  try {
    assertInside(home, resolved)
    return home
  } catch {}
  for (const root of [...extraRoots, ...resolveTempRoots()]) {
    try {
      assertInside(root, resolved)
      return root
    } catch {}
  }
  return null
}

export async function pathExists(target) {
  try {
    await lstat(target)
    return true
  } catch (error) {
    if (error?.code === 'ENOENT') return false
    throw error
  }
}

export function shortId(id) {
  return assertSessionId(id).replace(/^session-/, '').replace(/-/g, '').slice(0, 12)
}

export function sessionSpillPrefix(id) {
  return `session-${createHash('sha256').update(assertSessionId(id)).digest('hex').slice(0, 12)}`
}

export function digestOf(value) {
  return createHash('sha256').update(JSON.stringify(value)).digest('hex')
}

export async function readEvents(persistence, id) {
  const handle = await persistence.open(id, 'read')
  try {
    const events = []
    let offset = 0
    while (events.length < MAX_EVENTS_PER_SESSION) {
      const result = await handle.read(offset, 512)
      const batch = result?.events ?? []
      if (batch.length === 0) break
      events.push(...batch)
      offset += batch.length
    }
    return events
  } finally {
    await handle.close()
  }
}

export function parseArgs(value) {
  if (typeof value !== 'string') return null
  try {
    const parsed = JSON.parse(value)
    return parsed && typeof parsed === 'object' ? parsed : null
  } catch {
    return null
  }
}

export function collectAttachmentRefs(events) {
  const refs = new Map()
  let nodes = 0
  const walk = (value, depth) => {
    if (value === null || typeof value !== 'object' || depth > 12 || nodes > MAX_SCAN_NODES) return
    nodes += 1
    if (Array.isArray(value)) {
      for (const item of value) walk(item, depth + 1)
      return
    }
    const attach = value.attachment
    if (attach && typeof attach === 'object' && typeof attach.attachmentId === 'string') {
      const match = HEX_ID.exec(attach.attachmentId)
      if (match) {
        const hex = match[1].toLowerCase()
        const prev = refs.get(hex)
        if (!prev || (typeof attach.width === 'number' && typeof attach.height === 'number')) {
          refs.set(hex, {
            attachmentId: attach.attachmentId,
            mediaType: typeof attach.mediaType === 'string' ? attach.mediaType : 'image/png',
            bytes: Number(attach.bytes) || 0,
            width: Number(attach.width) || 0,
            height: Number(attach.height) || 0,
          })
        }
      }
    }
    for (const key of Object.keys(value)) walk(value[key], depth + 1)
  }
  for (const event of events) walk(event?.data, 0)
  return refs
}

function requestImageTargets(ref) {
  const seen = new Set()
  const add = (width, height, maxImageBytes, imageTargetBytes) => {
    if (!Number.isSafeInteger(width) || !Number.isSafeInteger(height) || width <= 0 || height <= 0) return
    if (!Number.isSafeInteger(maxImageBytes) || !Number.isSafeInteger(imageTargetBytes)) return
    if (imageTargetBytes > maxImageBytes || imageTargetBytes <= 0) return
    seen.add(JSON.stringify({ width, height, maxImageBytes, imageTargetBytes }))
  }
  const byteBudgets = [2097152, 4194304, 5242880, 8388608, 15728640]
  const dims = [[768, 768], [1024, 1024], [1152, 1152], [1280, 1280], [1536, 1536], [1568, 1568], [2048, 2048], [4096, 4096]]
  for (const [w, h] of dims) {
    for (const bytes of byteBudgets) add(w, h, bytes, bytes)
  }
  if (ref.width > 0 && ref.height > 0) {
    for (const bytes of byteBudgets) add(ref.width, ref.height, bytes, bytes)
  }
  return [...seen].map(text => JSON.parse(text))
}

export function requestVariantPaths(home, ref) {
  const root = join(home, 'cache', 'attachments', 'request-images')
  const out = []
  for (const target of requestImageTargets(ref)) {
    const descriptor = JSON.stringify({
      transformVersion: REQUEST_IMAGE_TRANSFORM_VERSION,
      attachmentId: ref.attachmentId,
      targetWidth: target.width,
      targetHeight: target.height,
      maxImageBytes: target.maxImageBytes,
      imageTargetBytes: target.imageTargetBytes,
      resize: { minShrinkFactor: DEFAULT_MIN_SHRINK_FACTOR, byteHeadroom: DEFAULT_BYTE_HEADROOM },
      encoding: {
        webpQualities: IMAGE_ENCODING_QUALITIES,
        webpEffort: 0,
        jpegQualities: IMAGE_ENCODING_QUALITIES,
        order: ['alpha:webp', 'opaque:jpeg'],
        colourspace: 'srgb',
      },
    })
    const hex = createHash('sha256').update(descriptor).digest('hex')
    const path = join(root, hex.slice(0, 2), hex)
    if (!out.includes(path)) out.push(path)
  }
  return out
}

export function attachmentPaths(home, hex, ref) {
  const prefix = hex.slice(0, 2)
  const candidates = [
    join(home, 'attachments', 'v1', 'objects', prefix, hex),
    join(home, 'attachments', 'v1', 'file-objects', prefix, hex),
    join(home, 'attachments', 'v1', 'files', prefix, hex),
  ]
  if (ref) candidates.push(...requestVariantPaths(home, ref))
  return candidates
}

function parseAddFilePatch(input, cwd) {
  const lines = String(input || '').split(/\r?\n/)
  const files = []
  let current = null
  for (const line of lines) {
    const add = /^\*\*\* Add File: (.+)$/.exec(line)
    if (add) {
      current = { rel: add[1].trim(), lines: [] }
      files.push(current)
      continue
    }
    if (/^\*\*\* (?:Update File|Delete File|Move to|End Patch)/.test(line)) {
      current = null
      continue
    }
    if (current && line.startsWith('+')) current.lines.push(line.slice(1))
  }
  return files.map(file => ({
    path: isAbsolute(file.rel) ? resolve(file.rel) : resolve(cwd, file.rel),
    content: file.lines.join('\n') + (file.lines.length ? '\n' : ''),
  }))
}

function artifactCandidates(events, cwd) {
  const calls = new Map()
  const results = []
  const skipped = []
  for (const event of events) {
    if (event?.type === 'tool/call' && event.data) {
      calls.set(event.data.callId, { name: event.data.name, args: parseArgs(event.data.arguments), time: event.time })
    }
  }
  for (const event of events) {
    if (event?.type !== 'tool/result' || !event.data) continue
    const id = event.data.toolCallId || event.data.message?.toolCallId || event.data.message?.source?.callId
    const call = calls.get(id)
    if (!call || !['write', 'edit', 'apply_patch', 'run_code'].includes(call.name)) continue
    const meta = event.data.meta || {}
    const isError = event.data.message?.isError === true
    if (isError) continue
    if (call.name === 'write') {
      const path = typeof meta.path === 'string' ? resolve(meta.path) : (typeof call.args?.file_path === 'string' ? resolve(call.args.file_path) : null)
      if (!path) continue
      if (meta.operation === 'create' && typeof call.args?.content === 'string') {
        results.push({ path, content: call.args.content, time: event.time, tool: 'write' })
      } else {
        skipped.push({ path, reason: '非本次新建或写入内容不可核对' })
      }
    } else if (call.name === 'apply_patch' && typeof call.args?.input === 'string') {
      for (const file of parseAddFilePatch(call.args.input, cwd)) {
        results.push({ path: file.path, content: file.content, time: event.time, tool: 'apply_patch' })
      }
      if (call.args.input.includes('*** Update File:')) {
        skipped.push({ path: cwd, reason: 'apply_patch 修改了既有文件' })
      }
    } else if (call.name === 'edit') {
      const path = typeof meta.path === 'string' ? resolve(meta.path) : (typeof call.args?.file_path === 'string' ? resolve(call.args.file_path) : null)
      if (path) skipped.push({ path, reason: 'edit 只修改既有文件，不属于可证明新建' })
    } else if (call.name === 'run_code') {
      const text = typeof call.args?.code === 'string' ? call.args.code : ''
      const match = /(?:writeFileSync|writeFile)\(\s*['"]([^'"]+)['"]/.exec(text)
      if (match) skipped.push({ path: resolve(cwd, match[1]), reason: 'run_code 写入无法无损证明，需人工确认' })
    }
  }
  return { results, skipped }
}

async function insideAllowedRoots(allowedRoots, target) {
  for (const root of allowedRoots) {
    try {
      assertInside(root, target)
      return true
    } catch {}
  }
  return false
}

export async function resolveWorkspaceArtifacts(events, cwd, allowedRoots, home) {
  const { results, skipped } = artifactCandidates(events, cwd)
  const lastTouch = new Map()
  for (const event of events) {
    if (!event?.data || typeof event.time !== 'number') continue
    if (event.type === 'tool/call' && ['write', 'edit', 'apply_patch', 'run_code'].includes(event.data.name)) {
      const args = parseArgs(event.data.arguments)
      const paths = []
      if (typeof args?.file_path === 'string') paths.push(resolve(cwd, args.file_path))
      if (typeof args?.input === 'string') {
        for (const file of parseAddFilePatch(args.input, cwd)) paths.push(file.path)
      }
      for (const path of paths) lastTouch.set(path, Math.max(lastTouch.get(path) ?? 0, event.time))
    }
  }
  const keep = new Map()
  const skipMap = new Map()
  for (const item of skipped) {
    if (item.path !== cwd) skipMap.set(item.path, item.reason)
  }
  for (const candidate of results) {
    const path = resolve(candidate.path)
    if (skipMap.has(path)) continue
    if (!await insideAllowedRoots(allowedRoots, path)) {
      skipMap.set(path, '超出会话工作区范围')
      continue
    }
    if (path.startsWith(resolve(home) + sep)) {
      skipMap.set(path, '位于 DSH_HOME 内，未作为工作区产物删除')
      continue
    }
    try {
      await assertNoSymlinkBelow(dirname(path), path)
      const info = await stat(path)
      if (!info.isFile()) {
        skipMap.set(path, '目标不是普通文件')
        continue
      }
      const current = await readFile(path, 'utf8')
      if (current !== candidate.content) {
        skipMap.set(path, '当前内容与会话写入不一致')
        continue
      }
      if (Math.abs(info.mtimeMs - candidate.time) > 30000) {
        skipMap.set(path, '文件修改时间与会话写入时间不符')
        continue
      }
      const later = lastTouch.get(path) ?? 0
      if (later > candidate.time + 1) {
        skipMap.set(path, '会话后续又修改过该文件')
        continue
      }
      keep.set(path, { path, bytes: info.size, tool: candidate.tool })
    } catch (error) {
      if (error?.code === 'ENOENT') continue
      skipMap.set(path, `无法校验：${error?.message || String(error)}`)
    }
  }
  return {
    delete: [...keep.values()],
    skipped: [...skipMap.entries()].map(([path, reason]) => ({ path, reason })),
  }
}

export async function collectSpillDirs(id, tempRoots = resolveTempRoots()) {
  const prefix = sessionSpillPrefix(id)
  const found = []
  for (const root of tempRoots) {
    try {
      const entries = await readdir(root, { withFileTypes: true })
      for (const entry of entries) {
        if (!entry.isDirectory() || !entry.name.startsWith('dsh-spill-')) continue
        const spillRoot = join(root, entry.name)
        const candidate = join(spillRoot, prefix)
        try {
          const info = await lstat(candidate)
          if (!info.isDirectory() || info.isSymbolicLink()) continue
          assertInside(root, candidate)
          if (!found.includes(candidate)) found.push(candidate)
        } catch (error) {
          if (error?.code !== 'ENOENT') continue
        }
      }
    } catch {}
  }
  return found
}

function displaySize(bytes) {
  if (!Number.isFinite(bytes)) return ''
  if (bytes < 1024) return `${bytes} B`
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`
}

function recomputeDay(day) {
  const rows = day?.sessions ?? []
  const keys = ['input', 'output', 'cacheRead', 'cacheWrite', 'reasoning', 'calls', 'cost', 'apiCost']
  for (const key of keys) {
    day[key] = rows.reduce((sum, row) => sum + (Number(row?.[key]) || 0), 0)
  }
  const byModel = {}
  for (const row of rows) {
    for (const [model, value] of Object.entries(row?.byProviderModel || {})) {
      if (!byModel[model]) byModel[model] = {}
      for (const [key, number] of Object.entries(value || {})) {
        if (typeof number === 'number' && Number.isFinite(number)) {
          byModel[model][key] = (byModel[model][key] || 0) + number
        }
      }
    }
  }
  day.byProviderModel = byModel
  return day
}

async function scanTextFiles(root, ids, onMatch, skipNames = []) {
  if (!await pathExists(root)) return
  const queue = [root]
  let seen = 0
  while (queue.length && seen < MAX_DERIVED_FILES) {
    const dir = queue.shift()
    let entries = []
    try { entries = await readdir(dir, { withFileTypes: true }) } catch { continue }
    for (const entry of entries) {
      if (seen >= MAX_DERIVED_FILES) break
      const full = join(dir, entry.name)
      if (entry.isDirectory()) {
        if (!entry.isSymbolicLink()) queue.push(full)
        continue
      }
      if (!entry.isFile()) continue
      if (skipNames.includes(entry.name)) continue
      seen += 1
      try {
        const info = await stat(full)
        if (info.size > MAX_DERIVED_BYTES) continue
        const text = await readFile(full, 'utf8')
        if (ids.some(id => text.includes(id))) onMatch(full, info.size)
      } catch {}
    }
  }
}

async function buildClosure(registry, persistence, rootId) {
  const headers = new Map()
  for (const snapshot of await persistence.list()) {
    if (snapshot?.header?.id) headers.set(snapshot.header.id, snapshot.header)
  }
  for (const workspace of registry.list()) {
    for (const header of workspace.getSessionHeaders?.() || []) {
      if (header?.id && !headers.has(header.id)) headers.set(header.id, header)
    }
  }
  const closure = new Set([assertSessionId(rootId)])
  const queue = [rootId]
  while (queue.length) {
    const current = queue.shift()
    for (const [id, header] of headers) {
      if (header?.parentSession === current && !closure.has(id)) {
        closure.add(id)
        queue.push(id)
      }
    }
  }
  return { closure, headers }
}

async function checkActivity(ctx, ids) {
  const active = []
  for (const id of ids) {
    try {
      const result = await ctx.waterfall('workspace/session-activity', { sessionId: id }, () => Promise.resolve([]))
      if (Array.isArray(result) && result.length > 0) active.push({ sessionId: id, activity: result })
    } catch (error) {
      active.push({ sessionId: id, activity: [{ kind: 'check-failed', message: error?.message || String(error) }] })
    }
  }
  return active
}

async function readWorkspaceSets(ctx) {
  const controller = ctx.get('workspaceController')
  if (controller?.follow) {
    try {
      const iter = controller.follow(new AbortController().signal)
      const first = await iter.next()
      await iter.return?.()
      return {
        pinned: new Set(first?.value?.pinnedSessionIds || []),
        archived: new Set(first?.value?.archivedSessionIds || []),
      }
    } catch {}
  }
  const state = ctx.get('workspaceRegistry')?.state?.()
  return {
    pinned: new Set(state?.pinnedSessionIds || []),
    archived: new Set(state?.archivedSessionIds || []),
  }
}

function addItem(map, item) {
  const key = `${item.action}:${item.path}`
  if (!map.has(key)) map.set(key, item)
}

function makeItem(action, category, path, extra = {}) {
  return { action, category, path, ...extra }
}

async function jsonRewriteItems(map, home, file, mutator, category, risk) {
  if (!await pathExists(file)) return
  try {
    const original = await readFile(file, 'utf8')
    const parsed = JSON.parse(original)
    const changed = mutator(parsed)
    if (changed) {
      addItem(map, makeItem('rewrite-json', category, file, {
        content: JSON.stringify(parsed, null, 2),
        backup: true,
        note: '原文件修改前自动备份',
        risk,
      }))
    }
  } catch {}
}

export async function buildScope(ctx, { sessionId, mode }) {
  const rootId = assertSessionId(sessionId)
  if (!['light', 'normal', 'deep'].includes(mode)) throw new Error(`invalid mode: ${mode}`)
  const home = resolveDshHome()
  const persistence = ctx.get('sessionPersistence')
  const registry = ctx.get('workspaceRegistry')
  const { closure, headers } = await buildClosure(registry, persistence, rootId)
  const ids = [...closure]
  const active = await checkActivity(ctx, ids)

  const items = new Map()
  const warnings = []
  const risks = []

  const eventsById = new Map()
  const refsById = new Map()
  const spillRoots = resolveSpillRoots(ctx)
  for (const id of ids) {
    try {
      const events = await readEvents(persistence, id)
      eventsById.set(id, events)
      refsById.set(id, collectAttachmentRefs(events))
    } catch (error) {
      warnings.push(`无法读取会话 ${id} 的日志：${error?.message || String(error)}`)
    }
  }

  const logDirs = []
  const projcacheFiles = []
  const spillDirs = []
  const registrations = []
  for (const id of ids) {
    const snapshot = await persistence.stat(id).catch(() => undefined)
    const location = snapshot?.location?.path
    if (location) {
      const dir = dirname(resolve(location))
      try {
        assertInside(join(home, 'sessions'), dir)
        if (basename(dir) === id) {
          logDirs.push(dir)
        } else {
          const file = resolve(location)
          assertInside(join(home, 'sessions'), file)
          logDirs.push(file)
          warnings.push(`会话 ${id} 日志目录名与 ID 不一致，仅处理日志文件：${file}`)
        }
      } catch (error) {
        warnings.push(`会话 ${id} 日志路径异常，已跳过：${error.message}`)
      }
    }
    const cacheDir = join(home, 'storages', 'session_projcache', 'sessions')
    try {
      for (const entry of await readdir(cacheDir)) {
        if (entry === `${id}.json` || entry.startsWith(`${id}.json.bak.`)) {
          projcacheFiles.push(join(cacheDir, entry))
        }
      }
    } catch {}
    for (const dir of await collectSpillDirs(id)) {
      if (rootForPath(dir, home, spillRoots)) spillDirs.push(dir)
    }
    for (const workspace of registry.list()) {
      if (workspace.sessionIds?.includes(id)) registrations.push({ workspaceId: workspace.id, sessionId: id })
    }
  }

  const sets = await readWorkspaceSets(ctx)
  const pinned = new Set(ids.filter(id => sets.pinned.has(id)))
  const archived = new Set(ids.filter(id => sets.archived.has(id)))

  // 轻度删除：整体搬迁可撤销，不永久删除任何文件
  if (mode === 'light') {
    for (const dir of logDirs) addItem(items, makeItem('trash', '会话日志目录', dir, { root: home }))
    for (const file of projcacheFiles) addItem(items, makeItem('trash', '投影缓存', file, { root: home }))
    for (const dir of spillDirs) addItem(items, makeItem('trash', '临时溢出目录', dir, { root: rootForPath(dir, home, spillRoots) }))
    if (registrations.length) addItem(items, makeItem('detach', '工作区登记', `${registrations.length} 项`))

    const scope = {
      mode,
      sessionId: rootId,
      children: ids.filter(id => id !== rootId),
      registrations,
      pinned: [...pinned],
      archived: [...archived],
      active,
      warnings,
      risks: ['轻度删除会把日志、投影缓存与溢出目录移入本机回收站，可恢复；附件与工作区产物原样保留。'],
      items: [...items.values()],
    }
    return { ...scope, digest: digestOf({ mode, sessionId: rootId, items: scope.items }) }
  }

  // 正常/深度删除：永久删除 N2 基础范围
  for (const dir of logDirs) addItem(items, makeItem('delete', '会话日志目录', dir, { root: home }))
  for (const file of projcacheFiles) addItem(items, makeItem('delete', '投影缓存', file, { root: home }))
  for (const dir of spillDirs) addItem(items, makeItem('delete', '临时溢出目录', dir, { root: rootForPath(dir, home, spillRoots) }))
  for (const id of ids) {
    for (const dir of [
      join(home, 'rewind-snapshots', id),
      join(home, 'storages', 'dsh-rewind-plugin', 'trees', id),
    ]) {
      if (await pathExists(dir)) addItem(items, makeItem('delete', '回放/检查点数据', dir))
    }
  }
  for (const entry of registrations) {
    addItem(items, makeItem('detach', '工作区登记', `${entry.workspaceId}:${entry.sessionId}`))
  }
  for (const id of pinned) addItem(items, makeItem('unpin', '置顶登记', id))
  for (const id of archived) addItem(items, makeItem('unarchive', '归档登记', id))

  // 独占附件及派生请求图片缓存
  const survivingRefs = new Map()
  for (const snapshot of await persistence.list()) {
    const id = snapshot?.header?.id
    if (!id || closure.has(id)) continue
    try {
      const events = await readEvents(persistence, id)
      for (const [hex, ref] of collectAttachmentRefs(events)) survivingRefs.set(hex, ref)
    } catch {}
  }
  const deletedRefs = new Map()
  for (const map of refsById.values()) {
    for (const [hex, ref] of map) if (!survivingRefs.has(hex)) deletedRefs.set(hex, ref)
  }
  let requestVariants = 0
  for (const [hex, ref] of deletedRefs) {
    for (const candidate of attachmentPaths(home, hex, ref)) {
      if (!await pathExists(candidate)) continue
      const isVariant = candidate.includes(`${sep}request-images${sep}`)
      if (isVariant) requestVariants += 1
      addItem(items, makeItem('delete', isVariant ? '请求图片派生缓存' : '独占附件', candidate))
    }
  }
  if (requestVariants > 0) {
    warnings.push(`请求图片缓存按官方 variant 摘要公式覆盖常见目标，已命中 ${requestVariants} 个；未命中的派生缓存保留（不影响使用且无共享风险）。`)
  }

  // 深度删除附加范围
  if (mode === 'deep') {
    const allowedRoots = new Set()
    for (const id of ids) {
      const cwd = headers.get(id)?.cwd
      if (typeof cwd === 'string' && cwd) allowedRoots.add(resolve(cwd))
    }
    for (const workspace of registry.list()) {
      if (workspace.sessionIds?.some(id => closure.has(id))) allowedRoots.add(resolve(workspace.path))
    }
    for (const [id, events] of eventsById) {
      const cwd = headers.get(id)?.cwd || ''
      const artifacts = await resolveWorkspaceArtifacts(events, cwd, [...allowedRoots], home)
      for (const file of artifacts.delete) {
        const root = [...allowedRoots].find((allowed) => {
          try { assertInside(allowed, file.path); return true } catch { return false }
        }) || null
        addItem(items, makeItem('delete', '工作区新建产物', file.path, {
          bytes: file.bytes, note: `来源工具：${file.tool}`, root,
        }))
      }
      for (const skipped of artifacts.skipped) {
        addItem(items, makeItem('skip', '工作区产物跳过', skipped.path, { reason: skipped.reason }))
      }
    }

    // 成本统计与最近会话（可定位派生数据）
    await scanTextFiles(join(home, 'storages', 'cost-meter', 'ledger.json.details-cache'), ids, (file, bytes) => {
      addItem(items, makeItem('delete', '成本明细缓存', file, { bytes }))
    }, ['recent.json'])
    await scanTextFiles(join(home, 'storages', 'cost-meter', 'ledger.json.billion-context'), ids, (file, bytes) => {
      addItem(items, makeItem('delete', 'billion-context 分片', file, {
        bytes, backup: true, note: '命中会话 ID 的整片删除，删除前自动备份',
      }))
    })
    await jsonRewriteItems(items, home, join(home, 'storages', 'cost-meter', 'ledger.json.details-cache', 'recent.json'), (data) => {
      if (!Array.isArray(data?.sessions)) return false
      const before = data.sessions.length
      data.sessions = data.sessions.filter(entry => !ids.includes(entry?.sessionId))
      return data.sessions.length !== before
    }, '最近会话列表', '移除最近会话条目')
    await jsonRewriteItems(items, home, join(home, 'storages', 'cost-meter', 'ledger.json'), (data) => {
      if (!Array.isArray(data?.days)) return false
      let changed = false
      for (const day of data.days) {
        if (!Array.isArray(day?.sessions)) continue
        const before = day.sessions.length
        day.sessions = day.sessions.filter(row => !ids.includes(row?.id))
        if (day.sessions.length !== before) {
          recomputeDay(day)
          changed = true
        }
      }
      return changed
    }, '成本统计总账', '按剩余会话重算每日汇总，可能与历史对账有细微差异；修改前自动备份')
    await jsonRewriteItems(items, home, join(home, 'storages', 'archive_manager_favorites.json'), (data) => {
      const list = data?.global?.favoriteSessionIds
      if (!Array.isArray(list)) return false
      const before = list.length
      data.global.favoriteSessionIds = list.filter(id => !ids.includes(id))
      return data.global.favoriteSessionIds.length !== before
    }, '收藏会话登记', '移除已删除会话的收藏标记')

    risks.push('深度删除会从工作区删除可证明为本会话新建且内容/时间均未改动的文件；其余工作区文件仅列出跳过。')
    risks.push('成本统计总账将按剩余会话重新汇总，历史报表数字可能变化；修改前自动备份。')
    risks.push('billion-context 分片按会话 ID 文本命中整片删除，删除前自动备份；若同片含其他会话派生统计需留意。')
    risks.push('已删除会话及子代理会话不可恢复，请确认清单。')
  } else {
    risks.push('正常删除为永久删除：会话日志、投影缓存、独占附件、溢出目录与工作区登记均会被移除；不碰共享附件与工作区产物。')
  }

  const scope = {
    mode,
    sessionId: rootId,
    children: ids.filter(id => id !== rootId),
    registrations,
    pinned: [...pinned],
    archived: [...archived],
    active,
    warnings,
    risks,
    items: [...items.values()],
    totals: {
      delete: [...items.values()].filter(i => i.action === 'delete').length,
      detach: [...items.values()].filter(i => ['detach', 'unpin', 'unarchive'].includes(i.action)).length,
      skip: [...items.values()].filter(i => i.action === 'skip').length,
      bytes: [...items.values()].filter(i => i.action === 'delete' && typeof i.bytes === 'number').reduce((a, b) => a + b.bytes, 0),
    },
  }
  return { ...scope, digest: digestOf({ mode, sessionId: rootId, items: scope.items }) }
}

async function backupBeforeRewrite(file) {
  const text = await readFile(file, 'utf8')
  const backup = `${file}.bak-dsh-delete-category-${Date.now()}`
  await writeFile(backup, text, 'utf8')
  return backup
}

export async function executeScope(ctx, scope) {
  const home = resolveDshHome()
  const registry = ctx.get('workspaceRegistry')
  const fresh = await buildScope(ctx, { sessionId: scope.sessionId, mode: scope.mode })
  if (fresh.active.length > 0) {
    return { ok: false, code: 'SESSION_ACTIVE', message: '会话仍在运行，请先停止后再删除', active: fresh.active }
  }
  if (fresh.digest !== scope.digest) {
    return { ok: false, code: 'STALE_SCOPE', message: '删除范围已变化，请重新预览确认' }
  }
  if (scope.mode === 'light') {
    return executeLight(ctx, fresh)
  }
  return executePermanent(ctx, fresh, home, registry)
}

async function detachRegistrations(registry, ids) {
  for (const workspace of registry.list()) {
    for (const id of ids) {
      if (workspace.sessionIds?.includes(id)) {
        try { await workspace.detachSession(id) } catch {}
      }
    }
  }
  for (const id of ids) {
    try { await registry.unarchiveSession(id) } catch {}
    try { await registry.unpinSession(id) } catch {}
  }
}

async function broadcastRemoved(ctx, ids) {
  for (const id of ids) {
    try { ctx.emit('api-session/removed', id) } catch {}
  }
}

async function broadcastAdded(ctx, ids) {
  const controller = ctx.get('sessionController')
  if (!controller?.list) return
  try {
    const signal = new AbortController().signal
    const result = await controller.list({}, signal)
    for (const item of result?.items || []) {
      if (ids.includes(item?.sessionId)) {
        try { ctx.emit('api-session/added', item) } catch {}
      }
    }
  } catch {}
}

async function removeItems(items, home) {
  const removed = []
  for (const item of items) {
    if (item.action === 'delete') {
      try {
        if (item.backup) await backupBeforeRewrite(item.path)
        await safeRemove(item.root || home, item.path)
        removed.push(item.path)
      } catch (error) {
        throw new Error(`删除失败 ${item.path}：${error?.message || String(error)}`)
      }
    } else if (item.action === 'rewrite-json') {
      try {
        if (item.backup) await backupBeforeRewrite(item.path)
        await writeFile(item.path, item.content, 'utf8')
        removed.push(item.path)
      } catch (error) {
        throw new Error(`改写失败 ${item.path}：${error?.message || String(error)}`)
      }
    }
  }
  return removed
}

async function executePermanent(ctx, scope, home, registry) {
  const ids = [scope.sessionId, ...scope.children]
  const deleted = await removeItems(scope.items, home)
  await detachRegistrations(registry, ids)
  await broadcastRemoved(ctx, ids)
  return { ok: true, mode: scope.mode, removed: deleted.length, ids }
}

async function executeLight(ctx, scope) {
  const root = trashRoot(resolveDshHome())
  const home = resolveDshHome()
  const spillRoots = resolveSpillRoots(ctx)
  const entryId = `${Date.now()}-${shortId(scope.sessionId)}`
  const entryDir = join(root, entryId)
  await mkdir(entryDir, { recursive: true })
  const manifest = {
    entryId,
    createdAt: Date.now(),
    sessionId: scope.sessionId,
    children: scope.children,
    moves: [],
    detach: [],
    pinned: scope.pinned || [],
    archived: scope.archived || [],
  }

  const moveItem = async (item, kind) => {
    const from = resolve(item.path)
    const srcRoot = item.root || rootForPath(from, home, spillRoots)
    if (!srcRoot) throw new Error(`无法确定搬迁根：${from}`)
    let to = join(entryDir, kind, basename(from))
    let suffix = 1
    while (await pathExists(to)) to = join(entryDir, kind, `${basename(from)}.${suffix++}`)
    await safeMoveBetween(srcRoot, from, home, to)
    manifest.moves.push({ kind, from, to, fromRoot: srcRoot })
  }

  try {
    for (const item of scope.items) {
      if (item.action === 'trash') {
        const kind = item.category === '会话日志目录' ? 'logs'
          : item.category === '投影缓存' ? 'projcache' : 'spill'
        await moveItem(item, kind)
      }
    }
    for (const entry of scope.registrations || []) {
      const workspace = ctx.get('workspaceRegistry').get(entry.workspaceId)
      if (workspace?.sessionIds?.includes(entry.sessionId)) {
        await workspace.detachSession(entry.sessionId)
        manifest.detach.push(entry)
      }
    }
    for (const id of manifest.archived) {
      try { await ctx.get('workspaceRegistry').unarchiveSession(id) } catch {}
    }
    for (const id of manifest.pinned) {
      try { await ctx.get('workspaceRegistry').unpinSession(id) } catch {}
    }
    await writeFile(join(entryDir, 'manifest.json'), JSON.stringify(manifest, null, 2), 'utf8')
    await broadcastRemoved(ctx, [scope.sessionId, ...scope.children])
    return { ok: true, mode: 'light', entryId, moved: manifest.moves.length }
  } catch (error) {
    // 搬迁失败时按反向清单尽量回滚
    for (const move of manifest.moves.reverse()) {
      try { await safeMoveBetween(home, move.to, move.fromRoot || rootForPath(move.from, home, spillRoots) || home, move.from) } catch {}
    }
    for (const entry of manifest.detach) {
      try { await ctx.get('workspaceRegistry').get(entry.workspaceId)?.attachSession(entry.sessionId) } catch {}
    }
    for (const id of manifest.pinned) {
      try { await ctx.get('workspaceRegistry').pinSession(id) } catch {}
    }
    await rm(entryDir, { recursive: true, force: true }).catch(() => {})
    throw error
  }
}

export async function listTrash() {
  const root = trashRoot()
  if (!await pathExists(root)) return []
  const entries = []
  for (const name of await readdir(root, { withFileTypes: true })) {
    if (!name.isDirectory()) continue
    const file = join(root, name.name, 'manifest.json')
    try {
      const manifest = JSON.parse(await readFile(file, 'utf8'))
      entries.push({
        entryId: manifest.entryId,
        sessionId: manifest.sessionId,
        createdAt: manifest.createdAt,
        moved: manifest.moves?.length || 0,
      })
    } catch {}
  }
  return entries.sort((a, b) => (b.createdAt || 0) - (a.createdAt || 0))
}

export async function restoreTrash(ctx, entryId) {
  const home = resolveDshHome()
  const spillRoots = resolveSpillRoots(ctx)
  const entryDir = join(trashRoot(home), entryId)
  if (!/^[0-9]+-[0-9a-f]{12,32}$/i.test(entryId || '')) throw new Error('invalid trash entry')
  const manifest = JSON.parse(await readFile(join(entryDir, 'manifest.json'), 'utf8'))
  const ids = [manifest.sessionId, ...(manifest.children || [])]
  const active = await checkActivity(ctx, ids)
  if (active.length > 0) return { ok: false, code: 'SESSION_ACTIVE', message: '目标会话正在运行，无法恢复', active }
  for (const move of manifest.moves) {
    if (await pathExists(move.from)) throw new Error(`恢复目标已存在：${move.from}`)
  }
  for (const move of manifest.moves) {
    await safeMoveBetween(home, move.to, move.fromRoot || rootForPath(move.from, home, spillRoots) || home, move.from)
  }
  const registry = ctx.get('workspaceRegistry')
  for (const entry of manifest.detach || []) {
    try { await registry.get(entry.workspaceId)?.attachSession(entry.sessionId) } catch {}
  }
  for (const id of manifest.archived || []) {
    try { await registry.archiveSession(id) } catch {}
  }
  for (const id of manifest.pinned || []) {
    try { await registry.pinSession(id) } catch {}
  }
  await rm(entryDir, { recursive: true, force: true })
  await broadcastAdded(ctx, ids)
  return { ok: true, restored: ids }
}

export function describeBytes(bytes) {
  return displaySize(bytes || 0)
}
