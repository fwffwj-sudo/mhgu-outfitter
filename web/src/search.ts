import {blank,calculate,capacity,clone,parts,possible,slots,validate,validateCharm,type Armor,type Catalog,type Charm,type Fit,type Pair,type Part,type Step} from './engine.ts'

export type Query={
 base:Fit; goals:number[]; charms:(Charm|null)[]; locks:Part[]; exclude:string[]
 limit:number; timeMs:number
}
export type Hit={fit:Fit;defense:number;left:number;changes:number;bad:number;used:number}
export type Progress={nodes:number;layouts:number;checks:number;found:number;ms:number}
export type Report=Progress&{hits:Hit[];reason:'done'|'limit'|'timeout'}
type Plan=Pair[]
type Piece={a:Armor;lv:number;def:number;points:Pair[]}
type Frame={pools:Piece[][];mult:number[];secret:boolean;double:boolean;upper?:number[]}
type Group={values:number[];holes:number;items:Piece[];score:number}
type State=ReturnType<typeof calculate>
export const armorKey=(p:Part,id:number)=>p+'/'+id
export const charmId=(c:Charm|null)=>c?JSON.stringify([c.grade,c.slots,c.skills]):'none'
export const hitKey=(f:Fit)=>parts.map(p=>f.armor[p]?.id).join('-')+'|'+charmId(f.charm)
export const stepsOf=(d:Catalog)=>Object.values(d.trees).flatMap(t=>t.steps).filter(s=>s.n>0)
export function goalsOf(db:Catalog,ids:number[]){
 const byId=new Map(stepsOf(db).map(s=>[s.id,s]))
 const result=ids.map(id=>byId.get(id))
 if(!ids.length||result.some(x=>!x))throw Error('请选择有效的发动技能')
 return result as Step[]
}
export function satisfies(s:State,goals:Step[]){
 return goals.every(g=>(s.effects[g.tree]?.n??0)>=g.n)
}
function measure(f:Fit,r:State,base:Fit):Hit{
 return {fit:clone(f),defense:r.defense,left:r.left,changes:parts.filter(p=>base.armor[p]?.id!==f.armor[p]?.id).length,
  bad:Object.values(r.active).filter(a=>a.n<0).length,used:r.total-r.left}
}
// Re-check in the UI as well as the worker. A stale library entry may never silently enter a fit.
export function verifyHit(db:Catalog,q:Query,f:Fit){
 const b=q.base
 if(f.type!==b.type||f.sex!==b.sex||f.weapon?.id!==b.weapon?.id||f.weapon?.level!==b.weapon?.level)throw Error('武器或性别与搜索条件不符')
 if(!q.charms.some(c=>charmId(c)===charmId(f.charm)))throw Error('护石不在本次选择范围内')
 for(const p of parts){
  const a=f.armor[p]
  if(!a||q.exclude.includes(armorKey(p,a.id)))throw Error('防具不在候选范围')
  if(q.locks.includes(p)){
   if(b.armor[p]?.id!==a.id||b.armor[p]?.level!==a.level)throw Error('锁定部位已变化')
  }else if(db.armor[p][a.id]?.defs.length!==a.level)throw Error('防具强化等级不符')
 }
 const r=calculate(db,f)
 if(!satisfies(r,goalsOf(db,q.goals)))throw Error('实际技能不满足目标')
 return measure(f,r,b)
}

// Each requested effect may be granted by its own tree or by an ancestor.
// Different effects covered by one ancestor require that threshold only once.
function* routes(db:Catalog,goals:Step[],tick:()=>void):Generator<Plan>{
 const all=stepsOf(db)
 function sources(goal:Step){
  const choices=new Map<number,number>([[goal.tree,goal.n]])
  let more=true
  while(more){
   more=false
   for(const s of all)if(s.n<(choices.get(s.tree)??Infinity)&&s.grants.some(([t,n])=>n>=(choices.get(t)??Infinity))){
    choices.set(s.tree,s.n);more=true
   }
  }
  return [...choices.entries()]
 }
 const options=goals.map(sources).sort((a,b)=>a.length-b.length)
 const seen=new Set<string>()
 function* visit(i:number,targets:Map<number,number>):Generator<Plan>{
  tick()
  if(i===options.length){
   const row=[...targets.entries()].sort((a,b)=>a[0]-b[0])
   const key=JSON.stringify(row)
   if(!seen.has(key)){seen.add(key);yield row}
   return
  }
  if(options[i].some(([t,n])=>(targets.get(t)??0)>=n)){yield* visit(i+1,targets);return}
  for(const [t,n] of options[i]){
   const next=new Map(targets)
   next.set(t,Math.max(n,next.get(t)??0))
   yield* visit(i+1,next)
  }
 }
 yield* visit(0,new Map())
}

