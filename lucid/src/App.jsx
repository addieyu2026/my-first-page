import { useState, useEffect } from 'react'

// ===== 0. 五把钥匙 + D6 三招（存前 stringify、取后 parse、取不到兜底）=====
const K_NOTE='myapp-notes-v1', K_SCH='myapp-schedules-v1', K_PRJ='myapp-projects-v1'
const K_SCAT='myapp-schcats-v1', K_NCAT='myapp-notecats-v1'
function load(key, def){ try { const v=JSON.parse(localStorage.getItem(key)||'null'); return v===null?def:v } catch(e){ return def } }
function save(key, list){ localStorage.setItem(key, JSON.stringify(list)) }

// ===== 1. 默认分类（D10 沿用）=====
const COLORS=['#3b6fe0','#16a34a','#d97706','#8b5cf6','#e24b4a']
const DEF_SCH=[
  {id:'work',name:'工作',color:'#3b6fe0',enabled:true,subs:[{id:'meet',name:'会议',enabled:true},{id:'task',name:'任务',enabled:true},{id:'misc',name:'其他',enabled:true}]},
  {id:'life',name:'生活',color:'#16a34a',enabled:true,subs:[{id:'home',name:'家事',enabled:true},{id:'health',name:'健康',enabled:true},{id:'misc2',name:'其他',enabled:true}]}]
const DEF_NOTE=[
  {id:'idea',name:'点子',color:'#d97706',enabled:true,subs:[{id:'money',name:'赚钱',enabled:true},{id:'quick',name:'便捷',enabled:true},{id:'copy',name:'文案',enabled:true},{id:'misc',name:'其他',enabled:true}]},
  {id:'note',name:'摘录',color:'#8b5cf6',enabled:true,subs:[{id:'quote',name:'好句',enabled:true},{id:'article',name:'文章',enabled:true},{id:'misc2',name:'其他',enabled:true}]}]
function catOf(cats,id){ return cats.find(c=>c.id===id) }
function catName(cats,id){ const c=catOf(cats,id); return c?c.name:'未分类' }
function catColor(cats,id){ const c=catOf(cats,id); return c?c.color:'#94a3b8' }
function subNames(cat){ return (cat?cat.subs:[]).filter(s=>s.enabled).map(s=>s.name) }
function firstEnabled(cats){ return cats.find(c=>c.enabled)||cats[0]||null }
function firstSub(cat){ return subNames(cat)[0]||'' }
function withCurrent(list, cur){ return cur&&!list.includes(cur)?[...list,cur]:list }
function catChoices(cats, cur){ return cats.filter(c=>c.enabled||c.id===cur) }

// ===== 2. 日期工具 =====
function pad(n){ return String(n).padStart(2,'0') }
function todayStr(){ const d=new Date(); return d.getFullYear()+'-'+pad(d.getMonth()+1)+'-'+pad(d.getDate()) }
const TODAY=todayStr()
function parseDs(ds){ const [y,m,d]=ds.split('-').map(Number); return new Date(y,m-1,d) }
function addDays(ds,n){ const d=parseDs(ds); d.setDate(d.getDate()+n); return d.getFullYear()+'-'+pad(d.getMonth()+1)+'-'+pad(d.getDate()) }
function mondayOf(ds){ return addDays(ds, -((parseDs(ds).getDay()+6)%7)) }
function md(ds){ return ds.slice(5).replace('-','/') }
function daysBetween(a,b){ return Math.round((parseDs(b)-parseDs(a))/86400000) }
function fmt(dt){ if(!dt) return '未排期'; return dt.slice(5,10).replace('-','/')+' '+dt.slice(11,16) }
function isOverdue(s){ return !s.done && s.plan.slice(0,10)<TODAY }
function effDate(s){ return isOverdue(s)?TODAY:s.plan.slice(0,10) }
// 搜索页要给日期范围筛选用（D10 沿用）
function inRangeDate(dateStr, range, s, e){
  const d=dateStr.slice(0,10)
  if(range==='all') return true
  if(range==='today') return d===TODAY
  if(range==='week'){ const m=mondayOf(TODAY); return d>=m&&d<=addDays(m,6) }
  if(range==='month') return d.slice(0,7)===TODAY.slice(0,7)
  if(range==='custom') return d>=s&&d<=e
  return true
}

// ===== 3. 统计口径（D6 定稿，一个字都不能改）=====
// 按【原计划日】归集：昨天计划今天做完，仍算昨天；顺延不改历史
function dayStat(schedules, ds){
  const l=schedules.filter(s=>s.plan.slice(0,10)===ds)
  const done=l.filter(s=>s.done).length
  return { ds, total:l.length, done, rate:l.length?Math.round(done/l.length*100):0 }
}
function weekDays(anchor){ return [...Array(7)].map((_,i)=>addDays(anchor,i)) }

// ===== 4. SVG 图表:周图(柱=完成率 + 折线=当天日程数,均按原计划日)=====
function weekSVG(schedules, days){
  const W=274, LINE_TOP=13, LINE_BOT=46, BAR_BOT=100, BAR_MAX=42
  const stats=days.map(ds=>dayStat(schedules,ds))
  const colW=W/7, cx=i=>colW*i+colW/2
  const maxN=Math.max(1,...stats.map(s=>s.total))
  const yN=n=>LINE_BOT-(LINE_BOT-LINE_TOP)*(n/maxN)
  const ti=stats.findIndex(s=>s.ds===TODAY)
  let o=''
  if(ti>=0) o+='<rect x="'+(colW*ti+2).toFixed(1)+'" y="1" width="'+(colW-4).toFixed(1)+'" height="106" rx="7" fill="#f2f7ff"/>'
  o+='<line x1="0" y1="'+LINE_BOT+'" x2="'+W+'" y2="'+LINE_BOT+'" stroke="#eef2f8"/>'
  o+='<line x1="0" y1="'+BAR_BOT+'" x2="'+W+'" y2="'+BAR_BOT+'" stroke="#eef2f8"/>'
  const pts=stats.map((s,i)=>({x:cx(i),y:yN(s.total)}))
  const line=pts.map((p,i)=>(i?'L':'M')+p.x.toFixed(1)+' '+p.y.toFixed(1)).join(' ')
  o+='<path d="'+line+' L'+pts[6].x.toFixed(1)+' '+LINE_BOT+' L'+pts[0].x.toFixed(1)+' '+LINE_BOT+' Z" fill="rgba(139,92,246,.10)"/>'
  o+='<path d="'+line+'" fill="none" stroke="#8b5cf6" stroke-width="1.6" stroke-linejoin="round" stroke-linecap="round"/>'
  stats.forEach((s,i)=>{
    const p=pts[i], on=s.ds===TODAY
    o+='<g><title>'+s.ds+' · 计划'+s.total+'项 · 完成'+s.done+' · 完成率'+(s.total?s.rate+'%':'—')+'</title>'
    o+='<circle cx="'+p.x.toFixed(1)+'" cy="'+p.y.toFixed(1)+'" r="2.2" fill="#fff" stroke="#8b5cf6" stroke-width="1.3"/>'
    if(s.total) o+='<text x="'+p.x.toFixed(1)+'" y="'+Math.max(p.y-5,9).toFixed(1)+'" text-anchor="middle" font-size="6.4" font-weight="700" fill="#8b5cf6">'+s.total+'</text>'
    const h=s.total?Math.max(6,Math.round(s.rate/100*BAR_MAX)):3
    const col=on?'#3b6fe0':(s.total?'#bfd3f7':'#e6eaf1')
    o+='<rect x="'+(colW*i+colW*0.28).toFixed(1)+'" y="'+(BAR_BOT-h)+'" width="'+(colW*0.44).toFixed(1)+'" height="'+h+'" rx="2" fill="'+col+'"/>'
    if(s.total) o+='<text x="'+cx(i).toFixed(1)+'" y="'+(BAR_BOT+11)+'" text-anchor="middle" font-size="6.4" fill="#7d8798">'+s.rate+'%</text>'
    o+='<text x="'+cx(i).toFixed(1)+'" y="'+(BAR_BOT+22)+'" text-anchor="middle" font-size="6.4" fill="'+(on?'#3b6fe0':'#aab2c4')+'">'+md(s.ds)+'</text></g>'
  })
  return o
}

