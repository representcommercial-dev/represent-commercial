import {build} from './tools/node_modules/esbuild/lib/main.js';
import {builtinModules} from 'node:module';
import {writeFileSync} from 'node:fs';
const builtins=new Set(builtinModules.map(x=>x.replace(/^node:/,''))),metafiles={};
const sources=['arc-runtime-worker.mjs','runtime-worker.mjs','control-runtime-worker.mjs','context-runtime-worker.mjs','candidate/private-control-worker.mjs'];
for(const source of sources){
 const name=source.split('/').at(-1).replace('-worker.mjs','.bundle.mjs');
 const result=await build({entryPoints:[new URL(source,import.meta.url).pathname],outfile:new URL(name,import.meta.url).pathname,bundle:true,format:'esm',platform:'node',target:'es2022',external:['node:*','cloudflare:*'],banner:{js:"import {createRequire as __nodeCreateRequire} from 'node:module';const require=__nodeCreateRequire('/');"},plugins:[{name:'node-builtins',setup(b){b.onResolve({filter:/^[^./]/},args=>builtins.has(args.path)?{path:'node:'+args.path,external:true}:undefined);}}],metafile:true});metafiles[name]=result.metafile;
}
writeFileSync(new URL('./build-metafiles.json',import.meta.url),JSON.stringify(metafiles,null,2)+'\n');console.log('Built five test-only Worker entry points');
