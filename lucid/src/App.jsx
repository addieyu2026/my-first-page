import { useState } from 'react'

// ===== 0. 五把钥匙：三本账 + 两套分类配置（D6 三招：存前 stringify、取后 parse、取不到兜底）=====
const K_NOTE = 'myapp-notes-v1'
const K_SCH  = 'myapp-schedules-v1'
const K_PRJ  = 'myapp-projects-v1'
const K_SCAT = 'myapp-schcats-v1'
const K_NCAT = 'myapp-notecats-v1'
function load(key, def) {
  try { const v = JSON.parse(localStorage.getItem(key) || 'null'); return v === null ? def : v }
  catch (e) { return def }
}
function save(key, list) { localStorage.setItem(key, JSON.stringify(list)) }

// ===== 1. 默认分类配置（D6 结构：{id,name,color,enabled,subs:[{id,name,enabled}]}）=====
const COLORS = ['#3b6fe0', '#16a34a', '#d97706', '#8b5cf6', '#e24b4a']
const DEF_SCH = [
  { id:'work', name:'工作', color:'#3b6fe0', enabled:true, subs:[
    { id:'meet', name:'会议', enabled:true }, { id:'task', name:'任务', enabled:true }, { id:'misc', name:'其他', enabled:true }] },
  { id:'life', name:'生活', color:'#16a34a', enabled:true, subs:[
    { id:'home', name:'家事', enabled:true }, { id:'health', name:'健康', enabled:true }, { id:'misc2', name:'其他', enabled:true }] }
]
const DEF_NOTE = [
  { id:'idea', name:'点子', color:'#d97706', enabled:true, subs:[
    { id:'money', name:'赚钱', enabled:true }, { id:'quick', name:'便捷', enabled:true }, { id:'copy', name:'文案', enabled:true }, { id:'misc', name:'其他', enabled:true }] },
  { id:'note', name:'摘录', color:'#8b5cf6', enabled:true, subs:[
    { id:'quote', name:'好句', enabled:true }, { id:'article', name:'文章', enabled:true }, { id:'misc2', name:'其他', enabled:true }] }
]
function catOf(cats, id) { return cats.find(c => c.id === id) }
function catName(cats, id) { const c = catOf(cats, id); return c ? c.name : '未分类' }
function subNames(cat) { return (cat ? cat.subs : []).filter(s => s.enabled).map(s => s.name) }

// ===== 2. 日期工具（D9 沿用）=====
function pad(n) { return String(n).padStart(2, '0') }
function todayStr() { const d = new Date(); return d.getFullYear() + '-' + pad(d.getMonth()+1) + '-' + pad(d.getDate()) }
const TODAY = todayStr()
function addDays(ds, n) { const d = new Date(ds + 'T00:00:00'); d.setDate(d.getDate() + n); return d.getFullYear() + '-' + pad(d.getMonth()+1) + '-' + pad(d.getDate()) }
function mondayOf(ds) { const d = new Date(ds + 'T00:00:00'); return addDays(ds, -((d.getDay()+6)%7)) }
function fmt(dt) { if (!dt) return '未排期'; return dt.slice(5,10).replace('-','/') + ' ' + dt.slice(11,16) }
function inRangeDate(dateStr, range, s, e) {
  const d = dateStr.slice(0,10)
  if (range === 'all') return true
  if (range === 'today') return d === TODAY
  if (range === 'week') { const m = mondayOf(TODAY); return d >= m && d <= addDays(m,6) }
  if (range === 'month') return d.slice(0,7) === TODAY.slice(0,7)
  if (range === 'custom') return d >= s && d <= e
  return true
}
function isOverdue(s) { return !s.done && s.plan.slice(0,10) < TODAY }
function effDate(s) { return isOverdue(s) ? TODAY : s.plan.slice(0,10) }

