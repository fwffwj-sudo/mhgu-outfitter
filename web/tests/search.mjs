import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {blank,calculate,capacity,example,fillSet,parts,slots,possible,clone} from '../src/engine.ts'
import {armorKey,search,hitKey,verifyHit} from '../src/search.ts'
const db=JSON.parse(readFileSync(new URL('../src/catalog.json',import.meta.url),'utf8'))
const step=(id,threshold=10)=>db.trees[id].steps.find(x=>x.n===threshold).id
const goalIds=items=>items.map(x=>Array.isArray(x)?step(...x):step(x))
const ref=example(db,0)
const c1={grade:10,slots:1,skills:[[71,3]]}
const c2={grade:10,slots:2,skills:[[71,4],[70,6]]}
const c3={grade:10,slots:3,skills:[[71,6],[70,10]]}
const q=(targets,extras={})=>({base:blank(),goals:goalIds(targets),charms:[c1,c2,null],locks:[],exclude:[],limit:99999,timeMs:30000,...extras})
const pick=(data,items)=>Object.fromEntries(items.map(id=>[id,data[id]]))
let inspected=0,comparisons=0,legal=0
// Independent finite enumeration. For the reduced catalog try every piece, every
// charm, every multiset of decorations in each separate item and every empty bin.
function differential(choices,jewelIds,goals,extra={}){
 const d={...db,armor:Object.fromEntries(parts.map((p,i)=>[p,pick(db.armor[p],choices[i])])),jewels:pick(db.jewels,jewelIds)}
 const specs=goals.map(goal=>q(goal,extra))
 const actual=specs.map(x=>search(d,x))
 const expected=specs.map(()=>new Set())
 const spec=specs[0]
 const f={...clone(spec.base),armor:{},jewels:blank().jewels}
 const available=Object.values(d.jewels)
 const lookup=goals.map(row=>row.map(x=>Array.isArray(x)?x:[x,10]))
 function allGems(bin=0,start=0,space=capacity(d,f,slots[0])){
  if(bin===slots.length){
   const r=calculate(d,f)
   inspected++
   for(let i=0;i<lookup.length;i++)if(lookup[i].every(([tree,n])=>r.effects[tree]&&r.effects[tree].n>=n))expected[i].add(hitKey(f))
   return
  }
  allGems(bin+1,0,bin+1<slots.length?capacity(d,f,slots[bin+1]):0)
  for(let i=start;i<available.length;i++){
   const gem=available[i]
   if(gem.slots>space)continue
   f.jewels[slots[bin]].push(gem.id)
   allGems(bin,i,space-gem.slots)
   f.jewels[slots[bin]].pop()
  }
 }
 function allArmor(i=0){
  if(i===parts.length){
   for(const c of spec.charms){f.charm=c;allGems()}
   return
  }
  const p=parts[i]
  for(const a of Object.values(d.armor[p])){
   if(!possible(a,f,d)||spec.exclude.includes(armorKey(p,a.id)))continue
   if(spec.locks.includes(p)&&spec.base.armor[p]?.id!==a.id)continue
   f.armor[p]={id:a.id,level:spec.locks.includes(p)?spec.base.armor[p].level:a.defs.length}
   allArmor(i+1)
  }
 }
 allArmor()
 actual.forEach((r,i)=>{
  assert.equal(r.reason,'done')
  assert.equal(r.hits.length,new Set(r.hits.map(h=>hitKey(h.fit))).size)
  for(const h of r.hits)verifyHit(d,specs[i],h.fit)
  assert.deepEqual(new Set(r.hits.map(h=>hitKey(h.fit))),expected[i],'enumeration '+JSON.stringify(goals[i]))
  comparisons++;legal+=expected[i].size
 })
}
differential([[137,1066,1067],[512,1066],[188,1066],[1066],[1066,617]],
 [2669,2763,2774],[[18],[[18,15]],[70],[75],[204],[205],[71,75],[70,75],[18,75],[71,[70,15],75]])
differential([[617,1114],[617,1114],[617,1114],[617,1114],[617,1114]],
 [],[[144],[162],[77,100],[77,78],[159],[177],[75,35],[144,177],[19],[144,19]])
differential([[137,1066],[512,1066],[188,1066],[617],[617]],
 [2765,2766],[[71],[71,19],[204,71]],{charms:[c1,c2],exclude:['arms/1066']})
