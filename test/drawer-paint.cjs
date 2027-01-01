// The outgoing assistant must not paint over the next date or account picker.
// Compare rendered pixels in the opaque part of the picker with and without the exit.
const {run,page,assert,err,save}=require('./lab6.cjs');
const {PNG}=require('playwright-core/lib/utilsBundle');
const fs=require('node:fs');
run(async browser=>{
 const rows=[];
 for(const theme of ['dark','light'])for(const [w,h,reduce] of [[393,851,false],[320,646,false],[412,915,true]]){
  const p=await page(browser,w,h,{reduce,html:process.env.ENTRY||'build/v03assets/index.html'});
  await p.waitForSelector('.guide');
  await p.evaluate(theme=>{
   act('guideDone');done();
   db={...F.emptyBook(),theme,accounts:[{id:'a',name:'测试卡',desc:'',balance:45000}]};
   render(false);done();
   window.atTime=(el,time)=>{for(const a of el.getAnimations({subtree:true})){
    if(a.playState==='finished')continue;
    a.pause();a.currentTime=time;
   }};
  },theme);
  for(const id of ['date','from','assistant','return']){
   const start=await p.evaluate(id=>{
    dismiss();done();$$('.leaving').forEach(n=>n.remove());
    if(id==='assistant'||id==='return'){
     if(id==='return'){act('assistant');done();act('manualHere')}
     else act('add');
     done();act('pick:date');done();back();
     atTime($('#app'),125);
     if(id==='return')back();else act('assistant');
     atTime($('#app'),275);
     const top=$('#layer>.sheet').getBoundingClientRect().top;
     return {top:Math.ceil(top)+54,picker:sheet,exit:$$('.leaving .picker').length};
    }
    act('add');done();act('assistant');done();back();
    // Assistant is retreating, but the manual entry is already interactive.
    atTime($('#app'),135);
    act('pick:'+id);
    atTime($('#pickerLayer'),285);
    const el=$('#pickerLayer .picker');
    const top=el.getBoundingClientRect().top;
    return {top:Math.ceil(top)+54,picker:picker.id,exit:$$('.leaving .sheet').length};
   },id);
   assert.equal(start.picker,id==='return'?'assistant':id);
   assert.equal(start.exit,reduce?0:1);
   assert.ok(start.top<h-10);
   const crop={clip:{x:25,y:start.top,width:w-50,height:h-start.top-4}};
   const raw=await p.screenshot(crop);
   await p.evaluate(id=>$$('.leaving').forEach(el=>{
    if(id!=='return'||el.querySelector('.picker'))el.style.visibility='hidden';
   }),id);
   const ref=PNG.sync.read(await p.screenshot(crop)),actual=PNG.sync.read(raw);
   let changed=0;
   for(let i=0;i<actual.data.length;i+=4){
    if([0,1,2].some(k=>Math.abs(actual.data[i+k]-ref.data[i+k])>6))changed++;
   }
   if(process.env.DRAWER_PROOF&&w===393)fs.writeFileSync(process.env.DRAWER_PROOF+'-'+theme+'-'+id+'.png',raw);
   rows.push({theme,w,reduce,id,changed});
  }
  assert.deepEqual(p.errors,[]);await p.close();
 }
 save('drawer-paint-'+(process.argv[2]||'current'),rows);console.table(rows);
 assert.deepEqual(rows.filter(r=>r.changed>0),[],'A retiring surface must stay under the next drawer');
}).catch(err);
