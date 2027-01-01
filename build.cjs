const fs=require('node:fs'),crypto=require('node:crypto'),path=require('node:path');
process.chdir(__dirname);
const leap=require('./tools/leap.cjs');
const read=f=>fs.readFileSync('src/'+f,'utf8').replace(/\r\n/g,'\n');
const sha256=buf=>crypto.createHash('sha256').update(buf).digest('hex');
const {files,loadArtwork}=require('./tools/artwork.cjs');
function commitOutputs(outputs,staleFiles=[]){
  const stamp=process.pid+'.'+Date.now();
  const staged=[],committed=[];
  let skipped=0,cleaned=0;
  let currentTmp=null;
  try{
    for(const {file,content} of outputs){
      const buf=Buffer.isBuffer(content)?content:Buffer.from(content,'utf8');
      if(fs.existsSync(file)){
        const current=fs.readFileSync(file);
        if(current.length===buf.length&&Buffer.compare(current,buf)===0){
          skipped++;
          continue;
        }
      }
      fs.mkdirSync(path.dirname(file),{recursive:true});
      const tmp=file+'.tmp.'+stamp;
      currentTmp=tmp;
      fs.writeFileSync(tmp,buf);
      currentTmp=null;
      staged.push({file,tmp,bak:file+'.bak.'+stamp,hadOrig:false});
    }
    for(const item of staged){
      if(fs.existsSync(item.file)){
        fs.renameSync(item.file,item.bak);
        item.hadOrig=true;
      }
      fs.renameSync(item.tmp,item.file);
      committed.push(item);
    }
  }catch(e){
    const rollbackErrors=[];
    if(currentTmp){
      try{if(fs.existsSync(currentTmp))fs.unlinkSync(currentTmp)}catch(re){rollbackErrors.push('cleanup '+currentTmp+': '+re.message)}
    }
    for(let i=committed.length-1;i>=0;i--){
      const item=committed[i];
      try{if(fs.existsSync(item.file))fs.unlinkSync(item.file)}catch(re){rollbackErrors.push('unlink '+item.file+': '+re.message)}
      if(item.hadOrig)try{fs.renameSync(item.bak,item.file)}catch(re){rollbackErrors.push('restore '+item.bak+' -> '+item.file+': '+re.message)}
    }
    for(const item of staged){
      if(item.hadOrig&&fs.existsSync(item.bak)&&!fs.existsSync(item.file)){
        try{fs.renameSync(item.bak,item.file)}catch(re){rollbackErrors.push('restore '+item.bak+' -> '+item.file+': '+re.message)}
      }
      try{if(fs.existsSync(item.tmp))fs.unlinkSync(item.tmp)}catch(re){rollbackErrors.push('cleanup '+item.tmp+': '+re.message)}
    }
    if(rollbackErrors.length)throw Error('Build commit failed: '+e.message+' | Rollback incomplete: '+rollbackErrors.join('; '),{cause:e});
    throw e;
  }
  // All swaps succeeded. Once a backup has been removed a rollback would
  // discard the new file as well. Collect cleanup errors outside that scope.
  const cleanupErrors=[];
  for(const item of committed)if(item.hadOrig){
    try{fs.unlinkSync(item.bak)}
    catch(e){cleanupErrors.push('Backup '+item.bak+': '+e.message)}
  }
  for(const stale of staleFiles)if(fs.existsSync(stale)){
    try{fs.unlinkSync(stale);cleaned++}
    catch(e){cleanupErrors.push('Stale asset '+stale+': '+e.message)}
  }
  if(cleanupErrors.length)throw Error('Build installed. Cleanup incomplete: '+cleanupErrors.join(' | '));
  return {written:committed.length,skipped,cleaned};
}
const assetRoot='build/v03assets';
const directory=path.join(assetRoot,'art');
if(files.length!==162)throw Error('Unexpected artwork count');
if(new Set(files).size!==files.length)throw Error('Duplicate art entry');
const expectedAssetRel=new Set(['index.html','leap.bin','Material-Symbols-LICENSE.txt',...files.map(f=>'art/'+f)]);
const staleFiles=[];
function collectStale(dir,prefix=''){
  if(!fs.existsSync(dir))return;
  for(const ent of fs.readdirSync(dir,{withFileTypes:true})){
    const rel=prefix?prefix+'/'+ent.name:ent.name;
    const full=path.join(dir,ent.name);
    if(ent.isDirectory()){
      collectStale(full,rel);
    }else if(!expectedAssetRel.has(rel)){
      staleFiles.push(full);
    }
  }
}
collectStale(assetRoot);
// Validate and assemble everything in memory before modifying any deliverable file.
const leapBin=require('./tools/leapFrames.cjs')();
const loadedArt=files.map(loadArtwork);
const licenseText=fs.readFileSync('src/Material-Symbols-LICENSE.txt');
const pages=[];
const attribution=['LICENSE','THIRD_PARTY_NOTICES.md','src/Material-Symbols-LICENSE.txt','licenses/OFL-NotoSansSC.txt'].map(f=>fs.readFileSync(f,'utf8')).join('\n\n');
if(/<\/template/i.test(attribution))throw Error('Unexpected notice markup');
function source(name){
  let s=read(name);
  if(name==='core.js'){
      const start=s.indexOf('// BEGIN historical fixtures'),end=s.indexOf('// END historical fixtures');
      if(start<0||end<start)throw Error('Missing test fixture boundary');
      s=s.slice(0,start)+s.slice(end+'// END historical fixtures'.length);
      s=s.replace("seed('2000-01-01',false).accounts","ids.map(id=>({id,name:aliases[id][0]}))").replace('parse,seed};','parse};');
  }
  return s;
}
for(const native of [false,true]){
  const art=loadedArt.map(({name,id,type,data})=>native
    ?`.art-${id}{background-image:url("art/${name}")}`
    :`.art-${id}{background-image:url("data:image/${type};base64,${data.toString('base64')}")}`).join('\n');
  const css=['style.css','home.css','pages.css','sheets.css','edition3.css','cards.css','livefx.css','flow.css','depth.css','glass.css','private.css'].map(read).join('\n')+'\n'+art;
  if(/<\/style/i.test(css))throw Error('CSS bundle contains closing </style> tag');
  const opening=`'use strict';\nconst NATIVE=${native};\n`+read('opening.js');
  const script=`'use strict';\nconst leapSpec=${JSON.stringify(leap.mark)};\n`+leap.webIntro+'\n'+['core.js','savings.js','query.js','quotes.js','providers.js','symbols.js','icons.js','services.js','app.js','forex.js','screens.js','cards.js','marks.js','livefx.js','sheets.js','pickers.js','motion.js','intro.js','search.js','rows.js','glass.js','private.js','recurring.js','actions.js'].map(source).join('\n');
  if(/F\.seed\(|function seed\(|校园食堂|模拟付款提醒|yubai-v1-demo-2/.test(script))throw Error('Unexpected preview data in release');
  if(/<\/script/i.test(opening)||/<\/script/i.test(script))throw Error('JS bundle contains closing </script> tag');
  new Function(opening);
  new Function(opening+'\n'+script);
  const openHash=crypto.createHash('sha256').update(opening).digest('base64');
  const hash=crypto.createHash('sha256').update(script).digest('base64');
  const page=read('shell.html').replace('</body>',()=>'<template id="licenses">'+attribution.replaceAll('&','&amp;').replaceAll('<','&lt;')+'</template></body>').replace('__OPEN_HASH__',openHash).replace('__OPEN__',()=>opening).replace('__HASH__',hash).replace('__CONNECT__',native?"'none'":"https:").replace('__CSS__',()=>css).replace('__JS__',()=>script);
  if(/__OPEN_HASH__|__OPEN__|__HASH__|__CONNECT__|__CSS__|__JS__/.test(page))throw Error('Template token not replaced');
  pages.push({name:native?'build/v03assets/index.html':'yubai.html',page});
}
const assetOutputs=[
  ...loadedArt.map(({name,data})=>({rel:'art/'+name,file:path.join(directory,name),content:data})),
  {rel:'leap.bin',file:path.join(assetRoot,'leap.bin'),content:leapBin},
  {rel:'Material-Symbols-LICENSE.txt',file:path.join(assetRoot,'Material-Symbols-LICENSE.txt'),content:licenseText},
  {rel:'index.html',file:path.join(assetRoot,'index.html'),content:Buffer.from(pages.find(p=>p.name==='build/v03assets/index.html').page,'utf8')}
].sort((a,b)=>a.rel.localeCompare(b.rel));
const manifestContent='{\n  "version": 1,\n  "assets": [\n'
  +assetOutputs.map(({rel,content})=>`    {"path":${JSON.stringify(rel)},"sha256":${JSON.stringify(sha256(content))}}`).join(',\n')
  +'\n  ]\n}\n';
const outputs=[
  ...assetOutputs.map(({file,content})=>({file,content})),
  {file:'build/v03assets.manifest.json',content:manifestContent},
  {file:'yubai.html',content:pages.find(p=>p.name==='yubai.html').page}
];
const stats=commitOutputs(outputs,staleFiles);
for(const {name,page} of pages)console.log(name,Buffer.byteLength(page));
console.log('outputs written='+stats.written+' skipped='+stats.skipped+' cleaned='+stats.cleaned+' manifest='+assetOutputs.length);
