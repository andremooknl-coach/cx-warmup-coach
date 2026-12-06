// Coach André WarmingUp 4.1 — prototype, NOT released for competition.
// All numerical thresholds are provisional coaching parameters, not validated physiology.
export const VERSION='4.1-engine-alpha.3';
const responses=['unknown','positive','after','negative','mixed'];
const enums={day:['normal','fresh','tired','verytired','ill'],recon:['light','active','heavy','cooled'],weather:['normal','cold','hot','extremehot','extremecold'],race:['normal','fast','climb','flow','stopgo','heavy','technical','tt_short','tt_long'],ageGroup:['unknown','U13','U15','U17','U19','U23','adult'],course:['normal','flow','climb','mud','stopgo','running','technical'],safe:['unknown','yes','no'],venue:['unknown','outdoor','rollers'],experience:['unknown','beginner','regular','experienced'],module:['none','running','remount','start']};
const defaults={day:'normal',recon:'light',weather:'normal',race:'normal',course:'normal',safe:'unknown',venue:'unknown',experience:'unknown',ageGroup:'unknown',module:'none'};
const fields=['respSprint','respShort','respLong','respTempo'];
const primaryIds=['M04','M05','M06','M07'];
const pairIds=['M07+M04','M05+M04'];
const approvedOpenings=['normal','fast','climb','flow','stopgo','heavy','technical','mud','running','tt_short','tt_long'];
// Only typed, bounded routine parameters are accepted. Never execute arbitrary imported blocks.
function parseRoutine(v){
 if(v==null)return null;
 if(typeof v!=='object'||Array.isArray(v)||v.confirmed!==true||typeof v.id!=='string'||!v.id.trim()||v.id.length>80||!approvedOpenings.includes(v.opening)||!['none',...primaryIds,...pairIds].includes(v.activation)||!Number.isInteger(v.easyMin)||v.easyMin<5||v.easyMin>16||!Number.isInteger(v.progressiveMin)||v.progressiveMin<4||v.progressiveMin>10||!Number.isInteger(v.finishMin)||v.finishMin<2||v.finishMin>5||!Number.isInteger(v.waitMin)||v.waitMin<5||v.waitMin>30||!['WU01','WU02','WU03','WU04','WU17'].includes(v.baseId))return false;
 if(v.doseSignature!==undefined&&(typeof v.doseSignature!=='string'||v.doseSignature.length>6000))return false;
 return {id:v.id,confirmed:true,baseId:v.baseId,opening:v.opening,activation:v.activation,easyMin:v.easyMin,progressiveMin:v.progressiveMin,finishMin:v.finishMin,waitMin:v.waitMin,doseSignature:v.doseSignature??null};
}
const validSec=n=>Number.isSafeInteger(n)&&n>=0;
const clamp=(n,min,max)=>Math.max(min,Math.min(max,n));
function number(v, fallback, min, max){if(v===null||v===undefined||v==='')return fallback;const n=Number(v);return Number.isFinite(n)&&n>=min&&n<=max?n:fallback;}
export function normalize(input={}){
 if(!input||typeof input!=='object'||Array.isArray(input))throw new TypeError('Ongeldige invoer');
 const c={...defaults}; const errors=[];
 for(const [k,allowed] of Object.entries(enums)){if(input[k]!==undefined){if(allowed.includes(input[k]))c[k]=input[k];else errors.push(k);}}
 c.a=Array.from({length:6},(_,i)=>{let a=input.a?.[i]??input.answers?.[i];return Array.isArray(a)?[...new Set(a.filter(v=>'ABCDE'.includes(v)&&typeof v==='string'&&v.length===1))].sort():[]});
 for(const k of fields){c[k]=responses.includes(input[k])?input[k]:'unknown';if(input[k]!==undefined&&!responses.includes(input[k]))errors.push(k);}
 c.knownRecovery=Object.fromEntries(fields.map(k=>[k,number(input.knownRecovery?.[k],null,1,30)]));
 c.available=number(input.available,0,0,120);c.expected=input.expected==='auto'||input.expected===undefined?null:number(input.expected,null,0,120);
 c.coldExtra=number(input.coldExtra,0,0,5);c.cadence=input.cadence==='yes';c.torque=input.torque==='yes';c.techniqueTrusted=input.techniqueTrusted===true;
 c.ftp=number(input.ftp,null,30,650);c.preferredEasyMin=number(input.preferredEasyMin,null,5,16);c.preferredProgressiveMin=number(input.preferredProgressiveMin,null,4,10);
 c.schedule=input.schedule??null;
 c.routine=parseRoutine(input.routine);if(c.routine===false)errors.push('routine');
 c.approvedRecipes=[]; if(input.approvedRecipes!==undefined){if(!Array.isArray(input.approvedRecipes)||input.approvedRecipes.some(x=>!['TT_2X2','CLIMB_2X2','FLOW_5MIN','CX_TEMPO_OPENER_SPRINT','CLIMB_2X2_SPRINT','FLOW_5MIN_SPRINT'].includes(x)))errors.push('approvedRecipes');else c.approvedRecipes=[...new Set(input.approvedRecipes)];}
 c.approvedPairs=[];
 if(input.approvedPairs!==undefined){if(!Array.isArray(input.approvedPairs)||input.approvedPairs.some(x=>!pairIds.includes(x)))errors.push('approvedPairs');else c.approvedPairs=[...new Set(input.approvedPairs)];}

 for(const k of ['available','coldExtra'])if(input[k]!==undefined&&number(input[k],null,0,k==='available'?120:5)===null)errors.push(k);
 if(input.expected!==undefined&&input.expected!=='auto'&&c.expected===null)errors.push('expected');
 if(c.schedule!==null){let s=c.schedule;if(!s||typeof s!=='object'||!validSec(s.race)||!validSec(s.earliest)||!validSec(s.transfer??0)||(s.call!=null&&(!validSec(s.call)||s.call>s.race))||s.earliest>s.race)errors.push('schedule');}
 return {c,errors};
}
const b=(id,sec,rpe,desc,lo=null,hi=null,kind='steady',extra={})=>({id,sec,rpe,desc,lo,hi,kind,ftp_semantics:lo===null?'none':'range',...extra});
const easy=(sec,id='M01',desc='Fiets rustig en soepel; ga pas verder als je voldoende warm bent.')=>b(id,sec,'2–3',desc,45,60);
const rest=sec=>b('M11',sec,'2','Fiets rustig; herstel volledig voor de volgende inspanning.',40,55,'recovery',{protected:true});
const progress=sec=>{if(sec<=0)return [];let first=Math.ceil(sec/2);return [b('M02',first,'4','Bouw geleidelijk op.',60,70),...(sec-first?[b('M02',sec-first,'5–6','Fiets actief met reserve; forceer niets.',70,85)]:[])];};
const lightProgress=sec=>sec>0?[b('M02',sec,'3–4','Fiets ontspannen, zonder zware benen te forceren.',55,65)]:[];
const sum=bs=>bs.reduce((s,b)=>s+b.sec,0);
export const doseSignature=(blocks,waitMin)=>JSON.stringify({blocks:blocks.map(b=>[b.id,b.sec,b.rpe,b.lo,b.hi,b.kind,b.desc]),waitMin});
const has=(c,i,v)=>c.a[i].includes(v);
const roundSec=min=>Math.round(min*60);
const mk=(id,field,blocks,recovery,totalRecovery,why)=>({id,field,blocks,recovery,totalRecovery,why});
function candidate(c,opening){
 const sprint=()=>mk('M04','respSprint',[b('M04',6,'7–8','Versnel kort en gecontroleerd, niet maximaal.',null,null,'acceleration')],120,300,'Korte aanzet voor een explosieve opening.');
 const tempo=(sec)=>mk('M07','respTempo',[b('M07',sec,'6–7','Rijd gecontroleerd tempo met reserve.',85,95)],180,480,'Gecontroleerde tempoactivatie; geen garantie op fysiologisch primingeffect.');
 if(c.module==='start'&&opening==='fast'&&c.venue==='outdoor'&&c.techniqueTrusted){let m=sprint();return {...m,id:'M10',blocks:[b('M10',6,'7–8','Oefen een vertrouwde staande start, gecontroleerd en niet maximaal.',null,null,'acceleration')],why:'Vertrouwde startoefening vervangt de korte aanzet.'};}
 if((c.module==='running'||c.module==='remount')&&c.venue==='outdoor'&&c.techniqueTrusted&&['normal','technical'].includes(opening))return mk('M09',null,[b('M09',120,'3','Oefen rustig '+(c.module==='running'?'lopen':'op- en afstappen')+' op een veilige plek.',null,null,'skill')],0,0,'Vertrouwde techniek vervangt rustige fietstijd.');
 switch(opening){
 case 'fast':return sprint();
 case 'climb':return tempo(180);
 case 'flow':return tempo(240); // controlled tempo, not assumed proven priming
 case 'tt_short':return tempo(120);
 case 'tt_long':return tempo(180);
 case 'stopgo':return mk('M05','respShort',[b('M05',15,'7–8','Korte stevige opener, met duidelijke reserve.',100,115)],165,300,'Een vertrouwde korte opener voor herhaalde versnellingen.');
 case 'heavy':case 'mud':return c.torque?mk('M08',null,[b('M08',30,'5–6','Zittend, gecontroleerde pedaaldruk bij natuurlijke cadans.',75,85)],90,0,'Vertrouwde pedaaldruk, zonder zware weerstand.'):mk('M06','respLong',[b('M06',30,'7–8','Stevige gecontroleerde opener, niet maximaal.',100,110)],180,480,'Vertrouwde langere opener voor een zware opening.');
 case 'technical':return c.cadence?mk('M03',null,[b('M03',30,'4–5','Verhoog de cadans soepel, zonder te forceren.',65,75)],60,0,'Vertrouwde souplesse voor technische passages.'):sprint();
 case 'running':return c.venue==='outdoor'&&c.techniqueTrusted?mk('M09',null,[b('M09',120,'3','Loop rustig op veilig terrein.',null,null,'skill')],0,0,'Vertrouwde loopactivatie vervangt fietstijd.'):null;
 default:return (has(c,2,'D')||(has(c,0,'A')&&has(c,1,'A')&&c.respSprint==='positive'))?sprint():mk('M05','respShort',[b('M05',15,'7–8','Vertrouwde korte opener voor de gebruikelijke intensieve veldritstart, met reserve.',100,115)],165,300,'Reguliere veldrit: één vertrouwde opener voor een intensieve start.');
 }
}
function byId(c,id){return candidate({...c,module:'none',torque:false},({M04:'fast',M05:'stopgo',M06:'heavy',M07:'climb'})[id]);}
function pair(c,id){
 if(!pairIds.includes(id)||c.experience!=='experienced'||!['U17','U19','U23','adult'].includes(c.ageGroup)||!c.approvedPairs.includes(id))return null;
 const [first,second]=id.split('+').map(x=>byId(c,x));
 // A pair is a single approved recipe. Do not mix individual after-responses into it.
 if(c[first.field]!=='positive'||c[second.field]!=='positive')return null;
 const inter=Math.max(first.recovery,240); // provisional coaching floor, not physiological validation
 const tail=Math.max(second.recovery,180);
 return {id,field:null,blocks:[...first.blocks,rest(inter),...second.blocks],recovery:tail,totalRecovery:Math.max(second.totalRecovery,first.totalRecovery-inter-sum(second.blocks)),why:'Expliciet vertrouwde combinatie: één primaire prikkel, volledig tussenherstel en één korte aanzet.',pair:true};
}
function plan(c,blocks,minimumWait){
 let wait=Math.max(minimumWait+(c.schedule?Math.ceil((c.schedule.transfer??0)/60):0),has(c,5,'B')||(has(c,3,'B')&&blocks.some(b=>['M04','M05','M06','M07','M10'].includes(b.id)))?10:has(c,5,'C')||has(c,5,'D')?5:8,c.expected??0);
 if(c.schedule===null)return {waitMin:wait,actualWaitSec:null,start:null,end:null,feasible:true};
 const {race,earliest,call=null,transfer=0}=c.schedule;
 let end=Math.min(race-Math.max(roundSec(wait),transfer),call===null?Infinity:call-transfer),start=end-sum(blocks);
 return {waitMin:wait,actualWaitSec:race-end,start,end,feasible:start>=earliest&&end>=earliest};
}
function blocked(reason,errors=[]){return {version:VERSION,status:'blocked',reason,errors,blocks:[],total:0,modules:[],decisions:[],plan:null};}
export function generate(input={}){
 const {c,errors}=normalize(input);if(errors.length)return blocked('Ongeldige invoer; controleer de gegevens.',errors);
 const decisions=[];const note=(id,action,why)=>decisions.push({id,action,why,evidence:'C'});
 const hot=['hot','extremehot'].includes(c.weather),cold=['cold','extremecold'].includes(c.weather),extreme=['extremehot','extremecold'].includes(c.weather);
 if(['ill','verytired'].includes(c.day)||c.safe==='no'||(extreme&&c.safe!=='yes'))return blocked('Geen wedstrijdadvies: beoordeel gezondheid en veilige omstandigheden met trainer en zo nodig arts.');
 if(c.a.some((x,i)=>i!==1&&x.length===0))return blocked('Vul de basisvragen in voordat een persoonlijk advies wordt samengesteld.');
 const novice=['unknown','beginner'].includes(c.experience)||['U13','U15'].includes(c.ageGroup),light=c.day==='tired'||c.recon==='heavy',sensitive=has(c,2,'B')||has(c,3,'C'),nervous=has(c,4,'C')||has(c,4,'E');
 const slow=has(c,0,'D')||has(c,2,'C'),moderate=has(c,0,'C');
 const baseId=novice?'WU17':slow?'WU04':moderate?'WU03':has(c,0,'A')?'WU01':'WU02';
 let routineStatus=c.routine?'not-applied':'none';
 const routine=c.routine?.baseId===baseId?c.routine:null;
 if(c.routine&&!routine)note('R01','skip','Routine hoort bij een ander basisprofiel; opnieuw beoordelen.');
 let general=slow?12:moderate?11:has(c,0,'A')?8:9,prog=slow?8:moderate?7:has(c,0,'A')?5:6;
 if(c.preferredEasyMin!==null)general=c.preferredEasyMin;if(c.preferredProgressiveMin!==null)prog=c.preferredProgressiveMin;
 if(routine){general=routine.easyMin;prog=routine.progressiveMin;note('R01','apply','Bevestigde persoonlijke opbouw als uitgangspunt.');}
 if(novice){general=Math.min(general,10);prog=Math.min(prog,5);}if(sensitive||nervous)prog=Math.min(prog,5);
 if(c.recon==='active'){general=Math.max(5,general-3);note('TR02','shorten','Nog warm na verkenning: minder rustige opbouw.');}
 if(cold&&c.recon!=='active'&&!light){general=Math.min(16,general+Math.max(3,c.coldExtra));note('TR07','extend','Koude: één rustige verlenging, geen stapeling.');}
 if(cold)note('M12','advice','Blijf droog en warm, zoek beschutting; lichte beweging alleen indien toegestaan.');
 if(hot){general=Math.min(general, c.weather==='extremehot'?6:7);prog=Math.min(prog,c.weather==='extremehot'?3:5);note('TR07','reduce','Warmte: minder actieve belasting, schaduw, ventilatie en koeling.');}
 if(light){general=Math.min(general,8);prog=Math.min(prog,4);note('TR07','reduce','Vermoeidheid of zware verkenning: geen intensieve activatie.');}
 if(nervous)note('TR08','advice','Houd de routine voorspelbaar; rustige ademhaling en focus op de start.');
 else if(has(c,4,'D'))note('TR08','advice','Gebruik een eenvoudige mentale focusroutine; voeg niet automatisch intensiteit toe.');
 if(has(c,2,'E'))note('TR08','advice','Wisselende startrespons: evalueer het gevoel bij vergelijkbare inspanningen.');
 if(has(c,5,'C')||has(c,5,'D'))note('M12','advice','Je koelt snel af: bescherm warmte tijdens de overgang.');
 if(c.recon==='cooled'){if(!hot&&!light&&!novice&&!cold)general=Math.min(16,general+2);note('TR02','advice','Afgekoeld: herstel eerst warmte; geen automatische extra intensiteit.');}
 let opening=c.race==='normal'?({mud:'mud',running:'running'}[c.course]||c.course):c.race;
 if(c.race!=='normal'&&c.course!=='normal'&&c.course!==c.race)note('TR05','skip','Secundair parcourskenmerk stapelt geen extra activatie.');
 let m=candidate(c,opening);
 const allowed=m=>!m?.field||c[m.field]==='positive'||(c[m.field]==='after'&&c.knownRecovery[m.field]!==null);
 // Choose a lower-load familiar alternative, never a new heavy prikkel.
 if(m&&!allowed(m)&&['normal','fast','stopgo','heavy','mud','climb','flow','technical','running'].includes(opening)&&c.respSprint==='positive'&&m.id!=='M04'&&m.id!=='M10'){
  m=byId(c,'M04');note('TR04','adapt','Primaire prikkel niet vertrouwd; één vertrouwde korte aanzet als lichtere optie.');
 }
 if(opening==='tt_short'&&c.experience==='experienced'&&['U17','U19','U23','adult'].includes(c.ageGroup)&&c.approvedRecipes.includes('TT_2X2')&&c.respTempo==='positive'&&c.weather==='normal'&&c.recon==='light'){
  const one=candidate(c,'tt_short');m={id:'TT_2X2',field:'respTempo',blocks:[...one.blocks,rest(180),...one.blocks.map(b=>({...b}))],recovery:240,totalRecovery:600,why:'Expliciet vertrouwde TT-combinatie: 2 × 2 minuten gecontroleerd tempo, drie minuten rustig ertussen.',recipe:true};
 }

 const routineContext=!!routine&&routine.opening===opening&&c.weather==='normal'&&['normal','fresh'].includes(c.day)&&c.recon==='light'&&!novice&&!sensitive&&!nervous&&c.module==='none';
 const routineWait=routineContext?routine.waitMin:0;
 let exactRoutine=false;
 if(routineContext){
  // The explicitly confirmed recipe is tried first; current negative/unknown response can veto it.
  const a=routine.activation;
  const intended=a==='none'?null:pairIds.includes(a)?pair(c,a):a===m?.id?m:byId(c,a);
  const quietSignature=doseSignature([easy(roundSec(routine.easyMin)),...progress(roundSec(routine.progressiveMin)),rest(roundSec(routine.finishMin))],routine.waitMin);
  const compatible=(a==='none'&&(!m||routine.doseSignature===quietSignature))||a===m?.id||(a==='M07+M04'&&opening==='climb')||(a==='M05+M04'&&['normal','stopgo'].includes(opening));
  if(compatible&&(a==='none'||intended)){m=intended;exactRoutine=true;routineStatus='candidate';}
  else {routineStatus='adapted';note('R01','skip','Bevestigde combinatie momenteel niet toegestaan; gebruik contextadvies.');}
 }else if(routine){routineStatus='adapted';note('R01','adapt','Dagcontext wijkt af van de vertrouwde routine; pas alleen de noodzakelijke onderdelen aan.');}
 // Only context-matched, separately approved recipes. A routine can explicitly prefer a single prikkel.
 if(!routineContext&&m&&['normal','cold'].includes(c.weather)&&c.recon==='light'&&c.module==='none'){
  const id=m.id==='M07'&&opening==='climb'?'M07+M04':m.id==='M05'&&['stopgo','normal'].includes(opening)?'M05+M04':null;
  if(id){const approved=pair(c,id);if(approved)m=approved;}
 }

 if(!m&&opening!=='normal')note('TR03','skip','Geen vertrouwde specifieke module beschikbaar; behoud gecontroleerde basis.');
 if(c.module!=='none'&&(!m||!['M09','M10'].includes(m.id)))note('M09','skip','Extra oefening niet ingepland: veiligheid, vertrouwdheid of prioriteit.');
 if(m&&(novice||light||hot||sensitive||nervous)){note('TR07','skip','Specifieke module vervalt door ervaring, dagvorm, warmte of gevoeligheid.');m=null;}
 if(m?.id==='M09'&&general<7){note('TR06','skip','Onvoldoende rustige fietstijd om techniek veilig te vervangen.');m=null;}
 if(m?.field){const v=c[m.field];if(v!=='positive'&&!(v==='after'&&c.knownRecovery[m.field]!==null)){note('TR04','skip','Geen bevestigde positieve respons of voldoende bekende hersteltijd voor '+m.id+'.');m=null;}}
 let finish=exactRoutine?roundSec(routine.finishMin):['M05','M06'].includes(m?.id)?180:120;let budget=c.available?roundSec(c.available):Infinity;
 const baseWait=plan(c,[],routineWait).waitMin;
 if(c.schedule){const {race,earliest,call=null,transfer=0}=c.schedule;budget=Math.min(budget,Math.min(race-Math.max(roundSec(baseWait),transfer),call===null?Infinity:call-transfer)-earliest);}
 if(budget<300)return blocked('Onvoldoende tijd voor een passende voorbereiding; overleg met je trainer.');
 let gs=roundSec(general),ps=roundSec(prog);const lightMode=light||hot||novice||sensitive||nervous;
 const make=()=>{let p=ps, g=gs;const mb=m?sum(m.blocks)+m.recovery:0;if(m?.id==='M09')g-=Math.min(Math.max(0,g-300),mb);else if(m&&!exactRoutine&&['M03','M08','M07'].includes(m.id))p-=Math.min(Math.max(0,p-300),m.id==='M07'?120:60);return [easy(g),...(lightMode?lightProgress(p):progress(p)),...(m?[...m.blocks,...(m.recovery?[rest(m.recovery)]:[])]:[]),rest(finish)].filter(x=>x.sec>0);};
 let blocks=make(),limited=false;
 const minWait=()=>Math.max(routineWait,m?Math.max(0,Math.ceil((Math.max(m.totalRecovery,roundSec(c[m.field]==='after'?c.knownRecovery[m.field]??0:0))-m.recovery-finish)/60)):0);
 if(m&&(sum(blocks)>budget||!plan(c,blocks,minWait()).feasible)){
  if(m.pair||m.recipe){const first=m.recipe?candidate(c,'tt_short'):byId(c,m.id.split('+')[0]);note('TR06','adapt','Combinatie past niet; probeer alleen de primaire prikkel.');m=first;exactRoutine=false;blocks=make();}
  if(m&&(sum(blocks)>budget||!plan(c,blocks,minWait()).feasible)&&!exactRoutine&&!m.pair&&!m.recipe){
   // A small time deficit may be resolved without cutting the thermal phase or the prescribed recovery.
   const oldPs=ps, oldBlocks=blocks;const maxTrim=Math.min(60,Math.max(0,ps-420));
   if(maxTrim>0){ps-=maxTrim;blocks=make();if(sum(blocks)<=budget&&plan(c,blocks,minWait()).feasible)note('TR06','shorten','Maximaal één minuut progressieve opbouw ingekort, rustige opbouw en herstel behouden.');else{ps=oldPs;blocks=oldBlocks;}}
  }
  if(m&&(sum(blocks)>budget||!plan(c,blocks,minWait()).feasible)){note('TR06','skip','Specifieke module vervalt wegens tijd of herstelplanning.');m=null;blocks=make();}
 }
 if(sum(blocks)>budget){exactRoutine=false;let target=budget-finish;ps=Math.min(ps,Math.max(0,target-gs));gs=Math.min(gs,target-ps);if(gs<300||ps<240){ps=0;gs=Math.min(gs,target);limited=true;note('TR06','limit','Alleen beperkte rustige voorbereiding; geen volledige warming-up.');}note('TR06','shorten','Beschikbare tijd begrenst de opbouw; geen intensivering ter compensatie.');blocks=make();}
 if(routineContext){const matched=(routine.activation==='none'?m===null:m?.id===routine.activation);routineStatus=exactRoutine&&matched&&gs===roundSec(routine.easyMin)&&ps===roundSec(routine.progressiveMin)?'template-matched':'adapted';note('R01',routineStatus,routineStatus==='template-matched'?'Opgeslagen moduleconfiguratie gevolgd; exacte historische blokken zijn niet opgeslagen.':'Routine aangepast door actuele beperkingen of activatierespons.');}
 if(!m&&!light&&!hot&&!novice&&!sensitive&&!nervous&&['normal','fast','climb','flow','stopgo','heavy','tt_short','tt_long'].includes(opening))note('TR03','review','Geen passende vertrouwde specifieke prikkel. Bespreek en test een passende activatie in training; geen uitspraak over optimale wedstrijdgereedheid.');
 if(m&&m.id==='M07')note('TR04','advice','Tempo op gevoel met reserve; FTP is indicatief en bewijst geen primingeffect.');
 if(m){note('TR03','apply',m.why);if(c[m.field]==='after')note('M11','apply','Bevestigde individuele herstelbehoefte toegepast.');}
 const timing=plan(c,blocks,minWait());
 if(routineStatus==='template-matched'&&routine.doseSignature){const match=routine.doseSignature===doseSignature(blocks,timing.actualWaitSec===null?timing.waitMin:timing.actualWaitSec/60);routineStatus=match?'dose-matched':'adapted';note('R01',routineStatus,match?'De geregistreerde dosis en overgangstijd komen exact overeen.':'De geregistreerde dosis of overgangstijd wijkt af; opnieuw beoordelen.');}
 if(timing.waitMin>=15||(timing.actualWaitSec??0)>=900)note('M12','advice',hot?'Lange overgang: blijf koel en zoek schaduw.':'Lange overgang: behoud warmte en beweeg licht indien toegestaan; plan indien mogelijk dichter op de start, geen zware heractivatie. Bij langer uitstel opnieuw beoordelen.');if(!timing.feasible||sum(blocks)>budget)return blocked('Geen haalbare planning met voldoende voorbereiding en overgangstijd.');
 const result={version:VERSION,status:'concept',preparation:limited?'limited':'full-concept',baseId,blocks,total:sum(blocks),modules:[...new Set([...blocks.map(b=>b.id),'M12'])],decisions,plan:timing,selectedActivation:m?.id??null,routineStatus,routineId:routine?.id??null,requiredRecoverySec:m?Math.max(m.totalRecovery,roundSec(c[m.field]==='after'?c.knownRecovery[m.field]??0:0)):0,ftp:c.ftp,notice:'Concept voor gecontroleerde trainingsevaluatie; geen gevalideerd wedstrijdadvies. Stop bij klachten of ongebruikelijke vermoeidheid.'};
 result.variantId=VERSION+'-'+baseId+'-'+blocks.map(b=>`${b.id}:${b.sec}:${b.rpe}`).join('|');return result;
}
export function watts(block,ftp){return block.lo===null||!number(ftp,null,30,650)?null:[Math.round(block.lo*ftp/100),Math.round(block.hi*ftp/100)];}
// Historical IDs, tested flags and original feedback are preserved; never infer familiarity.
export function migrateProfile(old){if(!old||typeof old!=='object')throw new TypeError('Ongeldig profiel');return {...old,activation:{...(old.activation??{}),respShort:old.activation?.respShort??'unknown',ageGroup:old.activation?.ageGroup??'unknown',approvedRecipes:old.activation?.approvedRecipes??[],knownRecovery:old.activation?.knownRecovery??{},techniqueTrusted:old.activation?.techniqueTrusted===true,routine:old.activation?.routine??null,approvedPairs:old.activation?.approvedPairs??[]},engineVersion:VERSION};}
