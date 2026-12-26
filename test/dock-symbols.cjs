// A selected icon must remain recognizable without relying on hue or the glass pill.
const {page,run,assert,err,save}=require('./lab6.cjs');
run(async browser=>{
  const summary=[];
  for(const [w,h,theme,reduceMotion] of [[393,851,'light',false],[320,646,'dark',false],[412,915,'dark',true]]){
    const p=await page(browser,w,h,{dpr:2,reduce:reduceMotion,html:process.env.ENTRY||'build/v03assets/index.html'});
    const result=await p.evaluate(async theme=>{
      if(leapSession)endLeap(true);
      await new Promise(requestAnimationFrame);
      if(sheet==='guide')act('guideDone');
      db.theme=theme;render(false);done();
      const nav=$('nav'),buttons=Array.from(nav.querySelectorAll('button'));
      const glyph=b=>b.querySelector('.dockIcon')||b.querySelector('svg');
      const nodes=buttons.map(glyph),center=nodes[2].outerHTML;
      const labelBoxes=()=>buttons.map(b=>box(b.querySelector('span')||b));
      const pixels=async glyph=>{
        const can=document.createElement('canvas');can.width=can.height=96;
        const ctx=can.getContext('2d');
        for(const svg of (glyph.matches('svg')?[glyph]:glyph.querySelectorAll('svg'))){
        const copy=svg.cloneNode(true);
        const a=[svg,...svg.querySelectorAll('*')],b=[copy,...copy.querySelectorAll('*')];
        for(let i=0;i<b.length;i++){
          const css=getComputedStyle(a[i]);
          for(const k of ['color','display','opacity','fill','fill-opacity','fill-rule','stroke','stroke-opacity','stroke-width','stroke-linejoin','stroke-linecap','visibility','transform','transform-origin','transform-box']){
            b[i].style.setProperty(k,css.getPropertyValue(k));
          }
        }
        copy.setAttribute('width',96);copy.setAttribute('height',96);
        const im=new Image();im.src='data:image/svg+xml;charset=utf-8,'+encodeURIComponent(new XMLSerializer().serializeToString(copy));
        await im.decode();
        ctx.drawImage(im,0,0,96,96);
        }
        return ctx.getImageData(0,0,96,96).data.filter((v,i)=>i%4===3);
      };
      const results=[];
      for(const i of [3,0,1,4]){
        const svg=nodes[i],off=await pixels(svg),before=labelBoxes();
        act('tab:'+pathsTabs[i]);
        const anim=svg.getAnimations({subtree:true}).filter(a=>a.effect.getTiming().iterations===1);
        const frames=anim.map(a=>[a.effect.getTiming().duration,a.effect.getTiming().delay]);
        done();
        const on=await pixels(svg);
        let changed=0,fill=0,base=0;
        for(let j=0;j<off.length;j++){
          changed+=Math.abs(on[j]-off[j])/255;fill+=on[j]/255;base+=off[j]/255;
        }
        const labels=labelBoxes(),topShift=Math.max(...labels.map((r,k)=>Math.abs(r[1]-before[k][1])));
        results.push({tab:pathsTabs[i],changed:Math.round(changed),base:Math.round(base),fill:Math.round(fill),frames,topShift,
          selected:buttons.filter(b=>b.getAttribute('aria-current')==='page').map(b=>b.dataset.a)});
      }
      for(const t of ['report','calendar','wallet','report','home','report'])act('tab:'+t);
      done();
      const stable=nodes.every((s,i)=>glyph(buttons[i])===s);
      const rest=buttons.filter(b=>b.matches('.active[aria-current="page"]')).map(b=>b.dataset.a);
      return {results,stable,center:buttons[2].querySelector('svg').outerHTML===center,rest};
    },theme);
    console.log(w,JSON.stringify(result.results));
    for(const s of result.results){
      assert.ok(s.changed>300 && s.fill>s.base*1.12,s.tab+' must change its silhouette, not just color or motion');
      assert.deepEqual(s.selected,['tab:'+s.tab]);assert.ok(s.topShift<.7,JSON.stringify(s));
      if(reduceMotion)assert.equal(s.frames.filter(([ms])=>ms>1).length,0);
      else {
        assert.ok(s.frames.length>0 && s.frames.every(([ms,delay])=>ms>0&&ms+delay<=520),'bounded icon motion');
        if(s.tab==='report')assert.ok(new Set(s.frames.map(f=>f[1])).size>=3,'bars rise in sequence');
      }
    }
    assert.ok(result.stable&&result.center);assert.deepEqual(result.rest,['tab:report']);assert.deepEqual(p.errors,[]);
    summary.push({w,theme,reduceMotion,...result});
    await p.close();
  }
  save('dock-symbols-'+(process.argv[2]||'latest'),summary);
  console.log('PASS dock icon state, rapid reversals, motion settings and center shortcut');
}).catch(err);
