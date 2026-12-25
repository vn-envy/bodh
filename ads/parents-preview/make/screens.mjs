import {createRequire} from 'node:module'; const {chromium}=await import('playwright').catch(()=>createRequire('/opt/')('playwright'));
const BASE='http://localhost:4173'; // first run "npm run preview" in the main folder
const b=await chromium.launch(process.env.HTTPS_PROXY?{proxy:{server:process.env.HTTPS_PROXY}}:{});
const c=await b.newContext({viewport:{width:390,height:800},deviceScaleFactor:3,hasTouch:true,isMobile:true});
await c.addInitScript(()=>{localStorage.setItem('bodh:language','en'); if(!localStorage.getItem('bodh:progress:v1')) localStorage.setItem('bodh:progress:v1',JSON.stringify({ideas:{'how-many-fit':{right:0,gap:null,due:null,asked:2}},question:null}))});
const p=await c.newPage(); const shot=n=>p.screenshot({path:`data/screens/${n}.png`});
await p.goto(BASE+'/learn/how-many-fit',{waitUntil:'networkidle'}); await p.waitForSelector('.stage-live'); await p.waitForTimeout(900);
await shot('build-0'); const btn=async()=>p.locator('.does button, .cards button, main button').allInnerTexts();
console.log('build',(await p.locator('main').innerText()).replace(/\s+/g,' ').slice(0,200));
// the keyboard list holds one hidden button for each piece that can be tapped
for(let i=0;i<4;i++){ const u=p.locator('.unseen button'); const n=await u.count(); if(!n){console.log('no pieces',i);break;} await u.first().focus(); await p.keyboard.press('Enter'); await p.waitForTimeout(700); }
await p.evaluate(()=>document.activeElement?.blur()); await p.waitForTimeout(500); await shot('build-1');
console.log('after four', (await p.locator('main').innerText()).replace(/\s+/g,' ').slice(0,200), await btn());
const twelve=p.getByRole('button',{name:'12',exact:true}); if(await twelve.count()){await twelve.first().tap(); await p.waitForTimeout(1400);} await shot('build-2');
await p.locator('.parts button').nth(1).tap(); await p.waitForTimeout(900); await shot('why-0'); await p.locator('.does .main-button').tap(); await p.waitForTimeout(1200); await shot('why-1');
await p.locator('.parts button').nth(2).tap(); await p.waitForTimeout(1100); await shot('practise');
console.log('practise',(await p.locator('main').innerText()).replace(/\s+/g,' ').slice(0,260)); await b.close();
