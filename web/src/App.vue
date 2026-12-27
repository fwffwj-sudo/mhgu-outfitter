<script setup lang="ts">
import {computed,ref,watch} from 'vue'
import {Hammer,Gem,BookMarked,CircleHelp,ChevronDown,ChevronRight,Pencil,Save,Undo2,Trash2,Plus,Diamond,Circle,X,Search,Download,Upload,Check,ArrowUpDown,SquareStack,ShieldCheck,RotateCcw,BookOpen,FileInput} from 'lucide-vue-next'
import {slots,parts,label,clone,blank,example,adapt,validate,calculate,capacity,sign,type Fit,type Slot,type Charm,type Gender} from './engine'
import {db,charmKey,charmText,gear,key,match,readLibrary,treeIndex,type Library} from './data'
import Landscape from './Landscape.vue'
import Badge from './Badge.vue'
import Picker from './Picker.vue'
import Modal from './Modal.vue'
import CharmEditor from './CharmEditor.vue'
import CharmImport from './CharmImport.vue'
import Overview from './Overview.vue'
const nav=['手动配装','护石库','我的配装'],icons=[Hammer,Gem,BookMarked]
const page=ref(0),modal=ref(''),note=ref(''),warning=ref(''),query=ref(''),newName=ref('')
let timer=0,blocked=false
function toast(text:string){note.value=text;clearTimeout(timer);timer=window.setTimeout(()=>note.value='',2700)}
function initial():Library{
 try{const raw=localStorage.getItem(key);if(raw)return readLibrary(raw)}
 catch{blocked=true;warning.value='本地数据不可读。原记录已保留，本次操作请导出备份。'}
 return {version:2,charms:[],sets:[],draft:example(db,0)}
}
const lib=ref<Library>(initial()),f=computed(()=>lib.value.draft)
watch(lib,x=>{
 if(blocked)return
 try{localStorage.setItem(key,JSON.stringify(x));warning.value=''}
 catch{warning.value='浏览器无法保存，请在离开前导出备份。'}
},{deep:true})
const result=computed(()=>calculate(db,f.value))
const past=ref<Fit[]>([])
function close(){modal.value=''}
function navigate(i:number){page.value=i;query.value='';close();window.scrollTo(0,0)}
const reset=ref(0)
function change(next:Fit){
 const lost=adapt(db,next)
 if(lost.length&&!confirm('更改后需要卸下 '+lost.join('、')+'。继续吗？')){reset.value++;return false}
 validate(db,next)
 past.value.push(clone(f.value))
 if(past.value.length>50)past.value.shift()
 lib.value.draft=next
 close();return true
}
function undo(){
 const prev=past.value.pop()
 if(prev){lib.value.draft=prev;toast('已撤销上一步')}
}
function replace(next:Fit){if(change(clone(next)))navigate(0)}
const examples=[0,1,2,3].map(i=>example(db,i))
const captions=['秘术 +2 与护石系统倍加','胴部珠子正负点一起复制','Lv.6 解锁红兜，Lv.14 追加真·红兜','Lv.1 解锁青电主，Lv.4 追加真·青电主']
const slot=ref<Slot>('weapon'),gem=ref<number>()
function pick(s:Slot,index?:number){slot.value=s;gem.value=index;modal.value='picker'}
function remove(s:Slot,index:number){const x=clone(f.value);x.jewels[s].splice(index,1);change(x)}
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
function askName(save:boolean){newName.value=f.value.name;modal.value=save?'save':'name'}
function submitName(){
 const n=newName.value.trim()
 if(!n)return
 const x={...clone(f.value),name:n}
 if(modal.value==='save'){
  const i=lib.value.sets.findIndex(a=>a.name===n)
  if(i>=0&&!confirm('已保存同名配装，确定覆盖「'+n+'」？'))return
  if(i>=0)lib.value.sets[i]=clone(x)
  else lib.value.sets.unshift(clone(x))
  toast('已保存至「我的配装」')
 }
 if(f.value.name!==n)change(x)
 close()
}
const editId=ref(-1),inFit=ref(false),editing=ref<Charm|null>(null)
function edit(c:Charm|null,i=-1,equip=false){
 editId.value=i;editing.value=c;inFit.value=equip;modal.value='charm'
}
function saveCharm(c:Charm,equip:boolean,store:boolean){
 const same=lib.value.charms.findIndex(item=>charmKey(item)===charmKey(c))
 if(store&&!equip&&same!==-1&&same!==editId.value){alert('护石库中已有相同的护石。');return}
 if(equip&&!change({...clone(f.value),charm:clone(c)}))return
 if(store&&editId.value>=0)lib.value.charms[editId.value]=clone(c)
 else if(store&&same<0)lib.value.charms.unshift(clone(c))
 if(equip)navigate(0)
 else {query.value='';close()}
 toast(equip?'已装备护石':'护石已保存')
}
function discard(i:number,isCharm:boolean){
 const list=isCharm?lib.value.charms:lib.value.sets
 if(confirm('删除这'+(isCharm?'颗护石':'套配装')+'？当前穿戴不受影响。'))list.splice(i,1)
}
function merge(items:Charm[]){
 lib.value.charms.push(...clone(items))
 query.value='';close();toast('新增 '+items.length+' 颗护石')
}
const inventory=computed(()=>lib.value.charms.map((item,i)=>({item,i})).filter(({item})=>match([db.charms[item.grade].name,charmText(item),...item.skills.map(x=>treeIndex[x[0]])].join('|'),query.value)))
const saved=computed(()=>lib.value.sets.map((item,i)=>({item,i,r:calculate(db,item)})).filter(({r,item})=>match([item.name,db.types[item.type].name,...Object.values(r.effects).map(x=>treeIndex[x.tree])].join('|'),query.value)))
function backup(){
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
  if(!confirm('此备份有 '+data.charms.length+' 颗护石、'+data.sets.length+' 套配装。确定覆盖本地护石库、配装与草稿？'))return
  blocked=false;past.value=[];lib.value=data;query.value='';toast('已恢复备份')
 }catch(err){alert('无法恢复，未改变当前数据。'+(err instanceof Error?err.message:''))}
}
</script>
<template>
<header class="top"><div class="wrap flex">
 <div class="brand"><Badge part="crest"/>猎装工坊 <span>MHGU</span></div>
 <nav><button v-for="(text,i) in nav" :class="{active:page===i}" @click="navigate(i)"><component :is="icons[i]"/>{{text}}</button></nav>
 <button class="help" @click="modal='help'"><CircleHelp/>规则说明</button>