// ===== 5. SVG 图表:环形饼图(分类分布)+折线(每日完成率)=====
function donutSVG(data, total){
  const R=37, C=2*Math.PI*R, acc=[0]
  const segs=data.map(d=>{
    const len=C*d.value/total, gap=Math.max(len-1.5,.5)
    const s='<circle cx="46" cy="46" r="'+R+'" fill="none" stroke="'+d.color+'" stroke-width="13" stroke-dasharray="'+gap+' '+(C-gap)+'" stroke-dashoffset="'+(-acc[0])+'" transform="rotate(-90 46 46)"/>'
    acc[0]+=len; return s
  }).join('')
  return '<svg viewBox="0 0 92 92" style="width:92px;height:92px"><circle cx="46" cy="46" r="'+R+'" fill="none" stroke="#f1f4f9" stroke-width="13"/>'+segs+
    '<text x="46" y="44" text-anchor="middle" font-size="16" font-weight="800" fill="#1b2130">'+total+'</text>'+
    '<text x="46" y="56" text-anchor="middle" font-size="7" fill="#8b95a7">条日程</text></svg>'
}
function lineSVG(pts){
  const W=300,H=96,pl=22,pr=6,pt=8,pb=16,iw=W-pl-pr,ih=H-pt-pb
  const X=i=>pts.length===1?pl+iw/2:pl+iw*i/(pts.length-1)
  const Y=v=>pt+ih*(1-v/100)
  const line=pts.map((p,i)=>(i?'L':'M')+X(i).toFixed(1)+' '+Y(p.rate).toFixed(1)).join(' ')
  const area=line+' L'+X(pts.length-1).toFixed(1)+' '+(pt+ih)+' L'+X(0).toFixed(1)+' '+(pt+ih)+' Z'
  let o=''
  ;[0,50,100].forEach(v=>{ o+='<line x1="'+pl+'" y1="'+Y(v)+'" x2="'+(W-pr)+'" y2="'+Y(v)+'" stroke="#eef2f8" stroke-width="1"/><text x="'+(pl-4)+'" y="'+(Y(v)+2.5)+'" text-anchor="end" font-size="6.5" fill="#a9b3c2">'+v+'</text>' })
  o+='<path d="'+area+'" fill="rgba(59,111,224,.10)"/><path d="'+line+'" fill="none" stroke="#3b6fe0" stroke-width="1.6"/>'
  pts.forEach((p,i)=>{ o+='<circle cx="'+X(i).toFixed(1)+'" cy="'+Y(p.rate).toFixed(1)+'" r="2.1" fill="#fff" stroke="#3b6fe0" stroke-width="1.4"><title>'+p.ds+' · '+p.done+'/'+p.total+' · '+p.rate+'%</title></circle>' })
  const idxs=pts.length<=2?pts.map((_,i)=>i):[0,Math.floor((pts.length-1)/2),pts.length-1]
  ;[...new Set(idxs)].forEach(i=>{ o+='<text x="'+X(i).toFixed(1)+'" y="'+(H-4)+'" text-anchor="'+(i===0?'start':i===pts.length-1?'end':'middle')+'" font-size="6.5" fill="#a9b3c2">'+md(pts[i].ds)+'</text>' })
  return '<svg viewBox="0 0 '+W+' '+H+'" style="width:100%;height:auto">'+o+'</svg>'
}

