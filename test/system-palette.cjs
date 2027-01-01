// An OS appearance change can arrive without Settings in the foreground.
// Inspect the actual text and its flat backing at each time, not only at rest.
const {run,page,assert,save,err}=require('./lab6.cjs');
function luminance(color){
 const [r,g,b]=color.map(n=>n/255).map(n=>n<=.04045?n/12.92:((n+.055)/1.055)**2.4);
 return .2126*r+.7152*g+.0722*b;
}
function contrast({text,paper}){
 const a=luminance(text),b=luminance(paper);
 return (Math.max(a,b)+.05)/(Math.min(a,b)+.05);
}
run(async browser=>{
 const results=[];
 for(const [w,h,reduce] of [[393,851,false],[320,658,true]]){
  const p=await page(browser,w,h,{reduce,html:process.env.ENTRY||'build/v03assets/index.html'});
  await p.waitForSelector('.guide');
  await p.evaluate(()=>{
   act('guideDone');done();
   if(!saveBook({...F.emptyBook(),accounts:[{id:'a',name:'测试',balance:64000}]},true))throw Error('fixture');
   render(false);done();
  });
  for(const path of ['home','calendar','report','wallet','settings','budget','backup','entry','date','assistant']){
   const samples=await p.evaluate(({path})=>{
    dismiss();done();$$('.leaving').forEach(el=>el.remove());
    const signal=dark=>{
     if(NATIVE)return window.yubaiSystemTheme(dark);
     Object.defineProperty(colorPreference,'matches',{value:dark,configurable:true});
     colorPreference.dispatchEvent(new Event('change'));
    };
    signal(false);act('mode:auto');done();
    const tabPath=['home','calendar','report','wallet'].includes(path);
    go(tabPath?path:'home');done();
    if(['settings','budget','backup'].includes(path)){
     act('settings');done();
     if(path!=='settings'){act(path==='backup'?'open:backup':'budget');done()}
    }
    if(path==='entry'||path==='date'){
     startEntry({from:'a',note:'保留'});done();act('num:7');done();
     if(path==='date'){act('pick:date');done()}
    }
    if(path==='assistant'){act('assistant');done()}
    const subject=path==='home'?'.homehead .logotype':tabPath?'.pagehead h1':
       path==='entry'?'.keypad [data-a="num:7"]':path==='date'?'.pickerHead h2':'#layer .sheetHead h2';
    const target=$(subject);
    if(!target||!target.getBoundingClientRect().height)throw Error('Missing '+path+' '+subject);
    const ctx=document.createElement('canvas').getContext('2d',{willReadFrequently:true});
    const color=css=>{ctx.clearRect(0,0,1,1);ctx.fillStyle=css;ctx.fillRect(0,0,1,1);return [...ctx.getImageData(0,0,1,1).data]};
    const read=()=>{
     const colors=[];
     for(let el=target;el;el=el.parentElement){
      const css=getComputedStyle(el),rgba=color(css.backgroundColor);
      if(rgba[3])colors.unshift(css.backgroundColor);
      if(rgba[3]===255)break;
     }
     ctx.clearRect(0,0,1,1);
     for(const css of colors){ctx.fillStyle=css;ctx.fillRect(0,0,1,1)}
     const paper=[...ctx.getImageData(0,0,1,1).data];
     if(paper[3]!==255)throw Error('No surface for '+path);
     const text=color(getComputedStyle(target).color);
     const layers=$$('#parents>.sheet,#layer>.sheet,#pickerLayer>.picker').map(el=>color(getComputedStyle(el).backgroundColor)[1]);
     return {paper:paper.slice(0,3),text:text.slice(0,3),layers};
    };
    done();read();done();
    const rows=[];
    for(const mode of ['dark','light']){
     const from=read();signal(mode==='dark');
     getComputedStyle(target).color;
     const active=document.getAnimations().filter(a=>a.playState!=='finished'&&a.effect.getTiming().iterations===1);
     for(const a of active)a.pause();
     const frames=[];
     for(let ms=0;ms<=550;ms+=10){
      for(const a of active)a.currentTime=Math.min(ms,a.effect.getComputedTiming().endTime);
      frames.push(read());
     }
     done();const to=read();
     if(!target.isConnected||displayMode!==mode||db.theme!=='auto')throw Error('Replaced '+path);
     if(['entry','date'].includes(path)&&(draft.note!=='保留'||expr!=='7'))throw Error('Draft changed');
     rows.push({mode,from,to,frames,effects:active.length});
    }
    return rows;
   },{path});
   results.push(...samples.map(x=>({path,w,reduce,...x})));
  }
  assert.deepEqual(p.errors,[]);await p.close();
 }
 const stats=results.map(({path,mode,w,reduce,frames,from,to,effects})=>{
  const shades=[from,...frames,to].map(r=>r.paper[1]);
  const ratios=frames.map(contrast);
  return {path,mode,w,reduce,effects,from:shades[0],to:shades.at(-1),
   endContrast:+contrast(to).toFixed(2),min:+Math.min(...ratios).toFixed(2),
   low:ratios.filter(r=>r<2).length*10,dim:ratios.filter(r=>r<3).length*10,
   jump:Math.max(...shades.slice(1).map((n,i)=>Math.abs(n-shades[i]))),
   split:Math.max(0,...frames.flatMap(r=>r.layers.map(n=>Math.abs(n-r.layers[0])))),
   rest:Math.max(...frames.at(-1).text.map((n,i)=>Math.abs(n-to.text[i])),Math.abs(shades.at(-2)-shades.at(-1)))};
 });
 save('system-palette-'+(process.argv[2]||'current'),{stats,results});
 const bad=stats.filter(r=>r.low>20||r.dim>40||r.rest>2||r.split>2||r.endContrast<4||Math.abs(r.from-r.to)<150||(!r.reduce&&r.jump>40));
 console.log('OS palette',stats.length,'failures',bad.length,'longest < 2',Math.max(...stats.map(x=>x.low)),'ms, peak step',Math.max(...stats.filter(x=>!x.reduce).map(r=>r.jump)));
 console.table(stats.filter(x=>!x.reduce));
 assert.deepEqual(bad.slice(0,1),[]);
}).catch(err);