function poolsFor(db:Catalog,q:Query):Piece[][]{
 const excluded=new Set(q.exclude)
 return parts.map(p=>{
  const locked=q.locks.includes(p),keep=q.base.armor[p]
  return Object.values(db.armor[p]).filter(a=>possible(a,q.base,db)&&(!locked||a.id===keep?.id)&&!excluded.has(armorKey(p,a.id))).map(a=>{
   const lv=locked?keep!.level:a.defs.length
   return {a,lv,def:a.defs[lv-1],points:a.skills.filter(x=>x[2]<=lv).map(([t,n]):Pair=>[t,n])}
  }).sort((a,b)=>b.def-a.def||a.a.id-b.a.id)
 })
}
const val=(a:Piece,t:number)=>a.points.find(x=>x[0]===t)?.[1]??0
// Split on torso markers and armor-only enablers before using any slot or point bound.
function framesFor(db:Catalog,pools:Piece[][]){
 const out:Frame[]=[]
 const [secret,bonus]=db.rules.secret,[boost,scale]=db.rules.double
 const need=(t:number)=>Math.min(...db.trees[t].steps.filter(s=>s.n>0).map(s=>s.n))
 const ss=need(secret),bs=need(boost)
 const splits=pools.map(pool=>[pool.filter(x=>!x.a.torso),pool.filter(x=>x.a.torso)])
 for(let mask=0;mask<32;mask++){
  const groups=splits.map((g,i)=>g[(mask>>i)&1])
  if(groups.some(g=>!g.length))continue
  const copies=1+groups.filter(g=>g[0].a.torso).length
  for(const [sec,doubled] of [[true,true],[true,false],[false,true],[false,false]]){
   const mult=[1,1,copies,1,1,1,doubled?scale:1]
   let sets=groups
   for(const [t,minimum] of [[secret,sec?ss:0],[boost,doubled?bs-(sec?bonus:0):0]]){
    if(!minimum||sets.some(g=>!g.length))continue
    const max=sets.map((g,i)=>Math.max(...g.map(a=>val(a,t)))*mult[i+1])
    const total=max.reduce((a,b)=>a+b,0)
    if(total<minimum){sets=[];break}
    sets=sets.map((g,i)=>g.filter(a=>val(a,t)*mult[i+1]+total-max[i]>=minimum))
   }
   if(sets.length&&sets.every(g=>g.length))out.push({pools:sets,mult,secret:sec,double:doubled})
  }
 }
 return out
}
type GemMove={id:number;cost:number;add:number;impact:Pair[]}
function gemData(db:Catalog,plan:Plan){
 const moves:GemMove[][]=plan.map(()=>[])
 const index=new Map(plan.map(([t],i)=>[t,i]))
 for(const j of Object.values(db.jewels)){
  const impact:Pair[]=[]
  for(const [t,n] of j.skills){
   const i=index.get(t)
   if(i!==undefined)impact.push([i,n])
  }
  for(const [i,add] of impact)if(add>0)moves[i].push({id:j.id,cost:j.slots,add,impact})
 }
 const best=moves.map(row=>{
  const dp=[0,0,0,0]
  for(let n=1;n<=3;n++)for(const m of row)if(n>=m.cost)dp[n]=Math.max(dp[n],dp[n-m.cost]+m.add)
  return dp
 })
 // Integer weights keep the bound conservative and deterministic.
 const weights=moves.map(row=>row.length?Math.min(...row.map(x=>Math.floor(60*x.cost/x.add))):60)
 return {moves,best,weights}
}
type GemData=ReturnType<typeof gemData>
function weighted(g:GemData,holes:number,scale:number,values:number[]){
 return values.reduce((n,v,i)=>n+v*g.weights[i],60*holes*scale)
}

