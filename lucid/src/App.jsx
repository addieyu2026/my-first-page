import { useState } from 'react'

// ===== 0. 三本账的钥匙（D6 三招沿用：存前 stringify、取后 parse、取不到 [] 兜底）=====
const K_NOTE = 'myapp-notes-v1'
const K_SCH  = 'myapp-schedules-v1'
const K_PRJ  = 'myapp-projects-v1'
function load(key) {
  try { return JSON.parse(localStorage.getItem(key) || '[]') }
  catch (e) { return [] }
}
function save(key, list) {
  localStorage.setItem(key, JSON.stringify(list))
}

// ===== 1. 日期小工具 =====
function pad(n) { return String(n).padStart(2, '0') }
function todayStr() {
  const d = new Date()
  return d.getFullYear() + '-' + pad(d.getMonth() + 1) + '-' + pad(d.getDate())
}
const TODAY = todayStr()
function addDays(ds, n) {
  const d = new Date(ds + 'T00:00:00')
  d.setDate(d.getDate() + n)
  return d.getFullYear() + '-' + pad(d.getMonth() + 1) + '-' + pad(d.getDate())
}
function mondayOf(ds) {                 // 把任意一天归到它那一周的周一
  const d = new Date(ds + 'T00:00:00')
  const off = (d.getDay() + 6) % 7      // 周日=6、周一=0 → 距周一差几天
  return addDays(ds, -off)
}
function fmt(plan) {
  if (!plan) return '未排期'
  return plan.slice(5, 10).replace('-', '/') + ' ' + plan.slice(11, 16)
}

// ===== 2. 逾期顺延：只改"显示在哪天"，不改账本 =====
// 逾期未完成 = 计划日已过，且还没打勾
function isOverdue(s) {
  return !s.done && s.plan.slice(0, 10) < TODAY
}
// 显示在哪天 = 逾期未完成的挪到今天显示，其余按原计划日
function effDate(s) {
  return isOverdue(s) ? TODAY : s.plan.slice(0, 10)
}

// ===== 3. 日程两级分类（D10 再做"自己增删改"界面）=====
const CATS = [
  { id: 'work', name: '工作', subs: ['会议', '任务', '其他'] },
  { id: 'life', name: '生活', subs: ['家事', '健康', '其他'] }
]

// ===== 4. 概览页：D8 快速记一笔 + D9 真实日程 KPI =====
function Overview({ notes, schedules, projects, addNote, toggleSch }) {
  const [quick, setQuick] = useState('')
  function quickAdd() {
    if (!quick.trim()) return
    addNote({ id: String(Date.now()), title: quick.trim(), content: '',
      cat: 'idea', sub: '其他', createdAt: new Date().toISOString() })
    setQuick('')
  }
  const todayList = schedules.filter(s => effDate(s) === TODAY)   // 含顺延
  const doneToday = todayList.filter(s => s.done).length
  const running = projects.filter(p => p.steps.some(x => !x.done)).length
  return (
    <div style={S.page}>
      <h2>概览</h2>
      <div style={S.card}>
        <div style={{fontWeight:600, marginBottom:8}}>⚡ 快速记一笔</div>
        <div style={{display:'flex', gap:8}}>
          <input value={quick} onChange={e => setQuick(e.target.value)}
            onKeyDown={e => { if (e.key === 'Enter') quickAdd() }}
            placeholder="突然想到什么？敲一行回车" style={S.input} />
          <button onClick={quickAdd} style={S.btnPrimary}>记下</button>
        </div>
      </div>
      <div style={S.kpiRow}>
        <div style={S.kpi}><b style={S.kpiNum}>{doneToday}</b><span style={S.kpiLabel}>今日完成/{todayList.length}</span></div>
        <div style={S.kpi}><b style={S.kpiNum}>{notes.length}</b><span style={S.kpiLabel}>笔记数</span></div>
        <div style={S.kpi}><b style={S.kpiNum}>{running}</b><span style={S.kpiLabel}>进行中项目</span></div>
      </div>
      <div style={S.card}>
        <h3>今日待办（含顺延）</h3>
        {todayList.length===0 && <div style={S.muted}>今天还没有待办</div>}
        {todayList.map(s => (
          <div key={s.id} style={{display:'flex', gap:8, alignItems:'flex-start', padding:'6px 0', borderBottom:'1px solid #f0f2f5'}}>
            <input type="checkbox" checked={s.done} onChange={() => toggleSch(s.id)} style={{marginTop:3}} />
            <div>
              <div style={{textDecoration: s.done?'line-through':'none', color: s.done?'#888':'#1f2329'}}>{s.title}</div>
              <div style={{fontSize:11, color:'#888'}}>
                {s.cat}/{s.sub} · 计划 {fmt(s.plan)}
                {isOverdue(s) && <span style={S.carryTag}>顺延</span>}
                {s.fromProject && <span style={S.projTag}>来自项目</span>}
              </div>
            </div>
          </div>
        ))}
      </div>
      <div style={S.card}><h3>本周完成度</h3><div style={S.chart}>D11 做成真图</div></div>
      <div style={S.card}><h3>时段分析</h3><div style={S.chart}>D11 做成真图</div></div>
    </div>
  )
}