// ===== 3. 概览：快速记一笔——这次能选大类/子类了（回销 D8 后续需求）=====
function Overview({ notes, schedules, projects, noteCats, schCats, addNote, toggleSch }) {
  const [quick, setQuick] = useState('')
  const [qCat, setQCat] = useState('idea')
  const [qSub, setQSub] = useState('赚钱')
  function pickCat(id) { setQCat(id); setQSub(subNames(catOf(noteCats, id))[0] || '') }
  function quickAdd() {
    if (!quick.trim()) return
    addNote({ id: String(Date.now()), title: quick.trim(), content: '',
      cat: qCat, sub: qSub, createdAt: new Date().toISOString() })
    setQuick('')
  }
  const todayList = schedules.filter(s => effDate(s) === TODAY)
  const doneToday = todayList.filter(s => s.done).length
  const running = projects.filter(p => p.steps.some(x => !x.done)).length
  return (
    <div style={S.page}>
      <h2>概览</h2>
      <div style={S.card}>
        <div style={{fontWeight:600, marginBottom:8}}>⚡ 快速记一笔（可选分类）</div>
        <input value={quick} onChange={e => setQuick(e.target.value)}
          onKeyDown={e => { if (e.key === 'Enter') quickAdd() }}
          placeholder="突然想到什么？敲一行回车" style={S.input} />
        <div style={{display:'flex', gap:8, marginBottom:8}}>
          <select value={qCat} onChange={e => pickCat(e.target.value)} style={S.sel}>
            {noteCats.filter(c => c.enabled).map(c => <option key={c.id} value={c.id}>{c.name}</option>)}
          </select>
          <select value={qSub} onChange={e => setQSub(e.target.value)} style={S.sel}>
            {subNames(catOf(noteCats, qCat)).map(x => <option key={x} value={x}>{x}</option>)}
          </select>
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
          <div key={s.id} style={{display:'flex', gap:8, padding:'6px 0', borderBottom:'1px solid #f0f2f5', alignItems:'flex-start'}}>
            <input type="checkbox" checked={s.done} onChange={() => toggleSch(s.id)} style={{marginTop:3}} />
            <div><div style={{textDecoration:s.done?'line-through':'none'}}>{s.title}</div>
              <div style={{fontSize:11, color:'#888'}}>{catName(schCats,s.cat)}/{s.sub} · 计划 {fmt(s.plan)}
                {isOverdue(s) && <span style={S.carryTag}>顺延</span>}</div></div>
          </div>
        ))}
      </div>
      <div style={S.card}><h3>本周完成度</h3><div style={S.chart}>D11 做成真图</div></div>
      <div style={S.card}><h3>时段分析</h3><div style={S.chart}>D11 做成真图</div></div>
    </div>
  )
}

// ===== 4. 笔记页：筛选标签（选项来自配置）+ 列表 =====
function Notes({ notes, noteCats, addNote, delNote }) {
  const [showForm, setShowForm] = useState(false)
  const [title, setTitle] = useState('')
  const [content, setContent] = useState('')
  const [cat, setCat] = useState('idea')
  const [sub, setSub] = useState('赚钱')
  const [fCat, setFCat] = useState('all')
  const [fSub, setFSub] = useState('all')
  function pickCat(id) { setCat(id); setSub(subNames(catOf(noteCats,id))[0] || '') }
  function submit() {
    if (!title.trim()) { alert('先写个标题'); return }
    addNote({ id: String(Date.now()), title: title.trim(), content: content.trim(),
      cat, sub, createdAt: new Date().toISOString() })
    setTitle(''); setContent(''); setShowForm(false)
  }
  function fmtTime(iso) { const d = new Date(iso); return (d.getMonth()+1)+'/'+d.getDate()+' '+pad(d.getHours())+':'+pad(d.getMinutes()) }
  const list = notes.filter(n => (fCat==='all'||n.cat===fCat) && (fSub==='all'||n.sub===fSub))
  return (
    <div style={S.page}>
      <div style={{display:'flex', justifyContent:'space-between', alignItems:'center', marginBottom:12}}>
        <h2>笔记</h2><button onClick={() => setShowForm(!showForm)} style={S.btnPrimary}>＋ 新建</button>
      </div>
      <div style={S.card}>
        <div style={{fontSize:12, color:'#888', marginBottom:6}}>筛选标签</div>
        <div style={{display:'flex', gap:6, flexWrap:'wrap', marginBottom:6}}>
          <button onClick={() => { setFCat('all'); setFSub('all') }} style={fCat==='all'?S.tagOn:S.tag}>全部</button>
          {noteCats.filter(c=>c.enabled).map(c => <button key={c.id} onClick={()=>{setFCat(c.id);setFSub('all')}} style={fCat===c.id?S.tagOn:S.tag}>{c.name}</button>)}
        </div>
        <div style={{display:'flex', gap:6, flexWrap:'wrap'}}>
          {fCat!=='all' && subNames(catOf(noteCats,fCat)).map(x => <button key={x} onClick={()=>setFSub(x)} style={fSub===x?S.tagOn:S.tag}>{x}</button>)}
        </div>
      </div>
      {showForm && (
        <div style={S.card}>
          <input value={title} onChange={e=>setTitle(e.target.value)} placeholder="标题" style={S.input} />
          <textarea value={content} onChange={e=>setContent(e.target.value)} placeholder="内容（可以多行）" rows={3} style={S.input} />
          <div style={{display:'flex', gap:8, margin:'8px 0'}}>
            <select value={cat} onChange={e=>pickCat(e.target.value)} style={S.input}>
              {noteCats.filter(c=>c.enabled).map(c=><option key={c.id} value={c.id}>{c.name}</option>)}
            </select>
            <select value={sub} onChange={e=>setSub(e.target.value)} style={S.input}>
              {subNames(catOf(noteCats,cat)).map(x=><option key={x} value={x}>{x}</option>)}
            </select>
          </div>
          <button onClick={submit} style={S.btnPrimary}>保存</button>
        </div>
      )}
      {list.length===0 && <div style={S.card}>还没有符合条件的笔记</div>}
      {list.map(n => (
        <div key={n.id} style={S.card}>
          <div style={{display:'flex', justifyContent:'space-between'}}>
            <b>{n.title}</b><button onClick={()=>delNote(n.id)} style={S.btnDel}>删</button>
          </div>
          <div style={{fontSize:12, color:'#888', margin:'4px 0'}}>{catName(noteCats,n.cat)} · {n.sub} · {fmtTime(n.createdAt)}</div>
          {n.content && <div style={{whiteSpace:'pre-wrap'}}>{n.content}</div>}
        </div>
      ))}
    </div>
  )
}

