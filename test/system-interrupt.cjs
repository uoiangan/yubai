// Change system theme while a drawer or picker is open, then immediately
// interrupt. Moving an element must not replace the previous rendered color.
const {run,page,assert,save,err}=require('./lab6.cjs');
run(async browser=>{
 const p=await page(browser,393,851,{html:process.env.ENTRY||'build/v03assets/index.html'});
 await p.waitForSelector('.guide');
 await p.evaluate(()=>{
  act('guideDone');done();
  if(!saveBook({...F.emptyBook(),accounts:[{id:'a',name:'测试',balance:68000}]},true))throw Error('fixture');
  render(false);done();
 });
 const all=[];
 for(const path of ['close','next','reverse','open','date','reopen','twice']){
  for(const mode of ['dark','light'])for(const offset of [5,105,230,365]){
   all.push(await p.evaluate(({path,mode,offset})=>{
    dismiss();done();$$('.leaving').forEach(el=>el.remove());
    const signal=dark=>{
     if(NATIVE)return window.yubaiSystemTheme(dark);
     Object.defineProperty(colorPreference,'matches',{value:dark,configurable:true});colorPreference.dispatchEvent(new Event('change'));
    };
    signal(mode!=='dark');act('mode:auto');done();
    if(path==='date'){
     startEntry({from:'a',note:'草稿'});done();act('num:2');done();act('pick:date');done();
    }else if(path!=='open'){
     act('settings');done();act('budget');done();
    }
    const canvas=document.createElement('canvas').getContext('2d',{willReadFrequently:true});
    const green=el=>{
     canvas.clearRect(0,0,1,1);canvas.fillStyle=getComputedStyle(el).backgroundColor;canvas.fillRect(0,0,1,1);
     const a=canvas.getImageData(0,0,1,1).data;
     return a[3]===255?a[1]:null;
    };
    function read(){
     const surfaces=$$('#layer>.sheet,#parents>.sheet,#pickerLayer>.picker,.leaving>.sheet,.leaving>.picker').map(green).filter(v=>v!==null);
     return {edge:green($('#app')),sheets:surfaces,bar:green($('#main>.hero'))};
    }
    function hold(ms){
     for(const a of document.getAnimations())if(a.effect.getTiming().iterations===1&&a.playState!=='finished'){
      a.pause();a.currentTime=Math.min(a.effect.getComputedTiming().endTime,ms);
     }
    }
    signal(mode==='dark');hold(offset);const before=read();
    if(path==='open')act('settings');
    else if(path==='reopen'){dismiss();act('settings')}
    else{
     back();
     if(path==='next')act('open:backup');
     if(path==='twice')back();
     if(path==='reverse')signal(mode!=='dark');
    }
    const after=read();
    const times=[];
    for(const d of [0,20,60,120,190]){hold((path==='reverse'?0:offset)+d);times.push(read())}
    done();
    return {path,mode,offset,before,after,times,end:read(),theme:displayMode,screen:sheet,picker:!!picker,
     note:path==='date'&&draft.note,value:path==='date'&&expr};
   },{path,mode,offset}));
  }
 }
 assert.deepEqual(p.errors,[]);await p.close();
 const summary=all.map(r=>{
  const {path,mode,offset,before,after,times,end}=r;
  const desired=(mode==='dark')!==(path==='reverse')?'dark':'light';
  const four=[after,...times];
  const jump=Math.max(Math.abs(after.edge-before.edge),Math.abs(after.bar-before.bar),
    ...after.sheets.map(g=>Math.abs(g-(before.sheets[0]??(44+(before.edge-26)/215*205)))));
  const split=Math.max(0,...four.map(f=>f.sheets.length?Math.max(...f.sheets)-Math.min(...f.sheets):0));
  const edge=Math.max(...four.flatMap(f=>[Math.abs(f.edge-f.bar),...f.sheets.map(s=>Math.abs((s-44)/205-(f.edge-26)/215)*205)]));
  const retained=r.theme===desired&&!r.picker&&(path!=='date'||(r.note==='草稿'&&r.value==='2'))&&
   r.screen===({next:'backup',date:'entry',twice:''}[path]??'settings');
  return {path,mode,offset,jump,split,edge,retained,target:end.edge===(desired==='dark'?26:241)};
 });
 save('system-interrupt-'+(process.argv[2]||'current'),{summary,all});
 const failed=summary.filter(r=>r.jump>4||r.split>2||r.edge>8||!r.retained||!r.target);
 console.log('System interruptions',all.length,'failed',failed.length,'peak jump',Math.max(...summary.map(r=>r.jump)),'mismatch',Math.max(...summary.map(r=>r.edge)));
 assert.deepEqual(failed.slice(0,1),[]);
}).catch(err);