// ===== 5. 日程页：新建表单 + 四行筛选 + 日历圈圈 + 当天明细 =====
function Schedule({ schedules, addSch, toggleSch }) {
  const [showForm, setShowForm] = useState(false)
  const [title, setTitle] = useState('')
  const [cat, setCat] = useState('work')
  const [sub, setSub] = useState('会议')
  const [date, setDate] = useState(TODAY)
  const [time, setTime] = useState('09:00')
  const curCat = CATS.find(c => c.id === cat)

  // 四行筛选的状态
  const [fCat, setFCat] = useState('all')
  const [fSub, setFSub] = useState('all')
  const [range, setRange] = useState('all')     // all | today | week | month | custom
  const [status, setStatus] = useState('all')   // all | done | overdue
  const [cStart, setCStart] = useState(TODAY)
  const [cEnd, setCEnd] = useState(addDays(TODAY, 7))

  // 日历状态
  const [calMonth, setCalMonth] = useState(TODAY.slice(0, 7))
  const [selDay, setSelDay] = useState(TODAY)

  function submit() {
    if (!title.trim()) { alert('先写待办事项'); return }
    addSch({ id: String(Date.now()), title: title.trim(),
      plan: date + 'T' + time, done: false, doneAt: null,
      cat, sub, fromProject: null })
    setTitle(''); setShowForm(false)
  }

  // 时间段命中判断
  function inRange(s) {
    const d = s.plan.slice(0, 10)
    if (range === 'all') return d === selDay            // 不限 = 跟随日历点选那天
    if (range === 'today') return d === TODAY
    if (range === 'week') { const m = mondayOf(TODAY); return d >= m && d <= addDays(m, 6) }
    if (range === 'month') return d.slice(0, 7) === TODAY.slice(0, 7)
    if (range === 'custom') return d >= cStart && d <= cEnd
    return true
  }
  function visibleList() {
    return schedules.filter(s => {
      if (fCat !== 'all' && s.cat !== fCat) return false
      if (fSub !== 'all' && s.sub !== fSub) return false
      if (status === 'done' && !s.done) return false
      if (status === 'overdue' && !isOverdue(s)) return false
      return inRange(s)
    })
  }

  // 日历格子：按原计划日统计，绿圈=完成数、红圈=未完成数，0 不显示
  function dayCount(ds) {
    const l = schedules.filter(s => s.plan.slice(0, 10) === ds)
    return { done: l.filter(s => s.done).length, todo: l.filter(s => !s.done).length }
  }
  function shiftMonth(n) {
    const [y, m] = calMonth.split('-').map(Number)
    const d = new Date(y, m - 1 + n, 1)
    setCalMonth(d.getFullYear() + '-' + pad(d.getMonth() + 1))
  }
  function calCells() {
    const [y, m] = calMonth.split('-').map(Number)
    const lead = new Date(y, m - 1, 1).getDay()
    const days = new Date(y, m, 0).getDate()
    const cells = []
    for (let i = 0; i < lead; i++) cells.push(null)
    for (let d = 1; d <= days; d++) cells.push(y + '-' + pad(m) + '-' + pad(d))
    return cells
  }
  const dayNormal = schedules.filter(s => s.plan.slice(0, 10) === selDay)
  const dayCarried = (selDay === TODAY) ? schedules.filter(isOverdue) : []

  return (
    <div style={S.page}>
      <h2>日程</h2>
      <div style={S.card}>
        <div style={{display:'flex', justifyContent:'space-between', alignItems:'center'}}>
          <b>新建日程</b>
          <button onClick={() => setShowForm(!showForm)} style={S.btnPrimary}>＋ 新建</button>
        </div>
        {showForm && (
          <div style={{marginTop:10}}>
            <input value={title} onChange={e => setTitle(e.target.value)} placeholder="待办事项" style={S.input} />
            <div style={{display:'flex', gap:8}}>
              <select value={cat} onChange={e => { setCat(e.target.value); setSub(CATS.find(c=>c.id===e.target.value).subs[0]) }} style={S.input}>
                {CATS.map(c => <option key={c.id} value={c.id}>{c.name}</option>)}
              </select>
              <select value={sub} onChange={e => setSub(e.target.value)} style={S.input}>
                {curCat.subs.map(x => <option key={x} value={x}>{x}</option>)}
              </select>
            </div>
            <div style={{display:'flex', gap:8}}>
              <input type="date" value={date} onChange={e => setDate(e.target.value)} style={S.input} />
              <input type="time" value={time} onChange={e => setTime(e.target.value)} style={S.input} />
            </div>
            <button onClick={submit} style={S.btnPrimary}>保存</button>
          </div>
        )}
      </div>

      <div style={S.card}>
        <div style={{display:'flex', gap:8, marginBottom:8, flexWrap:'wrap'}}>
          <select value={fCat} onChange={e => { setFCat(e.target.value); setFSub('all') }} style={S.sel}>
            <option value="all">大类：全部</option>
            {CATS.map(c => <option key={c.id} value={c.id}>{c.name}</option>)}
          </select>
          <select value={fSub} onChange={e => setFSub(e.target.value)} style={S.sel}>
            <option value="all">子类：全部</option>
            {(CATS.find(c=>c.id===fCat)?.subs || []).map(x => <option key={x} value={x}>{x}</option>)}
          </select>
        </div>
        <div style={{display:'flex', gap:8, marginBottom:8, flexWrap:'wrap'}}>
          <select value={range} onChange={e => setRange(e.target.value)} style={S.sel}>
            <option value="all">时间段：跟随日历</option>
            <option value="today">今天</option>
            <option value="week">本周（周一~周日）</option>
            <option value="month">本月</option>
            <option value="custom">自定义起止</option>
          </select>
          <select value={status} onChange={e => setStatus(e.target.value)} style={S.sel}>
            <option value="all">状态：全部</option>
            <option value="done">已完成</option>
            <option value="overdue">逾期</option>
          </select>
        </div>
        {range === 'custom' && (
          <div style={{display:'flex', gap:8, alignItems:'center'}}>
            <input type="date" value={cStart} onChange={e => setCStart(e.target.value)} style={S.sel} />
            <span>至</span>
            <input type="date" value={cEnd} onChange={e => setCEnd(e.target.value)} style={S.sel} />
          </div>
        )}
      </div>

      <div style={S.card}>
        <div style={{display:'flex', justifyContent:'space-between', alignItems:'center', marginBottom:8}}>
          <button onClick={() => shiftMonth(-1)} style={S.btnGhost}>‹</button>
          <b style={{fontSize:15}}>{calMonth.replace('-', ' 年 ')} 月</b>
          <button onClick={() => shiftMonth(1)} style={S.btnGhost}>›</button>
        </div>
        <div style={{display:'grid', gridTemplateColumns:'repeat(7,1fr)', textAlign:'center', fontSize:11, color:'#888', marginBottom:4}}>
          {['日','一','二','三','四','五','六'].map(w => <div key={w}>{w}</div>)}
        </div>
        <div style={{display:'grid', gridTemplateColumns:'repeat(7,1fr)', gap:2}}>
          {calCells().map((ds, i) => {
            if (!ds) return <div key={i}></div>
            const c = dayCount(ds)
            const on = ds === selDay
            return (
              <div key={i} onClick={() => setSelDay(ds)} style={{...S.calCell, background: on ? '#e8effc' : '#fff', border: on ? '2px solid #3b6fe0' : '1px solid #eef1f6'}}>
                <div style={{fontSize:16, fontWeight:on?700:500, color:ds===TODAY?'#3b6fe0':'#1f2329'}}>{Number(ds.slice(8))}</div>
                <div style={{fontSize:11, whiteSpace:'nowrap'}}>
                  {c.done > 0 && <span style={{color:'#16a34a'}}>●{c.done} </span>}
                  {c.todo > 0 && <span style={{color:'#e24b4a'}}>●{c.todo}</span>}
                </div>
              </div>
            )
          })}
        </div>
        <div style={{fontSize:11, color:'#888', marginTop:6}}>绿圈=完成　红圈=未完成（按原计划日统计，顺延不改历史）</div>
      </div>

      <div style={S.card}>
        <div style={{fontWeight:600, marginBottom:8}}>{selDay} 当天明细</div>
        {dayNormal.length===0 && dayCarried.length===0 && <div style={S.muted}>这天没有日程</div>}
        {dayNormal.map(s => (
          <div key={s.id} style={{display:'flex', gap:8, padding:'6px 0', borderBottom:'1px solid #f0f2f5', alignItems:'center'}}>
            <input type="checkbox" checked={s.done} onChange={() => toggleSch(s.id)} />
            <span style={{flex:1, textDecoration:s.done?'line-through':'none', color:s.done?'#888':'#1f2329'}}>{s.title}</span>
            <span style={{fontSize:11, color:'#888'}}>{fmt(s.plan)}</span>
          </div>
        ))}
        {dayCarried.length > 0 && (
          <div style={{marginTop:10, padding:'8px', background:'#fdeaea', borderRadius:8}}>
            <div style={{color:'#c02a2a', fontWeight:600, fontSize:12, marginBottom:4}}>顺延到今天（逾期未完成，原计划日不改）</div>
            {dayCarried.map(s => (
              <div key={s.id} style={{display:'flex', gap:8, fontSize:12, color:'#c02a2a', padding:'3px 0'}}>
                <input type="checkbox" checked={s.done} onChange={() => toggleSch(s.id)} />
                <span style={{flex:1}}>{s.title}</span>
                <span>原计划 {s.plan.slice(5,10)}</span>
              </div>
            ))}
          </div>
        )}
      </div>

      <div style={S.card}>
        <div style={{fontWeight:600, marginBottom:8}}>筛选结果（{visibleList().length} 条）</div>
        {visibleList().length===0 && <div style={S.muted}>没有符合条件的日程</div>}
        {visibleList().map(s => (
          <div key={s.id} style={{display:'flex', gap:8, padding:'6px 0', borderBottom:'1px solid #f0f2f5', alignItems:'center'}}>
            <input type="checkbox" checked={s.done} onChange={() => toggleSch(s.id)} />
            <span style={{flex:1, textDecoration:s.done?'line-through':'none'}}>{s.title}</span>
            {isOverdue(s) && <span style={S.carryTag}>逾期</span>}
            <span style={{fontSize:11, color:'#888'}}>{fmt(s.plan)}</span>
          </div>
        ))}
      </div>
    </div>
  )
}

