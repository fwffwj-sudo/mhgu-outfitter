import {ref,watch,onUnmounted} from 'vue'

const key='mhgu-workshop.widths.v1'
const standard=[37,31]
export function useColumns(){
 const grid=ref<HTMLElement>(),dragging=ref(false)
 const bounds=ref([...standard])
 let wanted=[...standard],observer:ResizeObserver|undefined
 let stop=()=>{}
 const clamp=(x:number,min:number,max:number)=>Math.max(min,Math.min(x,max))
 function arrange(which=0){
  const el=grid.value
  if(!el||!el.clientWidth||innerWidth<1080)return
  const w=el.clientWidth-32
  const eqMin=Math.max(338,w*.26),statMin=Math.max(294,w*.22),midMin=Math.max(286,w*.23)
  let left=clamp(w*wanted[0]/100,eqMin,w-statMin-midMin)
  let right=clamp(w*wanted[1]/100,statMin,w-eqMin-midMin)
  if(which===2)right=Math.min(right,w-midMin-left)
  else left=Math.min(left,w-midMin-right)
  el.style.setProperty('--eq',left+'px')
  el.style.setProperty('--st',right+'px')
  bounds.value=[left*100/w,right*100/w].map(Math.round)
 }
 function remember(){
  try{localStorage.setItem(key,JSON.stringify(wanted))}catch{}
 }
 function resetWidth(){wanted=[...standard];arrange();remember()}
 function adjust(i:number,x:number,origin:number[]){
  const w=grid.value!.clientWidth-32
  wanted=[...origin]
  wanted[i-1]+=x*100/w*(i===1?1:-1)
  arrange(i)
 }
 function nudge(i:number,x:number){adjust(i,x,bounds.value);wanted=[...bounds.value];remember()}
 function drag(e:PointerEvent,i:number){
  if(e.button!==0)return
  e.preventDefault()
  stop()
  const x=e.clientX,origin=[...bounds.value],handle=e.currentTarget as HTMLElement
  handle.setPointerCapture(e.pointerId)
  dragging.value=true
  function move(ev:PointerEvent){adjust(i,ev.clientX-x,origin)}
  function release(){
   handle.removeEventListener('pointermove',move)
   handle.removeEventListener('lostpointercapture',release)
   dragging.value=false
   wanted=[...bounds.value];remember()
   stop=()=>{}
  }
  stop=release
  handle.addEventListener('pointermove',move)
  handle.addEventListener('lostpointercapture',release)
 }
 watch(grid,el=>{
  stop()
  observer?.disconnect()
  if(!el)return
  try{
   const saved=JSON.parse(localStorage.getItem(key)??'null')
   if(Array.isArray(saved)&&saved.length===2&&saved.every(Number.isFinite))wanted=saved
  }catch{}
  arrange()
  observer=new ResizeObserver(entries=>{
   for(const entry of entries){
    if(entry.target===grid.value)arrange()
    else (entry.target as HTMLElement).style.setProperty('--height',Math.ceil(entry.target.getBoundingClientRect().height)+'px')
   }
  })
  observer.observe(el)
  el.querySelectorAll('.equipment,.overview,.picker').forEach(el=>observer!.observe(el))
 },{flush:"post"})
 onUnmounted(()=>{stop();observer?.disconnect()})
 return {grid,bounds,drag,dragging,nudge,resetWidth}
}
