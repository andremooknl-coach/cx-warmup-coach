// UI-independent field visibility / mapping proposal for 4.1. No DOM or storage.
// A hidden field may still be a saved profile property. Do not erase it on navigation.
const trained=['regular','experienced'];
const fields=['respSprint','respShort','respLong','respTempo'];
const q=(id,label,group,extra={})=>({id,label,group,...extra});
export function step4Fields(profile={}){
 const a=profile.activation??profile;
 const list=[q('ageGroup','Leeftijdscategorie','core'),q('experience','Wedstrijdervaring en trainingsregelmaat','core')];
 if(!trained.includes(a.experience)||['U13','U15'].includes(a.ageGroup))return list;
 for(const [id,label] of [['respSprint','Reactie op 5–10 seconden'],['respShort','Reactie op 10–20 seconden'],['respLong','Reactie op 30–60 seconden'],['respTempo','Reactie op 2–5 minuten']]){
  list.push(q(id,label,'core'));
  if(a[id]==='after')list.push(q(`knownRecovery.${id}`,'Hoeveel minuten herstel heb je nodig?','conditional',{min:1,max:30}));
 }
 list.push(q('cadence','Vertrouwd met hogere cadans','advanced'),q('torque','Vertrouwd met gecontroleerde pedaaldruk','advanced'),q('techniqueTrusted','Vertrouwd met de gekozen technische oefening','advanced'));
 if(a.experience==='experienced'&&['U17','U19','U23','adult'].includes(a.ageGroup)){
  if(a.respTempo==='positive'){list.push(q('approvedRecipes.CLIMB_2X2','2 × 2 min klimtempo met 3 min tussenherstel en 4 min naherstel vertrouwd','advanced'),q('approvedRecipes.FLOW_5MIN','5 min gecontroleerd tempo met 4 min herstel vertrouwd','advanced'));if(a.respSprint==='positive')list.push(q('approvedRecipes.CLIMB_2X2_SPRINT','2 × 2 min klimtempo + korte aanzet; volledige combinatie en herstel getest','advanced'),q('approvedRecipes.FLOW_5MIN_SPRINT','5 min gecontroleerd tempo + korte aanzet; volledige combinatie en herstel getest','advanced'));if(a.respShort==='positive'&&a.respSprint==='positive')list.push(q('approvedRecipes.CX_TEMPO_OPENER_SPRINT','3 min tempo + 20 sec opener + 6 sec aanzet; volledige combinatie en herstel getest','advanced'));} if(a.respTempo==='positive')list.push(q('approvedRecipes.TT_2X2','Twee blokken van 2 min gecontroleerd tempo met 3 min rustig herstel vertrouwd','advanced'));
  if(a.respTempo==='positive'&&a.respSprint==='positive')list.push(q('approvedPairs.M07+M04','Tempo + korte aanzet samen in training goed verdragen','advanced'));
  if(a.respShort==='positive'&&a.respSprint==='positive')list.push(q('approvedPairs.M05+M04','Korte opener + korte aanzet samen in training goed verdragen','advanced'));
 }
 list.push(q('routine','Bevestigde persoonlijke routine beheren','advanced'));
 return list;
}
export function step5Fields(profile={},today={}){
 const a=profile.activation??profile;
 const list=[q('day','Hoe voel je je vandaag?','core'),q('recon','Parcoursverkenning','core'),q('weather','Weersomstandigheden','core'),q('race','Wedstrijdtype en openingsfase','core',{options:['normal','fast','climb','flow','stopgo','heavy','technical','tt_short','tt_long']})];
 if((today.race??'normal')==='normal')list.push(q('course','Dominant parcourskenmerk','conditional'));
 if(['extremehot','extremecold'].includes(today.weather)||today.safe==='no')list.push(q('safe','Zijn de omstandigheden verantwoord beoordeeld?','conditional'));
 if(['cold','extremecold'].includes(today.weather)&&!['active','heavy'].includes(today.recon)&&!['tired','verytired','ill'].includes(today.day))list.push(q('coldExtra','Nog extra rustige opbouw nodig?','conditional',{options:[0,3,5]}));
 if(today.weather==='hot'&&!['tired','verytired','ill'].includes(today.day)&&today.recon!=='heavy')list.push(q('heatLoad','Hoe belastend is de warmte, inclusief zon, benauwdheid en koeling?','conditional',{options:['unknown','moderate','high']}));
 if(today.weather==='cold'&&!['active','heavy','cooled'].includes(today.recon)&&!['tired','verytired','ill'].includes(today.day))list.push(q('thermalReady','Ben je al voldoende warm, droog en beschut met kleding of rollenbank?','conditional',{options:['unknown','yes','no']}));
 const opening=(today.race??'normal')==='normal'?(today.course??'normal'):today.race;
 if(trained.includes(a.experience)&&a.techniqueTrusted===true&&['normal','fast','technical','running'].includes(opening)&&!['hot','extremehot'].includes(today.weather)&&!['tired','verytired','ill'].includes(today.day)&&today.recon!=='heavy'){
  list.push(q('venue','Waar warm je op?','conditional'));
  if(today.venue==='outdoor')list.push(q('module','Vertrouwde extra oefening','conditional',{options:opening==='fast'?['none','start']:opening==='running'?['none','running']:['none','running','remount']}));
 }
 list.push(q('expected','Verwachte overgangstijd','core'),q('available','Beschikbare actieve opwarmtijd','core'));
 return list;
}
// Explicit input mapping: today cannot overwrite athlete response, experience or saved routine.
export function toEngineInput(profile={},today={}){
 const a=profile.activation??profile;
 const result={a:profile.answers??profile.a,ftp:profile.ftp};
 for(const k of ['ageGroup','approvedRecipes','experience',...fields,'knownRecovery','cadence','torque','techniqueTrusted','routine','approvedPairs','preferredEasyMin','preferredProgressiveMin'])if(a[k]!==undefined)result[k]=a[k];
 const visible=new Set(step5Fields(profile,today).map(x=>x.id));
 for(const k of ['day','recon','weather','race','course','coldExtra','heatLoad','thermalReady','venue','module','expected','available'])if(visible.has(k)&&today[k]!==undefined)result[k]=today[k];
 // Unsafe always remains a veto. Changing conditions requires an explicit new assessment.
 if(today.safe!==undefined&&(visible.has('safe')||today.safe==='no'))result.safe=today.safe;
 if(visible.has('module')&&today.module!==undefined&&!step5Fields(profile,today).find(x=>x.id==='module').options.includes(today.module))delete result.module;
 if(today.schedule!==undefined)result.schedule=today.schedule;
 return result;
}
