<script setup lang="ts">
import {computed,ref,shallowRef,shallowReactive,watch,nextTick,onMounted,onUnmounted} from 'vue'
import {ScanSearch,Gem,BookMarked,CircleHelp,Pencil,Save,Undo2,Redo2,Trash2,Plus,Search,Download,Upload,Check,SquareStack,ShieldCheck,RotateCcw,BookOpen,FileInput,GripVertical,LayoutPanelLeft,ChevronDown,Layers3,ArrowLeft,RefreshCcw} from 'lucide-vue-next'
import {slots,parts,label,clone,blank,example,adapt,validate,calculate,capacity,sign,type Fit,type Slot,type Charm,type Gender} from './engine'
import {db,charmKey,charmText,gear,key,match,readLibrary,treeIndex,type Library} from './data'
import AutoPage from './AutoPage.vue'
import Landscape from './Landscape.vue'
import Badge from './Badge.vue'
import Picker from './Picker.vue'
import CharmEditor from './CharmEditor.vue'
import CharmImport from './CharmImport.vue'
import Overview from './Overview.vue'
import Sockets from './Sockets.vue'
import {useColumns} from './columns'
import {attachAndroid,saveAndroid} from './android'
import {Smartphone} from 'lucide-vue-next'
import release from '../download/release.json'
const android=import.meta.env.MODE==='android'
const downloadPage=(import.meta.env.DEV||location.protocol==='file:'?release.site:'./')+'download/'
let detachAndroid:(()=>void)|undefined
const {grid,bounds,drag,dragging,nudge,resetWidth}=useColumns()
const mobile=ref(innerWidth<760),narrow=ref(innerWidth<1080),mobileOpen=ref(false)
const sections=['board','auto','charms','sets','help']
const pageNames=['配装台','自动配装','护石库','我的配装','规则说明']
function route(){
 const page=location.hash.slice(2)
 return sections.includes(page)?page:'board'
}
const currentArea=ref(route())
// The visual viewport may shrink independently of the layout viewport
// when the software keyboard is open. Do not cover the search field or results.
function keyboard(){
 const vv=window.visualViewport
 const typing=document.activeElement?.matches('input,textarea')
 document.documentElement.classList.toggle('typing',!!typing&&!!vv&&vv.height<innerHeight*.78&&vv.scale===1)
}
const resize=()=>{
 mobile.value=window.innerWidth<760
 narrow.value=window.innerWidth<1080
}
function updatePage(){
 const id=route()
 if(id!==currentArea.value){
  cancel()
  preview.value=null
  currentArea.value=id
 }
 document.title=pageNames[sections.indexOf(id)]+' · 猎装工坊 MHGU'
 nextTick(()=>window.scrollTo({top:0,behavior:'instant'}))
}
function go(page:string){
 if(location.hash!=='#/'+page)location.hash='/'+page
 updatePage()
}
function routeChanged(){
 if(currentArea.value!==route())updatePage()
}
onMounted(()=>{
 if(android)detachAndroid=attachAndroid(()=>{
  if(pending.value){cancel();return true}
  if(renaming.value){renaming.value=false;return true}
  if(currentArea.value==='board'&&mobile.value&&mobileOpen.value){
   mobileOpen.value=false;preview.value=null;scroll('row-'+slot.value);return true
  }
  if(currentArea.value==='charms'&&importOpen.value){importOpen.value=false;return true}
  return false
 })
 resize()
 window.history.scrollRestoration='manual'
 updatePage()
 window.addEventListener('hashchange',routeChanged)
 window.addEventListener('resize',resize)
 window.visualViewport?.addEventListener('resize',keyboard)
 document.addEventListener('focusin',keyboard)
 document.addEventListener('focusout',keyboard)
})
onUnmounted(()=>{
 detachAndroid?.()
 window.removeEventListener('hashchange',routeChanged)
 window.removeEventListener('resize',resize)
 window.visualViewport?.removeEventListener('resize',keyboard)
 document.removeEventListener('focusin',keyboard)
 document.removeEventListener('focusout',keyboard)
})
function scroll(id:string){
 nextTick(()=>document.getElementById(id)?.scrollIntoView({behavior:matchMedia('(prefers-reduced-motion: reduce)').matches?'instant':'smooth',block:'start'}))
}
const note=ref(''),warning=ref(''),query=ref(''),setQuery=ref(''),newName=ref('')
const reset=ref(0),pending=ref<{text:string;run:()=>void}|null>(null)
function cancel(){pending.value=null;reset.value++}
function approve(){
 const action=pending.value?.run
 cancel()
 action?.()
}
function ask(text:string,run:()=>void){pending.value={text,run};reset.value++}
let timer=0,blocked=false
function toast(text:string){note.value=text;clearTimeout(timer);timer=window.setTimeout(()=>note.value='',2700)}
function initial():Library{
 try{const raw=localStorage.getItem(key);if(raw)return readLibrary(raw)}
 catch{blocked=true;warning.value='本地数据不可读。原记录已保留，本次操作请导出备份。'}
 return {version:2,charms:[],sets:[],draft:example(db,0)}
}
// Fits and library entries are replaced as whole records. A socket change
// should not traverse and serialize every saved set and charm again.
const lib=shallowRef(shallowReactive(initial())),f=computed(()=>lib.value.draft)
const charmJSON=computed(()=>JSON.stringify(lib.value.charms))
const setJSON=computed(()=>JSON.stringify(lib.value.sets))
watch(()=>[lib.value.draft,lib.value.charms,lib.value.sets],()=>{
 if(blocked)return
 try{localStorage.setItem(key,'{"version":2,"charms":'+charmJSON.value+',"sets":'+setJSON.value+',"draft":'+JSON.stringify(f.value)+'}');warning.value=''}
 catch{warning.value=android?'本机存储写入失败，请在退出前导出备份。':'浏览器无法保存，请在离开前导出备份。'}
})
const result=computed(()=>calculate(db,f.value))
const past=ref<Fit[]>([])