// Distribute actual jewels among seven independent bins. One legal witness
// per armor/charm combination is sufficient. Costs, both signs and bonuses matter.
function decorate(db:Catalog,f:Fit,frame:Frame,plan:Plan,g:GemData,totals:number[],tick:()=>void){
 const size=slots.map(s=>capacity(db,f,s)),mult=frame.mult
 const pre=totals.slice()
 if(frame.double)for(const [t,n] of f.charm?.skills??[]){
  const i=plan.findIndex(p=>p[0]===t)
  if(i>=0)pre[i]-=n*(mult[6]-1)
 }
 const memo=new Set<string>()
 const bonus=db.rules.secret[1]
 const deficit=(i:number)=>plan[i][1]-totals[i]-(frame.secret&&pre[i]!==0?bonus:0)
 function dfs():boolean{
  tick()
  let missing=-1,slack=Infinity,weight=0
  for(let i=0;i<plan.length;i++){
   const short=deficit(i)
   if(short<=0)continue
   const optimistic=plan[i][1]-totals[i]-(frame.secret?bonus:0)
   let max=0
   for(let b=0;b<7;b++)max+=mult[b]*g.best[i][size[b]]
   if(max<optimistic)return false
   weight+=g.weights[i]*Math.max(0,optimistic)
   if(max-optimistic<slack){slack=max-optimistic;missing=i}
  }
  if(missing===-1)return true
  let possible=0
  for(let b=0;b<7;b++)possible+=60*size[b]*mult[b]
  if(possible<weight)return false
  const key=size.join('')+'|'+totals.join(',')+(frame.secret&&frame.double?'|'+pre.join(','):'')
  if(memo.has(key))return false
  memo.add(key)
  const need=deficit(missing)
  const alternatives:{b:number;m:GemMove;score:number}[]=[]
  const seen=new Set<number>()
  const choices=g.moves[missing].slice()
  // With Neset, changing a pre-double zero to -1 can also grant the +2.
  if(frame.secret&&frame.double&&pre[missing]===0&&need<=bonus){
   for(const j of Object.values(db.jewels))if(j.skills.some(([t,n])=>t===plan[missing][0]&&n<0)){
    const impact=j.skills.map(([t,n]):Pair=>[plan.findIndex(p=>p[0]===t),n]).filter(p=>p[0]>=0)
    choices.push({id:j.id,cost:j.slots,add:0,impact})
   }
  }
  for(let b=0;b<7;b++){
   if(!size[b])continue
   const tag=size[b]+4*mult[b]
   if(seen.has(tag))continue
   seen.add(tag)
   for(const m of choices)if(m.cost<=size[b]){
    const n=m.add*mult[b]
    alternatives.push({b,m,score:100*Math.min(n,need)/m.cost+Math.min(n,need)*3-size[b]-(n>need?1:0)})
   }
  }
  alternatives.sort((a,b)=>b.score-a.score)
  for(const {b,m} of alternatives){
   const dest=f.jewels[slots[b]]
   dest.push(m.id);size[b]-=m.cost
   for(const [i,n] of m.impact){totals[i]+=n*mult[b];pre[i]+=n*(b===6?1:mult[b])}
   if(dfs())return true
   for(const [i,n] of m.impact){totals[i]-=n*mult[b];pre[i]-=n*(b===6?1:mult[b])}
   dest.pop();size[b]+=m.cost
  }
  return false
 }
 return dfs()
}

function groupsFor(db:Catalog,frame:Frame,plan:Plan,g:GemData){
 return frame.pools.map((list,p)=>{
  const groups=new Map<string,Group>()
  const scale=frame.mult[p+1]
  for(const a of list){
   const values=plan.map(([t])=>val(a,t)*scale)
   const holes=a.a.slots
   const id=[holes,val(a,db.rules.secret[0]),val(a,db.rules.double[0]),...values].join(',')
   const group=groups.get(id)
   if(group)group.items.push(a)
   else{
    const score=weighted(g,holes,scale,values)+a.def*.24+values.reduce((s,v)=>s+v*7,0)
    groups.set(id,{items:[a],values,holes,score})
   }
  }
  return [...groups.values()].sort((a,b)=>b.score-a.score)
 })
}