// ===== 6. 项目页：拆步骤 + 一次粘贴多条 + 一键排入日程 + 进度条 =====
function Projects({ projects, addPrj, planStep, toggleStep }) {
  const [showForm, setShowForm] = useState(false)
  const [title, setTitle] = useState('')
  const [stepsText, setStepsText] = useState('')
  function submit() {
    if (!title.trim()) { alert('先写项目名'); return }
    const steps = stepsText.split('\n').map(x => x.trim()).filter(Boolean)
      .map(t => ({ id: String(Date.now()) + '-' + Math.random().toString(36).slice(2,6), title: t, done: false, plan: null }))
    if (!steps.length) { alert('至少写一个步骤，一行一个'); return }
    addPrj({ id: String(Date.now()), title: title.trim(), steps, createdAt: new Date().toISOString() })
    setTitle(''); setStepsText(''); setShowForm(false)
  }
  return (
    <div style={S.page}>
      <div style={{display:'flex', justifyContent:'space-between', alignItems:'center', marginBottom:12}}>
        <h2>项目</h2>
        <button onClick={() => setShowForm(!showForm)} style={S.btnPrimary}>＋ 新建</button>
      </div>
      {showForm && (
        <div style={S.card}>
          <input value={title} onChange={e => setTitle(e.target.value)} placeholder="项目名（如：做个人网站）" style={S.input} />
          <textarea value={stepsText} onChange={e => setStepsText(e.target.value)} rows={4}
            placeholder={'拆成步骤，一行一个：\n买域名\n写首页\n部署上线'} style={S.input} />
          <div style={{fontSize:11, color:'#888', marginBottom:8}}>一次粘贴多条：每行算一个步骤</div>
          <button onClick={submit} style={S.btnPrimary}>保存项目</button>
        </div>
      )}
      {projects.length===0 && <div style={S.card}>还没有项目，点「＋ 新建」把复杂的事拆开</div>}
      {projects.map(p => {
        const total = p.steps.length
        const done = p.steps.filter(x => x.done).length
        const pct = total ? Math.round(done/total*100) : 0
        return (
          <div key={p.id} style={S.card}>
            <div style={{display:'flex', justifyContent:'space-between', alignItems:'center'}}>
              <b>{p.title}</b>
              <span style={{fontSize:12, color:'#3b6fe0'}}>{done}/{total} · {pct}%</span>
            </div>
            <div style={S.bar}><i style={{display:'block', height:'100%', background:'#16a34a', width:pct+'%'}}></i></div>
            <div style={{marginTop:10}}>
              {p.steps.map(st => (
                <div key={st.id} style={{display:'flex', gap:8, alignItems:'center', padding:'5px 0', borderBottom:'1px solid #f5f6f8'}}>
                  <input type="checkbox" checked={st.done} onChange={() => toggleStep(p.id, st.id)} />
                  <span style={{flex:1, textDecoration:st.done?'line-through':'none', color:st.done?'#888':'#1f2329'}}>{st.title}</span>
                  {st.plan
                    ? <span style={{fontSize:11, color:'#16a34a'}}>已排 {fmt(st.plan)}</span>
                    : <button onClick={() => planStep(p.id, st.id)} style={S.btnMini}>排入日程</button>}
                </div>
              ))}
            </div>
          </div>
        )
      })}
    </div>
  )
}

