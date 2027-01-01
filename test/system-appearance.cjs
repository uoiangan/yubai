// Match the Android configuration even when an embedded browser advertises
// the opposite preference. Browser-only builds must still follow media changes.
const {run,page,err,assert,save}=require('./lab6.cjs');
run(async b=>{
 const checks=[];
 for(const [osDark,hasBridge] of [[true,true],[false,true],[false,false],[true,false]]){
  const p=await page(b,393,851);
  await p.waitForSelector('.guide');
  await p.emulateMedia({colorScheme:osDark===hasBridge?'light':'dark'});
  if(hasBridge)await p.addInitScript(dark=>{
   const existing=window.Yubai;
   window.looks=[];
   Object.defineProperty(window,'Yubai',{configurable:true,get(){return this._yb},
    set(y){this._yb=Object.assign(y,{systemDark:()=>dark,rememberAppearance:m=>window.looks.push(m)})}});
   if(existing)window.Yubai=existing;
  },osDark);
  await p.evaluate(()=>{act('guideDone');done();act('mode:auto')});
  await p.reload();await p.waitForSelector('#main .hero');
  const initial=await p.evaluate(()=>{
   if(sheet==='guide')act('guideDone');
   done();act('settings');done();act('api');done();
   $('#secret').value='synthetic';
   return {pref:db.theme,mode:displayMode,host:window.Yubai.systemDark?.(),media:matchMedia('(prefers-color-scheme: dark)').matches};
  });
  assert.equal(initial.host,hasBridge?osDark:undefined);
  assert.equal(initial.media,hasBridge?!osDark:osDark);
  assert.equal(initial.pref,'auto');
  const change=async state=>{
   if(hasBridge)await p.evaluate(d=>window.yubaiSystemTheme?.(d),state);
   else await p.emulateMedia({colorScheme:state?'dark':'light'});
   return p.evaluate(async()=>{
    await new Promise(r=>requestAnimationFrame(()=>requestAnimationFrame(r)));done();
    return {mode:document.documentElement.dataset.theme,value:$('#secret').value,screen:sheet,
     surfaces:$$('.sheet').map(node=>getComputedStyle(node).backgroundColor),saved:JSON.parse(localStorage.getItem(key)).theme};
   });
  };
  const first=await change(!osDark),second=await change(osDark);
  const manual=await p.evaluate(d=>{back();done();act('mode:'+(d?'dark':'light'));done();act('api');done();return displayMode},osDark);
  const locked=await change(!osDark);
  if(hasBridge)assert.deepEqual(await p.evaluate(()=>window.looks),['auto',manual],
    'Cache the preference even if switching from automatic to manual does not change the rendered colour');
  checks.push({osDark,hasBridge,initial,first,second,manual,locked});
  assert.deepEqual(p.errors,[]);await p.close();
 }
 save('system-appearance-'+(process.argv[2]||'current'),checks);
 const expected=d=>d?'dark':'light';
 for(const c of checks){
  const {osDark,initial,first,second,manual,locked}=c;
  assert.equal(initial.mode,expected(osDark),'Cold start used the embedded browser instead of Android');
  for(const [s,d] of [[first,!osDark],[second,osDark],[locked,osDark]]){
   assert.equal(s.mode,expected(d));assert.equal(s.screen,'api');
   assert.equal(s.saved,s===locked?manual:'auto');
   if(s!==locked)assert.equal(s.value,'synthetic','A system change must preserve unfinished fields');
   assert.deepEqual(s.surfaces,Array(2).fill(d?'rgb(32, 44, 62)':'rgb(247, 249, 252)'));
  }
 }
 console.log('PASS system dark/light, forced opposite WebView media, manual override, retained fields and both drawer surfaces');
}).catch(err);
