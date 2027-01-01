<script setup lang="ts">
import {tr,slotSuffix,language} from './i18n.ts'
import {ref,computed,watch,nextTick,onUnmounted} from 'vue'
import {Search,Trash2,Plus,ChevronsDown,ChevronsUp,X,Check,Gem,ChevronRight,LayoutGrid,Rows3} from 'lucide-vue-next'
import {label,possible,wholeSet,fillSet,clone,sign,adapt,type Fit,type Slot,type Charm} from './engine'
import {aliases,db,match,charmText,charmKey,treeIndex} from './data'
import {stage} from './autoState'
import {armorLevel,unlocked,weaponLevel,reachable} from './progression'
import StageFilter from './StageFilter.vue'
import {parts} from './engine'
import Badge from './Badge.vue'
import Stone from './Stone.vue'
const props=defineProps<{fit:Fit;slot:Slot;charms:Charm[];gem?:number;free:number;filter:string;focusId:number}>()
const emit=defineEmits<{apply:[Fit,boolean];close:[];edit:[Charm|null];preview:[Fit|null];library:[]}>()
const mode=computed(()=>props.gem!==undefined?'jewel':props.slot==='weapon'?'weapon':props.slot==='charm'?'charm':'armor')
const isGem=computed(()=>mode.value==='jewel')
const equipped=computed(()=>{
 const {fit,slot:s,gem}=props
 return gem!==undefined?fit.jewels[s][gem]:s==='charm'?fit.charm:s==='weapon'?fit.weapon:fit.armor[s]
})
const available=computed(()=>props.free+(isGem.value&&equipped.value?db.jewels[equipped.value as number].slots:0))
const title=computed(()=>isGem.value?(equipped.value?tr('替换装饰珠'):tr('安装装饰珠')):props.slot==='charm'?tr('选择护石'):props.slot==='weapon'?tr('选择武器'):tr('选择{0}防具',label[props.slot]))
const dest=computed(()=>{
 if(!isGem.value)return props.slot==='charm'?tr('来自护石库'):props.slot==='weapon'?tr(db.types[type.value].style):tr(db.types[props.fit.type].style)+' · '+tr(props.fit.sex)
 const j=equipped.value?db.jewels[equipped.value as number]:null
 return label[props.slot]+(j?tr(' · 替换')+j.name:available.value?tr(' · 可用 ')+available.value+slotSuffix(available.value):tr(' · 无空孔'))
})
const type=ref(props.fit.type),q=ref(''),min=ref(0),limit=ref(8),rare=ref(0),long=ref(false)
const densityKey='mhgu-workshop.jewelGrid'
const dense=ref(true)
try{dense.value=localStorage.getItem(densityKey)!=='list'}catch{}
const batch=computed(()=>isGem.value?36:8)
function toggleGrid(){
 dense.value=!dense.value
 try{localStorage.setItem(densityKey,dense.value?'grid':'list')}catch{}
 backToStart()
}
const head=ref<HTMLElement>()
const pool=ref<HTMLDivElement>()
const priority=[2765,2773,2762,2667,2700,2702,2763,2774,2766,2764,2668,2669]
const rank=(id:number)=>priority.includes(id)?priority.indexOf(id):priority.length
const gems=Object.values(db.jewels).sort((a,b)=>rank(a.id)-rank(b.id))
interface Row{id:number;name:string;note:string;slots:number;search:string;equipped:boolean;rare?:number;full?:boolean;lv?:number}
const all=computed<Row[]>(()=>{
 const current=props.fit,s=props.slot
 if(isGem.value)return gems.filter(j=>j.slots<=available.value&&unlocked(j.gate,stage.value)).map(j=>({
  id:j.id,name:j.name,note:'',slots:j.slots,equipped:equipped.value===j.id,
  search:[...aliases(j),...j.skills.filter(x=>x[1]>0).map(x=>treeIndex[x[0]])].join('|')
 }))
 if(s==='charm')return props.charms.map((c,id)=>({
   id,name:charmText(c),note:db.charms[c.grade].name,slots:c.slots,
   equipped:!!current.charm&&charmKey(c)===charmKey(current.charm),
   search:[...aliases(db.charms[c.grade]),charmText(c),...c.skills.map(x=>treeIndex[x[0]])].join('|')
 }))
 if(s==='weapon')return Object.values(db.types[type.value].lines).filter(w=>weaponLevel(w,stage.value)).map(w=>{
   const lv=weaponLevel(w,stage.value)
   const top=w.levels[lv-1]
   return {id:w.id,name:w.name,note:[top.form,tr('攻击 ')+top.attack,tr('会心 ')+top.affinity,top.element].filter(Boolean).join(' · '),
    slots:top.slots,lv,rare:w.rare,equipped:type.value===current.type&&current.weapon?.id===w.id,
    search:[...aliases(w).slice(0,stage.value?3:undefined),w.name.replace(/[？?]/g,''),...w.levels.filter(x=>reachable(x.g,stage.value)).map(x=>x.form),top.element].join('|')}
 })
 return Object.values(db.armor[s]).filter(a=>possible(a,current,db)&&armorLevel(a,stage.value)).map(a=>{
   const lv=armorLevel(a,stage.value)
   return {
   id:a.id,name:a.name,rare:a.rare,slots:a.slots,lv,
   note:[stage.value&&a.partial?tr('来源待核'):'',tr('防 ')+a.defs[lv-1],tr(a.style),a.torso?tr('胴系统倍加'):'',...a.skills.filter(x=>x[2]<=lv).map(([t,n,l])=>db.trees[t].name+sign(n)+(l>1?'(Lv.'+l+')':''))].filter(Boolean).join(' · '),
   search:[a.name,a.en,a.ja,a.series,...a.aliases,a.torso?treeIndex[203]:'',...a.skills.filter(x=>x[2]<=lv&&x[1]>0).map(x=>treeIndex[x[0]])].join('|'),
   equipped:current.armor[s]?.id===a.id,full:wholeSet(db,current,a.id)&&parts.every(p=>armorLevel(db.armor[p][a.id],stage.value)>0)
 }})
})