// ===== 7. 笔记页（D8 原样保留）=====
function Notes({ notes, addNote, delNote }) {
  const [showForm, setShowForm] = useState(false)
  const [title, setTitle] = useState('')
  const [content, setContent] = useState('')
  const [cat, setCat] = useState('idea')
  const [sub, setSub] = useState('赚钱')
  const CATS_NOTE = [
    { id:'idea', name:'点子', subs:['赚钱','便捷','文案','其他'] },
    { id:'note', name:'摘录', subs:['好句','文章','其他'] }
  ]
  const curCat = CATS_NOTE.find(c => c.id === cat)
  function submit() {
    if (!title.trim()) { alert('先写个标题'); return }
    addNote({ id: String(Date.now()), title: title.trim(), content: content.trim(),
      cat, sub, createdAt: new Date().toISOString() })
    setTitle(''); setContent(''); setShowForm(false)
  }
  function fmtTime(iso) {
    const d = new Date(iso)
    return (d.getMonth()+1)+'/'+d.getDate()+' '+pad(d.getHours())+':'+pad(d.getMinutes())
  }
  return (
    <div style={S.page}>
      <div style={{display:'flex', justifyContent:'space-between', alignItems:'center', marginBottom:12}}>
        <h2>笔记</h2>
        <button onClick={() => setShowForm(!showForm)} style={S.btnPrimary}>＋ 新建</button>
      </div>
      {showForm && (
        <div style={S.card}>
          <input value={title} onChange={e=>setTitle(e.target.value)} placeholder="标题" style={S.input} />
          <textarea value={content} onChange={e=>setContent(e.target.value)} placeholder="内容（可以多行）" rows={3} style={S.input} />
          <div style={{display:'flex', gap:8, margin:'8px 0'}}>
            <select value={cat} onChange={e=>{ setCat(e.target.value); setSub(CATS_NOTE.find(c=>c.id===e.target.value).subs[0]) }} style={S.input}>
              {CATS_NOTE.map(c => <option key={c.id} value={c.id}>{c.name}</option>)}
            </select>
            <select value={sub} onChange={e=>setSub(e.target.value)} style={S.input}>
              {curCat.subs.map(x => <option key={x} value={x}>{x}</option>)}
            </select>
          </div>
          <button onClick={submit} style={S.btnPrimary}>保存</button>
        </div>
      )}
      {notes.length===0 && <div style={S.card}>还没有笔记，点「＋ 新建」记第一条</div>}
      {notes.map(n => (
        <div key={n.id} style={S.card}>
          <div style={{display:'flex', justifyContent:'space-between'}}>
            <b>{n.title}</b>
            <button onClick={() => delNote(n.id)} style={S.btnDel}>删</button>
          </div>
          <div style={{fontSize:12, color:'#888', margin:'4px 0'}}>{n.cat==='idea'?'点子':'摘录'} · {n.sub} · {fmtTime(n.createdAt)}</div>
          {n.content && <div style={{whiteSpace:'pre-wrap'}}>{n.content}</div>}
        </div>
      ))}
    </div>
  )
}