function searchPlan(db:Catalog,q:Query,frame:Frame,plan:Plan,g:GemData,tick:()=>void,leaf:()=>void,accept:(f:Fit)=>void){
 const dim=plan.length
 const mult=frame.mult
 const goal=plan.map(([t,n])=>n-(frame.secret?db.rules.secret[1]:0))
 const [secret,bonus]=db.rules.secret,[boost]=db.rules.double
 const gate=(t:number)=>db.trees[t].steps.find(x=>x.n>0)!.n
 const gate1=gate(secret),gate2=gate(boost)
 // Reject impossible no-decoration trees using the best legal contribution of each slot.
 if(!frame.upper){
  frame.upper=Array(Math.max(...Object.keys(db.trees).map(Number))+1).fill(0)
  for(const [i,items] of frame.pools.entries()){
   const best=new Map<number,number>()
   for(const a of items)for(const [t,n] of a.points)if(n>0)best.set(t,Math.max(best.get(t)??0,n))
   for(const [t,n] of best)frame.upper[t]+=mult[i+1]*n
  }
  const top=new Map<number,number>()
  for(const c of q.charms)for(const [t,n] of c?.skills??[])if(n>0)top.set(t,Math.max(top.get(t)??0,n))
  for(const [t,n] of top)frame.upper[t]+=mult[6]*n
 }
 if(plan.some(([t],i)=>!g.moves[i].length&&frame.upper![t]<goal[i]))return
 const groups=groupsFor(db,frame,plan,g)
 // Upper bounds for every suffix of the five armor slots. Ignore all jewel drawbacks here.
 const bound=Array.from({length:6},()=>Array(dim).fill(0) as number[])
 const combined=Array(6).fill(0) as number[]
 for(let i=4;i>=0;i--){
  const scale=mult[i+1]
  for(let t=0;t<dim;t++)bound[i][t]=bound[i+1][t]+Math.max(...groups[i].map(a=>a.values[t]+scale*g.best[t][a.holes]))
  combined[i]=combined[i+1]+Math.max(...groups[i].map(a=>weighted(g,a.holes,scale,a.values)))
 }
 const weaponSlots=capacity(db,q.base,'weapon')
 const picked:Group[]=[]
 const total:number[]=Array(dim).fill(0)
 const cap:number[]=Array(dim).fill(0)
 const f:Fit={...blank(),sex:q.base.sex,type:q.base.type,weapon:q.base.weapon,name:'自动配装'}
 let sample=false,remaining=0,ready=false
 function startWith(charm:Charm|null){
  f.charm=charm
  const cs=charm?.slots??0
  for(let t=0;t<dim;t++){
   total[t]=(charm?.skills.find(x=>x[0]===plan[t][0])?.[1]??0)*mult[6]
   cap[t]=g.best[t][weaponSlots]+g.best[t][cs]*mult[6]
  }
  const start=weaponSlots+cs*mult[6]
  visit(0,start,0,0)
 }
 // Round robin the most promising heads and charms before the full traversal.
 // The second pass restores all unvisited branches and equivalent variants.
 if(!frame.secret&&!frame.double&&mult[2]===1){
  sample=true
  const heads=groups[0]
  const count=Math.min(16,q.charms.length)
  for(const head of heads.slice(0,24)){
   groups[0]=[head]
   for(const c of q.charms.slice(0,count)){
    remaining=800;ready=false
    startWith(c)
   }
  }
  sample=false;groups[0]=heads
 }
 for(const c of q.charms)startWith(c)
 function visit(depth:number,space:number,se:number,bo:number){
  tick()
  let deficit=0
  for(let t=0;t<dim;t++){
   if(total[t]+cap[t]+bound[depth][t]<goal[t])return
   deficit+=(goal[t]-total[t])*g.weights[t]
  }
  if(deficit>combined[depth]+space*60)return
  if(depth===5){
   if((se>=gate1)!==frame.secret||((bo+(frame.secret?bonus:0))>=gate2)!==frame.double)return
   leaf()
   for(let i=0;i<5;i++){
    const a=picked[i].items[0]
    f.armor[parts[i]]={id:a.a.id,level:a.lv}
   }
   f.jewels=blank().jewels
   if(!decorate(db,f,frame,plan,g,total.slice(),tick))return
   // Equal groups have equal target and enabler points, capacity and torso behavior.
   // Recalculate the actual piece variants to expose side effects and defense.
   if(sample){accept(f);ready=true;return}
   function expand(i:number){
    tick()
    if(i===5){accept(f);return}
    for(const a of picked[i].items){
     f.armor[parts[i]]={id:a.a.id,level:a.lv}
     expand(i+1)
    }
   }
   expand(0)
   return
  }
  const scale=mult[depth+1]
  for(const row of groups[depth]){
   if(sample&&(ready||remaining--<=0))return
   picked[depth]=row
   for(let i=0;i<dim;i++){
    total[i]+=row.values[i];cap[i]+=g.best[i][row.holes]*scale
   }
   const a=row.items[0]
   visit(depth+1,space+row.holes*scale,se+val(a,secret)*scale,bo+val(a,boost)*scale)
   for(let i=0;i<dim;i++){
    total[i]-=row.values[i];cap[i]-=g.best[i][row.holes]*scale
   }
  }
 }
}

