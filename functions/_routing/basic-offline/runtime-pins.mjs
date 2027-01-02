import {readFileSync} from 'node:fs';
import assert from 'node:assert/strict';
export const pins=Object.freeze({node:'24.24.0',mailauth:'8.2.1',miniflare:'5.20261216.0',workerd:'1.20261216.1',esbuild:'0.28.2',compatibilityDate:'2026-08-06',compatibilityFlags:['nodejs_compat','fetch_redirect_error']});
assert.equal(process.versions.node,pins.node,'Use the pinned Node runtime for this draft');
for(const name of ['miniflare','workerd','esbuild'])assert.equal(JSON.parse(readFileSync(new URL('./tools/node_modules/'+name+'/package.json',import.meta.url))).version,pins[name],name+' pin mismatch');
assert.equal(JSON.parse(readFileSync(new URL('./node_modules/mailauth/package.json',import.meta.url))).version,pins.mailauth,'mailauth pin mismatch');
