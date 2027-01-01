// Reduced transparency must survive dark selectors, palette handoffs and scrolling.
const {run,page,assert,err,save}=require('./lab6.cjs');
run(async b=>{
 const p=await page(b,393,960,{html:process.env.ENTRY||'build/v03assets/index.html'});
 await p.waitForSelector('.guide');
 const client=await p.context().newCDPSession(p);
 const glass=async value=>client.send('Emulation.setEmulatedMedia',{features:[{name:'prefers-reduced-transparency',value}]});
 await glass('reduce');
 const results=await p.evaluate(()=>{
  if(!matchMedia('(prefers-reduced-transparency: reduce)').matches)throw Error('Media preference was not applied');
  act('guideDone');done();
  const accounts=[{id:'wx',name:'微信',balance:90000}];
  if(!saveBook({...F.emptyBook(),accounts},true))throw Error('seed');
  render(false);done();
  const results=[];
  const paper=document.createElement('i');paper.id='test-paper';paper.style.background='var(--sheet)';document.body.append(paper);
  const check=(stage,q,pseudo=null,reference=null)=>{
   const target=$(q);
   if(!target)throw Error('Missing '+q+' '+sheet);
   const css=getComputedStyle(target,pseudo),color=css.backgroundColor;
   const referenceColor=reference&&getComputedStyle($(reference)).backgroundColor;
   const ok=css.backdropFilter==='none'&&(q!=='#toast'||color==='rgb(17, 29, 48)')&&(!reference||color===referenceColor&&css.backgroundImage==='none');
   results.push({mode:db.theme,stage,q,pseudo,color,referenceColor,filter:css.backdropFilter,image:css.backgroundImage!=='none',ok});
  };
  const settings=stage=>{
   check(stage,'#actionBar',null,'#layer .sheet');
   check(stage,'#layer .sheetHead',null,'#layer .sheet');
   check(stage,'#layer .sheetHead','::after');
   check(stage,'#layer .segment',null,'#layer .sheet');
   check(stage,'#layer .segment i',null,'#layer .sheet');
  };
  for(const mode of ['dark','light']){
   dismiss();done();act('settings');done();
   act('mode:'+mode);
   for(const a of document.getAnimations())if(a.effect.getTiming().iterations===1&&a.playState!=='finished'){
    a.pause();a.currentTime=Math.min(150,a.effect.getComputedTiming().endTime);
   }
   settings('during');
   act('budget');
   check('child','#actionBar',null,'#layer .sheet');
   check('child','#parents .sheetHead',null,'#layer .sheet');
   done();back();done();
   settings('settings');
   const root=$('#layer .sheet');
   root.style.maxHeight='540px';root.scrollTop=54;root.dispatchEvent(new Event('scroll'));
   if(!root.classList.contains('edgeFade'))throw Error('Expected a scrolled sheet');
   check('scrolled','#layer .sheetHead','::after');
   dismiss();done();
   check('dashboard','#actionBar',null,'#test-paper');
   check('dock','nav','::before','#test-paper');
   notify('测试');done();check('hint','#toast');hideToast();
   act('search');done();
   check('search','#layer .searchbox',null,'#layer .sheet');
   dismiss();done();
   act('add');done();
   check('entry','#layer .entryTop .segment',null,'#layer .sheet');
   act('pick:date');done();
   check('picker','#pickerLayer .pickerHead',null,'#pickerLayer .picker');
   back();done();dismiss();done();
  }
  return results;
 });
 await glass('no-preference');
 const restored=await p.evaluate(()=>getComputedStyle($('#actionBar')).backgroundImage!=='none');
 assert.deepEqual(p.errors,[]);await p.close();
 save('reduced-glass-'+(process.argv[2]||'current'),results);
 const bad=results.filter(t=>!t.ok);
 console.log(results.length,'surfaces',bad.length,'failures:',bad.map(t=>t.mode+'/'+t.stage+'/'+t.q).join(', '));
 assert.equal(restored,true,'The regular material remains available');
 assert.equal(bad.length,0,'Reduced transparency left a filtered or transparent control');
}).catch(err);
