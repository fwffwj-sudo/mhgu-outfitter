<script lang="ts">
// Keep the last visual positions when returning from the other pages.
const positions=new Map<string,{signature:string;starts:number[]}>()
</script>
<script setup lang="ts">
import {tr} from './i18n.ts'
import {computed,ref,watch} from 'vue'
import {Plus,X} from 'lucide-vue-next'
import {db,summary} from './data'
import {label,type Slot} from './engine'
import Stone from './Stone.vue'
const props=defineProps<{part:Slot;ids:number[];capacity:number;equipped:boolean;active?:number;cell:number;preview?:number[]}>()
const emit=defineEmits<{select:[index:number,cell:number];remove:[index:number]}>()
type Block={id:number;start:number;cost:number;index:number}
const blocks=ref<Block[]>([])
// GU counts interchangeable holes. The visual layout keeps a clicked hole under
// the new jewel and preserves neighbouring gems whenever a contiguous span fits.
function arrange(ids:number[],old:Block[],cell:number){
 let best:Block[]=[],high=-Infinity
 const kept=old.slice()
 const prior=ids.map(id=>{
  const i=kept.findIndex(x=>x.id===id)
  return i<0?undefined:kept.splice(i,1)[0]
 })
 function place(placed:Block[],mask:number,score:number){
  const index=placed.length
  if(index===ids.length){
   if(score>high){best=placed;high=score}
   return
  }
  const id=ids[index],cost=db.jewels[id].slots
  for(let start=0;start+cost<=props.capacity;start++){
   const span=((1<<cost)-1)<<start
   if(mask&span)continue
   const wanted=cell>=0&&index===old.length&&ids.length>old.length?cell:prior[index]?.start??old[index]?.start
   const credit=wanted===undefined?0:wanted>=start&&wanted<start+cost?(index===old.length?30:10):0
   place([...placed,{id,start,cost,index}],mask|span,score+credit)
  }
 }
 place([],0,0)
 return best
}
watch(()=>[props.capacity,...props.ids].join(','),signature=>{
 const last=positions.get(props.part)
 blocks.value=last?.signature===signature
   ?props.ids.map((id,index)=>({id,index,start:last.starts[index],cost:db.jewels[id].slots}))
   :arrange(props.ids,blocks.value,props.cell)
 positions.set(props.part,{signature,starts:blocks.value.map(b=>b.start)})
},{immediate:true})
const empty=computed(()=>Array.from({length:props.capacity},(_,i)=>i).filter(i=>!blocks.value.some(x=>i>=x.start&&i<x.start+x.cost)))
const highlighted=computed(()=>{
 if(props.active===undefined)return []
 if(props.preview){
  const next=arrange(props.preview,blocks.value,props.cell).find(b=>b.index===props.active)
  if(next)return Array.from({length:next.cost},(_,i)=>next.start+i)
 }
 return props.active===props.ids.length?[empty.value.includes(props.cell)?props.cell:empty.value[0]]:[]
})
function text(id:number){return db.jewels[id].name.split('【')[0]}
</script>
<template>
<div v-if="capacity" class="sockets" :aria-label="label[part]+tr('珠孔')" :style="{'--cells':capacity}">
 <div class="loaded" v-for="b in blocks" :key="b.index" :class="{marked:active===b.index,single:b.cost===1}" :style="{gridColumn:(b.start+1)+' / span '+b.cost}">
  <button class="replace" :aria-label="label[part]+tr('替换')+db.jewels[b.id].name" :aria-pressed="active===b.index" :title="db.jewels[b.id].name+' · '+summary(db.jewels[b.id].skills)+tr(' · 点击替换')" @click="emit('select',b.index,-1)">
   <Stone :id="b.id"/>
   <span class="jname">{{text(b.id)}}</span>
   <span v-if="b.cost>1" class="jcost" :aria-label="b.cost+tr(' 孔')"><i v-for="i in b.cost"></i></span>
  </button>
  <button class="eject" :aria-label="label[part]+tr('卸下')+db.jewels[b.id].name" :title="tr('卸下')+db.jewels[b.id].name" @click="emit('remove',b.index)"><X/></button>
 </div>
 <button v-for="c in empty" :key="'empty'+c" class="socket" :aria-label="label[part]+tr('第')+(c+1)+tr('孔装珠')" :title="label[part]+tr('装珠 · 可用 ')+empty.length+tr(' 孔')" :aria-pressed="highlighted.includes(c)" :class="{marked:highlighted.includes(c),lit:preview&&highlighted.includes(c)}" :style="{gridColumn:c+1}" @click="emit('select',ids.length,c)">
  <Plus/>
 </button>
</div>
<small v-else class="noslots">{{equipped?tr('无孔位'):'—'}}</small>
</template>
