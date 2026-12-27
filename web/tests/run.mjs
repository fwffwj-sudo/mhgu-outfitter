import {readFileSync} from 'node:fs'
import assert from 'node:assert/strict'
import {blank,parts,fillSet,example,calculate,clone,reached,adapt,possible,validateCharm,validate} from '../src/engine.ts'
const read=path=>JSON.parse(readFileSync(new URL(path, import.meta.url),'utf8'))
const db=read('../src/catalog.json'), k=read('../../data/kiranico.json')
const {stages,cases,souls}=read('./fixtures.json')
const byTree=(a,b)=>a[0]-b[0]
const thresholdMap=dict=>Object.fromEntries(Object.entries(dict).map(([k,v])=>[k,v.n]))
for(const t of k.trees){
 const steps=k.thresholds.filter(x=>x[1]===t)
 for(let n=-30;n<=30;n++){
  const goal=steps.filter(([,_,p])=>p*n>0&&Math.abs(p)<=Math.abs(n)).sort((a,b)=>Math.abs(b[2])-Math.abs(a[2]))[0]
  assert.equal(reached(db.trees[t],n)?.id,goal?.[0],'threshold '+t+' at '+n)
 }
 for(const [id,,n] of steps)assert.equal(reached(db.trees[t],n).id,id)
}
for(const [id,[slots,pairs]] of Object.entries(k.jewels)){
 assert.equal(db.jewels[id].slots,slots)
 assert.deepEqual(db.jewels[id].skills.slice().sort(byTree),pairs.sort(byTree),'jewel '+id)
}
for(const c of Object.values(db.charms)){
 const g=c.id<=2?0:c.id<=4?1:c.id<=7?2:3
 for(const [t,groups] of Object.entries(k.ranges)){
  assert.deepEqual(c.limits[t]??[0,0,0,0],groups[g],'charm '+t+' grade '+c.id)
 }
}
console.log('Kiranico: 12505 threshold probes, 242 jewels, 2050 charm range comparisons OK')
for(const [p,id,lv,pts] of stages){
 const a=db.armor[p][id]
 const got=Object.fromEntries(a.skills.filter(x=>x[2]<=lv).map(([t,n])=>[t,n]))
 assert.deepEqual(got,pts,'Athena '+p+' '+id+' Lv.'+lv)
}
for(const [id,grants] of Object.entries(souls)){
 assert.deepEqual(db.trees[id].steps[0].grants,grants,'soul '+id)
}
console.log('Athena: 480 armor stages and 36 deviant soul grant lists OK')
const counts={}
for(const [group,f,ref] of cases){
 counts[group]=(counts[group]??0)+1
 const {points,active,effects,free,defense,res,source}=calculate(db,f)
 assert.deepEqual({points,active:thresholdMap(active),effects:thresholdMap(effects),free,defense,res},ref,group+' #'+counts[group]+' '+JSON.stringify(f))
 for(const [t,list] of Object.entries(source))assert.equal(list.reduce((s,x)=>s+x.value*x.factor,0),points[t])
 if(group==='deviant'){
  const {id,level}=f.armor.chest,old=db.armor.chest[id].defs.length===15
  const base=Object.keys(active).filter(i=>i>=144&&i<=161)
  const plus=Object.keys(active).filter(i=>i>=162&&i<=179)
  assert.equal(base.length,Number(level>=(old?6:1)))
  assert.equal(plus.length,Number(level>=(old?14:4)))
  if(plus.length)assert.equal(+plus[0],+base[0]+18)
 }
}
assert.deepEqual(counts,{deviant:420,mixed:300,torso:25,neset:40,random:1200})
console.log('SQL + Python oracle',counts)
const demo=id=>example(db,id),calc=f=>calculate(db,f)
assert.equal(db.types[8].lines[85].name,'猫？拳')
assert.deepEqual(db.types[8].lines[85].levels.map(x=>[x.form,x.attack,x.slots]),
 [['Catspaw',80,1],['Catspaw',100,2],['Catspaw',110,2],['Catburglar',130,3],['Catburglar',190,3],['Catlike Tread',280,3]])
