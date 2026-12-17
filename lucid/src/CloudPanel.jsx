// src/CloudPanel.jsx —— 「我的 → 账号与云同步」界面：登录/注册、状态、立即同步、冲突二选一
import { useEffect, useState } from 'react'
import { cloudReady, getSyncStatus, subscribeSync, getSession, signIn, signUp, signOut, autoSync, syncNow } from './cloud'

const C = {
  card: { background: '#fff', borderRadius: 14, padding: 16, marginBottom: 12, border: '1px solid #e5e7eb' },
  input: { width: '100%', minHeight: 44, padding: '10px 12px', marginBottom: 8, border: '1px solid #d1d5db', borderRadius: 10, fontSize: 15, boxSizing: 'border-box', fontFamily: 'inherit' },
  btn: { width: '100%', minHeight: 44, border: 0, borderRadius: 10, background: '#3b6fe0', color: '#fff', fontSize: 15, fontWeight: 600, cursor: 'pointer', fontFamily: 'inherit', marginTop: 4 },
  btn2: { width: '100%', minHeight: 44, border: '1px solid #d1d5db', borderRadius: 10, background: '#fff', color: '#374151', fontSize: 15, fontWeight: 500, cursor: 'pointer', fontFamily: 'inherit', marginTop: 8 },
  muted: { fontSize: 12, color: '#98a2b3', lineHeight: 1.7 },
  err: { fontSize: 13, color: '#e24b4a', marginTop: 8, lineHeight: 1.6 },
}
const fmtTime = iso => { if (!iso) return ''; try { return new Date(iso).toLocaleTimeString('zh-CN', { hour: '2-digit', minute: '2-digit' }) } catch (e) { return '' } }
const STATE = { off: '未配置', idle: '未登录', syncing: '同步中…', ok: '已同步', error: '同步失败' }

