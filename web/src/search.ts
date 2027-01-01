import {armorLevel,reachable,unlocked,validStage,type Stage} from './progression.ts'
import {tr} from './i18n.ts'
import {blank,calculate,capacity,clone,parts,possible,slots,validate,validateCharm,type Armor,type Catalog,type Charm,type Fit,type Pair,type Part,type Step} from './engine.ts'

export type Query={
 base:Fit; goals:number[]; charms:(Charm|null)[]; locks:Part[]; exclude:string[]
 // Required step IDs are a subset of goals. Other goals keep their input order.
 // Older callers use priority=true for all optional, otherwise all required.
 required?:number[]; priority?:boolean
 minimum?:Record<number,number> // required target step ID -> minimum step ID
 noJewels?:boolean; stage?:Stage
}
export type Hit={fit:Fit;defense:number;left:number;changes:number;bad:number;used:number}
export type Progress={nodes:number;checks:number;found:bigint;ms:number;tested?:number;matched?:number[]}
export type Order='高防御'|'多余孔'|'少换装'
export type Page={start:bigint;total:bigint;hits:Hit[];order:Order}
export function resolvedQuery(q:Query,progress?:Progress|null):Query{
 if(!progress?.matched)return q
 // Even if a worker response is stale, never drop or relax a required step.
 const goals=[...new Set([...requiredIds(q).map(id=>q.minimum?.[id]??id),...progress.matched])]
 return {...q,goals,required:goals,minimum:undefined,priority:false}
}
const requiredIds=(q:Query)=>q.required??(q.priority?[]:q.goals)
type Plan=Pair[]
type Piece={a:Armor;lv:number;def:number;points:Pair[]}
type Frame={pools:Piece[][];mult:number[];secret:boolean;double:boolean}
type Group={values:number[];holes:number;items:Piece[];score:number;changed:number;profile:Profile}
type State=ReturnType<typeof calculate>
export const armorKey=(p:Part,id:number)=>p+'/'+id
export const charmId=(c:Charm|null)=>c?JSON.stringify([c.grade,c.slots,c.skills]):'none'
export const hitKey=(f:Fit)=>parts.map(p=>f.armor[p]?.id).join('-')+'|'+charmId(f.charm)
export const stepsOf=(d:Catalog)=>Object.values(d.trees).flatMap(t=>t.steps).filter(s=>s.n>0)
export function goalsOf(db:Catalog,ids:number[]){
 const byId=new Map(stepsOf(db).map(s=>[s.id,s]))
 const result=ids.map(id=>byId.get(id))
 if(!ids.length||result.some(x=>!x))throw Error(tr('请选择有效的发动技能'))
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
 if(b.weapon&&!reachable(db.types[b.type].lines[b.weapon.id].levels[b.weapon.level-1].g,q.stage))throw Error(tr('超出当前进度'))
 if(f.type!==b.type||f.sex!==b.sex||f.weapon?.id!==b.weapon?.id||f.weapon?.level!==b.weapon?.level)throw Error(tr('武器或性别与搜索条件不符'))
 if(!q.charms.some(c=>charmId(c)===charmId(f.charm)))throw Error(tr('护石不在本次选择范围内'))
 for(const p of parts){
  const a=f.armor[p]
  if(!a||q.exclude.includes(armorKey(p,a.id)))throw Error(tr('防具不在候选范围'))
  const level=armorLevel(db.armor[p][a.id],q.stage)
  if(!level||a.level>level)throw Error(tr('超出当前进度'))
  if(q.locks.includes(p)){
   if(b.armor[p]?.id!==a.id||b.armor[p]?.level!==a.level)throw Error(tr('锁定部位已变化'))
  }else if(level!==a.level)throw Error(tr('防具强化等级不符'))
 }
 for(const s of slots)for(const id of f.jewels[s]){
  if(q.noJewels||!db.jewels[id]||!unlocked(db.jewels[id].gate,q.stage))throw Error(tr('装饰珠不符合搜索条件'))
 }
 const r=calculate(db,f)
 if((q.goals.length||!q.stage)&&!satisfies(r,goalsOf(db,q.goals)))throw Error(tr('实际技能不满足目标'))
 return measure(f,r,b)
}