</div></header>
<main class="wrap">
<div class="warning" v-if="warning">{{warning}} <button class="outline" @click="backup">导出备份</button></div>
<template v-if="page===0">
<section class="banner">
 <Landscape/>
 <div class="bannertext">
 <div class="meta"><button @click="modal='demo'"><BookOpen/>示例配装<ChevronDown/></button><i></i>{{db.types[f.type].style}}　/　{{db.types[f.type].name}}</div>
 <button class="title" @click="askName(false)" title="重命名"><h1>{{f.name||'新配装'}}</h1><Pencil/></button>
 </div>
 <div class="actions">
 <button class="glass" :disabled="!past.length" @click="undo" title="撤销上一步" aria-label="撤销"><Undo2/></button>
 <button class="gold" @click="askName(true)"><Save/>保存配装</button>
 </div>
</section>
<div class="workbench">
<section class="panel equipment">
 <header class="flex"><h2><ShieldCheck/>装备与装饰珠</h2>
 <div class="flex gap">
 <div class="tabs"><button v-for="gender in (['男','女'] as const)" :class="{on:f.sex===gender}" @click="sex(gender)">{{gender}}猎人</button></div>
 <button class="link" @click="replace(blank())" title="清空装备，可撤销"><RotateCcw/>清空</button>
 </div></header>
 <div class="equiprow" v-for="s in slots" :key="s">
  <button class="equip" :class="{vacant:!get(s)}" @click="pick(s)" :aria-label="label[s]+' '+name(s)">
   <span class="plate" :class="s"><Badge :part="s"/></span>
   <span class="detail">
    <span class="gearname"><small>{{label[s]}}</small><b>{{name(s)}}</b><ChevronRight/></span>
    <small class="sub">{{info(s)}}</small>
   </span>
  </button>
  <select v-if="s!=='charm'&&get(s)" :aria-label="label[s]+'等级'" :key="reset" :value="s==='weapon'?f.weapon!.level:f.armor[s]!.level" @change="setLevel(s,+($event.target as HTMLSelectElement).value)">
   <option v-for="i in max(s)" :value="i">Lv.{{i}}</option>
  </select>
  <button v-if="s==='charm'&&f.charm" class="link quick" @click="edit(f.charm,-1,true)"><Pencil/>编辑</button>
  <div class="jewels">
   <span class="chip" v-for="(id,j) in f.jewels[s]" :key="j">
    <button @click="pick(s,j)" :title="'替换'+db.jewels[id].name"><Diamond/>{{db.jewels[id].name}}</button>
    <button :aria-label="'卸下'+db.jewels[id].name" @click="remove(s,j)"><X/></button>
   </span>
   <button v-if="result.free[s]" class="install" @click="pick(s,f.jewels[s].length)" :aria-label="label[s]+'装珠'">
    <Circle v-for="i in result.free[s]"/><Plus/>装珠
   </button>
   <small v-else-if="!capacity(db,f,s)">{{get(s)?'无孔位':'—'}}</small>
  </div>
 </div>
 <footer class="flex">
 <small><Check/>草稿{{warning?'仅本次有效':'自动保存在本机'}}</small>
 <button class="link" v-if="parts.some(p=>get(p))" @click="modal='levels'"><ArrowUpDown/>统一防具等级</button>
 </footer>
