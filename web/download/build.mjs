// Generate complete HTML for each locale. Downloads, navigation and previews
// work without JavaScript, including in mobile browsers with scripts disabled.
import {readFileSync,writeFileSync,copyFileSync,mkdirSync} from 'node:fs'
import {fileURLToPath} from 'node:url'
import {join} from 'node:path'
import {h} from 'vue'
import {renderToString} from 'vue/server-renderer'
import {Download,ArrowUpRight,Globe2,ChevronDown,WifiOff,ScanSearch,Gem,Smartphone} from 'lucide-vue-next'
import {editions} from './copy.mjs'

const root=fileURLToPath(new URL('../../',import.meta.url))
const out=join(root,'docs/download')
const file=JSON.parse(readFileSync(new URL('release.json',import.meta.url),'utf8'))
const {site,apk,version,bytes,sha256}=file
const repo=apk.split('/releases/download/')[0]
const release=repo+'/releases/tag/v'+version
const url=site+'download/'
const displayVersion=version.replace('-beta.',' Beta ')
const size=Math.round(bytes/1024)+' KiB'
const shots=['jewel','results','spare']
const svg=c=>renderToString(h(c,{'aria-hidden':true,'stroke-width':1.8}))
const [download,arrow,globe,expand,mobile,...icons]=await Promise.all(
 [Download,ArrowUpRight,Globe2,ChevronDown,Smartphone,ScanSearch,Gem,WifiOff].map(svg))
const badge=readFileSync(join(root,'web/src/Badge.vue'),'utf8').match(/<g v-if="part==='crest'"[^>]*>([\s\S]*?)<\/g>/)[1]
const crest='<svg class="crest" viewBox="0 0 48 48" fill="currentColor" aria-hidden="true">'+badge+'</svg>'
const links=editions.map(x=>`<link rel="alternate" hreflang="${x.lang}" href="${url+x.path}">`).join('\n')
mkdirSync(out,{recursive:true})
for(const name of shots)copyFileSync(join(root,'android/screens',name+'.png'),join(out,name+'.png'))
copyFileSync(join(root,'android/install.png'),join(out,'install.png'))
for(const x of editions){
 const prefix=x.path?'../':'./'
 const home=prefix+'../'
 const languages=editions.map(y=>`<a href="${prefix+y.path}" lang="${y.lang}" hreflang="${y.lang}"${x===y?' aria-current="page"':''}>${y.label}</a>`).join('')
 const switches=x.tabs.map((name,i)=>`<label><input type="radio" name="screen" value="${shots[i]}"${i===0?' checked':''}><span>${name}</span></label>`).join('')
 const views=shots.map((name,i)=>`<a class="shot ${name}" href="${prefix+name}.png" target="_blank" rel="noopener" aria-label="${x.zoom} · ${x.tabs[i]}"><img width="1080" height="2400" src="${prefix+name}.png" alt="${x.tabs[i]}" ${i?'loading="lazy"':'fetchpriority="high"'}></a>`).join('\n')
 const features=x.features.map(([title,description],i)=>`<article><div class="emblem">${icons[i]}</div><h2>${title}</h2><p>${description}</p></article>`).join('\n')
 const steps=x.instructions.map(([title,description],i)=>`<li><span aria-hidden="true">0${i+1}</span><div><h3>${title}</h3><p>${description}</p></div></li>`).join('\n')
 const html=`<!doctype html>
<html lang="${x.lang}">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1,viewport-fit=cover">
<title>${x.title}</title>
<meta name="theme-color" content="#0e3833">
<meta name="description" content="${x.summary} ${x.note}">
<meta property="og:title" content="${x.title}">
<meta property="og:description" content="${x.summary} ${x.note}">
<meta property="og:image" content="${url}jewel.png">
<link rel="canonical" href="${url+x.path}">
${links}
<link rel="alternate" hreflang="x-default" href="${url}">
<link rel="stylesheet" href="${prefix}style.css">
</head>
<body>
<header><div class="wrap bar">
 <a class="brand" href="${home}">${crest}${x.brand}</a>
 <nav aria-label="${x.language}">${globe}${languages}</nav>
 <a class="web" href="${home}">${x.web}${arrow}</a>
</div></header>
<main>
<section class="hero">
 <div class="wrap hero-inner">
  <div class="description">
   <div class="kicker"><i></i>ANDROID <span>/</span> v${displayVersion}</div>
   <h1><span>${x.heading[0]}</span> ${x.heading[1]}</h1>
   <p class="summary">${x.summary}</p>
   <div class="get">
    <div class="actions">
     <a class="apk" href="${apk}">${download}${x.download}</a>
     <div class="specs">APK <b>·</b> ${size} <b>·</b> Android 8.0+</div>
    </div>
    <a href="${apk}" class="qr"><img width="110" height="110" src="${prefix}install.png" alt=""/>${x.scan}</a>
   </div>
   <p class="note">${mobile}<span>${x.note}</span></p>
   <a class="mobile-web" href="${home}">${x.web}${arrow}</a>
  </div>
  <div class="preview" role="group" aria-label="${x.preview}">
   <div class="phone">${views}</div>
   <div class="selector">${switches}</div>
  </div>
 </div>
</section>
<div class="features wrap">${features}</div>
<section class="guide"><div class="wrap guide-grid">
 <div class="guide-title"><h2>${x.guide}</h2><a href="${release}">${x.release}${arrow}</a></div>
 <div><ol>${steps}</ol>
 <details>
  <summary>${x.verify}${expand}</summary>
  <a href="${apk}">${apk.split('/').at(-1)}</a>
  <p>${bytes.toLocaleString('en-US')} bytes · <a href="${apk}.sha256">SHA-256</a></p>
  <code>${sha256}</code>
 </details></div>
</div></section>
</main>
<footer><div class="wrap foot"><div>${crest}<p>${x.disclaimer}</p></div><a href="${repo}">${x.source}</a><a href="${home}THIRD_PARTY_NOTICES.txt">${x.credits}</a></div></footer>
</body>
</html>
`
 const dest=join(out,x.path)
 mkdirSync(dest,{recursive:true})
 writeFileSync(join(dest,'index.html'),html)
 console.log(x.lang,url+x.path)
}
