/* eslint-disable @typescript-eslint/no-require-imports -- plain node script, run by hand */
// Adham and his shadow at every station of Home: node poses.cjs <repo> <out> <WxH> <path> [day|night] [pointer 0..1]
const {chromium}=require(process.argv[2]+'/node_modules/@playwright/test')
const [,,,out,size,path,look='day',at='0.5']=process.argv
const [W,H]=size.split('x').map(Number)
setTimeout(()=>{console.log('TIMEOUT');process.exit(2)},60000)
;(async()=>{
  const b=await chromium.launch({channel:'msedge',args:['--enable-gpu','--use-angle=d3d11','--ignore-gpu-blocklist']})
  const p=await b.newPage({viewport:{width:W,height:H},colorScheme:look==='night'?'dark':'light'})
  p.on('pageerror',e=>console.log('ERR',e.message.slice(0,200)))
  await p.goto('http://localhost:3100'+path,{waitUntil:'load',timeout:40000})
  await p.waitForFunction(()=>document.documentElement.dataset.studioStage==='live',null,{timeout:20000})
  await p.mouse.move(W*Number(at),H*0.5);await p.waitForTimeout(1200)
  const ys=await p.evaluate(()=>[...document.querySelectorAll('[data-hero-welcome],[data-station-vista]')].map(n=>{const r=n.getBoundingClientRect();return [n.dataset.stationVista||'desk',r.top+scrollY+r.height/2-innerHeight/2]}))
  let i=0
  for(const [id,y] of ys){await p.evaluate(y=>scrollTo({top:y,behavior:'instant'}),y);await p.waitForTimeout(1700);await p.screenshot({path:`${out}/pose-${look}-${i++}-${id}.jpg`,type:'jpeg',quality:82})}
  await Promise.race([b.close(),new Promise(r=>setTimeout(r,1500))]);process.exit(0)
})().catch(e=>{console.log(e.message.slice(0,300));process.exit(1)})