// Each requested effect may be granted by its own tree or by an ancestor.
// Different effects covered by one ancestor require that threshold only once.
function routes(db:Catalog,goals:Step[]){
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
 return goals.map(sources)
}

function poolsFor(db:Catalog,q:Query):Piece[][]{
 const excluded=new Set(q.exclude)
 return parts.map(p=>{
  const locked=q.locks.includes(p),keep=q.base.armor[p]
  return Object.values(db.armor[p]).filter(a=>possible(a,q.base,db)&&(!locked||a.id===keep?.id)&&!excluded.has(armorKey(p,a.id))).map(a=>{
   const cap=armorLevel(a,q.stage)
   const lv=locked?keep!.level:cap
   return {a,lv,cap,def:a.defs[lv-1],points:a.skills.filter(x=>x[2]<=lv).map(([t,n]):Pair=>[t,n])}
  }).filter(x=>x.lv>0&&x.lv<=x.cap).sort((a,b)=>b.def-a.def||a.a.id-b.a.id)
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

// Distribute actual jewels among seven independent bins. Find a minimum-cost witness
// per armor/charm combination is sufficient. Costs, both signs and bonuses matter.
function decorate(db:Catalog,f:Fit,frame:Frame,plan:Plan,g:GemData,totals:number[],tick:()=>void){
 const size=slots.map(s=>capacity(db,f,s)),mult=frame.mult
 const high=Math.max(...mult)
 const pre=totals.slice()
 if(frame.double)for(const [t,n] of f.charm?.skills??[]){
  const i=plan.findIndex(p=>p[0]===t)
  if(i>=0)pre[i]-=n*(mult[6]-1)
 }
 const memo=new Set<string>()
 const bonus=db.rules.secret[1]
 const deficit=(i:number)=>plan[i][1]-totals[i]-(frame.secret&&pre[i]!==0?bonus:0)
 function dfs(budget:number):boolean{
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
  // Try the smallest physical slot budget first. A copied chest socket still costs one.
  let room=budget,optimistic=0
  for(let b=high;b>=1&&room;b--)for(let k=0;k<7;k++)if(mult[k]===b){
   const n=Math.min(room,size[k]);optimistic+=60*n*b;room-=n
  }
  if(!budget||weight>optimistic)return false
  const key=budget+'|'+size.join('')+'|'+totals.join(',')+(frame.secret&&frame.double?'|'+pre.join(','):'')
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
   const tag=size[b]+4*mult[b]+(frame.double&&b===6?64:0)
   if(seen.has(tag))continue
   seen.add(tag)
   for(const m of choices)if(m.cost<=size[b]&&m.cost<=budget){
    const n=m.add*mult[b]
    alternatives.push({b,m,score:100*Math.min(n,need)/m.cost+Math.min(n,need)*3-size[b]-(n>need?1:0)})
   }
  }
  alternatives.sort((a,b)=>b.score-a.score)
  for(const {b,m} of alternatives){
   const dest=f.jewels[slots[b]]
   dest.push(m.id);size[b]-=m.cost
   for(const [i,n] of m.impact){totals[i]+=n*mult[b];pre[i]+=n*(b===6?1:mult[b])}
   if(dfs(budget-m.cost))return true
   for(const [i,n] of m.impact){totals[i]-=n*mult[b];pre[i]-=n*(b===6?1:mult[b])}
   dest.pop();size[b]+=m.cost
  }
  return false
 }
 const max=size.reduce((a,b)=>a+b,0)
  // Start at the most optimistic cost, ignoring negative effects and unusable splits.
 const minWeight=plan.reduce((n,[,points],i)=>n+g.weights[i]*Math.max(0,points-totals[i]-(frame.secret?bonus:0)),0)
 for(let budget=Math.ceil(minWeight/(60*high));budget<=max;budget++)if(dfs(budget))return true
 return false
}


// Count distinct item choices by defense. A node represents all completions of
// an equivalent search state. Parents share it, including its defense profiles.
type Profile={counts:number[];min:number;max:number}
function profile(items:Piece[]):Profile{
 const min=items[items.length-1].def,max=items[0].def
 const counts=Array(max-min+1).fill(0)
 for(const p of items)counts[p.def-min]++
 return {counts,min,max}
}
type Branch={group:Group;child:Node}
type Node={id:number;edges:Branch[];byLeft:Map<number,Profile>;changes:number[];count:number;mask:number;min:number;max:number}
type Root={node:Node;choices:(Charm|null)[];dress:(f:Fit)=>number}
type Bin={def:number;left:number;count:bigint}
function join(id:number,edges:Branch[]):Node{
 const byLeft=new Map<number,Profile>()
 let count=0
 const changes=[0,0,0,0,0,0]
 for(const {group:g,child:c} of edges){
  count+=g.items.length*c.count
  for(let k=0;k<c.changes.length;k++)if(c.changes[k])changes[k+g.changed]+=g.items.length*c.changes[k]
  for(const [left,p] of c.byLeft){
   const min=p.min+g.profile.min,max=p.max+g.profile.max
   const bin=byLeft.get(left)
   if(!bin)byLeft.set(left,{min,max,counts:[]})
   else{bin.min=Math.min(bin.min,min);bin.max=Math.max(bin.max,max)}
  }
 }
 if(!Number.isSafeInteger(count))throw Error(tr('防具组合数超出安全整数范围'))
 for(const p of byLeft.values())p.counts=Array(p.max-p.min+1).fill(0)
 for(const {group:g,child:c} of edges){
  const a=g.profile
  for(const [left,b] of c.byLeft){
   const out=byLeft.get(left)!
   const shift=a.min+b.min-out.min
   for(let i=0;i<a.counts.length;i++)if(a.counts[i]){
    const n=a.counts[i],at=shift+i
    for(let j=0;j<b.counts.length;j++)out.counts[at+j]+=n*b.counts[j]
   }
  }
 }
 let mask=0,min=Infinity,max=-Infinity
 for(const [left,p] of byLeft){
  mask|=1<<left
  min=Math.min(min,p.min);max=Math.max(max,p.max)
 }
 return {id,edges,byLeft,changes,count,mask,min,max}
}
// Once a whole charm is indexed only the root histograms are needed for
// ordering. Recover the requested defense slice lazily within that subtree.
type Slice=Map<Node,Map<number,number>>
function at(node:Node,left:number,def:number,slice:Slice):number{
 if(!(node.mask&(1<<left))||def<node.min||def>node.max)return 0
 const p=node.byLeft.get(left)
 if(p)return p.counts[def-p.min]??0
 let memo=slice.get(node)
 if(!memo){memo=new Map();slice.set(node,memo)}
 const prior=memo.get(def)
 if(prior!==undefined)return prior
 let sum=0
 for(const e of node.edges){
  const c=e.child,g=e.group.profile
  if(!(c.mask&(1<<left))||def<g.min+c.min||def>g.max+c.max)continue
  for(let j=0;j<g.counts.length;j++)if(g.counts[j])sum+=g.counts[j]*at(c,left,def-g.min-j,slice)
 }
 memo.set(def,sum)
 return sum
}
function choose(node:Node,def:number,left:number,few:boolean,offset:number,slice:Slice):Piece[]{
 if(!node.edges.length)return []
 for(const {group:g,child:c} of node.edges){
  if(!few&&!(c.mask&(1<<left)))continue
  for(const item of g.items){
   const rest=def-(few?g.changed:item.def)
   const count=(few?c.changes[rest]:at(c,left,rest,slice))??0
   if(offset>=count){offset-=count;continue}
   return [item,...choose(c,rest,left,few,offset,slice)]
  }
 }
 throw Error(tr('配装排序索引无效'))
}
function makeFit(base:Fit,charm:Charm|null,items:Piece[]){
 const f:Fit={...blank(),name:tr('自动配装'),type:base.type,sex:base.sex,weapon:base.weapon,charm}
 items.forEach((a,i)=>f.armor[parts[i]]={id:a.a.id,level:a.lv})
 return f
}
class Ranked {
 private roots:Root[]=[]
 private bins=new Map<number,Bin>()
 private changes=Array<bigint>(6).fill(0n)
 count=0n
 add(root:Root){
  const node=root.node
  this.roots.push(root)
  const copies=BigInt(root.choices.length)
  this.count+=copies*BigInt(node.count)
  node.changes.forEach((v,i)=>this.changes[i]+=copies*BigInt(v))
  for(const [left,p] of node.byLeft)for(let i=0;i<p.counts.length;i++)if(p.counts[i]){
   const def=i+p.min,key=def*32+left
   let bin=this.bins.get(key)
   if(!bin){bin={def,left,count:0n};this.bins.set(key,bin)}
   bin.count+=copies*BigInt(p.counts[i])
  }
 }
 page(db:Catalog,q:Query,order:Order,start:bigint,size:number):Page{
  const hits:Hit[]=[]
  if(start<0n||start>=this.count)start=0n
  let skip=start
  const few=order==='少换装'
  const rows=few?this.changes.map((count,def)=>({def,count,left:0})):
   Array.from(this.bins.values()).sort(order==='高防御'?
    (a,b)=>b.def-a.def||b.left-a.left:(a,b)=>b.left-a.left||b.def-a.def)
  const w=q.base.weapon,weaponDef=w?db.types[q.base.type].lines[w.id].levels[w.level-1].defense:0
  outer:for(const row of rows){
   if(skip>=row.count){skip-=row.count;continue}
   const slice:Slice=new Map()
   for(const {node,choices,dress} of this.roots){
    const p=node.byLeft.get(row.left)
    const n=few?node.changes[row.def]:p?.counts[row.def-p.min]
    if(!n)continue
    const copies=BigInt(choices.length),span=BigInt(n)*copies
    if(skip>=span){skip-=span;continue}
    for(let i=skip;i<span;i++){
     const items=choose(node,row.def,row.left,few,Number(i/copies),slice)
     const f=makeFit(q.base,choices[Number(i%copies)],items)
     const left=dress(f)
     const h=verifyHit(db,q,f)
     if(h.left!==left||(!few&&(h.left!==row.left||h.defense!==row.def+weaponDef)))
      throw Error(tr('排序与结算结果不一致'))
     hits.push(h)
     if(hits.length>=size)break outer
    }
    skip=0n
   }
  }
  return {start,total:this.count,order,hits}
 }
}

// Work in disjoint groups across ALL ways to obtain an effect, including
// composite skills. Two different routes never count the same equipment twice.
function* enumerate(db:Catalog,q:Query,rank:Ranked,progress:Progress,probe?:{found:boolean}){
 const goals=q.goals.length?goalsOf(db,q.goals):[]
 const alternatives=routes(db,goals)
 const trees=[...new Set(alternatives.flat().map(x=>x[0]))]
 const index=new Map(trees.map((t,i)=>[t,i]))
 const options=alternatives.map(row=>row.map(([t,n]):Pair=>[index.get(t)!,n]))
 const data=gemData(db,trees.map(t=>[t,0]))
 const jewelTrees=new Set(Object.values(db.jewels).flatMap(j=>j.skills.map(x=>x[0])))
 const mutable=trees.map(t=>jewelTrees.has(t))
 const [secret,bonus]=db.rules.secret,[boost]=db.rules.double
 const gate=(t:number)=>db.trees[t].steps.find(x=>x.n>0)!.n
 const gate1=gate(secret),gate2=gate(boost)
 const pools=poolsFor(db,q)
 const frames=framesFor(db,pools)
 const sourceSet=new Set(goals.map(s=>s.tree))
 const utility=(c:Charm|null)=>(c?.slots??0)*1.5+(c?.skills.reduce((s,[t,n])=>s+(sourceSet.has(t)?n:0),0)??0)
 const charms=[...new Map(q.charms.map(c=>[charmId(c),c])).values()].sort((a,b)=>utility(b)-utility(a))
 const dim=trees.length
 const weaponSlots=capacity(db,q.base,'weapon')
 const gemPlans=new Map<string,GemData>()
 const gemTick=()=>{progress.nodes++;work++}
 const need=trees.map((_,i)=>Math.min(...options.flat().filter(x=>x[0]===i).map(x=>x[1])))
 // Irrelevant secondary skills and charm grades never change the targets.
 // Retain the actual library records for counting and for later reconstruction.
 const grouped=new Map<string,{c:Charm|null;choices:(Charm|null)[];values:number[]}>()
 for(const c of charms){
  const values=trees.map(t=>c?.skills.find(x=>x[0]===t)?.[1]??0)
  const key=[c?.slots??0,...values].join(',')
  const group=grouped.get(key)
  if(group)group.choices.push(c)
  else grouped.set(key,{c,choices:[c],values})
 }
 const candidates=Array.from(grouped.values())
 let work=0
 for(const frame of frames){
  const {mult}=frame
  const plus=frame.secret?bonus:0
  // Upper bounds include the available jewels and the greatest possible charm
  // contribution. They can overestimate, but never exclude a feasible route.
  const maxima=frame.pools.map((list,p)=>trees.map((t,i)=>
   Math.max(...list.map(a=>mult[p+1]*(val(a,t)+data.best[i][a.a.slots])))))
  const top=trees.map((_,i)=>maxima.reduce((n,m)=>n+m[i],plus+data.best[i][weaponSlots]))
  const viable=candidates.filter(({c,values})=>options.every(row=>row.some(([i,n])=>
   top[i]+mult[6]*(values[i]+data.best[i][c?.slots??0])>=n)))
  if(!viable.length)continue
  const upper=top.slice()
  for(let i=0;i<dim;i++){
   let hi=-Infinity
   for(const x of viable)hi=Math.max(hi,x.values[i]+data.best[i][x.c?.slots??0])
   upper[i]+=hi*mult[6]
  }
  const active=options.map(row=>row.filter(([i,n])=>upper[i]>=n))
  const groups=frame.pools.map((list,p)=>{
   const byKey=new Map<string,Group>()
   const scale=mult[p+1]
   for(const a of list){
    const holes=a.a.slots
    const values=trees.map((t,i)=>{
     const v=val(a,t)*scale
     // If this piece already rules out an unjewelable tree, all such values
     // are equivalent. Keep one safe upper bound for that impossible route.
     if(!mutable[i])return Math.max(v,need[i]-1-(upper[i]-maxima[p][i]))
     return v
    })
    const changed=Number(q.base.armor[parts[p]]?.id!==a.a.id)
    const key=[holes,changed,val(a,secret),val(a,boost),...values].join(',')
    const found=byKey.get(key)
    if(found){found.items.push(a);continue}
    const score=weighted(data,holes,scale,values)+a.def*.25
    byKey.set(key,{values,holes,items:[a],score,changed,profile:profile([a])})
   }
   const out=Array.from(byKey.values())
   for(const group of out)group.profile=profile(group.items)
   return out.sort((a,b)=>b.score-a.score)
  })
  const suffix=Array.from({length:6},()=>Array(dim).fill(0) as number[])
  for(let p=4;p>=0;p--){
   for(let i=0;i<dim;i++)suffix[p][i]=suffix[p+1][i]+maxima[p][i]
  }
  const picked:Group[]=[]
  const total=Array(dim).fill(0) as number[]
  const extra=Array(dim).fill(0) as number[]
  const joint=new Map<number|string,number[]>()
  let charm:Charm|null=null,choices:(Charm|null)[]=[]
  // A unique remaining source must meet its own threshold. Count it only
  // once even if several effects are provided by that source.
  const forced=Array(dim).fill(0) as number[]
  function feasible(depth:number,space:number){
   forced.fill(0)
   let weight=0,mask=0
   for(const row of active){
    let only=-1,n=0
    for(const [i,at] of row){
     if(total[i]+extra[i]+suffix[depth][i]+plus<at)continue
     if(only!==-1){only=-2;break}
     only=i;n=at
    }
    if(only===-1)return false
    if(only>=0)forced[only]=Math.max(forced[only],n)
   }
   for(let i=0;i<dim;i++)if(forced[i]){
    mask|=1<<i
    weight+=(forced[i]-plus-total[i])*data.weights[i]
   }
   if(weight<=space*60)return true
   // Do not lose the joint slot bound on large queries with many compound
   // routes. A 32-bit mask alone would alias different sets of required trees.
   const key=dim<=30?mask:forced.map(n=>n?1:0).join('')
   let bound=joint.get(key)
   if(!bound){
    bound=Array<number>(6).fill(0)
    for(let p=4;p>=0;p--)bound[p]=bound[p+1]+Math.max(...groups[p].map(g=>
     g.values.reduce((n,v,i)=>n+(forced[i]?v*data.weights[i]:0),60*g.holes*mult[p+1])))
    joint.set(key,bound)
   }
   return weight<=space*60+bound[depth]
  }
  function solveFit(f:Fit,points:number[],room:number[],tick:()=>void):number{
   const plans=active.map(row=>row.filter(([i,n])=>points[i]+room[i]+plus>=n))
    .filter(row=>!row.some(([i,n])=>!mutable[i]&&points[i]+(points[i]!==0?plus:0)>=n))
   let best=-1,winning=f.jewels
   const required=new Map<number,number>()
   function solve(depth:number){
    if(best===0)return
    if(depth<plans.length){
     const row=plans[depth]
     if(row.some(([i,n])=>(required.get(i)??0)>=n)){solve(depth+1);return}
     for(const [i,n] of row){
      const prev=required.get(i)
      required.set(i,n)
      solve(depth+1)
      if(prev===undefined)required.delete(i)
      else required.set(i,prev)
     }
     return
    }
    const plan=[...required.entries()].map(([i,n]):Pair=>[trees[i],n])
    const key=plan.join('/')
    let gems=gemPlans.get(key)
    if(!gems){gems=gemData(db,plan);gemPlans.set(key,gems)}
    f.jewels=blank().jewels
    if(!decorate(db,f,frame,plan,gems,[...required.keys()].map(i=>points[i]),tick))return
    const r=calculate(db,f)
    if(!satisfies(r,goals))throw Error(tr('技能来源与结算结果不一致'))
    if(best===-1||r.total-r.left<best){best=r.total-r.left;winning=f.jewels}
   }
   solve(0)
   f.jewels=winning
   return best===-1?-1:slots.reduce((n,s)=>n+capacity(db,f,s),0)-best
  }
  // Reconstruct a witness just for visible rows using their actual socket order.
  function dress(f:Fit){
   const points=trees.map(t=>mult[6]*(f.charm?.skills.find(x=>x[0]===t)?.[1]??0))
   parts.forEach((p,k)=>{
    const a=f.armor[p]!
    for(const [t,n,lv] of db.armor[p][a.id].skills){
     const i=index.get(t)
     if(i!==undefined&&lv<=a.level)points[i]+=n*mult[k+1]
    }
   })
   const room=trees.map((_,i)=>slots.reduce((sum,s,k)=>sum+mult[k]*data.best[i][capacity(db,f,s)],0))
   return solveFit(f,points,room,()=>{})
  }

  const gates=[secret,boost].map(t=>{
   const a=Array(6).fill(0)
   for(let p=4;p>=0;p--)a[p]=a[p+1]+mult[p+1]*Math.max(...groups[p].map(g=>val(g.items[0],t)))
   return a
  })
  // Fixed-width keys avoid retaining a chain of one string per skill in
  // every memoized state. Shape uses two bytes, point zero is encoded as 128.
  // Reserve zero for a tree which cannot possibly reach its activation gate.
  const codes=Array<number>(dim+4)
  const memo=Array.from({length:6},()=>new Map<string,Node|null>())
  const intern=Array.from({length:6},()=>new Map<string,Node>())
  const ends=new Map<number,Node>()
  const empty=new Map<number,Profile>()
  let serial=0
  function end(left:number){
   let node=ends.get(left)
   if(!node){
    node={id:++serial,count:1,mask:1<<left,min:0,max:0,changes:[1],edges:[],byLeft:new Map([[left,{min:0,max:0,counts:[1]}]])}
    ends.set(left,node)
   }
   return node
  }
  // Only the multiset of socket capacities matters for interchangeable pieces.
  // The copied chest and the charm retain their own multipliers.
  function* visit(depth:number,space:number,se:number,bo:number,shape:number):Generator<void,Node|null>{

   if(se+gates[0][depth]<gate1)se=-100
   if(bo+gates[1][depth]+plus<gate2)bo=-100
   if((frame.secret&&se<0)||(frame.double&&bo<0))return null
   if(depth===5&&((se>=gate1)!==frame.secret||(bo+plus>=gate2)!==frame.double))return null
   codes[0]=shape&255;codes[1]=shape>>>8;codes[2]=se+128;codes[3]=bo+128
   for(let i=0;i<dim;i++){
    // A tree without jewels which can no longer activate is irrelevant to
    // every continuation. Canonicalize it before hitting the suffix cache.
    const v=total[i]+128
    if(v<=0||v>65535)throw Error(tr('超出当前技能点数的编码范围'))
    codes[i+4]=!mutable[i]&&total[i]+suffix[depth][i]+plus<need[i]?0:v
   }
   const key=String.fromCharCode(...codes)
   const cache=memo[depth]
   const saved=cache.get(key)
   if(saved!==undefined)return saved
   let result:Node|null=null
   if(depth===5){
    progress.checks++
    const left=solveFit(makeFit(q.base,charm,picked.map(g=>g.items[0])),total,extra,gemTick)
    if(left>=0&&probe){
     // A verified witness is enough for feasibility. Stop before building
     // ranking histograms, even for a very common single skill.
     probe.found=true
     yield
     return null
    }
    if(left>=0)result=end(left)
   }else{
    const scale=mult[depth+1]
    const edges:Branch[]=[]
    let signature=''
    for(let k=0;k<groups[depth].length;k++){
     const group=groups[depth][k]
     const p=group.items[0]
     picked[depth]=group
     for(let i=0;i<dim;i++){
      total[i]+=group.values[i];extra[i]+=scale*data.best[i][group.holes]
     }
     const code=scale===1?1<<(3*group.holes):4096*(group.holes+1)
     const available=space+scale*group.holes
     progress.nodes++
     if(++work>=2048){work=0;yield}
     const child=feasible(depth+1,available)?
      yield* visit(depth+1,available,se+scale*val(p,secret),bo+scale*val(p,boost),shape+code):null
     for(let i=0;i<dim;i++){
      total[i]-=group.values[i];extra[i]-=scale*data.best[i][group.holes]
     }
     if(!child)continue
     if(!depth){
      rank.add({node:join(++serial,[{group,child}]),choices,dress})
      yield
     }else{
      edges.push({group,child})
      signature+=k+':'+child.id+','
     }
    }
    if(edges.length){
     result=intern[depth].get(signature)??null
     if(!result){
      result=join(++serial,edges)
      intern[depth].set(signature,result)
     }
    }
   }
   // Old computation states are disposable. Completed results remain reachable
   // from the rank index, including all variant pieces, regardless of cache size.
   if(cache.size>=150000)cache.clear()
   cache.set(key,result)
   return result
  }
  for(const candidate of viable){
   charm=candidate.c;choices=candidate.choices
   for(const m of memo)m.clear()
   for(let i=0;i<dim;i++){
    total[i]=mult[6]*candidate.values[i]
    extra[i]=data.best[i][weaponSlots]+mult[6]*data.best[i][charm?.slots??0]
   }
   const initialSpace=weaponSlots+mult[6]*(charm?.slots??0)
   if(feasible(0,initialSpace))yield* visit(0,initialSpace,0,0,0)
   for(const m of intern){
    for(const node of m.values())node.byLeft=empty
    m.clear()
   }
   yield
  }
  for(const m of [...memo,...intern])m.clear()
 }
}
// Never freeze a particular witness: later goals can use different equipment
// and jewels while preserving every already accepted threshold.
function* canEquip(db:Catalog,q:Query,goals:number[],progress:Progress){
 const probe={found:false}
 for(const _ of enumerate(db,{...q,goals},new Ranked(),progress,probe)){
  if(probe.found)return true
  yield
 }
 return false
}

function* solve(db:Catalog,q:Query,rank:Ranked,progress:Progress){
 // First try the ideal vector. All fallback probes preserve every floor.
 yield* enumerate(db,q,rank,progress)
 if(rank.count||!q.goals.length)return
 const targets=goalsOf(db,q.goals)
 const hard=targets.filter(s=>requiredIds(q).includes(s.id))
 const keep=hard.map(s=>q.minimum?.[s.id]??s.id)
 const upgrades=hard.filter((s,i)=>s.id!==keep[i])
 const order=[...upgrades,...targets.filter(s=>!requiredIds(q).includes(s.id))]
 if(!order.length)return
 if(keep.length&&!(yield* canEquip(db,q,keep,progress)))return
 for(const [i,goal] of order.entries()){
  progress.tested=i
  yield
  const index=hard.indexOf(goal)
  const floor=index<0?0:db.trees[goal.tree].steps.find(s=>s.id===keep[index])!.n
  const tiers=db.trees[goal.tree].steps.filter(s=>s.n>floor&&s.n<=goal.n).sort((a,b)=>b.n-a.n)
  for(const tier of tiers){
   const trial=keep.slice()
   trial[index<0?trial.length:index]=tier.id
   if(trial.length===targets.length&&targets.every(t=>trial.includes(t.id)))continue
   if(yield* canEquip(db,q,trial,progress)){
    keep[index<0?keep.length:index]=tier.id
    break
   }
  }
 }
 progress.tested=order.length
 progress.matched=keep
 if(keep.length)yield* enumerate(db,{...q,goals:keep},rank,progress)
}

// A resumable search owns the compact rank index. Only a requested window
// of actual fits ever crosses the worker boundary.
export function createSearch(db:Catalog,query:Query){
 const q=clone(query)
 validate(db,q.base)
 const {weapon,type}=q.base
 if(weapon&&!reachable(db.types[type].lines[weapon.id].levels[weapon.level-1].g,q.stage))throw Error(tr('超出当前进度'))
 if(q.stage&&!validStage(q.stage))throw Error(tr('超出当前进度'))
 const targets=q.stage&&!q.goals.length?[]:goalsOf(db,q.goals)
 for(const [id,min] of Object.entries(q.minimum??{})){
  const goal=targets.find(t=>t.id===+id)
  if(!goal||!requiredIds(q).includes(+id)||!db.trees[goal.tree].steps.some(t=>t.id===min&&t.n>0&&t.n<=goal.n))
   throw Error(tr('请选择有效的发动技能'))
 }
 // Filter the entire jewel catalog before deriving any bounds or witnesses.
 if(q.noJewels||q.stage)db={...db,jewels:q.noJewels?{}:Object.fromEntries(
  Object.entries(db.jewels).filter(([,j])=>unlocked(j.gate,q.stage)))}
 if(requiredIds(q).some(id=>!q.goals.includes(id)))throw Error(tr('请选择有效的发动技能'))
 if(!q.charms.length)throw Error(tr('请选择库中护石，或选择不带护石'))
 for(const c of q.charms)if(c!==null)validateCharm(db,c)
 const rank=new Ranked()
 const progress:Progress={nodes:0,checks:0,found:0n,ms:0}
 const it=solve(db,q,rank,progress)
 let done=false
 return {
  advance(ms=50){
   const start=performance.now()
   do{done=!!it.next().done}while(!done&&performance.now()-start<ms)
   progress.ms+=performance.now()-start
   progress.found=rank.count
   return {...progress,done}
  },
  page(order:Order,start=0n,size=12){return rank.page(db,resolvedQuery(q,progress),order,start,size)}
 }
}