const redo=ref<Fit[]>([])
const slot=ref<Slot>('weapon'),gem=ref<number>()
const findSkill=ref(''),focusId=ref(0),renaming=ref(false)
const preview=ref<Fit|null>(null)
const forecast=computed(()=>preview.value?calculate(db,preview.value):undefined)
const target=computed(()=>gem.value===undefined?undefined:Math.min(gem.value,f.value.jewels[slot.value].length))
const changeInfo=ref('')
const socket=ref(-1)
function pick(s:Slot,index?:number,filter?:string,cell=-1){
 if(mobile.value&&mobileOpen.value&&s===slot.value&&cell===socket.value&&index===target.value&&!filter){mobileOpen.value=false;return}
 cancel();preview.value=null;changeInfo.value=''
 slot.value=s;gem.value=index;socket.value=cell;mobileOpen.value=true
 if(filter!==undefined){findSkill.value=filter;focusId.value++}
 if(mobile.value)scroll('row-'+s)
 else if(grid.value&&grid.value.getBoundingClientRect().top<-90)scroll('desk')
}
function idle(){
 socket.value=-1
 const first=slots.find(s=>result.value.free[s]>0)
 slot.value=first??'weapon'
 gem.value=first?f.value.jewels[first].length:undefined
 mobileOpen.value=false
 preview.value=null;changeInfo.value=''
}
idle()
function change(next:Fit,after?:()=>void){
 cancel()
 const lost=adapt(db,next)
 validate(db,next)
 function commit(){
  past.value.push(clone(f.value))
  if(past.value.length>50)past.value.shift()
  redo.value=[];preview.value=null
  const prev=result.value
  lib.value.draft=next
  gem.value=target.value
  after?.()
  const nextResult=result.value
  const changed=Array.from(new Set([...Object.keys(prev.points),...Object.keys(nextResult.points)])).map(Number)
    .filter(id=>(prev.points[id]??0)!==(nextResult.points[id]??0))
  changeInfo.value=changed.slice(0,3).map(t=>db.trees[t].name+' '+(prev.points[t]??0)+' → '+(nextResult.points[t]??0)).join('　')+(changed.length>3?' 等 '+changed.length+' 项':'')
 }
 if(lost.length)ask('孔位或穿戴条件变化，将卸下 '+lost.join('、')+'。',commit)
 else commit()
}
function history(forward:boolean){
 const prev=(forward?redo:past).value.pop()
 if(prev){
  cancel();(forward?past:redo).value.push(clone(f.value))
  lib.value.draft=prev;socket.value=-1;preview.value=null;changeInfo.value=''
  gem.value=target.value
  if(gem.value!==undefined&&!capacity(db,prev,slot.value))gem.value=undefined
 }
}
function replace(next:Fit,back=false){
 change(clone(next),()=>{idle();if(back)go('board')})
}
const examples=[0,1,2,3].map(i=>example(db,i))
const captions=['秘术 +2 与护石系统倍加','胴部珠子正负点一起复制','Lv.6 解锁红兜，Lv.14 追加真·红兜','Lv.1 解锁青电主，Lv.4 追加真·青电主']
function useExample(e:Event){
 const el=e.target as HTMLSelectElement
 if(el.value!=='')replace(examples[+el.value])
 el.value=''
}
function apply(next:Fit,fromJewel:boolean){
 if(fromJewel&&next.jewels[slot.value].length<f.value.jewels[slot.value].length&&target.value!==undefined){
   remove(slot.value,target.value)
   return
 }
 const s=slot.value
 change(next,()=>{
   if(fromJewel){
     gem.value=next.jewels[s].length
     nextTick(()=>{socket.value=-1})
   }
   if(mobile.value&&(!fromJewel||!result.value.free[s])){
    mobileOpen.value=false
    scroll('row-'+s)
   }
 })
}
function remove(s:Slot,index:number){
 const x=clone(f.value);x.jewels[s].splice(index,1)
 change(x,()=>{
  slot.value=s;socket.value=-1;gem.value=x.jewels[s].length
 })
}
function findJewels(t:number){
 const current=target.value===undefined?undefined:f.value.jewels[slot.value][target.value]
 const s=result.value.free[slot.value]||current?slot.value:slots.find(p=>result.value.free[p])??slot.value
 pick(s,current?target.value:f.value.jewels[s].length,db.trees[t].name)
}
function get(s:Slot){return s==='weapon'?f.value.weapon:s==='charm'?f.value.charm:f.value.armor[s]}
function name(s:Slot){
 if(s==='weapon')return f.value.weapon?db.types[f.value.type].lines[f.value.weapon.id].name:'选择'+db.types[f.value.type].name
 if(s==='charm')return f.value.charm?db.charms[f.value.charm.grade].name:'选择护石'
 return gear(f.value,s)?.name??'选择'+label[s]+'防具'
}
function info(s:Slot){
 if(s==='weapon')return db.types[f.value.type].name+(result.value.weapon?' · '+result.value.weapon.form:' · 点击切换种类')
 if(s==='charm')return f.value.charm?charmText(f.value.charm):'从护石库选择或新增'
 const a=gear(f.value,s)
 if(!a)return '未装备'
 if(a.torso)return '胴系统倍加'
 const lv=f.value.armor[s]!.level
 return a.skills.filter(x=>x[2]<=lv).map(([t,n])=>db.trees[t].name+sign(n)).join('  ')||'防御 '+a.defs[lv-1]
}
function max(s:Slot){
 if(s==='charm')return 0
 if(s==='weapon')return f.value.weapon?db.types[f.value.type].lines[f.value.weapon.id].levels.length:0
 return gear(f.value,s)?.defs.length??0
}
function setLevel(s:Slot|'all',lv:number){
 const x=clone(f.value)
 if(s==='all'){for(const p of parts)if(x.armor[p])x.armor[p]!.level=Math.min(lv,max(p))}
 else if(s==='weapon')x.weapon!.level=lv
 else if(s!=='charm')x.armor[s]!.level=lv
 change(x)
}
function sex(g:Gender){if(g!==f.value.sex)change({...clone(f.value),sex:g})}

