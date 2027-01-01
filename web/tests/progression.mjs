import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {blank,calculate,example,parts,possible,slots} from '../src/engine.ts'
import {createSearch,resolvedQuery,verifyHit} from '../src/search.ts'
import {armorLevel,unlocked} from '../src/progression.ts'
const db=JSON.parse(readFileSync(new URL('../src/catalog.json',import.meta.url)))
const eye=n=>db.trees[70].steps.find(s=>s.n===n).id
const weak=db.trees[71].steps.find(s=>s.n===10).id
const base=example(db,0)
const run=(args)=>{
 const q={base:blank(),goals:[],charms:[null],locks:[],exclude:[],...args}
 const worker=createSearch(db,q)
 let state
 do{state=worker.advance(50)}while(!state.done)
 const actual=resolvedQuery(q,state)
 for(const order of ['高防御','多余孔','少换装']){
  for(const hit of worker.page(order).hits)verifyHit(db,actual,hit.fit)
 }
 return worker.page('高防御')
}
const spec={base,locks:parts,goals:[eye(20),weak],minimum:{[eye(20)]:eye(10)}}
for(const [weapon,expected] of [[base.weapon,15],[null,10]]){
 const query={...spec,base:{...base,weapon}}
 const result=run(query)
 assert.equal(result.total,1n)
 assert.equal(calculate(db,result.hits[0].fit).effects[70].n,expected)
 assert.equal(run({...query,minimum:{[eye(20)]:eye(expected+5)}}).total,0n)
 assert.equal(run({...query,noJewels:true}).total,0n)
}
assert.equal(calculate(db,run({...spec,required:[eye(20)]}).hits[0].fit).effects[70].n,20)
assert.throws(()=>run({...spec,minimum:{[eye(20)]:weak}}))
assert.throws(()=>run({...spec,required:[]}))
const red=db.armor.head[617]
for(const [hub,village,lv] of [[1,2,0],[2,1,0],[2,2,1],[5,2,1],[6,2,6],[11,2,6],[12,2,14],[13,0,0]])
 assert.equal(armorLevel(red,{hub,village}),lv)
assert.equal(armorLevel(db.armor.head[1066],{hub:12,village:10}),0)
assert.equal(armorLevel(db.armor.head[1066],{hub:13,village:0}),1)
assert.equal(unlocked(db.jewels[2765].gate,{hub:2,village:4}),false)
assert.equal(unlocked(db.jewels[2765].gate,{hub:3,village:0}),true)
assert.equal(unlocked(db.jewels[2765].gate,{hub:0,village:5}),true)
assert.equal(run({...spec,stage:{hub:2,village:3}}).total,0n)
for(const stage of [...Array.from({length:13},(_,i)=>({hub:i+1,village:0})),...Array.from({length:10},(_,i)=>({hub:0,village:i+1}))]){
 const page=run({stage,noJewels:true})
 let count=1n,def=0
 for(const p of parts){
  const pool=Object.values(db.armor[p]).filter(a=>possible(a,blank(),db)&&armorLevel(a,stage))
  count*=BigInt(pool.length)
  def+=Math.max(...pool.map(a=>a.defs[armorLevel(a,stage)-1]))
 }
 assert.equal(page.total,count)
 assert.equal(page.hits[0].defense,def)
}
const natural=run({stage:{hub:3,village:5},goals:[weak],noJewels:true})
assert.ok(natural.total>0n)
for(const hit of natural.hits){
 assert.ok(slots.every(s=>!hit.fit.jewels[s].length))
 assert.equal(calculate(db,hit.fit).effects[71].n,10)
}
console.log('Minimum tiers, socket-free search, deviant gates, all 23 rank selections, exact counts and top defense OK')
