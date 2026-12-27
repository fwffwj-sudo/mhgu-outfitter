import {readFileSync} from 'node:fs'
export const db=JSON.parse(readFileSync(new URL('../src/catalog.json',import.meta.url),'utf8'))
export const key='mhgu-workshop.local.v2'
export function library(size=1000,saved=200){
 const draft={name:'测试太刀',sex:'男',type:14,weapon:{id:103,level:3},armor:{},charm:null,jewels:{}}
 for(const p of ['weapon','head','chest','arms','waist','legs','charm']){
  if(db.armor[p])draft.armor[p]={id:1066,level:6}
  draft.jewels[p]=[]
 }
 const charms=[],sets=Array.from({length:saved},(_,i)=>({...draft,name:'测试配装 '+(i+1)}))
 for(const [t,[lo,hi]] of Object.entries(db.charms[10].limits)){
  for(let v=Math.max(lo,1);v<=hi;v++)for(let slots=0;slots<=3&&charms.length<size;slots++)
   charms.push({grade:10,slots,skills:[[Number(t),v]]})
 }
 if(charms.length!==size)throw Error('insufficient test data')
 return {version:2,draft,sets,charms}
}