// 「我的」顶部账号卡片：未登录显示「未登录」，登录后显示邮箱 + 同步状态
export function CloudAccountCard({ onClick }) {
  const [st, setSt] = useState(getSyncStatus())
  const [email, setEmail] = useState('')
  useEffect(() => {
    const off = subscribeSync(setSt)
    getSession().then(s => setEmail(s && s.user ? (s.user.email || '') : ''))
    return off
  }, [])
  const sub = !email
    ? '登录后多设备共用一份数据'
    : (st.state === 'ok' ? '已登录 · 已同步 ' + fmtTime(st.lastAt) : (STATE[st.state] || '云同步') + (st.msg ? '：' + st.msg : ''))
  return <button type="button" onClick={onClick} style={{ ...C.card, display: 'flex', alignItems: 'center', gap: 12, width: '100%', textAlign: 'left', cursor: 'pointer', fontFamily: 'inherit' }}>
    <span style={{ width: 44, height: 44, borderRadius: '50%', background: '#e8effc', color: '#3b6fe0', display: 'flex', alignItems: 'center', justifyContent: 'center', fontSize: 17, fontWeight: 600, flex: 'none' }}>{email ? email.slice(0, 1).toUpperCase() : '我'}</span>
    <span style={{ flex: 1, minWidth: 0 }}>
      <span style={{ display: 'block', fontSize: 16, fontWeight: 600, color: '#1f2329', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{email || '未登录'}</span>
      <span style={{ display: 'block', fontSize: 12, color: '#98a2b3', marginTop: 2 }}>{sub}</span>
    </span>
    <span style={{ color: '#c3c9d4', fontSize: 20, lineHeight: 1 }}>›</span>
  </button>
}

export default function CloudPanel({ dlg }) {
  const [st, setSt] = useState(getSyncStatus())
  const [session, setSession] = useState(null)
  const [checking, setChecking] = useState(true)
  const [email, setEmail] = useState('')
  const [pw, setPw] = useState('')
  const [busy, setBusy] = useState(false)
  const [err, setErr] = useState('')
  const [conflict, setConflict] = useState(false)

  useEffect(() => {
    const off = subscribeSync(setSt)
    let alive = true
    getSession().then(s => {
      if (!alive) return
      setSession(s)
      setChecking(false)
      if (s) run(true)
    })
    return () => { alive = false; off() }
  }, [])

  async function run(silent) {
    const r = await autoSync()
    if (r && r.action === 'reload') { location.reload(); return }
    if (r && r.action === 'conflict') { setConflict(true); return }
    if (!silent && r && r.action === 'error') { setErr(r.message || '同步失败'); return }
    setErr('')
  }

  async function doAuth(kind) {
    if (!cloudReady) { setErr('还没有配置 Supabase 环境变量（见手册步骤 5）'); return }
    if (!email.trim() || !pw) { setErr('请填邮箱和密码（至少 6 位）'); return }
    setBusy(true); setErr('')
    try {
      if (kind === 'up') {
        const s = await signUp(email.trim(), pw)
        if (!s) {
          setErr('注册成功，但 Supabase 还开着「Confirm email」：请先去邮箱点确认链接，再回来点「登录」。')
          setBusy(false)
          return
        }
        setSession(s)
      } else {
        const s = await signIn(email.trim(), pw)
        setSession(s)
      }
      setPw('')
      await run(false)
    } catch (e) {
      setErr((e && e.message) || '操作失败')
    }
    setBusy(false)
  }

  async function doSignOut() {
    if (dlg) {
      const ok = await dlg.confirm('退出登录后，这台设备上的数据仍保留，但不再自动同步。', { title: '退出登录', okText: '退出' })
      if (!ok) return
    }
    await signOut()
    setSession(null); setConflict(false); setErr('')
  }

  async function manual() {
    setErr('')
    const r = await syncNow('auto')
    if (r && r.action === 'reload') { location.reload(); return }
    if (r && r.action === 'conflict') { setConflict(true); return }
    if (r && r.action === 'error') { setErr(r.message || '同步失败'); return }
    if (r && r.action === 'none' && dlg) dlg.alert('已是最新，没有需要同步的变化。', '云同步')
  }

  async function resolve(useCloud) {
    setBusy(true); setErr('')
    const r = await syncNow(useCloud ? 'cloud' : 'local')
    if (r && r.action === 'reload') { location.reload(); return }
    if (r && r.action === 'error') { setErr(r.message || '操作失败'); setBusy(false); return }
    setConflict(false); setBusy(false)
  }

  if (!cloudReady) {
    return <div style={C.card}>
      <div style={{ fontSize: 15, fontWeight: 600, color: '#1f2329', marginBottom: 6 }}>云同步还没配置</div>
      <div style={C.muted}>请在项目根目录 <code>lucid/</code> 新建 <code>.env.local</code>，填入 <code>VITE_SUPABASE_URL</code> 和 <code>VITE_SUPABASE_ANON_KEY</code> 两个变量，保存后重新启动 <code>npm run dev</code>。</div>
    </div>
  }

  if (checking) return <div style={C.card}><div style={C.muted}>正在检查登录状态…</div></div>

  if (conflict) {
    return <div style={C.card}>
      <div style={{ fontSize: 16, fontWeight: 600, color: '#1f2329', marginBottom: 6 }}>发现两份数据</div>
      <div style={C.muted}>这台设备上有本地数据，云端账号里也有一份数据。请选一份为准（另一份会被覆盖；不放心可先返回「我的 → 数据备份」导出 JSON）：</div>
      <button type="button" disabled={busy} onClick={() => resolve(true)} style={C.btn}>用云端数据覆盖本机</button>
      <button type="button" disabled={busy} onClick={() => resolve(false)} style={C.btn2}>用本机数据覆盖云端</button>
      {err && <div style={C.err}>{err}</div>}
    </div>
  }

  if (!session) {
    return <div style={C.card}>
      <div style={{ fontSize: 15, fontWeight: 600, color: '#1f2329', marginBottom: 8 }}>登录 / 注册（自用账号）</div>
      <input type="email" autoComplete="email" value={email} onChange={e => setEmail(e.target.value)} placeholder="邮箱" style={C.input} />
      <input type="password" autoComplete="current-password" value={pw} onChange={e => setPw(e.target.value)} placeholder="密码（至少 6 位）" style={C.input} />
      <button type="button" disabled={busy} onClick={() => doAuth('in')} style={C.btn}>{busy ? '请稍等…' : '登录'}</button>
      <button type="button" disabled={busy} onClick={() => doAuth('up')} style={C.btn2}>注册新账号（第一次用）</button>
      {err && <div style={C.err}>{err}</div>}
      <div style={{ ...C.muted, marginTop: 10 }}>第一次用：点「注册新账号」，本机数据会自动传到云端。之后在手机或另一台电脑上点「登录」同一个邮箱，就能看到同一份数据。</div>
    </div>
  }

  return <div style={C.card}>
    <div style={{ display: 'flex', alignItems: 'center', gap: 8, marginBottom: 8 }}>
      <span style={{ width: 8, height: 8, borderRadius: '50%', background: st.state === 'ok' ? '#16a34a' : st.state === 'error' ? '#e24b4a' : '#f59e0b', flex: 'none' }} />
      <span style={{ fontSize: 15, fontWeight: 600, color: '#1f2329', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{session.user.email}</span>
    </div>
    <div style={st.state === 'error' ? C.err : C.muted}>{STATE[st.state] || st.state}{st.msg ? '：' + st.msg : ''}{st.state === 'ok' && st.lastAt ? '（' + fmtTime(st.lastAt) + '）' : ''}</div>
    <button type="button" disabled={st.state === 'syncing'} onClick={manual} style={{ ...C.btn, marginTop: 12 }}>{st.state === 'syncing' ? '同步中…' : '立即同步'}</button>
    <button type="button" onClick={doSignOut} style={C.btn2}>退出登录</button>
    <div style={{ ...C.muted, marginTop: 10 }}>同步规则：每次保存后约 1 秒自动上传；打开 App / 切回页面时自动拉取；云端比本机新时采用云端（自用工具：最后保存为准）。</div>
  </div>
}