// ===== 6. 概览页:四段统计 + 导出按钮 =====
function Overview({ notes, schedules, projects, schCats, noteCats, addNote, addSch, toggleSch, exportJSON, goSearch }){
  const [weekAnchor, setWeekAnchor] = useState(mondayOf(TODAY))
  const [rStart, setRStart] = useState(addDays(TODAY,-29))
  const [rEnd, setREnd] = useState(TODAY)
  // 快速记:先写内容,点记下弹窗;支持记笔记/记日程两个放大标签
  const [quick,setQuick]=useState(''),[confirm,setConfirm]=useState('')
  const [qType,setQType]=useState('note')  // note | sch
  const qInit=firstEnabled(noteCats)
  const [qCat,setQCat]=useState(qInit?qInit.id:''),[qSub,setQSub]=useState(firstSub(qInit)),[qDate,setQDate]=useState(TODAY)
  function pickQType(t){ setQType(t); const cs=t==='note'?noteCats:schCats; const c=firstEnabled(cs); setQCat(c?c.id:''); setQSub(firstSub(c)) }
  function pickQCat(id){ const cs=qType==='note'?noteCats:schCats; setQCat(id); setQSub(subNames(catOf(cs,id))[0]||'') }
  function openConfirm(){ if(!quick.trim())return; setConfirm(quick.trim()); setQuick('') }
  function confirmAdd(){
    if(qType==='note') addNote({id:String(Date.now()),title:confirm,content:'',cat:qCat,sub:qSub,createdAt:new Date().toISOString()})
    else addSch({id:String(Date.now()),title:confirm,plan:qDate+'T09:00',done:false,doneAt:null,cat:qCat,sub:qSub,fromProject:null})
    setConfirm('')
  }
  const todayList=schedules.filter(s=>effDate(s)===TODAY)
  const doneToday=todayList.filter(s=>s.done).length
  const rate=todayList.length?Math.round(doneToday/todayList.length*100):0
  const running=projects.filter(p=>p.steps.length&&!p.steps.every(s=>s.done)).length
  const days=weekDays(weekAnchor)

  // 时段分析:日期范围驱动的饼图 + 折线
  const nDays=Math.max(1,daysBetween(rStart,rEnd)+1)
  const inR=s=>{ const d=s.plan.slice(0,10); return d>=rStart&&d<=rEnd }
  const listR=schedules.filter(inR)
  const cnt={}; listR.forEach(s=>{ cnt[s.cat]=(cnt[s.cat]||0)+1 })
  const pie=Object.keys(cnt).map(c=>({label:catName(schCats,c),value:cnt[c],color:catColor(schCats,c)})).sort((a,b)=>b.value-a.value)
  const pieTotal=pie.reduce((a,b)=>a+b.value,0)
  const trend=[]
  for(let i=0;i<nDays;i++){ const ds=addDays(rStart,i); trend.push(dayStat(schedules,ds)) }

  return (
    <div style={S.page}>
      <div style={{display:'flex', justifyContent:'space-between', alignItems:'center'}}>
        <h2>概览</h2>
        <button onClick={exportJSON} style={S.btnMini}>↓ 导出备份</button>
      </div>
      <div style={S.card}>
        <div style={{display:'flex', justifyContent:'space-between', alignItems:'center', marginBottom:6}}>
          <span style={{fontWeight:600}}>⚡ 快速记</span>
          <button onClick={goSearch} title="搜索笔记和日程" style={{border:0, background:'#eef1f6', borderRadius:8, width:32, height:32, fontSize:16, cursor:'pointer', lineHeight:'32px'}}>🔍</button>
        </div>
        <div style={{display:'flex', gap:8}}>
          <input value={quick} onChange={e=>setQuick(e.target.value)} onKeyDown={e=>{if(e.key==='Enter')openConfirm()}} placeholder="写一句，笔记或日程都行" style={{...S.input, flex:1, marginBottom:0}}/>
          <button onClick={openConfirm} style={S.btnPrimary}>记下</button>
        </div>
      </div>
      {confirm && <div style={S.mask} onClick={()=>setConfirm('')}>
        <div style={S.modal} onClick={e=>e.stopPropagation()}>
          <div style={{fontWeight:600, marginBottom:10}}>记一笔 · 选类型和分类</div>
          <div style={{background:'#f6f8fb', borderRadius:8, padding:10, fontSize:14, marginBottom:12, whiteSpace:'pre-wrap', wordBreak:'break-word'}}>{confirm}</div>
          <div style={{display:'flex', gap:8, marginBottom:12}}>
            <button onClick={()=>pickQType('note')} style={qType==='note'?S.bigTabOn:S.bigTab}>📝 记笔记</button>
            <button onClick={()=>pickQType('sch')} style={qType==='sch'?S.bigTabOn:S.bigTab}>📅 记日程</button>
          </div>
          <div style={{display:'flex', gap:8, marginBottom:12}}>
            <select value={qCat} onChange={e=>pickQCat(e.target.value)} style={{...S.sel, flex:1}}>{catChoices(qType==='note'?noteCats:schCats,qCat).filter(c=>c.enabled).map(c=><option key={c.id} value={c.id}>{c.name}</option>)}</select>
            <select value={qSub} onChange={e=>setQSub(e.target.value)} style={{...S.sel, flex:1}}>{withCurrent(subNames(catOf(qType==='note'?noteCats:schCats,qCat)),qSub).map(x=><option key={x} value={x}>{x}</option>)}</select>
          </div>
          {qType==='sch'&&<div style={{marginBottom:12}}><span style={{fontSize:12, color:'#888'}}>日期</span><input type="date" value={qDate} onChange={e=>setQDate(e.target.value)} style={{...S.input, marginBottom:0}}/></div>}
          <div style={{display:'flex', gap:8, justifyContent:'flex-end'}}>
            <button onClick={()=>setConfirm('')} style={{...S.tag, color:'#4a5568'}}>取消</button>
            <button onClick={confirmAdd} style={S.btnPrimary}>确定</button>
          </div>
        </div>
      </div>}
      <div style={S.kpiRow}>
        <div style={S.kpi}><b style={S.kpiNum}>{doneToday}<small>/{todayList.length}</small></b><span style={S.kpiLabel}>今日完成</span></div>
        <div style={S.kpi}><b style={S.kpiNum}>{notes.length}</b><span style={S.kpiLabel}>笔记数</span></div>
        <div style={S.kpi}><b style={S.kpiNum}>{running}</b><span style={S.kpiLabel}>进行中项目</span></div>
      </div>
      <div style={S.card}>
        <div style={{fontWeight:600, marginBottom:6}}>今日待办 · 完成率 {rate}%</div>
        {todayList.length===0&&<div style={S.muted}>今天没有待办</div>}
        <div style={{maxHeight:240, overflowY:'auto'}}>
          {todayList.filter(s=>!isOverdue(s)).map(s=> <div key={s.id} style={{display:'flex', gap:8, padding:'5px 0', alignItems:'flex-start'}}>
            <input type="checkbox" checked={s.done} onChange={()=>toggleSch(s.id)} style={{marginTop:3}}/>
            <div style={{textDecoration:s.done?'line-through':'none'}}>{s.title}</div></div>)}
          {todayList.some(isOverdue) && <div style={{fontSize:11, color:'#c02a2a', margin:'8px 0 2px', fontWeight:600}}>—— 顺延 · 原计划在今天之前 ——</div>}
          {todayList.filter(isOverdue).map(s=> <div key={s.id} style={{display:'flex', gap:8, padding:'5px 0', alignItems:'flex-start'}}>
            <input type="checkbox" checked={s.done} onChange={()=>toggleSch(s.id)} style={{marginTop:3}}/>
            <div><div style={{textDecoration:s.done?'line-through':'none', color:'#c02a2a'}}>{s.title}</div>
            <div style={{fontSize:11, color:'#c02a2a'}}>原计划 {s.plan.slice(5,10)}</div></div></div>)}
        </div>
      </div>
      <div style={S.card}>
        <div style={{display:'flex', justifyContent:'space-between', alignItems:'center', marginBottom:6}}>
          <b>本周完成度</b>
          <span style={{display:'flex', gap:4, alignItems:'center'}}>
            <button onClick={()=>setWeekAnchor(addDays(weekAnchor,-7))} style={S.btnGhost}>‹</button>
            <span style={{fontSize:11, color:'#888'}}>{md(days[0])}-{md(days[6])}</span>
            <button onClick={()=>setWeekAnchor(addDays(weekAnchor,7))} style={S.btnGhost}>›</button>
            <button onClick={()=>setWeekAnchor(mondayOf(TODAY))} style={S.btnMini}>本周</button>
          </span>
        </div>
        <svg viewBox="0 0 274 124" style={{width:'100%', height:'auto'}} dangerouslySetInnerHTML={{__html:weekSVG(schedules,days)}} />
        <div style={{fontSize:11, color:'#888', marginTop:4}}>紫线=当天日程数　蓝柱=完成率　均按原计划日，折线不含顺延</div>
      </div>
      <div style={S.card}>
        <div style={{fontWeight:600, marginBottom:6}}>时段分析 · 共 {nDays} 天</div>
        <div style={{display:'flex', gap:8, alignItems:'center', marginBottom:8}}>
          <input type="date" value={rStart} onChange={e=>setRStart(e.target.value)} style={S.sel}/>
          <span>至</span><input type="date" value={rEnd} onChange={e=>setREnd(e.target.value)} style={S.sel}/>
        </div>
        {pieTotal>0 ? <div style={{display:'flex', gap:10, alignItems:'center'}}>
          <div dangerouslySetInnerHTML={{__html:donutSVG(pie,pieTotal)}}/>
          <div style={{flex:1}}>{pie.map(d=><div key={d.label} style={{display:'flex', gap:6, alignItems:'center', fontSize:11, marginBottom:3}}>
            <span style={{width:8, height:8, borderRadius:'50%', background:d.color, flex:'none'}}/>
            <span style={{flex:1}}>{d.label}</span><span style={{color:'#888'}}>{d.value} · {Math.round(d.value/pieTotal*100)}%</span></div>)}</div>
        </div> : <div style={S.muted}>这个时段没有日程</div>}
        <div style={{fontSize:12, color:'#888', margin:'10px 0 4px'}}>每日完成率</div>
        {trend.length>0 ? <div dangerouslySetInnerHTML={{__html:lineSVG(trend)}}/> : <div style={S.muted}>没有可统计的任务</div>}
      </div>
    </div>
  )
}

