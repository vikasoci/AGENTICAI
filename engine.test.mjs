import test from 'node:test'
import assert from 'node:assert/strict'
import {demo,createState,inject,tick,run,stats,scenarios} from './engine.mjs'

function advance(s,n) {
  for(let i=0;i<n;i++)tick(s,()=>0)
}
test('initial demo has live incidents and computed history',()=>{
  const s=demo()
  assert.deepEqual(stats(s),[3,2,6,33])
  assert.equal(s.alerts[0].status,'Open')
})
for(const [index,c] of scenarios.entries()){
  test(c.title+' automatically runs its playbook and verifies recovery',()=>{
    const s=createState()
    const a=inject(s,index)
    advance(s,6)
    assert.equal(a.status,'Diagnosing')
    advance(s,9)
    assert.equal(a.events[0].message,c.action)
    advance(s,9)
    assert.equal(a.status,'Verifying')
    advance(s,9)
    assert.equal(a.status,'Resolved')
    assert.ok(a.value<=c.limit)
    assert.equal(a.mode,'Auto')
  })
}
test('manual mode waits, ignores duplicate calls and completes on demand',()=>{
  const s=createState()
  s.auto.db=false
  const a=inject(s,0)
  assert.equal(inject(s,0),undefined)
  advance(s,40)
  assert.equal(a.status,'Open')
  run(s,a)
  run(s,a)
  assert.equal(a.events.length,2)
  advance(s,27)
  assert.equal(a.mode,'Manual')
  assert.equal(a.status,'Resolved')
})
test('failed check requires explicit retry',()=>{
  const s=createState()
  const a=inject(s,2,true)
  advance(s,55)
  assert.equal(a.status,'Escalated')
  assert.equal(s.escalated,1)
  run(s,a)
  advance(s,27)
  assert.equal(a.status,'Resolved')
})
test('paused clock freezes activity and resumes generation',()=>{
  const s=createState()
  s.paused=true
  advance(s,30)
  assert.equal(s.time,0)
  s.paused=false
  advance(s,13)
  assert.equal(s.alerts.length,1)
})
test('long simulation bounds history and keeps active alerts unique',()=>{
  const s=demo()
  advance(s,5000)
  assert.equal(s.history.length,40)
  assert.ok(s.alerts.length<=100)
  const active=s.alerts.filter(a=>!a.done)
  assert.equal(new Set(active.map(a=>a.index)).size,active.length)
})
