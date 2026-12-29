// Local regression preload. No credentials, installation, deployment or provider calls.
import net from 'node:net';
import http from 'node:http';
import https from 'node:https';
import tls from 'node:tls';
import dgram from 'node:dgram';
let attempts=0;
function blocked(){attempts++;throw Error('REGRESSION_NETWORK_FORBIDDEN');}
globalThis.fetch=blocked;
net.connect=net.createConnection=blocked;
net.Socket.prototype.connect=blocked;
http.request=http.get=https.request=https.get=tls.connect=dgram.createSocket=blocked;
process.on('exit',()=>{if(attempts){console.error('Blocked network attempts: '+attempts);process.exitCode=1;}});