// ===== 5. 日程页：筛选标签 + 日历圈圈 + 明细（分类来自配置，D9 沿用）=====
function Schedule({ schedules, schCats, addSch, toggleSch }) {
  const [showForm, setShowForm] = useState(false)
  const [title, setTitle] = useState('')
  const [cat, setCat] = useState('work')
  const [sub, setSub] = useState('会议')
  const [date, setDate] = useState(TODAY)
  const [time, setTime] = useState('09:00')
  function pickCat(id) { setCat(id); setSub(subNames(catOf(schCats,id))[0] || '') }
  const [fCat, setFCat] = useState('all'), [fSub, setFSub] = useState('all')
  const [range, setRange] = useState('all'), [status, setStatus] = useState('all')
  const [cStart, setCStart] = useState(TODAY), [cEnd, setCEnd] = useState(addDays(TODAY,7))
  const [calMonth, setCalMonth] = useState(TODAY.slice(0,7)), [selDay, setSelDay] = useState(TODAY)
  function submit() {
    if (!title.trim()) { alert('先写待办事项'); return }
    addSch({ id: String(Date.now()), title: title.trim(), plan: date+'T'+time,
      done:false, doneAt:null, cat, sub, fromProject:null })
    setTitle(''); setShowForm(false)
  }
  function visibleList() {
    return schedules.filter(s => {
      if (fCat!=='all' && s.cat!==fCat) return false
      if (fSub!=='all' && s.sub!==fSub) return false
      if (status==='done' && !s.done) return false
      if (status==='overdue' && !isOverdue(s)) return false
      return inRangeDate(s.plan, range, cStart, cEnd)
    })
  }
  function dayCount(ds) { const l=schedules.filter(s=>s.plan.slice(0,10)===ds); return { done:l.filter(s=>s.done).length, todo:l.filter(s=>!s.done).length } }
  function shiftMonth(n) { const [y,m]=calMonth.split('-').map(Number); const d=new Date(y,m-1+n,1); setCalMonth(d.getFullYear()+'-'+pad(d.getMonth()+1)) }
  function calCells() {
    const [y,m]=calMonth.split('-').map(Number); const lead=new Date(y,m-1,1).getDay(); const days=new Date(y,m,0).getDate()
    const cells=[]; for(let i=0;i<lead;i++) cells.push(null); for(let d=1;d<=days;d++) cells.push(y+'-'+pad(m)+'-'+pad(d)); return cells
  }
  const dayNormal = schedules.filter(s=>s.plan.slice(0,10)===selDay)
  const dayCarried = (selDay===TODAY) ? schedules.filter(isOverdue) : []
  return (
    <div style={S.page}>
      <h2>日程</h2>
      <div style={S.card}>
        <div style={{display:'flex', justifyContent:'space-between', alignItems:'center'}}>
          <b>新建日程</b><button onClick={()=>setShowForm(!showForm)} style={S.btnPrimary}>＋ 新建</button></div>
        {showForm && (
          <div style={{marginTop:10}}>
            <input value={title} onChange={e=>setTitle(e.target.value)} placeholder="待办事项" style={S.input} />
            <div style={{display:'flex', gap:8}}>
              <select value={cat} onChange={e=>pickCat(e.target.value)} style={S.input}>
                {schCats.filter(c=>c.enabled).map(c=><option key={c.id} value={c.id}>{c.name}</option>)}
              </select>
              <select value={sub} onChange={e=>setSub(e.target.value)} style={S.input}>
                {subNames(catOf(schCats,cat)).map(x=><option key={x} value={x}>{x}</option>)}
              </select>
            </div>
            <div style={{display:'flex', gap:8}}>
              <input type="date" value={date} onChange={e=>setDate(e.target.value)} style={S.input} />
              <input type="time" value={time} onChange={e=>setTime(e.target.value)} style={S.input} />
            </div>
            <button onClick={submit} style={S.btnPrimary}>保存</button>
          </div>
        )}
      </div>
      <div style={S.card}>
        <div style={{fontSize:12, color:'#888', marginBottom:6}}>筛选标签</div>
        <div style={{display:'flex', gap:6, flexWrap:'wrap', marginBottom:6}}>
          <button onClick={()=>{setFCat('all');setFSub('all')}} style={fCat==='all'?S.tagOn:S.tag}>全部</button>
          {schCats.filter(c=>c.enabled).map(c=><button key={c.id} onClick={()=>{setFCat(c.id);setFSub('all')}} style={fCat===c.id?S.tagOn:S.tag}>{c.name}</button>)}
        </div>
        <div style={{display:'flex', gap:6, flexWrap:'wrap', marginBottom:8}}>
          {fCat!=='all' && subNames(catOf(schCats,fCat)).map(x=><button key={x} onClick={()=>setFSub(x)} style={fSub===x?S.tagOn:S.tag}>{x}</button>)}
        </div>
        <div style={{display:'flex', gap:8, flexWrap:'wrap'}}>
          <select value={range} onChange={e=>setRange(e.target.value)} style={S.sel}>
            <option value="all">时间段：跟随日历</option><option value="today">今天</option>
            <option value="week">本周（周一~周日）</option><option value="month">本月</option><option value="custom">自定义起止</option>
          </select>
          <select value={status} onChange={e=>setStatus(e.target.value)} style={S.sel}>
            <option value="all">状态：全部</option><option value="done">已完成</option><option value="overdue">逾期</option>
          </select>
        </div>
        {range==='custom' && <div style={{display:'flex', gap:8, alignItems:'center', marginTop:8}}>
          <input type="date" value={cStart} onChange={e=>setCStart(e.target.value)} style={S.sel} />
          <span>至</span><input type="date" value={cEnd} onChange={e=>setCEnd(e.target.value)} style={S.sel} /></div>}
      </div>
      <div style={S.card}>
        <div style={{display:'flex', justifyContent:'space-between', alignItems:'center', marginBottom:8}}>
          <button onClick={()=>shiftMonth(-1)} style={S.btnGhost}>‹</button>
          <b style={{fontSize:15}}>{calMonth.replace('-',' 年 ')} 月</b>
          <button onClick={()=>shiftMonth(1)} style={S.btnGhost}>›</button></div>
        <div style={{display:'grid', gridTemplateColumns:'repeat(7,1fr)', textAlign:'center', fontSize:11, color:'#888'}}>
          {['日','一','二','三','四','五','六'].map(w=><div key={w}>{w}</div>)}</div>
        <div style={{display:'grid', gridTemplateColumns:'repeat(7,1fr)', gap:2}}>
          {calCells().map((ds,i) => {
            if (!ds) return <div key={i}></div>
            const c=dayCount(ds), on=ds===selDay
            return <div key={i} onClick={()=>setSelDay(ds)} style={{...S.calCell, background:on?'#e8effc':'#fff', border:on?'2px solid #3b6fe0':'1px solid #eef1f6'}}>
              <div style={{fontSize:16, fontWeight:on?700:500}}>{Number(ds.slice(8))}</div>
              <div style={{fontSize:11, whiteSpace:'nowrap'}}>
                {c.done>0 && <span style={{color:'#16a34a'}}>●{c.done} </span>}
                {c.todo>0 && <span style={{color:'#e24b4a'}}>●{c.todo}</span>}
              </div></div>
          })}</div>
        <div style={{fontSize:11, color:'#888', marginTop:6}}>绿圈=完成　红圈=未完成（按原计划日）</div>
      </div>
      <div style={S.card}>
        <div style={{fontWeight:600, marginBottom:8}}>{selDay} 当天明细</div>
        {dayNormal.map(s => <div key={s.id} style={{display:'flex', gap:8, padding:'6px 0', borderBottom:'1px solid #f0f2f5', alignItems:'center'}}>
          <input type="checkbox" checked={s.done} onChange={()=>toggleSch(s.id)} />
          <span style={{flex:1, textDecoration:s.done?'line-through':'none'}}>{s.title}</span>
          <span style={{fontSize:11, color:'#888'}}>{fmt(s.plan)}</span></div>)}
        {dayCarried.length>0 && <div style={{marginTop:10, padding:'8px', background:'#fdeaea', borderRadius:8}}>
          <div style={{color:'#c02a2a', fontWeight:600, fontSize:12, marginBottom:4}}>顺延到今天（原计划日不改）</div>
          {dayCarried.map(s => <div key={s.id} style={{display:'flex', gap:8, fontSize:12, color:'#c02a2a', padding:'3px 0'}}>
            <input type="checkbox" checked={s.done} onChange={()=>toggleSch(s.id)} />
            <span style={{flex:1}}>{s.title}</span><span>原计划 {s.plan.slice(5,10)}</span></div>)}</div>}
        {dayNormal.length===0 && dayCarried.length===0 && <div style={S.muted}>这天没有日程</div>}
      </div>
      <div style={S.card}>
        <div style={{fontWeight:600, marginBottom:8}}>筛选结果（{visibleList().length} 条）</div>
        {visibleList().map(s => <div key={s.id} style={{display:'flex', gap:8, padding:'6px 0', borderBottom:'1px solid #f0f2f5', alignItems:'center'}}>
          <input type="checkbox" checked={s.done} onChange={()=>toggleSch(s.id)} />
          <span style={{flex:1, textDecoration:s.done?'line-through':'none'}}>{s.title}</span>
          {isOverdue(s) && <span style={S.carryTag}>逾期</span>}
          <span style={{fontSize:11, color:'#888'}}>{fmt(s.plan)}</span></div>)}
        {visibleList().length===0 && <div style={S.muted}>没有符合条件的日程</div>}
      </div>
    </div>
  )
}