// ===== 7. 笔记页(D10 沿用)=====
function Notes({ notes, noteCats, addNote, updateNote, delNote }){
  const [showForm,setShowForm]=useState(false),[editId,setEditId]=useState(null),[content,setContent]=useState('')
  const nInit=firstEnabled(noteCats)
  const [cat,setCat]=useState(nInit?nInit.id:''),[sub,setSub]=useState(firstSub(nInit))
  const [fCat,setFCat]=useState('all'),[fSub,setFSub]=useState('all'),[fTime,setFTime]=useState('all')
  function pickCat(id){ setCat(id); setSub(firstSub(catOf(noteCats,id))) }
  function openNew(){ setEditId(null); setContent(''); const c=firstEnabled(noteCats); setCat(c?c.id:''); setSub(firstSub(c)); setShowForm(true) }
  function openEdit(n){ setEditId(n.id); setContent(n.title+(n.content?'\n'+n.content:'')); setCat(n.cat); setSub(n.sub); setShowForm(true) }
  function submit(){
    if(!content.trim()){alert('先写点内容');return}
    const lines=content.trim().split('\n'), title=lines[0].slice(0,40), rest=lines.slice(1).join('\n')
    if(editId) updateNote(editId,{title,content:rest,cat,sub})
    else addNote({id:String(Date.now()),title,content:rest,cat,sub,createdAt:new Date().toISOString()})
    setShowForm(false); setEditId(null)
  }
  function fmtTime(iso){const d=new Date(iso);return (d.getMonth()+1)+'/'+d.getDate()+' '+pad(d.getHours())+':'+pad(d.getMinutes())}
  function inTime(iso){
    const d=iso.slice(0,10)
    if(fTime==='all')return true
    if(fTime==='today')return d===TODAY
    if(fTime==='week'){const m=mondayOf(TODAY);return d>=m&&d<=addDays(m,6)}
    if(fTime==='month')return d.slice(0,7)===TODAY.slice(0,7)
    return true
  }
  const list=notes.filter(n=>(fCat==='all'||n.cat===fCat)&&(fSub==='all'||n.sub===fSub)&&inTime(n.createdAt))
  return <div style={S.page}>
    <div style={{display:'flex',justifyContent:'space-between',alignItems:'center',marginBottom:12}}><h2>笔记</h2><button onClick={openNew} style={S.btnPrimary}>＋ 新建</button></div>
    <div style={S.card}>
      <div style={{fontSize:11,color:'#888',marginBottom:6}}>大类（左右滑动）</div>
      <div style={{display:'flex',gap:6,overflowX:'auto',paddingBottom:4}}>
        <button onClick={()=>{setFCat('all');setFSub('all')}} style={{...S.tag,flex:'none'}}>全部</button>
        {noteCats.filter(c=>c.enabled).map(c=><button key={c.id} onClick={()=>{setFCat(c.id);setFSub('all')}} style={{...(fCat===c.id?S.tagOn:S.tag),flex:'none'}}>{c.name}</button>)}</div>
      {fCat!=='all'&&<><div style={{fontSize:11,color:'#888',margin:'8px 0 6px'}}>小类（左右滑动）</div>
      <div style={{display:'flex',gap:6,overflowX:'auto',paddingBottom:4}}>{subNames(catOf(noteCats,fCat)).map(x=><button key={x} onClick={()=>setFSub(x)} style={{...(fSub===x?S.tagOn:S.tag),flex:'none'}}>{x}</button>)}</div></>}
      <div style={{marginTop:10}}><select value={fTime} onChange={e=>setFTime(e.target.value)} style={S.sel}><option value="all">时间：全部</option><option value="today">今天</option><option value="week">本周</option><option value="month">本月</option></select></div>
    </div>
    {showForm&&<div style={S.mask} onClick={()=>setShowForm(false)}>
      <div style={S.modal} onClick={e=>e.stopPropagation()}>
        <div style={{fontWeight:600,marginBottom:10}}>{editId?'编辑笔记':'新建笔记'}</div>
        <textarea value={content} onChange={e=>setContent(e.target.value)} placeholder="想到什么就写什么（第一行会自动当标题）" rows={4} style={S.input}/>
        <div style={{display:'flex',gap:8,margin:'8px 0'}}><select value={cat} onChange={e=>pickCat(e.target.value)} style={{...S.input,marginBottom:0}}>{catChoices(noteCats,cat).map(c=><option key={c.id} value={c.id}>{c.name}</option>)}</select>
          <select value={sub} onChange={e=>setSub(e.target.value)} style={{...S.input,marginBottom:0}}>{withCurrent(subNames(catOf(noteCats,cat)),sub).map(x=><option key={x} value={x}>{x}</option>)}</select></div>
        <div style={{display:'flex',gap:8,justifyContent:'flex-end'}}><button onClick={()=>setShowForm(false)} style={{...S.tag,color:'#4a5568'}}>取消</button><button onClick={submit} style={S.btnPrimary}>保存</button></div>
      </div></div>}
    {list.length===0&&<div style={S.card}>还没有符合条件的笔记</div>}
    {list.map(n=><div key={n.id} style={S.card}><div style={{display:'flex',justifyContent:'space-between',alignItems:'center'}}><b>{n.title}</b><span style={{display:'flex',gap:4,alignItems:'center'}}><button onClick={()=>openEdit(n)} title="编辑" aria-label="编辑" style={S.btnIcon}>✏️</button><button onClick={()=>delNote(n.id)} style={S.btnDel}>删</button></span></div>
      <div style={{fontSize:12,color:'#888',margin:'4px 0'}}>{catName(noteCats,n.cat)} · {n.sub} · {fmtTime(n.createdAt)}</div>{n.content&&<div style={{whiteSpace:'pre-wrap'}}>{n.content}</div>}</div>)}
  </div>
}

// ===== 8. 日程页(D10 沿用)=====
function Schedule({ schedules, schCats, addSch, updateSch, toggleSch }){
  const sInit=firstEnabled(schCats)
  const [showForm,setShowForm]=useState(false),[editId,setEditId]=useState(null),[title,setTitle]=useState(''),[cat,setCat]=useState(sInit?sInit.id:''),[sub,setSub]=useState(firstSub(sInit))
  const [date,setDate]=useState(TODAY),[time,setTime]=useState('09:00')
  const [fCat,setFCat]=useState('all'),[fSub,setFSub]=useState('all'),[range,setRange]=useState('all'),[status,setStatus]=useState('all')
  const [selDay,setSelDay]=useState(TODAY),[calMonth,setCalMonth]=useState(TODAY.slice(0,7))
  function pickCat(id){setCat(id);setSub(firstSub(catOf(schCats,id)))}
  function shiftMonth(n){ const [y,m]=calMonth.split('-').map(Number),d=new Date(y,m-1+n,1); setCalMonth(d.getFullYear()+'-'+pad(d.getMonth()+1)) }
  function calCells(){ const [y,m]=calMonth.split('-').map(Number),lead=new Date(y,m-1,1).getDay(),days=new Date(y,m,0).getDate(),cells=[]; for(let i=0;i<lead;i++)cells.push(null); for(let d=1;d<=days;d++)cells.push(y+'-'+pad(m)+'-'+pad(d)); return cells }
  function dayCount(ds){ const l=schedules.filter(s=>s.plan.slice(0,10)===ds); return {done:l.filter(s=>s.done).length, todo:l.filter(s=>!s.done).length} }
  function openNew(){ setEditId(null); setTitle(''); const c=firstEnabled(schCats); setCat(c?c.id:''); setSub(firstSub(c)); setDate(TODAY); setTime('09:00'); setShowForm(true) }
  function openEdit(s){ setEditId(s.id); setTitle(s.title); setCat(s.cat); setSub(s.sub); setDate(s.plan.slice(0,10)); setTime(s.plan.slice(11,16)); setShowForm(true) }
  function submit(){
    if(!title.trim()){alert('先写待办');return}
    if(editId) updateSch(editId,{title:title.trim(),plan:date+'T'+time,cat,sub})
    else addSch({id:String(Date.now()),title:title.trim(),plan:date+'T'+time,done:false,doneAt:null,cat,sub,fromProject:null})
    setShowForm(false); setEditId(null)
  }
  function visible(){return schedules.filter(s=>{
    if(fCat!=='all'&&s.cat!==fCat)return false; if(fSub!=='all'&&s.sub!==fSub)return false
    if(status==='done'&&!s.done)return false; if(status==='overdue'&&!isOverdue(s))return false
    const d=s.plan.slice(0,10)
    if(range==='today')return d===TODAY
    if(range==='week'){const m=mondayOf(TODAY);return d>=m&&d<=addDays(m,6)}
    if(range==='month')return d.slice(0,7)===TODAY.slice(0,7)
    return range==='all'?d===selDay:true
  })}
  return <div style={S.page}>
    <div style={{display:'flex',justifyContent:'space-between',alignItems:'center',marginBottom:12}}><h2>日程</h2><button onClick={openNew} style={S.btnPrimary}>＋ 新建</button></div>
    {showForm&&<div style={S.mask} onClick={()=>setShowForm(false)}>
      <div style={S.modal} onClick={e=>e.stopPropagation()}>
        <div style={{fontWeight:600,marginBottom:10}}>{editId?'编辑日程':'新建日程'}</div>
        <input value={title} onChange={e=>setTitle(e.target.value)} placeholder="待办事项" style={S.input}/>
        <div style={{display:'flex',gap:8}}><select value={cat} onChange={e=>pickCat(e.target.value)} style={{...S.input,marginBottom:0}}>{catChoices(schCats,cat).map(c=><option key={c.id} value={c.id}>{c.name}</option>)}</select>
          <select value={sub} onChange={e=>setSub(e.target.value)} style={{...S.input,marginBottom:0}}>{withCurrent(subNames(catOf(schCats,cat)),sub).map(x=><option key={x} value={x}>{x}</option>)}</select></div>
        <div style={{display:'flex',gap:8,marginTop:8}}><input type="date" value={date} onChange={e=>setDate(e.target.value)} style={{...S.input,marginBottom:0,flex:1}}/><input type="time" value={time} onChange={e=>setTime(e.target.value)} style={{...S.input,marginBottom:0,flex:1}}/></div>
        <div style={{display:'flex',gap:8,justifyContent:'flex-end',marginTop:12}}><button onClick={()=>setShowForm(false)} style={{...S.tag,color:'#4a5568'}}>取消</button><button onClick={submit} style={S.btnPrimary}>保存</button></div>
      </div></div>}
    <div style={S.card}><div style={{display:'flex',gap:6,flexWrap:'wrap',marginBottom:8}}>
      <button onClick={()=>{setFCat('all');setFSub('all')}} style={fCat==='all'?S.tagOn:S.tag}>全部</button>
      {schCats.filter(c=>c.enabled).map(c=><button key={c.id} onClick={()=>{setFCat(c.id);setFSub('all')}} style={fCat===c.id?S.tagOn:S.tag}>{c.name}</button>)}</div>
      <div style={{display:'flex',gap:8,flexWrap:'wrap'}}><select value={range} onChange={e=>setRange(e.target.value)} style={S.sel}><option value="all">跟随日历</option><option value="today">今天</option><option value="week">本周</option><option value="month">本月</option></select>
        <select value={status} onChange={e=>setStatus(e.target.value)} style={S.sel}><option value="all">全部状态</option><option value="done">已完成</option><option value="overdue">逾期</option></select></div></div>
    <div style={S.card}>
      <div style={{display:'flex',justifyContent:'space-between',alignItems:'center',marginBottom:8}}>
        <button onClick={()=>shiftMonth(-1)} style={S.btnGhost}>‹</button>
        <b style={{fontSize:15}}>{calMonth.replace('-',' 年 ')} 月</b>
        <button onClick={()=>shiftMonth(1)} style={S.btnGhost}>›</button></div>
      <div style={{display:'grid',gridTemplateColumns:'repeat(7,1fr)',textAlign:'center',fontSize:11,color:'#888'}}>
        {['日','一','二','三','四','五','六'].map(w=><div key={w}>{w}</div>)}</div>
      <div style={{display:'grid',gridTemplateColumns:'repeat(7,1fr)',gap:2}}>
        {calCells().map((ds,i)=>{
          if(!ds)return <div key={i}></div>
          const c=dayCount(ds),on=ds===selDay
          return <div key={i} onClick={()=>setSelDay(ds)} style={{...S.calCell,background:on?'#e8effc':'#fff',border:on?'2px solid #3b6fe0':'1px solid #eef1f6'}}>
            <div style={{fontSize:15,fontWeight:on?700:500}}>{Number(ds.slice(8))}</div>
            <div style={{fontSize:10,whiteSpace:'nowrap'}}>{c.done>0&&<span style={{color:'#16a34a'}}>●{c.done} </span>}{c.todo>0&&<span style={{color:'#e24b4a'}}>●{c.todo}</span>}</div></div>
        })}</div>
      <div style={{fontSize:11,color:'#888',marginTop:6}}>绿圈=完成　红圈=未完成（按原计划日）</div></div>
    <div style={S.card}><div style={{fontWeight:600,marginBottom:6}}>{selDay} · 筛选结果（{visible().length} 条）</div>
      {visible().length===0&&<div style={S.muted}>没有符合条件的日程</div>}
      {visible().map(s=><div key={s.id} style={{display:'flex',gap:8,padding:'6px 0',borderBottom:'1px solid #f0f2f5',alignItems:'center'}}>
        <input type="checkbox" checked={s.done} onChange={()=>toggleSch(s.id)}/><span style={{flex:1,textDecoration:s.done?'line-through':'none'}}>{s.title}</span>
        {isOverdue(s)&&<span style={S.carryTag}>逾期</span>}<span style={{fontSize:11,color:'#888'}}>{fmt(s.plan)}</span>
        <button onClick={()=>openEdit(s)} title="编辑" aria-label="编辑" style={S.btnIcon}>✏️</button></div>)}</div>
  </div>
}

