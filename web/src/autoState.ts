import {reactive,shallowRef} from 'vue'
import type {Part,Step} from './engine'
import type {Order,Page,Progress} from './search'
export type Status='idle'|'running'|'cancelled'|'error'|'done'
export const config=reactive({
 ids:[] as number[], requiredTrees:[] as number[], use:'all' as 'all'|'selected'|'none',selected:[] as string[],
 locks:[] as Part[],exclude:[] as string[],sort:'高防御' as Order,show:0,
 fingerprint:'',status:'idle' as Status,progress:null as Progress|null,issue:''
})
// The index stays in one worker across page changes. Vue sees a single window.
export const results=shallowRef<Page|null>(null)
export const session:{worker?:Worker}={}

// A tier replacement keeps the user's requirement for the same skill tree.
export const isRequired=(s:Step)=>config.requiredTrees.includes(s.tree)
export function setGoals(ids:number[]){
 config.requiredTrees=[]
 config.ids=ids
}
export function toggleRequired(s:Step){
 config.requiredTrees=isRequired(s)?config.requiredTrees.filter(t=>t!==s.tree):[...config.requiredTrees,s.tree]
}

// Replace the tier of an existing goal in place, preserving its priority.
export function toggleGoal(step:Step,byId:Map<number,Step>){
 const ids=config.ids.slice()
 if(step.n<=0)return
 const index=ids.findIndex(id=>byId.get(id)?.tree===step.tree)
 if(index<0)ids.push(step.id)
 else if(ids[index]===step.id){
  ids.splice(index,1)
  config.requiredTrees=config.requiredTrees.filter(t=>t!==step.tree)
 }
 else ids[index]=step.id
 config.ids=ids
}
