// Tap a second category or change entry type before the previous tint settles.
// Check rendered sRGB, input brightness, and draft state, including child drawers.
const {run,page,assert,err,save}=require('./lab6.cjs');
run(async browser=>{
 const rows=[];
 for(const theme of ['light','dark'])for(const [w,h,reduced] of [[393,851,false],[320,646,false],[412,915,true]]){
  const p=await page(browser,w,h,{reduce:reduced,html:process.env.ENTRY||'build/v03assets/index.html'});
  await p.waitForSelector('.guide');
  const result=await p.evaluate(({theme,reduced})=>{
   act('guideDone');done();
   db={...F.emptyBook(),theme,accounts:[{id:'a',name:'测试卡',desc:'',balance:45000},{id:'b',name:'另一张',desc:'',balance:0}]};
   render(false);done();
   const ctx=document.createElement('canvas').getContext('2d');
   const head=()=>$('#layer .entryHead');
   const color=()=>{
    ctx.fillStyle=getComputedStyle(head()).backgroundColor;ctx.fillRect(0,0,1,1);
    return [...ctx.getImageData(0,0,1,1).data].slice(0,3);
   };
   const at=ms=>{
    for(const a of $('#layer').getAnimations({subtree:true}))if(a.playState!=='finished'){
     a.pause();a.currentTime=ms;
    }
   };
   const readings=[];
   const system=dark=>{
    if(NATIVE)return window.yubaiSystemTheme(dark);
    Object.defineProperty(colorPreference,'matches',{value:dark,configurable:true});
    colorPreference.dispatchEvent(new Event('change'));
   };
   db.theme='auto';system(theme==='dark');done();
   for(const nested of [false,true]){
    if(nested){act('assistant');done();act('manualHere')}else act('add');
    done();
    act('num:7');act('num:2');done();
    $('#note').value='虚构的测试';$('#note').dispatchEvent(new Event('input',{bubbles:true}));
    for(const [ms,action] of [[0,'choose:医疗'],[40,'choose:交通'],[65,'choose:娱乐'],[100,'type:in'],[65,'type:out'],[20,'type:move'],[85,'type:out'],[45,'choose:日用']]){
     at(ms);const before=color(),qty=$('#amount').textContent,top=head().getBoundingClientRect().top;
     act(action);at(0);
     const after=color(),info=+getComputedStyle($('#layer .infoRow')).opacity;
     const drift=Math.abs(head().getBoundingClientRect().top-top);
     const jump=Math.max(...before.map((v,i)=>Math.abs(v-after[i])));
     const stable=qty===$('#amount').textContent&&expr==='72'&&$('#note').value==='虚构的测试'&&draft.note==='虚构的测试';
     readings.push({nested,action,jump,drift,info,stable});
     if(reduced&&head().getAnimations().length)throw Error('Unexpected motion');
    }
    // A live system switch while the tint is moving must not leave a
    // light rectangle on a dark editor, or the inverse, even in a parent.
    if(!nested)act('assistant');
    const surface=()=>$(nested?'#layer .entryHead':'#parents .entryHead');
    const header=surface(),sheet=header.closest('.sheet');
    const rgb=el=>{
     ctx.fillStyle=getComputedStyle(el).backgroundColor;ctx.fillRect(0,0,1,1);
     return [...ctx.getImageData(0,0,1,1).data].slice(0,3);
    };
    const before=rgb(header);
    system(theme!=='dark');
    const paint=()=>({header:rgb(header),sheet:rgb(sheet)});
    const samples=[paint()];
    const active=document.getAnimations().filter(a=>a.playState!=='finished'&&a.effect.getTiming().iterations===1);
    for(const a of active)a.pause();
    for(let ms=0;ms<=520;ms+=10){
     for(const a of active)a.currentTime=Math.min(ms,a.effect.getComputedTiming().endTime);
     samples.push(paint());
    }
    done();samples.push(paint());
    const distance=(a,b)=>Math.max(...a.map((n,i)=>Math.abs(n-b[i])));
    const opposite=theme==='light'?v=>Math.max(...v)>130:v=>Math.min(...v)<170;
    const start=distance(before,samples[0].header);
    // The category contributes 13% of the header colour. Even an
    // extreme tint can differ from its own sheet by at most ceil(.13*255).
    const split=Math.max(...samples.map(s=>distance(s.header,s.sheet)));
    const step=Math.max(...samples.slice(1).map((s,i)=>distance(s.header,samples[i].header)));
    const wrongTheme=opposite(samples.at(-1).header)||opposite(samples.at(-2).header)||
     (reduced?samples.some(s=>opposite(s.header)):start>2||step>40)||split>34;
    Object.assign(readings.at(-1),{wrongTheme,start,step,split});
    system(theme==='dark');
    done();dismiss();done();$$('.leaving').forEach(n=>n.remove());
   }
   return readings;
  },{theme,reduced});
  assert.deepEqual(p.errors,[]);await p.close();
  const max=k=>Math.max(...result.map(x=>x[k]));
  rows.push({theme,w,reduced,checks:result.length,jump:max('jump'),drift:max('drift'),
    start:Math.max(...result.map(r=>r.start??0)),step:Math.max(...result.map(r=>r.step??0)),
    split:Math.max(...result.map(r=>r.split??0)),minInfo:Math.min(...result.map(r=>r.info)),stable:result.every(r=>r.stable),wrongTheme:result.filter(r=>r.wrongTheme).length});
 }
 save('entry-continuity-'+(process.argv[2]||'current'),rows);console.table(rows);
 assert.ok(rows.every(r=>r.stable&&r.drift<1),'Entry jump or draft changed');
 assert.ok(rows.every(r=>r.reduced||r.jump<=1),'Category tint reset to a previous target');
 assert.ok(rows.every(r=>r.minInfo>=.94),'Unchanged date and note should not blink');
 assert.ok(rows.every(r=>!r.wrongTheme),'A tint may not carry the previous system theme onto a drawer');
}).catch(err);