const uniform=computed(()=>{
 const levels=parts.map(p=>f.value.armor[p]?.level).filter(Boolean)
 return new Set(levels).size===1?levels[0]:0
})
const nameInput=ref<HTMLInputElement>()
function rename(){
 newName.value=f.value.name;renaming.value=true
 nextTick(()=>nameInput.value?.select())
}
function finishName(){
 if(!renaming.value)return
 renaming.value=false
 const name=newName.value.trim()
 if(name&&name!==f.value.name)change({...clone(f.value),name})
}
function save(){
 finishName();cancel()
 const x=clone(f.value)
 const i=lib.value.sets.findIndex(a=>a.name===x.name)
 const write=()=>{
  lib.value.sets=i>=0?lib.value.sets.map((v,k)=>i===k?x:v):[x,...lib.value.sets]
  setQuery.value='';toast('已保存「'+x.name+'」')
 }
 if(i>=0)ask('将覆盖已存配装「'+x.name+'」。可以先改名再另存。',write)
 else write()
}
const importOpen=ref(false),editId=ref(-1),editing=ref<Charm|null>(null),revision=ref(0)
function edit(c:Charm|null=null,i=-1,open=true){
 cancel();issue.value="";editing.value=c?clone(c):null;editId.value=i;revision.value++
 if(open){
  go('charms')
  if(mobile.value)scroll('editor')
 }
}
const issue=ref('')
function saveCharm(c:Charm,equip:boolean,store:boolean){
 issue.value='';cancel()
 const same=lib.value.charms.findIndex(item=>charmKey(item)===charmKey(c))
 const id=editId.value
 if(store&&same!==-1&&same!==id&&(!equip||id>=0)){issue.value='库中已有相同的护石。';return}
 const finish=()=>{
  if(store&&id>=0)lib.value.charms=lib.value.charms.map((item,i)=>i===id?clone(c):item)
  else if(store&&same<0)lib.value.charms=[clone(c),...lib.value.charms]
  if(store){edit(null,-1,false);query.value=''}
  if(equip){slot.value='charm';gem.value=undefined;mobileOpen.value=false;go('board')}
  toast(equip?'已装备护石':'护石已保存')
 }
 if(equip)change({...clone(f.value),charm:clone(c)},finish)
 else finish()
}
function discard(i:number,isCharm:boolean){
 cancel()
 ask('删除「'+(isCharm?charmText(lib.value.charms[i]):lib.value.sets[i].name)+'」？当前穿戴不受影响。',()=>{
  if(isCharm)lib.value.charms=lib.value.charms.filter((_,k)=>i!==k)
  else lib.value.sets=lib.value.sets.filter((_,k)=>i!==k)
  if(isCharm){if(i===editId.value)edit(null,-1,false);else if(i<editId.value)editId.value--}
 })
}
function merge(items:Charm[]){
 cancel();lib.value.charms=[...lib.value.charms,...clone(items)]
 query.value='';importOpen.value=false;toast('新增 '+items.length+' 颗护石')
}
function toggleImport(){importOpen.value=!importOpen.value;if(importOpen.value)scroll('importer')}
function backup(){
 if(android){
  if(!saveAndroid(JSON.stringify(lib.value)))toast('备份通道尚未就绪，请稍后重试')
  return
 }
 const a=document.createElement('a')
 a.href=URL.createObjectURL(new Blob([JSON.stringify(lib.value,null,2)],{type:'application/json'}))
 a.download='猎装工坊备份-'+new Date().toISOString().slice(0,10)+'.json'
 a.click();setTimeout(()=>URL.revokeObjectURL(a.href),5000)
}
async function restore(e:Event){
 const input=e.target as HTMLInputElement,file=input.files?.[0];input.value=''
 if(!file)return
 try{
  if(file.size>8_000_000)throw Error('备份超过 8 MB')
  const data=readLibrary(await file.text())
  ask('将用备份中的 '+data.charms.length+' 颗护石、'+data.sets.length+' 套配装和草稿覆盖当前数据。',()=>{
   blocked=false;past.value=[];redo.value=[];lib.value=shallowReactive(data);query.value='';setQuery.value=''
   importOpen.value=false;edit(null,-1,false);idle();toast('已恢复备份')
  })
 }catch(err){toast('无法恢复，未改变当前数据。'+(err instanceof Error?err.message:''))}
}
const charmsShown=ref(24),setsShown=ref(24)
watch(query,()=>charmsShown.value=24)
watch(setQuery,()=>setsShown.value=24)
const inventory=computed(()=>lib.value.charms.map((item,i)=>({item,i})).filter(({item})=>!query.value.trim()||match([db.charms[item.grade].name,charmText(item),...item.skills.map(x=>treeIndex[x[0]])].join('|'),query.value)))
const summaryCache=new WeakMap<Fit,ReturnType<typeof calculate>>()
function summary(item:Fit){
 let r=summaryCache.get(item)
 if(!r){r=calculate(db,item);summaryCache.set(item,r)}
 return r
}
const saved=computed(()=>lib.value.sets.map((item,i)=>({item,i})).filter(({item})=>{
 if(!setQuery.value.trim())return true
 const r=summary(item)
 return match([item.name,db.types[item.type].name,...Object.values(r.effects).map(x=>treeIndex[x.tree])].join('|'),setQuery.value)
}))
const shownSets=computed(()=>saved.value.slice(0,setsShown.value).map(row=>({...row,r:summary(row.item)})))
</script>
<template>
<header class="top" :class="{'web-top':!android}">
 <div class="wrap flex">
  <div class="brand"><Badge part="crest"/>猎装工坊<span>MHGU</span></div>
  <nav aria-label="功能页面">
   <button v-for="(section,i) in sections" :key="section" :class="{active:section===currentArea}" :aria-current="section===currentArea?'page':undefined" @click="go(section)">
    <component :is="[LayoutPanelLeft,ScanSearch,Gem,BookMarked,CircleHelp][i]"/>{{pageNames[i]}}
   </button>
  </nav>
  <div class="utilities">
  <a v-if="!android" class="get-app" :href="downloadPage" target="_blank" rel="noopener" title="安卓离线版介绍与下载"><Smartphone/>下载 APP</a>
  <button @click="backup" aria-label="导出备份" title="导出备份"><Download/><span>导出备份</span></button>
  <label title="恢复备份" aria-label="恢复备份"><Upload/><span>恢复备份</span><input type="file" aria-label="恢复备份" accept=".json" hidden @change="restore"></label></div>
 </div>
