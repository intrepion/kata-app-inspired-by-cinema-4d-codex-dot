import test from 'node:test';
import assert from 'node:assert/strict';
import {preset} from '../../src/model.js';

test('scene controls preserve edits on cancelled replacement and render/export the selected composition', async()=>{
 const nodes=new Map(), store=new Map(), events={}, saved=[], ops=[];
 let approve=false, raf, resize, blobError=false, exportedCanvas;
 const noop=()=>{};
 const ctx={arc(){ops.push('arc')},beginPath:noop,closePath:noop,fill:noop,fillRect:noop,lineTo:noop,moveTo:noop,setLineDash(v){ops.push(v)},stroke:noop,createRadialGradient:()=>({addColorStop:noop})};
 const el=id=>{
  if(!nodes.has(id))nodes.set(id,{
   dataset:{}, attrs:{}, type:id==='#count'?'range':'', width:960,height:640,value:'', callbacks:{},classList:{toggle(){}},
   getContext:()=>ctx, getBoundingClientRect:()=>({width:500,height:300}), setPointerCapture(id){this.capture=id},
   addEventListener(n,f){this.callbacks[n]=f;},setAttribute(k,v){this.attrs[k]=v},
   showModal(){this.open=true},close(){this.open=false},
  });
  return nodes.get(id);
 };
 const orbit=el('orbit'), helix=el('helix'); orbit.dataset.preset='orbit';helix.dataset.layout='helix';
 const canvas=el('#canvas'); const doc={
  querySelector:id=>['#yaw','#pitch','#seed','#speedValue'].includes(id)?null:el(id),querySelectorAll:s=>s==='[data-preset]'?[orbit]:[helix],
  activeElement:{tagName:'BODY'},
  createElement(tag){if(tag==='a')return {click(){saved.push(this.download)}}; return exportedCanvas={getContext:()=>ctx,toBlob(cb,type){assert.equal(type,'image/png');cb(blobError?null:new Blob(['test']));}};}
 };
 const URLCtor=globalThis.URL;
 Object.assign(globalThis,{
  document:doc,window:{devicePixelRatio:3,addEventListener:(n,f)=>events[n]=f},
  localStorage:{getItem:()=>'{damaged',setItem:(k,v)=>store.set(k,v)},confirm:()=>approve,
  ResizeObserver:class{constructor(f){resize=f} observe(){}},
  requestAnimationFrame(f){raf=f;return 1},cancelAnimationFrame:noop,
  URL:class extends URLCtor{static createObjectURL(){return 'blob:fixture'} static revokeObjectURL(){}},
  setTimeout:noop
 });
 await import('../../src/app.js');
 const state=()=>JSON.parse(store.get('kata-orbitweave-v1'));
 assert.match(el('#status').textContent,/Could not restore/);
 resize();assert.equal(canvas.width,1000);assert.equal(canvas.height,600);
 window.devicePixelRatio=undefined;resize();
 assert.equal(canvas.width,500);assert.equal(canvas.height,300);
 assert.match(el('#twistValue').textContent,/°$/);
 const previousStartSize=el('#objectCount').textContent;
 events.keydown({ctrlKey:true,shiftKey:true,key:'z',preventDefault:noop});
 assert.equal(el('#objectCount').textContent,previousStartSize);
 const count=el('#count'); count.value='12';count.callbacks.input();count.callbacks.change();
 assert.equal(state().count,12);assert.match(el('#objectCount').textContent,/12/);
 orbit.onclick();assert.equal(state().count,12);
 approve=true;orbit.onclick();assert.equal(state().shape,'sphere');assert.ok(ops.includes('arc'));
 helix.onclick();assert.equal(state().layout,'helix');assert.equal(helix.attrs['aria-pressed'],'true');
 const field=el('#field');field.checked=true;field.onchange({target:field});assert.equal(state().field,true);
 assert.ok(ops.some(o=>Array.isArray(o)&&o.length===2));
 el('#grid').onclick();assert.equal(el('#grid').attrs['aria-pressed'],'false');
 const previous=state().yaw;canvas.onpointerdown({clientX:0,clientY:0,pointerId:7});
 canvas.onpointermove({clientX:30,clientY:10});canvas.onpointerup();assert.equal(canvas.capture,7);assert.ok(state().yaw>previous);
 canvas.callbacks.keydown({key:'ArrowLeft',preventDefault:noop});assert.ok(state().yaw<previous+13.5);
 el('#play').onclick();assert.equal(el('#play').attrs['aria-label'],'Pause motion');
 raf(performance.now()+250);assert.notEqual(el('#phase').value,'0');
 el('#rewind').onclick();assert.equal(el('#phase').value,'0');
 const pending=raf;
 el('#play').onclick();assert.equal(el('#play').attrs['aria-label'],'Play motion');
 pending(performance.now()+800);
 assert.equal(el('#phase').value,'0','a late canceled animation callback cannot advance the scene');
 el('#export').onclick();assert.deepEqual([exportedCanvas.width,exportedCanvas.height],[1800,1200]);assert.equal(saved.at(-1),'orbitweave-frame.png');
 blobError=true;el('#export').onclick();assert.match(el('#status').textContent,/PNG export failed/);assert.equal(saved.length,1);
 const file=el('#file');file.value='project'; file.files=[{size:90,text:async()=>JSON.stringify(preset('helix'))}];
 await file.onchange({target:file});assert.equal(state().name,'Glacier spiral');
 let warning=false;events.beforeunload({preventDefault(){warning=true}});assert.equal(warning,true);
 events.keydown({ctrlKey:true,key:'s',preventDefault:noop});assert.equal(saved.at(-1),'orbitweave-project.orbitweave');
 warning=false;events.beforeunload({preventDefault(){warning=true}});assert.equal(warning,false);
 const history=state();
 const key=(details)=>{let prevented=false;events.keydown({preventDefault(){prevented=true},...details});return prevented;};
 el('#help').onclick();
 assert.equal(key({ctrlKey:true,key:'s'}),false,'open modal owns save shortcuts');
 assert.equal(saved.length,2);
 el('#closeHelp').onclick();
 doc.activeElement.tagName='INPUT';
 assert.equal(key({code:'Space'}),false,'space in a text input does not play');
 doc.activeElement.tagName='BODY';
 assert.equal(key({code:'Space'}),true);
 assert.equal(el('#play').attrs['aria-label'],'Pause motion');
 assert.equal(key({code:'Space'}),true);
 assert.equal(el('#play').attrs['aria-label'],'Play motion');
 assert.equal(key({key:'q',code:'KeyQ'}),false);
 const name=el('#projectName');name.value='  ';name.onchange({target:name});
 assert.equal(state().name,'Untitled composition');
 assert.equal(key({metaKey:true,key:'z'}),true);
 assert.deepEqual(state(),history);
 assert.equal(key({metaKey:true,key:'z',shiftKey:true}),true);
 assert.equal(state().name,'Untitled composition');
 const beforeLarge=state();file.files=[{size:100001,text:async()=>assert.fail('Oversized project read')}];
 await file.onchange({target:file});assert.match(el('#status').textContent,/smaller than 100 KB/);
 assert.deepEqual(state(),beforeLarge);
 const lastYaw=state().yaw;
 for(const key of ['ArrowRight','ArrowUp','ArrowDown'])canvas.callbacks.keydown({key,preventDefault:noop});
 assert.equal(state().yaw,lastYaw+5);
 assert.equal(state().pitch,beforeLarge.pitch);

 const beforeCancel=state();
 canvas.onpointermove({clientX:50,clientY:20});
 canvas.onpointerdown({clientX:0,clientY:0,pointerId:8});
 canvas.onpointermove({clientX:10,clientY:5});
 canvas.onpointercancel();
 canvas.onpointerup();
 assert.deepEqual(state(),beforeCancel,'cancelled gestures do not persist');
 for(const key of ['+','-','Escape']) {
  let prevented=false;
  canvas.callbacks.keydown({key,preventDefault(){prevented=true}});
  assert.equal(prevented,key!=='Escape');
 }
 el('#resetView').onclick();
 assert.deepEqual([state().yaw,state().pitch],[38,29]);
 const preserved=state();
 approve=false;
 file.value='chosen'; file.files=[{size:90,text:async()=>JSON.stringify(preset('orbit'))}];
 await file.onchange({target:file});
 assert.equal(file.value,'');
 assert.deepEqual(state(),preserved,'declining a valid import retains camera edits');
 file.files=[]; await file.onchange({target:file});
 assert.deepEqual(state(),preserved);
 count.callbacks.pointerdown();count.value='20';count.callbacks.input();
 count.value='21';count.callbacks.input();count.callbacks.change();
 assert.equal(state().count,21);
 el('#undo').onclick();assert.deepEqual(state(),preserved,'drag history stores one original state');
 el('#redo').onclick();assert.equal(state().count,21);
 for(let i=0;i<51;i++){
  const name=el('#projectName');name.value='Composition '+i;name.onchange({target:name});
 }
 for(let i=0;i<51;i++)el('#undo').onclick();
 assert.equal(state().name,'Composition 0');
 assert.equal(el('#undo').disabled,true);

});
