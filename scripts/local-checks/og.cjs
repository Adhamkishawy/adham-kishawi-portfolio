/* eslint-disable @typescript-eslint/no-require-imports -- plain node script, run by hand */
const {chromium}=require(process.argv[2]+'/node_modules/@playwright/test');const out=process.argv[3];
setTimeout(()=>{console.log('TIMEOUT');process.exit(2)},70000);
(async()=>{const b=await chromium.launch({channel:'msedge'});for(const loc of ['en','ar']){const p=await b.newPage({viewport:{width:1200,height:630},deviceScaleFactor:2,reducedMotion:'reduce'});await p.goto('http://localhost:3100/'+loc,{waitUntil:'load',timeout:60000});
await p.addStyleTag({content:'header,[data-companion-dock],.companion-corner-toggle,.hero-actions,.hero-status,nextjs-portal,[data-ambient-canvas]{display:none!important}.studio-film{margin-block-start:0!important}.hero-wall{padding-block:0!important}.hero-name{font-size:118px!important}.hero-does{font-size:33px!important}'});await p.waitForTimeout(1500);await p.screenshot({path:out+'/og-'+loc+'.png',clip:{x:0,y:0,width:1200,height:630}});await p.close()}
await Promise.race([b.close(),new Promise(r=>setTimeout(r,2000))]);process.exit(0)})().catch(e=>{console.log(e.message.slice(0,400));process.exit(1)})
