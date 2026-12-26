import './runtime-pins.mjs';
import {build} from './tools/node_modules/esbuild/lib/main.js';
import {builtinModules} from 'node:module';
import {mkdirSync,writeFileSync} from 'node:fs';
const builtins=new Set(builtinModules.map(x=>x.replace(/^node:/,'')));mkdirSync(new URL('./dist/',import.meta.url),{recursive:true});
const result=await build({entryPoints:[new URL('./runtime/worker.mjs',import.meta.url).pathname],outfile:new URL('./dist/routing-worker.mjs',import.meta.url).pathname,bundle:true,format:'esm',platform:'node',target:'es2022',external:['node:*','cloudflare:*'],banner:{js:"import {createRequire as __nodeCreateRequire} from 'node:module';const require=__nodeCreateRequire('/');"},plugins:[{name:'node-builtins',setup(b){b.onResolve({filter:/^[^./]/},a=>builtins.has(a.path)?{path:'node:'+a.path,external:true}:undefined);}}],metafile:true});
writeFileSync(new URL('./dist/build-metafile.json',import.meta.url),JSON.stringify(result.metafile,null,2)+'\n');console.log('Built held production Worker candidate locally; no upload');
