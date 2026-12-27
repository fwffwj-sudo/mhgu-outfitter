<script setup lang="ts">
import {tr,language} from './i18n.ts'
import {ref,computed} from 'vue'
import {clone,sign,validateCharm,type Charm,type Pair} from './engine'
import {db,treeIndex,match} from './data'
import {Search} from 'lucide-vue-next'
const props=defineProps<{charm:Charm|null;editing:boolean;issue:string}>()
const emit=defineEmits<{close:[];save:[Charm,boolean,boolean]}>()
const c=ref<Charm>(props.charm?clone(props.charm):{grade:10,skills:[[0,0]],slots:3})
const filters=ref(['',''])
const spec=computed(()=>db.charms[c.value.grade])
const range=(i:number,t:number)=>spec.value.limits[t]?.slice(i*2,i*2+2)??[0,0]
function options(i:number){
 return Object.values(db.trees).filter(t=>range(i,t.id)[1]&&(c.value.skills[i]?.[0]===t.id||(t.id!==c.value.skills[1-i]?.[0]&&match(treeIndex[t.id],filters.value[i]))))
}
function points(i:number,t:number){
 const [lo,hi]=range(i,t)
 return Array.from({length:hi-lo+1},(_,index)=>hi-index).filter(Boolean)
}
function pick(i:number,t:number){
 const values=points(i,t)
 const pair:Pair=[t,values[0]??0]
 if(!t&&i===1)c.value.skills.splice(1,1)
 else c.value.skills[i]=pair
 filters.value[i]=''
}
function resetGrade(){
 c.value.slots=Math.min(c.value.slots,spec.value.slots)
 c.value.skills.forEach(([t,n],i)=>{if(!points(i,t).includes(n))pick(i,range(i,t)[1]?t:0)})
 filters.value=['','']
}
const issue=computed(()=>{
 try{validateCharm(db,c.value);return ''}
 catch{return !c.value.skills[0][0]?tr('请选择第一技能'):tr('请检查点数范围和重复技能')}
})
</script>
<template><section id="editor" class="panel editorpanel">
<header class="flex"><h2>{{editing?tr('修改库中护石'):charm?tr('编辑穿戴中的护石'):tr('录入护石')}}</h2><button class="link" @click="emit('close')">{{tr('重置')}}</button></header>
<div class="editor">
 <div class="pair">
 <label>{{tr('护石种类')}}<select :aria-label="tr('护石种类')" v-model="c.grade" @change="resetGrade"><option v-for="g in db.charms" :value="g.id">{{g.name}}</option></select></label>
 <label>{{tr('孔数')}}<select :aria-label="tr('孔数')" v-model="c.slots"><option v-for="k in spec.slots+1" :value="k-1">{{language==='zh'?tr('{0} 孔',k-1):k-1}}</option></select></label>
 </div>
 <section v-for="i in [0,1]" :key="i">
 <b>{{i?tr('第二技能（可选）'):tr('第一技能')}}</b>
 <label class="search"><Search/><input type="search" v-model="filters[i]" :placeholder="tr('筛选技能系，可输入弱特等别名')" @keydown.enter="options(i).length===1&&pick(i,options(i)[0].id)"></label>
 <div class="pair">
 <select :aria-label="tr('技能系 ')+(i+1)" :value="c.skills[i]?.[0]??0" @change="pick(i,Number(($event.target as HTMLSelectElement).value))">
 <option :value="0">{{i?tr('无第二技能'):tr('选择技能系')}}</option><option v-for="t in options(i)" :key="t.id" :value="t.id">{{t.name}} · {{t.steps.find(x=>x.n>0)?.name}}</option>
 </select>
 <select :aria-label="tr('点数 ')+(i+1)" v-if="c.skills[i]?.[0]" v-model="c.skills[i][1]"><option v-for="n in points(i,c.skills[i][0])" :value="n">{{sign(n)}}</option></select>
 <small v-else>{{tr('{0} 项可选',options(i).length)}}</small>
 </div>
 </section>
 <small>{{tr('仅校验种类、孔数和各位置的点数范围，不能保证随机生成该组合。换种类时会修正越界项。装备与库中记录独立保存。')}}</small>
</div>
<footer class="flex gap"><small :class="{danger:props.issue}">{{props.issue||issue}}</small>
<button v-if="!editing" class="link push" :disabled="!!issue" @click="emit('save',c,true,false)">{{tr('仅装备')}}</button>
<button class="primary" :class="{push:editing}" :disabled="!!issue" @click="emit('save',c,false,true)">{{editing?tr('保存修改'):tr('存入护石库')}}</button>
<button class="outline" v-if="!editing" :disabled="!!issue" @click="emit('save',c,true,true)">{{tr('存入库并装备')}}</button>
</footer></section></template>
