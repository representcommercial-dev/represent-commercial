import {createContextEndpoint} from './candidate/functions/_routing/contact-note/context-endpoint.mjs';
import {ReceiptContexts} from './candidate/functions/_routing/contact-note/receipt-bridge.js';
export default {async fetch(request,env){const contexts=new ReceiptContexts({db:env.JOURNAL,key:new Uint8Array(32).fill(17),epoch:'OFFLINE-WORKER',validityMs:60000});return createContextEndpoint({contexts,origin:'https://represent.au',enabled:true,admit:async()=>true})(request);}};
