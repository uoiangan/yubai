const test=require('node:test'),vm=require('node:vm'),assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path');
const source=fs.readFileSync(path.join(__dirname,'../build.cjs'),'utf8');
const code=source.slice(source.indexOf('function commitOutputs('),source.indexOf("const assetRoot="));
function probe(fault){
  const files=new Map([['a','old1'],['b','old2'],['stale','stale']].map(([n,s])=>[n,Buffer.from(s)]));
  const fixture={
    existsSync:f=>files.has(f),readFileSync:f=>files.get(f),mkdirSync(){},
    writeFileSync:(f,buf)=>files.set(f,buf),
    renameSync(from,to){
      if(fault==='swap'&&to==='b'&&from.startsWith('b.tmp.'))throw Error('swap failed');
      assert.ok(files.has(from),'missing '+from);files.set(to,files.get(from));files.delete(from);
    },
    unlinkSync(f){
      if(fault==='backup'&&f.startsWith('b.bak.'))throw Error('backup locked');
      if(fault==='stale'&&f==='stale')throw Error('stale locked');
      files.delete(f);
    }
  };
  const commit=vm.runInNewContext(code+';commitOutputs',{fs:fixture,path,Buffer,process:{pid:22}});
  const run=()=>commit([{file:'a',content:'new1'},{file:'b',content:'new2'}],['stale']);
  return {run,files,pages:()=>['a','b'].map(f=>files.get(f)?.toString())};
}
test('failed swap restores both originals',()=>{
 const x=probe('swap');assert.throws(x.run,/swap failed/);
 assert.deepEqual(x.pages(),['old1','old2']);
 assert.equal(x.files.size,3);
});
for(const mode of ['backup','stale'])test('cleanup failure preserves installed pages and reports '+mode,()=>{
 const x=probe(mode);
 assert.throws(x.run,new RegExp(mode+' locked'));
 assert.deepEqual(x.pages(),['new1','new2']);
});
test('success removes temporary files and stale output',()=>{
 const x=probe();const result=x.run();assert.equal(result.written,2);assert.equal(result.cleaned,1);
 assert.deepEqual(x.pages(),['new1','new2']);assert.equal(x.files.size,2);
});
