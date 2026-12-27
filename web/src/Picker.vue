<script setup lang="ts">
import {ref,computed,watch,nextTick} from 'vue'
import {Search,Trash2,Plus,ChevronsDown,ChevronsUp,X,Check,Gem,ChevronRight} from 'lucide-vue-next'
import {label,possible,wholeSet,fillSet,clone,sign,adapt,type Fit,type Slot,type Charm} from './engine'
import {db,match,charmText,charmKey,treeIndex} from './data'
import Badge from './Badge.vue'
const props=defineProps<{fit:Fit;slot:Slot;charms:Charm[];gem?:number;free:number;filter:string;focusId:number}>()
const emit=defineEmits<{apply:[Fit,boolean];close:[];edit:[Charm|null];preview:[Fit|null];library:[]}>()
const mode=computed(()=>props.gem!==undefined?'jewel':props.slot==='weapon'?'weapon':props.slot==='charm'?'charm':'armor')
const isGem=computed(()=>mode.value==='jewel')
const equipped=computed(()=>{
 const {fit,slot:s,gem}=props
 return gem!==undefined?fit.jewels[s][gem]:s==='charm'?fit.charm:s==='weapon'?fit.weapon:fit.armor[s]
})
const available=computed(()=>props.free+(isGem.value&&equipped.value?db.jewels[equipped.value as number].slots:0))
const title=computed(()=>isGem.value?'装饰珠':props.slot==='charm'?'选择护石':props.slot==='weapon'?'选择武器':label[props.slot]+'防具')
const dest=computed(()=>{
 if(!isGem.value)return props.slot==='charm'?'来自护石库':props.slot==='weapon'?db.types[type.value].style:db.types[props.fit.type].style+' · '+props.fit.sex+'猎人'
 const j=equipped.value?db.jewels[equipped.value as number]:null
 return label[props.slot]+(j?' · 替换'+j.name:available.value?' · 可用 '+available.value+' 孔':' · 无空孔')
})
const type=ref(props.fit.type),q=ref(''),min=ref(0),limit=ref(8),rare=ref(0),long=ref(false)
const head=ref<HTMLElement>()
const pool=ref<HTMLDivElement>()
const priority=[2765,2773,2762,2667,2700,2702,2763,2774,2766,2764,2668,2669]
const rank=(id:number)=>priority.includes(id)?priority.indexOf(id):priority.length
const gems=Object.values(db.jewels).sort((a,b)=>rank(a.id)-rank(b.id))
const colors=['#228873','#a36047','#6867a2','#a6752d','#4886a3']
function tint(id:number){
 const t=db.jewels[id].skills[0][0]
 return colors[({71:0,75:2,70:3,18:1,35:4,36:0} as Record<number,number>)[t]??t%5]
}
interface Row{id:number;name:string;note:string;slots:number;search:string;equipped:boolean;rare?:number;full?:boolean;lv?:number}
const all=computed<Row[]>(()=>{
 const current=props.fit,s=props.slot
 if(isGem.value)return gems.filter(j=>j.slots<=available.value).map(j=>({
  id:j.id,name:j.name,note:'',slots:j.slots,equipped:equipped.value===j.id,
  search:[j.name,j.en,j.ja,...j.skills.filter(x=>x[1]>0).map(x=>treeIndex[x[0]])].join('|')
 }))
 if(s==='charm')return props.charms.map((c,id)=>({
   id,name:charmText(c),note:db.charms[c.grade].name,slots:c.slots,
   equipped:!!current.charm&&charmKey(c)===charmKey(current.charm),
   search:[db.charms[c.grade].name,charmText(c),...c.skills.map(x=>treeIndex[x[0]])].join('|')
 }))
 if(s==='weapon')return Object.values(db.types[type.value].lines).map(w=>{
   const top=w.levels.at(-1)!
   return {id:w.id,name:w.name,note:[top.form,'攻击 '+top.attack,'会心 '+top.affinity,top.element].filter(Boolean).join(' · '),
    slots:top.slots,lv:w.levels.length,rare:w.rare,equipped:type.value===current.type&&current.weapon?.id===w.id,
    search:[w.name,w.name.replace(/[？?]/g,''),...w.levels.map(x=>x.form),top.element].join('|')}
 })
 return Object.values(db.armor[s]).filter(a=>possible(a,current,db)).map(a=>({
   id:a.id,name:a.name,rare:a.rare,slots:a.slots,lv:a.defs.length,
   note:['防 '+a.defs.at(-1),a.style,a.torso?'胴系统倍加':'',...a.skills.map(([t,n,l])=>db.trees[t].name+sign(n)+(l>1?'(Lv.'+l+')':''))].filter(Boolean).join(' · '),
   search:[a.name,a.en,a.ja,a.series,...a.aliases,a.torso?treeIndex[203]:'',...a.skills.filter(x=>x[1]>0).map(x=>treeIndex[x[0]])].join('|'),
   equipped:current.armor[s]?.id===a.id,full:wholeSet(db,current,a.id)
 }))
})

