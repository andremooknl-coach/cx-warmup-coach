// Warm-up Coach 6.0 Alpha 1. Classification only; not a dose generator.
export const VERSION='6.0-alpha.1';
export const FAMILIES={
 CX_BASE:{name:'Veldrit – reguliere start',primary:'short',secondary:['sprint'],reference:['WU01–WU07','WU21']},
 CX_FAST:{name:'Veldrit – explosieve start',primary:'sprint',secondary:['short'],reference:['WU05','WU15']},
 CX_TECH:{name:'Veldrit – technisch / veel versnellingen',primary:'short',secondary:['sprint','cadence'],reference:['WU25','WU30']},
 CX_HEAVY:{name:'Veldrit – zware weerstand',primary:'short',secondary:['torque'],reference:['WU24','WU31']},
 CX_TEMPO:{name:'Veldrit – klim of gelijkmatig tempo',primary:'tempo',secondary:['short'],reference:['WU23','WU28','WU29']},
 CRIT_SPEED:{name:'Criterium – snelle start',primary:'short',secondary:['sprint'],reference:['WU15','WU24'],candidate:'WU34'},
 CRIT_STOPGO:{name:'Criterium – herhaald versnellen',primary:'short',secondary:['sprint','cadence'],reference:['WU30'],candidate:'WU35'},
 ROAD_EASY:{name:'Weg – rustige openingsfase',primary:'easy',secondary:[],reference:['WU08','WU20'],candidate:'WU36'},
 ROAD_FAST:{name:'Weg – direct hoge belasting',primary:'tempo',secondary:['short'],reference:['WU23','WU27'],candidate:'WU37'},
 CROSSWIND:{name:'Weg – vroeg waaiergevaar',primary:'tempo',secondary:['short','sprint'],reference:['WU23','WU26'],candidate:'WU38'},
 TT_SHORT:{name:'Tijdrit – kort',primary:'tempo',secondary:['short'],reference:['WU22','WU27'],candidate:'WU39'},
 TT_LONG:{name:'Tijdrit – lang',primary:'tempo',secondary:[],reference:['WU27','WU29'],candidate:'WU40'},
 CLIMB_SHORT:{name:'Klimwedstrijd – kort',primary:'tempo',secondary:['short'],reference:['WU22','WU28'],candidate:'WU41'},
 CLIMB_LONG:{name:'Klimwedstrijd – lang',primary:'tempo',secondary:[],reference:['WU27','WU29'],candidate:'WU42'},
};
const enums={discipline:['cx','crit','loop','road','tt','climb'],startFormat:['unknown','individual','mass'],opening:['unknown','easy','fast','explosive','repeated','steady','climb','heavy','technical','running'],wind:['unknown','calm','head','tail','cross','variable'],exposure:['unknown','sheltered','open'],echelon:['unknown','unlikely','likely'],neutral:['unknown','none','short','medium','long'],neutralEffort:['unknown','easy','active'],day:['normal','fresh','tired','verytired','ill'],weather:['normal','cold','hot','extremecold','extremehot'],heatLoad:['unknown','moderate','high'],safe:['unknown','yes','no'],prior:['none','light','active','heavy','cooled'],experience:['unknown','beginner','regular','experienced'],age:['unknown','U13','U15','U17','U19','U23','adult'],tempo:['unknown','positive','after','negative','mixed'],short:['unknown','positive','after','negative','mixed'],sprint:['unknown','positive','after','negative','mixed'],fade:['unknown','yes','no'],slow:['unknown','yes','no'],wet:['unknown','yes','no']};
const defaults={discipline:'cx',startFormat:'unknown',opening:'unknown',wind:'unknown',exposure:'unknown',echelon:'unknown',neutral:'unknown',neutralEffort:'unknown',day:'normal',weather:'normal',heatLoad:'unknown',safe:'unknown',prior:'none',experience:'unknown',age:'unknown',tempo:'unknown',short:'unknown',sprint:'unknown',fade:'unknown',slow:'unknown',wet:'unknown',duration:null,available:null,wait:null,hardAfter:null};
const labels={easy:'Rustige opbouw',tempo:'Gecontroleerd langer tempo',short:'Korte stevige inspanning',sprint:'Gecontroleerde acceleratie',cadence:'Souplesse',torque:'Kracht op vertrouwd verzet'};
const road=d=>['loop','road','crit'].includes(d);
export function classify(raw={}){
 const c={...defaults,...raw};let invalid=[];
 for(const [k,v] of Object.entries(enums))if(!v.includes(c[k]))invalid.push(k);
 for(const [k,max] of [['duration',600],['available',120],['wait',120],['hardAfter',120]])if(c[k]!==null&&(!Number.isFinite(c[k])||c[k]<0||c[k]>max||(k==='duration'&&c[k]===0)))invalid.push(k);
 if(invalid.length)return {version:VERSION,status:'invalid',errors:invalid};
 // Sanitize hidden or irrelevant fields. Opening is after the neutral start.
 if(!road(c.discipline)){c.echelon='unknown';c.exposure='unknown';c.neutral='none';c.neutralEffort='unknown';}
 if(c.discipline!=='climb')c.startFormat='unknown';
 if(c.neutral==='none')c.neutralEffort='unknown';
 if(c.weather!=='hot')c.heatLoad='unknown';
 let reasons=[],review=[],constraints=[],priority=[];const add=(a,x)=>{if(!a.includes(x))a.push(x)};
 if(c.day==='ill'||c.day==='verytired'||c.safe==='no'||(['extremehot','extremecold'].includes(c.weather)&&c.safe!=='yes'))return {version:VERSION,status:'blocked',reason:'Geen advies: beoordeel eerst met je trainer of opwarmen en starten verantwoord zijn.',classification:null,primary:null,secondary:[],constraints:['veiligheid'],review:[]};
 let f;const o=c.opening,early=c.hardAfter===null||c.hardAfter<=10;
 const risk=road(c.discipline)&&c.echelon==='likely'&&early; // explicit race expectation, not inferred from wind alone
 if(c.discipline==='climb'&&c.startFormat==='mass'&&c.hardAfter!==null&&c.hardAfter>10){f='ROAD_EASY';reasons.push('De eerste zware inspanning ligt pas na een rustige aanloop. Bereid de start voor, niet alvast de volledige klim.');}
 else if(c.discipline==='tt'||c.discipline==='climb'){
   const cut=c.discipline==='tt'?20:10;
   if(c.duration===null){review.push('Geef de verwachte wedstrijdduur op; korte en lange inspanningen vragen een andere dosering.');f=c.discipline==='tt'?'TT_LONG':'CLIMB_LONG';}
   else f=(c.discipline==='tt'?'TT_':'CLIMB_')+(c.duration<=cut?'SHORT':'LONG');
   reasons.push('De verwachte wedstrijdduur bepaalt de basis; tempo blijft onderdeel van de voorbereiding.');
   if(o==='climb'||o==='explosive'||o==='repeated'||o==='technical')review.push('Afwijkende start: stem de opbouw af op de eerste inspanning, zonder automatisch extra zware blokken toe te voegen.');
 }else if(c.discipline==='cx'){
   f=({explosive:'CX_FAST',technical:'CX_TECH',running:'CX_TECH',repeated:'CX_TECH',heavy:'CX_HEAVY',climb:'CX_TEMPO',steady:'CX_TEMPO',fast:'CX_BASE',easy:'CX_BASE',unknown:'CX_BASE'})[o];
   if(o==='unknown')review.push('Onbekende veldritstart: gebruik de reguliere veldrit als uitgangspunt.');
 }else if(risk){f='CROSSWIND';reasons.push('Vroeg waaiergevaar vraagt voorbereiding op langdurig hoog vermogen en gaten dichten.');}
 else if(c.discipline==='crit'){
   f=['technical','repeated'].includes(o)?'CRIT_STOPGO':o==='climb'||o==='steady'?'ROAD_FAST':'CRIT_SPEED';
   if(o==='easy'&&c.hardAfter!==null&&c.hardAfter>10)f='ROAD_EASY';
 }else{
   if(o==='easy' || (c.hardAfter!==null&&c.hardAfter>10))f='ROAD_EASY';
   else {f='ROAD_FAST';if(o==='unknown')review.push('Openingsfase onbekend: beheerste voorbereiding op mogelijk vroege koers, niet maximaal activeren.');}
 }
 if(risk&&['climb','repeated','technical'].includes(o))review.push('Gecombineerde openingsbelasting: behoud de belangrijkste voorbereiding en stem de aanvullende prikkel af; geen extra sets stapelen.');
 if(road(c.discipline)&&c.wind==='cross'&&c.exposure!=='sheltered'&&c.echelon==='unknown')review.push('Zijwind: bepaal of op open wegen direct waaiers worden verwacht. Wind alleen bepaalt de warming-up niet.');
 if(road(c.discipline)&&c.echelon==='likely'&&!early)reasons.push('Waaiergevaar wordt later verwacht; geen vroege waaierwarming-up uitsluitend daarom.');
 if(c.neutral==='unknown'&&road(c.discipline))review.push('Controleer of en hoe lang de start wordt geneutraliseerd.');
 if(c.neutral!=='none'&&c.neutral!=='unknown'){
   add(constraints,'neutralisatie: plan tot daadwerkelijke zware inspanning');
   if(c.neutral==='long'||c.neutral==='medium')review.push('Langere neutralisatie: gebruik de inrijtijd als voorbereiding als het tempo dat toelaat. Geen zware prikkels tijdens neutralisatie voorschrijven.');
   if(c.neutralEffort==='unknown')review.push('Tempo tijdens neutralisatie onbekend; tel dit niet automatisch als volwaardige opwarming.');
 }
 const family=FAMILIES[f];let primary=family.primary,secondary=[...family.secondary];
 if(c.discipline==='climb'&&f!=='ROAD_EASY'){if(c.startFormat==='unknown')review.push('Is de klimwedstrijd individueel of een massastart?');if(c.startFormat==='mass'&&['explosive','repeated','fast'].includes(o))add(secondary,'short');if(c.hardAfter!==null&&c.hardAfter>10)review.push('De klim begint pas later: stem de voorbereiding af op de aanloop, zonder een extra set voor de klim toe te voegen.');}
 reasons.push('Basis: '+family.name+'.');
 if(c.fade==='yes'){add(constraints,'snelle verzuring: beheers intensiteit en verleng zo nodig herstel');reasons.push('Snelle verzuring bij de start is geen reden om gecontroleerd tempo te schrappen.');}
 if(c.slow==='yes')add(constraints,'langzamer op gang: bescherm rustige opbouw');
 // Unknown normal response is not a veto. Known bad response applies only to its own type.
 let handling={};for(const k of ['tempo','short','sprint']){
   handling[k]=({unknown:'beheerste basis, geen onbewezen zware combinatie',positive:'normale dosis; uitbreiding alleen met bekende ervaring',after:'herstelbehoefte bevestigen; geen zware combinatie',negative:'vermijd deze prikkel; lichte vervanging beoordelen',mixed:'voorzichtige dosis; geen zware combinatie'})[c[k]];
 }
 if(primary!=='easy'&&c[primary]==='negative'){const old=primary;primary='easy';secondary=[];add(review,'Primaire prikkel '+labels[old].toLowerCase()+' wordt niet goed verdragen. Gebruik een lichtere voorbereiding en bespreek een alternatief met je trainer.');add(constraints,'negatieve reactie: geen automatische zware vervanging');}
 secondary=secondary.filter(k=>c[k]!=='negative');
 if(c.experience==='beginner'||['U13','U15'].includes(c.age)){add(constraints,'jeugd/beginner: eenvoudige opbouw, geen zware priming als standaard');secondary=[];if(primary==='sprint'||primary==='short'){primary='easy';add(review,'Geen zware startprikkel als standaard bij jonge of beginnende renners.');}}
 if(c.experience==='unknown')add(review,'Trainingsregelmaat onbekend: bevestig niveau voordat de dosering wordt uitgebreid.');
 if(c.day==='tired'||c.prior==='heavy'){primary='easy';secondary=[];add(constraints,'vermoeidheid of zware voorafgaande inspanning: lichte voorbereiding');}
 if(c.weather==='extremehot'||(c.weather==='hot'&&c.heatLoad!=='moderate')){primary='easy';secondary=[];add(constraints,'hoge of onbekende warmtebelasting: sterk beperken en koel blijven');}
 else if(c.weather==='hot'){secondary=[];add(constraints,'matige warmtebelasting: verkort en doseer beheerste voorbereiding');}
 if(['cold','extremecold'].includes(c.weather)||c.wet==='yes'){add(constraints,'kou/nat: beschutting, droge lagen en warmtebehoud');}
 if(c.prior==='active')add(constraints,'al warm: minder rustige opbouw indien passend');
 if(c.prior==='cooled')add(constraints,'afgekoeld: opnieuw rustig op temperatuur komen');
 if(c.wait!==null&&c.wait>=15)add(constraints,'lange wachttijd: plan dichter bij inspanning indien mogelijk; geen automatische zware heractivatie');
 if(c.available===0){primary=null;secondary=[];add(review,'Geen actieve opwarmtijd beschikbaar; geen blokken voorschrijven.');}
 else if(c.available!==null&&c.available<10){primary='easy';secondary=[];add(constraints,'zeer beperkte tijd: geen volledige voorbereiding claimen');}
 else if(c.available!==null&&c.available<20)add(constraints,'beperkte tijd: bescherm rustige opbouw en herstel; dosering nog te bepalen');
 if(c.available===null)add(review,'Vul beschikbare actieve opwarmtijd in voordat blokken worden berekend.');
 if(primary)priority.push(labels[primary]);
 return {version:VERSION,status:c.available===0?'no-time':'classified',classification:f,name:family.name,candidate:family.candidate??null,references:family.reference,primary,primaryLabel:primary?labels[primary]:null,secondary,secondaryLabels:secondary.map(k=>labels[k]),handling,reasons,constraints,review,priority,notice:'Alpha 1: doelclassificatie, geen trainingsschema. Aanvullende prikkels zijn kandidaten, geen stapelbare opdrachten.'};
}
