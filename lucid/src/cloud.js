// src/cloud.js —— 云同步数据层：Supabase 客户端、登录、拉取/上传、自动同步
import { createClient } from '@supabase/supabase-js'

const URL = import.meta.env.VITE_SUPABASE_URL
const ANON = import.meta.env.VITE_SUPABASE_ANON_KEY

// 没配 .env.local 也不会白屏：cloudReady=false 时界面提示「未配置」
export const cloudReady = !!(URL && ANON)
export const supabase = cloudReady ? createClient(URL, ANON) : null

const TABLE = 'lucid_state'
const META = 'myapp-cloud-meta-v1'
const KEYS = {
  notes: 'myapp-notes-v1',
  schedules: 'myapp-schedules-v1',
  projects: 'myapp-projects-v1',
  schCats: 'myapp-schcats-v1',
  noteCats: 'myapp-notecats-v1',
}

// —— 同步状态：给界面看的（off / idle / syncing / ok / error）——
let status = { state: cloudReady ? 'idle' : 'off', email: '', lastAt: '', msg: '' }
const listeners = new Set()
function emit(patch) {
  status = { ...status, ...patch }
  listeners.forEach(fn => { try { fn(status) } catch (e) {} })
}
export function getSyncStatus() { return status }
export function subscribeSync(fn) {
  listeners.add(fn)
  return () => listeners.delete(fn)
}

// —— 本地五把钥匙 ⇄ 一份 data（缺的 key 不写，让 App 用默认值）——
export function readLocal() {
  const data = {}
  Object.keys(KEYS).forEach(k => {
    const raw = localStorage.getItem(KEYS[k])
    if (raw === null) return
    try { data[k] = JSON.parse(raw) } catch (e) {}
  })
  return data
}
export function writeLocal(data) {
  if (!data) return
  Object.keys(KEYS).forEach(k => {
    if (Array.isArray(data[k])) localStorage.setItem(KEYS[k], JSON.stringify(data[k]))
  })
}
function hasLocalData() {
  const d = readLocal()
  return ['notes', 'schedules', 'projects'].some(k => Array.isArray(d[k]) && d[k].length > 0)
}
function getMeta() {
  try { return JSON.parse(localStorage.getItem(META) || '{}') } catch (e) { return {} }
}
function setMeta(m) { localStorage.setItem(META, JSON.stringify(m)) }

// —— 登录 / 注册 / 退出 ——
export async function getSession() {
  if (!cloudReady) return null
  const { data } = await supabase.auth.getSession()
  return data.session || null
}
export async function signIn(email, password) {
  const { data, error } = await supabase.auth.signInWithPassword({ email, password })
  if (error) throw error
  return data.session
}
export async function signUp(email, password) {
  const { data, error } = await supabase.auth.signUp({ email, password })
  if (error) throw error
  return data.session // 关掉 Confirm email 会直接有 session；没关时为 null
}
export async function signOut() {
  if (!cloudReady) return
  await supabase.auth.signOut()
  // 保留 META（记着这台设备上次同步的是哪个账号/哪个版本），同账号再登录时不用重选冲突
  emit({ state: 'idle', email: '', lastAt: '', msg: '' })
}

// —— 上传：每次保存后 0.8 秒防抖上传整份数据（整行 upsert，最后写入为准）——
let pushTimer = null
let pushing = false
let pendingPush = false

export function schedulePush() {
  if (!cloudReady) return
  if (pushTimer) clearTimeout(pushTimer)
  pushTimer = setTimeout(() => { pushTimer = null; pushNow() }, 800)
}

export async function pushNow() {
  if (!cloudReady) return { action: 'off' }
  const session = await getSession()
  if (!session) return { action: 'none' }
  if (pushing) { pendingPush = true; return { action: 'busy' } }
  pushing = true
  emit({ state: 'syncing', email: session.user.email || '', msg: '' })
  try {
    const row = { user_id: session.user.id, data: readLocal(), updated_at: new Date().toISOString() }
    const { data, error } = await supabase.from(TABLE).upsert(row, { onConflict: 'user_id' }).select('updated_at').single()
    if (error) throw error
    setMeta({ userId: session.user.id, updatedAt: data.updated_at })
    emit({ state: 'ok', email: session.user.email || '', lastAt: new Date().toISOString(), msg: '' })
    return { action: 'pushed' }
  } catch (e) {
    const msg = (e && e.message) || '上传失败'
    emit({ state: 'error', email: session.user.email || '', msg })
    return { action: 'error', message: msg }
  } finally {
    pushing = false
    if (pendingPush) { pendingPush = false; schedulePush() }
  }
}

// —— 拉取 / 自动同步 ——
async function fetchRow(userId) {
  const { data, error } = await supabase.from(TABLE).select('data, updated_at').eq('user_id', userId).maybeSingle()
  if (error) throw error
  return data || null
}
function applyRow(row, userId) {
  writeLocal(row.data || {})
  setMeta({ userId, updatedAt: row.updated_at })
}

// 启动 / 切回页面 / 登录后调用：
// - 云端还没有记录 → 把本机数据上传（首次）
// - 本机之前同步过、云端版本变了（别的设备改过）→ 覆盖本机，返回 reload
// - 这台设备第一次连这个账号且本机没数据 → 直接用云端，返回 reload
// - 两边都有数据 → 不擅自覆盖，返回 conflict，让界面让用户选
export async function autoSync() {
  if (!cloudReady) return { action: 'off' }
  const session = await getSession()
  if (!session) return { action: 'none' }
  const uid = session.user.id
  emit({ state: 'syncing', email: session.user.email || '', msg: '' })
  try {
    const row = await fetchRow(uid)
    const meta = getMeta()
    if (!row) return await pushNow()
    if (meta.userId === uid) {
      if (meta.updatedAt === row.updated_at) {
        emit({ state: 'ok', email: session.user.email || '', lastAt: new Date().toISOString() })
        return { action: 'none' }
      }
      applyRow(row, uid)
      emit({ state: 'ok', email: session.user.email || '', lastAt: new Date().toISOString() })
      return { action: 'reload' }
    }
    if (!hasLocalData()) {
      applyRow(row, uid)
      emit({ state: 'ok', email: session.user.email || '', lastAt: new Date().toISOString() })
      return { action: 'reload' }
    }
    emit({ state: 'idle', email: session.user.email || '' })
    return { action: 'conflict' }
  } catch (e) {
    const msg = (e && e.message) || '同步失败'
    emit({ state: 'error', email: session.user.email || '', msg })
    return { action: 'error', message: msg }
  }
}

// 手动同步 / 冲突选择：
//   syncNow('auto')  → 普通同步（同 autoSync）
//   syncNow('cloud') → 以云端为准（覆盖本机，调用方 reload）
//   syncNow('local') → 以本机为准（覆盖云端）
export async function syncNow(mode) {
  if (mode === 'local') return await pushNow()
  if (mode === 'cloud') {
    if (!cloudReady) return { action: 'off' }
    const session = await getSession()
    if (!session) return { action: 'none' }
    emit({ state: 'syncing', email: session.user.email || '', msg: '' })
    try {
      const uid = session.user.id
      const row = await fetchRow(uid)
      if (row) applyRow(row, uid)
      emit({ state: 'ok', email: session.user.email || '', lastAt: new Date().toISOString() })
      return { action: 'reload' }
    } catch (e) {
      const msg = (e && e.message) || '拉取失败'
      emit({ state: 'error', email: session.user.email || '', msg })
      return { action: 'error', message: msg }
    }
  }
  return await autoSync()
}