</section>
<Overview :r="result" :fit="f"/>
</div>
</template>
<section v-else class="panel library">
 <header class="flex"><h2><component :is="icons[page]"/>{{nav[page]}} · {{page===1?lib.charms.length:lib.sets.length}}</h2>
 <button class="primary" v-if="page===1" @click="edit(null)"><Plus/>添加护石</button>
 <button class="primary" v-else @click="askName(true)"><Save/>保存当前配装</button></header>
 <div class="flex tools">
  <label class="search"><Search/><input type="search" v-model="query" placeholder="按名称或技能筛选"></label>
  <button v-if="page===1" class="link" @click="modal='import'"><FileInput/>批量导入</button>
  <button class="link" @click="backup"><Download/>导出备份</button>
  <label class="link"><Upload/>恢复备份<input type="file" accept=".json" hidden @change="restore"></label>
 </div>
 <template v-if="page===1">
 <article v-for="{item,i} in inventory" :key="i" class="flex record">
   <span class="plate charm"><Badge part="charm"/></span><div class="detail"><b>{{charmText(item)}}</b><small class="sub">{{db.charms[item.grade].name}} · {{item.slots}} 孔</small></div>
   <button class="icon" @click="edit(item,i)" aria-label="编辑护石"><Pencil/></button>
   <button class="icon danger" @click="discard(i,true)" aria-label="删除护石"><Trash2/></button>
   <button class="outline" @click="saveCharm(item,true,false)">装备</button>
 </article>
 <p class="empty" v-if="!inventory.length">{{query?'没有匹配的护石':'护石库为空。可手动添加，或编辑当前护石并存入库。'}}</p>
 </template>
 <template v-else>
 <article v-for="{item,i,r} in saved" :key="i" class="flex record">
   <span class="plate"><SquareStack/></span><div class="detail"><b>{{item.name}}</b><small class="sub">{{db.types[item.type].name}} · 防御 {{r.defense}} · {{Object.values(r.active).map(x=>x.name).join('、')||'未发动技能'}}</small></div>
   <button class="icon danger" @click="discard(i,false)" aria-label="删除配装"><Trash2/></button>
   <button class="outline" @click="replace(item)">载入</button>
 </article>
 <p class="empty" v-if="!saved.length">{{query?'没有匹配的配装':'还未保存配装。保存后可以随时载入完整的装备、珠子和护石。'}}</p>
 </template>
 <footer><small>备份包含全部护石、配装和当前草稿。更换浏览器或移动文件前请先导出。</small></footer>
