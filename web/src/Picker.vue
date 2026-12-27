<script setup lang="ts">
import {ref,computed,watch} from 'vue'
import {Plus,Search,Trash2,Diamond,ChevronRight} from 'lucide-vue-next'
import {label,possible,wholeSet,fillSet,clone,sign,type Fit,type Slot,type Charm} from './engine'
import {db,match,summary,charmText,charmKey,treeIndex} from './data'
import Modal from './Modal.vue'
import Badge from './Badge.vue'
const props=defineProps<{fit:Fit;slot:Slot;charms:Charm[];gem?:number;free:number}>()
const emit=defineEmits<{apply:[Fit];close:[];edit:[Charm|null]}>()
const s=props.slot,idx=props.gem
const current=props.fit
const isGem=idx!==undefined
const equipped=isGem?current.jewels[s][idx!]:s==='charm'?current.charm:s==='weapon'?current.weapon:current.armor[s]
const available=props.free+(isGem&&equipped?db.jewels[equipped as number].slots:0)
const type=ref(current.type),q=ref(''),min=ref(0),limit=ref(45),rare=ref(0)
const title=isGem?label[s]+' · '+(equipped?'替换':'安装')+'装饰珠':s==='charm'?'选择护石':s==='weapon'?'选择武器':'选择'+label[s]+'防具'
interface Row{id:number;name:string;note:string;slots:number;search:string;equipped:boolean;rare?:number;full?:boolean;lv?:number}
const all=computed<Row[]>(()=>{
 if(isGem)return Object.values(db.jewels).filter(j=>j.slots<=available).map(j=>({
  id:j.id,name:j.name,note:summary(j.skills),slots:j.slots,equipped:equipped===j.id,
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
const body=ref<HTMLElement>()
watch([q,min,rare,type],()=>{limit.value=45;body.value?.scrollTo(0,0)})
function choose(r?:Row,full=false){
 const f=clone(current)
 if(isGem)f.jewels[s].splice(idx!,1,...(r?[r.id]:[]))
 else if(s==='charm')f.charm=r?clone(props.charms[r.id]):null
 else if(s==='weapon'){f.type=type.value;f.weapon=r?{id:r.id,level:r.lv!}:null}
 else if(!r)delete f.armor[s]
 else if(full)fillSet(db,f,r.id)
 else f.armor[s]={id:r.id,level:r.lv!}
 emit('apply',f)
}
</script>
<template>
<Modal :title="title" @close="emit('close')" class="picker">
<div class="tools">
 <div class="flex gap">
 <label class="search"><Search/><input type="search" autofocus v-model="q" :placeholder="!isGem&&s==='weapon'?'搜索武器线、英文形态或属性':'搜索名称、技能或别名，如弱特'"></label>
 <select v-if="!isGem&&s==='weapon'" aria-label="武器种类" v-model="type"><option v-for="t in db.types" :key="t.id" :value="t.id">{{t.name}} · {{t.style}}</option></select>
 </div>
 <div class="flex gap">
 <select v-model="min" aria-label="最少孔数"><option :value="0">全部孔数</option><option v-for="n in (isGem?available:3)" :value="n">至少 {{n}} 孔</option></select>
 <select v-if="!isGem&&s!=='charm'" v-model="rare" aria-label="稀有度"><option :value="0">全部稀有度</option><option v-for="n in 11" :value="n">R{{n}}</option></select>
 <small class="push">{{isGem?'可用 '+available+' 孔':s==='charm'?'护石库':'按满级展示及穿戴'}} · {{rows.length}} 项</small>
 </div>
</div>
<div class="options" ref="body">
 <div class="choice" v-for="r in rows.slice(0,limit)" :key="r.id" :class="{picked:r.equipped}">
  <button class="choose" @click="choose(r)">
    <Diamond class="gem" v-if="isGem"/><Badge v-else :part="s"/>
    <span class="detail"><b>{{r.name}}</b> <small v-if="r.lv">R{{r.rare}} · Lv.{{r.lv}}</small><small class="teal" v-if="r.equipped">　当前</small>
    <small class="sub">{{r.note}}</small></span>
    <span class="size">{{r.slots}} 孔</span><ChevronRight v-if="!r.full"/>
  </button>
  <button class="outline" v-if="r.full" @click="choose(r,true)">穿整套</button>
 </div>
 <button v-if="limit<rows.length" class="more" @click="limit+=60">显示更多</button>
 <p class="empty" v-if="!rows.length">{{s==='charm'&&!isGem&&!charms.length?'还没有护石，先添加一颗。':'没有匹配项，试试其他名称或孔数。'}}</p>
</div>
<footer class="flex gap">
<button class="link danger" v-if="equipped" @click="choose()"><Trash2/>卸下</button>
<template v-if="s==='charm'&&!isGem"><button v-if="current.charm" class="link push" @click="emit('edit',current.charm)">编辑当前护石</button><button class="primary" @click="emit('edit',null)"><Plus/>添加护石</button></template>
<button class="outline push" v-else-if="s==='weapon'&&!isGem" @click="choose()">仅选{{db.types[type].name}}，不带武器</button>
<small v-else class="push">{{isGem?'各部位的孔位独立计算':'已过滤无法穿戴的防具'}}</small>
</footer>
</Modal>
</template>
