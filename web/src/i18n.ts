import {messages} from './messages.ts'

export const languages={zh:'中文',ja:'日本語',en:'English'} as const
export type Language=keyof typeof languages
const key='mhgu-workshop.language'
const supported=(value:string|null):value is Language=>value==='zh'||value==='ja'||value==='en'

function preference():Language{
 if(typeof window==='undefined')return 'zh'
 const linked=new URLSearchParams(location.search).get('lang')
 if(supported(linked))return linked
 try{
  const value=localStorage.getItem(key)
  if(supported(value))return value
 }catch{ /* Display remains usable without browser storage. */ }
 const system=navigator.language.split('-')[0]
 return import.meta.env?.MODE==='android'&&supported(system)?system:'zh'
}
export const language=preference()
export const comma=language==='en'?', ':'、'
export function slotSuffix(n:number){
 return language==='en'&&n===1?' slot':tr(' 孔')
}
const defaultNames=new Map<string,string>()
for(const key of ['新配装','螳螂太刀 · 会心流','胴倍演示 · 三倍攻击珠','红兜 · 旧二名','青电主 · 新二名']){
 for(const name of [key,...messages[key]])defaultNames.set(name,tr(key))
}
// Localize built-in example titles for display without rewriting a save.
export const exampleTitle=(name:string)=>defaultNames.get(name)??name
if(typeof document!=='undefined')document.documentElement.lang=language==='zh'?'zh-CN':language

export function tr(text:string,...values:unknown[]){
 const value=language==='zh'?text:messages[text]?.[language==='en'?0:1]??text
 return values.length?value.replace(/\{(\d+)\}/g,(_,i)=>String(values[i])):value
}

// Reloading reinitializes catalog names, indexes and the search worker together.
// The library format and equipment/skill identifiers are language independent.
export function switchLanguage(next:Language){
 if(!supported(next)||next===language)return
 try{localStorage.setItem(key,next)}catch{return false}
 const url=new URL(location.href)
 if(url.searchParams.has('lang')){
  url.searchParams.set('lang',next)
  history.replaceState(null,'',url)
 }
 location.reload()
 return true
}
