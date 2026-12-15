import assert from 'node:assert/strict';
import {spawn} from 'node:child_process';
import {once} from 'node:events';
import {readFile} from 'node:fs/promises';
import {test} from 'node:test';
import {chromium} from 'playwright';

test('motion controls, autosave and real downloads work in the live editor',{timeout:45000},async()=>{
 const server=spawn(process.execPath,['server.mjs','--host','127.0.0.1','--port','0'],
  {cwd:new URL('../../',import.meta.url),stdio:['ignore','pipe','inherit']});
 let browser;
 try{
  const [output]=await once(server.stdout,'data',{signal:AbortSignal.timeout(5000)});
  const origin=/http:\/\/127\.0\.0\.1:\d+/.exec(String(output))?.[0];
  assert.ok(origin);
  browser=await chromium.launch({executablePath:process.env.CHROMIUM_EXECUTABLE||undefined});
  const page=await browser.newPage({viewport:{width:1220,height:820},acceptDownloads:true});
  const errors=[];
  page.on('pageerror',err=>errors.push(err.message));
  await page.route('**/*',route=>route.request().url().startsWith(origin+'/')?route.continue():route.abort());
  await page.goto(origin+'/');
  const canvas=page.locator('#canvas'), name=page.locator('#projectName'), play=page.locator('#play');
  assert.match(await page.locator('#objectCount').textContent(),/^81 instances/);
  const frame=()=>canvas.evaluate(c=>{
   const rgba=c.getContext('2d').getImageData(0,0,c.width,c.height).data;
   return [c.width,c.height,rgba.reduce((h,b)=>Math.imul(h^b,16777619)>>>0,2166136261)];
  });
  const before=await frame();
  assert.ok(before[0]>0&&before[1]>0);
  await name.fill('Loopback studio');await name.press('Tab');
  await page.locator('[data-layout="helix"]').click();
  await page.locator('#shape').selectOption('sphere');
  await page.locator('#field').check();
  assert.notEqual((await frame())[2],before[2],'new scene must paint different pixels');
  await play.click();
  await page.waitForFunction(()=>Number(document.querySelector('#phase').value)>0);
  assert.equal(await play.getAttribute('aria-label'),'Pause motion');
  await play.click();
  assert.equal(await play.getAttribute('aria-label'),'Play motion');
  await page.locator('#rewind').click();
  assert.equal(await page.locator('#phase').inputValue(),'0');
  const download=async id=>{
   const waiting=page.waitForEvent('download');
   await page.locator(id).click();
   const file=await waiting;
   return {name:file.suggestedFilename(),bytes:await readFile(await file.path())};
  };
  const png=await download('#export');
  assert.equal(png.name,'orbitweave-frame.png');
  assert.equal(png.bytes.subarray(0,8).toString('hex'),'89504e470d0a1a0a');
  assert.deepEqual([png.bytes.readUInt32BE(16),png.bytes.readUInt32BE(20)],[1800,1200]);
  const project=await download('#save');
  assert.equal(project.name,'orbitweave-project.orbitweave');
  const data=JSON.parse(project.bytes);
  assert.deepEqual([data.name,data.layout,data.shape,data.field],['Loopback studio','helix','sphere',true]);
  await page.reload();
  assert.equal(await name.inputValue(),'Loopback studio');
  assert.equal(await page.locator('[data-layout="helix"]').getAttribute('aria-pressed'),'true');
  assert.deepEqual(errors,[]);
 }finally{
  if(browser)await browser.close();
  if(server.exitCode===null&&server.signalCode===null){
   const done=once(server,'exit');server.kill();await done;
  }
 }
});
