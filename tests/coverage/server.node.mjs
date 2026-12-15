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
 const license=await request('/LICENSE');
 assert.equal(license.status,200);
 assert.equal(license.headers.get('content-type'),'application/octet-stream');
 assert.match(await license.text(),/MIT License/);
 const post=await request('/','POST');
 assert.equal(post.status,405);assert.equal(post.headers.get('allow'),'GET, HEAD');
 for(const name of ['/.hidden-fixture','/name%00','/name%5C']){
  const invalid=await request(name);assert.equal(invalid.status,404);assert.equal(await invalid.text(),'Not found');
 }
 const missing=await request('/missing');
 assert.equal(missing.status,404);
 assert.equal(await missing.text(),'Not found');
});


for(const useFlags of [true,false]){
 test('loopback preview '+(useFlags?'uses explicit CLI address arguments':'chooses the default address arguments'),{timeout:7000},async t=>{
  const instrument=process.env.ORBITWEAVE_COVERAGE_PRELOAD;
  const serverURL=new URL('../../server.mjs',import.meta.url).href;
  const code=`
   import {Server} from 'node:http';
   const real=Server.prototype.listen;
   Server.prototype.listen=function(port,host,fn){
    process.send({requestedPort:port,requestedHost:host});
    return real.call(this,0,host,fn);
   };
   const {server}=await import(${JSON.stringify(serverURL)});
   process.once('message',()=>server.close(()=>process.exit(0)));
  `;
  const env={...process.env};
  if(useFlags){env.PORT='unsupported';env.HOST='unsupported';}else{delete env.PORT;delete env.HOST;}
  const child=spawn(process.execPath,[...(instrument?['--import',instrument]:[]),'--input-type=module','-e',code,
    '--','fixture-entry',...(useFlags?['--port','0','--host','127.0.0.1']:[])],
    {cwd:fileURLToPath(new URL('../../',import.meta.url)),env,stdio:['ignore','pipe','pipe','ipc']});
  const done=once(child,'exit');
  t.after(async()=>{if(child.exitCode===null&&child.connected)child.send('stop');await done;});
  const [message,output]=await Promise.all([
    once(child,'message',{signal:AbortSignal.timeout(2500)}),
    once(child.stdout,'data',{signal:AbortSignal.timeout(2500)}),
  ]);
  assert.deepEqual(message[0],{requestedPort:useFlags?0:4314,requestedHost:'127.0.0.1'});
  const address=/http:\/\/127\.0\.0\.1:\d+/.exec(String(output[0]))?.[0];
  assert.ok(address);
  const res=await fetch(address+'/',{signal:AbortSignal.timeout(1500)});
  assert.equal(res.status,200);assert.match(await res.text(),/Orbitweave/);
 });
}
