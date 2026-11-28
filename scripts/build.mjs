import {mkdir,copyFile,cp,rm} from 'node:fs/promises';
await rm('dist',{recursive:true,force:true}); await mkdir('dist',{recursive:true});
for(const file of ['index.html','styles.css','favicon.svg','app.json','LICENSE','.nojekyll']) await copyFile(file,`dist/${file}`);
await mkdir('dist/src',{recursive:true});
for(const file of ['app.js','model.js'])await copyFile('src/'+file,'dist/src/'+file); await cp('docs/screenshots','dist/docs/screenshots',{recursive:true});
console.log('Built static app in dist/. Serve via HTTP.');
