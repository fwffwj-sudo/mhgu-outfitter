import type {Armor,Gate} from './engine.ts'

export type Stage={hub:number;village:number}
export function validStage(s:Stage){
 return [s.hub,s.village].every(n=>Number.isInteger(n)&&n>=0)&&s.hub<=13&&s.village<=10
}
export function unlocked([hub,village,both]:Gate,s?:Stage){
 if(!s)return true
 const h=hub!==null&&hub>0&&s.hub>=hub
 const v=village!==null&&village>0&&s.village>=village
 return both===1?h&&v:both===0&&(h||v)
}
// Only use documented stage starts. Intermediate defense upgrades have
// no material gates in M01. A later stage also needs all earlier stages.
export function armorLevel(a:Armor,s?:Stage){
 if(!s)return a.defs.length
 if(a.uncertain||a.event)return 0
 let level=0
 for(const [lv,h,v,b] of a.stages){
  if(!unlocked([h,v,b],s))break
  // Black Face S has a conflicting village 5 / HR8 hint.
  if(a.rare>=4&&a.rare<=7&&s.hub<4&&s.village<7)break
  level=lv
 }
 return level
}