// ===== 6. 项目页（D9 沿用）=====
function Projects({ projects, addPrj, planStep, toggleStep }) {
  const [showForm, setShowForm] = useState(false)
  const [title, setTitle] = useState(''), [stepsText, setStepsText] = useState('')
  function submit() {
    if (!title.trim()) { alert('先写项目名'); return }
    const steps = stepsText.split('\n').map(x=>x.trim()).filter(Boolean)
      .map(t=>({ id:String(Date.now())+'-'+Math.random().toString(36).slice(2,6), title:t, done:false, plan:null }))
    if (!steps.length) { alert('至少写一个步骤'); return }
    addPrj({ id:String(Date.now()), title:title.trim(), steps, createdAt:new Date().toISOString() })
    setTitle(''); setStepsText(''); setShowForm(false)
  }
  return (
    <div style={S.page}>
      <div style={{display:'flex', justifyContent:'space-between', alignItems:'center', marginBottom:12}}>
        <h2>项目</h2><button onClick={()=>setShowForm(!showForm)} style={S.btnPrimary}>＋ 新建</button></div>
      {showForm && <div style={S.card}>
        <input value={title} onChange={e=>setTitle(e.target.value)} placeholder="项目名" style={S.input} />
        <textarea value={stepsText} onChange={e=>setStepsText(e.target.value)} rows={4} placeholder={'一行一个步骤：\n买域名\n写首页\n部署上线'} style={S.input} />
        <button onClick={submit} style={S.btnPrimary}>保存项目</button></div>}
      {projects.length===0 && <div style={S.card}>还没有项目</div>}
      {projects.map(p => { const total=p.steps.length, done=p.steps.filter(x=>x.done).length, pct=total?Math.round(done/total*100):0
        return <div key={p.id} style={S.card}>
          <div style={{display:'flex', justifyContent:'space-between'}}><b>{p.title}</b><span style={{fontSize:12, color:'#3b6fe0'}}>{done}/{total} · {pct}%</span></div>
          <div style={S.bar}><i style={{display:'block', height:'100%', background:'#16a34a', width:pct+'%'}}></i></div>
          <div style={{marginTop:8}}>{p.steps.map(st => <div key={st.id} style={{display:'flex', gap:8, alignItems:'center', padding:'5px 0', borderBottom:'1px solid #f5f6f8'}}>
            <input type="checkbox" checked={st.done} onChange={()=>toggleStep(p.id,st.id)} />
            <span style={{flex:1, textDecoration:st.done?'line-through':'none'}}>{st.title}</span>
            {st.plan ? <span style={{fontSize:11, color:'#16a34a'}}>已排 {fmt(st.plan)}</span>
              : <button onClick={()=>planStep(p.id,st.id)} style={S.btnMini}>排入日程</button>}
          </div>)}</div>
        </div>
      })}
    </div>
  )
}

