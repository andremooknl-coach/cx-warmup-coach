import {chromium} from 'playwright';
import assert from 'node:assert/strict';
import {createServer} from 'node:http';
import {readFile} from 'node:fs/promises';
import {fileURLToPath} from 'node:url';
import path from 'node:path';
const root=fileURLToPath(new URL('../',import.meta.url));
const betaPath='/cx-warmup-coach/',prodPath='/cx-warmup-coach-beta/';
const oldKey='cxWarmupCoach.preference.v5', key='cxWarmupCoach.preference.v6';
const profile={a:[['B'],['B'],['B'],['A'],['B'],['D']],ftp:'280',ageGroup:'adult',experience:'regular',favorite:'WU02',testedIds:['WU27'],respTempo:'unknown'};
const profileRaw=JSON.stringify(profile);
const mime={'.html':'text/html; charset=utf-8','.js':'application/javascript','.json':'application/json','.png':'image/png','.jpg':'image/jpeg'};
let revision=1;
const server=createServer(async(req,res)=>{
 try{
 const u=new URL(req.url,'http://localhost');
 if(u.pathname===prodPath){res.setHeader('content-type','text/html');return res.end('<!doctype html><title>Production fixture</title><h1>Production fixture</h1>');}
 if(!u.pathname.startsWith(betaPath)){res.statusCode=404;return res.end();}
 const relative=u.pathname.slice(betaPath.length)||'index.html';
 if(!/^[a-zA-Z0-9_.-]+$/.test(relative)){res.statusCode=404;return res.end();}
 let data=await readFile(path.join(revision===0?process.env.OLD_APP_DIR:root,relative));
 if(revision===2&&relative==='sw.js')data=Buffer.from(data.toString().replace('6.1-pwa1','6.1-pwa2-test'));
 if(revision===2&&relative==='index.html')data=Buffer.from(data.toString().replace('VERSIE 6.1</div>','VERSIE 6.1 UPDATE TEST</div>'));
 res.setHeader('content-type',mime[path.extname(relative)]||'application/octet-stream');res.setHeader('cache-control','no-store');res.end(data);
 }catch{res.statusCode=404;res.end();}
});
await new Promise(r=>server.listen(0,'127.0.0.1',r));
const origin=`http://127.0.0.1:${server.address().port}`, beta=origin+betaPath, prod=origin+prodPath;
let b,ctx;
try{
 b=await chromium.launch({headless:true,args:['--no-sandbox']});

 // Upgrade the actual pinned 6.0 production app at the same origin and scope.
 assert.ok(process.env.OLD_APP_DIR,'Pinned old production app required');
 const upgradeCtx=await b.newContext({viewport:{width:390,height:844}});
 try{
  revision=0;
  const up=await upgradeCtx.newPage();
  const upgradeErrors=[];up.on('pageerror',e=>upgradeErrors.push(String(e)));
  await up.goto(beta);await up.waitForFunction(()=>navigator.serviceWorker.controller!==null);
  assert.equal(await up.locator('.version').innerText(),'VERSIE 6.0');
  await up.evaluate(({key,profileRaw})=>{localStorage.setItem(key,profileRaw);localStorage.setItem('cxWarmupCoach.preference.v6.workoutView','expanded');localStorage.setItem('cxWarmupCoach.beta.preference','beta-sentinel');},{key,profileRaw});
  await up.reload();assert.equal(await up.evaluate('P.ftp'),'280');
  const scopePrefix='cx-warmup:'+beta+':';
  assert.ok(await up.evaluate(async p=>(await caches.keys()).includes(p+'6.0-pwa1'),scopePrefix));
  revision=1;
  await up.evaluate(async()=>{let r=await navigator.serviceWorker.getRegistration();await r.update();});
  await up.waitForFunction(async p=>{let k=await caches.keys();return k.includes(p+'6.1-pwa1')&&!k.includes(p+'6.0-pwa1');},scopePrefix);
  await up.reload();assert.equal(await up.locator('.version').innerText(),'VERSIE 6.1');
  assert.equal(await up.evaluate('P.ftp'),'280');assert.equal(await up.evaluate('P.favorite'),'WU02');assert.deepEqual(await up.evaluate('P.testedIds'),['WU27']);assert.equal(await up.evaluate('workoutView'),'expanded');
  assert.equal(await up.evaluate(k=>localStorage.getItem(k),key),profileRaw);
  assert.equal(await up.evaluate(()=>localStorage.getItem('cxWarmupCoach.beta.preference')),'beta-sentinel');
  await upgradeCtx.setOffline(true);await up.reload();assert.equal(await up.locator('.version').innerText(),'VERSIE 6.1');assert.equal(await up.evaluate('P.ftp'),'280');assert.deepEqual(upgradeErrors,[]);
  console.log('PASS actual production 6.0 to 6.1 update, profile, view preference, scoped cache and offline restart');
 }finally{revision=1;await upgradeCtx.close();}

 ctx=await b.newContext({viewport:{width:390,height:844},permissions:['clipboard-read','clipboard-write']});
 const page=await ctx.newPage(), errors=[];page.on('pageerror',e=>errors.push(String(e)));page.on('dialog',d=>d.accept());
 await page.goto(prod);const prodCache='cx-warmup:'+prod+':5.01-pwa1';
 await page.evaluate(async({oldKey,profileRaw,prodCache})=>{localStorage.setItem(oldKey,profileRaw);localStorage.setItem('cxWarmupCoach.beta.preference','beta-sentinel');const c=await caches.open(prodCache);await c.put(location.href,new Response('production sentinel'));},{oldKey,profileRaw,prodCache});
 await page.goto(beta);await page.waitForFunction(()=>navigator.serviceWorker.controller!==null);
 assert.equal(await page.locator('.version').innerText(),'VERSIE 6.1');
 assert.equal(await page.evaluate('P.ftp'),'280');assert.equal(await page.evaluate('P.favorite'),'WU02');assert.deepEqual(await page.evaluate('P.testedIds'),['WU27']);
 assert.equal(JSON.parse(await page.evaluate(k=>localStorage.getItem(k),key)).ftp,'280');assert.equal(await page.evaluate(()=>localStorage.getItem('cxWarmupCoach.beta.preference')),'beta-sentinel');
 assert.equal(await page.evaluate(k=>localStorage.getItem(k),oldKey),profileRaw);
 const manifest=await page.evaluate(async()=>await (await fetch('./manifest.json')).json());
 assert.equal(new URL(manifest.id,beta).href,beta);assert.notEqual(new URL(manifest.id,beta).href,prod);
 assert.equal(await page.evaluate(async()=> (await navigator.serviceWorker.getRegistration()).scope),beta);
 console.log('PASS production identity, automatic v5 profile migration, separate beta storage');

 await page.locator('nav [data-act=more]').click();
 await page.locator('[data-act=whatsnew]').click();
 assert.equal(await page.locator('.release-card').count(),15);
 assert.match(await page.locator('.release-card').first().innerText(),/6\.1/);
 assert.match(await page.locator('.release-card').last().innerText(),/6\.0 Beta 1/);
 await page.locator('main [data-act=more]').click();
 assert.equal(await page.locator('.rpe-reference tbody tr').count(),10);
 assert.equal(await page.locator('.rpe-tinted').count(),10);
 assert.equal(await page.locator('.rpe-tinted').nth(8).evaluate(el=>el.style.getPropertyValue('--effort-color')),'#b84541');
 assert.match(await page.locator('.rpe-reference tbody tr').nth(6).innerText(),/Enkele woorden/);
 assert.match(await page.locator('.rpe-reference tbody tr').nth(6).innerText(),/20–40 min/);
 assert.match(await page.locator('.rpe-guide').innerText(),/Zo gebruik je RPE/);
 assert.doesNotMatch(await page.locator('.rpe-guide').innerText(),/geen trainingsdoelen|vaste grenzen/);
 await page.locator('[data-act=about]').click();
 assert.match(await page.locator('#about-details').innerText(),/Warm-up Coach bepaalt jouw warming-up/);
 assert.doesNotMatch(await page.locator('#about-details').innerText(),/nog niet gevalideerd|Probeer nieuwe inspanningen/);
 for(const width of [320,360,390,430,768]){await page.setViewportSize({width,height:844});assert.ok(await page.locator('.rpe-reference').evaluate(el=>el.scrollWidth<=el.clientWidth+1),'RPE width '+width);assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1),'Page width '+width);}
 await page.setViewportSize({width:390,height:844});
 console.log('PASS restored 10 RPE levels, talk and duration guidance; no overflow at five widths');

 await page.goto(beta+'?wu=WU25');
 assert.equal(await page.locator('.ride-step').count(),await page.evaluate('LIBRARY.find(p=>p.id==="WU25").blocks.length'));
 assert.match(await page.locator('.ride-steps').innerText(),/Trapfrequentie/);
 assert.doesNotMatch(await page.locator('.ride-steps').innerText(),/% FTP/);
 assert.match(await page.locator('.ride-steps').innerText(),/RPE/);
 await page.locator('nav [data-act=more]').click();
 assert.equal(await page.evaluate('COACH_TIPS.length'),20);
 assert.equal(await page.evaluate('new Set(COACH_TIPS.map(t=>t[0])).size'),20);
 console.log('PASS readable blocks without FTP, cadence restored, 20 contextual coach tips');

 await page.goto(beta+'?wu=WU31');
 assert.match(await page.locator('main').innerText(),/Beheerste krachtoverbrenging/);
 assert.doesNotMatch(await page.locator('main').innerText(),/Gecontroleerde pedaalkracht|gecontroleerde pedaaldruk/);
 assert.equal(await page.evaluate('Object.keys(LIBRARY_COPY).length'),42);
 for(const id of await page.evaluate('LIBRARY.map(p=>p.id)')){
   await page.goto(beta+'?wu='+id);
   assert.ok(await page.locator('.ride-step').count()>0,id);
   assert.equal(await page.locator('.library-detail-graph .result-chart').count(),1,id);
   assert.equal(await page.locator('.result-chart').count(),1,id);
   assert.ok(await page.evaluate(()=>document.querySelector('.library-detail-graph').compareDocumentPosition(document.querySelector('.library-detail-blocks'))&Node.DOCUMENT_POSITION_FOLLOWING),id);
   assert.equal(await page.evaluate(()=>document.querySelector('.card.hero').nextElementSibling.classList.contains('library-detail-graph')),true,id);
   assert.equal(await page.locator('.library-detail-graph rect').count(),await page.evaluate(()=>LIBRARY.find(p=>p.id===libraryId).blocks.length),id);
   assert.doesNotMatch(await page.locator('main').innerText(),/Voorlopige referentiedosering|Kandidaat voor praktijktest|Alpha 3|bevestigde positieve respons/,id);
 }
 assert.match(await page.evaluate(()=>coachLanguage('Je reactie op short is nog onbekend.')),/korte stevige inspanning/);
 assert.match(await page.evaluate(()=>coachLanguage('Onvoldoende bekende hersteltijd voor tempo')),/tempoblok/);
 for(const k of ['short','long','sprint','tempo','cadence','torque'])assert.doesNotMatch(await page.evaluate(k=>coachLanguage('Onvoldoende bekende hersteltijd voor '+k),k),new RegExp('\\b'+k+'$'));
 console.log('PASS all 42 library detail screens, natural Dutch wording and dynamic warnings');
 await page.locator('nav [data-act=profile]').click();
 await page.locator('#file').setInputFiles({name:'synthetic-production-profile.json',mimeType:'application/json',buffer:Buffer.from(profileRaw)});
 await page.waitForFunction('P.ftp==="280"');
 assert.equal(await page.evaluate('P.favorite'),'WU02');assert.deepEqual(await page.evaluate('P.testedIds'),['WU27']);
 await page.locator('[data-group=tech]').click();await page.locator('#group-tech [data-key=ftp]').fill('275');await page.locator('#group-tech [data-key=ftp]').dispatchEvent('change');
 const saved=await page.evaluate(k=>localStorage.getItem(k),key);assert.equal(JSON.parse(saved).ftp,'275');assert.equal(await page.evaluate(k=>localStorage.getItem(k),oldKey),profileRaw);
 console.log('PASS explicit profile import and preservation of old v5 profile');

 const ux=await ctx.newPage();ux.on('pageerror',e=>errors.push(String(e)));ux.on('dialog',d=>d.accept());await ux.goto(beta);await ux.locator('nav [data-act=profile]').click();
 const savedBefore=await ux.evaluate(()=>JSON.stringify(P));
 assert.equal(await ux.locator('#group-manage .impact').count(),0);
 assert.match(await ux.locator('#group-tech .grouphead').innerText(),/FTP: 275 W/);
 assert.doesNotMatch(await ux.locator('main').innerText(),/Vier korte vragen zijn voldoende|souplesse en kracht/);
 const gesture=async(dx,dy,selector='main h1')=>ux.evaluate(({dx,dy,selector})=>{const target=document.querySelector(selector);const make=(x,y)=>new Touch({identifier:1,target,clientX:x,clientY:y});const a=make(190,220),b=make(190+dx,220+dy);target.dispatchEvent(new TouchEvent('touchstart',{bubbles:true,cancelable:true,touches:[a],changedTouches:[a]}));target.dispatchEvent(new TouchEvent('touchmove',{bubbles:true,cancelable:true,touches:[b],changedTouches:[b]}));target.dispatchEvent(new TouchEvent('touchend',{bubbles:true,cancelable:true,touches:[],changedTouches:[b]}));},{dx,dy,selector});
 await gesture(110,0);assert.equal(await ux.evaluate('page'),'home');
 assert.equal(await ux.locator('main .hero .eyebrow').count(),0);
 await gesture(110,0);assert.equal(await ux.evaluate('page'),'home');
 await gesture(-110,0);assert.equal(await ux.evaluate('page'),'profile');
 await gesture(-110,0);assert.equal(await ux.evaluate('page'),'race');
 assert.ok(await ux.locator('.race-profile h2').isVisible());
 await gesture(0,130);assert.equal(await ux.evaluate('page'),'race');
 await gesture(-110,0,'[data-day=race]');assert.equal(await ux.evaluate('page'),'race');
 await gesture(-110,0);assert.equal(await ux.evaluate('page'),'workout');
 await gesture(-110,0);assert.equal(await ux.evaluate('page'),'more');
 await gesture(-110,0);assert.equal(await ux.evaluate('page'),'more');
 await gesture(110,0);assert.equal(await ux.evaluate('page'),'workout');
 await gesture(110,0);assert.equal(await ux.evaluate('page'),'race');
 await gesture(110,0);assert.equal(await ux.evaluate('page'),'profile');
 assert.equal(await ux.evaluate(()=>JSON.stringify(P)),savedBefore);
 console.log('PASS swipe direction, tab boundaries, vertical scroll and input guards, retained profile');

 assert.equal(await ux.locator('.rider-art').count(),1);
 assert.equal(await ux.evaluate(()=>new Set(['WU01','WU02','WU03','WU04','WU05','WU06','WU17'].map(profileArt)).size),7);
 assert.equal(await ux.evaluate(()=>new Set(['WU01','WU02','WU03','WU04','WU05','WU06','WU17','climber','tt','unknown'].map(profileArt)).size),10);
 assert.equal(await ux.evaluate(()=>new Promise((resolve,reject)=>{let i=new Image();i.onload=()=>resolve(i.naturalWidth===1100&&i.naturalHeight===400);i.onerror=reject;i.src='./rider-profiles.jpg'})),true);
 assert.match(await ux.locator('.rider-portrait').evaluate(el=>getComputedStyle(el).backgroundImage),/rider-profiles\.jpg/);
 await ux.locator('[data-group=base]').click();await ux.locator('[data-question-jump="5"]').click();
 assert.ok(await ux.locator('[data-q="5"][value="D"]').isChecked());
 await ux.locator('[data-prev="5"]').click();assert.ok(await ux.locator('[data-q="4"][value="B"]').isChecked());
 await ux.locator('[data-question-jump="0"]').click();assert.ok(await ux.locator('[data-q="0"][value="B"]').isChecked());
 await ux.locator('[data-group=activation]').click();assert.equal(await ux.locator('[data-group=base]').getAttribute('aria-expanded'),'true');
 assert.equal(await ux.locator('[data-group=activation]').getAttribute('aria-expanded'),'true');
 await ux.locator('[data-q="0"][value="B"]').uncheck();assert.equal(await ux.locator('[data-group=activation]').getAttribute('aria-expanded'),'true');
 await ux.locator('[data-next="0"]').click();assert.equal(await ux.evaluate('qOpen'),1);
 await ux.locator('[data-prev="1"]').click();await ux.locator('[data-q="0"][value="B"]').check();
 assert.equal(await ux.evaluate(()=>JSON.stringify(P)),savedBefore);
 await ux.locator('[data-group=quick]').click();await ux.locator('[data-group=tech]').click();
 assert.equal(await ux.locator('[data-key=ftp]').count(),1);assert.equal(await ux.locator('[data-key=ageGroup]').count(),1);assert.equal(await ux.locator('[data-key=experience]').count(),1);
 await ux.locator('[data-group=tested]').click();await ux.locator('[data-act=testedlibrary]').click();
 assert.equal(await ux.locator('#library-status').inputValue(),'tested');assert.deepEqual(await ux.locator('[data-library]').evaluateAll(els=>els.map(e=>e.dataset.library)),['WU27']);
 await ux.locator('[data-act=libraryreturn]').click();assert.equal(await ux.locator('[data-group=base]').getAttribute('aria-expanded'),'true');
 await ux.locator('[data-act=testedlibrary]').click();await ux.locator('[data-act=resetfilters]').click();assert.equal(await ux.locator('[data-library]').count(),42);
 assert.equal(await ux.locator('.library-mini-chart').count(),42);
 assert.equal(await ux.evaluate(()=>[...document.querySelectorAll('#library-list .card')].every(c=>{let p=LIBRARY.find(x=>x.id===c.querySelector('[data-library]').dataset.library);return c.querySelectorAll('.library-mini-chart rect').length===p.blocks.length})),true);
 assert.doesNotMatch(await ux.locator('main').innerText(),/negen nieuwe schema’s|Nog niet als getest bevestigd/);
 await ux.locator('#library-status').selectOption('untested');assert.equal(await ux.locator('[data-library]').count(),41);assert.equal(await ux.locator('.library-mini-chart').count(),41);
 await ux.locator('#library-discipline').selectOption('tt');assert.ok(await ux.locator('[data-library]').count()>0);assert.ok(await ux.locator('[data-library=WU40]').isVisible());
 await ux.locator('[data-act=resetfilters]').click();assert.equal(await ux.locator('[data-library]').count(),42);
 await ux.locator('nav [data-act=race]').click();const headings=await ux.locator('.stephead h2').allTextContents();assert.equal(headings[0],'Welke wedstrijd rijd je?');assert.equal(headings[1],'Hoeveel tijd heb je?');
 assert.equal(await ux.locator('[data-key=wind]').count(),0);
 await ux.locator('[data-day=mode][data-value=auto]').click();
 assert.match(await ux.locator('.time-mode').innerText(),/Bereken mijn warm-up op basis van starttijd/);
 assert.ok(await ux.locator('[data-key=raceTime]').isVisible());assert.ok(await ux.locator('[data-key=earliest]').isVisible());
 await ux.locator('[data-day=mode][data-value=manual]').click();
 assert.ok(!(await ux.locator('[data-key=raceTime]').isVisible()));
 await ux.locator('[data-day=race][data-value=road]').click();assert.ok(await ux.locator('[data-key=wind]').isVisible());
 await ux.locator('[data-day=race][data-value=crit]').click();assert.ok(!(await ux.locator('[data-key=wind]').isVisible()));await ux.locator('#criterion-wind summary').click();assert.ok(await ux.locator('[data-key=wind]').isVisible());
 await ux.locator('[data-day=race][data-value=tt]').click();assert.equal(await ux.locator('[data-key=wind]').count(),0);
 await ux.evaluate(()=>{D.race='tt';D.duration='45';D.available='40';D.opening='steady';changed();render()});
 await ux.locator('[data-act=calculate]').click();assert.ok(await ux.locator('.execution-card').isVisible());
 assert.equal(await ux.locator('.effort-tinted').count(),await ux.evaluate('result.blocks.length'));
 assert.ok(await ux.locator('.effort-tinted').first().evaluate(el=>el.style.getPropertyValue('--effort-color').startsWith('#')));
 assert.ok(await ux.evaluate(()=>document.querySelector('.workout-graph').compareDocumentPosition(document.querySelector('.execution-card'))&Node.DOCUMENT_POSITION_FOLLOWING));
 const blocks=await ux.evaluate('JSON.stringify(result.blocks)');await ux.locator('[data-act=rpe]').click();await ux.locator('[data-act=helpback]').click();assert.equal(await ux.evaluate('JSON.stringify(result.blocks)'),blocks);
 await ux.locator('nav [data-act=home]').click();await ux.locator('main [data-act=workout]').click();assert.equal(await ux.evaluate('JSON.stringify(result.blocks)'),blocks);
 await ux.locator('nav [data-act=profile]').click();
 for(const width of [320,360,390,430,768]){await ux.setViewportSize({width,height:844});assert.ok(await ux.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1),'Profile width '+width)}
 await ux.evaluate(({key,saved})=>localStorage.setItem(key,saved),{key,saved});
 await ux.close();console.log('PASS profile back/forward/jump/skip, multiple open groups, exact answers, single FTP/age/experience fields, tested filters, race order, RPE return and home resume');

 await page.goto(beta+'?wu=WU40');assert.equal(await page.evaluate('libraryId'),'WU40');assert.match(await page.locator('main h1').innerText(),/Long Time Trial/);assert.equal(await page.locator('[data-choose-protocol]').count(),3);
 await page.locator('[data-share-protocol=WU40]').click();await page.waitForFunction(async()=> (await navigator.clipboard.readText()).includes('?wu=WU40'));
 assert.match(await page.evaluate(()=>navigator.clipboard.readText()),/Opdracht: test het originele protocol/);
 await page.locator('[data-protocol-mode=training]').click();await page.locator('[data-act=calculate]').click();assert.equal(await page.evaluate('result.total'),1500);assert.equal(await page.evaluate('result.manualMode'),'training');
 assert.deepEqual(await page.evaluate('result.blocks.map(({sec,rpe,lo,hi,desc})=>[sec,rpe,lo,hi,desc])'),await page.evaluate('LIBRARY.find(p=>p.id==="WU40").blocks.map(({sec,rpe,lo,hi,desc})=>[sec,rpe,lo,hi,desc])'));

 assert.ok(await page.locator('.execution-card').isVisible());
 assert.match(await page.evaluate(()=>compactAttention({manualRef:true,warnings:['Testwaarschuwing'],recipeStatus:'adapted'})),/Testwaarschuwing/);
 assert.match(await page.evaluate(()=>compactAttention({manualRef:false,review:['Testadvies']})),/Testadvies/);
 assert.equal(await page.locator('.ride-step').count(),await page.evaluate('result.blocks.length'));
 assert.equal(await page.locator('.coach-tip').count(),1);
 assert.equal(await page.locator('.coach-tip').getAttribute('data-tip'),'training');
 const compactBlocks=await page.evaluate('JSON.stringify(result.blocks)');
 const compactCues=await page.locator('.execution-card .step-cue').count();
 assert.ok(await page.evaluate(()=>document.querySelector('.workout-graph').compareDocumentPosition(document.querySelector('.execution-card'))&Node.DOCUMENT_POSITION_FOLLOWING));
 assert.match(await page.locator('[data-workout-view=compact]').innerText(),/Compact/);
 await page.locator('[data-workout-view=expanded]').click();
 assert.equal(await page.evaluate('JSON.stringify(result.blocks)'),compactBlocks);
 assert.ok(await page.locator('.execution-card .step-cue').count()>compactCues);
 assert.equal(await page.evaluate(()=>localStorage.getItem(WORKOUT_VIEW_KEY)),'expanded');
 const prefPage=await ctx.newPage();await prefPage.goto(beta);assert.equal(await prefPage.evaluate('workoutView'),'expanded');await prefPage.close();
 assert.ok(await page.getByRole('heading',{name:'Waarom deze warming-up?'}).isVisible());
 await page.locator('[data-workout-view=compact]').click();
 assert.equal(await page.getByRole('heading',{name:'Waarom deze warming-up?'}).count(),0);
 assert.equal(await page.evaluate(()=>localStorage.getItem(WORKOUT_VIEW_KEY)),'compact');
 assert.equal(await page.evaluate('JSON.stringify(result.blocks)'),compactBlocks);
 assert.ok(await page.getByRole('heading',{name:'Na de warming-up'}).isVisible());
 await page.evaluate(()=>{D.raceTime='13:00';D.call='12:53';D.transfer='2';render()});
 assert.ok(await page.locator('[data-act=copyplan]').isVisible());
 await page.locator('[data-act=copyplan]').click();
 await page.waitForFunction(async()=> (await navigator.clipboard.readText()).includes('Begin warming-up:'));
 assert.match(await page.evaluate(()=>navigator.clipboard.readText()),/Oproeptijd: 12:53/);
 assert.match(await page.evaluate(()=>navigator.clipboard.readText()),/12:\d\d/);
 for(const width of [320,360,390,430,768]){await page.setViewportSize({width,height:844});assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1),'Execution width '+width);}
 await page.setViewportSize({width:390,height:844});
 console.log('PASS compact/expanded execution, context tip, real clipboard clock plan, five widths');
 console.log('PASS coach link, real clipboard, original WU40 training protocol');

 const pp=await ctx.newPage();pp.on('pageerror',e=>errors.push(String(e)));pp.on('dialog',d=>d.accept());
 await pp.goto(beta);
 const initial=await pp.evaluate(()=>JSON.parse(JSON.stringify(P)));
 await pp.evaluate(()=>{P.testedIds=[];P.favorite='WU40';P.practiceHistory={};P.trialHistory={};D=newDay();nav('race')});
 assert.equal(await pp.locator('[data-preparation=practice]').count(),0);
 assert.equal(await pp.locator('[data-preparation=profile]').count(),1);
 assert.equal(await pp.locator('[data-preparation=library]').count(),1);
 await pp.evaluate(()=>{P.testedIds=['WU40','WU39','WU36'];P.a=[['B'],['B'],['A'],['A'],['A'],['A']];P.experience='regular';P.ageGroup='adult';P.respTempo='unknown';D=newDay();D.race='tt';D.duration='45';D.opening='steady';D.available='40';render()});
 assert.equal(await pp.locator('[data-preparation=practice]').count(),1);
 await pp.locator('[data-preparation=practice]').click();
 await pp.locator('[data-act=calculate]').click();
 assert.deepEqual(await pp.locator('[data-practice-use]').evaluateAll(els=>els.map(e=>e.dataset.practiceUse)),['WU40']);
 await pp.locator('[data-practice-use=WU40]').click();
 assert.equal(await pp.evaluate('result.practice'),true);
 assert.equal(await pp.evaluate('result.total'),1500);
 assert.deepEqual(await pp.evaluate('result.blocks.map(({sec,rpe,lo,hi,desc})=>[sec,rpe,lo,hi,desc])'),await pp.evaluate('LIBRARY.find(p=>p.id==="WU40").blocks.map(({sec,rpe,lo,hi,desc})=>[sec,rpe,lo,hi,desc])'));
 await pp.locator('nav [data-act=race]').click();
 await pp.evaluate(()=>{D.available='15';changed();render()});
 await pp.locator('[data-act=calculate]').click();
 assert.equal(await pp.locator('[data-practice-use]').count(),0);
 assert.ok(await pp.locator('[data-act=practicefallback]').isVisible());
 assert.equal(await pp.evaluate('result'),null);
 await pp.locator('[data-act=practicefallback]').click();
 assert.equal(await pp.evaluate('!!result&&!result.practice'),true);
 await pp.evaluate(()=>{D.available='40';D.race='tt';D.duration='45';D.day='ill';preparationMode='practice';changed();nav('race')});
 await pp.locator('[data-act=calculate]').click();
 assert.equal(await pp.locator('[data-practice-use]').count(),0);
 await pp.evaluate(()=>{D.day='normal';P.respTempo='negative';changed();render()});
 await pp.locator('[data-act=calculate]').click();
 assert.equal(await pp.locator('[data-practice-use]').count(),0);
 await pp.evaluate(()=>{P.respTempo='unknown';D.race='loop';D.opening='easy';D.hardAfter='20';D.neutralMin='0';D.wind='calm';D.echelon='unlikely';changed();render()});
 await pp.locator('[data-act=calculate]').click();
 assert.deepEqual(await pp.locator('[data-practice-use]').evaluateAll(els=>els.map(e=>e.dataset.practiceUse)),['WU36']);
 await pp.evaluate(()=>{D.opening='fast';D.hardAfter='0';D.wind='cross';D.exposure='open';D.echelon='likely';changed();render()});
 await pp.locator('[data-act=calculate]').click();
 assert.equal(await pp.locator('[data-practice-use]').count(),0);
 await pp.evaluate(()=>{P.testedIds=['WU40'];D=newDay();D.race='tt';D.duration='45';D.opening='steady';D.available='40';preparationMode='practice';changed();render()});
 for(const width of [320,360,390,430,768]){await pp.setViewportSize({width,height:844});assert.ok(await pp.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1),'Route width '+width)}
 await pp.locator('[data-act=calculate]').click();await pp.locator('[data-practice-use=WU40]').click();
 await pp.locator('[data-act=evaluation]').click();
 await pp.evaluate(()=>{evaluation.answers=['Ja, alle blokken','Goed warm','Fris en scherp','Licht en krachtig','Hard maar in controle','Vanaf de start'];evaluation.again='yes';evaluation.coach='yes';render()});
 await pp.locator('[data-act=recordtrial]').click();
 assert.equal(await pp.evaluate('P.practiceHistory.WU40.length'),1);
 assert.equal(await pp.evaluate('P.practiceHistory.WU40[0].discipline'),'tt');
 assert.equal(await pp.evaluate('P.practiceHistory.WU40[0].coach'),'yes');
 await pp.evaluate(()=>{let copy=cleanProfile(JSON.parse(JSON.stringify(P)));if(copy.practiceHistory.WU40.length!==1)throw Error('Practice record lost on import');P.testedIds=[];changed();nav('race')});
 assert.equal(await pp.locator('[data-preparation=practice]').count(),0);
 await pp.evaluate(initial=>{P=initial;save()},initial);
 await pp.close();
 console.log('PASS practice route hidden without confirmed test, exact tested match, no silent fallback, time/safety/response/opening controls, evaluation records and five widths');

 await page.locator('nav [data-act=home]').click();await page.locator('.andre-home-avatar').waitFor();await page.waitForFunction(()=>document.querySelector('.andre-home-avatar').naturalWidth>0);

 // Premium UI: tokens, actual animations, no replay on render, reduced motion.
 await page.emulateMedia({reducedMotion:'no-preference'});
 await page.locator('nav [data-act=home]').click();
 assert.equal(await page.locator('nav button.active .nav-marker').count(),1);
 assert.equal(await page.evaluate(()=>getComputedStyle(document.documentElement).getPropertyValue('--radius-card').trim()),'18px');
 await page.locator('nav [data-act=profile]').click();
 const group=page.locator('[data-group=tech]');
 if(await group.getAttribute('aria-expanded')==='true')await group.click();
 await group.click();
 assert.equal(await group.getAttribute('aria-expanded'),'true');
 await page.waitForTimeout(300);
 assert.equal(await page.evaluate(()=>document.querySelector('.groupbody')?.getAnimations().length??0),0);
 await page.evaluate(()=>render());
 assert.equal(await page.evaluate(()=>[...document.querySelectorAll('main .groupbody')].some(e=>e.getAnimations().length)),false);
 await page.emulateMedia({reducedMotion:'reduce'});
 await page.locator('nav [data-act=home]').click();
 assert.equal(await page.evaluate(()=>document.getElementById('main').getAnimations({subtree:true}).length),0);
 await page.emulateMedia({reducedMotion:'no-preference'});
 console.log('PASS premium design tokens, persistent navigation, no animation replay and reduced motion');


 // Premium colour roles and computed contrast, including print-safe hero and unchanged effort colours.
 const colourCheck=async (selector,background,foreground,min=4.5)=>{
  const el=page.locator(selector).first();
  const c=await el.evaluate(e=>{let s=getComputedStyle(e);return {bg:s.backgroundColor,fg:s.color};});
  const rgb=v=>v.match(/[\d.]+/g).slice(0,3).map(Number);
  const lum=v=>rgb(v).map(n=>n/255).map(n=>n<=.04045?n/12.92:((n+.055)/1.055)**2.4).reduce((a,n,i)=>a+n*[.2126,.7152,.0722][i],0);
  if(background)assert.equal(c.bg,background,selector+' background');
  if(foreground)assert.equal(c.fg,foreground,selector+' foreground');
  if(background&&foreground){let a=lum(background),b=lum(foreground);assert.ok((Math.max(a,b)+.05)/(Math.min(a,b)+.05)>=min,selector+' contrast');}
 };
 await page.locator('nav [data-act=home]').click();
 await colourCheck('.card.hero','rgb(22, 56, 75)','rgb(255, 255, 255)');
 await colourCheck('.btn.primary','rgb(23, 109, 157)','rgb(255, 255, 255)');
 await colourCheck('.btn.secondary','rgb(255, 255, 255)','rgb(24, 45, 56)');
 await colourCheck('nav button.active','rgb(234, 244, 250)','rgb(23, 109, 157)');
 assert.equal(await page.evaluate(()=>getComputedStyle(document.documentElement).backgroundColor),'rgb(244, 246, 248)');
 await page.locator('nav [data-act=profile]').click();
 assert.equal(await page.locator('.hero .stat .value-unit').first().evaluate(e=>getComputedStyle(e).color),'rgb(189, 212, 227)');
 await page.emulateMedia({media:'print'});
 await colourCheck('.card.hero','rgb(255, 255, 255)','rgb(24, 45, 56)');
 await page.emulateMedia({media:'screen'});
 await page.locator('nav [data-act=race]').click();
 assert.equal(await page.locator('.stephead').first().evaluate(e=>getComputedStyle(e).backgroundColor),'rgb(245, 247, 249)');
 await page.goto(beta+'?wu=WU40');
 await colourCheck('.card.hero','rgb(22, 56, 75)','rgb(255, 255, 255)');
 assert.ok(await page.locator('.ride-step').first().evaluate(e=>e.style.getPropertyValue('--effort-color').startsWith('#')));
 for(const width of [320,360,390,430,768]){await page.setViewportSize({width,height:844});assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1),'Colour detail width '+width);}
 await page.setViewportSize({width:390,height:844});
 console.log('PASS premium colour roles, contrast, print, RPE and mobile widths');

 const prefix='cx-warmup:'+beta+':';assert.ok(await page.evaluate(async name=>(await caches.keys()).includes(name),prefix+'6.1-pwa1'));
 revision=2;await page.evaluate(async()=>{let r=await navigator.serviceWorker.getRegistration();await r.update();});
 await page.waitForFunction(async({prefix,prodCache})=>{let k=await caches.keys();return k.includes(prefix+'6.1-pwa2-test')&&!k.includes(prefix+'6.1-pwa1')&&k.includes(prodCache);},{prefix,prodCache});
 await page.reload();assert.match(await page.locator('.version').innerText(),/UPDATE TEST/);assert.equal(await page.evaluate(k=>localStorage.getItem(k),key),saved);
 assert.equal(await page.evaluate(k=>localStorage.getItem(k),oldKey),profileRaw);
 console.log('PASS real service worker update, v6 profile retained, separate beta cache and old profile retained');
 await ctx.setOffline(true);await page.goto(beta);await page.locator('nav [data-act=more]').click();await page.locator('[data-act=whatsnew]').click();assert.equal(await page.locator('.release-card').count(),15);await page.goto(beta+'?wu=WU40');assert.equal(await page.evaluate('libraryId'),'WU40');assert.equal(await page.evaluate('P.ftp'),'275');
 for(const n of ['Coach_Andre_Home_Armen_Over_Elkaar.png','Coach_Andre_Coachtip_Open_Hand.png','Coach_Andre_Feedback_Duim_Omhoog.png','am-wu-192.png','am-wu-512.png','am-wu-maskable-512.png','am-wu-apple-touch.png','rider-profiles.jpg'])assert.ok(await page.evaluate(async n=>{let r=await fetch(n);return r.ok&&(await r.blob()).size>0;},n),n);
 await page.locator('nav [data-act=home]').click();await page.waitForFunction(()=>document.querySelector('.andre-home-avatar')?.naturalWidth>0);
 assert.deepEqual(errors,[]);
 console.log('PASS offline restart and offline coach deep link, all avatars and icons, no JS errors');
}finally{await ctx?.close();await b?.close();server.close();}
