/* eslint-disable @typescript-eslint/no-require-imports -- plain node script, run by hand */
// Sideways overflow on every page from 320 to 1920 px, and the weight of the room's art on a phone:
// node widths.cjs <repo> <en|ar>
const {chromium}=require(process.argv[2]+'/node_modules/@playwright/test')
const lang=process.argv[3]||'ar'
setTimeout(()=>{console.log('TIMEOUT');process.exit(2)},110000)
;(async()=>{
  const b=await chromium.launch({channel:'msedge'});let bad=0
  const phone=await b.newPage({viewport:{width:390,height:844},deviceScaleFactor:2});const art={}
  phone.on('response',async r=>{if(r.url().includes('/studio/scene/')||r.url().includes('scene%2F')){try{art[r.url()]=(await r.body()).length}catch{}}})
  await phone.goto(`http://localhost:3100/${lang}`,{waitUntil:'networkidle',timeout:40000}).catch(()=>{})
  const names=Object.keys(art);console.log('phone room art KB',Math.round(Object.values(art).reduce((a,c)=>a+c,0)/1024),'files',names.length,'full-size',names.filter(n=>!n.includes('-sm')&&!n.includes('shadow')).map(n=>n.split('/').pop()).join(' '))
  await phone.close()
  const p=await b.newPage({reducedMotion:'reduce'})
  for(const path of ['','/work','/work/bilingual-studio-portfolio','/services','/about','/resume','/contact']){
    await p.setViewportSize({width:1280,height:800});await p.goto(`http://localhost:3100/${lang}${path}`,{waitUntil:'load',timeout:60000})
    for(const w of [320,360,414,640,768,900,1024,1280,1440,1737,1920]){
      await p.setViewportSize({width:w,height:800});await p.waitForTimeout(120)
      const o=await p.evaluate(()=>document.documentElement.scrollWidth-document.documentElement.clientWidth)
      if(o>0){bad++;console.log('OVERFLOW',path||'/',w,o)}
    }
  }
  console.log(lang,'overflows:',bad)
  await Promise.race([b.close(),new Promise(r=>setTimeout(r,1500))]);process.exit(0)
})().catch(e=>{console.log(e.message.slice(0,300));process.exit(1)})
