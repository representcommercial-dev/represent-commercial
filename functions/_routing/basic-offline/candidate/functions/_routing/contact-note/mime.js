import {Buffer} from 'node:buffer';
// Reused bounded MIME subset; unsupported real provider formats are held.
import {ensure,IntakeError} from '../intake.js';
const requireThat=ensure; class Hold extends IntakeError{}
const RESERVED=['website_submission_id','email','rc_routing_context','rc_routing_envelope'];
const alias=s=>s.trim().replace(/[:\s]+$/,'').toLowerCase().replace(/[ _-]+/g,'_');
const LIMITS=Object.freeze({raw:131072,headers:16384,decoded:65536,parts:8,depth:3});
function headers(raw){
  const end=raw.indexOf('\r\n\r\n');requireThat(end>=0&&end<=LIMITS.headers,'MIME_HEADERS');
  const hs=raw.slice(0,end),lines=hs.split('\r\n');requireThat(lines.length<=200,'HEADER_COUNT');const result=[];
  for(const line of lines){requireThat(line.length<=998,'HEADER_LINE');if(/^[ \t]/.test(line)){requireThat(result.length,'HEADER_FOLD');result.at(-1).value+=' '+line.trim();continue;}
    const m=/^([A-Za-z0-9!#$%&'*+.^_`|~-]+):[ \t]*([^\x00-\x08\x0a-\x1f\x7f]*)$/.exec(line);requireThat(m,'HEADER_SYNTAX');result.push({name:m[1].toLowerCase(),value:m[2]});}
  for(const name of ['from','to','subject','message-id','date','mime-version','content-type','content-transfer-encoding','content-disposition','authentication-results'])requireThat(result.filter(h=>h.name===name).length<=1,'DUPLICATE_HEADER');
  const get=name=>result.find(h=>h.name===name)?.value;
  return {all:result,get,body:raw.slice(end+4)};
}
function contentType(value='text/plain'){
  const first=/^([a-z0-9.+-]+\/[a-z0-9.+-]+)/i.exec(value);requireThat(first,'MIME_TYPE');let rest=value.slice(first[0].length),params={};
  while(rest.trim()){
    const m=/^\s*;\s*([a-z0-9_-]+)\s*=\s*(?:"([^"\r\n\\]*)"|([a-z0-9!#$%&'*+.^_`|~:-]+))\s*/i.exec(rest);requireThat(m,'MIME_PARAMETERS');const key=m[1].toLowerCase();requireThat(!Object.hasOwn(params,key),'DUPLICATE_MIME_PARAMETER');params[key]=m[2]??m[3];rest=rest.slice(m[0].length);
  }
  return {type:first[1].toLowerCase(),params};
}
function decodeBody(body,encoding='7bit',charset='us-ascii'){
  requireThat(['utf-8','us-ascii'].includes(charset.toLowerCase()),'UNSUPPORTED_CHARSET');let bytes;
  switch(encoding.trim().toLowerCase()){
    case '7bit':requireThat(!/[^\x00-\x7f]/.test(body),'INVALID_7BIT');bytes=Buffer.from(body,'latin1');break;
    case '8bit':bytes=Buffer.from(body,'latin1');break;
    case 'base64':{const flat=body.replace(/[ \t\r\n]/g,'');requireThat(/^(?:[A-Za-z0-9+/]{4})*(?:[A-Za-z0-9+/]{2}==|[A-Za-z0-9+/]{3}=)?$/.test(flat),'INVALID_BASE64');bytes=Buffer.from(flat,'base64');requireThat(bytes.toString('base64')===flat,'INVALID_BASE64');break;}
    case 'quoted-printable':{const unfolded=body.replace(/=\r\n/g,'');requireThat(!/=(?![0-9A-Fa-f]{2})/.test(unfolded),'INVALID_QUOTED_PRINTABLE');const a=[];for(let i=0;i<unfolded.length;i++){if(unfolded[i]==='='){a.push(parseInt(unfolded.slice(i+1,i+3),16));i+=2;}else a.push(unfolded.charCodeAt(i));}bytes=Buffer.from(a);break;}
    default:throw new Hold('UNSUPPORTED_TRANSFER_ENCODING');
  }
  requireThat(bytes.length<=LIMITS.decoded,'DECODED_SIZE');if(charset.toLowerCase()==='us-ascii')requireThat(bytes.every(b=>b<128),'INVALID_ASCII');
  let text;try{text=new TextDecoder('utf-8',{fatal:true}).decode(bytes);}catch{throw new Hold('INVALID_UTF8');}
  requireThat(!/[\x00\x01-\x08\x0b\x0c\x0e-\x1f\x7f]/.test(text),'BODY_CONTROL');return text;
}
function mime(raw,state={parts:0,bytes:0},depth=0){
  requireThat(depth<=LIMITS.depth&&++state.parts<=LIMITS.parts,'MIME_COMPLEXITY');const h=headers(raw),t=contentType(h.get('content-type'));
  requireThat(!h.get('content-disposition')||/^inline\s*$/i.test(h.get('content-disposition')),'ATTACHMENT_UNSUPPORTED');
  requireThat(Object.keys(t.params).every(k=>['boundary','charset'].includes(k)),'MIME_PARAMETER_UNSUPPORTED');
  if(t.type==='multipart/alternative'){
    const boundary=t.params.boundary;requireThat(typeof boundary==='string'&&/^[A-Za-z0-9'()+_,./:=?-]{1,70}$/.test(boundary),'MIME_BOUNDARY');requireThat(!h.get('content-transfer-encoding')||/^7bit$/i.test(h.get('content-transfer-encoding')),'MULTIPART_ENCODING');
    const parts=[];let current=null,closed=false;
    for(const line of h.body.split('\r\n')){
      if(line==='--'+boundary||line==='--'+boundary+'--'){
        requireThat(!closed,'MIME_BOUNDARY_AFTER_CLOSE');if(current!==null){requireThat(current.length,'EMPTY_PART');parts.push(current.join('\r\n'));}current=null;
        if(line==='--'+boundary+'--')closed=true;else current=[];
      }else if(current!==null)current.push(line);
      else requireThat(line.trim()==='','MIME_PREAMBLE_UNSUPPORTED');
    }
    requireThat(closed&&parts.length>0,'MIME_UNCLOSED');return parts.flatMap(p=>mime(p,state,depth+1));
  }
  requireThat(['text/plain','text/html'].includes(t.type),'MIME_TYPE_UNSUPPORTED');const text=decodeBody(h.body,h.get('content-transfer-encoding'),t.params.charset);
  state.bytes+=Buffer.byteLength(text);requireThat(state.bytes<=LIMITS.decoded,'DECODED_TOTAL_SIZE');return [{type:t.type,text}];
}
function extractPlain(text){const fields={};for(const line of text.split(/\r?\n/)){
  const m=/^\s*([A-Za-z][A-Za-z _-]*?)\s*:\s*(.*)$/.exec(line);if(!m)continue;const k=alias(m[1]);if(!RESERVED.includes(k))continue;requireThat(!Object.hasOwn(fields,k),'DUPLICATE_RESERVED_FIELD');fields[k]=m[2].trim();
}return fields;}
const entities={amp:'&',lt:'<',gt:'>',quot:'"',apos:"'",nbsp:' ',copy:'©',reg:'®',ndash:'–',mdash:'—',lsquo:'‘',rsquo:'’'};
function htmlText(html){
  requireThat(!/<\s*(script|iframe|object|embed|svg|math)\b/i.test(html),'ACTIVE_HTML_UNSUPPORTED');requireThat(!/<!\s*(ENTITY|DOCTYPE[^>]*(?:SYSTEM|PUBLIC|\[))/i.test(html),'HTML_DECLARATION');
  const text=html.replace(/<!--[\s\S]*?-->/g,'').replace(/<style\b[^>]*>[\s\S]*?<\/style\s*>/gi,'').replace(/<!doctype\s+html\s*>/gi,'').replace(/<\/?(?:div|p|tr|td|th|li|table|br|h[1-6])\b[^>]*>/gi,'\n').replace(/<\/?[A-Za-z][^>]*>/g,'');
  requireThat(!text.includes('<'),'HTML_TOKEN');
  return text.replace(/&(#x[0-9a-f]+|#\d+|[a-z]+);/gi,(_,e)=>{
    if(e[0]==='#'){const cp=e[1].toLowerCase()==='x'?parseInt(e.slice(2),16):parseInt(e.slice(1),10);requireThat(cp>0&&cp<=0x10ffff&&!(cp>=0xd800&&cp<=0xdfff),'HTML_ENTITY');return String.fromCodePoint(cp);}
    requireThat(Object.hasOwn(entities,e.toLowerCase()),'HTML_ENTITY_UNSUPPORTED');return entities[e.toLowerCase()];
  });
}
function extractHtml(html){const text=htmlText(html),lines=text.split(/\r?\n/).map(x=>x.trim()).filter(Boolean);const out={};
  for(let i=0;i<lines.length;i++){
    const inline=/^([A-Za-z][A-Za-z _-]*?)\s*:\s*(.+)$/.exec(lines[i]);const key=alias(inline?inline[1]:lines[i]);if(!RESERVED.includes(key))continue;
    requireThat(!Object.hasOwn(out,key),'DUPLICATE_RESERVED_FIELD');const value=inline?inline[2]:lines[++i];requireThat(value!==undefined&&!RESERVED.includes(alias(value)),'HTML_FIELD_VALUE');out[key]=value;
  }return out;
}
function complete(fields){requireThat(RESERVED.every(k=>typeof fields[k]==='string'&&fields[k].length>0),'RECEIPT_INCOMPLETE');return fields;}
function address(value){const s=value||'';const m=(s.includes('<')?/^[^<>\r\n]*<([^<>\s,;]+@[^<>\s,;]+)>$/:/^([^<>\s,;]+@[^<>\s,;]+)$/).exec(s);requireThat(m,'ADDRESS_FORMAT');return m[1].toLowerCase();}

export function inspectReceiptFields(raw){ensure(raw instanceof Uint8Array&&raw.byteLength<=LIMITS.raw,'RAW_MESSAGE_SIZE');const text=Buffer.from(raw).toString('latin1');ensure(!/\r(?!\n)|(?<!\r)\n/.test(text),'RAW_LINE_ENDINGS');const h=headers(text);const parts=mime(text),plain=parts.filter(p=>p.type==='text/plain'),html=parts.filter(p=>p.type==='text/html');ensure(plain.length===1&&html.length<=1,'AMBIGUOUS_MIME_PARTS');const fields=extractPlain(plain[0].text);if(html.length){const other=extractHtml(html[0].text);for(const k of RESERVED)ensure(fields[k]===other[k],'MIME_ALTERNATIVE_CONFLICT');}return{fields,missing:RESERVED.filter(k=>typeof fields[k]!=='string'||!fields[k]),from:address(h.get('from')),to:address(h.get('to'))};}
export function extractReceiptFields(raw){const parsed=inspectReceiptFields(raw);complete(parsed.fields);return parsed;}

// Called only after full-body Google ARC verification. Not authentication by itself.
// Fixed interpretation for the observed provider multipart profile: derive framing
// from authenticated body bytes, never select a parser using unsigned MIME claims.
export function validateArcMimeRoot(raw,signedHeaders){
  ensure(raw instanceof Uint8Array&&raw.byteLength<=LIMITS.raw,'RAW_MESSAGE_SIZE');
  const text=Buffer.from(raw).toString('latin1');
  ensure(!/\r(?!\n)|(?<!\r)\n/.test(text),'RAW_LINE_ENDINGS');
  const h=headers(text);ensure(h.get('mime-version')==='1.0','ARC_MIME_VERSION');
  if(['content-type','content-transfer-encoding'].every(n=>signedHeaders.includes(n)))return 'signed-root';
  // No alternate unsigned text/html, text/plain or other multipart interpretations.
  const first=/^--([A-Za-z0-9'()+_,./:=?-]{1,70})\r\n/.exec(h.body);
  ensure(first&&!/[^\x00-\x7f]/.test(h.body),'ARC_BODY_FRAMING');
  const t=contentType(h.get('content-type'));
  ensure(t.type==='multipart/alternative'&&Object.keys(t.params).length===1&&t.params.boundary===first[1],'ARC_MIME_BINDING');
  ensure(h.get('content-transfer-encoding')===undefined||h.get('content-transfer-encoding').trim().toLowerCase()==='7bit','ARC_MIME_ENCODING');
  ensure(h.get('content-disposition')===undefined,'ARC_MIME_DISPOSITION');
  // Nested MIME headers are inside the fully covered body; existing strict parser
  // enforces bounded parts/decoding and plain/HTML agreement before context use.
  return 'body-bound-multipart-alternative-v1';
}
