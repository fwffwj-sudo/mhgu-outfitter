import {chromium} from 'playwright-core'
import {resolve} from 'node:path'
import {pathToFileURL} from 'node:url'
import {mkdirSync} from 'node:fs'
import assert from 'node:assert/strict'
const browser=await chromium.launch({channel:'msedge',headless:true})
const out='tests/screens/languages/'
mkdirSync(out,{recursive:true})
const errors=[]
try{
 const page=await browser.newPage({isMobile:true,hasTouch:true,viewport:{width:390,height:844},reducedMotion:'reduce',offline:true})
 page.setDefaultTimeout(6500)
 page.on('pageerror',e=>errors.push(e.message))
 const loc=s=>page.locator(s)
 const tap=name=>page.getByRole('button',{name,exact:true}).first().tap()
 const shot=name=>page.screenshot({path:out+name+'.png'})
 const route=async index=>{
  await loc('nav button').nth(index).tap()
  await loc('main[data-page="'+['board','auto','charms','sets','skills','help'][index]+'"]').waitFor()
  await page.evaluate(()=>new Promise(r=>requestAnimationFrame(()=>requestAnimationFrame(r))))
 }
 const check=async key=>{
  const problems=await page.evaluate(()=>{
   const bad=[...document.querySelectorAll('.top .wrap,nav,.actions,.auto .criteria,.panel,.gearlegend,.confirmline,.tabs,.equiprow,.tools,.sectionline,.top nav button,.rank,.turn,.mobileRail')].filter(n=>n.clientWidth>0&&n.scrollWidth>n.clientWidth+2)
   return [...(document.documentElement.scrollWidth>innerWidth+1?['document']:[]),...bad.map(x=>[x.className,x.scrollWidth-x.clientWidth])]
  })
  if(problems.length)errors.push([key,problems])
 }
 const language=async value=>{
  await loc('.language select').selectOption(value)
  if(await loc('.confirmline').isVisible())await loc('.confirmline .primary').click()
  await page.waitForFunction(l=>document.documentElement.lang===l,value==='zh'?'zh-CN':value)
  await loc('.language select').waitFor({state:'attached'})
 }
 const data=()=>page.evaluate(()=>localStorage.getItem('mhgu-workshop.local.v2'))
 await page.goto(pathToFileURL(resolve('../MHGU配装器.html')).href)
 await loc('.actions .gold').tap()
 const saved=await data()
 for(const [l,weak,boost,importBtn,example,merge] of [['en','Weakness Exploit','Critical Boost','Import','Example','Merge charms'],['ja','弱点特効','超会心','一括登録','入力例','お守りを追加']]){
  const before=await data()
  await language(l)
  assert.equal(await data(),before)
  await page.reload()
  await loc('nav').waitFor()
  assert.equal(await loc('html').getAttribute('lang'),l)
  for(const width of [320,360,375,390,412,430,568,759,760,800,960,1080,1200,1440]){
   await page.setViewportSize({width,height:844})
   for(const i of [0,1,2,3,4,5]){
    await route(i)
    if(width===390||width===320&&i<2)await shot(l+width+'-'+i)
    await check([l,width,i])
   }
  }
  console.log(l,'84 route/size combinations',errors.slice(0,4))
  await page.setViewportSize({width:390,height:844})
  await route(0)
  await loc('#row-weapon .socket').first().tap()
  await loc('#after-weapon .choose').first().waitFor()
  await check(l+' picker')
  await shot(l+'-gems')
  await loc('#after-weapon .choose').first().tap()
  await route(2)
  await tap(importBtn)
  await tap(example)
  assert.equal(await page.getByRole('button',{name:merge,exact:true}).isEnabled(),l==='en')
  if(l==='en')await tap(merge)
  await route(1)
  for(const name of [weak,boost])await loc('.suggestions button').filter({hasText:name}).first().tap()
  await loc('.ordered-goals .kind').first().tap()
  assert.equal(await loc('.mandatory .kind').innerText(),l==='en'?'Required':'必須')
  for(const width of [320,390,760,1080,1440]){
   await page.setViewportSize({width,height:844})
   await check([l,width,'required'])
  }
  await page.setViewportSize({width:390,height:844})
  await shot(l+'-required')
  await loc('.start').tap()
  await loc('.adopt').waitFor({timeout:20000})
  assert.match(await loc('.partial').innerText(),l==='en'?/All required skills met/:/必須すべて達成/)
  await shot(l+'-results')
  await check(l+' results')
  await loc('.adopt').tap()
  await loc('main[data-page=board]').waitFor()
  for(const name of [weak,boost])assert.ok((await loc('.skills').innerText()).includes(name))
  assert.equal(JSON.parse(await data()).charms.length,2)
  await shot(l+'-imported')
 }
 await language('zh')
 assert.equal(JSON.parse(await data()).sets[0].name,JSON.parse(saved).sets[0].name)
 assert.deepEqual(errors,[])
 console.log('All locales, saves, charm import, gear, search, transfer and layouts passed.')
}finally{await browser.close()}
