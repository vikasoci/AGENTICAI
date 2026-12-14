import {agents,scenarios,demo,tick,run,inject,stats} from './engine.mjs'
const $=q=>document.querySelector(q)
const paths={
 pulse:'M1 12h6l3-9 4 18 3-9h6',
 grid:'M3 3h7v7H3zM14 3h7v7h-7zM3 14h7v7H3zM14 14h7v7h-7z',
 bot:'M12 3v4M4 7h16v13H4zM9 12v2m6-2v2M1 12v3m22-3v3',
 list:'M8 6h13M8 12h13M8 18h13M3 6h1M3 12h1M3 18h1',
 reset:'M3 10a9 9 0 1 1 1 7M3 4v6h6',
 pause:'M8 5v14M16 5v14',play:'M6 4l13 8-13 8z',plus:'M12 4v16M4 12h16',
 db:'M4 6a8 3 0 1 0 16 0 8 3 0 1 0-16 0v12a8 3 0 0 0 16 0V6M4 12a8 3 0 0 0 16 0',
 api:'M2 7l10-5 10 5-10 5zM2 12l10 5 10-5M2 17l10 5 10-5',
 net:'M9 3h6v6H9zM3 16h6v6H3zM15 16h6v6h-6zM12 9v4M6 16v-3h12v3',
 alert:'M3 17h18l-2-4V9a7 7 0 0 0-14 0v4zM10 21h4',
 danger:'M12 3L2 21h20zM12 10v4m0 3v.2',
 check:'M21 12a9 9 0 1 1-18 0 9 9 0 1 1 18 0M8 12l3 3 5-6',
 clock:'M21 12a9 9 0 1 1-18 0 9 9 0 1 1 18 0M12 7v5l3 2'
}
const icon=k=>`<svg aria-hidden="true" viewBox="0 0 24 24"><path d="${paths[k]}"/></svg>`
document.querySelectorAll('[data-icon]').forEach(el=>el.insertAdjacentHTML('afterbegin',icon(el.dataset.icon)))
let s
try {s=JSON.parse(localStorage.getItem('pulse-v1'))} catch {}
s ||= demo()
const modal=$('dialog')
let selected
const age=n=>n<60?n+'s':Math.floor(n/60)+'m '+n%60+'s'
const clock=t=>[Math.floor(t/3600),Math.floor(t/60)%60,t%60].map(n=>String(n).padStart(2,'0')).join(':')
const badge=k=>`<span class="badge ${k}">${k}</span>`
const tile=d=>`<span class="tile ${d}">${icon(d)}</span>`
const action=a=>a.done?'':a.due!=null?`<button data-id="${a.id}">Details</button>`:`<button class="run" data-run="${a.id}" ${s.paused?'disabled':''}>${icon('play')}${a.status==='Open'?'Run':'Retry'}</button>`
function graph(i) {
  const data=s.history.map(h=>h[i])
  const min=Math.min(...data), range=Math.max(...data)-min||1
  const points=data.map((n,j)=>`${j*100/(data.length-1)},${33-29*(n-min)/range}`).join(' ')
  return `<svg class="graph" viewBox="0 0 100 40" aria-hidden="true"><defs><linearGradient id="g${i}" x2="0" y2="1"><stop stop-color="currentColor" stop-opacity=".22"/><stop offset="1" stop-color="currentColor" stop-opacity="0"/></linearGradient></defs><polygon points="0,40 ${points} 100,40" fill="url(#g${i})" stroke="none"/><polyline points="${points}"/></svg>`
}
function paint(q,html) {
  const el=$(q)
  if(el._html===html)return
  el._html=html
  el.innerHTML=html
}
function render(){
  try {localStorage.setItem('pulse-v1',JSON.stringify(s))} catch {}
  const view=['agents','activity'].includes(location.hash.slice(1))?location.hash.slice(1):'overview'
  document.body.className=view+(s.paused?' paused':'')
  document.querySelectorAll('nav a').forEach(el=>el.classList.toggle('current',el.hash==='#'+view))
  paint('h1',{overview:'Operations overview',agents:'Response agents',activity:'Activity log'}[view])
  paint('#subtitle',{overview:'Live alert simulation and autonomous incident response',agents:'Switch off auto mode to handle new alerts manually. Current runs will finish.',activity:'Select an event to inspect the incident and its recovery checks.'}[view])
  paint('#live',s.paused?'Paused':'Simulation live')
  paint('#pause',s.paused?icon('play')+'Resume':icon('pause')+'Pause')
  $('#inject').disabled=s.paused
  paint('#metrics',stats(s).map((n,i)=>`<article class="panel m${i}"><div>${icon(['alert','danger','check','clock'][i])}${['Active alerts','Critical alerts','Resolved','Avg. resolution'][i]}</div><strong>${i===3?age(n):n}</strong>${graph(i)}</article>`).join(''))
  const f=$('#filter').value
  const rows=s.alerts.filter(a=>f==='All alerts'||(f==='Resolved'?a.done:!a.done&&(f==='Active'||scenarios[a.index].severity===f)))
  paint('#count',String(rows.length))
  paint('#rows',rows.map(a=>{
    const c=scenarios[a.index]
    return `<div class="row"><button class="name" data-id="${a.id}">${tile(c.domain)}<span>${c.title}<small>${c.host}</small></span></button>${badge(c.severity)}${badge(a.status)}<time>${age((a.done||s.time)-a.created)}</time>${action(a)}</div>`
  }).join('')||'<p class="empty">No matching alerts</p>')
  paint('#summary',rows.length+' '+(f==='Active'?'active ':'')+(rows.length===1?'alert':'alerts'))
  paint('#next',s.paused?'Simulation paused':s.alerts.filter(a=>!a.done).length===scenarios.length?'All scenarios active':'Next alert in '+(s.next-s.time)+'s')
  paint('#enabled',Object.values(s.auto).filter(Boolean).length+' / '+Object.keys(agents).length+' auto')
  paint('#cards',Object.entries(agents).map(([d,name])=>{
    const list=s.alerts.filter(a=>scenarios[a.index].domain===d&&!a.done)
    const busy=list.filter(a=>a.due!=null).length
    return `<div class="agent">${tile(d)}<div>${name} agent<small class="${busy?'busy':''}">${busy?'Handling '+busy+(busy===1?' alert':' alerts'):list.length?'Awaiting response':s.auto[d]?'Monitoring':'On standby'}</small></div><button role="switch" aria-checked="${s.auto[d]}" aria-label="${name} auto mode" data-toggle="${d}">${s.auto[d]?'Auto':'Manual'}<i></i></button></div>`
  }).join(''))
  const events=s.alerts.flatMap(a=>a.events.map(e=>({...e,a}))).sort((a,b)=>b.time-a.time)
  paint('#events',events.slice(0,view==='activity'?events.length:5).map(({a,time,message})=>{
    const d=scenarios[a.index].domain
    return `<button class="event" data-id="${a.id}"><time>${clock(time)}</time><span class="${d}">${icon(d)}${agents[d]}</span><span>${message}</span><time>#${a.id} ›</time></button>`
  }).join(''))
  if(modal.open&&selected) details(selected)
}
function details(a){
  selected=a
  const c=scenarios[a.index]
  paint('#content',`<small>INCIDENT #${a.id} · ${agents[c.domain]} agent</small><h2>${c.title}</h2>${badge(c.severity)} ${badge(a.status)}
  <p>${c.host} · ${c.metric} <b>${a.value}${c.unit}</b><br>Healthy threshold ≤ ${c.limit}${c.unit}</p>
  <h3>Response timeline</h3>${a.events.map(e=>`<p><time>${clock(e.time)}</time> &nbsp; ${e.message}</p>`).join('')}
  ${a.due!=null?'<p>'+ (s.paused?'Simulation paused':'Next check in '+(a.due-s.time)+'s')+'</p>':action(a)}`)
  if(!modal.open)modal.showModal()
}
modal.onclose=()=>{selected=null;render()}
$('#inject').onclick=()=>{
  paint('#content',`<h2>Inject alert</h2><p>Choose a simulated incident. The clock pauses while you choose. Active scenarios are unavailable.</p><select id="scenario" aria-label="Scenario">${scenarios.map((c,i)=>`<option value="${i}" ${s.alerts.some(a=>!a.done&&a.index===i)?'disabled':''}>${agents[c.domain]} · ${c.title}</option>`).join('')}</select><p><label><input type="checkbox" id="fail"> Fail the first recovery check</label></p><button class="primary" id="add">Inject alert</button>`)
  modal.showModal()
  if(!$('#scenario').value){$('#add').disabled=true;$('#add').textContent='All scenarios active'}
  $('#add').onclick=()=>{
    const a=inject(s,Number($('#scenario').value),$('#fail').checked)
    if(!a){$('#inject').click();return}
    $('#filter').value='Active'
    details(a);render()
  }
}
$('#pause').onclick=()=>{s.paused=!s.paused;render()}
$('#reset').onclick=()=>{
  if(confirm('Replace this simulation and its history with the initial demo?')){
    s=demo();$('#filter').value='Active';render()
  }
}
document.addEventListener('click',e=>{
  const b=e.target.closest('button')
  if(!b)return
  const {toggle,id,run:manual}=b.dataset
  if(toggle)s.auto[toggle]=!s.auto[toggle]
  else if(id||manual){
    const a=s.alerts.find(a=>a.id===Number(id||manual))
    if(!a)return
    if(manual&&!s.paused)run(s,a)
    details(a)
  } else return
  render()
})
$('#filter').onchange=render
window.onhashchange=render
render()
setInterval(()=>{if(!s.paused && (!modal.open || selected)){tick(s);render()}},1000)