const rows=computed(()=>all.value.filter(r=>r.slots>=min.value&&(!rare.value||rare.value===r.rare)&&match(r.search,q.value)))
function backToStart(){
 if(pool.value&&pool.value.getBoundingClientRect().top<0)pool.value.scrollIntoView({block:'start'})
}
watch(()=>props.focusId,()=>{q.value=props.filter;min.value=0;rare.value=0;backToStart()},{flush:'post'})
watch(()=>props.fit.type,v=>{type.value=v})
watch(mode,()=>{q.value='';min.value=0;rare.value=0;type.value=props.fit.type})
watch([q,min,rare,type,()=>props.slot,mode],()=>{limit.value=8;emit('preview',null);backToStart()})
watch(available,n=>{if(isGem.value&&min.value>n)min.value=0})
function toggleLong(){if(long.value)backToStart();long.value=!long.value;limit.value=8}
function plan(r?:Row,full=false){
 const f=clone(props.fit),s=props.slot
 if(props.gem!==undefined)f.jewels[s].splice(props.gem,1,...(r?[r.id]:[]))
 else if(s==='charm')f.charm=r?clone(props.charms[r.id]):null
 else if(s==='weapon'){f.type=r?type.value:f.type;f.weapon=r?{id:r.id,level:r.lv!}:null}
 else if(!r)delete f.armor[s]
 else if(full)fillSet(db,f,r.id)
 else f.armor[s]={id:r.id,level:r.lv!}
 return f
}
function choose(r?:Row,full=false){
 const wasLong=pool.value&&pool.value.getBoundingClientRect().top<0
 const anchor=r&&pool.value?.querySelector('[data-id="'+r.id+'"]')?.getBoundingClientRect().top
 emit('preview',null)
 emit('apply',plan(r,full),isGem.value)
 if(wasLong&&isGem.value)nextTick(()=>{
   // When the remaining sockets filter out rows, hold the clicked gem in place.
   const row=r&&pool.value?.querySelector('[data-id="'+r.id+'"]')
   if(row&&anchor!==undefined)window.scrollBy({top:row.getBoundingClientRect().top-anchor,behavior:'instant'})
   else if(!rows.value.length||(pool.value?.getBoundingClientRect().bottom??0)<300)backToStart()
 })
}
function bare(){
 const f=plan()
 f.type=type.value
 emit('apply',f,false)
}
function peek(r:Row,full=false){
 const x=plan(r,full)
 adapt(db,x);emit('preview',x)
}
</script>
<template>
<section class="panel picker" ref="pool">
 <div class="pin" ref="head">
  <header class="flex">
   <h2><Gem v-if="isGem"/><Badge v-else :part="slot"/>{{title}}</h2>
   <span class="dest">{{dest}}</span>
   <button class="icon collapse" @click="emit('close')" aria-label="收起候选"><X/></button>
  </header>
  <div class="tools">
   <div class="flex">
    <label class="search"><Search/><input type="search" aria-label="搜索候选" v-model="q" :placeholder="mode==='weapon'?'搜索武器线、英文形态或属性':'搜索名称、技能或别名，如弱特'"></label>
    <select v-if="mode==='weapon'" aria-label="武器种类" v-model="type"><option v-for="t in db.types" :key="t.id" :value="t.id">{{t.name}}</option></select>
   </div>
   <div class="flex filters">
    <select v-model="min" aria-label="最少孔数"><option :value="0">全部孔数</option><option v-for="n in (isGem?available:3)" :value="n">至少 {{n}} 孔</option></select>
    <select v-if="mode==='weapon'||mode==='armor'" v-model="rare" aria-label="稀有度"><option :value="0">稀有度</option><option v-for="n in 11" :value="n">R{{n}}</option></select>
    <small class="push">{{rows.length}} 项</small>
    <button class="link" @click="toggleLong" :aria-pressed="long"><ChevronsUp v-if="long"/><ChevronsDown v-else/>{{long?'收起列表':'长列表'}}</button>
   </div>
   <div class="flex optionsbar" v-if="equipped||mode==='weapon'||mode==='charm'">
    <button class="link danger" v-if="equipped" @click="choose()"><Trash2/>卸下{{isGem?'珠子':label[slot]}}</button>
    <template v-if="mode==='charm'"><button class="link push" @click="emit('library')">管理护石</button><button class="link" @click="emit('edit',null)"><Plus/>添加护石</button></template>
    <button class="link push" v-else-if="mode==='weapon'" @click="bare">仅选{{db.types[type].name}}，不带武器</button>
    <small v-else class="push">{{isGem?'可用 '+available+' 孔':'按满级穿戴'}}</small>
   </div>
  </div>
 </div>
 <div class="options" @mouseleave="emit('preview',null)">
  <div class="choice" v-for="r in rows.slice(0,long?rows.length:limit)" :key="r.id" :data-id="r.id" :class="{picked:r.equipped}" @mouseleave="emit('preview',null)">
   <button class="choose" @click="choose(r)" @mouseenter="peek(r)" @focus="peek(r)" @blur="emit('preview',null)">
    <svg v-if="isGem" viewBox="0 0 32 36" class="stone" :style="{color:tint(r.id)}" aria-hidden="true">
     <path fill="currentColor" d="M16 1 29 10V25L16 35 3 25V10Z"/>
     <path fill="#fff" opacity=".47" d="M16 2v7l-7 5-5-4Z"/>
     <path fill="#fff" opacity=".27" d="m16 2 12 8-5 4-7-5ZM4 10l5 4v8l-5 3Z"/>
     <path fill="#193833" opacity=".38" d="M16 34 4 25l5-3 7 5 7-5 5 3Z"/>
     <path fill="none" stroke="#fffc" stroke-width=".9" d="M16 8.5 23 14v8l-7 5-7-5v-8Z"/>
     <path fill="#fff" opacity=".92" d="m15 11 1 4 4 1-4 1-1 4-1-4-4-1 4-1Z"/>
    </svg>
    <Badge v-else :part="slot"/>
    <span class="detail"><b>{{r.name}}</b> <small v-if="r.lv">R{{r.rare}} · Lv.{{r.lv}}</small><small class="teal" v-if="r.equipped">　当前</small>
    <span v-if="isGem" class="sub pts"><span v-for="[id,n] in db.jewels[r.id].skills" :class="n<0?'danger':'teal'">{{db.trees[id].name}} {{sign(n)}}</span></span>
    <small v-else class="sub">{{r.note}}</small></span>
    <span class="size">{{r.slots}} 孔</span>
    <template v-if="!r.full"><Check v-if="r.equipped"/><Plus v-else-if="isGem" class="addgem"/><ChevronRight v-else/></template>
   </button>
   <button class="outline" v-if="r.full" @click="choose(r,true)" @mouseenter="peek(r,true)" @focus="peek(r,true)" @blur="emit('preview',null)">穿整套</button>
  </div>
  <button v-if="!long&&limit<rows.length" class="more" @click="limit+=12"><ChevronsDown/>再显示 {{Math.min(12,rows.length-limit)}} 项</button>
  <div v-if="!rows.length" class="empty">
   <template v-if="isGem&&!available"><Check/><b>{{label[slot]}}没有空孔</b><span>点已装珠子替换，或选其他部位的空孔。</span></template>
   <template v-else-if="mode==='charm'&&!charms.length"><Badge part="charm"/><b>还没有收藏的护石</b><button class="outline" @click="emit('edit',fit.charm)">{{fit.charm?'编辑当前护石':'录入护石'}}</button></template>
   <template v-else><span>没有符合条件的候选</span><button class="outline" @click="q='';min=0;rare=0">清除筛选</button></template>
  </div>
 </div>
 <footer v-if="long||limit>8"><button class="link" @click="backToStart">回到筛选条件</button></footer>
</section>
</template>