// ===== 7. 搜索页（新）：关键词搜笔记内容/日程标题 + 四条件筛 =====
function SearchAll({ notes, schedules, noteCats, schCats, toggleSch }) {
  const [tab, setTab] = useState('note')   // note | sch
  const [kw, setKw] = useState('')
  const [fCat, setFCat] = useState('all'), [fSub, setFSub] = useState('all')
  const [range, setRange] = useState('all'), [status, setStatus] = useState('all')
  const [cStart, setCStart] = useState(TODAY), [cEnd, setCEnd] = useState(addDays(TODAY,7))
  const cats = tab==='note' ? noteCats : schCats
  const q = kw.trim().toLowerCase()
  function match(text) { return !q || String(text).toLowerCase().includes(q) }
  const noteHits = notes.filter(n =>
    (fCat==='all'||n.cat===fCat) && (fSub==='all'||n.sub===fSub) &&
    inRangeDate(n.createdAt, range, cStart, cEnd) && (match(n.title) || match(n.content)))
  const schHits = schedules.filter(s =>
    (fCat==='all'||s.cat===fCat) && (fSub==='all'||s.sub===fSub) &&
    inRangeDate(s.plan, range, cStart, cEnd) &&
    (status==='all' || (status==='done'&&s.done) || (status==='overdue'&&isOverdue(s))) &&
    match(s.title))
  const hits = tab==='note' ? noteHits : schHits
  return (
    <div style={S.page}>
      <h2>搜索</h2>
      <div style={S.card}>
        <div style={{display:'flex', gap:6, marginBottom:8}}>
          <button onClick={()=>{setTab('note');setFCat('all');setFSub('all')}} style={tab==='note'?S.tagOn:S.tag}>搜笔记</button>
          <button onClick={()=>{setTab('sch');setFCat('all');setFSub('all')}} style={tab==='sch'?S.tagOn:S.tag}>搜日程</button>
        </div>
        <input value={kw} onChange={e=>setKw(e.target.value)} placeholder="🔍 输入关键词（标题/内容）" style={S.input} />
        <div style={{display:'flex', gap:8, flexWrap:'wrap'}}>
          <select value={fCat} onChange={e=>{setFCat(e.target.value);setFSub('all')}} style={S.sel}>
            <option value="all">大类：全部</option>{cats.filter(c=>c.enabled).map(c=><option key={c.id} value={c.id}>{c.name}</option>)}
          </select>
          <select value={fSub} onChange={e=>setFSub(e.target.value)} style={S.sel}>
            <option value="all">子类：全部</option>{fCat!=='all'&&subNames(catOf(cats,fCat)).map(x=><option key={x} value={x}>{x}</option>)}
          </select>
        </div>
        <div style={{display:'flex', gap:8, flexWrap:'wrap', marginTop:8}}>
          <select value={range} onChange={e=>setRange(e.target.value)} style={S.sel}>
            <option value="all">时间段：不限</option><option value="today">今天</option>
            <option value="week">本周（周一~周日）</option><option value="month">本月</option><option value="custom">自定义起止</option>
          </select>
          {tab==='sch' && <select value={status} onChange={e=>setStatus(e.target.value)} style={S.sel}>
            <option value="all">状态：全部</option><option value="done">已完成</option><option value="overdue">逾期</option>
          </select>}
        </div>
        {range==='custom' && <div style={{display:'flex', gap:8, alignItems:'center', marginTop:8}}>
          <input type="date" value={cStart} onChange={e=>setCStart(e.target.value)} style={S.sel} />
          <span>至</span><input type="date" value={cEnd} onChange={e=>setCEnd(e.target.value)} style={S.sel} /></div>}
      </div>
      <div style={{fontWeight:600, margin:'10px 2px'}}>命中 {hits.length} 条</div>
      {hits.length===0 && <div style={S.card}>没有命中，换个关键词或放宽筛选试试</div>}
      {tab==='note' ? hits.map(n => <div key={n.id} style={S.card}>
        <b>{n.title}</b><div style={{fontSize:12, color:'#888', margin:'4px 0'}}>{catName(noteCats,n.cat)} · {n.sub}</div>
        {n.content && <div style={{whiteSpace:'pre-wrap'}}>{n.content}</div>}</div>)
        : hits.map(s => <div key={s.id} style={S.card}>
          <div style={{display:'flex', gap:8, alignItems:'center'}}>
            <input type="checkbox" checked={s.done} onChange={()=>toggleSch(s.id)} />
            <span style={{flex:1, textDecoration:s.done?'line-through':'none'}}>{s.title}</span></div>
          <div style={{fontSize:12, color:'#888'}}>{catName(schCats,s.cat)} · {s.sub} · {fmt(s.plan)}</div></div>)}
    </div>
  )
}

