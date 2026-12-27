import {chromium} from 'playwright-core'
import {statSync,writeFileSync} from 'node:fs'
import {pathToFileURL} from 'node:url'
import {resolve} from 'node:path'
import assert from 'node:assert/strict'
import {db,key,library} from './sample.mjs'
import {createSearch} from '../src/search.ts'
import {example} from '../src/engine.ts'
// Identical workload on each release. Save the report alongside the tests.
const baseline=process.argv.includes('--baseline')
const file=resolve('../MHGU配装器.html')
const browser=await chromium.launch({channel:'msedge',headless:true})
const out={release:baseline?'M03.1':'M04',edge:browser.version(),bytes:statSync(file).size,
 viewport:'390x844',deviceScaleFactor:2,cpuThrottle:4,repetitions:3,measurements:{}}
const errors=[]
async function sample(){
 const ctx=await browser.newContext({viewport:{width:390,height:844},deviceScaleFactor:2,isMobile:true,hasTouch:true,reducedMotion:'reduce'})
 try{
 const page=await ctx.newPage()
 page.on('pageerror',e=>errors.push(e.message))
 page.on('request',r=>{if(/^https?:/.test(r.url()))errors.push(r.url())})
 const session=await ctx.newCDPSession(page)
 await session.send('Emulation.setCPUThrottlingRate',{rate:4})
 await page.addInitScript(()=>{
  window.afterPaint=()=>new Promise(resolve=>requestAnimationFrame(()=>requestAnimationFrame(()=>resolve(performance.now()))))
  document.addEventListener('DOMContentLoaded',async()=>{window.boot=await window.afterPaint()})
 })
 const load=async()=>{
  await page.goto(pathToFileURL(file).href)
  await page.waitForFunction(()=>window.boot>0&&document.querySelectorAll('.equiprow').length===7)
  return Math.round(await page.evaluate(()=>window.boot))
 }
 const t={startMs:await load()}
 await page.evaluate(([k,d])=>localStorage.setItem(k,JSON.stringify(d)),[key,library()])
 t.startLargeMs=await load()
 const act=selector=>page.evaluate(async s=>{
  const el=document.querySelector(s)
  if(!el)throw Error(s)
  const start=performance.now()
  el.click()
  return Math.round((await window.afterPaint())-start)
 },selector)
 const tab=n=>act('nav button:nth-child('+n+')')
 t.pickMs=await act('#row-weapon .socket')
 t.insertMs=await act('.picker .choose')
 assert.equal(await page.locator('#row-weapon .loaded').count(),1)
 t.inventoryMs=await tab(3)
 t.charmsMounted=await page.locator('.inventory .record').count()
 t.inventoryFilterMs=await page.evaluate(async()=>{
  const el=document.querySelector('.inventory input[type=search]')
  const start=performance.now()
  el.value='弱特';el.dispatchEvent(new Event('input',{bubbles:true}))
  return Math.round(await window.afterPaint()-start)
 })
 assert.ok(await page.locator('.inventory .record').count())
 t.savedMs=await tab(4)
 t.savedMounted=await page.locator('.library .record').count()
 t.autoMs=await tab(2)
 t.selectCharmsMs=await act('.sources button:nth-child(2)')
 t.choicesMounted=await page.locator('.pickCharm').count()
 await act('.sources button:nth-child(3)')
 await act('.blankResults button')
 const search=await page.evaluate(async()=>{
  const start=performance.now()
  document.querySelector('.start').click()
  let first=0,last=start,maxGap=0
  while(performance.now()-start<90000){
   await new Promise(requestAnimationFrame)
   const now=performance.now()
   maxGap=Math.max(maxGap,now-last);last=now
   if(!first&&document.querySelector('.planrow[data-slot]'))first=Math.round(now-start)
   if(document.querySelector('.searchState')?.textContent.includes('已检查全部')){
    return {firstResultMs:first,completeMs:Math.round(now-start),maxFrameGapMs:Math.round(maxGap),hits:document.querySelector('.outputs .count').textContent.replace(/\D/g,'')}
   }
  }
  throw Error('search timed out in benchmark')
 })
 assert.equal(search.hits,'34083805759')
 Object.assign(t,search)
 await session.send('HeapProfiler.collectGarbage')
 t.pageHeapMB=Math.round((await session.send('Runtime.getHeapUsage')).usedSize/1e5)/10
 return t
 }finally{await ctx.close()}
}
try{
 for(let i=0;i<out.repetitions;i++){
  const result=await sample()
  console.log('sample',i+1,result)
  for(const [k,v] of Object.entries(result))(out.measurements[k]??=[]).push(v)
 }
 assert.deepEqual(errors,[])
}finally{await browser.close()}
out.median=Object.fromEntries(Object.entries(out.measurements).map(([k,v])=>[k,v.slice().sort((a,b)=>a-b)[1]]))
if(!baseline){
 const goals=[71,75,70].map(i=>db.trees[i].steps.filter(s=>s.n>0).at(-1).id)
 const query={base:example(db,0),goals,charms:[{grade:10,slots:3,skills:[[71,4],[70,6]]}],locks:[],exclude:[]}
 global.gc()
 const mb=()=>Math.round(process.memoryUsage().heapUsed/1e6)
 const startMB=mb(),engine=createSearch(db,query)
 let state,peakMB=startMB
 do{
  state=engine.advance(40);peakMB=Math.max(peakMB,mb())
  if(state.ms>180000)throw Error('stress test timed out')
 }while(!state.done)
 assert.equal(state.found,22685074320n)
 global.gc()
 const retainedMB=mb()
 const pagesMs=[]
 for(const order of ['高防御','多余孔']){
  for(const rank of [0n,state.found/2n,state.found-1n]){
   const now=performance.now()
   const page=engine.page(order,rank,6)
   assert.ok(page.hits.length)
   pagesMs.push(Math.round(performance.now()-now))
  }
 }
 out.stress={node:process.version,ms:Math.round(state.ms),count:String(state.found),startMB,peakMB,retainedMB,pagesMs}
 console.log('stress',out.stress)
}
console.log('median',out.median)
writeFileSync('tests/'+(baseline?'perf-m031.json':'perf-m04.json'),JSON.stringify(out,null,2)+'\n')