differential([[137,1067],[512,1066],[188,1066],[617,1066],[617]],
 [2669,2671],[[18],[19],[18,19],[[18,15],19]],{charms:[{grade:10,slots:2,skills:[[71,5],[18,8]]},null]})
differential([[1066,1067],[1066],[1066],[1066],[1066]],
 [2765,2774],[[71],[75],[71,75],[[70,15],75],[204,205]],{charms:[c1],base:{...blank(),weapon:{id:103,level:3}},locks:[]})
console.log('Exhaustive comparison:',inspected,'fits,',comparisons,'goal sets,',legal,'matching armor/charm keys')
const fixed=(base,goals,other={})=>q(goals,{base,locks:[...parts],charms:[null],...other})
const solve=(query,n)=>{
 const report=search(db,query)
 if(n!==undefined){assert.equal(report.reason,'done');assert.equal(report.hits.length,n,JSON.stringify([query.goals,report]))}
 for(const h of report.hits)verifyHit(db,query,h.fit)
 return report
}
const gu=solve(fixed(ref,[71,75,[70,20],204,205],{charms:[c2,c3]}),2)
assert.ok(gu.hits.every(h=>h.fit.jewels.charm.length&&h.fit.armor.head.level===6))
const tiny=clone(ref);tiny.weapon=null
const neg=solve(fixed(tiny,[71,75,204],{charms:[c1]}),1)
const used=neg.hits[0].fit.jewels
const penalty=slots.reduce((sum,s)=>sum+used[s].reduce((n,id)=>n+(db.jewels[id].skills.find(([t])=>t===18)?.[1]??0),0)*(s==='charm'?2:1),0)
assert.ok(penalty<0)
assert.equal(calculate(db,neg.hits[0].fit).points[18],penalty+2)
const plain=solve(fixed(tiny,[71,75,204],{charms:[{grade:10,slots:0,skills:[[71,4]]}]}),1)
assert.equal(calculate(db,plain.hits[0].fit).points[18],-2)
const torso=example(db,1);torso.weapon=null
const doubled=solve(fixed(torso,[[18,15]]),1).hits[0]
assert.ok(doubled.fit.jewels.chest.length)
assert.equal(calculate(db,doubled.fit).torso,3)
const old=example(db,2)
solve(fixed(old,[144,77]),1);solve(fixed(old,[162]),0)
old.armor.legs.level=5
solve(fixed(old,[144]),0)
solve(fixed(old,[144],{charms:[{grade:7,slots:0,skills:[[71,4],[144,2]]}]}),1)
const fresh=example(db,3)
solve(fixed(fresh,[177,75,35]),1);fresh.armor.waist.level=3
solve(fixed(fresh,[177]),0)
const low=blank();fillSet(db,low,617,1)
solve(fixed(low,[144]),0)
const withoutHead=solve(q([71,75],{base:ref,charms:[c1],limit:12,exclude:['head/1066']}))
assert.equal(withoutHead.reason,'limit');assert.ok(withoutHead.hits.every(h=>h.fit.armor.head.id!==1066))
for(const type of Object.keys(db.types).map(Number)){
 const r=solve(q([71,75],{base:{...blank(),type,sex:type%2?'女':'男'},charms:[c1,c2],limit:8}))
 assert.equal(r.hits.length,8)
}
const hard=solve(q([71,75,[70,20],36,[35,15]],{base:ref,charms:[c3],limit:8,timeMs:8000}))
assert.equal(hard.hits.length,8)
const elapsed=solve(q([71,75,[70,20],36,[35,15],[94,15]],{timeMs:0}))
assert.equal(elapsed.reason,'timeout')
assert.throws(()=>search(db,q([])))
assert.throws(()=>search(db,q([71],{charms:[]})))
assert.throws(()=>verifyHit(db,fixed(ref,[71]),gu.hits[0].fit),/护石/)
assert.throws(()=>verifyHit(db,fixed(ref,[71],{charms:[c2,c3]}),{...clone(gu.hits[0].fit),sex:'女'}),/性别/)
console.log('Search regression OK: charm pool, 14 weapon types, locks, exclusions, tiers, armor gates, grants, torso, negative points, timeout, validation')
