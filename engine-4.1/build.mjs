// Build single-file release to avoid mixed engine/app versions during PWA updates.
export function build(index,sw,engine,fallback,adapter){
  const exact=(s,old,next)=>{if(s.split(old).length!==2)throw new Error('Expected exactly one occurrence: '+old.slice(0,100));return s.replace(old,next);};
  if(!index.includes('VERSIE 4.0')||!sw.includes('4.0-pwa2'))throw new Error('Unexpected base version');
  const strip=s=>s.replace(/^export\s+(?=(?:const|function)\b)/gm,'');
  const a=strip(fallback);
  const b=strip(engine).replace(/^import\s+\{[^\n]+\}\s+from\s+'\.\/alpha3-engine\.mjs';\n/m,'').replace(/^export\s+\{watts,doseSignature\};\n/m,'');
  if(/^(?:import|export)\s/m.test(a)||/^(?:import|export)\s/m.test(b))throw new Error('Unresolved module syntax');
  const bundle=`const Warmup41=(()=>{\nconst previous=(()=>{\n${a}\nreturn {generate,normalize,watts,doseSignature,migrateProfile};})();\nconst {generate:oldGenerate,normalize:oldNormalize,watts,doseSignature,migrateProfile:oldMigrate}=previous;\n${b}\nreturn {generate,normalize,migrateProfile,VERSION};})();\n`;
  if(/<\/script/i.test(bundle+adapter))throw new Error('Unsafe HTML script delimiter');
  // Verify parse & executable bundle in build environment.
  const instance=new Function(bundle+'return Warmup41;')();
  const q=instance.generate({a:[['D'],['B','C'],['C'],['A'],['A','B'],['D']]});
  if(q.total!==1920||q.plan.waitMin!==5)throw new Error('Bundled Quinty reference mismatch');
  new Function(adapter);
  index=exact(index,'VERSIE 4.0','VERSIE 4.1');
  index=exact(index,'CX Warm-Up Coach · 4.0','CX Warm-Up Coach · 4.1');
  index=exact(index,'Coach André Mook · CX Warm-Up Coach 4.0','Coach André Mook · CX Warm-Up Coach 4.1');
  index=exact(index,'De 13 nieuwe varianten test je eerst in training.','Het persoonlijke advies gebruikt de 4.1-engine. Nieuwe doseringen en combinaties test je eerst gecontroleerd in training.');
  index=exact(index,'</script><script>\nif (\'serviceWorker\' in navigator','</script><script>\n'+bundle+'\n</script><script>\n'+adapter+'\n</script><script>\nif (\'serviceWorker\' in navigator');
  sw=exact(sw,"const CACHE = PREFIX + '4.0-pwa2';","const CACHE = PREFIX + '4.1-pwa1';");
  sw=sw.replace('CX Warm-Up Coach 4.0','CX Warm-Up Coach 4.1');
  return {index,sw};
}
