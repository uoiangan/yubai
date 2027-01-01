// Simulate a delayed browser event after a second store write. Both pages and
// the "disk" here use a fresh, isolated browser context and synthetic data.
const {run,page,assert,err,save}=require('./lab6.cjs');
run(async browser=>{
 const all=[];
 for(const theme of ['dark','light']){
  const p=await page(browser,393,851,{html:process.env.ENTRY||'build/v03assets/index.html'});
  await p.waitForSelector('.guide');
  const result=await p.evaluate(theme=>{
   act('guideDone');done();
   const fixture={...F.emptyBook(),theme,budget:9000,accounts:[{id:'wx',name:'微信',balance:10000}]};
   if(!saveBook(fixture,true))throw Error('Synthetic book rejected');
   render(false);done();
   const opposite=theme==='dark'?'light':'dark';
   const book=(amount,mode=theme)=>JSON.stringify({...fixture,theme:mode,budget:amount});
   const fire=(value,field=key,area=localStorage)=>{
    window.dispatchEvent(new StorageEvent('storage',{storageArea:area,key:field,newValue:value}));done();
   };
   const latest=book(2300),old=book(1200,opposite);
   localStorage.setItem(key,latest);fire(old);
   const delayed={budget:db.budget,mode:displayMode,stored:localStorage.getItem(key)===lastSavedRaw};
   fire(latest);
   fire(book(50,opposite),key,sessionStorage);
   const unrelated=db.budget;
   fire(latest);act('add');done();expr='3.25';draft.note='编辑未完成';syncEntry();
   localStorage.setItem(key,book(8100));fire(book(7500,opposite));
   const during=[sheet,db.budget,expr,draft.note,pendingDiskSync];
   const blocked=saveBook({...db,budget:700},true);
   dismiss();done();
   const after=[db.budget,JSON.parse(localStorage.getItem(key)).budget,pendingDiskSync];
   const latestRaw=lastSavedRaw;
   localStorage.setItem(key,'{bad');fire(old);
   const corrupt=[db.budget,localStorage.getItem(key),$('#toast').textContent,lastSavedRaw===latestRaw];
   localStorage.removeItem(key);fire(null,null);
   const removed=[db.budget,localStorage.getItem(key),$('#toast').textContent,saveBook({...db,budget:800},true),lastSaveIssue?.code];
   localStorage.setItem(key,book(8300));fire(book(8300));
   const recovered=db.budget;
   return {theme,delayed,unrelated,during,blocked,after,corrupt,removed,recovered};
  },theme);
  assert.deepEqual(p.errors,[]);all.push(result);await p.close();
 }
 save('storage-order-'+(process.argv[2]||'current'),all);
 for(const c of all){
  assert.deepEqual(c.delayed,{budget:2300,mode:c.theme,stored:true});
  assert.equal(c.unrelated,2300);
  assert.deepEqual(c.during,['entry',2300,'3.25','编辑未完成',true]);
  assert.equal(c.blocked,false);
  assert.deepEqual(c.after,[8100,8100,false]);
  assert.deepEqual(c.corrupt.slice(0,2),[8100,'{bad']);assert.match(c.corrupt[2],/异常账本/);assert.equal(c.corrupt[3],true);
  assert.deepEqual(c.removed.slice(0,2),[8100,null]);assert.match(c.removed[2],/清空/);assert.deepEqual(c.removed.slice(3),[false,'conflict']);
  assert.equal(c.recovered,8300);
 }
 console.log('PASS both themes, delayed events, session storage, unfinished entry, damaged or cleared store and recovery.');
}).catch(err);
