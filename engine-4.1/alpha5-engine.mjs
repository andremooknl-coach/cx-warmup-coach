// High-performance coach calibration. Provisional, not released for race use.
import {generate as oldGenerate,normalize, watts,doseSignature,migrateProfile as oldMigrate} from './alpha3-engine.mjs';
export {normalize,watts,doseSignature};
export const VERSION='4.1-engine-alpha.5';
const block=(id,sec,rpe,lo,hi,desc,kind='steady')=>({id,sec,rpe,lo,hi,desc,kind,ftp_semantics:lo===null?'none':'range',...(id==='M11'?{protected:true}:{})});
const easy=s=>block('M01',s,'2–3',45,60,'Rustig en soepel opwarmen.');
const rest=s=>block('M11',s,'2',40,55,'Rustig fietsen en herstellen.','recovery');
const prog=(s,r,lo,hi)=>block('M02',s,r,lo,hi,'Progressief opbouwen; houd controle.');
const opener=(s=20)=>block('M05',s,'8',115,135,'Kort en stevig, met reserve.');
const sprint=(s=6)=>block('M04',s,'9',null,null,'Krachtig en gecontroleerd versnellen, niet all-out.','acceleration');
const tempo=(s,lo=90,hi=100)=>block('M07',s,'6–7',lo,hi,'Gecontroleerde tempoactivatie met reserve.');
const long=()=>block('M06',30,'8',105,115,'Stevige langere opener; niet maximaal.');
const packet=(b,r)=>({b,r});
const sum=bs=>bs.reduce((s,b)=>s+b.sec,0);
const has=(c,i,v)=>c.a[i].includes(v);
const min=s=>Math.round(s*60);
const ids=['M04','M05','M06','M07','M10'];
// Original v4.0 baseline doses, separated into thermal/progressive and activation packets.
const bases={WU01:{g:480,p:[[180,'4',60,70],[120,'5',70,80],[60,'6',80,90]],pre:60,o:[15,105],n:1,s:[6,114],sn:1,f:60},WU02:{g:480,p:[[240,'4',60,70],[180,'5',70,80],[120,'6',80,90]],pre:60,o:[20,100],n:1,s:[6,84],sn:2,f:120},WU03:{g:720,p:[[240,'4',60,70],[240,'5',70,80],[180,'6',80,90],[60,'7',90,100]],pre:60,o:[20,100],n:1,s:[6,114],sn:1,f:60},WU04:{g:600,p:[[180,'4',60,70],[240,'5',70,80],[120,'6',80,90],[60,'7',90,100]],pre:120,o:[20,100],n:2,s:[6,114],sn:2,f:120},WU05:{g:540,p:[[180,'4',60,70],[120,'5',70,80],[60,'6',80,90]],pre:60,o:[15,105],n:1,s:[5,85],sn:2,f:60},WU06:{g:600,p:[[240,'4',60,70],[180,'5',70,80],[120,'6',80,90],[60,'7',90,100]],pre:60,o:[20,100],n:2,s:[6,114],sn:1,f:60}};
function plan(c,blocks,wait){const s=c.schedule;if(!s)return {waitMin:wait,actualWaitSec:null,start:null,end:null,feasible:true};const tr=s.transfer??0;const end=Math.min(s.race-min(wait)-tr,s.call==null?Infinity:s.call-tr);const start=end-sum(blocks);return {waitMin:wait,actualWaitSec:s.race-end,start,end,feasible:start>=s.earliest};}
const adaptOld=(input,why)=>{let r=oldGenerate(input);return {...r,version:VERSION,legacyFallback:true,decisions:[...(r.decisions??[]),{id:'HP00',action:'fallback',why,evidence:'C'}]};};
export function generate(input={}){
 const {c,errors}=normalize(input);if(errors.length||c.a.some((x,i)=>i!==1&&!x.length)||['ill','verytired'].includes(c.day)||c.safe==='no'||(['extremehot','extremecold'].includes(c.weather)&&c.safe!=='yes'))return adaptOld(input,'Veiligheids- of invoercontrole.');
 const explicitNovice=c.experience==='beginner'||['U13','U15'].includes(c.ageGroup);
 const broad=has(c,3,'A')&&!has(c,3,'B')&&!has(c,3,'C')&&!has(c,3,'E');
 // The app is for trained competitors; missing experience alone does not erase the six original responses.
 const trained=['regular','experienced','unknown'].includes(c.experience);
 if(explicitNovice||!trained)return adaptOld(input,'Expliciet beginnend/jong profiel of onvoldoende aanwijzingen voor vertrouwde activatie.');
 const decisions=[];const note=(id,action,why)=>decisions.push({id,action,why,evidence:'C'});
 if(c.experience==='unknown')note('HP01','assumption','Doelgroep getrainde wedstrijdrenners; ervaring niet afzonderlijk ingevuld. De oorspronkelijke antwoorden bepalen de basis; onbekende activatie wordt niet als positief beschouwd zonder positieve algemene respons.');
 const slow=has(c,0,'D')||has(c,2,'C');let baseId=slow?'WU04':has(c,0,'C')?'WU03':has(c,0,'A')?(has(c,1,'A')?'WU05':'WU01'):has(c,1,'B')?'WU06':'WU02';
 const x=bases[baseId];let g=x.g,p=x.p.map(z=>prog(...z)),pre=x.pre,f=x.f;
 // A positive legacy response permits the original short efforts only. Explicit negative/mixed/after without recovery overrides it.
 const allowed=(key,legacy=false)=>c[key]==='positive'||(c[key]==='after'&&c.knownRecovery[key]!==null)||(legacy&&c[key]==='unknown'&&broad);
 const okO=allowed('respShort',true),okS=allowed('respSprint',true),okT=allowed('respTempo'),okL=allowed('respLong');
 const sensitive=has(c,3,'C'),fade=has(c,2,'B'),light=c.day==='tired'||c.recon==='heavy',hot=['hot','extremehot'].includes(c.weather),cold=['cold','extremecold'].includes(c.weather);
 const nervous=has(c,4,'C')||has(c,4,'E');
 let opening=c.race==='normal'?c.course:c.race;
 if(c.race==='normal'&&opening==='normal')opening='normal';
 let os=okO?Array.from({length:x.n},()=>packet(opener(x.o[0]),x.o[1])):[],ss=okS?Array.from({length:x.sn},()=>packet(sprint(x.s[0]),x.s[1])):[],ts=[];
 if(broad&&(c.respShort==='unknown'||c.respSprint==='unknown'))note('HP02','apply','Oorspronkelijke positieve reactie op korte intensieve activatie: bestaande basisopeners/aanzetten toegestaan. Exacte afzonderlijke respons nog niet bevestigd.');
 if(c.preferredEasyMin!==null)g=min(c.preferredEasyMin);
 if(c.preferredProgressiveMin!==null){let target=min(c.preferredProgressiveMin);p=[prog(Math.floor(target/2),'4',60,70),prog(Math.ceil(target/2),'5–6',70,85)];}
 // Preserve registered alpha3 routine via its existing dedicated path, never claim an exact match for a new recipe.
 if(c.routine){const prior=oldGenerate(input);if(prior.routineStatus==='dose-matched')return {...prior,version:VERSION,decisions:[...prior.decisions,{id:'HP03',action:'preserve',why:'Exact geregistreerde persoonlijke dosis en overgangstijd behouden.',evidence:'C'}]};note('HP03','review','Oude moduleconfiguratie niet gelijk aan dit basisprotocol; expliciete routine vereist herbeoordeling.');}
 if(['climb','flow','tt_short','tt_long'].includes(opening)&&okT&&!sensitive){
   const secs=opening==='flow'?240:opening==='tt_short'?120:180;
   // Replace part of the harder progressive phase and openers rather than accumulate all stress.
   p=p.filter(b=>Number(b.rpe.split('–').at(-1))<7);let last=p.at(-1);if(last&&last.sec>=120)last.sec-=60;
   os=[];ss=opening.startsWith('tt')?[]:ss.slice(0,1);ts=[packet(tempo(secs,opening==='flow'?85:90,opening==='flow'?95:100),180)];
   if(opening==='tt_short'&&c.experience==='experienced'&&['U17','U19','U23','adult'].includes(c.ageGroup)&&c.approvedRecipes.includes('TT_2X2')&&c.respTempo==='positive'&&!hot&&!light&&c.recon==='light')ts=[packet(tempo(120,95,100),180),packet(tempo(120,95,100),240)];
   note('HP04','replace','Tempoactivatie vervangt zware progressieve tijd en korte openers; alleen bij bekende respons.');
 }else if(opening.startsWith('tt')){os=[];ss=[];note('HP04','review','TT: geen onbekende tempoactivatie of CX-openers overnemen; gecontroleerde opbouw.');}
 else if(opening==='fast'){os=os.slice(0,1);ss=ss.slice(0,2);note('HP04','adapt','Explosieve start: prioriteit korte aanzetten.');}
 else if(opening==='stopgo'){os=os.slice(0,2);ss=ss.slice(0,1);note('HP04','adapt','Stop & Go: prioriteit korte openers, één aanzet.');}
 else if(['heavy','mud'].includes(opening)&&okL&&!sensitive){os=[packet(long(),180)];ss=ss.slice(0,1);note('HP04','replace','Langere vertrouwde opener vervangt korte openers.');}
 else if(opening==='technical'&&c.cadence){os=os.slice(0,1);ss=ss.slice(0,1);p.push(block('M03',30,'5',65,75,'Souplesse: verhoog de cadans gecontroleerd.'));pre=Math.max(pre,90);}
 if(['heavy','mud'].includes(opening)&&c.torque){p.push(block('M08',30,'5–6',75,85,'Gecontroleerde pedaaldruk, natuurlijke cadans.'));}
 if(opening==='running'&&c.venue==='outdoor'&&c.techniqueTrusted){g=Math.max(300,g-120);p.unshift(block('M09',120,'3',null,null,'Rustig lopen op vertrouwd veilig terrein.','skill'));}
 if(opening==='fast'&&c.module==='start'&&c.venue==='outdoor'&&c.techniqueTrusted&&ss.length)ss[0]={...ss[0],b:{...ss[0].b,id:'M10',desc:'Vertrouwde gecontroleerde staande start.'}};
 if(cold&&c.recon!=='active'&&!light){g+=min(Math.max(3,c.coldExtra));note('HP05','extend','Koude: rustige opbouw verlengd, geen extra zware prikkel.');}
 if(c.recon==='active'){g=Math.max(300,g-180);note('HP05','shorten','Nog warm na verkenning: minder rustige opbouw, vertrouwde activering behouden.');}
 if(c.recon==='cooled'&&!cold&&!hot&&!light)g+=120;
 if(nervous){os=os.slice(0,1);ss=ss.slice(0,1);ts=ts.slice(0,1);note('HP06','adapt','Wedstrijdspanning: eenvoudiger routine; geen algemene activatieban.');}
 if(fade&&!sensitive){os=os.slice(0,1).map(z=>({...z,b:{...z.b,rpe:'7–8',lo:100,hi:115}}));ss=ss.slice(0,1).map(z=>({...z,b:{...z.b,rpe:'7–8'}}));ts=[];p=p.filter(b=>Number(b.rpe.split('–').at(-1))<=6);note('HP06','reduce','Snelle verzuring: minder en gecontroleerdere activatie met behoud van vertrouwde prikkels.');}
 if(sensitive){os=[];ss=[];ts=[];p=p.filter(b=>Number(b.rpe.split('–').at(-1))<=6);note('HP06','reduce','Verzuring of negatieve algemene reactie: geen zware openers; eerst evalueren.');}
 if(light){g=Math.min(g,480);p=[prog(120,'4',60,70),prog(120,'5',70,80)];os=[];ss=[];ts=[];pre=0;f=120;note('HP06','reduce','Vermoeidheid/zware verkenning: belasting sterk beperken.');}
 if(hot){const warmTempo=ts.length>0&&c.weather==='hot'&&!light&&!sensitive;g=Math.min(g,c.weather==='extremehot'?360:480);p=[prog(120,'4',60,70),prog(120,'5',70,80)];pre=60;f=120;ts=warmTempo?[packet(block('M07',120,'6',85,90,'Verkorte gecontroleerde tempoactivatie bij warmte.'),180)]:[];if(warmTempo){os=[];ss=[];}os=os.slice(0,1);ss=ss.slice(0,1);if(os.length&&ss.length){if(opening==='fast')os=[];else ss=[];}if(c.weather==='extremehot'){os=[];ss=[];}else{os=os.map(z=>({...z,b:{...z.b,rpe:'7–8',lo:100,hi:115}}));ss=ss.map(z=>({...z,b:{...z.b,rpe:'7–8'}}));}note('HP05','reduce','Warmte: minder totale belasting; hooguit één vertrouwde gecontroleerde prikkel, geen intensiteit bij extreme hitte.');}
 // Explicit after-responses use measured recovery before further efforts; no repeated dose inferred.
 const field=b=>({M04:'respSprint',M10:'respSprint',M05:'respShort',M06:'respLong',M07:'respTempo'})[b.id];
 let packets=[...ts,...os,...ss];for(let i=0;i<packets.length;i++){let z=packets[i],k=field(z.b);if(c[k]==='after'){packets=packets.filter((q,j)=>j<=i||field(q.b)!==k);if(i<packets.length-1)z.r=Math.max(z.r,min(c.knownRecovery[k]));}}
 let wait=Math.max(has(c,5,'B')||has(c,3,'B')?10:has(c,5,'C')||has(c,5,'D')?5:8,c.expected??0);
 const make=()=>[easy(g),...p,...(packets.length&&pre?[rest(pre)]:[]),...packets.flatMap(z=>[z.b,rest(z.r)]),{...rest(f),phase:'cooldown',protected:false}].filter(b=>b.sec>0);
 const timing=()=>{let w=wait;const bs=make();for(let i=0;i<bs.length;i++){let k=field(bs[i]);if(k&&c[k]==='after')w=Math.max(w,Math.ceil((min(c.knownRecovery[k])-sum(bs.slice(i+1)))/60));}return plan(c,bs,w);};
 const fits=()=> (!c.available||sum(make())<=min(c.available))&&timing().feasible;
 // Time compression: keep the complete activation dose as long as possible.
 // Bounds are provisional coaching parameters, not physiological thresholds.
 const originalG=g,originalP=p.map(b=>({...b})),originalF=f,originalPackets=packets.length;
 const gFloor=Math.min(g,Math.max(cold&&slow&&c.recon!=='active'?600:slow&&c.recon!=='active'?420:300,g-180));
 const progressiveFloor=Math.min(sum(p),Math.max(240,sum(p)-180));
 const individualFloor=b=>b.id==='M02'?Math.min(b.sec,60):b.sec;
 const fFloor=Math.min(f,60);
 const deficit=()=>Math.max(1,c.available?sum(make())-min(c.available):0,c.schedule?c.schedule.earliest-timing().start:0);
 const compress=()=>{
   // Restore thermal and progressive time after each reduction in activation dose.
   g=originalG;p=originalP.map(b=>({...b}));f=originalF;
   while(!fits()&&g>gFloor)g-=Math.min(60,g-gFloor,deficit());
   const trimProgressive=floor=>{
     while(!fits()&&sum(p)>floor){
       let candidates=p.filter(b=>b.sec>individualFloor(b)).sort((a,b)=>b.sec-a.sec);
       if(!candidates.length)break;
       const z=candidates[0];z.sec-=Math.min(60,z.sec-individualFloor(z),sum(p)-floor,deficit());
     }
   };
   trimProgressive(progressiveFloor);
   while(!fits()&&f>fFloor)f-=Math.min(60,f-fFloor,deficit());
   // One additional minute of progressive compression in a normal, adequately warmed slow-starter protocol,
   // before dropping a trusted effort. No extra compression in cold/heat or after a heavy recon.
   if(packets.length&&slow&&!cold&&!hot&&!light&&g>=420&&progressiveFloor>=420)trimProgressive(progressiveFloor-60);
 };
 compress();
 // Prefer removing a repeat over losing an entire activation type.
 while(!fits()&&packets.length>1){
   let ix=packets.findIndex((q,i)=>packets.slice(0,i).some(z=>z.b.id===q.b.id));
   if(ix<0)break;
   packets.splice(ix,1);compress();
 }
 while(!fits()&&packets.length>1){
   let ix=opening==='fast'?packets.findIndex(z=>z.b.id==='M05'||z.b.id==='M06'):packets.length-1;
   if(ix<0)ix=packets.length-1;
   packets.splice(ix,1);compress();
 }
 if(!fits()&&packets.length){packets=[];compress();}
 const changed=g!==originalG||sum(p)!==sum(originalP)||f!==originalF||packets.length!==originalPackets;
 if(!fits())return adaptOld({...input,experience:c.experience==='unknown'?'regular':c.experience,respShort:'negative',respSprint:'negative',respTempo:'negative',respLong:'negative'},'Beperkte tijd: conservatieve terugval; volledige high-performance voorbereiding past niet.');
 if(changed){const reductions=[];if(g<originalG)reductions.push(`${originalG-g} sec rustige opbouw minder`);if(sum(p)<sum(originalP))reductions.push(`${sum(originalP)-sum(p)} sec progressieve opbouw minder`);if(f<originalF)reductions.push(`${originalF-f} sec afsluitend uitrijden minder`);if(packets.length<originalPackets)reductions.push(`${originalPackets-packets.length} activatieblok(ken) vervallen nadat inkorten onvoldoende bleek`);note('HP07','shorten','Tijdgebrek: '+reductions.join('; ')+'. Herstel na en tussen resterende inspanningen behouden.');}
 if(!packets.length&&!light&&!sensitive&&!hot)note('HP08','review','Geen vertrouwde specifieke activatie beschikbaar; eerst in training beoordelen.');
 if(wait>=15||has(c,5,'C')||has(c,5,'D'))note('HP09','advice','Overgang: behoud warmte bij kou, zoek koeling bij hitte; geen extra zware prikkel enkel vanwege wachten.');
 const blocks=make(),t=timing();
 const result={version:VERSION,status:'concept',preparation:changed&&!packets.length?'limited':'full-concept',baseId,blocks,total:sum(blocks),modules:[...new Set([...blocks.map(b=>b.id),'M12'])],decisions,plan:t,selectedActivation:packets.map(z=>z.b.id).join('+')||null,routineStatus:c.routine?'review-required':'none',routineId:c.routine?.id??null,requiredRecoverySec:Math.max(0,...packets.map(z=>c[field(z.b)]==='after'?min(c.knownRecovery[field(z.b)]):z.r)),ftp:c.ftp,notice:'Coachingsconcept voor getrainde wedstrijdrenners; dosering eerst in training evalueren.'};
 result.variantId=VERSION+'-'+baseId+'-'+blocks.map(b=>`${b.id}:${b.sec}:${b.rpe}`).join('|');return result;
}
export function migrateProfile(old){return {...oldMigrate(old),engineVersion:VERSION};}
