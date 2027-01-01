<script setup lang="ts">
import {computed,ref} from 'vue'
import {db} from './data'
import type {Fit,Part} from './engine'
import {stage} from './autoState'
import {armorLevel,weaponLevel,reachable} from './progression'
import {language,tr} from './i18n'
const props=defineProps<{fit:Fit;slot:Part|'weapon'}>()
const open=ref(false)
const table=computed(()=>{
 const f=props.fit,s=props.slot
 if(s==='weapon'){
  const w=db.types[f.type].lines[f.weapon!.id]
  return {cap:weaponLevel(w,stage.value),partial:false,lv:f.weapon!.level,rows:w.levels.map(l=>({
   g:l.g,make:l.make,cost:l.cost,prev:l.prev?db.types[l.prev[0]].lines[l.prev[1]].name+' Lv.'+l.prev[2]:'',stat:tr('攻击 ')+l.attack
  }))}
 }
 const a=db.armor[s][f.armor[s]!.id]
 return {cap:armorLevel(a,stage.value),partial:a.partial,lv:f.armor[s]!.level,rows:a.g.map((g,i)=>({
  g,make:i?[]:a.make,cost:i?db.upgrades[a.id][i-1]??[]:[],prev:'',stat:tr('防 ')+a.defs[i]
 }))}
})
const rank=(g:number[])=>g.map(n=>{
 const h=n&15,v=n>>4
 return [v?tr('村庄')+'★'+v:'',h?(h<8?tr('集会所')+'★'+h:h===8?'HR8':h===13?tr('G 位解禁'):'G★'+(h-8)):''].filter(Boolean).join(' + ')
}).join(' / ')||tr('来源待核')
const list=(a:number[])=>a.filter((_,i)=>i%2===0).map((id,i)=>{
 const m=db.materials[id]
 const j=m[3].findIndex(n=>reachable([n],stage.value))
 const src=m[4][Math.max(0,j)]
 const idx=language==='zh'?0:language==='en'?1:2
 const example=src&&src[0]==='points'?db.materials[src[1]][idx]+' · '+src[2]+' pt':''
 const quest=src&&!example&&db.quests[src[1]]
 const title=language==='ja'?1:0
 return {name:m[idx],n:(id>=1966080?a[i*2+1]+' pt':'×'+a[i*2+1]),gate:rank(m[3]),ok:j>=0,
  hint:example||(quest&&src?[tr(({map:'采集',hunt:'狩猎',reward:'任务奖励',fish:'钓鱼'} as Record<string,string>)[src[0]]),quest[title],...quest[4],
   ...quest[3].map(q=>tr('前置任务')+' · '+db.quests[q][title])].join(' · '):'')}
})
</script>
<template>
 <details class="craft" @toggle="open=($event.target as HTMLDetailsElement).open">
  <summary>{{tr('强化与素材')}} · {{table.cap?tr('预计可达 Lv.{0}',table.cap):tr('超出当前进度')}} <span v-if="table.partial">{{tr('来源待核')}}</span></summary>
  <template v-if="open">
   <small>{{tr('星级为整条路线的估算。素材列举一种来源，前置任务仅显示已收录部分。')}}</small>
   <article v-for="(row,i) in table.rows" :key="i" :class="{current:table.lv===i+1}">
    <strong>Lv.{{i+1}} · {{row.stat}}</strong> <span :class="reachable(row.g,stage)&&(!table.partial||stage?.partial)?'teal':'danger'">{{rank(row.g)}}</span>
    <details :open="i+1===table.lv||i===table.cap">
    <summary>{{tr('素材明细')}}</summary>
    <template v-for="(cost,j) in [row.make,row.cost]">
     <div v-if="cost.length"><b>{{j?tr('强化'):tr('直接生产')}}</b> {{j?row.prev:''}}</div>
     <div v-for="m in list(cost)" class="material">
      <span :class="{danger:!m.ok}">{{m.name}} {{m.n}}</span> · {{m.gate}}
      <small v-if="m.hint">{{m.hint}}</small>
     </div>
    </template>
    </details>
   </article>
  </template>
 </details>
</template>
<style>
.craft{font-size:12px;background:#f7f8ef;padding:0 14px;border-bottom:1px solid var(--line);overflow-wrap:anywhere}
.craft summary{cursor:pointer;color:var(--teal);padding:9px 0;font-weight:600}
.craft article{padding:9px 10px;border-top:1px solid var(--line)}
.craft article summary{padding:5px 0;font-weight:500}.craft article.current{background:#e3f2ea;border-left:3px solid var(--teal)}
.craft b{display:inline-block;margin-top:5px}
.craft small{display:block;line-height:1.55}
.craft .material{padding:3px 0 3px 9px}
</style>