for(const n of [3,4,5])for(const complete of [false,true]){
 const f=blank(),extra=n===3&&complete
 fillSet(db,f,1066)
 f.charm={grade:10,skills:[[71,n]],slots:0}
 f.jewels.arms=[2774];f.jewels.legs=[2774]
 if(extra)f.jewels.head=[2765,2765]
 const r=calc(f)
 assert.equal(r.points[71],n*2+2+(extra?2:0))
 assert.equal(r.active[71]?.n,n>=4||extra?10:undefined)
 assert.equal(r.points[75],10)
 assert.equal(r.points[18],-2)
 if(extra)assert.equal(r.points[20],0)
 assert.equal(r.left,extra?4:6)
 assert.ok(Math.max(...Object.values(r.free))<3)
}
console.log('Six M02 Neset examples and Catspaw Lv.1–6 OK')
assert.equal(possible(db.armor.head[160],blank(),db),true)
assert.equal(possible(db.armor.head[696],blank(),db),false)
assert.equal(possible(db.armor.head[696],{...blank(),sex:'女'},db),true)
const neset=calc(demo(0))
assert.deepEqual(neset.points,{18:-2,25:0,70:20,71:10,75:10,204:12,205:10})
assert.deepEqual([neset.left,neset.total,neset.defense,neset.armorDef],[7,17,920,860])
assert.deepEqual(neset.res,[10,-5,-10,0,10])
const copy=calc(demo(1))
assert.deepEqual([copy.torso,copy.points[18],copy.points[19],copy.free.chest],[3,15,-3,0])
assert.equal(copy.active[203],undefined)
for(const id of [1066,1067]){
 const f=blank();if(id===1067)f.type=17
 fillSet(db,f,id,1)
 f.charm={grade:10,skills:[[71,3]],slots:3}
 f.jewels.head=[2765]
 assert.equal(calc(f).points[71],9);assert.ok(!calc(f).active[71])
 f.jewels.head=[];f.jewels.charm=[2765]
 assert.equal(calc(f).points[71],10);assert.equal(calc(f).points[20],0)
 f.jewels.charm=[];f.charm.skills.push([18,-5])
 f.jewels.arms=[2669]
 assert.equal(calc(f).points[18],-5) // pre-double zero remains ineligible for +2
 f.jewels.arms=[]
 assert.equal(calc(f).points[18],-8)
 f.charm.skills[1][1]=-6
 assert.equal(calc(f).active[18].n,-10)
}
const old=demo(2)
old.armor.legs.level=5
assert.ok(!calc(old).active[144])
old.charm={grade:7,skills:[[71,4],[144,2]],slots:0}
assert.equal(calc(old).active[144].n,10)
old.charm=null
fillSet(db,old,617,14)
const a=calc(old)
assert.equal(a.via[+db.trees[144].steps[0].grants[0][0]].length,2)
for(const [t,n] of db.trees[162].steps[0].grants){
 assert.equal(a.effects[t].n,n)
 assert.equal(a.points[t],undefined)
}
const newer=demo(3)
assert.equal(calc(newer).effects[75].n,10)
assert.equal(calc(newer).via[75].length,2)
fillSet(db,newer,1114,3)
assert.ok(!calc(newer).active[177])
const stacked=blank()
for(const p of parts){
 if(p==='chest')stacked.armor[p]={id:512,level:1}
 else stacked.armor[p]={id:Object.values(db.armor[p]).find(x=>x.torso&&possible(x,stacked,db)).id,level:1}
}
stacked.jewels.chest=[2669]
assert.deepEqual(calc(stacked).points,{18:25,19:-5})
assert.equal(calc(stacked).active[18].n,20)
const bad=demo(0)
bad.jewels.head=[2774]
assert.throws(()=>calc(bad),/孔数/)
assert.equal(adapt(db,bad).length,1)
bad.type=17;bad.weapon=null
assert.throws(()=>calc(bad),/穿戴/)
adapt(db,bad);validate(db,bad);assert.deepEqual(Object.keys(bad.armor),['head'])
for(const change of [{slots:4},{grade:0},{skills:[]},{skills:[[71,0]]},{skills:[[71,7]]},{skills:[[71,4],[71,-1]]},{skills:[[70,6]]},{skills:[[71,3],[162,4]]}]){
 assert.throws(()=>validateCharm(db,{...demo(0).charm,...change}))
}
for(const bad of [{sex:0},{weapon:{id:1,level:500}},{armor:{head:{id:137,level:0}}},{jewels:null}]){
 assert.throws(()=>validate(db,{...clone(demo(0)),...bad}))
}
console.log('Worked examples, overlapping effects, charm slots, negative points and invalid input checks OK')
