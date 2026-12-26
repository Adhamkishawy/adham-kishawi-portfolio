/* eslint-disable @typescript-eslint/no-require-imports -- plain node script, run by hand */
const {chromium}=require(process.argv[2]+'/node_modules/@playwright/test');const out=process.argv[3];
setTimeout(()=>{console.log('TIMEOUT');process.exit(2)},85000);
(async()=>{const b=await chromium.launch({channel:'msedge',args:['--enable-gpu','--use-angle=d3d11','--ignore-gpu-blocklist']});
const go=async(o,path)=>{const c=await b.newContext(o);const p=await c.newPage();p.on('pageerror',e=>console.log('ERR',e.message.slice(0,300)));p.on('console',m=>{if(m.type()==='error')console.log('C',m.text().slice(0,200))});await p.goto('http://localhost:3100'+path,{waitUntil:'load'});await p.waitForTimeout(1500);return p};
let p=await go({viewport:{width:1440,height:860}},'/ar/work');console.log('cards',await p.locator('[data-orbit-card]').count());await p.screenshot({path:out+'/or-1.jpg',type:'jpeg',quality:80});
await p.mouse.move(720,560);await p.mouse.down();await p.mouse.move(900,560,{steps:6});await p.screenshot({path:out+'/or-2.jpg',type:'jpeg',quality:80});await p.mouse.up();await p.waitForTimeout(1500);console.log('url after drag',p.url(),await p.locator('.orbit-title').textContent());
await p.screenshot({path:out+'/or-3.jpg',type:'jpeg',quality:80});await p.close();
p=await go({viewport:{width:1440,height:860},colorScheme:'dark'},'/en/work');await p.screenshot({path:out+'/or-4.jpg',type:'jpeg',quality:80});await p.close();
p=await go({viewport:{width:390,height:844},isMobile:true,hasTouch:true},'/ar/work');await p.screenshot({path:out+'/or-5.jpg',type:'jpeg',quality:80});console.log('overflow',await p.evaluate(()=>document.documentElement.scrollWidth-innerWidth));
await Promise.race([b.close(),new Promise(r=>setTimeout(r,2500))]);process.exit(0)})().catch(e=>{console.log(e.message.slice(0,500));process.exit(1)})