// ===== 9. 项目页(支持改项目名/改步骤/改排期)=====
function Projects({ projects, addPrj, updatePrj, planStep, editStep, toggleStep }){
  const [showForm,setShowForm]=useState(false),[title,setTitle]=useState(''),[stepsText,setStepsText]=useState('')
  const [stepDates,setStepDates]=useState({})  // 每个步骤打算排到哪天，key=步骤id
  const [editPrj,setEditPrj]=useState(null),[prjName,setPrjName]=useState('')  // 改项目名弹窗
  const [editStepInfo,setEditStepInfo]=useState(null),[stepTitle,setStepTitle]=useState(''),[stepDate,setStepDate]=useState(TODAY)  // 改步骤弹窗
  function setStepDateOf(sid,d){ setStepDates({...stepDates,[sid]:d}) }
  function submit(){if(!title.trim()){alert('先写项目名');return}const steps=stepsText.split('\n').map(x=>x.trim()).filter(Boolean).map(t=>({id:String(Date.now())+'-'+Math.random().toString(36).slice(2,6),title:t,done:false,plan:null}));if(!steps.length){alert('至少一个步骤');return}addPrj({id:String(Date.now()),title:title.trim(),steps,createdAt:new Date().toISOString()});setTitle('');setStepsText('');setShowForm(false)}
  function openEditPrj(p){ setEditPrj(p.id); setPrjName(p.title) }
  function savePrjName(){ if(!prjName.trim()){alert('项目名不能为空');return} updatePrj(editPrj,{title:prjName.trim()}); setEditPrj(null) }
  function openEditStep(p,st){ setEditStepInfo({pid:p.id,sid:st.id,planned:!!st.plan}); setStepTitle(st.title); setStepDate(st.plan?st.plan.slice(0,10):TODAY) }
  function saveStep(){
    if(!stepTitle.trim()){alert('步骤名不能为空');return}
    const patch={title:stepTitle.trim()}
    if(editStepInfo.planned) patch.plan=stepDate+'T09:00'
    editStep(editStepInfo.pid,editStepInfo.sid,patch)
    setEditStepInfo(null)
  }
  return <div style={S.page}>
    <div style={{display:'flex',justifyContent:'space-between',alignItems:'center',marginBottom:12}}><h2>项目</h2><button onClick={()=>setShowForm(!showForm)} style={S.btnPrimary}>＋ 新建</button></div>
    {showForm&&<div style={S.card}><input value={title} onChange={e=>setTitle(e.target.value)} placeholder="项目名" style={S.input}/><textarea value={stepsText} onChange={e=>setStepsText(e.target.value)} rows={4} placeholder={'一行一步：\n买域名\n写首页'} style={S.input}/><button onClick={submit} style={S.btnPrimary}>保存项目</button></div>}
    {projects.length===0&&<div style={S.card}>还没有项目</div>}
    {projects.map(p=>{const total=p.steps.length,done=p.steps.filter(x=>x.done).length,pct=total?Math.round(done/total*100):0
      return <div key={p.id} style={S.card}><div style={{display:'flex',justifyContent:'space-between',alignItems:'center'}}><span style={{display:'flex',alignItems:'center',gap:4}}><b>{p.title}</b> <button onClick={()=>openEditPrj(p)} title="编辑项目名" aria-label="编辑项目名" style={S.btnIcon}>✏️</button></span><span style={{fontSize:12,color:'#3b6fe0'}}>{done}/{total} · {pct}%</span></div>
        <div style={S.bar}><i style={{display:'block',height:'100%',background:'#16a34a',width:pct+'%'}}/></div>
        <div style={{marginTop:8}}>{p.steps.map(st=><div key={st.id} style={{display:'flex',gap:8,alignItems:'center',padding:'5px 0',borderBottom:'1px solid #f5f6f8'}}>
          <input type="checkbox" checked={st.done} onChange={()=>toggleStep(p.id,st.id)}/><span style={{flex:1,textDecoration:st.done?'line-through':'none'}}>{st.title}</span>
          {st.plan?<span style={{fontSize:11,color:'#16a34a'}}>已排 {fmt(st.plan)}</span>:<>
            <input type="date" value={stepDates[st.id]||TODAY} onChange={e=>setStepDateOf(st.id,e.target.value)} style={{...S.sel,fontSize:11,padding:'4px 6px'}}/>
            <button onClick={()=>planStep(p.id,st.id,stepDates[st.id]||TODAY)} style={S.btnMini}>排入日程</button></>}
          <button onClick={()=>openEditStep(p,st)} title="编辑步骤" aria-label="编辑步骤" style={S.btnIcon}>✏️</button></div>)}</div></div>
    })}
    {editPrj&&<div style={S.mask} onClick={()=>setEditPrj(null)}><div style={S.modal} onClick={e=>e.stopPropagation()}>
      <div style={{fontWeight:600,marginBottom:10}}>改项目名</div>
      <input value={prjName} onChange={e=>setPrjName(e.target.value)} placeholder="项目名" style={S.input}/>
      <div style={{display:'flex',gap:8,justifyContent:'flex-end'}}><button onClick={()=>setEditPrj(null)} style={{...S.tag,color:'#4a5568'}}>取消</button><button onClick={savePrjName} style={S.btnPrimary}>保存</button></div>
    </div></div>}
    {editStepInfo&&<div style={S.mask} onClick={()=>setEditStepInfo(null)}><div style={S.modal} onClick={e=>e.stopPropagation()}>
      <div style={{fontWeight:600,marginBottom:10}}>改步骤</div>
      <input value={stepTitle} onChange={e=>setStepTitle(e.target.value)} placeholder="步骤名" style={S.input}/>
      {editStepInfo.planned&&<div style={{marginBottom:8}}><span style={{fontSize:12,color:'#888'}}>排期日期（会同步改对应日程）</span><input type="date" value={stepDate} onChange={e=>setStepDate(e.target.value)} style={{...S.input,marginBottom:0}}/></div>}
      <div style={{display:'flex',gap:8,justifyContent:'flex-end'}}><button onClick={()=>setEditStepInfo(null)} style={{...S.tag,color:'#4a5568'}}>取消</button><button onClick={saveStep} style={S.btnPrimary}>保存</button></div>
    </div></div>}
  </div>
}

