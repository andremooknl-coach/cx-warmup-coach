import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync,existsSync} from 'node:fs';
import vm from 'node:vm';
const root=new URL('./',import.meta.url), src=readFileSync(new URL('sw.js',root),'utf8');
const scope='https://test.example/warmup/', prefix='cx-warmup:'+scope+':', cacheName=prefix+'6.1-pwa1';
function harness(){let stores=new Map([[prefix+'5.01-pwa1',new Map() ],[prefix+'6.0-pwa1',new Map()],['unrelated-cache',new Map()]]),events={},online=true,claimed=false,skipped=false;
const key=r=>typeof r==='string'?r:r.url;const response=(url)=>{let file=url===scope?'index.html':url.slice(scope.length);if(!existsSync(new URL(file,root)))return new Response('missing',{status:404});let body=readFileSync(new URL(file,root));return new Response(body,{status:200});};
async function fetch(r){if(!online)throw Error('offline');return response(key(r));}
const caches={keys:async()=>[...stores.keys()],delete:async k=>stores.delete(k),open:async n=>{if(!stores.has(n))stores.set(n,new Map());let s=stores.get(n);return{addAll:async reqs=>{for(let r of reqs){let q=await fetch(r);if(!q.ok)throw Error('cache asset missing');s.set(key(r),q);}},match:async r=>s.get(key(r))?.clone(),put:async(r,v)=>{s.set(key(r),v.clone());}};}};
const self={registration:{scope},location:{href:scope+'sw.js'},clients:{claim:async()=>{claimed=true;}},skipWaiting:async()=>{skipped=true;},addEventListener:(n,f)=>events[n]=f};
vm.runInNewContext(src,{self,caches,fetch,URL,Request,Response});
async function fire(n){let p;events[n]({waitUntil:v=>{p=v;}});return await p;}
async function request(path,mode='same-origin'){let p;events.fetch({request:{url:scope+path,method:'GET',mode},respondWith:r=>{p=r;}});return await p;}
return {stores,fire,request,offline:()=>online=false,claimed:()=>claimed,skipped:()=>skipped};}
test('all ten local assets are precached, previous scoped cache removed, unrelated cache kept',async()=>{let h=harness();await h.fire('install');assert.equal(h.stores.get(cacheName).size,10);assert.ok(h.skipped());await h.fire('activate');assert.ok(h.claimed());assert.ok(!h.stores.has(prefix+'5.01-pwa1'));assert.ok(!h.stores.has(prefix+'6.0-pwa1'));assert.ok(h.stores.has('unrelated-cache'));});
test('offline navigation and all three PNGs served by new cache',async()=>{let h=harness();await h.fire('install');await h.fire('activate');h.offline();let a=await h.request('','navigate');assert.match(await a.text(),/VERSIE 6\.1/);for(let n of ['Coach_Andre_Home_Armen_Over_Elkaar.png','Coach_Andre_Coachtip_Open_Hand.png','Coach_Andre_Feedback_Duim_Omhoog.png']){let r=await h.request(n);assert.equal(r.status,200);assert.equal(Buffer.from(await r.arrayBuffer()).subarray(0,8).toString('hex'),'89504e470d0a1a0a');}});
test('manifest references packaged icons and production identity in existing scope',()=>{let m=JSON.parse(readFileSync(new URL('manifest.json',root),'utf8'));assert.equal(m.id,'./');assert.equal(m.start_url,'./');assert.equal(m.scope,'./');assert.equal(m.name,'Warm-up Coach – Coach André Mook');assert.equal(m.short_name,'Coach AM WU');for(let i of m.icons)assert.ok(existsSync(new URL(i.src,root)));});

test('approved rider portraits are served offline',async()=>{let h=harness();await h.fire('install');await h.fire('activate');h.offline();let r=await h.request('rider-profiles.jpg');assert.equal(r.status,200);const b=Buffer.from(await r.arrayBuffer());assert.equal(b.subarray(0,3).toString('hex'),'ffd8ff');assert.equal(b.length,130889);});
