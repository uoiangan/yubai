// Only a complete expression can be saved. Every operator and decimal
// separator the keypad accepts must leave room for at least one digit.
const {run,page,assert,save,err}=require('./lab6.cjs');
run(async browser=>{
 const p=await page(browser,360,704,{reduce:true,html:process.env.ENTRY||'build/v03assets/index.html'});
 await p.waitForSelector('.guide');
 const result=await p.evaluate(()=>{
  act('guideDone');done();
  const cases=[],stored=[];
  const type=s=>{for(const k of s)act('num:'+k);done()};
  for(const mode of ['dark','light']){
   dismiss();done();
   if(!saveBook({...F.emptyBook(),accounts:[{id:'a',name:'测试',balance:10000}]},true))throw Error('fixture');
   render(false);done();act('mode:'+mode);done();startEntry({from:'a'});done();
   if(mode!==displayMode)throw Error('theme not active');
   const check=(before,press,after,warning='')=>{
    act('num:清空');type(before);hideToast();
    if(expr!==before)throw Error('premature stop '+expr+' / '+before);
    type(press);
    const msg=$('#toast').classList.contains('up')?$('#toast').textContent:'';
    cases.push({mode:displayMode,before,press,after,warning,msg,actual:expr,preview:$('#amount>div').textContent,rows:db.rows.length});
   };
   const full='88888888.88-11111111.11',at22='88888888.88-11111111.1',int22='88888888.8-11111111-10';
   const zero23='8888888.88-1111111.11-0';
   for(const op of ['+','-']){
    check(full,op,full,'23');
    check(at22,op,at22,'23');
   }
   check(int22,'.',int22,'23');
   check('88888888.88-11111111-','.','88888888.88-11111111-','23');
   check('88888888.8-11111111-','.1','88888888.8-11111111-0.1');
   check(zero23,'9',zero23.slice(0,-1)+'9');
   check(zero23.slice(0,-1),'+8',zero23.slice(0,-2)+'+8');
   check(int22,'81',int22+'8','23');
   check('8888888.88-1111111.11-','.','8888888.88-1111111.11-','23');
   check('12345678','9','12345678','8');
   check('12345678','.99','12345678.99');
   check('1.23','4','1.23','2');
   check('1.2','.','1.2','小数点');
   check('','.08','0.08');
   check('0','5','5');
   check('1.','+','1.','小数点');
   check('12','+-.8','12-0.8');
   for(const finish of ['完成','再记']){
    act('num:清空');type('9+');act('num:'+finish);done();
    if(db.rows.length||sheet!=='entry'||!$('#toast').textContent.includes('末尾'))throw Error('partial expression saved');
   }
   act('num:清空');type(at22);type('+');act('num:erase');type('23');
   const beforeSave=expr;
   act('num:再记');done();
   const first=db.rows[0]?.amount,blank=expr;
   type('12.34-1.01');act('num:完成');done();
   stored.push({mode:displayMode,beforeSave,first,blank,amounts:db.rows.map(r=>r.amount),
    disk:JSON.parse(localStorage.getItem(key)).rows.map(r=>r.amount)});
  }
  return {cases,stored};
 });
 assert.deepEqual(p.errors,[]);await p.close();
 save('entry-limits-'+(process.argv[2]||'current'),result);
 const failed=result.cases.filter(r=>r.actual!==r.after||r.actual.length>23||r.rows||!r.preview.endsWith(r.actual)||
  (r.warning?!r.msg.includes(r.warning):!!r.msg));
 console.log('Keypad checks',result.cases.length,'failed',failed.length,'max characters',Math.max(...result.cases.map(r=>r.actual.length)));
 assert.deepEqual(failed.slice(0,2),[]);
 for(const {beforeSave,first,blank,amounts,disk} of result.stored){
  assert.equal(beforeSave,'88888888.88-11111111.23');
  assert.equal(first,7777777765);assert.equal(blank,'');
  assert.deepEqual(amounts,[1133,7777777765]);assert.deepEqual(disk,amounts);
 }
}).catch(err);
