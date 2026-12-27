import {reactive,shallowRef} from 'vue'
import type {Part} from './engine'
import type {Order,Page,Progress} from './search'
export type Status='idle'|'running'|'cancelled'|'error'|'done'
export const config=reactive({
 ids:[] as number[], use:'all' as 'all'|'selected'|'none',selected:[] as string[],
 locks:[] as Part[],exclude:[] as string[],sort:'高防御' as Order,show:0,
 fingerprint:'',status:'idle' as Status,progress:null as Progress|null,issue:''
})
// The index stays in one worker across page changes. Vue sees a single window.
export const results=shallowRef<Page|null>(null)
export const session:{worker?:Worker}={}