// ===== 9.5 搜索页(D10 沿用):关键词搜笔记内容/日程标题 + 四条件筛 =====
function SearchAll({ notes, schedules, noteCats, schCats, toggleSch, goBack }){
  const [tab,setTab]=useState('note')  // note | sch
  const [kw,setKw]=useState('')
  const [fCat,setFCat]=useState('all'),[fSub,setFSub]=useState('all')
  const [range,setRange]=useState('all'),[status,setStatus]=useState('all')
  const [cStart,setCStart]=useState(TODAY),[cEnd,setCEnd]=useState(addDays(TODAY,7))
  const cats=tab==='note'?noteCats:schCats
  const q=kw.trim().toLowerCase()
  function match(text){ return !q||String(text).toLowerCase().includes(q) }
  const noteHits=notes.filter(n=>
    (fCat==='all'||n.cat===fCat)&&(fSub==='all'||n.sub===fSub)&&
    inRangeDate(n.createdAt,range,cStart,cEnd)&&(match(n.title)||match(n.content)))
  const schHits=schedules.filter(s=>
    (fCat==='all'||s.cat===fCat)&&(fSub==='all'||s.sub===fSub)&&
    inRangeDate(s.plan,range,cStart,cEnd)&&
    (status==='all'||(status==='done'&&s.done)||(status==='overdue'&&isOverdue(s)))&&
    match(s.title))
  const hits=tab==='note'?noteHits:schHits
  return <div style={S.page}>
    <div style={{display:'flex', justifyContent:'space-between', alignItems:'center', marginBottom:12}}>
      <h2>搜索</h2>
      <button onClick={goBack} style={S.btnMini}>← 返回概览</button>
    </div>
    <div style={S.card}>
      <div style={{display:'flex',gap:6,marginBottom:8}}>
        <button onClick={()=>{setTab('note');setFCat('all');setFSub('all')}} style={tab==='note'?S.tagOn:S.tag}>搜笔记</button>
        <button onClick={()=>{setTab('sch');setFCat('all');setFSub('all')}} style={tab==='sch'?S.tagOn:S.tag}>搜日程</button></div>
      <input value={kw} onChange={e=>setKw(e.target.value)} placeholder="🔍 输入关键词（标题/内容）" style={S.input}/>
      <div style={{display:'flex',gap:8,flexWrap:'wrap'}}>
        <select value={fCat} onChange={e=>{setFCat(e.target.value);setFSub('all')}} style={S.sel}>
          <option value="all">大类：全部</option>{cats.filter(c=>c.enabled).map(c=><option key={c.id} value={c.id}>{c.name}</option>)}</select>
        <select value={fSub} onChange={e=>setFSub(e.target.value)} style={S.sel}>
          <option value="all">子类：全部</option>{fCat!=='all'&&subNames(catOf(cats,fCat)).map(x=><option key={x} value={x}>{x}</option>)}</select></div>
      <div style={{display:'flex',gap:8,flexWrap:'wrap',marginTop:8}}>
        <select value={range} onChange={e=>setRange(e.target.value)} style={S.sel}>
          <option value="all">时间段：不限</option><option value="today">今天</option>
          <option value="week">本周（周一~周日）</option><option value="month">本月</option><option value="custom">自定义起止</option></select>
        {tab==='sch'&&<select value={status} onChange={e=>setStatus(e.target.value)} style={S.sel}>
          <option value="all">状态：全部</option><option value="done">已完成</option><option value="overdue">逾期</option></select>}</div>
      {range==='custom'&&<div style={{display:'flex',gap:8,alignItems:'center',marginTop:8}}>
        <input type="date" value={cStart} onChange={e=>setCStart(e.target.value)} style={S.sel}/>
        <span>至</span><input type="date" value={cEnd} onChange={e=>setCEnd(e.target.value)} style={S.sel}/></div>}
    </div>
    <div style={{fontWeight:600,margin:'10px 2px'}}>命中 {hits.length} 条</div>
    {hits.length===0&&<div style={S.card}>没有命中，换个关键词或放宽筛选试试</div>}
    {tab==='note'?hits.map(n=><div key={n.id} style={S.card}>
      <b>{n.title}</b><div style={{fontSize:12,color:'#888',margin:'4px 0'}}>{catName(noteCats,n.cat)} · {n.sub}</div>
      {n.content&&<div style={{whiteSpace:'pre-wrap'}}>{n.content}</div>}</div>)
      :hits.map(s=><div key={s.id} style={S.card}>
        <div style={{display:'flex',gap:8,alignItems:'center'}}>
          <input type="checkbox" checked={s.done} onChange={()=>toggleSch(s.id)}/>
          <span style={{flex:1,textDecoration:s.done?'line-through':'none'}}>{s.title}</span></div>
        <div style={{fontSize:12,color:'#888'}}>{catName(schCats,s.cat)} · {s.sub} · {fmt(s.plan)}</div></div>)}
  </div>
}

