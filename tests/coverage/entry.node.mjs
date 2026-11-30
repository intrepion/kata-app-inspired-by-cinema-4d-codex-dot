import test from 'node:test';
import assert from 'node:assert/strict';

test('compositions persist through edit, undo and redo; invalid import preserves the working state',async()=>{
 const nodes=new Map(), store=new Map();
 const noop=()=>{};
 const ctx={arc:noop,beginPath:noop,closePath:noop,fill:noop,fillRect:noop,lineTo:noop,moveTo:noop,setLineDash:noop,stroke:noop,createRadialGradient:()=>({addColorStop:noop})};
 const el=id=>{if(!nodes.has(id))nodes.set(id,{width:960,height:640,type:'',value:'',getContext:()=>ctx,addEventListener:noop,setAttribute:noop});return nodes.get(id);};
 const doc={querySelector:el,querySelectorAll:()=>[]};
 Object.assign(globalThis,{document:doc,window:{addEventListener:noop},ResizeObserver:class{observe(){}},localStorage:{getItem:k=>store.get(k)??null,setItem:(k,v)=>store.set(k,v)}});
 try{
  await import('../../src/app.js');
  const key='kata-orbitweave-v1', title=el('#sceneTitle'), name=el('#projectName'), initial=title.textContent;
  assert.ok(initial);
  assert.equal(el('#undo').disabled,true);
  name.value='  Blue spiral  ';
  name.onchange({target:name});
  assert.equal(title.textContent,'Blue spiral');
  assert.equal(JSON.parse(store.get(key)).name,'Blue spiral');
  el('#undo').onclick();
  assert.equal(title.textContent,initial);
  assert.equal(JSON.parse(store.get(key)).name,initial);
  el('#redo').onclick();
  assert.equal(title.textContent,'Blue spiral');
  assert.equal(JSON.parse(store.get(key)).name,'Blue spiral');
  const before=store.get(key), f=el('#file');
  f.value='invalid.orbitweave';f.files=[{size:2,text:async()=>'{!'}];
  await f.onchange({target:f});
  assert.match(el('#status').textContent,/Could not open project/);
  assert.equal(f.value,'');
  assert.equal(title.textContent,'Blue spiral');
  assert.equal(store.get(key),before);
 }finally{for(const k of ['document','window','ResizeObserver','localStorage'])delete globalThis[k];}
});
