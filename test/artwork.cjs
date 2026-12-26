const test=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs');
const {files,loadArtwork}=require('../tools/artwork.cjs');

test('All 162 offline drawings are distinct, deterministic and self-contained',()=>{
  assert.equal(files.length,162);
  assert.equal(new Set(files).size,162);
  const shapes=new Set();
  for(const name of files){
    const asset=loadArtwork(name),svg=asset.data.toString('utf8');
    assert.equal(name,asset.id+'.svg');
    assert.equal(asset.type,'svg+xml');
    assert.match(svg,/^<svg /);assert.match(svg,/<\/svg>\s*$/);
    assert.doesNotMatch(svg,/<(?:script|image|foreignObject|text)\b|\shref=|\son\w+=|data:|url\((?!#)/i);
    assert.deepEqual(asset.data,loadArtwork(name).data);
    shapes.add(svg);
  }
  assert.equal(shapes.size,files.length);
});

test('Both build targets contain the license notices, no sample ledger and no external assets',()=>{
  for(const f of ['yubai.html','build/v03assets/index.html']){
    const s=fs.readFileSync(f,'utf8');
    assert.match(s,/Copyright \(c\) 2026 uoiangan/);
    assert.match(s,/SIL OPEN FONT LICENSE/);
    assert.match(s,/Apache License/);
    assert.doesNotMatch(s,/function seed\(|F\.seed\(|校园食堂|src\/art\//);
    for(const n of files)assert.ok(s.includes('.art-'+n.slice(0,-4)+'{background-image:'),n);
  }
});
