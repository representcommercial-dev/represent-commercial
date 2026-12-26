import {Buffer} from 'node:buffer';
import {ensure} from '../intake.js';
const requireThat=ensure;
export function strictJson(text){
  requireThat(typeof text==='string'&&Buffer.byteLength(text)<=65536,'JSON_SIZE');let i=0,nodes=0;
  const ws=()=>{while(/[ \t\r\n]/.test(text[i]||'!'))i++;};
  function string(){const m=/^"(?:[^"\\\x00-\x1f]|\\(?:["\\/bfnrt]|u[0-9a-fA-F]{4}))*"/.exec(text.slice(i));requireThat(m,'JSON_STRING');i+=m[0].length;return JSON.parse(m[0]);}
  function value(depth=0){
    requireThat(depth<=12&&++nodes<=1000,'JSON_COMPLEXITY');ws();const c=text[i];
    if(c==='"')return string();
    if(c==='{'){
      i++;ws();const out=Object.create(null),keys=new Set();if(text[i]==='}'){i++;return out;}
      while(true){ws();const k=string();requireThat(!keys.has(k),'DUPLICATE_JSON_KEY');requireThat(!['__proto__','constructor','prototype'].includes(k),'UNSAFE_JSON_KEY');keys.add(k);ws();requireThat(text[i++]===':','JSON_COLON');out[k]=value(depth+1);ws();const end=text[i++];if(end==='}')return out;requireThat(end===',','JSON_OBJECT');}
    }
    if(c==='['){i++;ws();const out=[];if(text[i]===']'){i++;return out;}while(true){out.push(value(depth+1));ws();const end=text[i++];if(end===']')return out;requireThat(end===',','JSON_ARRAY');}}
    for(const [literal,v] of [['true',true],['false',false],['null',null]])if(text.slice(i,i+literal.length)===literal){i+=literal.length;return v;}
    const m=/^-?(?:0|[1-9]\d*)(?:\.\d+)?(?:[eE][+-]?\d+)?/.exec(text.slice(i));requireThat(m,'JSON_VALUE');i+=m[0].length;const v=Number(m[0]);requireThat(Number.isFinite(v),'NONFINITE_JSON');return v;
  }
  const result=value();ws();requireThat(i===text.length,'JSON_TRAILING');return result;
}
