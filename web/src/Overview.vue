<script setup lang="ts">
import {computed,ref} from 'vue'
import {Sword,Crosshair,Shield,Diamond,Flame,Droplet,Zap,Snowflake,Feather,Activity,ChevronDown,LockKeyhole,Layers3,Check} from 'lucide-vue-next'
import {label,sign,type calculate,type Fit} from './engine'
import {db} from './data'
const props=defineProps<{r:ReturnType<typeof calculate>;fit:Fit}>()
const elements=[Flame,Droplet,Zap,Snowflake,Feather]
const names=['火','水','雷','冰','龙'],colors=['#c25335','#307f9b','#ac7820','#4d99b0','#745891']
function opposite(usage:string){return usage!=='通用'&&usage!==db.types[props.fit.type].style}
const tab=ref(0),open=ref(-1)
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
 return props.r.active[id].grants.map(([t,n])=>db.trees[t].steps.find(s=>s.n===n)?.name).join('、')
}
</script>
<template>
<aside class="overview">
 <div class="panel stats">
 <header class="flex"><h2><Activity/>配装总览</h2><small>基础面板 · 未计技能加成</small></header>
 <div class="statsgrid">
 <div><small><Sword/>攻击力</small><strong>{{r.weapon?.attack??'—'}}</strong></div>
 <div><small><Crosshair/>会心率</small><strong :class="{dual:(r.weapon?.affinity.length??0)>6}">{{r.weapon?.affinity??'—'}}</strong></div>
 <div :title="'防具 '+r.armorDef+' + 武器 '+(r.weapon?.defense??0)"><small><Shield/>防御力</small><strong>{{r.defense}}</strong></div>
 <div><small><Diamond/>空余孔位</small><strong class="teal">{{r.left}}<small> / {{r.total}}</small></strong></div>
 </div>
 <div class="resist">
 <span v-for="(el,i) in elements" :key="names[i]"><component :is="el" :color="colors[i]"/>{{names[i]}} <b>{{sign(r.res[i])}}</b></span>
 </div>
 <div v-if="r.weapon?.element" class="element">武器属性　{{r.weapon.element}}</div>
 </div>
 <div class="panel skills">
 <header class="flex"><h2><Layers3/>技能结算</h2><div class="tabs"><button :class="{on:tab===0}" @click="tab=0">技能点数</button><button :class="{on:tab===1}" @click="tab=1">实际效果</button></div></header>
 <div v-if="r.torso>1" class="notice">胴系统倍加　{{r.torsoParts.map(p=>label[p]).join('、')}} → 胴部及珠子 × {{r.torso}}{{fit.armor.chest?'':'（未穿胴部）'}}</div>
 <template v-if="tab===0">
 <div class="rowtitle"><span>技能系 / 点数</span><span>发动技能 · {{Object.keys(r.active).length}} 项</span></div>
 <div v-for="id in rows" :key="id" :class="['tree',{off:!r.active[id],neg:r.points[id]<0,expanded:open===id}]">
 <button class="point" :aria-expanded="open===id" @click="toggle(id)">
   <b>{{db.trees[id].name}}</b>
   <span class="bar"><i v-for="k in 10" :class="{lit:k<=Math.round(10*Math.abs(r.points[id])/goal(id))}"></i></span>
   <strong>{{r.points[id]}}</strong>
   <span v-if="r.active[id]" class="effect"><Check/>{{r.active[id].name}}</span>
   <small v-else class="push">{{r.points[id]===0?'已抵消':'未发动'}}</small>
   <ChevronDown class="arrow"/>
 </button>
 <div class="trace" v-if="open===id">
 <p v-if="r.active[id]"><b v-if="opposite(r.active[id].usage)" class="danger">{{r.active[id].usage}}向 · 当前武器类别不匹配　</b>{{r.active[id].desc}}</p>
 <div class="flex" v-for="entry in r.source[id]">
 <span>{{entry.source}}</span>
 <b>{{sign(entry.value)}}<template v-if="entry.factor>1"> × {{entry.factor}} = {{sign(entry.value*entry.factor)}}</template></b>
 </div>
 <div class="steps"><span v-for="step in db.trees[id].steps" :class="{teal:r.active[id]?.n===step.n}">{{sign(step.n)}} {{step.name}}</span></div>
 <small v-if="r.active[id]?.grants.length">包含 {{children(id)}}，不回填技能点。</small>
 </div></div>
 <p class="empty" v-if="!rows.length">穿戴装备或安装装饰珠后，查看技能点数。</p>
 <div class="locked" v-for="p in pending"><LockKeyhole/><span>{{db.trees[p.id].name}} · {{p.parts.map(x=>label[x.part]+sign(x.n)).join('、')}} 需 Lv.{{p.parts[0].level}}</span></div>
 <p v-if="rows.length" class="hint">点击技能系查看点数来源和发动门槛</p>
 </template>
 <template v-else>
 <div class="granted" v-for="step in r.effects" :key="step.id">
 <div class="flex"><b :class="step.n<0?'danger':'teal'">{{step.name}}</b><small>{{[r.active[step.tree]?.id===step.id?'直接发动':'',...r.via[step.tree]].filter(Boolean).join(' · ')}}</small></div>
 <p><b v-if="opposite(step.usage)" class="danger">{{step.usage}}向 · 当前武器类别不匹配　</b>{{step.desc}}</p>
 <small v-if="r.active[step.tree]&&r.active[step.tree].id!==step.id">同系直接发动的 {{r.active[step.tree].name}} 不重复计入。</small>
 </div>
 <p v-if="!Object.keys(r.effects).length" class="empty">尚无达到门槛的技能</p>
 <p v-else class="hint">复合技能与所含效果一起列出，同系取较高档。</p>
 </template>
 </div>
</aside>
</template>