// ===== 8. 我的：分类设置（新）——分类从"写死的常量"变成"能改的配置"=====
function CatSettings({ cats, onSave, kind }) {
  const [draft, setDraft] = useState(() => JSON.parse(JSON.stringify(cats)))
  const [sel, setSel] = useState(draft[0] ? draft[0].id : '')
  const [newCat, setNewCat] = useState(''), [newSub, setNewSub] = useState('')
  function patchCat(id, patch) { setDraft(draft.map(c => c.id===id ? {...c,...patch} : c)) }
  function patchSub(cid, sid, patch) { setDraft(draft.map(c => c.id===cid ? {...c, subs:c.subs.map(s=>s.id===sid?{...s,...patch}:s)} : c)) }
  function delCat(id) { setDraft(draft.filter(c=>c.id!==id)); if(sel===id) setSel('') }
  function addCat() { if(!newCat.trim())return; const id='c'+Date.now(); setDraft([...draft,{id,name:newCat.trim(),color:COLORS[draft.length%COLORS.length],enabled:true,subs:[]}]); setSel(id); setNewCat('') }
  function addSub(cid) { if(!newSub.trim())return; setDraft(draft.map(c=>c.id===cid?{...c,subs:[...c.subs,{id:'s'+Date.now(),name:newSub.trim(),enabled:true}]}:c)); setNewSub('') }
  function delSub(cid, sid) { setDraft(draft.map(c=>c.id===cid?{...c,subs:c.subs.filter(s=>s.id!==sid)}:c)) }
  function save() {
    // 找出改名/删掉的子类，顺带把已存条目里的 sub 一起更新，避免旧名字对不上
    const renames=[]
    const oldMap={}; cats.forEach(c=>c.subs.forEach(s=>{ oldMap[c.id+'/'+s.id]=s.name }))
    draft.forEach(c=>c.subs.forEach(s=>{ const k=c.id+'/'+s.id; if(oldMap[k]&&oldMap[k]!==s.name) renames.push({catId:c.id,oldName:oldMap[k],newName:s.name}) }))
    onSave(draft, renames)
    alert(kind+'分类已保存')
  }
  return (
    <div style={S.card}>
      <h3>{kind}分类</h3>
      <div style={{fontSize:12, color:'#888', margin:'4px 0 8px'}}>点大类切换；改名/换色/启停/删除都在这改，点"保存"生效</div>
      <div style={{display:'flex', gap:6, flexWrap:'wrap', marginBottom:8}}>
        {draft.map(c => <button key={c.id} onClick={()=>setSel(c.id)} style={sel===c.id?{...S.tagOn,borderColor:c.color}:S.tag}>
          <span style={{display:'inline-block', width:8, height:8, borderRadius:'50%', background:c.color, marginRight:5}}></span>{c.name}</button>)}
      </div>
      {draft.filter(c=>c.enabled).length===0 && <div style={{fontSize:12, color:'#e24b4a'}}>没有启用的大类</div>}
      {draft.map(c => sel===c.id ? (
        <div key={c.id} style={{background:'#fafbfd', borderRadius:8, padding:10, marginBottom:8}}>
          <div style={{display:'flex', gap:8, alignItems:'center', marginBottom:8}}>
            <input value={c.name} onChange={e=>patchCat(c.id,{name:e.target.value})} style={{...S.input, flex:1, margin:0}} />
            <button onClick={()=>delCat(c.id)} style={S.btnDel}>删大类</button>
          </div>
          <div style={{display:'flex', gap:6, marginBottom:8}}>
            {COLORS.map(col => <button key={col} onClick={()=>patchCat(c.id,{color:col})}
              style={{width:22, height:22, borderRadius:'50%', border:c.color===col?'3px solid #1f2329':'1px solid #ccc', background:col, cursor:'pointer'}}></button>)}
          </div>
          <label style={{fontSize:13, display:'flex', gap:6, alignItems:'center', marginBottom:8}}>
            <input type="checkbox" checked={c.enabled} onChange={e=>patchCat(c.id,{enabled:e.target.checked})} />启用这个大类</label>
          <div style={{fontSize:12, color:'#888', marginBottom:4}}>子类：</div>
          {c.subs.map(s => <div key={s.id} style={{display:'flex', gap:8, alignItems:'center', marginBottom:4}}>
            <input value={s.name} onChange={e=>patchSub(c.id,s.id,{name:e.target.value})} style={{...S.input, flex:1, margin:0}} />
            <label style={{fontSize:12, whiteSpace:'nowrap'}}><input type="checkbox" checked={s.enabled} onChange={e=>patchSub(c.id,s.id,{enabled:e.target.checked})} />启用</label>
            <button onClick={()=>delSub(c.id,s.id)} style={S.btnDel}>删</button></div>)}
          <div style={{display:'flex', gap:8, marginTop:6}}>
            <input value={newSub} onChange={e=>setNewSub(e.target.value)} placeholder="新子类名" style={{...S.input, flex:1, margin:0}} />
            <button onClick={()=>addSub(c.id)} style={S.btnMini}>＋子类</button></div>
        </div>
      ) : null)}
      <div style={{display:'flex', gap:8, margin:'10px 0'}}>
        <input value={newCat} onChange={e=>setNewCat(e.target.value)} placeholder="新大类名" style={{...S.input, flex:1, margin:0}} />
        <button onClick={addCat} style={S.btnMini}>＋大类</button></div>
      <button onClick={save} style={S.btnPrimary}>保存{kind}分类</button>
    </div>
  )
}

