// In automatic mode the system can change while a second drawer is
// already open. A completely covered history should not repaint each tick.
const {run,page,assert,save,err}=require('./lab6.cjs');
run(async browser=>{
 const p=await page(browser,393,851,{html:process.env.ENTRY||'build/v03assets/index.html'});
 await p.waitForSelector('.guide');
 const stats=await p.evaluate(()=>{
  act('guideDone');done();
  const rows=Array.from({length:600},(_,i)=>({id:'r'+i,date:today,cat:'餐饮',type:'out',time:'10:30',from:'wx',amount:356,note:'虚构'}));
  if(!saveBook({...F.emptyBook(),accounts:[{id:'wx',name:'测试',balance:300000}],rows},true))throw Error('fixture');
  render(false);done();
  const signal=dark=>{
   if(NATIVE)return window.yubaiSystemTheme(dark);
   Object.defineProperty(colorPreference,'matches',{value:dark,configurable:true});
   colorPreference.dispatchEvent(new Event('change'));
  };
  signal(false);act('mode:auto');done();
  const ctx=document.createElement('canvas').getContext('2d',{willReadFrequently:true});
  const green=el=>{ctx.fillStyle=getComputedStyle(el).backgroundColor;ctx.fillRect(0,0,1,1);return ctx.getImageData(0,0,1,1).data[1]};
  const ticket=$('#main .ticketrow'),app=$('#app'),list=[];
  if(!ticket||db.rows.length!==600)throw Error('Missing rows');
  for(const path of ['budget','api','open:backup']){
   dismiss();done();act('settings');done();act(path);done();
   const parent=$('#parents>.sheet'),child=$('#layer>.sheet');
   const covered=ticket.getBoundingClientRect().top-parent.getBoundingClientRect().top;
   for(const mode of ['dark','light']){
    const read=()=>({under:green(parent),sheet:green(child),edge:green(app),
     list:['--sheet','--ink','--card'].map(k=>getComputedStyle(ticket).getPropertyValue(k)).join('/')});
    const from=read();signal(mode==='dark');read();
    const effects=document.getAnimations().filter(a=>a.effect.getTiming().iterations===1&&a.playState!=='finished');
    for(const a of effects)a.pause();
    const t=performance.now(),frames=[];
    for(let ms=0;ms<=480;ms+=24){
     for(const a of effects)a.currentTime=Math.min(a.effect.getComputedTiming().endTime,ms);
     frames.push(read());
    }
    const spent=Math.round(performance.now()-t);done();const to=read();
    const progress=(s,f)=>(f[s]-from[s])/(to[s]-from[s]);
    list.push({mode,path,spent,covered:Math.round(covered),changes:new Set(frames.map(r=>r.list)).size,
     live:ticket.isConnected&&parent.isConnected&&child.isConnected,
     travel:Math.abs(from.sheet-to.sheet),split:Math.max(...frames.map(f=>Math.abs(f.under-f.sheet))),
     edgeError:Math.max(...frames.map(f=>Math.abs(progress('edge',f)-progress('sheet',f)))),
     jump:Math.max(...frames.map((f,i)=>Math.abs(f.sheet-(i?frames[i-1]:from).sheet)))});
   }
  }
  return list;
 });
 assert.deepEqual(p.errors,[]);await p.close();
 save('system-covered-'+(process.argv[2]||'current'),stats);console.table(stats);
 const bad=stats.filter(r=>r.covered<80||!r.live||r.changes>1||r.split>2||r.edgeError>.05||r.travel<175||r.jump>35);
 console.log('System behind 2 drawers',stats.length,'failures',bad.length,'mean forced samples',Math.round(stats.reduce((v,r)=>v+r.spent,0)/stats.length),'ms');
 assert.deepEqual(bad.slice(0,1),[]);
}).catch(err);