// ===== 8. 我的（占位，D10/D11 填）=====
function Mine() {
  return <div style={S.page}><h2>我的</h2><div style={S.card}>分类设置 + 备份，D10/D11 填</div></div>
}

// ===== 9. 页面登记表 =====
const PAGES = [
  { id:'overview', name:'概览', Comp:Overview },
  { id:'notes', name:'笔记', Comp:Notes },
  { id:'schedule', name:'日程', Comp:Schedule },
  { id:'projects', name:'项目', Comp:Projects },
  { id:'mine', name:'我的', Comp:Mine }
]

// ===== 10. 主 App：三本账都放这一层，传给各页面 =====
export default function App() {
  const [cur, setCur] = useState('overview')
  const [notes, setNotes] = useState(() => load(K_NOTE))
  const [schedules, setSchedules] = useState(() => load(K_SCH))
  const [projects, setProjects] = useState(() => load(K_PRJ))

  function addNote(n) { const next=[n, ...notes]; setNotes(next); save(K_NOTE, next) }
  function delNote(id) { const next=notes.filter(n=>n.id!==id); setNotes(next); save(K_NOTE, next) }

  function addSch(s) { const next=[s, ...schedules]; setSchedules(next); save(K_SCH, next) }
  function toggleSch(id) {
    const next = schedules.map(s => s.id===id
      ? { ...s, done: !s.done, doneAt: !s.done ? new Date().toISOString() : null }
      : s)
    setSchedules(next); save(K_SCH, next)
  }

  function addPrj(p) { const next=[p, ...projects]; setProjects(next); save(K_PRJ, next) }
  function toggleStep(prjId, stepId) {
    const next = projects.map(p => p.id!==prjId ? p
      : { ...p, steps: p.steps.map(x => x.id===stepId ? { ...x, done: !x.done } : x) })
    setProjects(next); save(K_PRJ, next)
  }
  // 步骤一键排入日程：日程上标注来源项目，步骤上记下排期日
  function planStep(prjId, stepId) {
    const prj = projects.find(p => p.id===prjId)
    const step = prj.steps.find(x => x.id===stepId)
    const plan = TODAY + 'T09:00'
    addSch({ id:String(Date.now()), title:step.title, plan,
      done:false, doneAt:null, cat:'work', sub:'任务', fromProject:prj.title })
    const nextP = projects.map(p => p.id!==prjId ? p
      : { ...p, steps: p.steps.map(x => x.id===stepId ? { ...x, plan } : x) })
    setProjects(nextP); save(K_PRJ, nextP)
  }

  const Active = PAGES.find(p => p.id===cur).Comp
  return (
    <div style={S.app}>
      <div style={S.content}>
        <Active notes={notes} schedules={schedules} projects={projects}
          addNote={addNote} delNote={delNote}
          addSch={addSch} toggleSch={toggleSch}
          addPrj={addPrj} planStep={planStep} toggleStep={toggleStep} />
      </div>
      <nav style={S.nav}>
        {PAGES.map(p => (
          <button key={p.id} onClick={() => setCur(p.id)}
            style={{...S.tab, color: cur===p.id?'#3b6fe0':'#888'}}>{p.name}</button>
        ))}
      </nav>
    </div>
  )
}

