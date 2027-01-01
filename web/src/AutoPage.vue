<script setup lang="ts">
import {tr,comma} from './i18n.ts'
import {computed,onBeforeUnmount,ref,watch,nextTick} from 'vue'
import {ScanSearch,Search,ShieldCheck,Gem,LockKeyhole,ArrowRight,ArrowLeft,ChevronRight,ChevronLeft,Plus,Check,X,Ban,Square,RefreshCcw,Clock3,Sparkles,SlidersHorizontal,BookMarked,ChevronDown,Swords,AlertTriangle,LoaderCircle} from 'lucide-vue-next'
import {calculate,clone,parts,slots,label,capacity,type Charm,type Fit,type Part,type Slot,type Step} from './engine'
import {armorKey,charmId,stepsOf,verifyHit,resolvedQuery,type Query,type Page,type Progress} from './search'
import StageFilter from './StageFilter.vue'
import {armorLevel,reachable} from './progression'
import {stage,progressFilter,config as c,results,session,toggleGoal,isRequired,setGoals,toggleRequired} from './autoState'
import {ArrowUp,ArrowDown,BookOpen,Minus} from 'lucide-vue-next'
import {findEffects} from './effects'
import {aliases,db,catalogText,charmText,gear,match,treeIndex} from './data'
import Solver from './search.worker?worker&inline'
import Badge from './Badge.vue'
import Stone from './Stone.vue'
import Landscape from './Landscape.vue'
import './auto.css'

