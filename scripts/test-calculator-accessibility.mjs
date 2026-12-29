import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import vm from 'node:vm';
import { fileURLToPath } from 'node:url';

const root = fileURLToPath(new URL('../', import.meta.url));
const pages = ['effective-rent', 'occupancy-cost', 'rent-review'];
const html = name => fs.readFileSync(root + name + '.html', 'utf8');
function attrs(tag) {
  return Object.fromEntries([...tag.matchAll(/([\w-]+)="([^"]*)"/g)].map(m => [m[1], m[2]]));
}

// Exercise the actual browser calculation/render/event code, not a second implementation.
// This small DOM double never loads analytics or reaches a network or lead form.
function harness(name) {
  const source = html(name);
  const els = new Map();
  function element(att = {}) {
    const events = {};
    const a = {...att};
    return {
      value: a.value || '', selectionStart: (a.value || '').length,
      textContent: '', innerHTML: '', style: {}, parentNode: {style:{}},
      classList: {toggle(key, on) { a[key] = String(on); }},
      getAttribute(key) { return a[key]; },
      setAttribute(key, val) { a[key] = String(val); },
      setSelectionRange() {}, appendChild() {}, closest() { return this; },
      querySelectorAll() { return this.buttons || []; },
      addEventListener(key, fn) { (events[key] ||= []).push(fn); },
      fire(key, target = this) { (events[key] || []).forEach(fn => fn({target})); }
    };
  }
  for (const m of source.matchAll(/<[a-z][^<>]*\bid="[^"]+"[^<>]*>/g)) {
    const a = attrs(m[0]); els.set(a.id, element(a));
  }
  const get = id => { assert.ok(els.has(id), name + ': missing DOM id ' + id); return els.get(id); };
  for (const seg of source.matchAll(/<div class="seg seg--full" id="([^"]+)"[^>]*>([\s\S]*?)<\/div>/g)) {
    get(seg[1]).buttons = [...seg[2].matchAll(/<button [^>]*>/g)].map(m=>element(attrs(m[0])));
  }
  const document = {getElementById:get, createElementNS:()=>element()};
  const script = [...source.matchAll(/<script>\s*\(function \(\) \{([\s\S]*?)<\/script>/g)]
    .map(m=>m[1]).find(s=>s.includes('var DEFAULTS') && s.includes('function calc()'));
  assert.ok(script);
  const boundary = script.indexOf("  var form = document.getElementById('lead-form');");
  assert.ok(boundary > 0);
  const context = {document, window:{}};
  vm.runInNewContext(script.slice(0,boundary) + '\nthis.readModel = () => store;',context);
  return {get, text:id=>get(id).textContent,
    model:()=>context.readModel(),
    input(id,v) {get(id).value=String(v); get(id).fire('input');},
    press(id,key,val) {const group=get(id); const b=group.buttons.find(x=>x.getAttribute('data-'+key)===val); assert.ok(b); group.fire('click',b);},
    reset() {get('reset-btn').fire('click');}};
}

for (const page of pages) {
  test(page + ': one polite atomic result status region', () => {
    const s=html(page);
    const statuses=[...s.matchAll(/<[^>]+role="status"[^>]*>/g)].map(m=>attrs(m[0]));
    assert.equal(statuses.length,1);
    assert.equal(statuses[0].id,'r-interp');
    assert.equal(statuses[0]['aria-live'],'polite');
    assert.equal(statuses[0]['aria-atomic'],'true');
  });
}
test('all 21 repeated premises inputs have unique, units-aware names and three groups', () => {
  const s=html('occupancy-cost');
  const tags=[...s.matchAll(/<input id="[abc]-(?:area|rent|og|inc|fit|bays|bayrate)"[^>]*>/g)].map(m=>attrs(m[0]));
  assert.equal(tags.length,21);
  const names=tags.map(a=>a['aria-label']);
  assert.equal(new Set(names).size,21);
  for (const a of tags) {
    assert.match(a['aria-label'],new RegExp('^Option '+a.id[0].toUpperCase()+' .+\\(.+\\)$'));
    assert.ok(s.includes('for="'+a.id+'"'));
  }
  assert.equal([...s.matchAll(/role="group" aria-label="Option [ABC] premises inputs"/g)].length,3);
});
const selectors=[
 ['effective-rent','rent-seg','rent',['net','gross']],
 ['occupancy-cost','amort-seg','amort',['spread','upfront']],
 ['rent-review','basis-seg','basis',['fixed','cpi','greater']],
 ['rent-review','freq-seg','freq',['1','2','3']]
];
for (const [page,id,key,values] of selectors) {
  test(page + ': '+id+' exposes selection, changes and reset', () => {
    const h=harness(page), group=h.get(id);
    assert.match(html(page),new RegExp('id="'+id+'" role="group" aria-label="[^"]+"'));
    const check = val => group.buttons.forEach(b=>assert.equal(b.getAttribute('aria-pressed'),String(b.getAttribute('data-'+key)===val)));
    check(values[0]);
    for(const value of values.slice(1)){h.press(id,key,value);check(value);}
    h.reset();check(values[0]);
  });
}

test('effective rent: default output denominator and units are precise',()=>{
  const h=harness('effective-rent'), m=h.model(), s=h.text('r-interp');
  const face=222000*[0,1,2,3,4].reduce((sum,y)=>sum+1.035**y,0);
  assert.ok(Math.abs(m.faceTotal-face)<0.01);
  assert.equal(m.incTotal,328000);
  assert.match(s,/Year one face net rent of \$185\/m² p.a./);
  assert.match(s,/average effective net rent of \$144\/m² p.a./);
  assert.match(s,/27.6% of total face rent over the term, including rent reviews/);
  assert.equal(h.text('k-x-gap'),'27.6%');
  assert.equal(h.text('k-x-effgross'),'$192/m²');
});
test('effective rent: zero reviews, one year free, gross mode, then reset',()=>{
  const h=harness('effective-rent');
  for(const [id,v] of Object.entries({area:1000,term:5,face:100,rev:0,free:12,contrib:0,disc:0,og:20}))h.input(id,v);
  assert.equal(h.model().effM2,80);
  assert.equal(h.model().incPc,0.2);
  assert.match(h.text('r-interp'),/\$80\/m² p.a. Incentives represent 20.0%/);
  assert.equal(h.text('k-x-effgross'),'$100/m²');
  h.press('rent-seg','rent','gross');
  assert.match(h.text('r-interp'),/average effective gross rent of \$80\/m² p.a./);
  assert.equal(h.text('k-x-effgross'),'$80,000');
  assert.equal(h.get('f-og').style.display,'none');
  h.reset();assert.equal(h.text('r-main'),'$144');
});
test('occupancy cost: default and updated option isolation',()=>{
  const h=harness('occupancy-cost'), before=h.model().m.opts;
  assert.equal(h.model().best.k,'c');
  assert.equal(Math.round(h.model().best.eff),283666);
  assert.match(h.text('r-interp'),/Premises C has the lowest effective annual occupancy cost of \$283,666/);
  assert.match(h.text('r-interp'),/per square metre per year/);
  h.input('a-area',1000);
  const after=h.model().m.opts;
  assert.equal(h.model().best.k,'a');
  assert.equal(Math.round(after[0].eff),264641);
  assert.equal(after[1].eff,before[1].eff);
  assert.equal(after[2].eff,before[2].eff);
  h.reset();assert.equal(h.model().best.k,'c');
});
test('occupancy cost: no active options and one active option',()=>{
  const h=harness('occupancy-cost');
  for(const k of 'abc')h.input(k+'-area',0);
  assert.equal(h.text('r-interp'),'Enter an area for at least one option to compare.');
  h.input('b-area',1000);
  assert.match(h.text('r-interp'),/Premises B has an effective annual occupancy cost/);
});
test('rent review: independently computed annual and biennial series, then reset',()=>{
  const h=harness('rent-review');
  assert.equal(h.text('r-final'),'$281,143');
  h.input('rent',100000);h.input('area',1000);h.input('fixedpc',5);
  assert.equal(h.text('r-final'),'$121,551');
  assert.equal(h.text('r-total'),'$552,563');
  assert.match(h.text('r-interp'),/annual net rent is \$100,000 in year one and \$121,551 in year 5/);
  assert.match(h.text('r-interp'),/Total net rent over the term is \$552,563/);
  h.press('freq-seg','freq','2');
  assert.equal(h.text('r-total'),'$542,051');
  h.reset();assert.equal(h.text('r-final'),'$281,143');
});
test('calculator numeric entry fields include their measurement units',()=>{
  const units={
    'effective-rent':['area','term','rev','og','free','abate','contrib','other','disc'],
    'occupancy-cost':['term','rev','staff'],
    'rent-review':['rent','area','term','fixedpc','cpipc']
  };
  for(const [page,ids] of Object.entries(units))for(const id of ids){
    const tag=html(page).match(new RegExp('<input id="'+id+'"[^>]*>'))?.[0];
    assert.ok(tag && /aria-label="[^"]+\([^)]+\)"/.test(tag),page+' '+id);
  }
  const s=html('effective-rent');
  assert.match(s,/id="face" aria-labelledby="lab-face face-unit"/);
  assert.match(s,/id="face-unit">\/m&sup2; p.a./);
});
test('occupancy cost: tied effective costs are described accurately',()=>{
  const h=harness('occupancy-cost');
  for(const id of ['area','rent','og','inc','fit','bays','bayrate'])h.input('b-'+id,h.get('c-'+id).value);
  assert.match(h.text('r-interp'),/Premises B shares the lowest effective annual occupancy cost/);
});
