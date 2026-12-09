import {classify,FAMILIES} from './classifier.mjs';
import {Warmup41} from './legacy501.mjs';
export const ENGINE_VERSION='6.0-alpha.4.1';
// All numerical parameters are provisional coaching defaults, not physiological minima.
const B=(sec,rpe,lo,hi,desc,phase,effort=null)=>({sec,rpe:String(rpe),lo,hi,desc,phase,effort,kind:effort==='sprint'?'acceleration':phase==='recovery'?'recovery':'steady'});
const easy=(sec,desc='Fiets rustig en soepel.',phase='warm')=>B(sec,'2–3',45,60,desc,phase);
const rest=sec=>B(sec,2,40,55,'Fiets rustig en herstel.','recovery');
const prog=(sec,rpe,lo,hi)=>B(sec,rpe,lo,hi,'Verhoog het tempo geleidelijk.','build');
const tempo=(sec,lo,hi,recovery=120)=>({type:'tempo',block:B(sec,hi>=95?'6–7':'6',lo,hi,'Rijd gelijkmatig en houd reserve.','effort','tempo'),recovery});
const short=(sec=20,lo=100,hi=115,recovery=100)=>({type:'short',block:B(sec,hi>110?'8':'7–8',lo,hi,'Rijd kort en stevig, niet maximaal.','effort','short'),recovery});
const long=(sec=30,lo=100,hi=110,recovery=180)=>({type:'long',block:B(sec,'7–8',lo,hi,'Rijd langer stevig, gecontroleerd en met reserve.','effort','long'),recovery});
const RECIPE_IDS=['TT_2X2','CLIMB_2X2','CLIMB_2X2_SPRINT','FLOW_5MIN','FLOW_5MIN_SPRINT','CX_TEMPO_OPENER_SPRINT'];
const sprint=(sec=6,recovery=114)=>({type:'sprint',block:B(sec,'8–9',null,null,'Versnel krachtig en gecontroleerd, niet maximaal.','effort','sprint'),recovery});
const cadence=()=>({type:'cadence',block:B(30,'4–5',65,75,'Trap 30 seconden soepel en snel, bijvoorbeeld 100–120 rpm.','effort','cadence'),recovery:30});
const torque=()=>({type:'torque',block:B(30,'5–6',75,85,'Trap stevig op een iets zwaarder, vertrouwd verzet.','effort','torque'),recovery:60});
const sum=bs=>bs.reduce((s,b)=>s+b.sec,0);
const maxR=b=>Math.max(...String(b.rpe).split(/[–-]/).map(Number));
const clone=x=>JSON.parse(JSON.stringify(x));
// primary packets and optional packets are mutually budgeted; no additive scenario sets.
const template=(warm,build,packets,finish=120)=>({warm:60*warm,build:build.map(([m,r,l,h])=>prog(m*60,r,l,h)),packets:packets.map(([p,priority])=>({...p,priority})),finish});
const build=[[3,4,60,70],[2,5,70,80]];
const P=1,S=2,T=3;
export const TEMPLATES={
 CX_BASE:()=>template(10,build,[[short(),P],[sprint(),S]]),
 CX_FAST:()=>template(9,build,[[short(20,100,115),S],[sprint(),P],[sprint(),S]]),
 CX_TECH:()=>template(9,build,[[short(),P],[sprint(),S],[cadence(),T]]),
 CX_HEAVY:()=>template(10,build,[[short(20,100,110,120),P],[short(20,100,110),S],[torque(),T]]),
 CX_TEMPO:()=>template(10,build,[[tempo(180,85,95),P],[short(),S]]),
 CRIT_SPEED:()=>template(10,build,[[short(),P],[short(),S],[sprint(),S]]),
 CRIT_STOPGO:()=>template(9,[[3,4,60,70],[3,5,75,85]],[[short(20,100,115,100),P],[short(20,100,115,100),S],[sprint(),S],[sprint(),T]]),
 ROAD_EASY:()=>template(8,build,[]),
 ROAD_FAST:()=>template(10,build,[[tempo(180,85,95),P],[short(),S]]),
 CROSSWIND:()=>template(10,build,[[tempo(180,85,95),P],[short(),S],[short(),S],[sprint(),T]]),
 TT_SHORT:()=>template(10,[[4,4,60,70],[3,5,75,85]],[[tempo(120,90,100,180),P],[tempo(120,90,100,180),P],[short(20,105,115,100),S]],60),
 TT_LONG:()=>template(10,[[3,4,65,75],[2,5,75,85]],[[tempo(180,85,90),P],[tempo(180,90,95,0),P]],120),
 CLIMB_SHORT:()=>template(10,[[3,4,65,75],[3,5,75,85]],[[tempo(180,85,95,180),P],[tempo(120,90,100,120),P],[short(20,100,110,100),S]]),
 CLIMB_LONG:()=>template(10,[[4,4,65,75],[3,5,75,85]],[[tempo(300,85,92,60),P]],120)
};
// Import preserves the original profile separately; no storage writes and no invented experience.
export const RIDER_TYPES=['sprinter','puncher','climber','tt','allround','unknown'];
export const QUICK_STARTS=['fast','normal','slow','unknown'];
export const quickReady=raw=>RIDER_TYPES.includes(raw?.riderType)&&QUICK_STARTS.includes(raw?.quickStart)&&['U13','U15','U17','U19','U23','adult'].includes(raw?.ageGroup)&&['beginner','regular','experienced'].includes(raw?.experience);
export function adaptProfile(raw){
 if(!raw||typeof raw!=='object')throw Error('Geen geldig profiel.');
 const a=raw.a??raw.answers, act=raw.activation??raw;
 const limits=[4,5,5,5,5,5];
 if(!Array.isArray(a)||a.length!==6||a.some((x,i)=>!Array.isArray(x)||(!x.length&&!quickReady(raw))||x.some(v=>typeof v!=='string'||v.length!==1||'ABCDE'.indexOf(v)<0||'ABCDE'.indexOf(v)>=limits[i])))throw Error('Het profiel moet zes geldige, beantwoorde basisvragen bevatten.');
 const has=(i,v)=>a[i].includes(v);const resp=k=>['unknown','positive','after','negative','mixed'].includes(act[k])?act[k]:'unknown';
 return {riderType:RIDER_TYPES.includes(raw.riderType)?raw.riderType:'unknown',quickStart:raw.quickStart??'',approvedRecipes:RECIPE_IDS.filter(k=>(Array.isArray(act.approvedRecipes)&&act.approvedRecipes.includes(k))||act['recipe_'+k]==='yes'),a:clone(a),ftp:raw.ftp===''||raw.ftp==null?null:Number(raw.ftp),age:act.ageGroup??'unknown',experience:act.experience??'unknown',tempo:resp('respTempo'),short:resp('respShort'),long:resp('respLong'),sprint:resp('respSprint'),fade:has(2,'B')?'yes':'no',slow:has(0,'C')||has(0,'D')||has(2,'C')||!a[0].length&&raw.quickStart==='slow'?'yes':'no',cadence:act.cadence==='yes'?'yes':'unknown',torque:act.torque==='yes'?'yes':'unknown',trustRun:act.trustRun==='yes'?'yes':'unknown',trustStart:act.trustStart==='yes'?'yes':'unknown',knownRecovery:Object.fromEntries(['tempo','short','long','sprint'].map(k=>[k,act.knownRecovery?.['resp'+k[0].toUpperCase()+k.slice(1)]??act['recovery_resp'+k[0].toUpperCase()+k.slice(1)]??null]).map(([k,v])=>[k,v==null?null:Number(v)])),waitPreference:has(5,'B')||has(3,'B')?10:has(5,'C')||has(5,'D')||!a[5].length?5:8,generalPositive:has(3,'A')&&!has(3,'B')&&!has(3,'C')&&!has(3,'E'),generalNegative:has(3,'C'),original:clone(raw)};
}
const profileDefaults={approvedRecipes:[],trustRun:'unknown',trustStart:'unknown',venue:'unknown',technique:'none',experience:'unknown',age:'unknown',tempo:'unknown',short:'unknown',sprint:'unknown',long:'unknown',fade:'no',slow:'no',cadence:'unknown',torque:'unknown',knownRecovery:{},ftp:null,waitPreference:5,generalPositive:false,generalNegative:false};
const timeVal=(v,max)=>v==null||Number.isInteger(v)&&v>=0&&v<=max;
function clockValue(v){if(v==null||v==='')return null;if(!/^([01]\d|2[0-3]):[0-5]\d$/.test(v))return NaN;let [h,m]=v.split(':').map(Number);return h*3600+m*60;}
export function generate(raw={}){
 const c={...profileDefaults,...raw};let changes=[],review=[],recipeId=null;
 const stop=(status,reason,cls=null)=>({version:ENGINE_VERSION,status,reason,classification:cls?.classification??null,blocks:[],total:0,changes,review});
 if(!['unknown','outdoor','rollers'].includes(c.venue)||!['none','start','running'].includes(c.technique)||!Array.isArray(c.approvedRecipes)||c.approvedRecipes.some(k=>!RECIPE_IDS.includes(k))||!['unknown','positive','after','negative','mixed'].includes(c.long)||!timeVal(c.available,120)||!timeVal(c.wait,120)||!timeVal(c.neutralMin,120)||!timeVal(c.hardAfter,120)||!timeVal(c.transferMin,30)||!timeVal(c.waitPreference,120)||c.ftp!=null&&(!Number.isFinite(c.ftp)||c.ftp<30||c.ftp>650)||Object.values(c.knownRecovery??{}).some(v=>v!=null&&(!Number.isInteger(v)||v<1||v>30)))return stop('invalid','Controleer de minuten, FTP en hersteltijden.');
 let start=clockValue(c.startTime),earliest=clockValue(c.earliestTime);if(Number.isNaN(start)||Number.isNaN(earliest)||earliest!==null&&start===null)return stop('invalid','Controleer de starttijd en vroegste begintijd.');
 const massRoad=['crit','loop','road'].includes(c.discipline)||c.discipline==='climb'&&c.startFormat==='mass';
 const neutral=massRoad?(c.neutralMin??(c.neutral==='none'?0:null)):0;
 const ne=neutral===null?'unknown':neutral===0?'none':neutral<5?'short':neutral<=10?'medium':'long';
 // Select dominant opening from multiple traits. Later heavy phase never overrides an explicitly easy start.
 const features=Array.isArray(c.features)?c.features:[];if(c.features!=null&&!Array.isArray(c.features)||features.some(k=>!['easy','fast','explosive','repeated','steady','climb','heavy','technical','running'].includes(k)))return stop('invalid','Onbekend openingskenmerk.');
 const opening=(c.hardAfter??0)>10&&c.opening==='easy'?'easy':c.opening==='unknown'||!c.opening?(['climb','steady','heavy','repeated','technical','running','explosive','fast','easy'].find(k=>features.includes(k))??'unknown'):c.opening;
 const cls=classify({...c,opening,neutral:ne,available:null});if(cls.status==='blocked'||cls.status==='invalid')return stop(cls.status,cls.reason??'Controleer de wedstrijdgegevens.',cls);
 review.push(...cls.review.filter(x=>!x.includes('beschikbare actieve')&&!x.includes('geneutraliseerd')));
 if(['tt','climb'].includes(c.discipline)&&c.duration!=null&&c.hardAfter!=null&&c.hardAfter>=c.duration)return stop('invalid','De eerste zware inspanning kan niet na het einde van de wedstrijd liggen.',cls);
 if(['tt','climb'].includes(c.discipline)&&c.duration==null)return stop('needs-input','Vul eerst de verwachte wedstrijdduur in.',cls);
 if(c.available==null&&(start==null||earliest==null))return stop('needs-input','Vul beschikbare minuten of een starttijd en vroegste begintijd in.',cls);
 if((c.wait??0)>=15||(c.waitPreference??0)>=15||(c.transferMin??0)>=15)review.push('Lange wachttijd: plan dichter bij vertrek als dat kan; houd warmte vast bij koel weer en blijf koel bij hitte. Geen automatische extra zware prikkel.');
 if(neutral===null)review.push('Duur van de neutralisatie is onbekend; er is geen opwarmtijd voor in mindering gebracht.');
 const delay=(neutral??0)+(c.hardAfter??0), activeDelay=(c.neutralEffort==='active'?(neutral??0):0)+(c.hardAfter??0),wait=Math.max(c.wait??0,c.waitPreference??5,c.transferMin??0);
 const hot=['hot','extremehot'].includes(c.weather),cold=['cold','extremecold'].includes(c.weather),young=c.experience==='beginner'||['U13','U15'].includes(c.age),untrained=c.experience==='unknown',tired=c.day==='tired'||c.prior==='heavy';
 let target=cls.primary,t=TEMPLATES[cls.classification](),warm=t.warm,build=clone(t.build),packets=clone(t.packets),finish=t.finish;
 const initialType=FAMILIES[cls.classification].primary;
 const availableCap=w=>Math.min(c.available==null?Infinity:c.available*60,start!=null&&earliest!=null?Math.max(0,start-w*60-earliest):Infinity);
 if(availableCap(wait)<=0)return stop('no-time','Geen actieve opwarmtijd beschikbaar.',cls);
 // Reuse the production baseline verbatim for known, uncomplicated CX starts only. New safety and time gates precede reuse.
 const legacyAllowed=cls.classification==='CX_BASE'&&['normal','fresh',undefined].includes(c.day)&&(!c.weather||c.weather==='normal')&&!['active','heavy','cooled'].includes(c.prior)&&c.wet!=='yes'&&!young&&!untrained&&!c.generalNegative&&c.generalPositive&&c.fade!=='yes'&&['unknown','positive'].includes(c.short)&&['unknown','positive'].includes(c.sprint)&&['unknown','positive'].includes(c.tempo)&&wait<=10&&c.a?.every(x=>x.length)&&(c.hardAfter??0)<=10&&availableCap(wait)>=20*60;
 if(legacyAllowed){let w=wait;for(let i=0;i<2;i++){let budget=Math.floor(availableCap(w)/60);if(budget<20)break;let r=Warmup41.generate({a:c.a,ftp:c.ftp,ageGroup:c.age,experience:c.experience,respShort:c.short,respSprint:c.sprint,respLong:c.long,respTempo:c.tempo,day:c.day??'normal',weather:'normal',race:'normal',recon:'light',expected:w,available:budget});if(r.status==='blocked'||!r.blocks.some(b=>['M04','M05'].includes(b.id)))break;w=Math.max(w,r.plan.waitMin);if(r.total>availableCap(w))continue;let end=start==null?null:start-w*60,begin=end==null?null:end-r.total;if(begin!=null&&(begin<0||earliest!=null&&begin<earliest))break;return {...r,version:ENGINE_VERSION,classification:cls.classification,name:cls.name,source:'5.01 baseline',status:'concept',primary:target,reference:r.baseId,primaryKept:r.blocks.some(b=>b.id==='M05'),limited:r.preparation==='limited'||!r.blocks.some(b=>b.id==='M05'),changes:['Vertrouwde reguliere veldritbasis uit 5.01 behouden.',...r.decisions.filter(d=>d.action==='shorten').map(d=>d.why)],review,plan:{...r.plan,waitMin:w,neutralMin:0,hardAfterMin:c.hardAfter??null,toHardMin:c.hardAfter==null?null:w+c.hardAfter,neutralKnown:true,begin,end,startTime:start},blocks:r.blocks.map(b=>({...b,effort:({M04:'sprint',M05:'short',M06:'long',M07:'tempo'})[b.id]??null,phase:({M01:'warm',M02:'build',M11:'recovery'})[b.id]??'effort'}))};}}
 // Within one family, choose no more than its packet budget. Secondary features choose a slot, not extra sets.
 if(cls.classification==='CLIMB_LONG'&&c.startFormat==='mass'&&['fast','explosive','repeated'].includes(opening)&&cls.secondary.includes('short')){packets.push({...short(15,100,110,90),priority:S});changes.push('Bij de harde massastart is één korte opener mogelijk.');}
 if((features.includes('technical')||features.includes('repeated')||['technical','repeated'].includes(opening))&&['TT_SHORT','TT_LONG','CLIMB_SHORT','CLIMB_LONG','ROAD_FAST','CX_TEMPO','CROSSWIND'].includes(cls.classification)){review.push('Technische opening: geen extra zware set bovenop het tempowerk.');if(['ROAD_FAST','CX_TEMPO'].includes(cls.classification)&&c.sprint==='positive'&&c.short!=='negative'){let i=packets.findIndex(p=>p.type==='short'&&p.priority>P);if(i>=0){packets[i]={...sprint(6,114),priority:S};cls.secondary.push('sprint');changes.push('Een korte opener wordt vervangen door één vertrouwde versnelling voor de technische start.');}}}
 // A sustained flowing CX opening differs from the direct uphill surge: longer, steadier tempo.
 if(cls.classification==='CX_TEMPO'&&opening==='steady'){let i=packets.findIndex(p=>p.type==='tempo');if(i>=0)packets[i]={...tempo(240,85,92,120),priority:P};}
 // A technical short TT can swap its secondary opener for a familiar acceleration.
 if(cls.classification==='TT_SHORT'&&['explosive','technical','repeated'].includes(opening)&&c.sprint==='positive'&&!young&&!untrained&&!hot&&!tired&&target==='tempo'&&cls.secondary.includes('short')){let i=packets.findIndex(p=>p.type==='short'&&p.priority>P);if(i>=0){packets[i]={...sprint(),priority:S};cls.secondary.push('sprint');changes.push('De korte opener wordt vervangen door een vertrouwde versnelling voor de explosieve of technische start.');}}
 // A known cadence drill is an alternative to the last optional acceleration, not an extra effort.
 if(cls.classification==='CRIT_STOPGO'&&c.cadence==='yes'&&c.sprint!=='positive'&&target==='short'&&cls.secondary.includes('cadence')){let i=packets.findIndex(p=>p.type==='sprint'&&p.priority===T);if(i>=0){packets[i]={...cadence(),priority:T};}}
 // The 30–60 second response has its own field and its own recovery. Swap a slot, never add a set.
 if(cls.classification==='CX_HEAVY'&&target==='short'&&['positive','after'].includes(c.long)&&!young&&!untrained&&!hot&&!tired&&!c.generalNegative&&c.fade!=='yes'&&(c.long!=='after'||c.knownRecovery?.long)){
  const i=packets.findIndex(p=>p.type==='short'&&p.priority===P);if(i>=0){packets[i]={...long(30,100,110,180),priority:P};cls.secondary.push('long');changes.push('Een korte opener wordt vervangen door een vertrouwde langere opener van 30 seconden.');}
 }
 // An approved combination is a replacement for the family dose, not an extra set.
 const recipeOK=c.experience==='experienced'&&['U17','U19','U23','adult'].includes(c.age)&&c.tempo==='positive'&&!hot&&!cold&&!tired&&!c.generalNegative&&c.fade!=='yes'&&!['active','cooled'].includes(c.prior)&&c.wet!=='yes'&&delay<15&&wait<=10&&!c.a?.[4]?.some(v=>['C','E'].includes(v));
 if(recipeOK&&target==='tempo'){
  const approved=id=>c.approvedRecipes.includes(id), sprintOK=c.sprint==='positive', shortOK=c.short==='positive';
  let replacement=null;
  if(cls.classification==='TT_SHORT'&&approved('TT_2X2')){recipeId='TT_2X2';replacement=[[tempo(120,95,100,180),P],[tempo(120,95,100,240),P]];}
  if(cls.classification==='CX_TEMPO'&&opening==='climb'){
   if(approved('CLIMB_2X2_SPRINT')&&sprintOK||approved('CLIMB_2X2')){recipeId=approved('CLIMB_2X2_SPRINT')&&sprintOK?'CLIMB_2X2_SPRINT':'CLIMB_2X2';replacement=[[tempo(120,95,100,180),P],[tempo(120,95,100,240),P]];if(recipeId.endsWith('_SPRINT'))replacement.push([sprint(),S]);}
   else if(approved('CX_TEMPO_OPENER_SPRINT')&&sprintOK&&shortOK&&c.a&&(['WU04','WU06'].includes(Warmup41.generate({a:c.a,experience:c.experience,ageGroup:c.age,available:40}).baseId))){recipeId='CX_TEMPO_OPENER_SPRINT';replacement=[[tempo(180,90,100,240),P],[short(20,115,135,120),S],[sprint(),S]];}
  }
  if(cls.classification==='CX_TEMPO'&&opening==='steady'&&(approved('FLOW_5MIN')||approved('FLOW_5MIN_SPRINT')&&sprintOK)){recipeId=approved('FLOW_5MIN_SPRINT')&&sprintOK?'FLOW_5MIN_SPRINT':'FLOW_5MIN';replacement=[[tempo(300,85,95,240),P]];if(recipeId.endsWith('_SPRINT'))replacement.push([sprint(),S]);}
  if(replacement){packets=replacement.map(([p,priority])=>({...p,priority}));cls.secondary=[...new Set(packets.filter(p=>p.priority>P).map(p=>p.type))];changes.push('De eerder geteste combinatie vervangt de standaardactivatie; geen extra set.');}
 }
 if(c.approvedRecipes.length&&!recipeId)review.push('Opgeslagen combinaties gelden alleen bij de passende wedstrijdstart, positieve reacties en voldoende herstel. Vandaag gebruiken we de gewone basis.');
 if(c.slow==='yes'){warm+=120;changes.push('Je komt langzaam op gang: twee minuten extra rustige opbouw.');}else if((c.a?.[0]?.includes('A')||!c.a?.[0]?.length&&c.quickStart==='fast')&&!cold){warm=Math.max(360,warm-120);changes.push('Je komt snel op gang: twee minuten minder rustige opbouw.');}
 if(c.prior==='active'&&!cold){warm=Math.max(300,warm-180);changes.push('Je bent al warm: kortere rustige opbouw.');}
 if(cold||c.prior==='cooled'){warm+=180;changes.push('Neem extra tijd om op temperatuur te komen; blijf droog en beschut.');}
 if(c.wet==='yes'&&!cold)changes.push('Regen: blijf droog en houd warmte vast zonder extra zware blokken.');
 if(hot){warm=Math.max(300,warm-240);build=build.map(b=>({...b,sec:Math.max(60,b.sec-60)}));finish=60;changes.push('Bij warmte beperken we de warmteproductie en zoek je een koele plek.');}
 if(massRoad&&neutral!==null&&neutral>=5&&c.neutralEffort==='active'&&!cold){warm=Math.max(300,warm-120);changes.push('Een actieve neutralisatie helpt je warm te blijven; twee minuten minder rustige opbouw vooraf.');}
 const degraded=target==='easy'&&initialType!=='easy';
 if(tired||hot&&c.heatLoad!=='moderate'||c.weather==='extremehot'){packets=[];warm=Math.min(warm,hot?360:600);build=[prog(120,4,60,70)];finish=60;changes.push('We kiezen vandaag een lichte voorbereiding, zonder zware wedstrijdprikkels.');}
 else if(degraded){packets=[];build=build.map(b=>({...b,rpe:String(Math.min(5,maxR(b))),hi:Math.min(b.hi,80),lo:Math.min(b.lo,70)}));changes.push('De primaire prikkel past niet bij je reactie of ervaring. We behouden een rustige en geleidelijke opbouw, zonder zware vervanging.');}
 else {
  packets=packets.filter(p=>p.type===target||cls.secondary.includes(p.type));
  packets=packets.filter(p=>!['cadence','torque'].includes(p.type)||c[p.type]==='yes');
  if(young||untrained){packets=packets.filter(p=>p.type==='tempo').slice(0,1);changes.push('Eenvoudige opbouw bij jonge, beginnende of onbekend getrainde renners.');}
  if(hot||activeDelay>=15){packets=packets.filter(p=>p.type===target).slice(0,1);if(activeDelay>=15)changes.push('De eerste zware inspanning ligt later na actieve inrijtijd: minder activering vooraf.');}if(delay>=15&&activeDelay<15)review.push('Lange overgang bij rustig of onbekend neutralisatietempo: plan zo dicht mogelijk op vertrek en blijf warm; het tempo telt niet als gegarandeerde voorbereiding.');
  if(!recipeId&&!young&&!untrained&&!hot&&!cold&&!tired&&!c.generalNegative&&c.fade!=='yes'&&activeDelay<15&&c.a?.[4]?.every(v=>!['C','E'].includes(v))!==false){
   if((c.riderType==='tt'&&cls.classification==='TT_LONG'||c.riderType==='climber'&&['CX_TEMPO','ROAD_FAST'].includes(cls.classification)&&opening==='climb')&&['unknown','positive'].includes(c.tempo)){
    const p=packets.find(p=>p.type==='tempo'&&p.priority===P&&p.block.sec<=240);if(p){p.block.sec+=60;changes.push('Jouw rennertype geeft een voorlopige voorkeur voor één minuut extra gecontroleerd tempo; geen extra blok.');}
   }else if(c.riderType==='sprinter'&&cls.secondary.includes('sprint')&&['unknown','positive'].includes(c.sprint)&&['unknown','positive'].includes(c.short)){
    const a=packets.find(p=>p.type==='sprint'&&p.priority>P),b=packets.find(p=>p.type==='short'&&p.priority>P);if(a&&b&&a.priority>b.priority){[a.priority,b.priority]=[b.priority,a.priority];changes.push('Bij beperkte tijd krijgt een bestaande aanvullende acceleratie voorrang boven een aanvullende opener.');}
    else if(!a&&b&&packets.some(p=>p.type==='sprint')){b.priority=T;changes.push('De aanvullende opener krijgt lagere prioriteit; de wedstrijdspecifieke startscherpte blijft leidend.');}
   }else if(c.riderType==='puncher'&&(target==='short'||cls.secondary.includes('short'))&&['unknown','positive'].includes(c.long)&&['unknown','positive'].includes(c.short)){
    const i=packets.findIndex(p=>p.type==='short'&&p.priority>P);if(i>=0){packets[i]={...long(30,95,105,180),priority:packets[i].priority};cls.secondary.push('long');changes.push('Een aanvullende korte opener wordt vervangen door een beheerste opener van 30 seconden; je reactie hierop is nog apart te toetsen.');}
   }
  }
  const nervous=c.a?.[4]?.some(v=>['C','E'].includes(v));if(nervous){packets=packets.filter(p=>p.priority===P).slice(0,1);changes.push('Je wedstrijdspanning kost energie: houd de voorbereiding eenvoudig en behoud één primaire prikkel als die past.');}
  const count={};
  packets=packets.flatMap(p=>{let response=c[p.type]??'unknown';if(response==='negative')return [];if(c.generalNegative&&['short','sprint','long'].includes(p.type)&&response==='unknown'){review.push('Je algemene reactie op korte intensieve inspanningen is ongunstig. Zonder bevestigde specifieke reactie voegen we deze prikkel niet toe.');return [];}
   if(response==='after'&&!c.knownRecovery?.[p.type]){review.push('Vul de benodigde hersteltijd voor '+p.type+' in; die inspanning is nu niet ingepland.');return [];}
   count[p.type]=(count[p.type]??0)+1;
   // Unknown tempo is ordinary controlled preparation. Other unknown responses get a smaller single dose, not zero.
   if(p.type!=='tempo'&&['unknown','mixed','after'].includes(response)&&count[p.type]>1&&!(response==='unknown'&&c.generalPositive&&!c.generalNegative&&p.type==='short'&&count[p.type]<=2))return [];
   if(p.type==='tempo'){
    let hi=p.block.hi,lo=p.block.lo;
    if(c.fade==='yes'||response==='unknown'||response==='mixed'||response==='after')hi=Math.min(hi,95);
    if(response==='mixed'||young||untrained||hot){hi=Math.min(hi,90);lo=Math.min(lo,80);p.block.sec=Math.min(p.block.sec,180);}
    if(c.fade==='yes')p.recovery=Math.max(p.recovery,120);
    p.block.lo=Math.min(lo,hi-5);p.block.hi=hi;p.block.rpe=hi>=95?'6–7':'5–6';
   }else if(p.type==='short'&&(['unknown','mixed','after'].includes(response)||c.fade==='yes')){p.block.sec=Math.min(p.block.sec,20);p.block.lo=95;p.block.hi=response==='mixed'||c.fade==='yes'?105:110;p.block.rpe='7–8';p.recovery=Math.max(p.recovery,100);}
   else if(p.type==='long'&&response==='after'){p.block.lo=95;p.block.hi=105;p.block.rpe='7–8';}
   else if(p.type==='sprint'&&(response!=='positive'||c.fade==='yes')){p.block.sec=5;p.block.rpe='8';p.recovery=Math.max(p.recovery,115);}
   if(c.generalNegative&&['short','sprint'].includes(p.type)){p.block.rpe=p.type==='sprint'?'7':'7';if(p.type==='short'){p.block.lo=90;p.block.hi=100;}p.recovery=Math.max(p.recovery,120);}
   p.baseRecovery=p.recovery;if(response==='after')p.recovery=Math.max(p.recovery,c.knownRecovery[p.type]*60);
   return [p];});
  if(c.fade==='yes')changes.push('Je verzuurt snel bij de start: gecontroleerde intensiteit en voldoende herstel, zonder tempo automatisch te schrappen.');
  if(c.tempo==='unknown'&&target==='tempo')changes.push('Je temporeactie is nog onbekend. We gebruiken gecontroleerd tempo met reserve, geen zware priming.');
 }
 // Existing optional CX technique drills: explicit request and familiarity, never inferred from race type.
 const techniqueOK=c.discipline==='cx'&&c.venue==='outdoor'&&!young&&!untrained&&!hot&&!cold&&!tired&&!degraded&&c.wet!=='yes'&&c.fade!=='yes'&&availableCap(wait)>=20*60;
 if(techniqueOK&&opening==='running'&&c.technique==='running'&&c.trustRun==='yes'&&warm>=480){warm-=120;build.unshift({...B(120,'3',null,null,'Loop twee minuten rustig op vertrouwd, veilig terrein.','build','run'),kind:'skill'});changes.push('Twee minuten vertrouwd rustig lopen vervangen twee minuten fietsen.');}
 else if(techniqueOK&&opening==='explosive'&&c.technique==='start'&&c.trustStart==='yes'&&c.sprint==='positive'&&packets.some(p=>p.type==='sprint')){let p=packets.find(p=>p.type==='sprint');p.block.desc='Oefen een vertrouwde, gecontroleerde staande start. Niet maximaal.';changes.push('Eén vertrouwde staande start vervangt een geplande acceleratie.');}
 else if(c.discipline==='cx'&&c.technique!=='none'&&['running','explosive'].includes(opening))review.push('De extra techniekoefening is niet ingepland: controleer vertrouwdheid, veilige buitenruimte, omstandigheden en tijd.');
 // Distinguish active recovery, idle wait and neutral ride. Known recovery is protected inside the workout;
 // never rely on neutralisation to meet it. Last recovery may be provided by the finish + guaranteed wait.
 const make=()=>{let bs=[easy(warm),...build];if(packets.length&&packets[0].type!=='tempo')bs.push(rest(60));packets.forEach((p,i)=>{bs.push({...p.block,priority:p.priority});let rec=p.recovery;if(i===packets.length-1){const req=c[p.type]==='after'? (c.knownRecovery[p.type]??0)*60:0;rec=Math.max(0,(p.baseRecovery??rec)-finish,req-finish-wait*60);}if(rec>0)bs.push(rest(rec));});if(finish>0)bs.push(rest(finish));return bs.filter(b=>b.sec>0);};
 const recipeSignature=recipeId?JSON.stringify(packets.map(p=>[p.type,p.block.sec,p.block.lo,p.block.hi,p.recovery])):null;
 if(build.some(b=>b.effort==='run')&&sum(make())>availableCap(wait)){build=build.filter(b=>b.effort!=='run');warm+=120;changes.push('De extra loopoefening vervalt door tijdgebrek; de fietswarming-up blijft leidend.');}
 const originalWarm=warm,originalBuild=clone(build);let bs=make(),originalTotal=sum(bs),cap=availableCap(wait),minWarm=Math.min(warm,cold||c.slow==='yes'?480:360),minBuild=Math.min(sum(build),Math.max(120,build.length*60));
 // Remove excess thermal and progression minutes, then optional packets. Do not cut recovery to make a plan fit.
 if(sum(bs)>cap){let cut=Math.min(warm-minWarm,Math.ceil((sum(bs)-cap)/60)*60);if(cut>0){warm-=cut;bs=make();}}
 if(sum(bs)>cap){for(let i=build.length-1;i>=0&&sum(bs)>cap;i--){let spare=Math.min(Math.max(0,build[i].sec-60),Math.max(0,sum(build)-minBuild));let cut=Math.min(spare,Math.ceil((sum(bs)-cap)/60)*60);build[i].sec-=cut;bs=make();}}
 if(sum(bs)>cap&&finish>60){finish=60;bs=make();} // make() rebalances protected recovery
 while(sum(bs)>cap&&packets.some(p=>p.priority>P)){let worst=Math.max(...packets.map(p=>p.priority));let i=packets.map(p=>p.priority).lastIndexOf(worst);let [removed]=packets.splice(i,1);changes.push('Een aanvullende '+removed.type+'-prikkel vervalt door tijdgebrek.');bs=make();}
 while(sum(bs)>cap&&packets.filter(p=>p.priority===P).length>1){let i=packets.map(p=>p.priority).lastIndexOf(P);packets.splice(i,1);changes.push('Eén primaire herhaling vervalt; de belangrijkste inspanning blijft.');bs=make();}
 if(sum(bs)>cap&&packets.length===1&&packets[0].type==='tempo'&&packets[0].block.sec>120){packets[0].block.sec=120;changes.push('Het resterende tempoblok is beperkt tot twee minuten.');bs=make();}
 if(sum(bs)<=cap&&packets.length&&sum(bs)<originalTotal){let room=Math.floor((cap-sum(bs))/60)*60;let add=Math.min(room,originalWarm-warm);if(add>0){warm+=add;bs=make();}room=Math.floor((cap-sum(bs))/60)*60;for(let i=0;i<build.length&&room>0;i++){let add=Math.min(room,originalBuild[i].sec-build[i].sec);if(add>0){build[i].sec+=add;room-=add;}}bs=make();}
 if(sum(bs)>cap||cap<600){packets=[];finish=cap>=180?60:0;warm=Math.min(cap-finish,Math.max(0,cap-180));build=cap>=360?[prog(120,4,60,70)]:[];warm=Math.max(0,Math.min(warm,cap-sum(build)-finish));if(!build.length)warm=cap-finish;bs=make();changes.push('Te weinig tijd voor een volledige wedstrijdspecifieke warming-up; alleen lichte voorbereiding.');}
 if(warm<originalWarm)changes.push(`${(originalWarm-warm)/60} min minder rustige opbouw dan zonder tijdgebrek.`);if(sum(build)<sum(originalBuild))changes.push('De progressieve opbouw is ingekort.');
 const recipeStatus=recipeId?(recipeSignature===JSON.stringify(packets.map(p=>[p.type,p.block.sec,p.block.lo,p.block.hi,p.recovery]))?'activation-retained':'adapted'):'none';if(recipeStatus==='adapted')review.push('De geteste combinatie is aangepast door de beschikbare tijd. Dit is niet dezelfde combinatie als in training.');
 const total=sum(bs),primaryKept=initialType==='easy'||packets.some(p=>p.type===initialType||cls.classification==='CX_HEAVY'&&p.type==='long'),limited=degraded||!primaryKept||total<originalTotal||(activeDelay>=15&&initialType!=='easy')||cap<600||young||untrained||hot||tired;
 if(total>cap||total<=0)return stop('invalid','Geen haalbare planning.',cls);
 const end=start==null?null:start-wait*60,begin=end==null?null:end-total;
 if(start!=null&&(begin<0||earliest!=null&&begin<earliest))return stop('no-time','De warming-up past niet vóór de opgegeven starttijd.',cls);
 return {version:ENGINE_VERSION,status:'concept',classification:cls.classification,name:cls.name,source:'Alpha 3',recipeId,recipeStatus,reference:cls.candidate??cls.references[0],primary:target,blocks:bs,total,originalTotal,limited,primaryKept,changes,review,reasons:[...cls.reasons.filter(x=>!x.startsWith('Basis:')),({CX_BASE:'Een veldrit vraagt een goede opbouw en voorbereiding op de hoge belasting na het startschot.',CX_FAST:'Je moet meteen kunnen versnellen zonder je benen vóór de start leeg te rijden.',CX_TECH:'Veel bochten vragen herhaalde korte inspanningen en gecontroleerd versnellen.',CX_HEAVY:'Zware weerstand vraagt een beheerste voorbereiding op stevig trappen.',CX_TEMPO:'De eerste langere inspanning vraagt een gecontroleerd tempoblok.',CRIT_SPEED:'In een snel criterium moet je direct kunnen reageren op tempowisselingen.',CRIT_STOPGO:'Bij veel bochten moet je snel herhaald kunnen versnellen.',ROAD_EASY:'De wedstrijd begint rustig. Je hoeft vóór de start geen zware inspanningen te doen.',ROAD_FAST:'Je verwacht vroeg een hoge belasting. Daarom bereiden we je voor op langer tempo en korte versnellingen.',CROSSWIND:'Waaiers vragen vroeg hoog vermogen en het kunnen dichten van gaten.',TT_SHORT:'Een korte tijdrit vraagt snel een hoog, gelijkmatig vermogen.',TT_LONG:'Voor een langere tijdrit bereiden we je voor op aanhoudend hoog tempo, niet op een reeks sprints.',CLIMB_SHORT:'Voor een korte klim moet je snel een stevig aeroob vermogen kunnen leveren.',CLIMB_LONG:'Een lange klim vraagt een beheerst, gelijkmatig wedstrijdritme.'})[cls.classification]],plan:{waitMin:wait,neutralMin:neutral,hardAfterMin:c.hardAfter??null,toHardMin:neutral!==null&&c.hardAfter!=null?wait+neutral+c.hardAfter:null,neutralKnown:neutral!==null,startTime:start,end,begin},notice:'Trainingsvoorstel. Test nieuwe inspanningen eerst in training. RPE is leidend.'};
}
export function watts(b,ftp){return b.lo==null||!Number.isFinite(ftp)||ftp<30||ftp>650?null:[Math.round(b.lo*ftp/100),Math.round(b.hi*ftp/100)];}
