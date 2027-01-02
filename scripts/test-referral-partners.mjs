import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import vm from 'node:vm';
import {createRequire} from 'node:module';
const require = createRequire(import.meta.url);
const factory = require('../referral-partners.v1.js');
const api = factory(null, null);
const qr = '?utm_source=referral_partner&utm_medium=qr&utm_campaign=premises_guide';
const pdf = qr.replace('medium=qr', 'medium=pdf');

test('entry classification accepts only exact approved QR/PDF values', () => {
  assert.equal(api.entryMedium(qr), 'qr'); assert.equal(api.entryMedium(pdf), 'pdf');
  for (const s of ['', '?utm_medium=pdf', qr+'&utm_medium=qr', qr.replace('referral_partner','qa'), qr.replace('premises_guide','other'), qr.replace('medium=qr','medium=client@example.com')]) assert.equal(api.entryMedium(s),'other');
});
test('all scenario payloads use controlled IDs, sections and clean resource paths', () => {
  assert.equal(api.scenarios.length,14);
  for (const [id,section,path] of api.scenarios) {
    const p=api.payload('referral_resource_click',{scenario_id:id,resource_path:'/api/private?email=person@example.com',name:'Person'},'qr');
    assert.equal(p.scenario_id,id);assert.equal(p.section_id,section);assert.equal(p.resource_path,path);
    assert.equal(p.page_location,'https://represent.au/referral-partners');assert.equal(p.page_referrer,'');assert.ok(!JSON.stringify(p).includes('example.com'));
    const open=api.payload('referral_scenario_open',{scenario_id:id},'pdf');assert.ok(!('resource_path' in open));
  }
});
test('unknown events, scenario IDs, contact methods and placements are rejected', () => {
  for (const id of ['__proto__','constructor','toString','unknown','person@example.com']) assert.equal(api.payload('referral_scenario_open',{scenario_id:id},'qr'),null);
  for (const name of ['conversion','generate_lead','discovery_call_booked','Lead']) assert.equal(api.payload(name,{},'qr'),null);
  assert.equal(api.payload('referral_contact_click',{contact_method:'email',placement:'person@example.com'},'qr'),null);
  assert.equal(api.payload('referral_contact_click',{contact_method:'sms',placement:'hero'},'qr'),null);
});
test('contact payload never includes href, email body, phone or arbitrary input', () => {
  for (const method of ['introduction','email','telephone','booking']) {
    const p=api.payload('referral_contact_click',{contact_method:method,placement:'close',email:'person@example.com',phone:'0400000000',body:'private message',href:'mailto:person@example.com?body=private'},'untrusted');
    assert.deepEqual(Object.keys(p).sort(),['send_to','entry_medium','page_location','page_referrer','contact_method','placement'].sort());assert.equal(p.entry_medium,'other');
  }
});
function storage(seed={}) { const m=new Map(Object.entries(seed));return {getItem:k=>m.get(k)??null,setItem:(k,v)=>m.set(k,String(v)),removeItem:k=>m.delete(k),dump:()=>Object.fromEntries(m)}; }
function visit(search,local,session,path='/referral-partners') {
  const w={location:{search,pathname:path,host:'represent.au'},localStorage:local,sessionStorage:session};w.window=w;
  vm.runInNewContext(fs.readFileSync(new URL('../rc-attribution.v1.js',import.meta.url),'utf8'),{window:w,location:w.location,document:{referrer:''},URL,URLSearchParams,Date});return w.rcAttribution;
}
test('real existing attribution survives navigation and refresh for QR/PDF', () => {
  for(const query of [qr,pdf]) {
    const l=storage(),s=storage();const first=visit(query,l,s).firstTouch();
    for(const path of ['/rent-review','/tenant-representation','/book-a-call','/referral-partners']) {
      const a=visit('',l,s,path);assert.equal(JSON.stringify(a.firstTouch()),JSON.stringify(first));assert.equal(a.lastTouch().utm_source,'referral_partner');assert.equal(a.fields().utm_medium,first.utm_medium);
    }
  }
});
test('an existing campaign first touch is not replaced by a referral entry', () => {
  const original={ts:Date.now()-1000,landing_page:'/tenant-representation',referrer:'',direct:false,utm_source:'google',utm_medium:'cpc',utm_campaign:'existing'};
  const l=storage({rc_ft:JSON.stringify(original)}),s=storage();const a=visit(pdf,l,s);
  assert.equal(JSON.stringify(a.firstTouch()),JSON.stringify(original));assert.equal(a.lastTouch().utm_medium,'pdf');assert.equal(a.fields().utm_source,'google');
});
test('direct entries never fabricate QR/PDF attribution; stale last touch does not classify a new page entry', () => {
  const l=storage(),s=storage();const a=visit('',l,s);assert.equal(a.firstTouch().direct,true);assert.ok(!a.fields().utm_medium);assert.equal(api.entryMedium(''),'other');
  visit(pdf,l,s);assert.equal(api.entryMedium(''),'other');
});
test('storage failures do not require new storage or break entry classification', () => {
  const broken={getItem(){throw Error('blocked');},setItem(){throw Error('blocked');},removeItem(){throw Error('blocked');}};
  assert.doesNotThrow(()=>visit(qr,broken,broken));assert.equal(api.entryMedium(qr),'qr');
});
