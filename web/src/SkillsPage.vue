<script setup lang="ts">
import {computed,ref,watch} from 'vue'
import {ArrowRight,BookOpenCheck,Check,Plus,Search,RotateCcw} from 'lucide-vue-next'
import {tr,comma} from './i18n'
import {db} from './data'
import {type Fit,type Step,calculate,sign} from './engine'
import {byStep,findEffects,grants,grantedBy} from './effects'
import {config,toggleGoal,isRequired} from './autoState'
const props=defineProps<{fit:Fit}>()
defineEmits<{search:[]}>()
const query=ref(''),tab=ref('all'),usage=ref('all'),limit=ref(24)
const tabs=[['all',tr('全部')],['positive',tr('正面')],['negative',tr('负面')],['compound',tr('复合')],['active',tr('已发动')]]
const current=computed(()=>calculate(db,props.fit))
const active=(s:Step)=>s.n===0?current.value.torso>1:
 current.value.effects[s.tree]?.id===s.id||current.value.active[s.tree]?.id===s.id
const results=computed(()=>findEffects(query.value).filter(s=>{
 if(usage.value!=='all'&&s.usage!=='通用'&&usage.value!==s.usage)return false
 if(tab.value==='active')return active(s)
 if(tab.value==='compound')return grants(s).length>0
 if(tab.value==='positive')return s.n>0
 if(tab.value==='negative')return s.n<0
 return true
}))
watch([query,tab,usage],()=>limit.value=24)
const chosen=(s:Step)=>config.ids.includes(s.id)
function targetText(s:Step){
 if(chosen(s)){
  if(isRequired(s))return tr('已选 · 必选')
  return tr('已选 · 第 {0} 位',config.ids.filter(id=>!isRequired(byStep.get(id)!)).indexOf(s.id)+1)
 }
 if(config.ids.some(id=>byStep.get(id)?.tree===s.tree))return tr('替换档位')
 return tr('加入目标')
}
function reset(){query.value='';tab.value='all';usage.value='all'}
</script>
<template>
<section id="skills" class="pagebody guide-skills">
 <div class="sectionline flex">
  <h2><BookOpenCheck/>{{tr('技能效果')}}</h2>
  <button class="primary" @click="$emit('search')">{{tr('自动配装')}} · {{config.ids.length}}<ArrowRight/></button>
 </div>
 <div class="panel skill-filters">
  <label class="search"><Search/><input type="search" v-model="query" :aria-label="tr('检索技能效果')" :placeholder="tr('搜技能、别名或效果，如会心率、装填')" /></label>
  <select v-model="usage" :aria-label="tr('适用武器')">
   <option value="all">{{tr('全部武器')}}</option>
   <option v-for="s in ['剑士','射手']" :value="s">{{tr(s)}}</option>
  </select>
  <div class="skill-tabs">
   <button v-for="[value,name] in tabs" :aria-pressed="tab===value" @click="tab=value">{{name}}</button>
  </div>
 </div>
 <div class="skill-count flex"><small>{{tr('{0} 项',results.length)}} · {{tr('显示发动门槛和当前点数')}}</small>
  <button v-if="query||tab!=='all'||usage!=='all'" class="link" @click="reset"><RotateCcw/>{{tr('重置')}}</button>
 </div>
 <div class="skill-list">
  <article v-for="s in results.slice(0,limit)" :key="s.id" class="panel skill-entry" :class="{selected:chosen(s)}" :data-skill="s.id">
   <header>
    <h3>{{s.name}}</h3>
    <span class="threshold" :class="{negative:s.n<0}">{{s.n?db.trees[s.tree].name+' '+sign(s.n):tr('装备触发')}}</span>
   </header>
   <p>{{s.desc}}</p>
   <small v-if="grants(s).length">{{tr('包含技能')}} · {{grants(s).map(x=>x.name).join(comma)}}</small>
   <small v-if="grantedBy(s).length">{{tr('也可由以下技能发动')}} · {{grantedBy(s).map(x=>x.name).join(comma)}}</small>
   <footer>
    <div>
     <small v-if="s.usage!=='通用'">{{tr(s.usage)}} · </small>
     <strong v-if="active(s)" class="teal">{{tr('已发动')}}</strong>
     <small v-else>{{tr('未发动')}}</small>
     <small v-if="s.n"> · {{tr('当前')}} {{sign(current.points[s.tree]??0)}}</small>
     <small v-if="current.via[s.tree]?.length&&current.effects[s.tree]?.id===s.id"> · {{tr('来自 ')}}{{current.via[s.tree].join(comma)}}</small>
    </div>
    <button v-if="s.n>0" class="outline" :aria-pressed="chosen(s)" @click="toggleGoal(s,byStep)">
     <Check v-if="chosen(s)"/><Plus v-else/>{{targetText(s)}}
    </button>
   </footer>
  </article>
 </div>
 <div v-if="!results.length" class="empty">{{tr('没有匹配的发动技能')}}<button class="outline" @click="reset">{{tr('清除筛选')}}</button></div>
 <button class="more" v-if="results.length>limit" @click="limit+=24">{{tr('再显示 {0} 项',Math.min(results.length-limit,24))}}</button>
</section>
</template>
