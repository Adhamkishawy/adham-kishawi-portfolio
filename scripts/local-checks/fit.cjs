/* eslint-disable @typescript-eslint/no-require-imports -- plain node script, run by hand */
// Does every section on an object fit the window? node fit.cjs <repo> <out> <WxH> <ar|en> [day|night]
const {chromium}=require(process.argv[2]+'/node_modules/@playwright/test')
const [,,,out,size,lang,look='day']=process.argv
const [W,H]=size.split('x').map(Number)
setTimeout(()=>{console.log('TIMEOUT');process.exit(2)},58000)
;(async()=>{
  const b=await chromium.launch({channel:'msedge',args:['--enable-gpu','--use-angle=d3d11','--ignore-gpu-blocklist']})
  const p=await b.newPage({viewport:{width:W,height:H},colorScheme:look==='night'?'dark':'light'})
  p.on('pageerror',e=>console.log('ERR',e.message.slice(0,200)))
  await p.goto('http://localhost:3100/'+lang,{waitUntil:'load',timeout:40000})
  await p.waitForFunction(()=>document.documentElement.dataset.studioStage==='live',null,{timeout:20000})
  for(const st of (process.env.ONLY||'monitor,board,frames').split(',')){
    const m=await p.evaluate(st=>{
      const n=document.querySelector(`[data-room-object][data-station="${st}"]`);const t=n.style.transform;n.style.transform='none'
      const r=n.getBoundingClientRect();n.style.transform=t
      scrollTo(0,r.top+scrollY-Math.max(104,(innerHeight-r.height)/2)+4);return [Math.round(r.height),innerHeight-104]
    },st)
    await p.waitForTimeout(1700)
    const cut=await p.evaluate(st=>[...document.querySelectorAll(`[data-station="${st}"] :is(.glass>[data-current] .glass-card,.note,.dock)`)].filter(n=>n.scrollHeight>n.clientHeight+2).map(n=>n.className+' '+n.scrollHeight+'>'+n.clientHeight),st)
    console.log(size,lang,look,st,'needs',m[0],'has',m[1],m[0]<=m[1]?'fits':'TOO TALL',cut.join('; '))
    await p.screenshot({path:`${out}/fit-${st}-${size}-${lang}-${look}.jpg`,type:'jpeg',quality:80})
  }
  await Promise.race([b.close(),new Promise(r=>setTimeout(r,1500))]);process.exit(0)
})().catch(e=>{console.log(e.message.slice(0,300));process.exit(1)})
