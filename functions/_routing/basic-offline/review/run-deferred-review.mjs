// Offline only. Node 24.24.0, no package install or credentials required.
import {spawnSync} from 'node:child_process';
import {mkdtempSync,cpSync,readFileSync,writeFileSync,rmSync} from 'node:fs';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {fileURLToPath} from 'node:url';
const repo=fileURLToPath(new URL('../../../../',import.meta.url));
function run(root){
 const dir=join(root,'functions/_routing/basic-offline/review');
 return spawnSync(process.execPath,['--import',join(dir,'no-network.mjs'),'--test','--test-reporter=tap',join(dir,'known-defects.test.mjs'),join(dir,'deferred-regressions.test.mjs')],{encoding:'utf8'});
}
const baseline=run(repo);process.stdout.write(baseline.stdout||'');process.stderr.write(baseline.stderr||'');
if(baseline.status!==0)process.exit(baseline.status||1);
if(process.argv.includes('--mutations')){
 const dir=mkdtempSync(join(tmpdir(),'held-defect-mutations-'));
 try{
  cpSync(join(repo,'functions'),join(dir,'functions'),{recursive:true});
  cpSync(join(repo,'rc-attribution.v2.js'),join(dir,'rc-attribution.v2.js'));
  const mutations=[
   ['pending','booking-measurement.js',"retryable=fresh.status==='new'&&a.appointmentStatus==='new'&&!a.deleted;",'retryable=false;'],
   ['read failure','booking-measurement.js','catch(e){retryable=true;throw e;}','catch(e){throw e;}'],
   ['confirmation','booking-measurement.js',"ensure(Number.isSafeInteger(fresh.confirmed),'CONFIRMATION_TIMESTAMP_UNVERIFIED');","ensure(Number.isSafeInteger(context.confirmedAt)&&context.confirmedAt===fresh.confirmed,'CONFIRMATION_TIMESTAMP_UNVERIFIED');"],
   ['first touch','attribution-browser.js',"if(now<state.lastActivity||now-state.lastActivity>=SESSION_TTL){clearSession();return null;}","if(now<state.lastActivity||now-state.lastActivity>=SESSION_TTL){clear();return null;}"]
  ];
  for(const [name,file,before,after] of mutations){
   const path=join(dir,'functions/_routing',file),source=readFileSync(path,'utf8');
   if(source.split(before).length!==2)throw Error('Mutation no longer matches: '+name);
   try{
    writeFileSync(path,source.replace(before,after));const result=run(dir);
    if(result.status===0||!result.stdout?.includes('not ok'))throw Error('Mutation was not detected: '+name);
    console.log('Detected deliberate regression: '+name);
   }finally{writeFileSync(path,source);}
  }
 }finally{rmSync(dir,{recursive:true,force:true});}
}
console.log('Local deferred review passed. No deployment or live testing.');
