import {tr,language} from './i18n.ts'
import raw from './catalog.json?raw'
import type {Catalog,Charm,Fit,Pair,Part,Tree} from './engine'
import {sign,validate,validateCharm} from './engine'
export const catalogText=raw
type Texts={skills:Record<number,string>;charms:Record<number,string>;forms:Record<number,Record<string,string>>;descriptions:Record<number,[string,string]>}
export const db=JSON.parse(raw) as Catalog & {stepNames:Record<number,string[]>;localized:Texts}
const jpTypes:Record<number,string>={7:'大剣',8:'片手剣',9:'ハンマー',10:'ランス',11:'ヘビィボウガン',13:'ライトボウガン',14:'太刀',15:'スラッシュアックス',16:'ガンランス',17:'弓',18:'双剣',19:'狩猟笛',20:'操虫棍',21:'チャージアックス'}
const jpCharms=['','兵士の護石','闘士の護石','騎士の護石','城塞の護石','女王の護石','王の護石','龍の護石','英雄の護石','伝説の護石','天の護石']
const names=new WeakMap<object,string[]>()
export const aliases=(item:object)=>names.get(item)??[]
// Only localize display fields. The engine, worker, slot limits, filters and
// backups keep their original identifiers and internal style/gender values.
function display(item:{name:string},en:string,ja:string,extra:string[]=[]){
 names.set(item,[item.name,en,ja,...extra].filter(Boolean))
 if(language!=='zh')item.name=language==='ja'&&ja?ja:en
}
const words=db.localized
export const descriptions=new Map<number,string[]>()
for(const tree of Object.values(db.trees)){
 display(tree,tree.english,tree.ja)
 tree.aliases.push(...aliases(tree))
 for(const step of tree.steps){
  display(step,step.en,words.skills[step.id])
  descriptions.set(step.id,[step.desc,...words.descriptions[step.id]])
  tree.aliases.push(...aliases(step))
  if(language!=='zh')step.desc=words.descriptions[step.id][language==='ja'?1:0]
 }
 tree.aliases=[...new Set(tree.aliases)]
}
for(const a of Object.values(db.armor).flatMap(items=>Object.values(items))){
 display(a,a.en,a.ja)
 a.aliases.push(aliases(a)[0])
}
for(const j of Object.values(db.jewels))display(j,j.en,j.ja)
for(const c of Object.values(db.charms))display(c,words.charms[c.id],jpCharms[c.id])
for(const type of Object.values(db.types)){
 display(type,type.en,jpTypes[type.id])
 const forms=words.forms[type.id]
 for(const w of Object.values(type.lines)){
  const base=w.levels[0].form
  display(w,base,forms[base],[...new Set(w.levels.flatMap(l=>[l.form,forms[l.form],l.element]))])
  for(const level of w.levels){
   if(language==='ja')level.form=forms[level.form]||level.form
   level.element=level.element.replace(/[\u4e00-\u9fff]+/g,s=>tr(s))
  }
 }
}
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
  if(text.length>8_000_000)throw Error(tr('备份文件过大'))
  const x=JSON.parse(text)
  if(!x||x.version!==2||!Array.isArray(x.charms)||!Array.isArray(x.sets))throw Error(tr('请使用猎装工坊 v2 备份文件'))
  validate(db,x.draft)
  for(const c of x.charms)validateCharm(db,c)
  for(const f of x.sets)validate(db,f)
  if(new Set(x.charms.map(charmKey)).size!==x.charms.length||new Set(x.sets.map((f:Fit)=>f.name)).size!==x.sets.length)throw Error(tr('备份中存在重复项'))
  return {version:2,draft:x.draft,charms:x.charms,sets:x.sets}
}
