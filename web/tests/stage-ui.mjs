import {chromium} from 'playwright-core'
import assert from 'node:assert/strict'
import {pathToFileURL} from 'node:url'
import {resolve} from 'node:path'
import {mkdirSync} from 'node:fs'
const browser=await chromium.launch({channel:'msedge',headless:true})
const out='tests/screens/priority/'
mkdirSync(out,{recursive:true})
try{
 for(const lang of ['zh','ja','en']){
  const page=await browser.newPage({viewport:{width:390,height:844},isMobile:true,hasTouch:true,offline:true,reducedMotion:'reduce'})
  const errors=[]
  page.on('pageerror',e=>errors.push(e.message))
  page.setDefaultTimeout(8000)
  const loc=s=>page.locator(s)
  const tap=s=>loc(s).first().tap()
  await page.goto(pathToFileURL(resolve('../MHGU配装器.html')).href+'?lang='+lang+'#/auto')
  await loc('.criteria .search input').fill('看破+1')
  await tap('.suggestions button')
  await tap('.kind')
  const levels=loc('.tierFields select')
  await levels.last().selectOption({index:2})
  assert.equal(await levels.first().inputValue(),'142')
  assert.equal(await levels.last().inputValue(),'140')
  await tap('.stageToggle')
  await loc('.stageFields select').first().selectOption('5')
  await loc('.stageFields select').last().selectOption('3')
  await tap('.socketsMode button:last-child')
  await page.evaluate(()=>scrollTo(0,0))
  await page.screenshot({path:out+lang+'-stage.png'})
  for(const width of [320,390,760,960,1440]){
   await page.setViewportSize({width,height:844})
   assert.deepEqual(await page.evaluate(()=>[...document.querySelectorAll('html,.criteria,.tierFields,.stageFields,.mandatory,.stageToggle,.socketsMode')].filter(el=>el.scrollWidth>el.clientWidth+1).map(el=>el.className)),[])
  }
  await page.setViewportSize({width:390,height:844})
  await tap('.start')
  await loc('.adopt').waitFor()
  assert.equal(await loc('.gemName').count(),0)
  assert.match(await loc('.achieved').innerText(),/10|15|20/)
  console.log(lang,await loc('.partial').innerText())
  await tap('.adopt')
  await loc('#board').waitFor()
  assert.equal(await loc('.loaded').count(),0)
  await tap('.craft summary')
  await loc('.craft article.current').first().waitFor()
  assert.ok(await loc('.craft .material').count()>0)
  await tap('.craft summary')
  await tap('#row-weapon .gearname')
  await loc('.picker input[type=search]').fill('Goldscythe')
  assert.equal(await loc('.picker .choice').count(),0)
  await loc('.picker input[type=search]').fill('Petrified Saber')
  await tap('.picker .choice .choose')
  await tap('.craft summary')
  await loc('.craft article.current').first().waitFor()
  assert.ok(await loc('.craft .material').count()>0)
  assert.ok(await loc('#row-weapon select option:disabled').count()>0)
  await loc('.craft[open]').first().evaluate(el=>el.scrollIntoView({block:'start'}))
  await page.screenshot({path:out+lang+'-craft.png'})
  await tap('#row-head .gearname')
  assert.equal(await loc('.picker .stageToggle').getAttribute('aria-checked'),'true')
  await loc('.picker input[type=search]').fill('Neset')
  assert.equal(await loc('.picker .choice').count(),0)
  await tap('.picker .stageToggle')
  assert.ok(await loc('.picker .choice').count()>0)
  assert.deepEqual(errors,[])
  await page.close()
 }
}finally{await browser.close()}