function Mine({ schCats, noteCats, setSchCats, setNoteCats, setNotes, setSchedules }) {
  function saveSch(next, renames) {
    setSchCats(next); save(K_SCAT, next)
    renames.forEach(r => setSchedules(prev => { const nx=prev.map(s=>(s.cat===r.catId&&s.sub===r.oldName)?{...s,sub:r.newName}:s); save(K_SCH,nx); return nx }))
  }
  function saveNote(next, renames) {
    setNoteCats(next); save(K_NCAT, next)
    renames.forEach(r => setNotes(prev => { const nx=prev.map(n=>(n.cat===r.catId&&n.sub===r.oldName)?{...n,sub:r.newName}:n); save(K_NOTE,nx); return nx }))
  }
  return (
    <div style={S.page}>
      <h2>我的</h2>
      <CatSettings cats={schCats} onSave={saveSch} kind="日程" />
      <CatSettings cats={noteCats} onSave={saveNote} kind="笔记" />
      <div style={S.card}><div style={{fontWeight:600, marginBottom:6}}>数据备份</div>
        <div style={{fontSize:12, color:'#888'}}>导出 JSON 备份在 D11 做。本地版数据只在这台浏览器里。</div></div>
    </div>
  )
}

// ===== 9. 页面登记表（6 个 tab，新增"搜索"）=====
const PAGES = [
  { id:'overview', name:'概览', Comp:Overview },
  { id:'notes', name:'笔记', Comp:Notes },
  { id:'schedule', name:'日程', Comp:Schedule },
  { id:'projects', name:'项目', Comp:Projects },
  { id:'search', name:'搜索', Comp:SearchAll },
  { id:'mine', name:'我的', Comp:Mine }
]

