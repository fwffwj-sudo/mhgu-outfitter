import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {blank,calculate,capacity,example,fillSet,parts,slots,possible,clone} from '../src/engine.ts'
import {armorKey,createSearch,hitKey,verifyHit,resolvedQuery} from '../src/search.ts'
const db=JSON.parse(readFileSync(new URL('../src/catalog.json',import.meta.url),'utf8'))
const step=(id,threshold=10)=>db.trees[id].steps.find(x=>x.n===threshold).id
const goalIds=items=>items.map(x=>Array.isArray(x)?step(...x):step(x))
const ref=example(db,0)
const c1={grade:10,slots:1,skills:[[71,3]]}
const c2={grade:10,slots:2,skills:[[71,4],[70,6]]}
const c3={grade:10,slots:3,skills:[[71,6],[70,10]]}
const q=(targets,extras={})=>({base:blank(),goals:goalIds(targets),charms:[c1,c2,null],locks:[],exclude:[],...extras})
function search(d,x){
 const engine=createSearch(d,x)
 const wanted=x.preview??Infinity
 let state
 do{state=engine.advance(25)}while(!state.done&&state.found<wanted)
 const {hits,total}=engine.page('高防御',0n,Math.min(wanted,100000))
 return {reason:state.done?'done':'preview',hits,total,engine}
}
const pick=(data,items)=>Object.fromEntries(items.map(id=>[id,data[id]]))
let inspected=0,comparisons=0,legal=0,policies=0
// Independent finite enumeration. For the reduced catalog try every piece, every
// charm, every multiset of decorations in each separate item and every empty bin.
function differential(choices,jewelIds,goals,extra={}){
 const d={...db,armor:Object.fromEntries(parts.map((p,i)=>[p,pick(db.armor[p],choices[i])])),jewels:pick(db.jewels,jewelIds)}
 const specs=goals.map(goal=>q(goal,extra))
 const actual=specs.map(x=>search(d,x))
 const expected=specs.map(()=>new Map())
 // Exhaust all assignments of required/optional flags. First reject any
 // missing required skill, then compare the capped tiers in priority order.
 const best=specs.map(s=>Array.from({length:2**s.goals.length},(_,mask)=>({
  required:s.goals.filter((id,j)=>mask&(1<<j)),mask,score:-1,tiers:[],fits:new Map()
 })))
 const spec=specs[0]
 const f={...clone(spec.base),armor:{},jewels:blank().jewels}
 const available=Object.values(d.jewels)
 const lookup=goals.map(row=>row.map(x=>Array.isArray(x)?x:[x,10]))
 function allGems(bin=0,start=0,space=capacity(d,f,slots[0])){
  if(bin===slots.length){
   const r=calculate(d,f)
   inspected++
   for(let i=0;i<lookup.length;i++){
    const tiers=lookup[i].map(([tree,n])=>Math.max(0,Math.min(n,r.effects[tree]?.n??0)))
    const score=tiers.reduce((total,n)=>total*100+n,0)
    if(!score)continue
    for(const opt of best[i]){
     if(score<opt.score||tiers.some((n,j)=>(opt.mask&(1<<j))&&n<lookup[i][j][1]))continue
     if(score>opt.score){opt.score=score;opt.tiers=tiers;opt.fits.clear()}
     const key=hitKey(f)
     opt.fits.set(key,Math.max(opt.fits.get(key)??-1,r.left))
     if(opt.required.length===tiers.length)expected[i].set(key,opt.fits.get(key))
    }
   }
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
  assert.equal(r.total,BigInt(expected[i].size))
  for(const opt of best[i]){
   policies++
   const priority={...specs[i],required:opt.required}
   const index=createSearch(d,priority)
   let progress
   do{progress=index.advance(0)}while(!progress.done)
   const effective=resolvedQuery(priority,progress)
   assert.equal(progress.found,BigInt(opt.fits.size))
   const expectedIds=opt.tiers.flatMap((n,j)=>n?[step(lookup[i][j][0],n)]:[])
   if(progress.found)assert.deepEqual(new Set(effective.goals),new Set(expectedIds))
   for(const order of ['高防御','多余孔','少换装']){
    const flexible=index.page(order,0n,100000).hits
    for(const h of flexible)verifyHit(d,effective,h.fit)
    assert.deepEqual(new Map(flexible.map(h=>[hitKey(h.fit),h.left])),opt.fits)
   }
  }
  for(const order of ['高防御','多余孔','少换装']){
   const list=[]
   for(let k=0n;k<r.total;k+=7n)list.push(...r.engine.page(order,k,7).hits)
   assert.deepEqual(new Map(list.map(h=>[hitKey(h.fit),h.left])),expected[i],'enumeration '+JSON.stringify(goals[i]))
   for(let j=1;j<list.length;j++){
    const a=list[j-1],b=list[j]
    assert.ok(order==='高防御'?a.defense>b.defense||a.defense===b.defense&&a.left>=b.left:
      order==='多余孔'?a.left>b.left||a.left===b.left&&a.defense>=b.defense:a.changes<=b.changes)
   }
  }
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
differential([[1066,617],[1066,617],[1066],[1066],[1066]],
 [2765,2774],[[144,71,205],[144,204,205],[204,144,205],[71,75,204,205],[75,71,204,205],[144,177,162]],
 {charms:[c1,null],base:{...ref,jewels:blank().jewels},locks:['waist']})
console.log('Exhaustive comparison:',inspected,'fits,',comparisons,'goal sets,',policies,'policies,',legal,'matching armor/charm keys')
const fixed=(base,goals,other={})=>q(goals,{base,locks:[...parts],charms:[null],...other})
const solve=(query,n)=>{
 const report=search(db,query)
 if(n!==undefined){assert.equal(report.reason,'done');assert.equal(report.hits.length,n,JSON.stringify(query.goals))}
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
const withoutHead=solve(q([71,75],{base:ref,charms:[c1],preview:12,exclude:['head/1066']}))
assert.equal(withoutHead.hits.length,12);assert.ok(withoutHead.hits.every(h=>h.fit.armor.head.id!==1066))
for(const type of Object.keys(db.types).map(Number)){
 const r=solve(q([71,75],{base:{...blank(),type,sex:type%2?'女':'男'},charms:[c1,c2],preview:8}))
 assert.equal(r.hits.length,8)
}
const hard=solve(q([71,75,[70,20],36,[35,15]],{base:ref,charms:[c3],preview:8}))
assert.equal(hard.hits.length,8)
const broad=q([71],{base:ref,charms:[c2]})
const engine=createSearch(db,broad)
let state=engine.advance(0)
while(!state.done)state=engine.advance(50)
assert.ok(state.found>1000000n)
for(const order of ['高防御','多余孔','少换装']){
 const first=engine.page(order,0n,42),tail=engine.page(order,state.found-1n,12)
 assert.equal(tail.hits.length,1)
 assert.equal(first.hits.length,42)
 assert.notEqual(hitKey(first.hits[0].fit),hitKey(tail.hits[0].fit))
 assert.deepEqual(first.hits[40],engine.page(order,40n,1).hits[0])
}
console.log('Full index',state.found,'first, #41 and last rank OK')
// Distinct records with the same relevant skills share computation, not ranks.
// Exercise a real library large enough for its total to exceed 2^53.
const charms=[]
for(const [id,[,,min,max]] of Object.entries(db.charms[10].limits)){
 if([71,194].includes(+id))continue
 for(let n=Math.max(min,1);n<=max&&charms.length<144;n++)
  charms.push({grade:10,slots:2,skills:[[71,4],[+id,n]]})
}
const library=createSearch(db,{...broad,charms:[...charms,charms[0]]})
let full
do{full=library.advance(40)}while(!full.done)
assert.equal(full.found,BigInt(charms.length)*state.found)
assert.ok(full.found>BigInt(Number.MAX_SAFE_INTEGER))
for(const offset of [0n,BigInt(Number.MAX_SAFE_INTEGER)+1n,full.found-1n]){
 const page=library.page('高防御',offset,1)
 assert.deepEqual(page.hits[0].fit.charm,charms[Number(offset%BigInt(charms.length))])
 assert.equal(page.hits[0].defense,engine.page('高防御',offset/BigInt(charms.length),1).hits[0].defense)
}
console.log('Large library',charms.length,'charms, exact count:',full.found)
// Four locked zero-slot pieces. For every wearable head check all possible
// placements of the two pain jewels in its zero to three sockets.
const locked=q([71],{base:{...example(db,2),weapon:null},charms:[{...c3,slots:0}],locks:parts.slice(1)})
const expectedHeads=new Map()
for(const a of Object.values(db.armor.head)){
 if(!possible(a,locked.base,db))continue
 const f={...clone(locked.base),charm:locked.charms[0]}
 f.armor.head={id:a.id,level:a.defs.length}
 for(const jewels of [[],[2765],[2765,2765],[2765,2765,2765],[2766]]){
  if(jewels.reduce((n,j)=>n+db.jewels[j].slots,0)>a.slots)continue
  f.jewels.head=jewels
  const r=calculate(db,f)
  if(r.effects[71]?.n>=10){expectedHeads.set(a.id,r.left);break}
 }
}
const allHeads=search(db,locked)
assert.ok(expectedHeads.size>40)
assert.deepEqual(new Map(allHeads.hits.map(h=>[h.fit.armor.head.id,h.left])),expectedHeads)
console.log('All eligible heads + fixed zero-slot armor:',expectedHeads.size,'matches')
// Changing priority must change the tier that survives a conflict.
function priorityCase(wanted,kept,options={}){
 const query=q(wanted,{base:ref,charms:[null],priority:true,...options})
 const solver=createSearch(db,query)
 let progress
 do{progress=solver.advance(15)}while(!progress.done&&!progress.found)
 assert.ok(progress.found>0n)
 const final=resolvedQuery(query,progress)
 assert.deepEqual(final.goals,goalIds(kept))
 for(const order of ['高防御','多余孔','少换装']){
  for(const hit of solver.page(order).hits){
   verifyHit(db,final,hit.fit)
   assert.throws(()=>verifyHit(db,query,hit.fit),/实际技能不满足目标/)
  }
 }
}
priorityCase([71,75,[70,20],[35,15],36,77],[71,75,[70,20],35])
priorityCase([71,75,[35,15],[70,20],36,77],[71,75,[35,15],[70,15]])
const forced={required:goalIds([71]),locks:[...parts]}
priorityCase([[70,20],71],[71,[70,15]],forced)
priorityCase([[70,20],71],[71,70],{...forced,base:tiny})
priorityCase([[70,20],71,75],[71,75],{...forced,required:goalIds([71,75])})
const single={...example(db,2),weapon:null,charm:null,jewels:blank().jewels}
assert.equal(search(db,fixed(single,[[70,20]],{required:[]})).total,0n)
single.armor.head={id:611,level:10}
priorityCase([[70,20]],[[70,15]],{base:single,locks:[...parts],required:[]})
assert.equal(search(db,fixed(single,[[70,20]],{required:goalIds([[70,20]])})).total,0n)
const must=fixed(ref,[[70,20],71],{required:goalIds([[70,20],71])})
assert.equal(search(db,must).total,0n)
assert.equal(search(db,{...must,required:goalIds([[70,20]])}).total,1n)
assert.deepEqual(resolvedQuery(must,{matched:[step(70)]}).goals,[...must.goals,step(70)])
// Boltreaver X grants Sharpness +1 even without points in Handicraft.
priorityCase([[35,15],177],[177,35],{base:{...example(db,3),weapon:null,jewels:blank().jewels},locks:[...parts],required:goalIds([177])})
console.log('Priority regression OK: skip conflicts, preserve higher goals, reject false full matches')
console.log('Search regression OK: charm pool, 14 weapon types, locks, exclusions, tiers, armor gates, grants, torso, negative points, rank pagination, validation')
