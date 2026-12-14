import { useState } from 'react'

// ===== 假数据：D8 起换成 localStorage 真实数据 =====
const mockSchedules = [
  { id:'s1', title:'交周报', plan:'2026-12-13 18:00', done:false, cat:'工作' },
  { id:'s2', title:'买菜', plan:'2026-12-13 10:00', done:true, cat:'生活' }
]
const mockNotes = [
  { id:'n1', title:'记账 App 点子', type:'idea' }
]
const mockProjects = [
  { id:'p1', name:'整理房间' }
]

// ===== 五个页面组件（先放内容占位，D8~D11 填真功能）=====
function Overview() {
  const todayDone = mockSchedules.filter(s => s.done).length
  return (
    <div style={S.page}>
      <h2>概览</h2>
      {/* 第一段：三张 KPI */}
      <div style={S.kpiRow}>
        <div style={S.kpi}><b style={S.kpiNum}>{todayDone}</b><span style={S.kpiLabel}>今日完成</span></div>
        <div style={S.kpi}><b style={S.kpiNum}>{mockNotes.length}</b><span style={S.kpiLabel}>笔记数</span></div>
        <div style={S.kpi}><b style={S.kpiNum}>{mockProjects.length}</b><span style={S.kpiLabel}>进行中项目</span></div>
      </div>
      {/* 第二段：今日待办（含顺延）*/}
      <div style={S.card}>
        <h3>今日待办</h3>
        {mockSchedules.map(s => (
          <div key={s.id}>{s.done ? '✓ 已做' : '○ 待做'} {s.title}</div>
        ))}
      </div>
      {/* 第三段：周完成度（柱状占位）*/}
      <div style={S.card}>
        <h3>本周完成度</h3>
        <div style={S.chart}>柱＝完成率 / 折线＝当天日程数（D11 做成真图）</div>
      </div>
      {/* 第四段：时段分析 */}
      <div style={S.card}>
        <h3>时段分析</h3>
        <div style={S.chart}>分类饼图 + 每日折线（D11 做成真图）</div>
      </div>
    </div>
  )
}

function Notes() {
  return <div style={S.page}><h2>笔记</h2><div style={S.card}>点子 / 摘录 / 待整理——D8 填真实内容和两级分类</div></div>
}
function Schedule() {
  return <div style={S.page}><h2>日程</h2><div style={S.card}>四行筛选 + 日历——D9 填</div></div>
}
function Projects() {
  return <div style={S.page}><h2>项目</h2><div style={S.card}>步骤拆解 + 进度条——D9 填</div></div>
}
function Mine() {
  return <div style={S.page}><h2>我的</h2><div style={S.card}>分类设置 + 数据备份——D10 填</div></div>
}

// ===== 页面登记表：以后加页面，来这里加一行即可 =====
const PAGES = [
  { id:'overview', name:'概览', Comp:Overview },
  { id:'notes', name:'笔记', Comp:Notes },
  { id:'schedule', name:'日程', Comp:Schedule },
  { id:'projects', name:'项目', Comp:Projects },
  { id:'mine', name:'我的', Comp:Mine }
]

// ===== 主 App：用状态记住当前页，点 tab 换页 =====
export default function App() {
  const [cur, setCur] = useState('overview')
  const Active = PAGES.find(p => p.id === cur).Comp
  return (
    <div style={S.app}>
      <div style={S.content}><Active /></div>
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

// ===== 样式集中在这里，先能让骨架看清楚 =====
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
  chart: { background:'#f0f3f8', borderRadius:8, padding:24, textAlign:'center', color:'#888', fontSize:12 }
}