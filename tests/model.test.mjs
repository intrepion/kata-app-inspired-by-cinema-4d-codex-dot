import test from 'node:test';import assert from 'node:assert/strict';import {preset,clones,validate,projectPoint,random,LIMITS} from '../src/model.js';
test('all presets validate',()=>{for(const name of ['tide','orbit','helix'])assert.deepEqual(validate(preset(name)),preset(name));});
test('all layouts produce exact clone count and finite geometry',()=>{for(const layout of ['grid','radial','helix'])for(const count of [6,7,81,144]){const p={...preset(),layout,count};const c=clones(p);assert.equal(c.length,count);assert.ok(c.every(v=>[v.x,v.y,v.z,v.size].every(Number.isFinite)));}});
test('wave motion loops seamlessly',()=>{for(const name of ['tide','orbit','helix']){const p=preset(name),a=clones(p,0),b=clones(p,1);a.forEach((v,i)=>{for(const key of ['x','y','z','size'])assert.ok(Math.abs(v[key]-b[i][key])<1e-8);});}});
test('disabled effectors produce static positions',()=>{const p={...preset(),wave:false,rotation:false,scatter:false};clones(p,0).forEach((v,i)=>{const b=clones(p,.3)[i];for(const k of ['x','y','z'])assert.equal(v[k],b[k]);});});
test('scatter is deterministic by seed and changes with seed',()=>{const p={...preset(),scatter:true,noise:50};assert.deepEqual(clones(p),clones(p));assert.notDeepEqual(clones(p),clones({...p,seed:43}));});
test('falloff suppresses effects outside radius',()=>{const p={...preset(),field:true,fieldRadius:30};const a=clones(p),b=clones({...p,wave:false});a.forEach((v,i)=>{if(v.weight===0)assert.equal(v.y,b[i].y);});});
test('projection preserves origin and finite depth',()=>{assert.deepEqual(projectPoint({x:0,y:0,z:0},38,29),{x:0,y:0,depth:0});assert.ok(Number.isFinite(projectPoint({x:10,y:20,z:30},38,29).depth));});
test('pseudo random stays bounded and deterministic',()=>{for(let i=0;i<200;i++){assert.equal(random(42,i),random(42,i));assert.ok(random(42,i)>=0&&random(42,i)<1);}});
test('rejects malformed imports and every invalid numeric bound',()=>{assert.throws(()=>validate({}));for(const [id,[min,max]]of Object.entries(LIMITS)){assert.throws(()=>validate({...preset(),[id]:min-1}));assert.throws(()=>validate({...preset(),[id]:max+1}));assert.throws(()=>validate({...preset(),[id]:NaN}));}assert.throws(()=>validate({...preset(),layout:'injection'}));assert.throws(()=>validate({...preset(),wave:'true'}));});
test('rejects fractional clone count and strips extra data',()=>{assert.throws(()=>validate({...preset(),count:44.2}));assert.equal(validate({...preset(),extra:'discard'}).extra,undefined);});


test('project imports reject null, invalid names, and unsupported playback speeds',()=>{
 assert.throws(()=>validate(null),/Orbitweave version 1/);
 assert.throws(()=>validate({...preset(),name:42}),/Invalid project name/);
 assert.throws(()=>validate({...preset(),name:'x'.repeat(101)}),/Invalid project name/);
 assert.throws(()=>validate({...preset(),speed:.75}),/Invalid playback speed/);
 for(const speed of [.25,.5,1,2])assert.equal(validate({...preset(),speed}).speed,speed);
});
