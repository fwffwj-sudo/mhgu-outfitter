import type {Armor,Gate,Weapon} from './engine.ts'

export type Stage={hub:number;village:number;partial?:boolean}
export function validStage(s:Stage){
 return [s.hub,s.village].every(n=>Number.isInteger(n)&&n>=0)&&s.hub<=13&&s.village<=10
}
export function unlocked([hub,village,both]:Gate,s?:Stage){
 if(!s)return true
 const h=hub!==null&&hub>0&&s.hub>=hub
 const v=village!==null&&village>0&&s.village>=village
 return both===1?h&&v:both===0&&(h||v)
}
// Each code is an AND pair. Multiple pairs are alternate complete routes.
export function reachable(gates:number[],s?:Stage){
 return !s||gates.some(x=>(x&15)<=s.hub&&(x>>4)<=s.village)
}
export function weaponLevel(w:Weapon,s?:Stage){
 // A high-tier direct forge can bypass inaccessible earlier levels.
 for(let i=w.levels.length;i>0;i--)if(reachable(w.levels[i-1].g,s))return i
 return 0
}
export function armorLevel(a:Armor,s?:Stage){
 if(!s)return a.defs.length
 if(a.uncertain||a.event||(a.partial&&!s.partial))return 0
 const index=a.g.findIndex(g=>!reachable(g,s))
 return index<0?a.defs.length:index
}
