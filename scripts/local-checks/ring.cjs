/* eslint-disable @typescript-eslint/no-require-imports -- plain node script, run by hand */
// Does the ring turn by itself, stop under the pointer, and go on after a throw? node ring.cjs <repo> <out> <WxH> <ar|en> [day|night]
const {chromium}=require(process.argv[2]+'/node_modules/@playwright/test')
const [,,,out,size,lang,look='day']=process.argv
const [W,H]=size.split('x').map(Number)
setTimeout(()=>{console.log('TIMEOUT');process.exit(2)},58000)
;(async()=>{
  const b=await chromium.launch({channel:'msedge',args:['--enable-gpu','--use-angle=d3d11','--ignore-gpu-blocklist']})
  const p=await b.newPage({viewport:{width:W,height:H},colorScheme:look==='night'?'dark':'light'})
  p.on('pageerror',e=>console.log('ERR',e.message.slice(0,200)))
  await p.goto(`http://localhost:3100/${lang}/work`,{waitUntil:'load',timeout:45000})
  const x=()=>p.evaluate(()=>[...document.querySelectorAll('[data-orbit-card]')].map(c=>+(+c.style.getPropertyValue('--ox')).toFixed(2)).join(' '))
  const shot=n=>p.screenshot({path:`${out}/ring-${n}-${size}-${lang}-${look}.jpg`,type:'jpeg',quality:80})
  await p.waitForTimeout(3500);console.log('at 3.5 s',await x());await shot(1)
  const names=new Set();for(let i=0;i<10;i++){names.add(await p.locator('.orbit-title').textContent());await p.waitForTimeout(900)}
  console.log('names shown by itself in 9 s:',names.size,await x());await shot(2)
  const box=await p.locator('[data-orbit-card][data-front]').boundingBox()
  await p.mouse.move(box.x+box.width/2,box.y+box.height/2);await p.waitForTimeout(2600);const a=await x();await p.waitForTimeout(700);console.log('stands still under the pointer:',a===await x())
  await p.mouse.down();await p.mouse.move(box.x+box.width/2+260,box.y+box.height/2,{steps:6});await p.mouse.up();await p.mouse.move(W/2,20)
  const c=await x();await p.waitForTimeout(2500);const d=await x();await p.waitForTimeout(1500);console.log('goes on after a throw:',c!==d&&d!==await x(),'url',p.url().slice(-8))
  const f=await p.evaluate(()=>new Promise(r=>{const t=[];let l=performance.now();const k=n=>{t.push(n-l);l=n;if(t.length<90)requestAnimationFrame(k);else r(t.slice(5).sort((a,b)=>a-b))};requestAnimationFrame(k)}))
  console.log('frame ms: median',f[f.length>>1].toFixed(1),'p95',f[Math.floor(f.length*.95)].toFixed(1))
  await Promise.race([b.close(),new Promise(r=>setTimeout(r,1500))]);process.exit(0)
})().catch(e=>{console.log(e.message.slice(0,300));process.exit(1)})
