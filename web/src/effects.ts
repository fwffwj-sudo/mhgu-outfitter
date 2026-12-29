import {aliases,db,descriptions,norm} from './data'
import {tr} from './i18n'
import type {Step} from './engine'

// Torso Up is a property of an armor piece. Its guide entry must never
// become a threshold, an automatic goal or a saved skill.
const torso=db.trees[db.rules.torso[0]]
const marker:Step={tree:torso.id,id:-torso.id,n:0,name:torso.name,en:torso.english,usage:'通用',grants:[],
 desc:tr('每件胴倍多算一份胴部的技能点和珠子，包含负点。不复制防御、耐性与孔位。')}
const steps=Object.values(db.trees).flatMap(t=>t.steps).concat(marker)
export const byStep=new Map(steps.map(s=>[s.id,s]))
const children=new Map<number,Step[]>()
export const grants=(s:Step)=>children.get(s.id)??[]
const providers=new Map<number,Step[]>()
export const grantedBy=(s:Step)=>providers.get(s.id)??[]
const names=(s:Step)=>[s.name,...aliases(s),...db.stepNames[s.id]??[]].map(norm)
for(const s of steps){
 const effects=s.grants.map(([t,n])=>db.trees[t].steps.find(child=>child.n===n)!)
 children.set(s.id,effects)
 for(const effect of effects){
  const list=grantedBy(effect)
  list.push(s)
  providers.set(effect.id,list)
 }
}
const popular=[71,75,70,35,36,72,77,18,204,205,203]
const index=steps.map(s=>{
 const tree=db.trees[s.tree]
 const own=names(s)
 const fields=[...own,...aliases(tree),...tree.aliases,...grants(s).flatMap(names),
  ...descriptions.get(s.id)??[s.desc]].map(norm).join('|')
 return {s,own,fields,category:popular.includes(s.tree)?popular.indexOf(s.tree):popular.length+s.tree}
}).sort((a,b)=>a.category-b.category||b.s.n-a.s.n)

export function findEffects(input:string):Step[]{
 const words=input.trim().split(/\s+/).map(norm).filter(Boolean)
 const query=words.join('')
 const scored=index.filter(row=>words.every(w=>row.fields.includes(w)))
 if(query){
  const score=(row:typeof index[number])=>row.own.includes(query)?3:
   row.own.some(name=>name.includes(query))?2:aliases(db.trees[row.s.tree]).some(n=>norm(n).includes(query))?1:0
  scored.sort((a,b)=>score(b)-score(a))
 }
 return scored.map(row=>row.s)
}