const props=defineProps<{base:Fit;charms:Charm[]}>()
const emit=defineEmits<{go:[string];load:[Fit]}>()
const skillQuery=ref(''),expanded=ref(false),charmQuery=ref(''),setup=ref(false)
const resultBox=ref<HTMLElement>(),criteriaBox=ref<HTMLElement>()
function jumpTo(el?:HTMLElement){
 el?.scrollIntoView({block:'start',behavior:'instant'})
}
const allowed=computed(()=>!props.base.weapon||reachable(db.types[props.base.type].lines[props.base.weapon.id].levels[props.base.weapon.level-1].g,stage.value))
const armed=computed(()=>!stage.value||(allowed.value&&c.useWeapon))
const weapon=computed(()=>armed.value&&props.base.weapon?db.types[props.base.type].lines[props.base.weapon.id]:null)
const style=computed(()=>db.types[props.base.type].style)
const all=stepsOf(db)
const byId=new Map(all.map(s=>[s.id,s]))
const targets=computed(()=>c.ids.map(id=>byId.get(id)!))
const required=computed(()=>targets.value.filter(isRequired))
const optional=computed(()=>targets.value.filter(s=>!isRequired(s)))
const tiers=(s:Step)=>db.trees[s.tree].steps.filter(t=>t.n>0)
const minimum=(s:Step)=>byId.get(c.floors[s.tree])??s
const upgrades=computed(()=>required.value.filter(s=>minimum(s).n<s.n))
const selected=computed(()=>[...required.value,...optional.value])
const last=(t:number)=>db.trees[t].steps.filter(x=>x.n>0).at(-1)!
const common=computed(()=>[71,75,70,...(style.value==='射手'?[67,51,66]:[35,36,94]),72,77,82,83,18,78].map(last).filter(Boolean))
const choices=computed(()=>{
 const filter=skillQuery.value.trim()
 return filter?findEffects(filter).filter(s=>s.n>0):expanded.value?all:common.value
})
const shown=computed(()=>expanded.value?choices.value:choices.value.slice(0,skillQuery.value?12:6))
const opposite=(s:Step)=>s.usage!=='通用'&&s.usage!==style.value
const incompatible=computed(()=>selected.value.filter(opposite))
function pickSkill(step:Step){
 toggleGoal(step,byId)
 skillQuery.value='';expanded.value=false
}
function move(s:Step,delta:number){
 const list=isRequired(s)?upgrades.value:optional.value
 const other=list[list.indexOf(s)+delta]
 if(!other)return
 const a=c.ids.indexOf(s.id),b=c.ids.indexOf(other.id)
 const next=c.ids.slice()
 next[a]=other.id
 next[b]=s.id
 c.ids=next
}
function preset(){setGoals([last(71).id,last(75).id]);skillQuery.value=''}
function useManual(){
 const steps=Object.values(calculate(db,props.base).active).filter(x=>x.n>0)
 if(steps.length)setGoals(steps.map(s=>s.id))
}
function clear(){
 setGoals([]);skillQuery.value='';expanded.value=false;c.use='all';c.selected=[]
 c.noJewels=false;c.useWeapon=false;Object.assign(progressFilter,{enabled:false,hub:1,village:1,partial:false})
 c.locks=[];c.exclude=[];c.sort='高防御';charmQuery.value='';setup.value=false
}
const library=computed(()=>props.charms.map(item=>({item,key:charmId(item),text:charmText(item)})))
const charmLimit=ref(24)
watch(charmQuery,()=>charmLimit.value=24)
const filtered=computed(()=>!charmQuery.value.trim()?library.value:library.value.filter(x=>match(x.text+' '+aliases(db.charms[x.item.grade]).join('|')+' '+x.item.skills.map(([t])=>treeIndex[t]).join(' '),charmQuery.value)))
const checked=computed(()=>new Set(c.selected))
const sourceMode=computed(()=>!props.charms.length?'none':c.use)
const using=computed<(Charm|null)[]>(()=>sourceMode.value==='none'?[null]:c.use==='all'?props.charms:library.value.filter(x=>checked.value.has(x.key)).map(x=>x.item))
const conflict=computed(()=>c.locks.find(p=>{
 const a=props.base.armor[p]
 return a&&a.level>armorLevel(db.armor[p][a.id],stage.value)
}))
const blocked=computed(()=>conflict.value?tr('请解除超出进度的锁定 · {0}',label[conflict.value]):stage.value&&!stage.value.hub&&!stage.value.village?tr('请选择至少一条任务线'):!c.ids.length&&!stage.value?tr('请先选择目标技能'):!using.value.length?props.charms.length?tr('请选择至少一颗护石'):tr('护石库为空，可先录入或选择不带护石'):'')
c.locks=c.locks.filter(p=>props.base.armor[p]&&!c.exclude.includes(armorKey(p,props.base.armor[p]!.id)))
if(c.selected.length){
 const available=new Set(library.value.map(x=>x.key))
 c.selected=c.selected.filter(k=>available.has(k))
}
const noArmor=computed(()=>parts.every(p=>!props.base.armor[p]))
function toggleLock(p:Part){
 if(c.locks.includes(p)){c.locks=c.locks.filter(x=>x!==p);return}
 const a=props.base.armor[p]
 if(!a)return
 c.exclude=c.exclude.filter(k=>k!==armorKey(p,a.id));c.locks.push(p)
}
function exclude(p:Part,id:number){
 const k=armorKey(p,id)
 c.exclude=[...new Set([...c.exclude,k])]
 setup.value=true
}
function excludeName(k:string){
 const [p,id]=k.split('/')
 return label[p as Part]+' · '+db.armor[p as Part][+id].name
}
const fingerprint=computed(()=>JSON.stringify([props.base.type,props.base.weapon,props.base.sex,
 c.ids,c.requiredTrees,c.floors,c.noJewels,stage.value,armed.value,using.value.map(charmId),c.locks.map(p=>[p,props.base.armor[p]]),c.exclude]))
