import fs from 'node:fs';
import path from 'node:path';
import vm from 'node:vm';
import assert from 'node:assert/strict';
import {fileURLToPath} from 'node:url';
const root=path.dirname(fileURLToPath(import.meta.url));
const code=fs.readFileSync(path.join(root,'experiment.mjs'),'utf8');
const first=code.indexOf('const allowedScript=');
const last=code.indexOf('const delay=',first);
assert.ok(first>0&&last>first);
const allowed=vm.runInNewContext(`const allowedIds=new Set(['G-D0RB6DF7H3','AW-18457265873']);${code.slice(first,last)};allowedScript`,{URL,Set});
let checks=0;
const request=(url,method='GET',type='script')=>({url:()=>url,method:()=>method,resourceType:()=>type});
for(const id of ['G-D0RB6DF7H3','AW-18457265873'])for(const p of ['/gtag/js','/gtag/destination']){
 assert.equal(allowed(request('https://www.googletagmanager.com'+p+'?id='+id)),true);checks++;
}
const invalid=[
 request('https://www.google-analytics.com/g/collect?tid=G-D0RB6DF7H3'),
 request('https://analytics.google.com/g/collect?tid=G-D0RB6DF7H3','POST','fetch'),
 request('https://stats.g.doubleclick.net/g/collect?tid=G-D0RB6DF7H3'),
 request('https://www.google.com/pagead/1p-conversion/18457265873'),
 request('https://www.googletagmanager.com/gtag/js?id=G-D0RB6DF7H3','POST'),
 request('https://www.googletagmanager.com/gtag/js?id=G-D0RB6DF7H3','GET','image'),
 request('http://www.googletagmanager.com/gtag/js?id=G-D0RB6DF7H3'),
 request('https://www.googletagmanager.com:444/gtag/js?id=G-D0RB6DF7H3'),
 request('https://www.googletagmanager.com.evil.invalid/gtag/js?id=G-D0RB6DF7H3'),
 request('https://user@www.googletagmanager.com/gtag/js?id=G-D0RB6DF7H3'),
 request('https://www.googletagmanager.com/gtag/js?id=G-D0RB6DF7H3&id=AW-18457265873'),
 request('https://www.googletagmanager.com/gtag/js?id=G-UNAPPROVED'),
 request('https://www.googletagmanager.com/gtm.js?id=G-D0RB6DF7H3'),
 request('https://measurement-fixture.invalid/collect'),
 request('not a URL'),
];
for(const r of invalid){assert.equal(allowed(r),false,r.url());checks++;}
assert.ok(code.includes("await context.route('**/*'"));checks++;
assert.ok(code.includes("await route.abort('blockedbyclient')"));checks++;
assert.ok(code.includes("serviceWorkers:'block'"));checks++;
assert.ok(code.includes("connect-src 'none'; img-src 'none'"));checks++;
const f=code.indexOf('function installTransportStubs()');
const end=code.indexOf('const html=',f);
const received=[];
const window={__captureSDKTransport:item=>received.push(item)};
const navigator={sendBeacon(){throw Error('Native beacon must not run');}};
const sandbox={window,navigator,location:{href:'https://measurement-fixture.invalid/parent'},performance:{now:()=>100,timeOrigin:1},console:{log(){}},EventTarget,Response,Promise,Error,JSON,String};
const install=vm.runInNewContext(code.slice(f,end)+';installTransportStubs',sandbox);install();
assert.equal(navigator.sendBeacon('https://transport-proof.invalid/collect','test'),true);checks++;
assert.equal((await window.fetch('https://transport-proof.invalid/collect',{method:'POST',body:'test'})).status,204);checks++;
const x=new window.XMLHttpRequest();x.open('POST','https://transport-proof.invalid/collect');assert.throws(()=>x.send('test'),/never reaches a network/);checks++;
assert.throws(()=>new window.WebSocket('wss://transport-proof.invalid'),/disabled/);checks++;
assert.throws(()=>new window.EventSource('https://transport-proof.invalid'),/disabled/);checks++;
assert.equal(window.open('https://transport-proof.invalid'),null);checks++;
assert.equal(window.__isolatedTransportLog.length,3);checks++;
assert.equal(Object.getOwnPropertyDescriptor(window,'fetch').writable,false);checks++;
assert.equal(Object.getOwnPropertyDescriptor(navigator,'sendBeacon').configurable,false);checks++;
assert.equal(received.length,6);checks++;
const result={checks,passed:checks,networkRequests:0,source:'Actual runner policy and transport-guard functions, extracted without executing the browser runner'};
const destination=process.env.SDK_QA_OUTPUT||root;fs.mkdirSync(destination,{recursive:true});
fs.writeFileSync(path.join(destination,'boundary-checks.json'),JSON.stringify(result,null,2)+'\n');console.log(JSON.stringify(result));
