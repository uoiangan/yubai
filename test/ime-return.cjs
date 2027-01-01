// The sheet and the IME footer must move together when only the keyboard closes.
const {run,page,assert,err,save}=require('./lab6.cjs');
const {PNG}=require('playwright-core/lib/utilsBundle');
const fs=require('node:fs');
run(async browser=>{
 const cases=[];
 for(const theme of ['dark','light'])for(const [w,h,k] of [[393,851,338],[320,658,280],[432,960,386]]){
  const p=await page(browser,w,h,{html:process.env.ENTRY||'build/v03assets/index.html'});
  await p.waitForSelector('.guide');
  await p.evaluate(theme=>{
   act('guideDone');done();db={...F.emptyBook(),theme,accounts:[{id:'wx',name:'微信',balance:5000}]};render(false);done();
   window.finishAll=()=>{done();$$('.leaving').forEach(e=>e.remove())};
  },theme);
  for(const scene of ['assistant','add','budget','api','currency']){
   const state=await p.evaluate(({scene,k})=>{
    dismiss();finishAll();act(scene==='currency'?'add':scene);finishAll();
    if(scene==='currency'){act('pick:entryCurrency');finishAll()}
    const panel=$('#pickerLayer .picker')||$('#layer .sheet'),field=panel.querySelector('textarea,#note,input:not([type=hidden])');
    if(!field)throw Error('No field in '+scene);
    field.focus();yubaiInsets(0,39,0,24,k);finishAll();
    const before=panel.getBoundingClientRect().top;
    field.blur();yubaiInsets(0,39,0,24,0);
    panel.getBoundingClientRect();
    const animations=document.getAnimations().filter(a=>a.playState!=='finished'&&a.effect.getTiming().iterations===1);
    window.sampleAt=t=>{
     for(const a of animations){a.pause();a.currentTime=t}
     const r=panel.getBoundingClientRect(),s=panel.previousElementSibling,footer=getComputedStyle(s,'::after');
     const boundary=new DOMMatrix(footer.transform).m42;
     const base=getComputedStyle(panel.parentElement,'::before');
     const extra=base.content==='none'?0:parseFloat(base.height)||0;
     return {t,y:r.top,bottom:r.bottom,footer:boundary,gap:Math.max(0,Math.min(innerHeight-extra,boundary)-r.bottom)};
    };
    const samples=[0,42,85,125,175,230,295,350,390,425,465].map(sampleAt);
    const expect=getComputedStyle(panel).backgroundColor.match(/\d+/g).slice(0,3).map(Number);
    // Keep a comparable mid-flight screenshot if there is no measurable gap.
    const peak=samples.reduce((a,b)=>a.gap>=b.gap?a:b,samples.find(v=>v.t===125));
    sampleAt(peak.t);
    return {before,samples,peak,expect};
   },{scene,k});
   const raw=await p.screenshot({animations:'allow'});
   if(process.env.DRAWER_PROOF&&w===393&&scene==='budget')fs.writeFileSync(process.env.DRAWER_PROOF+'-'+theme+'-imeready.png',raw);
   const a=PNG.sync.read(raw);let exposed=0;
   for(let y=Math.ceil(state.peak.bottom)+2;y<a.height-1;y++)for(let x=4;x<a.width-4;x++){
    const i=(y*a.width+x)*4;
    if(state.expect.some((v,j)=>Math.abs(v-a.data[i+j])>6))exposed++;
   }
   cases.push({theme,w,scene,exposed,...state});
   await p.evaluate(()=>{finishAll();if(picker)closePicker(true);dismiss();finishAll()});
  }
  assert.deepEqual(p.errors,[]);await p.close();
 }
 save('ime-return-'+(process.argv[2]||'current'),cases);
 const bad=cases.filter(c=>c.exposed>12||c.peak.gap>1||Math.abs(c.before-c.samples[0].y)>1.5);
 console.log('Cases',cases.length,'bad',bad.length,'largest uncovered pixel count',Math.max(...cases.map(r=>r.exposed)));
 assert.deepEqual(bad.map(({w,theme,scene,exposed,peak})=>[w,theme,scene,exposed,peak.gap]).slice(0,5),[]);
}).catch(err);
