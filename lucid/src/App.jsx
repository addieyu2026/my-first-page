import { useState } from 'react'

// ===== 1. 存储三招（D6 学的）：取后 parse、存前 stringify、取不到用 [] 兜底 =====
const KEY = 'myapp-notes-v1'
function loadNotes() {
  try { return JSON.parse(localStorage.getItem(KEY) || '[]') }
  catch (e) { return [] }
}
function saveNotes(list) {
  localStorage.setItem(KEY, JSON.stringify(list))
}

// ===== 2. 两级分类（默认点子大类；D10 再做"自己增删分类"的界面）=====
const CATS = [
  { id:'idea', name:'点子', subs:['赚钱', '便捷', '文案', '其他'] },
  { id:'note', name:'摘录', subs:['好句', '文章', '其他'] }
]

// 把时间显示成 12/15 10:30 这样好看的样子
function fmt(iso) {
  const d = new Date(iso)
  return (d.getMonth()+1) + '/' + d.getDate() + ' ' +
    String(d.getHours()).padStart(2,'0') + ':' + String(d.getMinutes()).padStart(2,'0')
}

// ===== 3. 概览页：顶部"快速记一笔" + 笔记数 KPI =====
function Overview({ notes, addNote }) {
  const [quick, setQuick] = useState('')
  function quickAdd() {
    if (!quick.trim()) return
    addNote({
      id: String(Date.now()), title: quick.trim(), content: '',
      cat: 'idea', sub: '其他', createdAt: new Date().toISOString()
    })
    setQuick('')
  }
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
        <div style={S.kpi}><b style={S.kpiNum}>{notes.length}</b><span style={S.kpiLabel}>笔记数</span></div>
        <div style={S.kpi}><b style={S.kpiNum}>0</b><span style={S.kpiLabel}>今日完成</span></div>
        <div style={S.kpi}><b style={S.kpiNum}>0</b><span style={S.kpiLabel}>进行中项目</span></div>
      </div>
      <div style={S.card}><h3>今日待办</h3><div style={{color:'#888', fontSize:13}}>D9 填真实日程</div></div>
      <div style={S.card}><h3>本周完成度</h3><div style={S.chart}>D11 做成真图</div></div>
      <div style={S.card}><h3>时段分析</h3><div style={S.chart}>D11 做成真图</div></div>
    </div>
  )
}

// ===== 4. 笔记页：＋新建（多行内容 + 两级分类）+ 列表倒序 + 删除 =====
function Notes({ notes, addNote, delNote }) {
  const [showForm, setShowForm] = useState(false)
  const [title, setTitle] = useState('')
  const [content, setContent] = useState('')
  const [cat, setCat] = useState('idea')
  const [sub, setSub] = useState('赚钱')
  const curCat = CATS.find(c => c.id === cat)

  function submit() {
    if (!title.trim()) { alert('先写个标题'); return }
    addNote({
      id: String(Date.now()), title: title.trim(), content: content.trim(),
      cat, sub, createdAt: new Date().toISOString()
    })
    setTitle(''); setContent(''); setShowForm(false)
  }

  return (
    <div style={S.page}>
      <div style={{display:'flex', justifyContent:'space-between', alignItems:'center', marginBottom:12}}>
        <h2>笔记</h2>
        <button onClick={() => setShowForm(!showForm)} style={S.btnPrimary}>＋ 新建</button>
      </div>

      {showForm && (
        <div style={S.card}>
          <input value={title} onChange={e => setTitle(e.target.value)} placeholder="标题" style={S.input} />
          <textarea value={content} onChange={e => setContent(e.target.value)} placeholder="内容（可以多行）" rows={3} style={S.input} />
          <div style={{display:'flex', gap:8, margin:'8px 0'}}>
            <select value={cat} onChange={e => { setCat(e.target.value); setSub(CATS.find(c => c.id === e.target.value).subs[0]) }} style={S.input}>
              {CATS.map(c => <option key={c.id} value={c.id}>{c.name}</option>)}
            </select>
            <select value={sub} onChange={e => setSub(e.target.value)} style={S.input}>
              {curCat.subs.map(s => <option key={s} value={s}>{s}</option>)}
            </select>
          </div>
          <button onClick={submit} style={S.btnPrimary}>保存</button>
        </div>
      )}

      {notes.length === 0 && <div style={S.card}>还没有笔记，点「＋ 新建」记第一条</div>}
      {notes.map(n => (
        <div key={n.id} style={S.card}>
          <div style={{display:'flex', justifyContent:'space-between'}}>
            <b>{n.title}</b>
            <button onClick={() => delNote(n.id)} style={S.btnDel}>删</button>
          </div>
          <div style={{fontSize:12, color:'#888', margin:'4px 0'}}>{n.cat==='idea'?'点子':'摘录'} · {n.sub} · {fmt(n.createdAt)}</div>
          {n.content && <div style={{whiteSpace:'pre-wrap'}}>{n.content}</div>}
        </div>
      ))}
    </div>
  )
}