const running=computed(()=>c.status==='running')
const hits=computed(()=>results.value?.hits??[])
const start=computed(()=>results.value?.start??0n)
const total=computed(()=>c.progress?.found??0n)
const position=computed(()=>start.value+BigInt(c.show))
const outdated=computed(()=>results.value&&results.value.total!==total.value)
const jump=ref('')
function request(rank:bigint){
 if(rank<0n||rank>=total.value)return
 session.worker?.postMessage({type:'page',rank,order:c.sort})
}
function goToRank(){
 const input=jump.value.replace(/[,，\s]/g,'')
 if(!/^\d+$/.test(input))return
 const n=BigInt(input)
 request(n<1n?0n:n>total.value?total.value-1n:n-1n)
 jump.value=''
}
function pause(){
 if(running.value){
  c.status='cancelled'
  session.worker?.postMessage({type:'pause'})
 }
}
function resume(){
 if(c.status!=='cancelled')return
 c.status='running'
 session.worker?.postMessage({type:'resume'})
}
onBeforeUnmount(pause)
function resetResults(){
 session.worker?.terminate()
 session.worker=undefined
 results.value=null;c.issue='';c.progress=null;c.status='idle';c.show=0;jump.value=''
}
watch(fingerprint,v=>{if(c.fingerprint!==v)resetResults()},{immediate:true,flush:'sync'})
function query():Query{
 const b=clone(props.base)
 if(!armed.value)b.weapon=null
 b.charm=null
 for(const s of slots)b.jewels[s]=[]
 return clone({base:b,goals:c.ids,stage:stage.value,noJewels:c.noJewels,
  minimum:Object.fromEntries(upgrades.value.map(s=>[s.id,minimum(s).id])),required:required.value.map(s=>s.id),charms:using.value,locks:c.locks,exclude:c.exclude})
}
function fail(message:string){
 resetResults();c.status='error';c.issue=message
}
type Update={progress?:Progress&{done:boolean};paused?:boolean;page?:Page;focus:number;error?:string}
function run(){
 if(blocked.value||running.value)return
 resetResults()
 const data=query()
 c.fingerprint=fingerprint.value;c.status='running'
 try{
  const w=session.worker=new Solver()
  w.onmessage=({data:msg}:{data:Update})=>{
   if(session.worker!==w)return
   try{
    if(msg.error){fail(tr(msg.error));return}
    if(msg.progress){
     c.progress=msg.progress
     if(msg.progress.done)c.status='done'
    }
    if(msg.page&&msg.page.order===c.sort){
     const effective=resolvedQuery(data,c.progress)
     for(const h of msg.page.hits)verifyHit(db,effective,h.fit)
     results.value=msg.page;c.show=msg.focus
    }
   }catch(e){fail(e instanceof Error?e.message:tr('结果校验失败'))}
  }
  w.onerror=e=>{if(session.worker===w)fail(e.message||tr('无法启动本地搜索，请使用 Edge 或 Chrome 打开'))}
  w.postMessage({type:'start',query:data,catalog:catalogText,order:c.sort})
  if(innerWidth<960)nextTick(()=>jumpTo(resultBox.value))
 }catch(e){fail(e instanceof Error?e.message:tr('搜索无法启动'))}
}
const hit=computed(()=>hits.value[c.show])
const outfit=computed(()=>hit.value?.fit)
const stats=computed(()=>outfit.value?calculate(db,outfit.value):null)
const actual=(s:Step)=>stats.value?.effects[s.tree]
const achieved=computed(()=>selected.value.filter(s=>(actual(s)?.n??0)>0))
const lower=computed(()=>achieved.value.filter(s=>actual(s)!.n<s.n))
const missed=computed(()=>optional.value.filter(s=>(actual(s)?.n??0)<=0))
const additions=computed(()=>Object.values(stats.value?.active??{}).filter(s=>!achieved.value.some(t=>t.tree===s.tree&&s.n>0)))
const message=computed(()=>running.value&&c.progress?.tested!==undefined&&!c.progress.matched?
 tr('核对优先级 {0}/{1}',c.progress.tested+1,upgrades.value.length+optional.value.length):({
 idle:tr('等待搜索'),running:tr('正在搜索全部组合'),cancelled:tr('已暂停，可继续搜索'),done:tr('已检查全部组合'),error:tr('搜索失败')
})[c.status])
const names=(fit:Fit,s:Slot)=>{
 if(s==='charm')return fit.charm?db.charms[fit.charm.grade].name:tr('不带护石')
 if(s==='weapon')return weapon.value?.name??tr('不带武器')
 return gear(fit,s).name
}
function description(f:Fit,s:Slot){
 if(s==='charm')return f.charm?charmText(f.charm):''
 if(s==='weapon')return f.weapon?db.types[f.type].name+' · Lv.'+f.weapon.level:db.types[f.type].name+tr(' · 0 孔')
 const a=gear(f,s),lv=f.armor[s]!.level
 return 'Lv.'+lv+tr(' · 防 ')+a.defs[lv-1]+(a.torso?tr(' · 胴倍'):'')
}
function loadFit(){
 if(!outfit.value||c.fingerprint!==fingerprint.value)return
 try{
  const f=verifyHit(db,resolvedQuery(query(),c.progress),outfit.value).fit
  f.name=(tr('自配 · ')+(achieved.value.slice(0,3).map(x=>actual(x)!.name).join(' + ')||tr('防 {0}',stats.value!.defense))+' #'+(position.value+1n)).slice(0,48)
  emit('load',f)
 }catch(e){fail(e instanceof Error?e.message:tr('导入前校验未通过'))}
}
function reason(s:Step){
 const r=stats.value!
 const item=r.effects[s.tree]
 if(!item)return ''
 const via=r.via[s.tree]?.join(comma)
 if(via&&r.active[s.tree]?.id!==item.id)return tr('来自 ')+via
 return db.trees[s.tree].name+' '+r.points[s.tree]+' / '+item.n
}
</script>
<template>
<section id="auto" class="auto">
 <header class="project">
  <Landscape/>
  <div class="flex titlebox"><h1>{{tr('自动配装')}}</h1><span class="format">{{tr('{0}猎人 · {1} · {2}',tr(base.sex),tr(style),db.types[base.type].name)}}</span></div>
  <button class="baseWeapon" @click="emit('go','board')" :title="tr('去手动配装台调整武器、等级和猎人性别')">
   <Swords/><span>{{tr('{0}{1} · {2} 孔',weapon?.name??tr('不带武器'),armed&&base.weapon?' Lv.'+base.weapon.level:'',armed?capacity(db,base,'weapon'):0)}}</span><span>{{tr('更换')}}</span><ChevronRight/>
  </button>
 </header>
 <div class="searchRail" v-if="c.status!=='idle'">
  <button @click="jumpTo(criteriaBox)"><SlidersHorizontal/>{{tr('条件 {0}',selected.length)}}</button>
  <button @click="jumpTo(resultBox)"><BookMarked/>{{tr('结果 {0}',total.toLocaleString())}}</button>
  <button v-if="running" @click="pause"><Square/>{{tr('暂停')}}</button>
  <button v-else-if="c.status==='cancelled'" @click="resume"><ScanSearch/>{{tr('继续')}}</button>
 </div>
 <div class="automatic">
 <div class="panel criteria" ref="criteriaBox">
  <header class="flex"><h2><ScanSearch/>{{tr('搜索条件')}}</h2><button class="link" @click="clear"><RefreshCcw/>{{tr('重置')}}</button>
   <button class="primary quickRun" v-if="!blocked&&c.status==='idle'" @click="run"><ScanSearch/>{{tr('搜索')}}</button>
  </header>
  <section class="hunt">
   <StageFilter :base="base"/>
   <template v-if="stage">
    <small>{{tr('按可达强化等级排名。留空技能可直接查装备。')}}</small>
    <label class="pickCharm" v-if="base.weapon&&allowed"><input type="checkbox" v-model="c.useWeapon">{{tr('使用自备武器 · {0}',db.types[base.type].lines[base.weapon.id].name)}}</label>
    <small v-if="!allowed">{{tr('当前武器超出进度或来源待核，本次不带武器。')}}</small>
   </template>
   <div class="tabs sources socketsMode">
    <button v-for="off in [false,true]" :aria-pressed="c.noJewels===off" :class="{on:c.noJewels===off}" @click="c.noJewels=off"><component :is="off?Ban:Gem"/>{{off?tr('不插珠'):tr('自动装珠')}}</button>
   </div>
  </section>
  <section>
   <div class="flex"><h3>{{tr('目标技能')}} <small>{{tr('{0} 项',c.ids.length)}}</small></h3>
    <button class="link" v-if="c.ids.length" @click="setGoals([])">{{tr('清空技能')}}</button>
    <button class="link" v-else :disabled="!Object.values(calculate(db,base).active).some(s=>s.n>0)" @click="useManual">{{tr('沿用手动页技能')}}</button>
   </div>
   <div class="goal-policy" v-if="selected.length">
    <div class="goal-bulk" v-if="selected.length>1">
     <button :disabled="!optional.length" @click="c.requiredTrees=targets.map(s=>s.tree)">{{tr('全部必选')}}</button>
     <button :disabled="!required.length" @click="c.requiredTrees=[];c.floors={}">{{tr('全部可选')}}</button>
    </div>
    <small>{{tr('先保证全部最低档，再从上到下提升必选，最后安排可选。')}}</small>
    <ol class="ordered-goals">
     <li v-for="(s,i) in selected" :key="s.id" :class="{mandatory:isRequired(s)}" :data-goal="s.id">
      <button class="kind" :aria-pressed="isRequired(s)" :aria-label="isRequired(s)?tr('把{0}设为可选',s.name):tr('把{0}设为必选',s.name)" @click="toggleRequired(s)">
       <LockKeyhole v-if="isRequired(s)"/><span v-else>{{i-required.length+1}}</span>
       {{isRequired(s)?tr('必选'):tr('可选')}}
      </button>
      <b :title="s.desc">{{s.name}}</b>
      <template v-if="upgrades.includes(s)&&upgrades.length>1">
       <button :aria-label="tr('上移 {0}',s.name)" :disabled="upgrades[0]===s" @click="move(s,-1)"><ArrowUp/></button>
       <button :aria-label="tr('下移 {0}',s.name)" :disabled="upgrades.at(-1)===s" @click="move(s,1)"><ArrowDown/></button>
      </template>
      <template v-if="!isRequired(s)&&optional.length>1">
       <button :aria-label="tr('上移 {0}',s.name)" :disabled="i===required.length" @click="move(s,-1)"><ArrowUp/></button>
       <button :aria-label="tr('下移 {0}',s.name)" :disabled="i===selected.length-1" @click="move(s,1)"><ArrowDown/></button>
      </template>
      <button :aria-label="tr('移除 ')+s.name" @click="pickSkill(s)"><X/></button>
      <div class="tierFields" v-if="isRequired(s)&&tiers(s).length>1">
       <label>{{tr('最低等级')}}<select :aria-label="s.name+' · '+tr('最低等级')" :value="minimum(s).id" @change="c.floors[s.tree]=+($event.target as HTMLSelectElement).value">
        <option v-for="t in tiers(s).filter(t=>t.n<=s.n)" :value="t.id">{{t.name}}</option>
       </select></label>
       <label>{{tr('目标等级')}}<select :aria-label="s.name+' · '+tr('目标等级')" :value="s.id" @change="c.floors[s.tree]=minimum(s).id;pickSkill(byId.get(+($event.target as HTMLSelectElement).value)!)">
        <option v-for="t in tiers(s)" :value="t.id">{{t.name}}</option>
       </select></label>
      </div>
     </li>
    </ol>
   </div>
   <label class="search"><Search/><input type="search" v-model="skillQuery" @keydown.enter="skillQuery&&choices[0]&&pickSkill(choices[0])" @input="expanded=false" :placeholder="tr('搜索技能或别名，如弱特、匠、看破')" :aria-label="tr('搜索技能')"></label>
   <div class="tokens suggestions">
    <button v-for="s in shown" :key="s.id" :class="{added:c.ids.includes(s.id)}" :aria-pressed="c.ids.includes(s.id)" @click="pickSkill(s)" :title="db.trees[s.tree].name+' '+s.n+' · '+s.desc">
     <Check v-if="c.ids.includes(s.id)"/><Plus v-else/>{{s.name}}
    </button>
    <small v-if="!choices.length">{{tr('没有匹配的发动技能')}}</small>
   </div>
   <div class="skill-links">
    <button v-if="!skillQuery||choices.length>12" class="link allskills" @click="expanded=!expanded">{{expanded?tr('收起'):skillQuery?tr('展开全部匹配'):tr('全部技能')}}<ChevronDown/></button>
    <button class="link push" @click="emit('go','skills')"><BookOpen/>{{tr('查技能效果')}}</button>
   </div>
   <p v-if="incompatible.length" class="issueText">{{tr('{0} 与当前武器类别不符，仍按技能效果搜索。',incompatible.map(x=>x.name).join(comma))}}</p>
  </section>
  <section>
   <div class="flex"><h3>{{tr('护石来源')}} <small>{{sourceMode==='none'?tr('无护石'):using.length+tr(' 颗')}}</small></h3><button class="link" @click="emit('go','charms')">{{tr('管理护石')}}<ChevronRight/></button></div>
   <div class="tabs sources">
    <button v-for="(mode,i) in (['all','selected','none'] as const)" :class="{on:sourceMode===mode}" :disabled="!charms.length&&mode!=='none'" @click="c.use=mode">{{[tr('库中全部'),tr('指定护石'),tr('不带护石')][i]}}</button>
   </div>
   <div class="infoBox" v-if="!charms.length">{{tr('护石库为空，本次不带护石。')}}<button class="link" @click="emit('go','charms')">{{tr('去录入')}}<ArrowRight/></button></div>
   <template v-else-if="sourceMode!=='none'">
    <template v-if="c.use==='selected'">
     <label class="search"><Search/><input type="search" v-model="charmQuery" :placeholder="tr('筛选库中护石')"></label>
     <label class="pickCharm" v-for="entry in filtered.slice(0,charmLimit)" :key="entry.key"><input type="checkbox" v-model="c.selected" :value="entry.key">
      <span>{{entry.text}}</span><small>{{tr('{0} · {1} 孔',db.charms[entry.item.grade].name,entry.item.slots)}}</small>
     </label>
     <button class="more" v-if="filtered.length>charmLimit" @click="charmLimit+=24">{{tr('再显示 {0} 颗 · 还有 {1} 颗',Math.min(24,filtered.length-charmLimit),filtered.length-charmLimit)}}</button>
     <small v-if="!filtered.length">{{tr('没有匹配的护石')}}</small>
    </template>
    <div class="singleInfo" v-else-if="charms.length===1"><Gem/>{{tr('{0} · {1} 孔',charmText(charms[0]),charms[0].slots)}}</div>
   </template>
  </section>
  <section class="lockbox">
   <button class="flex reveal" @click="setup=!setup" :aria-expanded="setup"><SlidersHorizontal/>{{tr('部位与搜索范围')}}<small class="push">{{tr('锁定 {0} · 排除 {1}',c.locks.length,c.exclude.length)}}</small><ChevronDown/></button>
   <div class="settings" v-if="setup">
    <p v-if="stage||c.noJewels">{{tr('锁定保留原等级。超出进度时请先解除锁定。')}}</p>
    <p v-else>{{tr('锁定手动页防具和等级，珠子重新分配。其他防具按满级搜索。')}}</p>
    <div v-if="noArmor" class="infoBox">{{tr('手动页没有可锁定的防具')}}</div>
    <template v-for="p in parts">
     <div v-if="base.armor[p]" class="freeze flex">
      <button @click="toggleLock(p)" :aria-pressed="c.locks.includes(p)" :class="{fixed:c.locks.includes(p)}"><LockKeyhole/>{{label[p]}} · {{gear(base,p).name}} Lv.{{base.armor[p]!.level}}</button>
      <button class="link" v-if="!c.locks.includes(p)&&!c.exclude.includes(armorKey(p,base.armor[p]!.id))" @click="exclude(p,base.armor[p]!.id)">{{tr('排除')}}</button>
     </div>
    </template>
    <div v-if="c.exclude.length" class="tokens removals"><button v-for="k in c.exclude" @click="c.exclude=c.exclude.filter(x=>x!==k)">{{excludeName(k)}}<X/></button></div>
   </div>
  </section>
  <footer>
   <button v-if="running" class="primary start" @click="pause"><Square/>{{tr('暂停搜索')}}</button>
   <button v-else-if="c.status==='cancelled'" class="primary start" @click="resume"><ScanSearch/>{{tr('继续搜索')}}</button>
   <button v-else class="primary start" :disabled="!!blocked" @click="run"><ScanSearch/>{{hits.length?tr('重新搜索'):tr('开始搜索')}}</button>
   <small>{{blocked||(c.noJewels?tr('不使用任何装饰珠，保留全部孔位'):tr('不限套数和时长 · 每套优先保留最多空孔'))}}</small>
  </footer>
 </div>
 <section class="panel outputs" ref="resultBox">
  <header class="flex"><h2><BookMarked/>{{tr('配装结果')}} <span class="count">{{tr('{0} 组',total.toLocaleString())}}</span></h2>
   <select v-model="c.sort" :aria-label="tr('结果排序')" @change="request(0n)"><option value="高防御">{{tr('防御力从高到低')}}</option><option value="多余孔">{{tr('剩余孔位从多到少')}}</option><option value="少换装">{{tr('少换防具优先')}}</option></select>
  </header>
  <div class="searchState flex" v-if="c.status!=='idle'" role="status">
   <span><LoaderCircle v-if="running" class="spin"/>{{message}}</span>
   <small v-if="c.progress"><Clock3/>{{tr('{0} 秒 · {1} 种技能与孔位组合',(c.progress.ms/1000).toFixed(1),c.progress.checks.toLocaleString())}}</small>
  </div>
  <div v-if="!outfit||!stats" class="blankResults">
   <div class="insignia"><Badge part="crest"/></div>
   <template v-if="c.status==='idle'">
    <h2>{{stage&&!c.ids.length?tr('按进度筛选'):tr('想发动哪些技能？')}}</h2>
    <p>{{stage&&!c.ids.length?tr('按可达强化等级排名。留空技能可直接查装备。'):tr('选择目标技能和护石范围，搜索五件防具的组合。')}}<br>{{c.noJewels?tr('不使用任何装饰珠，保留全部孔位'):tr('每套结果会列出武器、防具和护石的装珠位置。')}}</p>
    <button class="outline" v-if="!c.ids.length" @click="preset"><Sparkles/>{{tr('选用弱点特效 + 超会心')}}</button>
    <button class="outline" v-else-if="!charms.length&&c.use!=='none'" @click="emit('go','charms')"><Gem/>{{tr('前往护石库')}}</button>
    <div class="tokens goals" v-else><span v-for="s in selected">{{s.name}}</span></div>
   </template>
   <template v-else-if="running"><h2>{{c.noJewels?tr('正在搜索全部组合'):tr('正在匹配装备与装饰珠')}}</h2><p>{{tr('可随时暂停或继续，已找到的方案会保留。')}}</p></template>
   <template v-else-if="c.status==='error'"><h2>{{tr('未能完成搜索')}}</h2><p>{{c.issue}}</p></template>
   <template v-else-if="c.status==='done'&&required.length">
    <h2>{{tr('当前条件下必选技能无法同时发动')}}</h2>
    <p>{{required.map(s=>minimum(s).name).join(comma)}}</p>
    <p>{{tr('最低等级不能同时满足。请检查进度、装珠模式和护石限制。')}}</p>
    <button class="outline" @click="jumpTo(criteriaBox)">{{tr('调整目标')}}</button>
   </template>
   <template v-else-if="c.status==='done'"><h2>{{tr('当前限制下没有一项目标能发动')}}</h2>
    <p>{{tr('可降低技能档位、更换护石或解除部位限制后再试。')}}</p>
    <button class="outline" @click="jumpTo(criteriaBox)">{{tr('调整目标')}}</button>
   </template>
   <template v-else><h2>{{tr('搜索未完成，暂未找到配装')}}</h2>
    <p>{{tr('可以继续搜索，或调整条件后重搜。')}}</p>
   </template>
  </div>
  <template v-else>
   <div class="scopeNote" v-if="stage||c.noJewels">
    <span v-if="stage">{{tr('按可达强化等级排名')}}</span>
    <span v-if="c.noJewels">{{tr('不插珠')}}</span>
   </div>
   <div class="partial" :class="{complete:!lower.length&&!missed.length}" v-if="required.length||lower.length||missed.length">
    <b v-if="required.length"><LockKeyhole/>{{upgrades.length?tr('必选最低等级全部达成'):tr('必选全部达成')}} · {{required.length}}</b>
    <b v-if="optional.length">{{tr('可选发动 {0}/{1}',optional.length-missed.length,optional.length)}}</b>
    <button class="link" @click="jumpTo(criteriaBox)">{{tr('调整目标')}}</button>
    <p v-for="s in lower" :key="s.id" class="downgrade">{{tr('降档')}} · {{s.name}} → <strong>{{stats.effects[s.tree].name}}</strong></p>
    <p v-if="missed.length">{{tr('未达成')}} · {{missed.map(s=>s.name).join(comma)}}</p>
   </div>
   <div class="resultTools flex">
    <div class="turn">
     <button class="link" @click="request(0n)" :disabled="!start&&!outdated&&!c.show">{{tr('首页')}}</button>
     <button class="icon" :aria-label="tr('上一页')" @click="request(start-6n)" :disabled="!start"><ChevronLeft/></button>
     <span>{{tr('第 {0} – {1} 组',(start+1n).toLocaleString(),(start+BigInt(hits.length)).toLocaleString())}}</span>
     <button class="icon" :aria-label="tr('下一页')" @click="request(start+6n)" :disabled="start+6n>=total"><ChevronRight/></button>
     <button class="link" @click="request(total-1n)" :disabled="position+1n>=total">{{tr('末组')}}</button>
    </div>
    <form class="turn" @submit.prevent="goToRank">
     <input :aria-label="tr('跳转到第几组')" inputmode="numeric" v-model="jump" :placeholder="tr('输入序号')" maxlength="30">
     <button type="submit" class="link" :disabled="!jump">{{tr('跳转')}}</button>
    </form>
   </div>
   <button v-if="outdated" class="refreshRank" @click="request(position)"><RefreshCcw/>{{tr('搜索有新结果，刷新当前排名')}}</button>
   <div class="strip">
    <button class="hit" v-for="(h,i) in hits" :key="i" :aria-pressed="i===c.show" :class="{current:i===c.show}" @click="request(start+BigInt(i))">
     <b>#{{(start+BigInt(i)+1n).toString()}}</b><small>{{tr('防 {0} · 余 {1} 孔',h.defense,h.left)}}</small>
    </button>
   </div>
   <div class="outTitle flex">
    <div class="rank">
     <div class="turn">
      <button class="icon" :aria-label="tr('上一个方案')" @click="request(position-1n)" :disabled="!position"><ChevronLeft/></button>
      <strong>{{tr('方案 {0}',(position+1n).toString())}}</strong>
      <button class="icon" :aria-label="tr('下一个方案')" @click="request(position+1n)" :disabled="position+1n>=total"><ChevronRight/></button>
     </div>
     <span>{{tr('防御')}} <b>{{stats.defense}}</b></span><span>{{tr('余孔')}} <b>{{stats.left}}</b> / {{stats.total}}</span></div>
    <button class="primary adopt" @click="loadFit">{{tr('导入手动配装')}}<ArrowRight/></button>
   </div>
   <div class="achieved">
    <span v-for="s in achieved" :key="s.id" :class="{reduced:lower.includes(s)}" :title="stats.effects[s.tree].desc">
     <LockKeyhole v-if="isRequired(s)"/><ArrowDown v-else-if="lower.includes(s)"/><Check v-else/>
     <b>{{stats.effects[s.tree].name}}</b> {{reason(s)}}
    </span>
    <span v-for="s in missed" class="miss" :title="s.desc"><Minus/><b>{{s.name}}</b> {{db.trees[s.tree].name}} {{stats.points[s.tree]??0}} / {{s.n}}</span>
   </div>
   <div class="planrows">
    <div class="planrow keyrow"><span>{{tr('部位与装备')}}</span><span>{{c.noJewels?tr('余孔'):tr('装饰珠位置')}}</span></div>
    <div v-for="s in slots" class="planrow" :data-slot="s">
     <div class="wear"><Badge :part="s"/><span class="detail">
      <span><small>{{label[s]}}</small><b>{{names(outfit,s)}}</b>
      <LockKeyhole v-if="s!=='weapon'&&s!=='charm'&&c.locks.includes(s)"/></span>
      <small>{{description(outfit,s)}}</small>
     </span></div>
     <div class="fitted">
      <span v-for="id in outfit.jewels[s]" class="gemName"><Stone :id="id"/>{{db.jewels[id].name}}</span>
      <small v-if="stats.free[s]" class="gapHole">{{tr('空 {0} 孔',stats.free[s])}}</small>
      <small v-else-if="!capacity(db,outfit,s)">{{tr('无孔位')}}</small>
     </div>
     <button class="ban" v-if="s!=='weapon'&&s!=='charm'&&!c.locks.includes(s)" :title="tr('排除')+names(outfit,s)+tr('并调整条件')" :aria-label="tr('排除')+label[s]" @click="exclude(s,outfit.armor[s]!.id)"><Ban/></button>
    </div>
   </div>
   <div class="extras" v-if="additions.length"><small>{{tr('同时发动')}}</small><span v-for="s in additions" :class="{danger:s.n<0}"><AlertTriangle v-if="s.n<0"/>{{s.name}}</span></div>
   <footer class="resultNote"><small>{{c.noJewels?tr('不使用任何装饰珠，保留全部孔位'):tr('同一套防具与护石只计一次 · 显示余孔最多的一种插法{0}',c.status==='done'&&!outdated?'':tr(' · 当前为阶段排名'))}}</small></footer>
  </template>
 </section>
 </div>
</section>
</template>
