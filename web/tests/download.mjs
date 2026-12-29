import {chromium} from 'playwright-core'
import {mkdirSync,readFileSync} from 'node:fs'
import {createHash} from 'node:crypto'
import {resolve} from 'node:path'
import assert from 'node:assert/strict'
import {editions} from '../download/copy.mjs'

const {apk,bytes,sha256,site}=JSON.parse(readFileSync('download/release.json','utf8'))
const live=process.argv.includes('--live')
const out='tests/screens/download/'
mkdirSync(out,{recursive:true})
const browser=await chromium.launch({channel:'msedge',headless:true})
const context=await browser.newContext({isMobile:true,hasTouch:true,acceptDownloads:true,viewport:{width:390,height:844}})
const errors=[]
if(!live)await context.route('**/*',async route=>{
 const url=route.request().url()
 if(!url.startsWith(site))return route.abort()
 const folder=resolve('../docs')
 const relative=url.slice(site.length).split('?')[0]
 const file=resolve(folder,relative+(relative.endsWith('/')||!relative?'index.html':''))
 if(!file.startsWith(folder+'/')&&!file.startsWith(folder+'\\'))return route.abort()
 if(file.endsWith('favicon.ico'))return route.fulfill({status:204})
 return route.fulfill({path:file})
})
context.on('page',p=>{
 p.setDefaultTimeout(10000)
 p.on('pageerror',e=>errors.push(e.message))
 p.on('response',r=>{if(r.status()>=400&&!r.url().endsWith('favicon.ico'))errors.push([r.status(),r.url()])})
})
const sizes=[320,360,370,375,390,392,393,412,430,471,568,759,760,768,844,851,900,960,1024,1080,1190,1191,1261,1366,1440,1920]
const layout=async(p,selector)=>{
 const info=await p.evaluate(s=>{
  const over=[...document.querySelectorAll(s)].filter(el=>el.clientWidth>0&&(el.scrollWidth>el.clientWidth+2||el.getBoundingClientRect().left< -1||el.getBoundingClientRect().right>innerWidth+1))
  return {width:innerWidth,scroll:document.documentElement.scrollWidth,over:over.map(el=>[el.className,el.scrollWidth,el.clientWidth])}
 },selector)
 if(info.scroll>info.width+1||info.width!==p.viewportSize().width||info.over.length)errors.push([p.url(),p.viewportSize().width,info])
}
try{
 const tool=await context.newPage()
 await tool.goto(site,{waitUntil:'domcontentloaded'})
 const entry=tool.locator('.get-app')
 await entry.waitFor()
 assert.equal(await entry.evaluate(a=>a.href),site+'download/')
 for(const width of sizes){
  await tool.setViewportSize({width,height:850})
  await tool.waitForTimeout(40)
  await layout(tool,'.top .wrap,.top .brand,.utilities,.get-app')
  if([320,370,390,392,412,760,1080,1191,1440].includes(width))await tool.screenshot({path:out+'header-'+width+'.png',clip:{x:0,y:0,width,height:150}})
 }
 await tool.setViewportSize({width:390,height:844})
 const [page]=await Promise.all([context.waitForEvent('page'),entry.tap()])
 await page.waitForLoadState()
 await tool.locator('nav button').last().tap()
 await tool.locator('.get-links').waitFor()
 assert.equal(await tool.locator('.get-links a').first().getAttribute('href'),apk)
 for(const {path,lang} of editions){
  if(path)await page.locator('nav a[hreflang="'+lang+'"]').click()
  await page.waitForURL(site+'download/'+path)
  await page.waitForLoadState()
  assert.equal(await page.locator('html').getAttribute('lang'),lang)
  assert.equal(await page.locator('nav [aria-current]').getAttribute('hreflang'),lang)
  assert.equal(await page.locator('.web').evaluate(a=>a.href),site+'?lang='+lang.slice(0,2))
  for(const s of ['.apk','.qr','details>a'])assert.equal(await page.locator(s).getAttribute('href'),apk)
  assert.equal(await page.locator('code').textContent(),sha256)
  for(const width of sizes){
   const height=width>1000?1000:844
   await page.setViewportSize({width,height})
   await layout(page,'.bar,.hero-inner,.apk,.selector,.description,.guide-grid,nav,.foot')
   const button=await page.locator('.apk').boundingBox()
   if(button.y+button.height>550||button.height<44||button.height>62)errors.push([lang,width,button])
   if([320,390,760,1440].includes(width))await page.screenshot({path:out+lang+'-'+width+'.png',fullPage:width===390})
  }
  assert.equal(await page.locator('.qr img').evaluate(im=>im.naturalWidth>0),true)
  await page.setViewportSize({width:390,height:844})
  for(const [index,name] of ['jewel','results','skills'].entries()){
   await page.locator('.selector input').nth(index).tap()
   const view=page.locator('.phone .shot:visible')
   assert.equal(await view.count(),1)
   assert.equal(await view.getAttribute('class'),'shot '+name)
   await view.locator('img').evaluate(img=>img.decode())
  }
  await page.locator('summary').tap()
  await layout(page,'details')
  await page.evaluate(()=>scrollTo(0,0))
  console.log(lang,'navigation, links, screenshots and',sizes.length,'widths')
 }
 await page.locator('nav a[hreflang="zh-CN"]').tap()
 await page.waitForURL(site+'download/')
 if(live){
  const [download]=await Promise.all([page.waitForEvent('download',{timeout:30000}),page.locator('.apk').tap()])
  const body=readFileSync(await download.path())
  assert.equal(body.length,bytes)
  assert.equal(createHash('sha256').update(body).digest('hex'),sha256)
  console.log('Public download verified',download.suggestedFilename(),bytes)
 }
 assert.deepEqual(errors,[])
 console.log('Download entry, all three locales and APK links OK')
}finally{await browser.close()}
