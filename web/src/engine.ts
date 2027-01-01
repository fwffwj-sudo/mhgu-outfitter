import {tr} from './i18n.ts'
export const parts = ['head','chest','arms','waist','legs'] as const
export const slots = ['weapon',...parts,'charm'] as const
export type Part=typeof parts[number]
export type Slot=typeof slots[number]
export type Points=Record<number,number>
export type Pair=[number,number]
export type Gender='男'|'女'
export type Pick={id:number; level:number}
export type Gate=[number|null,number|null,number|null]
export type Armor={g:number[][];make:number[];partial:boolean;stages:[number,...Gate][];uncertain:boolean;event:boolean;id:number;name:string;en:string;ja:string;series:string;sex:string;style:string;fit:string;rare:number;slots:number;res:number[];torso:boolean;defs:number[];skills:[number,number,number][];aliases:string[]}
export type Level={g:number[];make:number[];cost:number[];prev:[number,number,number]|null;form:string;slots:number;attack:number;defense:number;affinity:string;element:string}
export type Weapon={id:number;name:string;rare:number;levels:Level[]}
export type Step={id:number;tree:number;n:number;name:string;en:string;desc:string;usage:string;grants:Pair[]}
export type Tree={id:number;name:string;english:string;ja:string;aliases:string[];steps:Step[]}
export type Charm={grade:number;skills:Pair[];slots:number}
export type Jewel={gate:Gate;id:number;name:string;en:string;ja:string;slots:number;skills:Pair[]}
export type Catalog={
  upgrades:Record<number,number[][]>
  materials:Record<number,[string,string,string,number[],([string,number,number?]|null)[]]>
  quests:Record<number,[string,string,string,number[],string[]]>
  hash:string;trees:Record<number,Tree>;jewels:Record<number,Jewel>;armor:Record<Part,Record<number,Armor>>
  types:Record<number,{id:number;name:string;style:string;en:string;lines:Record<number,Weapon>}>
  charms:Record<number,{id:number;name:string;slots:number;limits:Record<number,number[]>}>
  rules:Record<'double'|'secret'|'torso',Pair>
}
export type Fit={
  name:string; sex:Gender; type:number; weapon:Pick|null; armor:Partial<Record<Part,Pick>>
  charm:Charm|null; jewels:Record<Slot,number[]>
}
export const label:Record<Slot,string>={weapon:tr('武器'),head:tr('头部'),chest:tr('胴部'),arms:tr('腕部'),waist:tr('腰部'),legs:tr('脚部'),charm:tr('护石')}
export const sign=(n:number)=>n>0?'+'+n:String(n)
export const clone=<T>(v:T):T=>JSON.parse(JSON.stringify(v))
export const makeSlots=<T>(f:(s:Slot)=>T)=>Object.fromEntries(slots.map(s=>[s,f(s)])) as Record<Slot,T>
export function blank():Fit{
  return {name:tr('新配装'),sex:'男',type:14,weapon:null,armor:{},charm:null,jewels:makeSlots(()=>[])}
}
export function possible(item:Armor,fit:Fit,db:Catalog){
  return (item.sex==='通用'||item.sex===fit.sex)&&(item.fit==='通用'||item.fit===db.types[fit.type].style)
}
export function capacity(db:Catalog,f:Fit,s:Slot){
  if(s==='weapon')return f.weapon?db.types[f.type].lines[f.weapon.id].levels[f.weapon.level-1].slots:0
  if(s==='charm')return f.charm?.slots??0
  const item=f.armor[s]
  return item?db.armor[s][item.id].slots:0
}
export function wholeSet(db:Catalog,f:Fit,id:number) {
  return parts.every(p=>db.armor[p][id]&&possible(db.armor[p][id],f,db))
}
export function fillSet(db:Catalog,f:Fit,id:number,lv?:number){
  if(!wholeSet(db,f,id)) throw Error(tr('该系列没有可穿戴的完整五件'))
  for(const p of parts)f.armor[p]={id,level:lv??db.armor[p][id].defs.length}
}
// Keep current jewels if they still fit. Ask the UI to confirm all removals at once.
export function adapt(db:Catalog,f:Fit){
  const lost:string[]=[]
  for(const p of parts){
    const item=f.armor[p]
    if(item&&!possible(db.armor[p][item.id],f,db)){
      lost.push(db.armor[p][item.id].name)
      delete f.armor[p]
    }
  }
  for(const s of slots){
    let free=capacity(db,f,s)
    f.jewels[s]=f.jewels[s].filter(id=>{
      const j=db.jewels[id]
      if(free<j.slots){lost.push(j.name);return false}
      free-=j.slots
      return true
    })
  }
  return lost
}
function requireValid(ok:unknown,message:string):asserts ok{
  if(!ok)throw Error(message)
}
const integer=Number.isSafeInteger
function exactShape(x:unknown,allowed:string[]){
  return x!==null&&typeof x==='object'&&!Array.isArray(x)&&Object.keys(x).every(k=>allowed.includes(k))
}
export function validateCharm(db:Catalog,c:Charm){
  requireValid(exactShape(c,['grade','skills','slots'])&&integer(c.grade)&&db.charms[c.grade],tr('请选择护石种类'))
  const spec=db.charms[c.grade]
  requireValid(integer(c.slots)&&c.slots>=0&&c.slots<=spec.slots,tr('护石孔数超出该种类上限'))
  requireValid(Array.isArray(c.skills)&&c.skills.length>=1&&c.skills.length<=2,tr('护石需要 1 至 2 个技能系'))
  const used=new Set<number>()
  c.skills.forEach((pair,i)=>{
    requireValid(Array.isArray(pair)&&pair.length===2&&pair.every(integer),tr('护石点数格式有误'))
    const [t,v]=pair,r=spec.limits[t]
    requireValid(!used.has(t),tr('两个位置不能是同一技能系'))
    requireValid(r&&r[2*i+1]!==0,tr('第 ')+(i+1)+tr(' 技能不在可选范围'))
    requireValid(v!==0&&v>=r[2*i]&&v<=r[2*i+1],db.trees[t].name+tr(' 点数范围为 ')+sign(r[2*i])+tr(' 至 ')+sign(r[2*i+1])+tr('，不能为零'))
    used.add(t)
  })
}
export function validate(db:Catalog,f:Fit){
  requireValid(exactShape(f,['name','type','sex','weapon','armor','charm','jewels'])&&
    typeof f.name==='string'&&f.name.trim()&&f.name.length<=48&&['男','女'].includes(f.sex)&&integer(f.type)&&db.types[f.type]&&
    (f.weapon===null||typeof f.weapon==='object'),tr('配装信息无效'))
  requireValid(exactShape(f.armor,[...parts])&&exactShape(f.jewels,[...slots]),tr('配装部位无效'))
  if(f.charm!==null)validateCharm(db,f.charm)
  for(const s of slots){
    if(s!=='charm'){
      const item=s==='weapon'?f.weapon:f.armor[s]
      if(item!==undefined&&!(s==='weapon'&&item===null)){
        requireValid(item,tr('装备部位数据缺失'))
        requireValid(exactShape(item,['id','level'])&&integer(item.id)&&integer(item.level)&&item.level>0,tr('装备数据格式无效'))
        if(s==='weapon'){
          const w=db.types[f.type].lines[item.id]
          requireValid(w&&w.levels[item.level-1],tr('武器或强化等级无效'))
        }else{
          const a=db.armor[s][item.id]
          requireValid(a&&item.level<=a.defs.length&&possible(a,f,db),label[s]+tr('防具、等级或穿戴条件不符'))
        }
      }
    }
    const jewels=f.jewels[s]
    requireValid(Array.isArray(jewels)&&jewels.length<=3&&jewels.every(x=>integer(x)&&db.jewels[x]),tr('无效的装饰珠'))
    requireValid(jewels.reduce((n,id)=>n+db.jewels[id].slots,0)<=capacity(db,f,s),label[s]+tr('孔数不足'))
  }
}
export function reached(tree:Tree,n:number){
  let result:Step|undefined
  for(const step of tree.steps){
    if((step.n>0?n>=step.n:n<=step.n)&&Math.abs(step.n)>Math.abs(result?.n??0))result=step
  }
  return result
}
export type Contribution={source:string;value:number;factor:number}
export function calculate(db:Catalog,f:Fit){
  validate(db,f)
  const res=[0,0,0,0,0],points:Points={},source:Record<number,Contribution[]>={}
  const free=makeSlots(s=>capacity(db,f,s)),total=Object.values(free).reduce((a,b)=>a+b,0)
  const gear=(p:Part)=>db.armor[p][f.armor[p]?.id??0]
  const torsoParts=parts.filter(p=>gear(p)?.torso)
  const torso=1+torsoParts.length
  const weapon=f.weapon?db.types[f.type].lines[f.weapon.id].levels[f.weapon.level-1]:null
  let armorDef=0
  function credit(t:number,n:number,who:string,mult=1){
    points[t]=(points[t]??0)+mult*n
    ;(source[t]??=[]).push({source:who,value:n,factor:mult})
  }
  const locked:{part:Part;tree:number;level:number;n:number}[]=[]
  const tal:{tree:number;n:number;who:string}[]=[]
  for(const s of slots){
    const add=(t:number,n:number,who:string)=>{
      if(s==='charm')tal.push({tree:t,n,who})
      else credit(t,n,who,s==='chest'?torso:1)
    }
    if(s==='charm'){
      for(const [t,n] of f.charm?.skills??[])add(t,n,tr('护石原生'))
    }else if(s!=='weapon'&&f.armor[s]){
      const a=gear(s),lv=f.armor[s]!.level
      armorDef+=a.defs[lv-1]
      a.res.forEach((v,i)=>res[i]+=v)
      for(const [t,n,start] of a.skills){
        if(lv>=start)add(t,n,label[s]+' · '+a.name)
        else locked.push({part:s,tree:t,level:start,n})
      }
    }
    for(const id of f.jewels[s]){
      const j=db.jewels[id]
      free[s]-=j.slots
      for(const [t,n] of j.skills)add(t,n,label[s]+' · '+j.name)
    }
  }
  const [secID,bonus]=db.rules.secret,[doubleID,factor]=db.rules.double
  // Both enabling trees belong to armor only. Check the pre-double sum for zero totals.
  const secret=!!reached(db.trees[secID],points[secID]??0)
  const double=!!reached(db.trees[doubleID],(points[doubleID]??0)+(secret?bonus:0))
  const pre={...points}
  for(const {tree,n,who} of tal){
    pre[tree]=(pre[tree]??0)+n
    credit(tree,n,who,double?factor:1)
  }
  if(secret)for(const [key,v] of Object.entries(pre))if(v!==0)credit(+key,bonus,tr('秘术 · 技能加点'))
  const active:Record<number,Step>={},effects:Record<number,Step>={},via:Record<number,string[]>={}
  const visited=new Set<number>()
  function grant(step:Step,parent?:string){
    const t=step.tree
    if(!effects[t]||step.n>effects[t].n){
      effects[t]=step
      via[t]=[]
    }
    if(step.n===effects[t].n&&parent&&!via[t].includes(parent))via[t].push(parent)
    if(visited.has(step.id))return
    visited.add(step.id)
    for(const [child,edge] of step.grants){
      const action=db.trees[child].steps.find(x=>x.n===edge)
      if(!action)throw Error(tr('无效的复合技能关系'))
      grant(action,step.name)
    }
  }
  for(const [id,v] of Object.entries(points)){
    const step=reached(db.trees[+id],v)
    if(step){active[+id]=step;grant(step)}
  }
  return {points,active,effects,via,source,secret,double,torso,torsoParts,locked,free,total,
    left:Object.values(free).reduce((a,b)=>a+b,0),res,weapon,armorDef,defense:armorDef+(weapon?.defense??0)}
}
export function example(db:Catalog,id:number):Fit{
  const f=blank()
  f.weapon={id:103,level:3}
  if(id===0){
    f.name=tr('螳螂太刀 · 会心流')
    fillSet(db,f,1066)
    f.charm={grade:10,slots:2,skills:[[71,4],[70,6]]}
    f.jewels.arms=[2774];f.jewels.legs=[2774]
    f.jewels.head=[2763];f.jewels.chest=[2763]
  }else if(id===1){
    f.name=tr('胴倍演示 · 三倍攻击珠')
    f.armor={head:{id:137,level:1},arms:{id:188,level:1},chest:{id:512,level:1},
      waist:{id:1066,level:1},legs:{id:1066,level:1}}
    f.jewels.chest=[2669]
  }else{
    f.name=id===2?tr('红兜 · 旧二名'):tr('青电主 · 新二名')
    fillSet(db,f,id===2?617:1114,id===2?6:4)
  }
  return f
}
