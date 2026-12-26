const {test}=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs');
const marks=require('../src/marks.js');
const file=n=>fs.readFileSync(n,'utf8');
test('upgrade keeps the original launcher name, exactly one default launcher and one share target',()=>{
 const xml=file('android/AndroidManifest.xml');
 assert.equal((xml.match(/android.intent.category.LAUNCHER/g)||[]).length,Object.keys(marks).length);
 assert.equal((xml.match(/android.intent.action.SEND/g)||[]).length,1);
 const nodes=xml.match(/<activity-alias[^>]*>/g)||[];
 const enabled=nodes.filter(s=>s.includes('android:enabled="true"'));
 assert.equal(enabled.length,1);assert.ok(enabled[0].includes('android:name=".Main"'));
 for(const n of nodes)assert.ok(n.includes('android:targetActivity=".Main$Host"'));
});
test('Android launchers reuse the in-app vector outlines and a protected component list',()=>{
 const xml=file('android/AndroidManifest.xml'),java=file('android/Main.java');
 assert.ok(java.includes('boolean setLauncher(String id)'));
 assert.ok(java.includes('setComponentEnabledSettings('));
 for(const [id,mark] of Object.entries(marks)){
   const suffix=id==='leap'?'':'_'+id,k=id==='leap'?'Main':'Icon'+id[0].toUpperCase()+id.slice(1);
   assert.ok(xml.includes('android:name=".'+k+'"'));assert.ok(java.includes('"'+k+'"'));
   const icon=file('android/res/mipmap-anydpi-v26/launcher'+suffix+'.xml');
   assert.ok(icon.includes('@drawable/mark'+suffix+'"'));
   const vector=file('android/res/drawable/mark'+suffix+'.xml');
   for(const p of mark.paths)assert.ok(vector.includes('android:pathData="'+p+'"'));
 }
});

test('跃白 uses the supplied three paths, adaptive foreground and morning surface without a legacy word splash',()=>{
 const src='03 跃白定稿 (yuebai)/';
 assert.ok(marks.leap,'跃白必须可用');
 const svg=file(src+'鱼白_跃白.svg'),vector=file(src+'yuebai_foreground.xml');
 assert.deepEqual(marks.leap.paths,Array.from(svg.matchAll(/ d="([^"]+)"/g),m=>m[1]));
 assert.equal(file('android/res/drawable/mark.xml').trim(),vector.trim().replace(/#0e624f/ig,'#285D9C'));
 assert.match(file('android/res/mipmap-anydpi-v26/launcher.xml'),/morning/);
 assert.ok(file('android/res/drawable/morning.xml').includes('#FFFBF5'));
 assert.match(file('android/res/values-v31/theme.xml'),/windowSplashScreenAnimatedIcon/);
 assert.ok(!file('android/Main.java').includes('launch.setText("鱼白")'));
});
