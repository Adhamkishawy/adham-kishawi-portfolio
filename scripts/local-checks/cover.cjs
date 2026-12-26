/* eslint-disable @typescript-eslint/no-require-imports -- plain node script, run by hand */
// The cover of this site's own case study: node cover.cjs <repo> <out> [day|night]
const {chromium}=require(process.argv[2]+'/node_modules/@playwright/test')
const [,,,out,look='night']=process.argv
setTimeout(()=>{console.log('TIMEOUT');process.exit(2)},58000)
;(async()=>{
  const b=await chromium.launch({channel:'msedge'})
  for(const lang of ['en','ar']){
    const p=await b.newPage({viewport:{width:1440,height:900},reducedMotion:'reduce',colorScheme:look==='night'?'dark':'light'})
    await p.goto('http://localhost:3100/'+lang,{waitUntil:'load',timeout:40000})
    await p.addStyleTag({content:'nextjs-portal,[data-companion-dock],.companion-corner-toggle{display:none!important}'})
    await p.waitForTimeout(1500)
    await p.screenshot({path:`${out}/cover-${lang}-${look}.png`})
    await p.close()
  }
  await Promise.race([b.close(),new Promise(r=>setTimeout(r,1500))]);process.exit(0)
})().catch(e=>{console.log(e.message.slice(0,300));process.exit(1)})
