import {tr} from './i18n.ts'
import {createSearch,type Query,type Order,type Progress} from './search'
import type {Catalog} from './engine'
type Request={type:'start';catalog:string;query:Query;order:Order}|{type:'page';order:Order;rank:bigint}|{type:'pause'|'resume'}
let index:ReturnType<typeof createSearch>|undefined
let progress:Progress&{done:boolean}
let paused=false,scheduled=false,pinned=false,last=0,shown=0n
let order:Order='高防御',rank=0n
const pageSize=6n
function fail(e:unknown){
 paused=true
 self.postMessage({error:e instanceof Error?e.message:tr('搜索出错，请重试')})
}
function update(force=false){
 if(!index)return
 const total=progress.found
 const include=force||(!pinned&&total!==shown)
 const start=rank-rank%pageSize
 const page=include?index.page(order,start,Number(pageSize)):undefined
 if(page)shown=page.total
 self.postMessage({progress,paused,page,focus:Number(rank-start)})
 last=performance.now()
}
function schedule(){
 if(scheduled||paused||progress.done)return
 scheduled=true
 setTimeout(()=>{
  scheduled=false
  if(!index||paused)return
  try{
   progress=index.advance(45)
   if(progress.done||performance.now()-last>420||(!shown&&progress.found))update()
   schedule()
  }catch(e){fail(e)}
 },0)
}
self.onmessage=({data}:{data:Request})=>{
 try{
  if(data.type==='start'){
   index=createSearch(JSON.parse(data.catalog) as Catalog,data.query)
   order=data.order
   progress={nodes:0,checks:0,found:0n,ms:0,done:false}
   schedule()
  }else if(data.type==='page'){
   order=data.order
   rank=data.rank>=0n&&data.rank<progress.found?data.rank:0n
   pinned=rank!==0n
   update(true)
  }else{
   paused=data.type==='pause'
   update()
   schedule()
  }
 }catch(e){fail(e)}
}
