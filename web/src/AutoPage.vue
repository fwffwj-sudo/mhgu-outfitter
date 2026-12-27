<script setup lang="ts">
import {computed,onBeforeUnmount,ref,watch,nextTick} from 'vue'
import {ScanSearch,Search,ShieldCheck,Gem,LockKeyhole,ArrowRight,ArrowLeft,ChevronRight,ChevronLeft,Plus,Check,X,Ban,Square,RefreshCcw,Clock3,Sparkles,SlidersHorizontal,BookMarked,ChevronDown,Swords,AlertTriangle,LoaderCircle} from 'lucide-vue-next'
import {calculate,clone,parts,slots,label,capacity,type Charm,type Fit,type Part,type Slot,type Step} from './engine'
import {armorKey,charmId,stepsOf,verifyHit,type Query,type Hit,type Progress,type Report} from './search'
import {config as c,hits} from './autoState'
import {db,charmText,gear,match,norm,treeIndex} from './data'
import Solver from './search.worker?worker&inline'
import Badge from './Badge.vue'
import Stone from './Stone.vue'
import Landscape from './Landscape.vue'
import './auto.css'

const props=defineProps<{base:Fit;charms:Charm[]}>()
const emit=defineEmits<{go:[string];load:[Fit]}>()
const skillQuery=ref(''),expanded=ref(false),charmQuery=ref(''),setup=ref(false)
const resultBox=ref<HTMLElement>()
const weapon=computed(()=>props.base.weapon?db.types[props.base.type].lines[props.base.weapon.id]:null)
const style=computed(()=>db.types[props.base.type].style)
const all=stepsOf(db)
const byId=new Map(all.map(s=>[s.id,s]))
const selected=computed(()=>c.ids.map(id=>byId.get(id)!))
const last=(t:number)=>db.trees[t].steps.filter(x=>x.n>0).at(-1)!
const common=computed(()=>[71,75,70,...(style.value==='射手'?[67,51,66]:[35,36,94]),72,77,82,83,18,78].map(last).filter(Boolean))
const choices=computed(()=>{
 const filter=skillQuery.value.trim()
 const rows=filter?all.filter(s=>match(treeIndex[s.tree],filter)):expanded.value?all:common.value
 if(filter){
  const term=norm(filter)
  function score(s:Step){
   if(norm(s.name)===term||db.stepNames[s.id]?.some(name=>norm(name)===term))return 3
   if(norm(s.name).includes(term))return 2
   return s.n===last(s.tree)?.n?1:0
  }
  rows.sort((a,b)=>score(b)-score(a)||a.tree-b.tree||a.n-b.n)
 }
 return rows
})
const shown=computed(()=>expanded.value?choices.value:choices.value.slice(0,skillQuery.value?12:6))
const opposite=(s:Step)=>s.usage!=='通用'&&s.usage!==style.value
const incompatible=computed(()=>selected.value.filter(opposite))
function pickSkill(step:Step){
 const existing=selected.value.find(s=>s.tree===step.tree)
 if(existing)c.ids=c.ids.filter(id=>id!==existing.id)
 if(existing?.id!==step.id)c.ids.push(step.id)
 skillQuery.value='';expanded.value=false
}
function preset(){c.ids=[last(71).id,last(75).id];skillQuery.value=''}
function useManual(){
 const steps=Object.values(calculate(db,props.base).active).filter(x=>x.n>0)
 if(steps.length)c.ids=steps.map(s=>s.id)
}
function clear(){
 c.ids=[];skillQuery.value='';expanded.value=false;c.use='all';c.selected=[]
 c.locks=[];c.exclude=[];c.limit=40;c.seconds=8;charmQuery.value='';setup.value=false
}
const library=computed(()=>props.charms.map(item=>({item,key:charmId(item),text:charmText(item)})))
const filtered=computed(()=>library.value.filter(x=>match(x.text+' '+db.charms[x.item.grade].name+' '+x.item.skills.map(([t])=>treeIndex[t]).join(' '),charmQuery.value)))
const using=computed<(Charm|null)[]>(()=>c.use==='none'?[null]:c.use==='all'?props.charms:library.value.filter(x=>c.selected.includes(x.key)).map(x=>x.item))
const blocked=computed(()=>!c.ids.length?'请先选择目标技能':!using.value.length?props.charms.length?'请选择至少一颗护石':'护石库为空，可先录入或选择不带护石':'')
c.locks=c.locks.filter(p=>props.base.armor[p]&&!c.exclude.includes(armorKey(p,props.base.armor[p]!.id)))
c.selected=c.selected.filter(k=>library.value.some(x=>x.key===k))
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
 c.ids,using.value.map(charmId),c.locks.map(p=>[p,props.base.armor[p]]),c.exclude,c.limit,c.seconds]))