</header>
<div class="confirmline" v-if="pending" role="alert"><span>{{pending.text}}</span><button class="outline" @click="cancel">取消</button><button class="primary" @click="approve">确认</button></div>
<div class="miniresult" v-if="narrow&&!pending&&currentArea==='board'">
 <button class="toGear" v-if="mobile" @click="scroll(mobileOpen?'row-'+slot:'desk')"><ShieldCheck/>装备</button>
 <button class="toStats" @click="scroll('totals')"><Layers3/>已发动 {{Object.keys(result.active).length}} 项 · 余 {{result.left}} 孔</button>
 <span v-if="changeInfo">{{changeInfo}}</span><button class="push" @click="history(false)" :disabled="!past.length"><Undo2/>撤销</button>
</div>
<main class="wrap" :class="'page-'+currentArea" :data-page="currentArea" @keydown.esc="cancel">
 <div class="warning" v-if="warning">{{warning}} <button class="outline" @click="backup">导出备份</button></div>
 <template v-if="currentArea==='board'">
 <section id="board" class="project">
  <Landscape/>
  <div class="flex titlebox">
   <button class="title" v-if="!renaming" @click="rename" title="重命名"><h1>{{f.name}}</h1><Pencil/></button>
   <input v-else ref="nameInput" v-model="newName" maxlength="48" aria-label="配装名称" @keydown.enter="finishName" @blur="finishName" @keydown.esc.stop="renaming=false">
   <span class="format">{{db.types[f.type].style}} · {{db.types[f.type].name}}</span>
  </div>
  <div class="actions">
   <label class="examples"><BookOpen/>示例配装<ChevronDown/>
   <select aria-label="示例配装" @change="useExample"><option value="">选择示例配装</option><option v-for="(x,i) in examples" :value="i">{{x.name}}</option></select></label>
   <button class="glass" :disabled="!past.length" @click="history(false)" title="撤销上一步" aria-label="撤销"><Undo2/></button>
   <button class="glass" :disabled="!redo.length" @click="history(true)" title="重做" aria-label="重做"><Redo2/></button>
   <button class="gold" @click="save"><Save/>保存配装</button>
  </div>
 </section>
 <div class="workbench" id="desk" ref="grid" :class="{dragging}">
 <section class="panel equipment">
  <header class="flex">
   <h2><ShieldCheck/>装备与珠孔</h2>
   <div class="flex gap">
    <div class="tabs"><button v-for="gender in (['男','女'] as const)" :class="{on:f.sex===gender}" @click="sex(gender)">{{gender}}猎人</button></div>
    <button class="link" @click="replace(blank())" title="清空装备，可撤销"><RotateCcw/>清空</button>
   </div>
  </header>
  <div class="gearlegend"><span>点装备更换</span><span>等级</span><span>点 ＋ 装珠 · 点珠子替换</span></div>
  <template v-for="s in slots" :key="s">
   <div class="equiprow" :id="'row-'+s" :class="{selected:slot===s&&(!mobile||mobileOpen),jewelmode:target!==undefined}">
    <button class="equip" :class="{vacant:!get(s)}" @click="pick(s)" :aria-label="label[s]+' '+name(s)" :title="name(s)+' · '+info(s)">
     <span class="plate" :class="s"><Badge :part="s"/></span>
     <span class="detail">
      <span class="gearname"><small>{{label[s]}}</small><b>{{name(s)}}</b></span>
      <small class="sub">{{info(s)}}</small>
     </span>
    </button>
    <select v-if="s!=='charm'&&get(s)" :aria-label="label[s]+'等级'" :key="reset" :value="s==='weapon'?f.weapon!.level:f.armor[s]!.level" @change="setLevel(s,+($event.target as HTMLSelectElement).value)">
     <option v-for="i in max(s)" :value="i">Lv.{{i}}</option>
    </select>
    <button v-if="s==='charm'&&f.charm" class="link quick" @click="edit(f.charm)"><Pencil/>编辑</button>
    <Sockets :part="s" :ids="f.jewels[s]" :capacity="capacity(db,f,s)" :equipped="!!get(s)"
     :active="slot===s&&(!mobile||mobileOpen)?target:undefined" :cell="socket"
     :preview="slot===s&&target!==undefined?preview?.jewels[s]:undefined"
     @select="(index,cell)=>pick(s,index,undefined,cell)" @remove="remove(s,$event)"/>
   </div>
   <div :id="'after-'+s" class="insert"></div>
  </template>
  <footer class="flex">
   <small><Check/>{{warning?'仅本次有效':'草稿自动保存'}}</small>
   <label class="link uniform" v-if="parts.some(p=>get(p))">统一防具等级
    <select :key="reset" aria-label="统一防具等级" :value="uniform" @change="setLevel('all',+($event.target as HTMLSelectElement).value)"><option disabled :value="0">混合</option><option v-for="i in Math.max(...parts.map(max))" :value="i">Lv.{{i}}</option></select>
   </label>
  </footer>
 </section>
 <div v-for="i in [1,2]" role="separator" :aria-label="i===1?'调整装备栏宽度':'调整技能栏宽度'" aria-orientation="vertical" :aria-valuenow="bounds[i-1]" tabindex="0" :class="'grip grip'+i" title="左右拖动调宽 · 双击复位" @pointerdown="drag($event,i)" @keydown.left.prevent="nudge(i,-16)" @keydown.right.prevent="nudge(i,16)" @keydown.home.prevent="resetWidth" @dblclick="resetWidth"><GripVertical/></div>
 <div id="catalog" style="display:contents"></div>
 <Teleport defer :to="mobile?'#after-'+slot:'#catalog'">
  <Picker v-show="!mobile||mobileOpen" :fit="f" :charms="lib.charms" :slot="slot" :gem="target" :free="result.free[slot]" :filter="findSkill" :focus-id="focusId" @apply="apply" @preview="preview=$event" @edit="edit($event)" @close="mobileOpen=false;preview=null;scroll('row-'+slot)" @library="go('charms')"/>
 </Teleport>
 <Overview :r="result" :fit="f" :forecast="forecast" @filter="findJewels"/>
 </div>
 <div class="layoutfoot flex">
  <span><GripVertical/>拖动分隔线调整栏宽，双击复位</span>
  <button class="link" @click="resetWidth"><RefreshCcw/>恢复默认布局</button>
 </div>
 </template>
 <AutoPage v-else-if="currentArea==='auto'" :base="f" :charms="lib.charms" @go="go" @load="x=>replace(x,true)"/>
 <section v-else-if="currentArea==='charms'" class="pagebody">
 <div id="charms" class="sectionline flex">
  <h2><Gem/>护石库 <small>{{lib.charms.length}} 颗</small></h2>
  <div class="flex gap"><button class="link" @click="toggleImport"><FileInput/>{{importOpen?'收起导入':'批量导入'}}</button>
  <button class="primary" @click="edit()"><Plus/>添加护石</button></div>
 </div>
 <CharmImport v-if="importOpen" :charms="lib.charms" @merge="merge" @close="importOpen=false"/>
 <div class="worn flex" v-if="f.charm">
   <span class="plate charm"><Badge part="charm"/></span>
   <div class="detail"><small>当前穿戴 · {{db.charms[f.charm.grade].name}} · {{f.charm.slots}} 孔</small><b>{{charmText(f.charm)}}</b></div>
   <button class="outline" @click="edit(f.charm)"><Pencil/>编辑当前护石</button>
   <button class="link" @click="go('board')"><ArrowLeft/>返回配装台</button>
 </div>
 <div class="charmgrid">
  <section class="panel inventory">
   <header class="flex"><h2>已收藏</h2><small>{{inventory.length}} / {{lib.charms.length}}</small></header>
   <div class="tools flex gap">
    <label class="search"><Search/><input type="search" v-model="query" aria-label="搜索护石库" placeholder="按护石名称或技能筛选"></label>
   </div>
   <article v-for="{item,i} in inventory.slice(0,charmsShown)" :key="i" class="flex record">
    <span class="plate charm"><Badge part="charm"/></span><div class="detail"><b>{{charmText(item)}}</b><small class="sub">{{db.charms[item.grade].name}} · {{item.slots}} 孔</small></div>
    <button class="icon" @click="edit(item,i)" aria-label="编辑护石"><Pencil/></button>
    <button class="icon danger" @click="discard(i,true)" aria-label="删除护石"><Trash2/></button>
    <button class="outline" @click="saveCharm(item,true,false)">装备</button>
   </article>
   <button class="more" v-if="charmsShown<inventory.length" @click="charmsShown+=24">再显示 {{Math.min(24,inventory.length-charmsShown)}} 颗护石 · 还有 {{inventory.length-charmsShown}} 颗</button>
   <div class="empty" v-if="!inventory.length">
    <Badge part="charm"/><b>{{query?'没有匹配的护石':'还没有收藏的护石'}}</b>
    <span v-if="!query">手动录入或批量导入，也可以保存当前穿戴的护石。</span>
    <button class="outline" v-if="f.charm&&!query" @click="saveCharm(f.charm,false,true)" :disabled="editId>=0">收藏当前护石</button>
   </div>

  </section>
  <CharmEditor :key="revision" :charm="editing" :editing="editId>=0" :issue="issue" @save="saveCharm" @close="edit(null,-1,false)"/>
 </div>
 </section>
 <section v-else-if="currentArea==='sets'" class="pagebody">
 <div class="sectionline flex" id="sets"><h2><BookMarked/>我的配装 <small>{{lib.sets.length}} 套</small></h2><button class="link" @click="go('board')"><ArrowLeft/>返回配装台</button></div>
 <section class="panel library">
  <div class="tools flex gap">
   <label class="search"><Search/><input type="search" v-model="setQuery" aria-label="搜索我的配装" placeholder="搜索配装、武器种类或发动技能"></label>
   <button class="primary" @click="save"><Save/>保存当前配装</button>
  </div>
  <article v-for="{item,i,r} in shownSets" :key="i" class="flex record">
   <span class="plate"><SquareStack/></span><div class="detail"><b>{{item.name}}</b><small class="sub">{{db.types[item.type].name}} · 防御 {{r.defense}} · {{Object.values(r.active).map(x=>x.name).join('、')||'未发动技能'}}</small></div>
   <button class="icon danger" @click="discard(i,false)" aria-label="删除配装"><Trash2/></button>
   <button class="outline" @click="replace(item,true)">载入</button>
  </article>
  <button class="more" v-if="setsShown<saved.length" @click="setsShown+=24">再显示 {{Math.min(24,saved.length-setsShown)}} 套 · 还有 {{saved.length-setsShown}} 套</button>
  <p class="empty" v-if="!saved.length">{{setQuery?'没有匹配的配装':'还未保存配装。保存后可随时载入装备、珠子和护石。'}}</p>
  <h3 class="examplesTitle">示例配装</h3><div class="demogrid">
   <button class="choose demo" v-for="(x,i) in examples" @click="replace(x,true)"><Badge :part="(['head','chest','arms','legs'] as const)[i]"/><span class="detail"><b>{{x.name}}</b><small class="sub">{{captions[i]}}</small></span></button>
  </div>
  <footer><small>备份包含全部护石、配装和当前草稿。{{android?'与网页版分开保存，换机或卸载前请先导出。':'更换浏览器或移动文件前请先导出。'}}</small></footer>
 </section>
 </section>
 <section v-else class="pagebody">
 <div class="sectionline flex" id="help"><h2><CircleHelp/>规则说明</h2><button class="link" @click="go('board')"><ArrowLeft/>返回配装台</button></div>
 <section class="panel rules">
 <article v-if="android"><b>安卓离线版</b><p>装备库和配装搜索都在本机运行。迁移存档时，先在原设备「导出备份」，再在这里「恢复备份」并选择 JSON 文件。恢复会覆盖当前存档，卸载前请先导出。</p></article>
 <article v-else><b>安卓离线版</b><p>首次打开也能离线配装。先在网页「导出备份」，再到 App「恢复备份」即可迁移数据。恢复会覆盖目标存档。</p>
  <div class="get-links"><a :href="release.apk"><Download/>直接下载 APK</a><a :href="downloadPage" target="_blank" rel="noopener">介绍与安装说明</a></div>
 </article>