// ===== 5. 其余页面先占位（D9 起填）=====
function Schedule() { return <div style={S.page}><h2>日程</h2><div style={S.card}>D9 填</div></div> }
function Projects() { return <div style={S.page}><h2>项目</h2><div style={S.card}>D9 填</div></div> }
function Mine() { return <div style={S.page}><h2>我的</h2><div style={S.card}>分类设置 + 备份，D10/D11 填</div></div> }

// ===== 6. 页面登记表（和 D7 一样）=====
const PAGES = [
  { id:'overview', name:'概览', Comp:Overview },
  { id:'notes', name:'笔记', Comp:Notes },
  { id:'schedule', name:'日程', Comp:Schedule },
  { id:'projects', name:'项目', Comp:Projects },
  { id:'mine', name:'我的', Comp:Mine }
]

// ===== 7. 主 App：账本（notes）放这一层，传给各页面 =====
export default function App() {
  const [cur, setCur] = useState('overview')
  const [notes, setNotes] = useState(loadNotes)

  function addNote(n) {
    const next = [n, ...notes]   // 新的放最前面＝列表自动倒序
    setNotes(next); saveNotes(next)
  }
  function delNote(id) {
    const next = notes.filter(n => n.id !== id)
    setNotes(next); saveNotes(next)
  }

  const Active = PAGES.find(p => p.id === cur).Comp
  return (
    <div style={S.app}>
      <div style={S.content}><Active notes={notes} addNote={addNote} delNote={delNote} /></div>
      <nav style={S.nav}>
        {PAGES.map(p => (
          <button key={p.id} onClick={() => setCur(p.id)}
            style={{...S.tab, color: cur===p.id ? '#3b6fe0' : '#888'}}>
            {p.name}
          </button>
        ))}
      </nav>
    </div>
  )
}

// ===== 8. 样式（新增了 input / 按钮样式）=====
const S = {
  app: { maxWidth:480, margin:'0 auto', minHeight:'100vh', background:'#f7f8fa' },
  content: { padding:'16px 16px 80px' },
  nav: { position:'fixed', bottom:0, left:'50%', transform:'translateX(-50%)', width:'100%', maxWidth:480, display:'flex', background:'#fff', borderTop:'1px solid #e5e7eb' },
  tab: { flex:1, padding:'12px 0', border:0, background:'none', fontSize:13, cursor:'pointer' },
  page: {},
  card: { background:'#fff', borderRadius:12, padding:16, marginBottom:12, border:'1px solid #e5e7eb' },
  kpiRow: { display:'flex', gap:8, marginBottom:12 },
  kpi: { flex:1, background:'#fff', borderRadius:12, padding:14, textAlign:'center', border:'1px solid #e5e7eb' },
  kpiNum: { display:'block', fontSize:22, color:'#3b6fe0' },
  kpiLabel: { display:'block', fontSize:12, color:'#888', marginTop:4 },
  chart: { background:'#f0f3f8', borderRadius:8, padding:24, textAlign:'center', color:'#888', fontSize:12 },
  input: { width:'100%', padding:'9px 10px', marginBottom:8, border:'1px solid #d1d5db', borderRadius:8, fontSize:14, boxSizing:'border-box', fontFamily:'inherit' },
  btnPrimary: { background:'#3b6fe0', color:'#fff', border:0, borderRadius:8, padding:'9px 14px', fontSize:13, cursor:'pointer', whiteSpace:'nowrap' },
  btnDel: { background:'none', border:0, color:'#e24b4a', cursor:'pointer', fontSize:13 }
}