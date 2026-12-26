// Materialise a private local test workspace. No deploy command, credentials or live provider mode.
import {mkdtempSync,cpSync,renameSync,mkdirSync,readFileSync,writeFileSync,symlinkSync,openSync,closeSync} from 'node:fs';
import {tmpdir} from 'node:os';
import {join,resolve} from 'node:path';
import {fileURLToPath} from 'node:url';
import {execFileSync,spawnSync} from 'node:child_process';
const source=fileURLToPath(new URL('../',import.meta.url));
const repo=execFileSync('git',['rev-parse','--show-toplevel'],{cwd:source,encoding:'utf8'}).trim();
const pin=JSON.parse(readFileSync(join(source,'MAIN-TREE.json'))).sha;
const out=mkdtempSync(join(tmpdir(),'pr64-review-'));
for(const n of ['candidate','runtime','migrations','tests','config','baseline-tests'])cpSync(join(source,n),join(out,n),{recursive:true});
for(const n of ['candidate','baseline-tests'])renameSync(join(out,n,'functions/api/website-lead.js.fixture'),join(out,n,'functions/api/website-lead.js'));
for(const n of ['runtime-pins.mjs','arc-runtime-worker.mjs','build-production.mjs','build.mjs','runtime-tests.mjs','runtime-worker.mjs','control-runtime-tests.mjs','control-runtime-worker.mjs','context-runtime-tests.mjs','context-runtime-worker.mjs','production-runtime-tests.mjs','runtime-test-driver.mjs','credential-format.mjs','no-egress.mjs','MAIN-TREE.json','CURRENT-FORMS.json','SOURCE-ADAPTERS.json'])cpSync(join(source,n),join(out,n));
// Depend only on explicitly supplied local pinned tools; this script never installs or downloads.
if(!process.env.RC_REVIEW_TOOL_ROOT||!process.env.RC_REVIEW_MAIL_MODULES)throw Error('Supply local pinned RC_REVIEW_TOOL_ROOT and RC_REVIEW_MAIL_MODULES; see README');
symlinkSync(resolve(process.env.RC_REVIEW_TOOL_ROOT),join(out,'tools'),'dir');
symlinkSync(resolve(process.env.RC_REVIEW_MAIL_MODULES),join(out,'node_modules'),'dir');
for(const n of ['egress-audit','site','current-main'])mkdirSync(join(out,n),{recursive:true});
const paths=execFileSync('git',['ls-tree','-r','--name-only',pin],{cwd:repo,encoding:'utf8'}).trim().split('\n');
for(const p of paths){if(p.startsWith('/')||p.split('/').includes('..'))throw Error('Invalid source path');const b=execFileSync('git',['show',pin+':'+p],{cwd:repo,maxBuffer:32*1024*1024});for(const n of ['site','current-main']){const target=join(out,n,p);mkdirSync(resolve(target,'..'),{recursive:true});writeFileSync(target,b);}}
cpSync(join(repo,'assets/routing/sources.mjs'),join(out,'site/assets/routing/sources.mjs'));
const run=(name,args)=>{const fd=openSync(join(out,name+'.log'),'w');let p;try{p=spawnSync(process.execPath,args,{cwd:out,stdio:['ignore',fd,fd],env:{...process.env}});}finally{closeSync(fd);}if(p.status!==0)throw Error(name+' failed; inspect '+out);};
console.log('Private review output: '+out);
run('build-production',['build-production.mjs']);
const tests=JSON.parse(readFileSync(join(source,'review/TEST-FILES.json')));
run('node-tests',['--import','./no-egress.mjs','--test','--test-reporter=tap',...tests]);
if(process.argv.includes('--workers')){
 run('production-runtime',['production-runtime-tests.mjs']);run('build-workers',['build.mjs']);
 for(const n of ['runtime-tests','control-runtime-tests','context-runtime-tests'])run(n,[n+'.mjs']);
 console.log('54 synthetic local Workers checks completed. The separate 25-check receipt-profile group needs private archived evidence and is NOT rerun here.');
}
console.log('Node review complete. No deployment or provider call is authorised.');