// ===== 10. 我的：分类设置（改名/换色/启停/增删大类与子类）+ 备份说明 =====
function CatSettings({ kind, cats, onSave }){
  const label=kind==='note'?'笔记':'日程'
  const [draft,setDraft]=useState(()=>JSON.parse(JSON.stringify(cats)))
  const [sel,setSel]=useState(cats[0]?cats[0].id:'')
  const [newCat,setNewCat]=useState(''),[newSub,setNewSub]=useState('')
  function patchCat(id,patch){ setDraft(draft.map(c=>c.id===id?{...c,...patch}:c)) }
  function patchSub(cid,sid,patch){ setDraft(draft.map(c=>c.id===cid?{...c,subs:c.subs.map(s=>s.id===sid?{...s,...patch}:s)}:c)) }
  function delCat(id){
    const c=catOf(draft,id)
    if(!confirm('删除大类「'+(c?c.name:'')+'」？已记在该大类下的条目会显示为「未分类」。')) return
    const next=draft.filter(c=>c.id!==id); setDraft(next)
    if(sel===id) setSel(next[0]?next[0].id:'')
  }
  function delSub(cid,sid){
    const c=catOf(draft,cid), s=c?c.subs.find(x=>x.id===sid):null
    if(!confirm('删除子类「'+(s?s.name:'')+'」？已记在该子类下的条目仍保留，但筛选中不再出现。')) return
    setDraft(draft.map(c=>c.id===cid?{...c,subs:c.subs.filter(s=>s.id!==sid)}:c))
  }
  function addCat(){
    const name=newCat.trim(); if(!name){ alert('先输入新大类名'); return }
    const id='c'+Date.now()+Math.random().toString(36).slice(2,5)
    setDraft([...draft,{id,name,color:COLORS[draft.length%COLORS.length],enabled:true,subs:[]}])
    setSel(id); setNewCat('')
  }
  function addSub(cid){
    const name=newSub.trim(); if(!name){ alert('先输入新子类名'); return }
    const c=catOf(draft,cid)
    if(c&&c.subs.some(s=>s.name.trim()===name)){ alert('这个子类名已存在'); return }
    const id='s'+Date.now()+Math.random().toString(36).slice(2,5)
    setDraft(draft.map(c=>c.id===cid?{...c,subs:[...c.subs,{id,name,enabled:true}]}:c))
    setNewSub('')
  }
  function save(){
    const clean=draft.map(c=>({...c,name:c.name.trim(),subs:c.subs.map(s=>({...s,name:s.name.trim()}))}))
    for(const c of clean){
      if(!c.name){ alert('大类名不能为空'); return }
      const names=c.subs.map(s=>s.name)
      if(names.some(x=>!x)){ alert('子类名不能为空'); return }
      if(new Set(names).size!==names.length){ alert('「'+c.name+'」下有重名的子类，请改一下'); return }
    }
    if(!clean.some(c=>c.enabled)){ alert('至少保留一个启用的大类'); return }
    // 找出被改名的子类：按 id 对上旧名字，保存时同步改已有条目（条目里存的是子类名）
    const oldNames={}; cats.forEach(c=>c.subs.forEach(s=>{ oldNames[c.id+'/'+s.id]=s.name }))
    const renames=[]
    clean.forEach(c=>c.subs.forEach(s=>{ const k=c.id+'/'+s.id, old=oldNames[k]; if(old!==undefined&&old!==s.name) renames.push({catId:c.id,oldName:old,newName:s.name}) }))
    onSave(clean, renames)
    alert(label+'分类已保存')
  }
  const cur=catOf(draft,sel)
  return <div style={S.card}>
    <div style={{fontWeight:600, marginBottom:4}}>{label}分类</div>
    <div style={{fontSize:12, color:'#888', marginBottom:8}}>点大类切换；改名、换色、启停、增删都在这里改，最后点「保存{label}分类」生效</div>
    <div style={{display:'flex', gap:6, flexWrap:'wrap', marginBottom:10}}>
      {draft.map(c=><button key={c.id} onClick={()=>setSel(c.id)} style={{...(sel===c.id?{...S.tagOn, borderColor:c.color}:S.tag), opacity:c.enabled?1:.5}}>
        <span style={{display:'inline-block', width:8, height:8, borderRadius:'50%', background:c.color, marginRight:5}}/>{c.name||'（未命名）'}</button>)}
      {draft.length===0&&<div style={{fontSize:12, color:'#888'}}>还没有大类，在下面新加一个</div>}
    </div>
    {cur&&<div style={{background:'#f6f8fb', borderRadius:10, padding:12, marginBottom:10}}>
      <div style={{display:'flex', gap:8, alignItems:'center', marginBottom:8}}>
        <input value={cur.name} onChange={e=>patchCat(cur.id,{name:e.target.value})} placeholder="大类名" style={{...S.input, flex:1, minWidth:0, marginBottom:0}}/>
        <button onClick={()=>delCat(cur.id)} style={S.btnDel}>删大类</button>
      </div>
      <div style={{display:'flex', gap:6, marginBottom:8, alignItems:'center'}}>
        <span style={{fontSize:12, color:'#888'}}>颜色</span>
        {COLORS.map(col=><button key={col} onClick={()=>patchCat(cur.id,{color:col})} title={col} style={{width:28, height:28, borderRadius:'50%', border:cur.color===col?'3px solid #1f2329':'1px solid #d1d5db', background:col, cursor:'pointer', padding:0}}/>)}
      </div>
      <label style={{fontSize:13, display:'flex', gap:6, alignItems:'center', marginBottom:10}}>
        <input type="checkbox" checked={cur.enabled} onChange={e=>patchCat(cur.id,{enabled:e.target.checked})}/>启用这个大类（关闭后筛选/新建里不出现）
      </label>
      <div style={{fontSize:12, color:'#888', marginBottom:6}}>子类</div>
      {cur.subs.map(s=><div key={s.id} style={{display:'flex', gap:6, alignItems:'center', marginBottom:6}}>
        <input value={s.name} onChange={e=>patchSub(cur.id,s.id,{name:e.target.value})} style={{...S.input, flex:1, minWidth:0, marginBottom:0}}/>
        <label style={{fontSize:12, display:'flex', gap:4, alignItems:'center', whiteSpace:'nowrap'}}><input type="checkbox" checked={s.enabled} onChange={e=>patchSub(cur.id,s.id,{enabled:e.target.checked})}/>启用</label>
        <button onClick={()=>delSub(cur.id,s.id)} style={S.btnDel}>删</button>
      </div>)}
      {cur.subs.length===0&&<div style={{fontSize:12, color:'#888', marginBottom:6}}>还没有子类</div>}
      <div style={{display:'flex', gap:8, marginTop:6}}>
        <input value={newSub} onChange={e=>setNewSub(e.target.value)} onKeyDown={e=>{if(e.key==='Enter')addSub(cur.id)}} placeholder="新子类名" style={{...S.input, flex:1, minWidth:0, marginBottom:0}}/>
        <button onClick={()=>addSub(cur.id)} style={S.btnMini}>＋子类</button>
      </div>
    </div>}
    <div style={{display:'flex', gap:8, marginBottom:10}}>
      <input value={newCat} onChange={e=>setNewCat(e.target.value)} onKeyDown={e=>{if(e.key==='Enter')addCat()}} placeholder="新大类名" style={{...S.input, flex:1, minWidth:0, marginBottom:0}}/>
      <button onClick={addCat} style={S.btnMini}>＋大类</button>
    </div>
    <button onClick={save} style={{...S.btnPrimary, width:'100%'}}>保存{label}分类</button>
  </div>
}

function Mine({ schCats, noteCats, saveCats }){
  return <div style={S.page}><h2>我的</h2>
    <CatSettings kind="sch" cats={schCats} onSave={(next,renames)=>saveCats('sch',next,renames)}/>
    <CatSettings kind="note" cats={noteCats} onSave={(next,renames)=>saveCats('note',next,renames)}/>
    <div style={S.card}><div style={{fontWeight:600, marginBottom:6}}>数据备份</div>
      <div style={{fontSize:12, color:'#888'}}>点概览页右上「↓ 导出备份」可下载 JSON，恢复方法见 README。</div></div>
  </div>
}

// ===== 11. 页面登记表 =====
const PAGES=[
  {id:'overview',name:'概览',Comp:Overview},{id:'notes',name:'笔记',Comp:Notes},{id:'schedule',name:'日程',Comp:Schedule},
  {id:'projects',name:'项目',Comp:Projects},{id:'search',name:'搜索',Comp:SearchAll},{id:'mine',name:'我的',Comp:Mine}
]