<article><b>自动配装</b><p>按实际效果匹配目标，同技能系更高档也满足。沿用手动页的武器、等级与猎人性别。锁定防具保留当前等级，其余按满级，所有部位重新装珠。默认仅采用护石库中的记录。</p></article>
<article><b>搜索范围</b><p>按防具和护石组合去重，每组保留余孔最多的一种插法。装饰珠可重复使用，不限制素材、珠子库存和任务进度。搜索不设套数与时限，可暂停后继续。防御力或余孔相同，按另一项从高到低排列。搜索完成前为阶段排名。</p></article>
<article><b>穿戴与珠孔</b><p>点击部位更换装备。武器决定剑士或射手，头部按单件限制处理。新装备默认满级，可逐件降级。点带加号的空孔，再点候选珠子即可装入。多孔珠的格子会相连。点已装珠子可以替换或卸下，珠孔仅限同一部位使用。</p></article>
<article><b>技能点数</b><p>正负点相加，达到门槛才发动，同系取达到的最高档。负点也可能发动负面技能。展开技能系可查每项来源和全部门槛。进度条仅表示当前档或首档进度。</p></article>
<article><b>螳螂套</b><p>秘术达到 10 点，给非零合计各加 2，包括负点和护石强化。护石强化 8 → 10 后，护石原生点及护石上的珠子再算一份。加 2 本身不会翻倍。抵消为零按倍加前合计判断。</p></article>
<article><b>胴系统倍加</b><p>每件胴倍多算一份胴部的技能点和珠子，包含负点。不复制防御、耐性与孔位。</p></article>
<article><b>二名与复合技能</b><p>按单件强化等级解锁技能点。旧二名 Lv.6、Lv.14，新二名 Lv.1、Lv.4 分别解锁普通与真系列。两个技能系分别凑点。实际效果会展开包含的技能，重复效果不叠加，不增加原始点数。</p></article>
<article><b>数据边界</b><p>基础面板只合计装备本身，不推算战斗伤害与条件增益。效果列表展示已发动和复合包含的技能，不按武器过滤。护石库可导出本机全量备份，不校验整颗护石的随机生成条件。数据来自 M01 社区资料库。</p></article>
 </section>
 </section>
 <div class="bottom"><Badge part="crest"/>MHGU　·　猎装工坊　/　{{android?'安卓版 0.5.0 β1':'v0.4.0'}}</div>
</main>
<div class="toast" role="status" v-if="note">{{note}}</div>
</template>