const running=computed(()=>c.status==='running')
let worker:Worker|undefined
function stop(){
 worker?.terminate();worker=undefined
 if(running.value)c.status='cancelled'
}
onBeforeUnmount(stop)
function resetResults(){
 stop();hits.value=[];c.issue='';c.progress=null;c.status='idle';c.show=0
}
watch(fingerprint,v=>{if(c.fingerprint!==v)resetResults()},{immediate:true,flush:'sync'})
function query():Query{
 const b=clone(props.base)
 b.charm=null
 for(const s of slots)b.jewels[s]=[]
 return clone({base:b,goals:c.ids,charms:using.value,locks:c.locks,exclude:c.exclude,limit:c.limit,timeMs:c.seconds*1000})
}
function fail(message:string){
 stop();c.status='error';c.issue=message
}
function run(){
 if(blocked.value||running.value)return
 resetResults()
 const data=query()
 c.fingerprint=fingerprint.value;c.status='running'
 try{
  const w=worker=new Solver()
  w.onmessage=({data:msg}:{data:{progress?:Progress;hit?:Hit;finish?:Omit<Report,'hits'>;error?:string}})=>{
   if(worker!==w)return
   try{
    if(msg.error){fail(msg.error);return}
    if(msg.progress)c.progress=msg.progress
    if(msg.hit)hits.value=[...hits.value,verifyHit(db,data,msg.hit.fit)]
    if(msg.finish){
     c.progress=msg.finish;c.status=msg.finish.reason
     stop()
    }
   }catch(e){fail(e instanceof Error?e.message:'结果校验失败')}
  }
  w.onerror=e=>{if(worker===w)fail(e.message||'无法启动本地搜索，请使用 Edge 或 Chrome 打开')}
  w.postMessage({query:data,db})
  if(innerWidth<960)nextTick(()=>resultBox.value?.scrollIntoView({block:'start'}))
 }catch(e){fail(e instanceof Error?e.message:'搜索无法启动')}
}
const sorted=computed(()=>{
 const a=hits.value.slice()
 const changed=(h:Hit)=>parts.filter(p=>h.fit.armor[p]?.id!==props.base.armor[p]?.id).length
 return a.sort((a,b)=>{
  if(c.sort==='高防御')return b.defense-a.defense||b.left-a.left
  if(c.sort==='多余孔')return b.left-a.left||b.defense-a.defense
  if(c.sort==='少换装')return changed(a)-changed(b)||a.bad-b.bad||b.defense-a.defense
  return a.bad-b.bad||b.defense-a.defense||b.left-a.left||a.used-b.used
 })
})
const hit=computed(()=>sorted.value[c.show])
const outfit=computed(()=>hit.value?.fit)
const stats=computed(()=>outfit.value?calculate(db,outfit.value):null)
const additions=computed(()=>Object.values(stats.value?.active??{}).filter(s=>!selected.value.some(t=>t.tree===s.tree&&s.n>0)))
const message=computed(()=>({
 idle:'等待搜索',running:'正在搜索',cancelled:'已停止，搜索未完成',done:'已检查全部组合',limit:'达到结果上限，尚有组合未检查',timeout:'已到时间上限，搜索未完成',error:'搜索失败'
})[c.status])
const names=(fit:Fit,s:Slot)=>{
 if(s==='charm')return fit.charm?db.charms[fit.charm.grade].name:'不带护石'
 if(s==='weapon')return weapon.value?.name??'不带武器'
 return gear(fit,s).name
}
function description(f:Fit,s:Slot){
 if(s==='charm')return f.charm?charmText(f.charm):''
 if(s==='weapon')return f.weapon?db.types[f.type].name+' · Lv.'+f.weapon.level:db.types[f.type].name+' · 0 孔'
 const a=gear(f,s),lv=f.armor[s]!.level
 return 'Lv.'+lv+' · 防 '+a.defs[lv-1]+(a.torso?' · 胴倍':'')
}
function loadFit(){
 if(!outfit.value||c.fingerprint!==fingerprint.value)return
 try{
  const f=verifyHit(db,query(),outfit.value).fit
  f.name=('自配 · '+selected.value.slice(0,3).map(x=>x.name).join(' + ')+' #'+(c.show+1)).slice(0,48)
  emit('load',f)
 }catch(e){fail(e instanceof Error?e.message:'导入前校验未通过')}
}
const strip=computed(()=>{
 const start=Math.max(0,Math.min(c.show-1,sorted.value.length-3))
 return sorted.value.slice(start,start+3).map((h,i)=>({h,i:i+start}))
})
function reason(s:Step){
 const r=stats.value!
 const item=r.effects[s.tree]
 if(!item)return ''
 const via=r.via[s.tree]?.join('、')
 if(via&&r.active[s.tree]?.id!==item.id)return '来自 '+via
 return db.trees[s.tree].name+' '+r.points[s.tree]+' / '+s.n
}
</script>
<template>
<section id="auto" class="auto">
 <header class="project">
  <Landscape/>
  <div class="flex titlebox"><h1>自动配装</h1><span class="format">{{base.sex}}猎人 · {{style}} · {{db.types[base.type].name}}</span></div>
  <button class="baseWeapon" @click="emit('go','board')" title="去手动配装台调整武器、等级和猎人性别">
   <Swords/><span>{{weapon?.name??'不带武器'}}{{base.weapon?' Lv.'+base.weapon.level:''}} · {{capacity(db,base,'weapon')}} 孔</span><span>更换</span><ChevronRight/>
  </button>
 </header>
 <div class="automatic">
 <div class="panel criteria">
  <header class="flex"><h2><ScanSearch/>搜索条件</h2><button class="link" @click="clear"><RefreshCcw/>重置</button></header>
  <section>
   <div class="flex"><h3>目标技能 <small>{{c.ids.length}} 项</small></h3>
    <button class="link" v-if="c.ids.length" @click="c.ids=[]">清空技能</button>
    <button class="link" v-else :disabled="!Object.values(calculate(db,base).active).some(s=>s.n>0)" @click="useManual">沿用手动页技能</button>
   </div>
   <div class="tokens goals" v-if="selected.length">
    <button v-for="s in selected" :key="s.id" :title="'移除 '+s.name" @click="pickSkill(s)">{{s.name}}<X/></button>
   </div>
   <label class="search"><Search/><input type="search" v-model="skillQuery" @keydown.enter="skillQuery&&choices[0]&&pickSkill(choices[0])" @input="expanded=false" placeholder="搜索技能或别名，如弱特、匠、看破" aria-label="搜索技能"></label>
   <div class="tokens suggestions">
    <button v-for="s in shown" :key="s.id" :class="{added:c.ids.includes(s.id)}" :aria-pressed="c.ids.includes(s.id)" @click="pickSkill(s)" :title="db.trees[s.tree].name+' '+s.n+' · '+s.desc">
     <Check v-if="c.ids.includes(s.id)"/><Plus v-else/>{{s.name}}
    </button>
    <small v-if="!choices.length">没有匹配的发动技能</small>
   </div>
   <button v-if="!skillQuery||choices.length>12" class="link allskills" @click="expanded=!expanded">{{expanded?'收起':skillQuery?'展开全部匹配':'全部技能'}}<ChevronDown/></button>
   <p v-if="incompatible.length" class="issueText">{{incompatible.map(x=>x.name).join('、')}} 与当前武器类别不符，仍按技能效果搜索。</p>
  </section>
  <section>
   <div class="flex"><h3>护石来源 <small>{{c.use==='none'?'无护石':using.length+' 颗'}}</small></h3><button class="link" @click="emit('go','charms')">管理护石<ChevronRight/></button></div>
   <div class="tabs sources">
    <button v-for="(mode,i) in (['all','selected','none'] as const)" :class="{on:c.use===mode}" @click="c.use=mode">{{['库中全部','指定护石','不带护石'][i]}}</button>
   </div>
   <template v-if="c.use!=='none'">
    <div class="infoBox" v-if="!charms.length">库中还没有护石。请先录入，或选「不带护石」。<button class="link" @click="emit('go','charms')">去录入<ArrowRight/></button></div>
    <template v-else-if="c.use==='selected'">
     <label class="search"><Search/><input type="search" v-model="charmQuery" placeholder="筛选库中护石"></label>
     <label class="pickCharm" v-for="entry in filtered" :key="entry.key"><input type="checkbox" v-model="c.selected" :value="entry.key">
      <span>{{entry.text}}</span><small>{{db.charms[entry.item.grade].name}} · {{entry.item.slots}} 孔</small>
     </label>
     <small v-if="!filtered.length">没有匹配的护石</small>
    </template>
    <div class="singleInfo" v-else-if="charms.length===1"><Gem/>{{charmText(charms[0])}} · {{charms[0].slots}} 孔</div>
   </template>
  </section>
  <section class="lockbox">
   <button class="flex reveal" @click="setup=!setup" :aria-expanded="setup"><SlidersHorizontal/>部位与搜索范围<small class="push">锁定 {{c.locks.length}} · 排除 {{c.exclude.length}}</small><ChevronDown/></button>
   <div class="settings" v-if="setup">
    <p>锁定手动页防具和等级，珠子重新分配。其他防具按满级搜索。</p>
    <div v-if="noArmor" class="infoBox">手动页没有可锁定的防具</div>
    <template v-for="p in parts">
     <div v-if="base.armor[p]" class="freeze flex">
      <button @click="toggleLock(p)" :aria-pressed="c.locks.includes(p)" :class="{fixed:c.locks.includes(p)}"><LockKeyhole/>{{label[p]}} · {{gear(base,p).name}} Lv.{{base.armor[p]!.level}}</button>
      <button class="link" v-if="!c.locks.includes(p)&&!c.exclude.includes(armorKey(p,base.armor[p]!.id))" @click="exclude(p,base.armor[p]!.id)">排除</button>
     </div>
    </template>
    <div v-if="c.exclude.length" class="tokens removals"><button v-for="k in c.exclude" @click="c.exclude=c.exclude.filter(x=>x!==k)">{{excludeName(k)}}<X/></button></div>
    <div class="bounds flex">
     <label>结果上限<select v-model="c.limit" aria-label="结果上限"><option v-for="n in [10,40,100,200]" :value="n">{{n}} 组</option></select></label>
     <label>搜索时长<select v-model="c.seconds" aria-label="搜索时长"><option v-for="n in [2,8,30,90]" :value="n">{{n}} 秒</option></select></label>
    </div>
   </div>
  </section>
  <footer>
   <button v-if="running" class="primary start" @click="stop"><Square/>停止搜索</button>
   <button v-else class="primary start" :disabled="!!blocked" @click="run"><ScanSearch/>{{hits.length?'重新搜索':'开始搜索'}}</button>
   <small>{{blocked||'允许同系更高档和复合技能 · 装饰珠数量不限'}}</small>
  </footer>
 </div>
 <section class="panel outputs" ref="resultBox">
  <header class="flex"><h2><BookMarked/>配装结果 <span class="count">{{hits.length}} 组</span></h2>
   <select v-model="c.sort" aria-label="结果排序" @change="c.show=0"><option value="综合">综合排序</option><option value="高防御">防御优先</option><option value="多余孔">余孔优先</option><option value="少换装">少换防具</option></select>
  </header>
  <div class="searchState flex" v-if="c.status!=='idle'" role="status">
   <span><LoaderCircle v-if="running" class="spin"/>{{message}}</span>
   <small v-if="c.progress"><Clock3/>{{(c.progress.ms/1000).toFixed(2)}} 秒 · {{c.progress.nodes.toLocaleString()}} 个搜索节点</small>
  </div>
  <div v-if="!outfit||!stats" class="blankResults">
   <div class="insignia"><Badge part="crest"/></div>
   <template v-if="c.status==='idle'">
    <h2>想发动哪些技能？</h2>
    <p>选择目标技能和护石范围，搜索五件防具的组合。<br>每套结果会列出武器、防具和护石的装珠位置。</p>
    <button class="outline" v-if="!c.ids.length" @click="preset"><Sparkles/>选用弱点特效 + 超会心</button>
    <button class="outline" v-else-if="!charms.length&&c.use!=='none'" @click="emit('go','charms')"><Gem/>前往护石库</button>
    <div class="tokens goals" v-else><span v-for="s in selected">{{s.name}}</span></div>
   </template>
   <template v-else-if="running"><h2>正在匹配装备与装饰珠</h2><p>可以随时停止。已核对的结果会保留下来。</p></template>
   <template v-else-if="c.status==='error'"><h2>未能完成搜索</h2><p>{{c.issue}}</p></template>
   <template v-else><h2>{{c.status==='done'?'当前条件下没有符合的配装':'搜索未完成，暂未找到配装'}}</h2>
    <p>{{c.status==='done'?'可以检查锁定部位、排除项，或调整目标技能。':'可在「部位与搜索范围」增加搜索时长，或调整条件重搜。'}}</p>
   </template>
  </div>
  <template v-else>
   <div class="strip">
    <button class="icon" aria-label="上一个方案" @click="c.show--" :disabled="!c.show"><ChevronLeft/></button>
    <button class="hit" v-for="{h,i} in strip" :class="{current:i===c.show}" @click="c.show=i">
     <b>方案 {{i+1}}</b><small>防 {{h.defense}} · 余 {{h.left}} 孔</small>
    </button>
    <button class="icon" aria-label="下一个方案" @click="c.show++" :disabled="c.show>=hits.length-1"><ChevronRight/></button>
   </div>
   <div class="outTitle flex">
    <div class="rank"><select v-model="c.show" aria-label="选择方案"><option v-for="(r,i) in sorted" :value="i">方案 {{i+1}} / {{hits.length}}</option></select>
    <span>防御 <b>{{stats.defense}}</b></span><span>余孔 <b>{{stats.left}}</b> / {{stats.total}}</span></div>
    <button class="primary adopt" @click="loadFit">导入手动配装<ArrowRight/></button>
   </div>
   <div class="achieved">
    <span v-for="s in selected" :title="s.desc"><Check/><b>{{stats.effects[s.tree].name}}</b> {{reason(s)}}</span>
   </div>
   <div class="planrows">
    <div class="planrow keyrow"><span>部位与装备</span><span>装饰珠位置</span></div>
    <div v-for="s in slots" class="planrow" :data-slot="s">
     <div class="wear"><Badge :part="s"/><span class="detail">
      <span><small>{{label[s]}}</small><b>{{names(outfit,s)}}</b>
      <LockKeyhole v-if="s!=='weapon'&&s!=='charm'&&c.locks.includes(s)"/></span>
      <small>{{description(outfit,s)}}</small>
     </span></div>
     <div class="fitted">
      <span v-for="id in outfit.jewels[s]" class="gemName"><Stone :id="id"/>{{db.jewels[id].name}}</span>
      <small v-if="stats.free[s]" class="gapHole">空 {{stats.free[s]}} 孔</small>
      <small v-else-if="!capacity(db,outfit,s)">无孔位</small>
     </div>
     <button class="ban" v-if="s!=='weapon'&&s!=='charm'&&!c.locks.includes(s)" :title="'排除'+names(outfit,s)+'并调整条件'" :aria-label="'排除'+label[s]" @click="exclude(s,outfit.armor[s]!.id)"><Ban/></button>
    </div>
   </div>
   <div class="extras" v-if="additions.length"><small>同时发动</small><span v-for="s in additions" :class="{danger:s.n<0}"><AlertTriangle v-if="s.n<0"/>{{s.name}}</span></div>
   <footer class="resultNote"><small>各部位单独计孔 · 每套显示一种装珠法 · 仅对已找到的方案排序</small></footer>
  </template>
 </section>
 </div>
</section>
</template>
