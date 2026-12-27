import {reactive,shallowRef} from 'vue'
import type {Part} from './engine'
import type {Hit,Progress,Report} from './search'
export type Status='idle'|'running'|'cancelled'|'error'|Report['reason']
export const config=reactive({
 ids:[] as number[], use:'all' as 'all'|'selected'|'none',selected:[] as string[],
 locks:[] as Part[],exclude:[] as string[],seconds:8,limit:40,sort:'综合',show:0,
 fingerprint:'',status:'idle' as Status,progress:null as Progress|null,issue:''
})
// Keep the most recent result while visiting another page, never store stale fits in the library.
export const hits=shallowRef<Hit[]>([])
