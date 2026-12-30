// Test-tool adaptation only. Playwright normally forces every page to appear
// focused (https://playwright.dev/docs/pages), masking real tab/background state.
// Disable that one override in the pinned, temporary installation, not in any
// browser page API, SDK, production asset or permanent dependency.
import fs from 'node:fs';
import path from 'node:path';
import assert from 'node:assert/strict';
const base=process.argv[2];assert.ok(base&&path.isAbsolute(base));
assert.equal(JSON.parse(fs.readFileSync(path.join(base,'package.json'))).version,'1.66.1');
const matches=[];
const pattern=/(['"])Emulation\.setFocusEmulationEnabled\1,\s*\{\s*enabled:\s*true\s*\}/g;
function scan(dir){for(const e of fs.readdirSync(dir,{withFileTypes:true})){
 const file=path.join(dir,e.name);
 if(e.isDirectory())scan(file);
 else if(e.name.endsWith('.js')){const source=fs.readFileSync(file,'utf8');for(const m of source.matchAll(pattern))matches.push({file,source,index:m.index,text:m[0]});}
}}
scan(path.join(base,'lib'));assert.equal(matches.length,1,'Exactly one known pinned focus override must exist');
const m=matches[0];fs.writeFileSync(m.file,m.source.slice(0,m.index)+m.text.replace(/true\s*\}$/,'false }')+m.source.slice(m.index+m.text.length));
console.log('QA only: disabled Playwright forced focus; native document focus/visibility remain unmodified.');
