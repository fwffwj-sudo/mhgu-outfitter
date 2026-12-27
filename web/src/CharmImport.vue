<script setup lang="ts">
import {tr} from './i18n.ts'
import {computed,ref} from 'vue'
import {FileUp} from 'lucide-vue-next'
import {type Charm,type Pair,validateCharm} from './engine'
import {aliases,charmKey,db,norm} from './data'
const props=defineProps<{charms:Charm[]}>()
const emit=defineEmits<{close:[];merge:[Charm[]]}>()
const failure=ref(''),text=ref(''),sample=tr('天之护石,3,弱特,4,达人,6\n龙之护石,2,痛击,3')
const names=new Map<string,Set<number>>()
for(const t of Object.values(db.trees)){
 for(const term of [t.name,...t.aliases,...t.steps.map(x=>x.name)]){
  const k=norm(term)
  if(!names.has(k))names.set(k,new Set())
  names.get(k)!.add(t.id)
 }
}
function skill(term:string,value:string):Pair{
 const name=norm(term)
 const tree=Object.values(db.trees).find(t=>norm(t.name)===name)
 const options=names.get(name)
 if(!tree&&options?.size!==1)throw Error(tr('无法唯一识别「')+term+tr('」，请填技能系名'))
 return [tree?.id??[...options!][0],number(value)]
}
function number(s:string){
 const v=s.normalize('NFKC').replace('−','-')
 if(!/^[+-]?\d+$/.test(v))throw Error(tr('点数和孔数需要填整数'))
 return Number(v)
}
function decode(s:string):Charm{
 const cols=s.split(/[,，\t]/).map(x=>x.trim().replace(/^"(.*)"$/,'$1'))
 while(cols.at(-1)==='')cols.pop()
 if(cols.length!==4&&cols.length!==6)throw Error(tr('需要 4 列或 6 列'))
 const [type,n,a,x,b,y]=cols
 const spec=Object.values(db.charms).find(c=>aliases(c).some(name=>norm(name)===norm(type))||String(c.id)===type)
 if(!spec)throw Error(tr('护石种类不明'))
 const c:Charm={grade:spec.id,slots:number(n),skills:[skill(a,x)]}
 if(b||y)c.skills.push(skill(b,y))
 validateCharm(db,c)
 return c
}
const report=computed(()=>{
 const seen=new Set(props.charms.map(charmKey)),errors:string[]=[],items:Charm[]=[]
 let duplicates=0
 text.value.split(/\r?\n/).forEach((s,i)=>{
  if(!s.trim()||/^\s*(?:护石种类|種類|Type)[,，\t]/i.test(s))return
  try{
   const c=decode(s),key=charmKey(c)
   if(seen.has(key))duplicates++
   else {items.push(c);seen.add(key)}
  }catch(err){errors.push(tr('第 ')+(i+1)+tr(' 行 · ')+(err instanceof Error?err.message:tr('格式有误')))}
 })
 return {items,duplicates,errors}
})
async function file(e:Event){
 const input=e.target as HTMLInputElement,f=input.files?.[0]
 input.value=''
 if(!f)return
 failure.value='';if(f.size>250000){failure.value=tr('请分批导入，每批文件不超过 250 KB');return}
 text.value=await f.text()
}
</script>
<template>
<section id="importer" class="panel"><header class="flex"><h2>{{tr('批量导入护石')}}</h2></header>
 <div class="editor">
 <p>{{tr('按下列顺序粘贴表格，每行一颗。用逗号或制表符分隔，第二技能的两列可以省略。')}}</p>
 <b>{{tr('护石种类，孔数，第一技能，点数，第二技能，点数')}}</b>
 <textarea v-model="text" maxlength="250000" :placeholder="sample" :aria-label="tr('护石清单')"></textarea>
 <div class="flex">
 <label class="link"><FileUp/>{{tr('读取 UTF-8 文件')}}<input hidden type="file" accept=".txt,.csv,.tsv" @change="file"></label>
 <button class="link" v-if="!text" @click="text=sample">{{tr('填入示例')}}</button>
 </div>
 <p class="danger" v-if="failure">{{failure}}</p><p v-for="issue in report.errors.slice(0,6)" class="danger">{{issue}}</p>
 <p v-if="report.errors.length">{{tr('共 {0} 行错误，修正后才能导入。',report.errors.length)}}</p>
 <p v-else>{{tr('将新增 {0} 颗，跳过 {1} 颗重复护石。保留已有配装和护石。',report.items.length,report.duplicates)}}</p>
 </div>
 <footer class="flex"><button class="link" @click="emit('close')">{{tr('取消')}}</button><button class="primary" :disabled="!report.items.length||!!report.errors.length" @click="emit('merge',report.items)">{{tr('合并到护石库')}}</button></footer>
</section>
</template>
