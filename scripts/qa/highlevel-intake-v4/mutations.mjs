// Restore one protocol defect at a time in temporary copies. Never edit the source.
import {mkdtempSync,cpSync,readFileSync,writeFileSync,rmSync} from 'node:fs';
import {tmpdir} from 'node:os';import {join} from 'node:path';import {fileURLToPath} from 'node:url';import {spawnSync} from 'node:child_process';import assert from 'node:assert/strict';
const source=fileURLToPath(new URL('.',import.meta.url));
const cases=[
 ['old-version',"Version:'v4'","Version:'v3'"],
 ['location-in-v4-note',"'/notes',{body,relations:","'/notes',{locationId:FIXTURE.locationId,body,relations:"],
 ['legacy-note-envelope','return this.#note(n,contactId);','return this.#note(n.note,contactId);'],
 ['invented-search-page-field','check(Array.isArray(data.notes)','check(data.pageLimit===limit&&Array.isArray(data.notes)'],
];
for(const[name,from,to]of cases){const out=mkdtempSync(join(tmpdir(),'rc-v4-fault-'));try{
 cpSync(source,out,{recursive:true});const file=join(out,'adapter.mjs'),text=readFileSync(file,'utf8');assert.equal(text.split(from).length-1,1,'Fault anchor must occur once: '+name);writeFileSync(file,text.replace(from,to));
 const run=spawnSync(process.execPath,['--import',join(out,'no-network.mjs'),'--test','--test-reporter=tap',join(out,'adapter.test.mjs'),join(out,'scenario.test.mjs')],{encoding:'utf8',timeout:30000,maxBuffer:4*1024*1024});
 assert.equal(run.error,undefined);assert.notEqual(run.status,0,'Fault survived: '+name);const fail=run.stdout.match(/^# fail (\d+)$/m);assert.ok(fail&&Number(fail[1])>0,'Must fail real tests: '+name);assert.ok(!/SyntaxError|ERR_MODULE_NOT_FOUND|Unmocked network attempts/.test(run.stdout+run.stderr),'Fault must be detected by functional tests');
 console.log(JSON.stringify({mutation:name,detected:true,failedTests:Number(fail[1]),liveRequests:0}));
 }finally{rmSync(out,{recursive:true,force:true});}}
console.log('PASS: all four protocol faults detected in temporary copies.');
