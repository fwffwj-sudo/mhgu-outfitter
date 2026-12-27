import raw from './catalog.json?raw'
import type {Catalog,Charm,Fit,Pair,Part,Tree} from './engine'
import {sign,validate,validateCharm} from './engine'
export const catalogText=raw
export const db=JSON.parse(raw) as Catalog & {stepNames:Record<number,string[]>}
export const norm=(s:string)=>s.normalize('NFKC').toLowerCase().replace(/[·•・\s【】\[\]]/g,'')
export const match=(s:string,q:string)=>q.trim().split(/\s+/).every(k=>norm(s).includes(norm(k)))
export const terms=(t:Tree)=>[t.name,...t.aliases,...t.steps.map(x=>x.name)].join('|')
export const treeIndex=Object.fromEntries(Object.values(db.trees).map(t=>[t.id,terms(t)]))
export const summary=(points:(Pair|[number,number,number])[])=>points.map(([t,n])=>db.trees[t].name+' '+sign(n)).join('　')
export const charmText=(c:Charm)=>summary(c.skills)
export const charmKey=(c:Charm)=>JSON.stringify([c.grade,c.skills,c.slots])
export function gear(f:Fit,p:Part){return db.armor[p][f.armor[p]?.id??0]}
export type Library={version:2;charms:Charm[];sets:Fit[];draft:Fit}
export const key='mhgu-workshop.local.v2'
export function readLibrary(text:string):Library{
  if(text.length>8_000_000)throw Error('备份文件过大')
  const x=JSON.parse(text)
  if(!x||x.version!==2||!Array.isArray(x.charms)||!Array.isArray(x.sets))throw Error('请使用猎装工坊 v2 备份文件')
  validate(db,x.draft)
  for(const c of x.charms)validateCharm(db,c)
  for(const f of x.sets)validate(db,f)
  if(new Set(x.charms.map(charmKey)).size!==x.charms.length||new Set(x.sets.map((f:Fit)=>f.name)).size!==x.sets.length)throw Error('备份中存在重复项')
  return {version:2,draft:x.draft,charms:x.charms,sets:x.sets}
}