export function search(db:Catalog,query:Query,notify?:(p:Progress,hit?:Hit)=>void):Report{
 const q=clone(query)
 validate(db,q.base)
 const goals=goalsOf(db,q.goals)
 if(!q.charms.length)throw Error('请选择库中护石，或选择不带护石')
 if(q.charms.some(c=>c!==null&&!c.skills))throw Error('护石无效')
 for(const c of q.charms)if(c)validateCharm(db,c)
 const begin=performance.now()
 let last=begin,nodes=0,checks=0,layouts=0
 const hits:Hit[]=[],seen=new Set<string>()
 const stats=()=>({nodes,layouts,checks,found:hits.length,ms:Math.round(performance.now()-begin)})
 const limit={},timeout={}
 let reason:Report['reason']='done'
 function tick(){
  if(++nodes%512)return
  const now=performance.now()
  if(now-last>180){notify?.(stats());last=now}
  if(now-begin>=q.timeMs)throw timeout
 }
 function accept(f:Fit){
  const key=hitKey(f)
  if(seen.has(key))return
  const r=calculate(db,f)
  if(!satisfies(r,goals))return
  seen.add(key)
  const hit=measure(f,r,q.base)
  hits.push(hit)
  notify?.(stats(),hit)
  if(hits.length>=q.limit)throw limit
 }
 const pools=poolsFor(db,q)
 const frames=framesFor(db,pools)
 const sources=new Set(goals.map(s=>s.tree))
 for(const frame of frames)if(frame.secret||frame.double)frame.pools.forEach(pool=>pool.sort((a,b)=>b.def-a.def))
 const utility=(c:Charm|null)=>(c?.slots??0)*1.5+(c?.skills.reduce((s,[t,n])=>s+(sources.has(t)?n:0),0)??0)
 q.charms.sort((a,b)=>utility(b)-utility(a))
 try{
  // Try reusing every wearable current piece before exploring the remaining combinations.
  const current=pools.map((pool,i)=>pool.find(a=>a.a.id===q.base.armor[parts[i]]?.id))
  if(current.every(Boolean)){
   for(const c of q.charms){
    tick()
    const f={...blank(),sex:q.base.sex,type:q.base.type,weapon:q.base.weapon,charm:c,name:'自动配装'}
    current.forEach((x,i)=>f.armor[parts[i]]={id:x!.a.id,level:x!.lv})
    const r=calculate(db,f)
    const plan:Plan=goals.filter(s=>!r.via[s.tree]?.length||r.effects[s.tree].n<s.n).map(s=>[s.tree,s.n])
    const frame={secret:r.secret,double:r.double,mult:[1,1,r.torso,1,1,1,r.double?db.rules.double[1]:1],pools}
    const totals=plan.map(([t])=>{
      const native=current.reduce((n,a,i)=>n+val(a!,t)*frame.mult[i+1],0)
      return native+(c?.skills.find(x=>x[0]===t)?.[1]??0)*frame.mult[6]
    })
    checks++
    if(decorate(db,f,frame,plan,gemData(db,plan),totals,tick))accept(f)
   }
  }
  if(frames.length)for(const plan of routes(db,goals,tick)){
   const gems=gemData(db,plan)
   for(const frame of frames){
    layouts++
    searchPlan(db,q,frame,plan,gems,tick,()=>checks++,accept)
   }
  }
 }catch(e){
  if(e===timeout)reason='timeout'
  else if(e===limit)reason='limit'
  else throw e
 }
 return {...stats(),reason,hits}
}
