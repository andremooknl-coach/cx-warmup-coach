// CX Warm-Up Coach 4.1 integration. Runs after existing 4.0 application initialization.
(() => {
  'use strict';
  const recKeys=['respSprint','respShort','respLong','respTempo'];
  const recipes={CLIMB_2X2:'2 × 2 min klimtempo; 3 min tussen- en 4 min naherstel',CLIMB_2X2_SPRINT:'2 × 2 min klimtempo + korte aanzet; volledige combinatie en herstel',FLOW_5MIN:'5 min gecontroleerd tempo; 4 min herstel',FLOW_5MIN_SPRINT:'5 min tempo + korte aanzet; volledige combinatie en herstel',CX_TEMPO_OPENER_SPRINT:'3 min tempo + 20 sec opener + 6 sec aanzet; volledige combinatie en herstel',TT_2X2:'2 × 2 min tijdrittempo; 3 min tussen- en 4 min naherstel'};
  const yesno=[['unknown','Onbekend / nee'],['yes','Ja, in training goed verdragen']];
  const field=(id,label,opts)=>{const el=document.createElement('label');el.className='field';el.textContent=label;const s=document.createElement('select');s.id=id;for(const [v,t] of opts)s.add(new Option(t,v));el.append(s);return el;};
  const show=(id,on)=>{let el=$(id);if(el)el.closest('label').classList.toggle('hidden',!on)};
  const appendAfter=(id,el)=>$(id).closest('label').after(el);
  // New personal fields use existing storage / validation via activationFields.
  const personal=[['ageGroup','Leeftijdscategorie',[['unknown','Onbekend'],...['U13','U15','U17','U19','U23','adult'].map(v=>[v,v==='adult'?'Volwassen':v])]],['respShort','Reactie op 10–20 seconden (korte openers)',responseOptions],...recKeys.map(k=>['recovery_'+k,'Benodigde hersteltijd ('+({respSprint:'5–10 sec',respShort:'10–20 sec',respLong:'30–60 sec',respTempo:'2–5 min'}[k])+')',[['unknown','Nog niet vastgesteld'],...Array.from({length:30},(_,i)=>[String(i+1),(i+1)+' min'])]]),['trustStart','Vertrouwd met staande starts op veilige plek?',yesno],['trustRun','Vertrouwd met rustige loopactivatie?',yesno],...Object.entries(recipes).map(([id,label])=>['recipe_'+id,'Getest: '+label,yesno])];
  for(const [id,label,opts] of personal){activationFields.push([id,label,opts]);$('activationFields').append(field(id,label,opts));$(id).addEventListener('change',()=>{update();invalidate();});}
  // Position the short opener beside the other response questions.
  $('respSprint').closest('label').after($('respShort').closest('label'));
  $('experience').closest('label').before($('ageGroup').closest('label'));
  for(const k of recKeys)$(k).closest('label').after($('recovery_'+k).closest('label'));
  const advanced=document.createElement('details');advanced.className='panel';advanced.style.marginTop='12px';advanced.innerHTML='<summary><b>Geavanceerde activatie en vertrouwde combinaties</b></summary><p class="small">Bevestig uitsluitend een combinatie als je de volledige opbouw én het herstel in training goed hebt verdragen.</p><div class="fieldgrid"></div>';$('activationStep').append(advanced);
  for(const id of ['cadence','torque','trustStart','trustRun',...Object.keys(recipes).map(k=>'recipe_'+k)])advanced.lastElementChild.append($(id).closest('label'));
  const legacy=document.createElement('details');legacy.className='panel';legacy.style.marginTop='12px';legacy.innerHTML='<summary>Oude bibliotheekprotocollen (alleen handmatige keuze)</summary><p class="small">Deze bevestigingen gelden alleen voor de 33 vaste referentieprotocollen, niet voor het automatische 4.1-advies.</p>';$('activationStep').append(legacy);legacy.append($('tested').closest('label'),$('testedOptions'));
  appendAfter('weather',field('heatLoad','Hoe belastend is de warmte, inclusief zon, benauwdheid en koeling?',[['unknown','Onbekend'],['moderate','Matig; beheersbaar en voldoende koeling'],['high','Hoog; zwaar of onvoldoende koeling']]));
  appendAfter('coldExtra',field('thermalReady','Ben je al voldoende warm, droog en beschut?',[['unknown','Onbekend'],['yes','Ja, daadwerkelijk voldoende warm'],['no','Nee, ik ben nog koud']]));
  $('raceType').add(new Option('Korte tijdrit','tt_short'));$('raceType').add(new Option('Langere tijdrit','tt_long'));
  $('raceType').closest('label').firstChild.textContent='Wedstrijdtype en openingsfase';
  $('module').querySelector('option[value="remount"]')?.remove();$('module').querySelector('option[value="running"]')?.remove();
  $('courseExtra').value='normal';show('courseExtra',false);
  const opening=()=> $('raceType').value==='normal'?$('course').value:$('raceType').value;
  const ready=()=>!['tired','verytired','ill'].includes($('day').value)&&$('recon').value!=='heavy';
  const trained=()=> $('experience').value!=='beginner'&&!['U13','U15'].includes($('ageGroup').value);
  const experienced=()=> $('experience').value==='experienced'&&['U17','U19','U23','adult'].includes($('ageGroup').value);
  const eligibleRecipe=k=>experienced()&&$('respTempo').value==='positive'&&(!k.endsWith('_SPRINT')||$('respSprint').value==='positive')&&(k!=='CX_TEMPO_OPENER_SPRINT'||($('respShort').value==='positive'&&$('respSprint').value==='positive'));
  const heatRelevant=()=> $('weather').value==='hot'&&ready();
  const coldRelevant=()=> ['cold','extremecold'].includes($('weather').value)&&ready()&&$('recon').value!=='active';
  const thermalRelevant=()=>coldRelevant()&&$('weather').value==='cold'&&$('recon').value!=='cooled'&&Number($('coldExtra').value)===0;
  const venueRelevant=()=>trained()&&ready()&&!['hot','extremehot'].includes($('weather').value)&&((opening()==='fast'&&$('trustStart').value==='yes')||(opening()==='running'&&$('trustRun').value==='yes'));
  const moduleRelevant=()=>venueRelevant()&&opening()==='fast'&&$('venue').value==='outdoor';
  function update(){
    for(const k of recKeys){show(k,trained());show('recovery_'+k,trained()&&$(k).value==='after');}
    for(const k of Object.keys(recipes))show('recipe_'+k,trained()&&eligibleRecipe(k));
    for(const k of ['cadence','torque','trustStart','trustRun'])show(k,trained());
    advanced.classList.toggle('hidden',!trained());show('course',$('raceType').value==='normal');show('courseExtra',false);
    show('heatLoad',heatRelevant());show('coldExtra',coldRelevant());show('thermalReady',thermalRelevant());show('venue',venueRelevant());show('module',moduleRelevant());
  }
  function input(){const c=context();return {a:c.a,ftp:ftp(),ageGroup:$('ageGroup').value,experience:c.experience,day:c.day,recon:c.recon,weather:c.weather,race:c.race,course:c.race==='normal'?c.course:'normal',safe:c.safe,available:c.available,expected:c.expected,coldExtra:coldRelevant()?c.coldExtra:0,heatLoad:heatRelevant()?$('heatLoad').value:'unknown',thermalReady:thermalRelevant()?$('thermalReady').value:'unknown',venue:venueRelevant()?c.venue:'unknown',module:moduleRelevant()?c.module:'none',cadence:c.cadence,torque:c.torque,techniqueTrusted:venueRelevant()&&((opening()==='fast'&&$('trustStart').value==='yes')||(opening()==='running'&&$('trustRun').value==='yes')), ...Object.fromEntries(recKeys.map(k=>[k,trained()?$(k).value:'unknown'])),knownRecovery:Object.fromEntries(recKeys.filter(k=>trained()&&$(k).value==='after'&&$('recovery_'+k).value!=='unknown').map(k=>[k,Number($('recovery_'+k).value)])),approvedRecipes:Object.keys(recipes).filter(k=>eligibleRecipe(k)&&$('recipe_'+k).value==='yes')};}
  const originals={renderPlanner,renderWorkout,selectSafe,resetDay,applyProfile,invalidate,showIntakeStep,ineligibleReason};
  const invalidateUI=()=>{update();invalidate();};
  for(const id of ['day','recon','weather','raceType','course','coldExtra','venue','module','heatLoad','thermalReady','experience',...recKeys])$(id).addEventListener('change',()=>{if(['day','recon','weather'].includes(id)){$('heatLoad').value='unknown';$('thermalReady').value='unknown';if(id==='weather')$('safeWeather').value='unknown';}if(['raceType','course','venue'].includes(id))$('module').value='none';invalidateUI();});
  resetDay=function(){originals.resetDay();$('heatLoad').selectedIndex=0;$('thermalReady').selectedIndex=0;update();};
  applyProfile=function(o){originals.applyProfile(o);update();};
  showIntakeStep=function(n,scroll=false){originals.showIntakeStep(n,scroll);update();};
  // The 33 original reference protocols remain accessible. Manual choices must not bypass negative response or safety constraints.
  ineligibleReason=function(p,c){const old=originals.ineligibleReason(p,c);if(old)return old;const x=input();if(!p)return 'Onbekend protocol.';if(p.blocks.some(b=>{const r=rpeMax(b),k=b.kind==='acceleration'?'respSprint':r>=8&&b.sec>=10&&b.sec<=29?'respShort':r>=8&&b.sec>=30&&b.sec<=60?'respLong':r>=7&&b.sec>=120&&b.sec<=300?'respTempo':null;return k&&(['negative','mixed','after'].includes(x[k])||x.a[3].includes('C'));}))return 'Dit vaste protocol past niet bij je opgegeven activatie- of herstelrespons. Gebruik het persoonlijke 4.1-advies.';if((!trained()||x.day==='tired'||x.recon==='heavy'||x.weather==='extremehot')&&p.blocks.some(b=>rpeMax(b)>=8))return 'Kies het persoonlijke advies: deze vaste variant bevat te zware inspanningen voor je huidige situatie.';return '';};
  // Avoid stale dynamic labels when a manual protocol is selected, or a recommendation is invalidated.
  function labels(p){for(const id of ['planProtocol','fbProtocol']){for(const opt of $(id).options){const q=protocols.find(q=>q.id===opt.value);if(q)opt.textContent=q.name+' ('+q.total/60+' min)';}if(p){const opt=[...$(id).options].find(o=>o.value===p.id);if(opt)opt.textContent=p.name+' ('+shortDuration(p.total)+')';}}}
  invalidate=function(){labels(null);originals.invalidate();};
  selectSafe=function(id,isManual=false){labels(null);return originals.selectSafe(id,isManual);};
  $('recommend').onclick=()=>{
    const a=answers();if(a.some(v=>!v.length)){showIntakeStep(Math.floor(a.findIndex(v=>!v.length)/2),true);$('stepError').textContent='Beantwoord eerst deze ontbrekende vraag om je advies te krijgen.';$('stepError').classList.remove('hidden');return;}
    if($('ftp').value&&!ftp()){$('profileAlert').innerHTML='<div class="notice">FTP moet tussen 30 en 650 watt liggen of leeg blijven.</div>';return;}
    let r;try{r=Warmup41.generate(input());}catch(e){invalidate();$('profileAlert').textContent='Advies niet beschikbaar. Controleer je antwoorden en probeer opnieuw.';console.error(e);return;}
    if(r.status==='blocked'||!r.blocks?.length||!r.plan){invalidate();$('profileAlert').textContent=r.reason||'Geen passende voorbereiding binnen de gekozen omstandigheden.';return;}
    const p=protocols.find(q=>q.id===r.baseId)||protocols.find(q=>q.id==='WU17');
    const name=p.name+' – persoonlijk';const desc='Afgestemd op je profiel en wedstrijdomstandigheden. Evalueer nieuwe activatievormen eerst in training.';
    reason=(r.decisions||[]).map(d=>d.why).filter(Boolean);if(!reason.length)reason=['Vertrouwde basisopbouw voor je rennersprofiel.'];
    alternatives=[];recommendation=p.id;manual=false;waitRecommended=Math.max(5,Math.ceil(r.plan.waitMin||5));
    const changed=r.total!==p.total||JSON.stringify(r.blocks.map(b=>[b.sec,b.rpe,b.lo,b.hi]))!==JSON.stringify(p.blocks.map(b=>[b.sec,b.rpe,b.lo,b.hi]));
    selected={...p,name,desc,blocks:r.blocks.map(b=>({...b})),total:r.total,minimum_wait_min:waitRecommended,variantId:p.id+'-4.1'+(changed?'-ADJ':''),adjustments:reason,metadata:{...p.metadata,goal:'Wedstrijdgereedheid met passende activatie en herstel.',why:reason.join(' '),race:'Persoonlijk afgestemd op '+$('raceType').selectedOptions[0].textContent,weather:$('weather').selectedOptions[0].textContent,avoid:'Nieuwe dosering eerst in training evalueren; stop bij klachten.',profile:p.metadata.profile},engine41:r};
    $('wait').value=Math.min(60,waitRecommended);$('profileAlert').textContent='';labels(selected);$('planProtocol').value=selected.id;$('fbProtocol').value=selected.id;renderWorkout();renderPlanner();renderLibrary(false);navigate('workout');
  };
  // The previous planner defines wait as total time to the start, including transfer.
  // Use that actual interval for all paths; no duplicate transfer addition.
  renderPlanner=function(){originals.renderPlanner();const p=selected;if(!p?.engine41||blocked())return;const el=$('planContent').querySelector('.plan-result');if(!el)return;let r;try{r=planCalc(p,timeVal('raceTime'),Number($('wait').value),timeVal('callTime'),Number($('transfer').value));}catch{return;}const ids=['M04','M05','M06','M07','M10'];const last=p.blocks.findLastIndex(b=>ids.includes(b.id));const tempo=p.blocks.findLastIndex(b=>b.id==='M07');const since=i=>i<0?null:p.blocks.slice(i+1).reduce((s,b)=>s+b.sec,0)+r.actual*60;const n=since(last),t=since(tempo);const note=document.createElement('p');note.className='small';note.textContent=(n!==null?'Laatste activatie tot start: '+shortDuration(n)+'. ':'Geen afzonderlijke intensieve activatie. ')+(t!==null?'Laatste tempoblok tot start: '+shortDuration(t)+'. ':'')+(r.actual>=15||n>=1200?'Lange overgang: opnieuw beoordelen; '+transitionAdvice(context()):'');el.append(note);};
  for(const id of ['raceTime','wait','callTime','transfer'])$(id).addEventListener('input',()=>renderPlanner());
  renderWorkout=function(){originals.renderWorkout();if(selected?.engine41){const p=document.querySelector('#workoutContent .hero');if(p){const note=document.createElement('p');note.className='small';note.textContent='Coachingsadvies voor getrainde wedstrijdrenners. Nieuwe varianten eerst gecontroleerd in training evalueren; niet individueel fysiologisch gevalideerd.';p.after(note);}}};
  // Identify the exact generated dose in copied feedback, not merely the base ID.
  const oldFeedback=$('copyFeedback').onclick;$('copyFeedback').onclick=()=>{const p=selected;if(p?.engine41&&$('fbProtocol').value===p.id){const field=$('fbNote');const old=field.value;field.value=old+'\n4.1 blokken: '+p.blocks.map(b=>shortDuration(b.sec)+' RPE '+b.rpe).join(' | ');try{oldFeedback();}finally{field.value=old;}}else oldFeedback();};
  // Manual library selections are explicitly distinguished from the calculated advice.
  const libraryLead=document.querySelector('#library .lead');if(libraryLead)libraryLead.textContent='33 vaste referentieprotocollen. Voor het dynamische 4.1-advies gebruik je Mijn profiel. Een handmatig gekozen protocol eerst met je trainer beoordelen.';
  update();renderLibrary();renderWorkout();renderPlanner();
})();
