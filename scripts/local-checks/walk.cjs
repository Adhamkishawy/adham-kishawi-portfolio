/* eslint-disable @typescript-eslint/no-require-imports -- plain node script, run by hand */
// A walk down one page with the wheel: node walk.cjs <repo> <out> <WxH> <path> [day|night] [frames]
const {chromium}=require(process.argv[2]+'/node_modules/@playwright/test')
const [,,,out,size,path,look='day',frames='15']=process.argv
const [W,H]=size.split('x').map(Number)
setTimeout(()=>{console.log('TIMEOUT');process.exit(2)},70000)
;(async()=>{
  const b=await chromium.launch({channel:'msedge',args:['--enable-gpu','--use-angle=d3d11','--ignore-gpu-blocklist']})
  const p=await b.newPage({viewport:{width:W,height:H},colorScheme:look==='night'?'dark':'light'})
  p.on('pageerror',e=>console.log('ERR',e.message.slice(0,200)))
  p.on('console',m=>m.type()==='error'&&console.log('CON',m.text().slice(0,200)))
  await p.goto('http://localhost:3100'+path,{waitUntil:'load',timeout:40000});await p.waitForTimeout(3000)
  const N=Number(frames),end=await p.evaluate(()=>document.documentElement.scrollHeight-innerHeight)
  await p.mouse.move(W*0.03,H*0.5)
  for(let i=0;i<N;i++){
    await p.screenshot({path:`${out}/walk-${String(i).padStart(2,'0')}.jpg`,type:'jpeg',quality:70})
    for(let k=0;k<4;k++){await p.mouse.wheel(0,end/(N-1)/4);await p.waitForTimeout(110)}
    await p.waitForTimeout(1100)
  }
  console.log('left waiting:',await p.evaluate(()=>[...document.querySelectorAll('main [data-ink="wait"]')].map(n=>n.textContent.slice(0,40)).join(' | ')))
  await Promise.race([b.close(),new Promise(r=>setTimeout(r,1500))]);process.exit(0)
})().catch(e=>{console.log(e.message.slice(0,300));process.exit(1)})
