// The distribution can be opened offline over file:// on Windows.
import {mkdirSync,readFileSync,writeFileSync} from 'node:fs'
let html=readFileSync('dist/index.html','utf8')
html=html.replace(/<script type="module"[^>]+src="([^"]+)"><\/script>/, (_,src) => {
 const js=readFileSync('dist/'+src,'utf8')
 if (/<\/script/i.test(js)) throw Error('Unexpected script terminator')
 return '<script type="module">'+js+'</script>'
}).replace(/<link rel="stylesheet"[^>]+href="([^"]+)">/, (_,src)=>'<style>'+readFileSync('dist/'+src,'utf8')+'</style>')
if (html.includes('./assets/') || !html.includes('<style>') || !html.includes('type="module">')) throw Error('Offline bundle incomplete')
writeFileSync('../MHGU配装器.html',html)
// Publish the same single-file build from the main branch's docs directory.
mkdirSync('../docs',{recursive:true})
writeFileSync('../docs/index.html',html)