// ===== 11. 样式 =====
const S = {
  app: { maxWidth:480, margin:'0 auto', minHeight:'100vh', background:'#f7f8fa' },
  content: { padding:'16px 16px 80px' },
  nav: { position:'fixed', bottom:0, left:'50%', transform:'translateX(-50%)', width:'100%', maxWidth:480, display:'flex', background:'#fff', borderTop:'1px solid #e5e7eb' },
  tab: { flex:1, padding:'12px 0', border:0, background:'none', fontSize:13, cursor:'pointer' },
  page: {},
  card: { background:'#fff', borderRadius:12, padding:16, marginBottom:12, border:'1px solid #e5e7eb' },
  muted: { color:'#888', fontSize:13, padding:'8px 0' },
  kpiRow: { display:'flex', gap:8, marginBottom:12 },
  kpi: { flex:1, background:'#fff', borderRadius:12, padding:14, textAlign:'center', border:'1px solid #e5e7eb' },
  kpiNum: { display:'block', fontSize:20, color:'#3b6fe0' },
  kpiLabel: { display:'block', fontSize:11, color:'#888', marginTop:4 },
  chart: { background:'#f0f3f8', borderRadius:8, padding:24, textAlign:'center', color:'#888', fontSize:12 },
  input: { width:'100%', padding:'9px 10px', marginBottom:8, border:'1px solid #d1d5db', borderRadius:8, fontSize:14, boxSizing:'border-box', fontFamily:'inherit' },
  sel: { padding:'7px 8px', border:'1px solid #d1d5db', borderRadius:8, fontSize:12, background:'#fff', fontFamily:'inherit' },
  btnPrimary: { background:'#3b6fe0', color:'#fff', border:0, borderRadius:8, padding:'9px 14px', fontSize:13, cursor:'pointer', whiteSpace:'nowrap' },
  btnDel: { background:'none', border:0, color:'#e24b4a', cursor:'pointer', fontSize:13 },
  btnMini: { background:'#eef1f6', border:0, borderRadius:6, padding:'4px 8px', fontSize:11, cursor:'pointer', color:'#3b6fe0' },
  btnGhost: { background:'none', border:0, fontSize:20, cursor:'pointer', color:'#888', padding:'0 8px' },
  calCell: { minHeight:48, borderRadius:8, padding:'4px 0', cursor:'pointer', textAlign:'center' },
  carryTag: { background:'#fdeaea', color:'#c02a2a', fontSize:10, padding:'1px 5px', borderRadius:4, marginLeft:6 },
  projTag: { background:'#efe8fd', color:'#7c3aed', fontSize:10, padding:'1px 5px', borderRadius:4, marginLeft:6 },
  bar: { height:8, background:'#eef1f6', borderRadius:8, overflow:'hidden' }
}