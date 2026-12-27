import {language} from './i18n.ts'
// Only the Android build uses this port. The platform transfers it directly
// to the packaged page, restricted to its exact local HTTPS origin.
let files:MessagePort|undefined
export function attachAndroid(onBack:()=>boolean){
 const receive=(event:MessageEvent)=>{
  if(event.data!=='mhgu-files-v1'||event.ports.length!==1||event.source)return
  files?.close()
  files=event.ports[0]
  files.postMessage('lang:'+language)
 }
 window.addEventListener('message',receive)
 const native=window as Window&{mhguBack?:()=>boolean}
 native.mhguBack=onBack
 return ()=>{
  delete native.mhguBack
  window.removeEventListener('message',receive)
  files?.close()
  files=undefined
 }
}
export function saveAndroid(data:string){
 if(!files)return false
 files.postMessage(data)
 return true
}
