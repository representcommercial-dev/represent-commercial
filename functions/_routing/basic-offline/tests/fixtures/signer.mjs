// Independent synthetic signer for tests. Does NOT import the verifier/canonicalizers.
// Ephemeral test keys only; never provider keys. No network or delivery capability.
import {generateKeyPairSync,createHash,sign} from 'node:crypto';
export const SECOND=1800000000;
export const POLICY={signingDomain:'web3forms.com',sender:'notify@web3forms.com',recipient:'enquiries@represent.au',minRsaBits:2048,maxAgeSeconds:3600,futureSkewSeconds:30,lookupTimeoutMs:50}; // FIXTURE POLICY ONLY
export const rsa=generateKeyPairSync('rsa',{modulusLength:2048});
export const ed=generateKeyPairSync('ed25519');
export const edWrong=generateKeyPairSync('ed25519');
export const weak=generateKeyPairSync('rsa',{modulusLength:1024});
export const wrong=generateKeyPairSync('rsa',{modulusLength:2048});
export function txt(pair=rsa,extra='') {
  const raw=pair.publicKey.export({type:'spki',format:'der'});
  const type=pair.publicKey.asymmetricKeyType;
  return 'v=DKIM1; k='+type+'; p='+(type==='ed25519'?raw.subarray(-32):raw).toString('base64')+(extra?'; '+extra:'');
}
function head(raw,relaxed) {
  if(!relaxed)return raw+'\r\n';
  const [name,...values]=raw.split(':');
  return name.toLowerCase()+':'+values.join(':').split('\r\n').join('').replace(/[\t ]+/g,' ').trim()+'\r\n';
}
function body(raw,relaxed) {
  let lines=raw.split('\r\n');
  if(relaxed) lines=lines.map(line=>line.replace(/[\t ]+$/,'').replace(/[\t ]+/g,' '));
  while(lines.length&&lines.at(-1)==='')lines.pop();
  return lines.length?lines.join('\r\n')+'\r\n':relaxed?'':'\r\n';
}
export function unsigned(text='Synthetic receipt body\r\n') {
  return Buffer.from('From: Represent Commercial Website <notify@web3forms.com>\r\nTo: enquiries@represent.au\r\nDate: Fri, 15 Jan 2027 08:00:00 +0000\r\nSubject: Synthetic offline enquiry - NEVER SENT\r\nMessage-ID: <synthetic-message@routing.test>\r\nMIME-Version: 1.0\r\nContent-Type: text/plain; charset=utf-8\r\nContent-Transfer-Encoding: 8bit\r\n\r\n'+text);
}
export function signMail(raw=unsigned(),{pair=rsa,algorithm=pair.publicKey.asymmetricKeyType==='rsa'?'rsa-sha256':'ed25519-sha256',canon='relaxed/relaxed',domain='web3forms.com',selector='synthetic',timestamp=SECOND,expiry,omit=[],extraTags='',oversign=[],foldB=false}={}) {
  const s=raw.toString('latin1'),at=s.indexOf('\r\n\r\n');
  const hs=s.slice(0,at).split(/\r\n(?![ \t])/), payload=s.slice(at+4), modes=canon.split('/');
  const selected=hs.filter(h=>!omit.includes(h.slice(0,h.indexOf(':')).toLowerCase()));
  const names=selected.map(h=>h.slice(0,h.indexOf(':')).toLowerCase()).concat(oversign);
  const bh=createHash('sha256').update(body(payload,modes[1]==='relaxed'),'latin1').digest('base64');
  let header='DKIM-Signature: v=1; a='+algorithm+'; c='+canon+'; d='+domain+'; s='+selector+'; t='+timestamp+(expiry===undefined?'':'; x='+expiry)+'; h='+names.join(':')+'; bh='+bh+'; '+extraTags+'b=';
  // h selection is bottom-up; repeated names beyond the existing count oversign absence.
  const seen=new Map(), signed=[];
  for(const n of names) { const options=hs.filter(h=>h.slice(0,h.indexOf(':')).toLowerCase()===n).reverse(); const i=seen.get(n)||0;seen.set(n,i+1);if(options[i])signed.push(options[i]); }
  const input=Buffer.from(signed.map(h=>head(h,modes[0]==='relaxed')).join('')+head(header,modes[0]==='relaxed').slice(0,-2),'latin1');
  const b=sign(algorithm==='ed25519-sha256'?null:'RSA-SHA256',algorithm==='ed25519-sha256'?createHash('sha256').update(input).digest():input,pair.privateKey).toString('base64');
  if(foldB)header+='\r\n\t'+b.match(/.{1,60}/g).join('\r\n\t')+'\r\n\t'; else header+=b;
  return Buffer.concat([Buffer.from(header+'\r\n','latin1'),raw]);
}
export const resolver=(record=txt())=>async()=>[[record]];
