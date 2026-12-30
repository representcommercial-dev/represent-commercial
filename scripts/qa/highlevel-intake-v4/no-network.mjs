// Preload before the offline tests. An unexpected networking attempt fails the run.
import http from 'node:http';import https from 'node:https';import net from 'node:net';import tls from 'node:tls';import dgram from 'node:dgram';import {syncBuiltinESMExports} from 'node:module';
let attempts=0;const deny=()=>{attempts++;throw Error('OFFLINE_NETWORK_DISABLED');};
globalThis.fetch=deny;globalThis.WebSocket=class{constructor(){deny();}};
http.request=deny;http.get=deny;https.request=deny;https.get=deny;net.connect=deny;net.createConnection=deny;net.Socket.prototype.connect=deny;tls.connect=deny;dgram.createSocket=deny;syncBuiltinESMExports();
process.on('exit',()=>{if(attempts){process.stderr.write('Unmocked network attempts: '+attempts+'\n');process.exitCode=1;}});
