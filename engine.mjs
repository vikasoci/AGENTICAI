export const agents = {
  db: 'Database',
  api: 'Middleware',
  net: 'Network'
}

// [domain, alert, resource, severity, metric, unit, initial, healthy maximum, target, remediation]
export const scenarios = [
  ['db','Connection pool exhausted','postgres-primary','Critical','Pool usage','%',99,80,54,'Release idle connections'],
  ['api','High API latency','checkout-api','Warning','P95 latency',' ms',870,300,145,'Scale out worker replicas'],
  ['net','Packet loss detected','edge-gateway','Critical','Packet loss','%',8,1,0.2,'Route traffic to standby link'],
  ['db','Replication lag','orders-replica','Warning','Replica lag',' s',42,10,3,'Increase replication workers'],
  ['api','Elevated error rate','payments-api','Critical','HTTP 5xx','%',12,2,0.4,'Roll back latest release'],
  ['net','DNS resolution slow','cluster-dns','Warning','DNS latency',' ms',240,80,36,'Refresh resolver cache']
].map(([domain,title,host,severity,metric,unit,start,limit,target,action]) =>
  ({domain,title,host,severity,metric,unit,start,limit,target,action}))

export function createState() {
  return {time:0, next:13, serial:1000, paused:false, auto:{db:true,api:true,net:true}, alerts:[], history:[], resolved:0, duration:0, escalated:0}
}

function log(s,a,message) {
  a.events.unshift({time:s.time,message})
}

export function inject(s,index,fail=false) {
  const scenario=scenarios[index]
  if (!scenario || s.alerts.some(a=>a.index===index && !a.done)) return
  const a={id:++s.serial,index,fail,created:s.time,value:scenario.start,status:'Open',events:[]}
  s.alerts.unshift(a)
  log(s,a,`Detected ${scenario.metric} at ${a.value}${scenario.unit} on ${scenario.host}`)
  s.alerts=s.alerts.filter((a,i)=>!a.done || i<100)
  return a
}

export function run(s,a,manual=true) {
  if (!a || a.done || a.due!=null) return
  a.mode=manual?'Manual':'Auto'
  a.status='Diagnosing'
  a.due=s.time+9
  log(s,a,`${a.mode} run started · ${agents[scenarios[a.index].domain]} agent`)
}

// Replace this policy with a runbook lookup when adding retrieval.
export function plan(scenario) {
  return scenario.action
}

function advance(s,a) {
  const sc=scenarios[a.index]
  if (a.status==='Diagnosing') {
    a.status='Remediating'
    log(s,a,plan(sc))
  } else if (a.status==='Remediating') {
    a.status='Verifying'
    a.value=a.fail?sc.start:sc.target
    log(s,a,`Checking ${sc.metric} against threshold ≤ ${sc.limit}${sc.unit}`)
  } else {
    a.due=null
    if (a.value>sc.limit) {
      a.status='Escalated'
      s.escalated++
      a.fail=false
      log(s,a,'Recovery check failed · manual retry required')
    } else {
      a.status='Resolved'
      a.done=s.time
      s.resolved++
      s.duration+=s.time-a.created
      log(s,a,`Recovered · ${sc.metric} now ${a.value}${sc.unit}`)
    }
    return
  }
  a.due=s.time+9
}

export function stats(s) {
  const active=s.alerts.filter(a=>!a.done)
  return [active.length,active.filter(a=>scenarios[a.index].severity==='Critical').length,
    s.resolved,s.resolved?Math.round(s.duration/s.resolved):0]
}

export function tick(s,random=Math.random) {
  if (s.paused) return
  s.time++
  if (s.time>=s.next) {
    const available=scenarios.map((_,i)=>i).filter(i=>!s.alerts.some(a=>!a.done && a.index===i))
    if (available.length) inject(s,available[Math.floor(random()*available.length)])
    s.next=s.time+13
  }
  for (const a of s.alerts) {
    if (a.status==='Open' && s.auto[scenarios[a.index].domain] && s.time-a.created>=6) run(s,a,false)
    if (a.due!=null && a.due<=s.time) advance(s,a)
  }
  if (s.time%3===0) {
    s.history.push(stats(s))
    s.history=s.history.slice(-40)
  }
}

export function demo() {
  const s=createState()
  s.next=999
  for (const [index,delay] of [[1,8],[0,16],[4,8],[2,19],[3,7],[5,16],[2,11],[1,10],[0,1]]) {
    inject(s,index)
    for(let i=0;i<delay;i++) tick(s)
  }
  s.next=s.time+12
  return s
}