// ===== 10. 主 App：三本账 + 两套分类配置，都在这一层 =====
export default function App() {
  const [cur, setCur] = useState('overview')
  const [noteCats, setNoteCats] = useState(() => load(K_NCAT, DEF_NOTE))
  const [schCats, setSchCats] = useState(() => load(K_SCAT, DEF_SCH))
  const [notes, setNotes] = useState(() => load(K_NOTE, []))
  const [schedules, setSchedules] = useState(() => load(K_SCH, []))
  const [projects, setProjects] = useState(() => load(K_PRJ, []))

  function addNote(n) { const next=[n,...notes]; setNotes(next); save(K_NOTE,next) }
  function delNote(id) { const next=notes.filter(n=>n.id!==id); setNotes(next); save(K_NOTE,next) }
  function addSch(s) { const next=[s,...schedules]; setSchedules(next); save(K_SCH,next) }
  function toggleSch(id) {
    const next=schedules.map(s=>s.id===id?{...s,done:!s.done,doneAt:!s.done?new Date().toISOString():null}:s)
    setSchedules(next); save(K_SCH,next)
  }
  function addPrj(p) { const next=[p,...projects]; setProjects(next); save(K_PRJ,next) }
  function toggleStep(pid,sid) {
    const next=projects.map(p=>p.id!==pid?p:{...p,steps:p.steps.map(x=>x.id===sid?{...x,done:!x.done}:x)})
    setProjects(next); save(K_PRJ,next)
  }
  function planStep(pid,sid) {
    const prj=projects.find(p=>p.id===pid), st=prj.steps.find(x=>x.id===sid), plan=TODAY+'T09:00'
    addSch({ id:String(Date.now()), title:st.title, plan, done:false, doneAt:null, cat:'work', sub:'任务', fromProject:prj.title })
    const next=projects.map(p=>p.id!==pid?p:{...p,steps:p.steps.map(x=>x.id===sid?{...x,plan}:x)})
    setProjects(next); save(K_PRJ,next)
  }

  const Active = PAGES.find(p=>p.id===cur).Comp
  return (
    <div style={S.app}>
      <div style={S.content}>
        <Active notes={notes} schedules={schedules} projects={projects}
          noteCats={noteCats} schCats={schCats}
          setNotes={setNotes} setSchedules={setSchedules} setNoteCats={setNoteCats} setSchCats={setSchCats}
          addNote={addNote} delNote={delNote} addSch={addSch} toggleSch={toggleSch}
          addPrj={addPrj} planStep={planStep} toggleStep={toggleStep} />
      </div>
      <nav style={S.nav}>
        {PAGES.map(p => <button key={p.id} onClick={()=>setCur(p.id)}
          style={{...S.tab, color:cur===p.id?'#3b6fe0':'#888'}}>{p.name}</button>)}
      </nav>
    </div>
  )
}

// ===== 11. 样式（新增 tag / tagOn）=====
const S = {
  app: { maxWidth:480, margin:'0 auto', minHeight:'100vh', background:'#f7f8fa' },
  content: { padding:'16px 16px 80px' },
  nav: { position:'fixed', bottom:0, left:'50%', transform:'translateX(-50%)', width:'100%', maxWidth:480, display:'flex', background:'#fff', borderTop:'1px solid #e5e7eb' },
  tab: { flex:1, padding:'12px 0', border:0, background:'none', fontSize:12, cursor:'pointer' },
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
  tag: { background:'#eef1f6', border:'1px solid #e5e7eb', borderRadius:16, padding:'4px 12px', fontSize:12, cursor:'pointer', color:'#4a5568' },
  tagOn: { background:'#e8effc', border:'1px solid #3b6fe0', borderRadius:16, padding:'4px 12px', fontSize:12, cursor:'pointer', color:'#3b6fe0', fontWeight:600 },
  btnPrimary: { background:'#3b6fe0', color:'#fff', border:0, borderRadius:8, padding:'9px 14px', fontSize:13, cursor:'pointer', whiteSpace:'nowrap' },
  btnDel: { background:'none', border:0, color:'#e24b4a', cursor:'pointer', fontSize:13 },
  btnMini: { background:'#eef1f6', border:0, borderRadius:6, padding:'5px 10px', fontSize:12, cursor:'pointer', color:'#3b6fe0', whiteSpace:'nowrap' },
  btnGhost: { background:'none', border:0, fontSize:20, cursor:'pointer', color:'#888', padding:'0 8px' },
  calCell: { minHeight:48, borderRadius:8, padding:'4px 0', cursor:'pointer', textAlign:'center' },
  carryTag: { background:'#fdeaea', color:'#c02a2a', fontSize:10, padding:'1px 5px', borderRadius:4, marginLeft:6 },
  bar: { height:8, background:'#eef1f6', borderRadius:8, overflow:'hidden' }
}