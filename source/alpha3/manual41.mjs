// Exact library doses remain untouched. Personalized variants are explicitly derived from the chosen protocol.
const maxR=b=>Math.max(...String(b.rpe).split(/[–-]/).map(Number));
const sum=bs=>bs.reduce((s,b)=>s+b.sec,0);
export const effortOf=b=>b.effort|| (b.kind==='acceleration'?'sprint':maxR(b)>=8&&b.sec>=30&&b.sec<=60?'long':maxR(b)>=8&&b.sec>=10&&b.sec<30?'short':maxR(b)>=6&&b.sec>=60&&b.hi>=85?'tempo':null);
const easy=b=>({...b,rpe:'2–3',lo:45,hi:60,desc:'Fiets rustig en soepel.',kind:'steady',phase:'recovery',effort:null,ftp_semantics:'range'});
const recovery=b=>maxR(b)<=3;
function knownRest(bs,i,wait){let s=0,j=i+1;while(j<bs.length&&recovery(bs[j]))s+=bs[j++].sec;return s+(j===bs.length?wait*60:0);}
export function manualPlan(p,c,mode='original'){
 const fail=reason=>({status:'blocked',reason});
 if(!p||!Array.isArray(p.blocks)||!['original','adapted','training'].includes(mode))return fail('Onbekend protocol of keuze.');
 if(c.day==='ill'||c.day==='verytired'||c.safe==='no'||(['extremehot','extremecold'].includes(c.weather)&&c.safe!=='yes'))return fail('Geen warming-up: beoordeel eerst met je trainer of opwarmen verantwoord is.');
 if(!Number.isFinite(c.cap)||c.cap<=0)return fail('Vul geldige beschikbare opwarmtijd of planning in.');
 const adapted=mode==='adapted',wait=Math.max(p.minimum_wait_min||5,c.wait??5,c.waitPreference??5,c.transferMin??0),changes=[],warnings=[];
 const young=['U13','U15','unknown'].includes(c.age)||['beginner','unknown'].includes(c.experience),hot=['hot','extremehot'].includes(c.weather),cold=['cold','extremecold'].includes(c.weather),light=c.day==='tired'||c.prior==='heavy'||hot&&(c.heatLoad!=='moderate'||c.weather==='extremehot');
 let bs=p.blocks.map(b=>({...b}));
 for(let i=0;i<bs.length;i++){let b=bs[i],k=effortOf(b),r=maxR(b),response=c[k]??'unknown',why='';
  if(k&&response==='negative')why='Een bekende negatieve reactie op '+k;
  else if(k&&response==='after'&&(!c.knownRecovery?.[k]||knownRest(bs,i,wait)<c.knownRecovery[k]*60))why='Onvoldoende bekende hersteltijd voor '+k;
  else if(light&&(r>=5||(b.hi??0)>70)||young&&r>=6)why='Deze intensiteit past niet bij je huidige belastbaarheid';
  else if(hot&&r>=8)why='Deze zware activering past niet bij de warmte';
  else if(c.generalNegative&&['sprint','short','long'].includes(k)&&response!=='positive')why='Je opgegeven ongunstige reactie op korte intensieve inspanning';
  if(why){if(!adapted)return fail(why+'. Kies een aangepaste variant of een andere warming-up.');bs[i]=easy(b);changes.push(why+': blok vervangen door rustig fietsen.');continue;}
  if(k&&['unknown','mixed'].includes(response))warnings.push('Je reactie op '+k+' is '+(response==='mixed'?'wisselend':'nog onbekend')+'. Test met reserve, bij voorkeur in training.');
  if(adapted&&k&&(response==='mixed'||c.fade==='yes'||response==='unknown')&&r>=6){let hi=b.hi,lo=b.lo,rr=b.rpe;if(k==='tempo'){hi=Math.min(hi??95,response==='mixed'?90:95);lo=Math.min(lo??85,hi-5);rr=hi>=95?'6–7':'5–6';}else if(k==='sprint'){rr='8';}else {hi=Math.min(hi??110,105);lo=Math.min(lo??95,hi-5);rr='7–8';}if(hi!==b.hi||lo!==b.lo||rr!==b.rpe){bs[i]={...b,hi,lo,rpe:rr,desc:k==='sprint'?'Versnel gecontroleerd met reserve.':'Rijd gecontroleerd met reserve.'};changes.push('Intensiteit van '+k+' beheerst aangepast.');}}
 }
 if(hot&&!adapted&&sum(bs)>1200)return fail('Deze vaste warming-up is te lang bij warmte. Kies een aangepaste variant met minder warmteproductie.');
 if(cold)warnings.push('Bij kou en nat weer: controleer of je al voldoende warm bent; houd warmte vast en zoek beschutting.');
 let cap=Math.min(c.cap,hot? (c.weather==='extremehot'||light?900:1200):Infinity);
 if(sum(bs)>cap&&!adapted)return fail('Het originele protocol past niet binnen de beschikbare tijd. Kies meer tijd of een expliciet aangepaste variant.');
 if(adapted&&sum(bs)>cap){
  // Only reduce initial warm/build or optional effort packets; never shorten existing recovery between efforts.
  let first=bs.findIndex(b=>effortOf(b));if(first<0)first=bs.length;
  for(let i=0;i<first&&sum(bs)>cap;i++){let b=bs[i],min=i===0?Math.min(b.sec,cold?480:360):Math.min(b.sec,60);let cut=Math.min(Math.max(0,b.sec-min),sum(bs)-cap);if(cut>0){bs[i]={...b,sec:b.sec-cut};changes.push('Algemene opbouw '+cut+' seconden korter door tijd of warmte.');}}
  if(sum(bs)>cap)return fail('Ook met een kortere algemene opbouw past dit protocol niet. Kies meer tijd of een ander protocol; herstelblokken worden niet ingekort.');
 }
 // Verify actual recovery again after all modifications.
 for(let i=0;i<bs.length;i++){let k=effortOf(bs[i]);if(k&&c[k]==='after'&&(!c.knownRecovery?.[k]||knownRest(bs,i,wait)<c.knownRecovery[k]*60))return fail('De noodzakelijke hersteltijd past niet. Kies een ander protocol.');}
 if(mode==='training')warnings.push('Dit is een trainingstest, geen wedstrijdadvies. Bespreek de reactie met je trainer.');
 else if(p.status!=='existing_v3.4'&&!c.testedIds?.includes(p.id))warnings.push('Dit referentieprotocol is nog niet als volledig getest in je profiel bevestigd. Probeer het bij voorkeur eerst in training.');
 return {status:'concept',blocks:bs,total:sum(bs),wait,changes:[...new Set(changes)],warnings:[...new Set(warnings)],mode};
}
