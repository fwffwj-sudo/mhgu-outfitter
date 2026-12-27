<script setup lang="ts">
import {tr,comma} from './i18n.ts'
import {computed,ref} from 'vue'
import {Sword,Crosshair,Shield,Diamond,Flame,Droplet,Zap,Snowflake,Feather,Activity,ChevronDown,LockKeyhole,Layers3,Check} from 'lucide-vue-next'
import {label,sign,type calculate,type Fit} from './engine'
import {db} from './data'
const props=defineProps<{r:ReturnType<typeof calculate>;fit:Fit;forecast?:ReturnType<typeof calculate>}>()
const emit=defineEmits<{filter:[number]}>()
const hasJewel=new Set(Object.values(db.jewels).flatMap(j=>j.skills.filter(x=>x[1]>0).map(x=>x[0])))
const grants=computed(()=>Object.values(props.r.effects).filter(x=>props.r.via[x.tree]?.length))
function remaining(id:number){
 const n=props.r.points[id]
 if(n===0)return tr('已抵消')
 const goal=db.trees[id].steps.find(x=>n>0?x.n>0:x.n<0)
 return goal?(n>0?tr('还差 ')+(goal.n-n)+tr(' 点'):tr('距负面 ')+(n-goal.n)+tr(' 点')):tr('未发动')
}
const deltas=computed(()=>{
 const {forecast:next,r}=props
 if(!next)return []
 const texts:string[]=[]
 if(next.defense!==r.defense)texts.push(tr('防御 ')+sign(next.defense-r.defense))
 if(next.left!==r.left)texts.push(tr('空孔 ')+sign(next.left-r.left))
 for(const id of new Set([...Object.keys(r.points),...Object.keys(next.points)].map(Number))){
  const from=r.points[id]??0,to=next.points[id]??0
  if(from!==to)texts.push(db.trees[id].name+' '+from+' → '+to)
 }
 return texts
})
const elements=[Flame,Droplet,Zap,Snowflake,Feather]
const names=[tr('火'),tr('水'),tr('雷'),tr('冰'),tr('龙')],colors=['#c25335','#307f9b','#ac7820','#4d99b0','#745891']
function opposite(usage:string){return usage!=='通用'&&usage!==db.types[props.fit.type].style}
const open=ref(-1)
const rows=computed(()=>{
 const {active,points}=props.r
 return Object.keys(points).map(Number).sort((a,b)=>Number(!!active[b])-Number(!!active[a])||Math.sign(points[b])-Math.sign(points[a])||a-b)
})
function goal(id:number){
 const {points,active}=props.r
 if(active[id])return Math.abs(active[id].n)
 return Math.abs(db.trees[id].steps.find(x=>points[id]<0?x.n<0:x.n>0)?.n??10)
}
function toggle(id:number){open.value=open.value===id?-1:id}
const pending=computed(()=>{
 const locked=props.r.locked
 return [...new Set(locked.map(a=>a.tree))].map(id=>({id,parts:locked.filter(a=>a.tree===id)}))
})
function children(id:number){
 return props.r.active[id].grants.map(([t,n])=>db.trees[t].steps.find(s=>s.n===n)?.name).join(comma)
}
</script>
<template>
<aside class="overview" id="totals">
 <div class="panel stats">
 <header class="flex"><h2><Activity/>{{tr('配装总览')}}</h2><small>{{tr('基础面板 · 未计技能加成')}}</small></header>
 <div class="statsgrid">
 <div><small><Sword/>{{tr('攻击力')}}</small><strong>{{r.weapon?.attack??'—'}}</strong></div>
 <div><small><Crosshair/>{{tr('会心率')}}</small><strong :class="{dual:(r.weapon?.affinity.length??0)>6}">{{r.weapon?.affinity??'—'}}</strong></div>
 <div :title="tr('防具 ')+r.armorDef+tr(' + 武器 ')+(r.weapon?.defense??0)"><small><Shield/>{{tr('防御力')}}</small><strong>{{r.defense}}</strong></div>
 <div><small><Diamond/>{{tr('空余孔位')}}</small><strong class="teal">{{r.left}}<small> / {{r.total}}</small></strong></div>
 </div>
 <div class="resist">
 <span v-for="(el,i) in elements" :key="names[i]"><component :is="el" :color="colors[i]"/>{{names[i]}} <b>{{sign(r.res[i])}}</b></span>
 </div>
 <div v-if="r.weapon?.element" class="element">{{tr('武器属性　{0}',r.weapon.element)}}</div>
 </div>
 <div class="panel skills">
 <header class="flex"><h2><Layers3/>{{tr('技能结算')}}</h2><span class="count">{{tr('已发动 {0} 项',Object.keys(r.active).length)}}</span></header>
 <div v-if="r.torso>1" class="notice">{{tr('胴系统倍加　{0} → 胴部及珠子 × {1}{2}',r.torsoParts.map(p=>label[p]).join(comma),r.torso,fit.armor.chest?'':tr('（未穿胴部）'))}}</div>
 
 <div class="rowtitle"><span>{{tr('技能系 / 点数')}}</span><span>{{tr('发动技能')}}</span></div>
 <div v-for="id in rows" :key="id" :class="['tree',{off:!r.active[id],neg:r.points[id]<0,expanded:open===id,modified:forecast&&(forecast.points[id]??0)!==r.points[id]}]">
 <button class="point" :aria-expanded="open===id" @click="toggle(id)">
   <b>{{db.trees[id].name}}</b>
   <span class="bar"><i v-for="k in 10" :class="{lit:k<=Math.round(10*Math.abs(r.points[id])/goal(id))}"></i></span>
   <strong>{{r.points[id]}}</strong>
   <span v-if="r.active[id]" class="effect"><Check/>{{r.active[id].name}}</span>
   <small v-else class="push">{{remaining(id)}}</small>
   <ChevronDown class="arrow"/>
 </button>
 <div class="trace" v-if="open===id">
 <button class="link traceuse" v-if="hasJewel.has(id)" @click="emit('filter',id)"><Diamond/>{{tr('查找{0}装饰珠',db.trees[id].name)}}</button>
 <p v-if="r.active[id]"><b v-if="opposite(r.active[id].usage)" class="danger">{{tr('{0}向 · 当前武器类别不匹配',tr(r.active[id].usage))}}</b>{{r.active[id].desc}}</p>
 <div class="flex" v-for="entry in r.source[id]">
 <span>{{entry.source}}</span>
 <b>{{sign(entry.value)}}<template v-if="entry.factor>1"> × {{entry.factor}} = {{sign(entry.value*entry.factor)}}</template></b>
 </div>
 <div class="steps"><span v-for="step in db.trees[id].steps" :class="{teal:r.active[id]?.n===step.n}">{{sign(step.n)}} {{step.name}}</span></div>
 <small v-if="r.active[id]?.grants.length">{{tr('包含 {0}，不回填技能点。',children(id))}}</small>
 </div></div>
 <p class="empty" v-if="!rows.length">{{tr('穿戴装备或安装装饰珠后，查看技能点数。')}}</p>
 <div class="locked" v-for="p in pending"><LockKeyhole/><span>{{tr('{0} · {1} 需 Lv.{2}',db.trees[p.id].name,p.parts.map(x=>label[x.part]+sign(x.n)).join(comma),p.parts[0].level)}}</span></div>
 <p v-if="rows.length" class="hint">{{tr('点技能查看来源、发动门槛和对应珠子')}}</p>
 <div class="whatif" v-if="deltas.length"><b>{{tr('试装预览')}}</b> {{deltas.slice(0,6).join('　')}}{{deltas.length>6?tr(' 等 ')+deltas.length+tr(' 项'):''}}</div>
 </div>
 <div class="panel bonus" v-if="grants.length">
 <header class="flex"><h2><Layers3/>{{tr('复合技能效果')}}</h2><small>{{tr('同系取较高档')}}</small></header>
 <div class="granted" v-for="step in grants" :key="step.id">
 <div class="flex"><b :class="step.n<0?'danger':'teal'">{{step.name}}</b><small>{{[r.active[step.tree]?.id===step.id?tr('直接发动'):'',...r.via[step.tree]].filter(Boolean).join(' · ')}}</small></div>
 <p><b v-if="opposite(step.usage)" class="danger">{{tr('{0}向 · 当前武器类别不匹配',tr(step.usage))}}</b>{{step.desc}}</p>
 <small v-if="r.active[step.tree]&&r.active[step.tree].id!==step.id">{{tr('同系直接发动的 {0} 不重复计入。',r.active[step.tree].name)}}</small>
 </div>
 </div>
</aside>
</template>
