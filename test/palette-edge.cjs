// Check real pixels in the exposed strip above Settings. Computed backgroundColor
// alone misses the hard stop gradient used by the home surface.
const {page,run,save,assert,err}=require('./lab6.cjs');
const {PNG}=require('playwright-core/lib/utilsBundle');
const fs=require('node:fs');
function read(raw,area){
 const {data,width}=PNG.sync.read(raw);
 const values=[];
 for(let y=area.top;y<area.bottom;y++)for(let x=area.left;x<area.right;x++){
  const i=4*(width*y+x);values.push(data[i+1]);
 }
 assert.ok(values.length>=250,'No exposed pixel sample');
 return values.sort((a,b)=>a-b)[values.length>>1];
}
run(async b=>{
 const rows=[];
 const html=process.env.ENTRY||'build/v03assets/index.html';
 for(const [w,h,reduce] of [[393,851,false],[320,680,true],...(html.endsWith('index.html')?[]:[[1050,940,false]])]){
  const p=await page(b,w,h,{reduce,html});
  await p.waitForSelector('.guide');
  await p.evaluate(()=>{act('guideDone');done()});
  for(const tab of (w===393?['home','calendar','report','wallet','scroll','paper']:['home','wallet'])){
   await p.evaluate(tab=>{
    const scrolled=tab==='scroll'||tab==='paper';
    if(tab==='paper'){
     const rows=Array.from({length:12},(_,i)=>({id:'edge'+i,date:today,time:'00:00',type:'out',from:'wx',cat:'餐饮',note:'测试',amount:1000+i}));
     if(!saveBook({...F.emptyBook(),theme:'light',accounts:[{id:'wx',name:'虚构账户',balance:50000}],rows},true))throw Error('Fixture save failed');
    }
    go(scrolled?'home':tab);done();
    if(scrolled){
     $('#main').scrollTop=tab==='scroll'?200:$('.hero').offsetHeight+6;
     scrollChanged();
     if($('#main').scrollTop<195)throw Error('Scroll fixture missing');
     if(tab==='paper'&&!$('#app').classList.contains('paperEdge'))throw Error('Paper not at top');
    }
    act('mode:light');done();act('settings');done();
   },tab);
   const area=await p.evaluate(()=>{
    const app=$('#app').getBoundingClientRect(),sheet=$('#layer>.sheet').getBoundingClientRect();
    const left=Math.ceil(app.left+app.width*.24),right=Math.floor(app.left+app.width*.76);
    const top=Math.ceil(app.top+3),bottom=Math.floor(sheet.top-2);
    if(bottom<=top)throw Error('No surface above drawer');
    const mid=Math.round(top+(bottom-top)*.66);
    return [{left,right,top,bottom:mid},{left,right,top:mid,bottom}];
   });
   const sample=async(stamp)=>{
    const raw=await p.screenshot({animations:'allow'});
    if(stamp&&process.env.DRAWER_PROOF&&w===393&&['home','scroll','paper'].includes(tab))fs.writeFileSync(process.env.DRAWER_PROOF+'-'+stamp+'-'+tab+'-top.png',raw);
    return area.map(a=>read(raw,a));
   };
   for(const mode of ['dark','light']){
    const before=await sample();
    await p.evaluate(mode=>{
     act('mode:'+mode);
     window.edgeEffects=document.getAnimations().filter(a=>a.playState!=='finished'&&a.effect.getTiming().iterations===1);
     for(const a of edgeEffects){a.pause();a.currentTime=0}
    },mode);
    const first=await sample(mode);
    await p.evaluate(()=>{for(const a of edgeEffects)a.currentTime=280});
    const mid=await sample();
    await p.evaluate(()=>done());const last=await sample();
    rows.push({tab,mode,w,reduce,before,first,mid,last});
   }
   await p.evaluate(()=>{back();done()});
  }
  assert.deepEqual(p.errors,[]);await p.close();
 }
 save('palette-edge-'+(process.argv[2]||'current'),rows);
 const wrong=rows.filter(r=>r.first.some((v,i)=>{
  const delta=r.last[i]-r.before[i],p=(r.mid[i]-r.before[i])/delta;
  return Math.abs(delta)<80||(r.reduce?
    Math.max(Math.abs(v-r.last[i]),Math.abs(r.mid[i]-r.last[i]))>3:
    Math.abs(v-r.before[i])>4||p<.2||p>.75);
 }));
 console.log('Exposed edges',rows.length,'wrong',wrong.length,'first jumps',rows.map(r=>Math.max(...r.first.map((v,i)=>Math.abs(v-(r.reduce?r.last:r.before)[i])))));
 assert.deepEqual(wrong.slice(0,2),[]);
}).catch(err);
