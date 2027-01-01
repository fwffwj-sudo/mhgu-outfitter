<script setup lang="ts">
import {computed} from 'vue'
import {tr} from './i18n'
import {progressFilter as f,stage} from './autoState'
import {armorLevel,unlocked,weaponLevel} from './progression'
import {parts,possible,type Fit} from './engine'
import {db} from './data'
import {MapPin} from 'lucide-vue-next'
const props=defineProps<{base:Fit}>()
const count=computed(()=>parts.reduce((n,p)=>n+Object.values(db.armor[p]).filter(a=>possible(a,props.base,db)&&armorLevel(a,stage.value)).length,0))
const weapons=computed(()=>Object.values(db.types[props.base.type].lines).filter(w=>weaponLevel(w,stage.value)).length)
const jewels=computed(()=>Object.values(db.jewels).filter(j=>unlocked(j.gate,stage.value)).length)
const rank=(n:number,low:number)=>!n?tr('未推进'):(n<=low?tr('下位'):tr('上位'))+' ★'+n
</script>
<template>
 <div class="stageFilter">
  <button class="stageToggle" role="switch" :aria-checked="f.enabled" @click="f.enabled=!f.enabled">
   <MapPin/>{{tr('按进度筛选')}}<span>{{f.enabled?tr('已开启'):tr('不限进度')}}</span><i/>
  </button>
  <template v-if="f.enabled">
   <div class="stageFields">
    <label>{{tr('村庄')}}<select v-model="f.village" :aria-label="tr('村庄')"><option v-for="n in 11" :value="n-1">{{rank(n-1,6)}}</option></select></label>
    <label>{{tr('集会所')}}<select v-model="f.hub" :aria-label="tr('集会所')"><option v-for="n in 14" :value="n-1">{{n<=8?rank(n-1,3):n===9?tr('上位')+' HR8':n===14?tr('G 位解禁'):'G ★'+(n-9)}}</option></select></label>
   </div>
   <label class="partialArmor"><input type="checkbox" v-model="f.partial">{{tr('包含生产素材来源待核的防具')}}</label>
   <details><summary>{{tr('武器')}} {{weapons}} · {{tr('可选防具 {0} 件 · 装饰珠 {1} 种',count,jewels)}}</summary>
    <small>{{tr('根据任务、素材和派生路线估算可达等级，排除活动标记及进度不明的防具。未覆盖所有委托和前置任务。')}}</small>
   </details>
  </template>
 </div>
</template>
<style>
.partialArmor{display:flex;align-items:center;font-size:12px;gap:7px;margin-top:9px}
.partialArmor input:not([hidden]){width:17px;height:17px;accent-color:var(--teal);flex:none}
.stageFilter{font-size:13px;min-width:0}
.stageToggle{display:flex;width:100%;font-weight:600;min-height:38px;gap:6px}
.stageToggle span{margin-left:auto;font-weight:400;font-size:12px;color:var(--muted)}
.stageToggle i{width:34px;height:20px;border-radius:14px;background:#a2aca4;padding:3px}
.stageToggle i:before{content:'';display:block;background:white;border-radius:50%;width:14px;height:14px}
.stageToggle[aria-checked=true] i{background:var(--teal)}
.stageToggle[aria-checked=true] i:before{margin-left:auto}
.stageFields,.tierFields{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:10px}
.stageFields label,.tierFields label{display:grid;gap:4px;color:var(--teal);font-size:12px;font-weight:600;min-width:0}
.stageFields select,.tierFields select{width:100%;padding-inline:6px;font-weight:500;color:var(--deep);font-size:13px}
.stageFilter summary{color:var(--teal);cursor:pointer;padding-top:8px;font-size:12px}
.stageFilter details small{display:block;margin-top:6px;line-height:1.6}
.picker .stageFilter{padding:0 14px 6px;border-bottom:1px solid var(--line)}
</style>