// ===== 12. 主 App =====
export default function App(){
  const [cur,setCur]=useState('overview')
  const [noteCats,setNoteCats]=useState(()=>load(K_NCAT,DEF_NOTE))
  const [schCats,setSchCats]=useState(()=>load(K_SCAT,DEF_SCH))
  const [notes,setNotes]=useState(()=>load(K_NOTE,[]))
  const [schedules,setSchedules]=useState(()=>load(K_SCH,[]))
  const [projects,setProjects]=useState(()=>load(K_PRJ,[]))
  // 整段贴在「function addNote(n){」这一行的上面
useEffect(() => {
  function onFocus(e) {
    const el = e.target
    if (!el || !/^(INPUT|TEXTAREA|SELECT)$/.test(el.tagName)) return
    setTimeout(() => el.scrollIntoView({ block: 'center', behavior: 'smooth' }), 250)
  }
  document.addEventListener('focusin', onFocus)
  return () => document.removeEventListener('focusin', onFocus)
}, [])
  function addNote(n){const next=[n,...notes];setNotes(next);save(K_NOTE,next)}
  function updateNote(id,patch){const next=notes.map(n=>n.id===id?{...n,...patch}:n);setNotes(next);save(K_NOTE,next)}
  function delNote(id){const next=notes.filter(n=>n.id!==id);setNotes(next);save(K_NOTE,next)}
  function addSch(s){const next=[s,...schedules];setSchedules(next);save(K_SCH,next)}
  function updateSch(id,patch){const next=schedules.map(s=>s.id===id?{...s,...patch}:s);setSchedules(next);save(K_SCH,next)}
  function toggleSch(id){const next=schedules.map(s=>s.id===id?{...s,done:!s.done,doneAt:!s.done?new Date().toISOString():null}:s);setSchedules(next);save(K_SCH,next)}
  function addPrj(p){const next=[p,...projects];setProjects(next);save(K_PRJ,next)}
  function updatePrj(id,patch){const next=projects.map(p=>p.id===id?{...p,...patch}:p);setProjects(next);save(K_PRJ,next)}
  function toggleStep(pid,sid){const next=projects.map(p=>p.id!==pid?p:{...p,steps:p.steps.map(x=>x.id===sid?{...x,done:!x.done}:x)});setProjects(next);save(K_PRJ,next)}
  function updateStep(pid,sid,patch){const next=projects.map(p=>p.id!==pid?p:{...p,steps:p.steps.map(x=>x.id===sid?{...x,...patch}:x)});setProjects(next);save(K_PRJ,next)}
  function planStep(pid,sid,date){const prj=projects.find(p=>p.id===pid),st=prj.steps.find(x=>x.id===sid),plan=(date||TODAY)+'T09:00',schId=String(Date.now())
    const c=firstEnabled(schCats)
    addSch({id:schId,title:st.title,plan,done:false,doneAt:null,cat:c?c.id:'',sub:firstSub(c),fromProject:prj.title})
    const next=projects.map(p=>p.id!==pid?p:{...p,steps:p.steps.map(x=>x.id===sid?{...x,plan,schId}:x)});setProjects(next);save(K_PRJ,next)}
  // 改步骤(标题/排期):同时更新步骤和它关联的那条日程,保证项目与日程一致
  function editStep(pid,sid,patch){
    const prj=projects.find(p=>p.id===pid),st=prj?prj.steps.find(x=>x.id===sid):null
    const next=projects.map(p=>p.id!==pid?p:{...p,steps:p.steps.map(x=>x.id===sid?{...x,...patch}:x)})
    setProjects(next);save(K_PRJ,next)
    if(st){
      const linked=st.schId?schedules.find(s=>s.id===st.schId):schedules.find(s=>s.fromProject===prj.title&&s.title===st.title)
      const sp={}
      if(patch.title!==undefined)sp.title=patch.title
      if(patch.plan!==undefined)sp.plan=patch.plan
      if(linked&&Object.keys(sp).length)updateSch(linked.id,sp)
    }
  }
  // 分类设置：保存大类/子类配置；子类改名时把已有条目里的 sub 一起更新
  function saveCats(kind,next,renames){
    if(kind==='note'){
      setNoteCats(next); save(K_NCAT,next)
      if(renames.length){ const nx=notes.map(n=>{const r=renames.find(x=>x.catId===n.cat&&x.oldName===n.sub); return r?{...n,sub:r.newName}:n}); setNotes(nx); save(K_NOTE,nx) }
    } else {
      setSchCats(next); save(K_SCAT,next)
      if(renames.length){ const nx=schedules.map(s=>{const r=renames.find(x=>x.catId===s.cat&&x.oldName===s.sub); return r?{...s,sub:r.newName}:s}); setSchedules(nx); save(K_SCH,nx) }
    }
  }
  // 导出 JSON 备份:把五份数据打包成一个文件下载
  function exportJSON(){
    const data={ version:1, exportedAt:new Date().toISOString(), notes, schedules, projects, schCats, noteCats }
    const blob=new Blob([JSON.stringify(data,null,2)],{type:'application/json'})
    const url=URL.createObjectURL(blob)
    const a=document.createElement('a'); a.href=url; a.download='myapp-backup-'+TODAY+'.json'
    document.body.appendChild(a); a.click(); document.body.removeChild(a)
    URL.revokeObjectURL(url)
  }
  const Active=PAGES.find(p=>p.id===cur).Comp
  return <div style={S.app}><div style={S.content}>
    <Active notes={notes} schedules={schedules} projects={projects} noteCats={noteCats} schCats={schCats}
      addNote={addNote} updateNote={updateNote} delNote={delNote}
      addSch={addSch} updateSch={updateSch} toggleSch={toggleSch}
      addPrj={addPrj} updatePrj={updatePrj} planStep={planStep} editStep={editStep} toggleStep={toggleStep}
      exportJSON={exportJSON} saveCats={saveCats} goSearch={()=>setCur('search')} goBack={()=>setCur('overview')}/>
  </div><nav style={S.nav}>{PAGES.filter(p=>p.id!=='search').map(p=><button key={p.id} onClick={()=>setCur(p.id)} style={{...S.tab,color:cur===p.id?'#3b6fe0':'#888'}}>{p.name}</button>)}</nav></div>
}

// ===== 13. 样式 =====
const S={
  app:{maxWidth:480,margin:'0 auto',minHeight:'100vh',background:'#f7f8fa'},
  content:{padding:'16px 16px 96px'},
  nav:{position:'fixed',bottom:0,left:'50%',transform:'translateX(-50%)',width:'100%',maxWidth:480,display:'flex',background:'#fff',borderTop:'1px solid #e5e7eb',paddingBottom:'env(safe-area-inset-bottom)',boxShadow:'0 -2px 10px rgba(0,0,0,.05)'},
  tab:{flex:1,minHeight:48,padding:'14px 0',border:0,background:'none',fontSize:13,cursor:'pointer'},
  page:{},
  card:{background:'#fff',borderRadius:14,padding:16,marginBottom:12,border:'1px solid #e5e7eb'},
  muted:{color:'#888',fontSize:13,padding:'8px 0'},
  kpiRow:{display:'flex',gap:8,marginBottom:12},
  kpi:{flex:1,background:'#fff',borderRadius:14,padding:14,textAlign:'center',border:'1px solid #e5e7eb'},
  kpiNum:{display:'block',fontSize:22,color:'#3b6fe0'},
  kpiLabel:{display:'block',fontSize:12,color:'#888',marginTop:4},
  input:{width:'100%',minHeight:44,padding:'10px 12px',marginBottom:8,border:'1px solid #d1d5db',borderRadius:10,fontSize:15,boxSizing:'border-box',fontFamily:'inherit'},
  sel:{minHeight:44,padding:'0 10px',border:'1px solid #d1d5db',borderRadius:10,fontSize:14,background:'#fff',fontFamily:'inherit'},
  tag:{background:'#eef1f6',border:'1px solid #e5e7eb',borderRadius:20,padding:'0 14px',minHeight:40,display:'inline-flex',alignItems:'center',fontSize:13,cursor:'pointer',color:'#4a5568'},
  tagOn:{background:'#e8effc',border:'1px solid #3b6fe0',borderRadius:20,padding:'0 14px',minHeight:40,display:'inline-flex',alignItems:'center',fontSize:13,cursor:'pointer',color:'#3b6fe0',fontWeight:600},
  btnPrimary:{background:'#3b6fe0',color:'#fff',border:0,borderRadius:10,padding:'0 16px',minHeight:44,fontSize:15,fontWeight:600,cursor:'pointer'},
  btnDel:{background:'none',border:0,color:'#e24b4a',cursor:'pointer',fontSize:14,minWidth:44,minHeight:44},
  btnMini:{background:'#eef1f6',border:0,borderRadius:8,padding:'0 12px',minHeight:40,fontSize:13,cursor:'pointer',color:'#3b6fe0'},
  btnIcon:{border:0,background:'#eef1f6',cursor:'pointer',fontSize:16,lineHeight:1,minWidth:44,minHeight:44,borderRadius:10,color:'#3b6fe0'},
  btnGhost:{background:'none',border:0,fontSize:18,cursor:'pointer',color:'#888',minWidth:44,minHeight:44,padding:0},
  carryTag:{background:'#fdeaea',color:'#c02a2a',fontSize:11,padding:'2px 6px',borderRadius:4,marginLeft:6},
  bar:{height:8,background:'#eef1f6',borderRadius:8,overflow:'hidden'},
  calCell:{minHeight:46,textAlign:'center',borderRadius:8,paddingTop:4,cursor:'pointer',boxSizing:'border-box'},
  mask:{position:'fixed',inset:0,background:'rgba(0,0,0,.35)',display:'flex',alignItems:'flex-start',justifyContent:'center',zIndex:50,padding:'8vh 20px 24px',overflowY:'auto'},
  modal:{background:'#fff',borderRadius:16,padding:20,width:'100%',maxWidth:360,maxHeight:'74vh',overflowY:'auto',overscrollBehavior:'contain',boxShadow:'0 10px 30px rgba(0,0,0,.15)'},
  bigTab:{flex:1,minHeight:52,padding:'12px 4px',border:'2px solid #e5e7eb',borderRadius:12,background:'#fff',fontSize:15,cursor:'pointer',color:'#4a5568'},
  bigTabOn:{flex:1,minHeight:52,padding:'12px 4px',border:'2px solid #3b6fe0',borderRadius:12,background:'#e8effc',fontSize:15,cursor:'pointer',color:'#3b6fe0',fontWeight:600}
}