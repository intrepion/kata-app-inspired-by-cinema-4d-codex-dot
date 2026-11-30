import {spawn} from 'node:child_process';
import {once} from 'node:events';
import {fileURLToPath} from 'node:url';
import test from 'node:test';
import assert from 'node:assert/strict';

test('loopback preview serves its editor, handles HEAD and reports missing resources',{timeout:7000},async t=>{
 const child=spawn(process.execPath,[...(process.env.ORBITWEAVE_COVERAGE_PRELOAD ? ['--import', process.env.ORBITWEAVE_COVERAGE_PRELOAD] : []),'--input-type=module','-e',
   "const {server}=await import(process.argv[1]);process.once('message',()=>server.close(()=>process.exit(0)));",new URL('../../server.mjs',import.meta.url).href],
   {cwd:fileURLToPath(new URL('../../',import.meta.url)),env:{...process.env,PORT:'0',HOST:'127.0.0.1'},stdio:['ignore','pipe','pipe','ipc']});
 const done=once(child,'exit');
 t.after(async()=>{if(child.exitCode===null&&child.connected)child.send('stop');await done;});
 const [ready]=await Promise.race([once(child.stdout,'data'),done.then(([code])=>{throw Error('Server exited: '+code+' '+child.stderr.read());})]);
 const m=/http:\/\/127\.0\.0\.1:(\d+)/.exec(String(ready));
 assert.ok(m&&Number(m[1])>0);
 const request=(path,method='GET')=>fetch(m[0]+path,{method,signal:AbortSignal.timeout(1200)});
 const doc=await request('/');
 assert.equal(doc.status,200);
 assert.match(doc.headers.get('content-type'),/text\/html/);
 assert.match(await doc.text(),/Orbitweave/);
 const script=await request('/src/model.js','HEAD');
 assert.equal(script.status,200);
 assert.match(script.headers.get('content-type'),/javascript/);
 assert.equal(await script.text(),'');
 const missing=await request('/missing');
 assert.equal(missing.status,404);
 assert.equal(await missing.text(),'Not found');
});
