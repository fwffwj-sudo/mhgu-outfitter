import {search,type Query} from './search'
import type {Catalog} from './engine'
self.onmessage=({data}:{data:{db:Catalog;query:Query}})=>{
 try{
  const report=search(data.db,data.query,(progress,hit)=>self.postMessage({progress,hit}))
  const {hits,...finish}=report
  self.postMessage({finish})
 }catch(e){
  self.postMessage({error:e instanceof Error?e.message:'搜索出错，请重试'})
 }
}