// On phones, expand the long list in batches as it approaches the viewport.
const compact=matchMedia('(max-width:759px)')
const phone=ref(compact.matches)
const onWidth=()=>phone.value=compact.matches
compact.addEventListener('change',onWidth)
const more=ref<HTMLElement>()
const visible=computed(()=>long.value&&!phone.value?Infinity:limit.value)
const observer=typeof IntersectionObserver==='undefined'?null:new IntersectionObserver(entries=>{
 if(long.value&&phone.value&&entries.some(x=>x.isIntersecting))limit.value+=24
},{rootMargin:'400px'})
watch(more,el=>{observer?.disconnect();if(el)observer?.observe(el)},{flush:'post'})
onUnmounted(()=>{observer?.disconnect();compact.removeEventListener('change',onWidth)})
const rows=computed(()=>all.value.filter(r=>(isGem.value?(!min.value||r.slots===min.value):r.slots>=min.value)&&(!rare.value||rare.value===r.rare)&&(!q.value.trim()||match(r.search,q.value))))
function backToStart(){
 if(pool.value&&pool.value.getBoundingClientRect().top<0)pool.value.scrollIntoView({block:'start'})
}
watch(()=>props.focusId,()=>{q.value=props.filter;min.value=0;rare.value=0;backToStart()},{flush:'post'})
watch(()=>props.fit.type,v=>{type.value=v})
watch(mode,()=>{q.value='';min.value=0;rare.value=0;type.value=props.fit.type;long.value=false})
watch([q,min,rare,stage,type,()=>props.slot,mode],()=>{limit.value=batch.value;emit('preview',null);backToStart()})
limit.value=batch.value
watch(available,n=>{if(isGem.value&&min.value>n)min.value=0})
function toggleLong(){if(long.value)backToStart();long.value=!long.value;limit.value=long.value&&phone.value?Math.max(batch.value,24):batch.value}
function plan(r?:Row,full=false){
 const f=clone(props.fit),s=props.slot
 if(props.gem!==undefined)f.jewels[s].splice(props.gem,1,...(r?[r.id]:[]))
 else if(s==='charm')f.charm=r?clone(props.charms[r.id]):null
 else if(s==='weapon'){f.type=r?type.value:f.type;f.weapon=r?{id:r.id,level:r.lv!}:null}
 else if(!r)delete f.armor[s]
 else if(full){
  fillSet(db,f,r.id)
  for(const p of parts)f.armor[p]!.level=armorLevel(db.armor[p][r.id],stage.value)
 }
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
 if(matchMedia('(hover: none)').matches)return
 const x=plan(r,full)
 adapt(db,x);emit('preview',x)
}
</script>
<template>
<section class="panel picker" ref="pool" :class="{'gem-picker':isGem,'gem-grid':isGem&&dense}">
 <StageFilter v-if="mode!=='charm'" :base="mode==='weapon'?{...fit,type}:fit"/>
 <div class="pin" ref="head">
  <header class="flex">
   <h2><Gem v-if="isGem"/><Badge v-else :part="slot"/>{{title}}</h2>
   <span class="dest" aria-live="polite">{{dest}}</span>
   <button class="icon collapse" @click="emit('close')" :aria-label="tr('收起候选')"><X/></button>
  </header>
  <div class="tools">
   <div class="flex">
    <label class="search"><Search/><input type="search" :aria-label="tr('搜索候选')" enterkeyhint="search" @keydown.enter="($event.target as HTMLInputElement).blur()" v-model="q" :placeholder="mode==='weapon'?tr('搜索武器线、英文形态或属性'):tr('搜索名称、技能或别名，如弱特')"></label>
    <select v-if="mode==='weapon'" :aria-label="tr('武器种类')" v-model="type"><option v-for="t in db.types" :key="t.id" :value="t.id">{{t.name}}</option></select>
   </div>
   <div class="flex filters">
    <div class="holeFilters" v-if="isGem" role="group" :aria-label="tr('装饰珠占孔数')"><button v-for="k in [0,1,2,3]" :disabled="k>available" :class="{on:min===k}" :aria-pressed="min===k" @click="min=k">{{k?k+(language==='en'?slotSuffix(k):tr('孔')):tr('全部')}}</button></div>
    <select v-else v-model="min" :aria-label="tr('最少孔数')"><option :value="0">{{tr('全部孔数')}}</option><option v-for="n in (isGem?available:3)" :value="n">{{tr('至少 {0} 孔',n)}}</option></select>
    <select v-if="mode==='weapon'||mode==='armor'" v-model="rare" :aria-label="tr('稀有度')"><option :value="0">{{tr('稀有度')}}</option><option v-for="n in 11" :value="n">R{{n}}</option></select>
    <small class="push">{{tr('{0} 项',rows.length)}}</small>
    <button v-if="isGem" class="density" :title="dense?tr('详细列表'):tr('紧凑网格')" :aria-label="dense?tr('详细列表'):tr('紧凑网格')" @click="toggleGrid">
     <Rows3 v-if="dense"/><LayoutGrid v-else/>
    </button>
    <button class="link" @click="toggleLong" :aria-pressed="long"><ChevronsUp v-if="long"/><ChevronsDown v-else/>{{long?tr('收起列表'):tr('长列表')}}</button>
   </div>
   <div class="flex optionsbar" v-if="equipped||mode==='weapon'||mode==='charm'">
    <button class="link danger" v-if="equipped" @click="choose()"><Trash2/>{{tr('卸下{0}',isGem?tr('珠子'):label[slot])}}</button>
    <template v-if="mode==='charm'"><button class="link push" @click="emit('library')">{{tr('管理护石')}}</button><button class="link" @click="emit('edit',null)"><Plus/>{{tr('添加护石')}}</button></template>
    <button class="link push" v-else-if="mode==='weapon'" @click="bare">{{tr('仅选{0}，不带武器',db.types[type].name)}}</button>
    <small v-else class="push">{{isGem?tr('可用 ')+available+slotSuffix(available):stage?tr('按进度筛选'):tr('按满级穿戴')}}</small>
   </div>
  </div>
 </div>
 <div class="options" @mouseleave="emit('preview',null)">
  <div class="choice" v-for="r in rows.slice(0,visible)" :key="r.id" :data-id="r.id" :class="{picked:r.equipped}" @mouseleave="emit('preview',null)">
   <button class="choose" :aria-label="isGem?(equipped?tr('替换为'):tr('装入'))+r.name:undefined" @click="choose(r)" @mouseenter="peek(r)" @focus="peek(r)" @blur="emit('preview',null)">
    <Stone v-if="isGem" :id="r.id"/>
    <Badge v-else :part="slot"/>
    <span class="detail"><b>{{r.name}}</b> <small v-if="r.lv">R{{r.rare}} · Lv.{{r.lv}}</small><small class="teal" v-if="r.equipped">{{tr('当前')}}</small>
    <span v-if="isGem" class="sub pts"><span v-for="[id,n] in db.jewels[r.id].skills" :class="n<0?'danger':'teal'">{{db.trees[id].name}} {{sign(n)}}</span></span>
    <small v-else class="sub">{{r.note}}</small></span>
    <span class="size">{{tr('{0} 孔',r.slots)}}</span>
    <template v-if="!r.full"><Check v-if="r.equipped"/><Plus v-else-if="isGem&&dense" class="quick-add"/><span v-else-if="isGem" class="put">{{equipped?tr('替换'):tr('装入')}}</span><ChevronRight v-else/></template>
   </button>
   <button class="outline" v-if="r.full" @click="choose(r,true)" @mouseenter="peek(r,true)" @focus="peek(r,true)" @blur="emit('preview',null)">{{tr('穿整套')}}</button>
  </div>
  <button v-if="visible<rows.length" ref="more" :key="limit" class="more" @click="limit+=isGem?36:12"><ChevronsDown/>{{tr('再显示 {0} 项',Math.min(isGem?36:12,rows.length-limit))}}</button>
  <div v-if="!rows.length" class="empty">
   <template v-if="isGem&&!available"><Check/><b>{{tr('{0}没有空孔',label[slot])}}</b><span>{{tr('点已装珠子替换，或选其他部位的空孔。')}}</span></template>
   <template v-else-if="mode==='charm'&&!charms.length"><Badge part="charm"/><b>{{tr('还没有收藏的护石')}}</b><button class="outline" @click="emit('edit',fit.charm)">{{fit.charm?tr('编辑当前护石'):tr('录入护石')}}</button></template>
   <template v-else><span>{{tr('没有符合条件的候选')}}</span><button class="outline" @click="q='';min=0;rare=0">{{tr('清除筛选')}}</button></template>
  </div>
 </div>
 <footer v-if="long||limit>batch"><button class="link" @click="backToStart">{{tr('回到筛选条件')}}</button></footer>
</section>
</template>