</section>
<div class="bottom"><Badge part="crest"/> MHGU　·　猎装工坊　/　v0.2</div>
</main>
<Picker v-if="modal==='picker'" :fit="f" :charms="lib.charms" :slot="slot" :gem="gem" :free="result.free[slot]" @apply="change" @edit="c=>edit(c,-1,true)" @close="close"/>
<CharmEditor v-if="modal==='charm'" :editing="editId>=0" :charm="editing" :in-fit="inFit" @save="saveCharm" @close="close"/>
<CharmImport v-if="modal==='import'" :charms="lib.charms" @merge="merge" @close="close"/>
<Modal v-if="modal==='save'||modal==='name'" :title="modal==='save'?'保存配装':'重命名配装'" @close="close" class="mini">
<form @submit.prevent="submitName">
<div class="editor"><input autofocus required v-model="newName" maxlength="48" placeholder="配装名称"></div>
<footer class="flex gap"><button type="button" class="link push" @click="close">取消</button><button class="primary" :disabled="!newName.trim()">确定</button></footer>
</form></Modal>
<Modal v-if="modal==='demo'" title="示例配装" @close="close" class="mini">
<button class="choose demo" v-for="(x,i) in examples" @click="replace(x)"><Badge :part="(['head','chest','arms','legs'] as const)[i]"/><span class="detail"><b>{{x.name}}</b><small class="sub">{{captions[i]}}</small></span><ChevronRight/></button>
<footer><small>载入会替换草稿，可以撤销。护石库和已保存配装不受影响。</small></footer>
</Modal>
<Modal v-if="modal==='levels'" title="统一防具等级" @close="close" class="mini">
<div class="editor"><p>超过单件强化上限时，按该件最高等级计算。</p>
<div class="levels"><button class="outline" v-for="i in Math.max(...parts.map(max))" @click="setLevel('all',i)">Lv.{{i}}</button></div></div>
</Modal>
<Modal v-if="modal==='help'" title="配装与结算说明" @close="close">
<div class="editor rules">
<b>穿戴与珠孔</b><p>点击部位更换装备。武器决定剑士或射手，头部按单件限制处理。新装备默认满级，可逐件降级。装饰珠只能占用同一部位连续可用的孔，更换后仍能容纳的珠子会保留。</p>
<b>技能点数</b><p>正负点相加，达到门槛才发动，同系取达到的最高档。负点也可能发动负面技能。展开技能系可查每项来源和全部门槛。进度条仅表示当前档或首档进度。</p>
<b>螳螂套</b><p>秘术达到 10 点，给非零合计各加 2，包括负点和护石强化。护石强化 8 → 10 后，护石原生点及护石上的珠子再算一份。加 2 本身不会翻倍。抵消为零按倍加前合计判断。</p>
<b>胴系统倍加</b><p>每件胴倍多算一份胴部的技能点和珠子，包含负点。不复制防御、耐性与孔位。</p>
<b>二名与复合技能</b><p>按单件强化等级解锁技能点。旧二名 Lv.6、Lv.14，新二名 Lv.1、Lv.4 分别解锁普通与真系列。两个技能系分别凑点。实际效果会展开包含的技能，重复效果不叠加，不增加原始点数。</p>
<b>数据边界</b><p>基础面板只合计装备本身，不推算战斗伤害与条件增益。效果列表展示已发动和复合包含的技能，不按武器过滤。护石库可导出本机全量备份，不校验整颗护石的随机生成条件。数据来自 M01 社区资料库。</p>
</div>
</Modal>
<div class="toast" role="status" v-if="note">{{note}}</div>
</template>
