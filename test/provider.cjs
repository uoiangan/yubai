const test=require('node:test'),assert=require('node:assert/strict'),P=require('../src/providers.js');
test('接口错误要区分认证、余额、频率、参数、重定向和服务繁忙，保留状态码',()=>{
  const messages=new Set();
  for(const [code,hint] of [[401,/密钥/],[402,/余额/],[403,/权限/],[404,/模型|地址/],[422,/参数/],[429,/频繁|限流/],[503,/繁忙/],[307,/重定向/],[504,/超时/]]){
    const message=P.httpProblem(code);
    assert.ok(message.includes('HTTP '+code));
    assert.match(message,hint);messages.add(message.replace(/\d+/g,''));
  }
  assert.equal(messages.size,9);
  assert.doesNotMatch(P.httpProblem(500),/密钥|余额/);
});
test('七个预设仅传服务商和密钥就能生成请求',()=>{
  const ids=['deepseek','qwen','glm','kimi','openai','claude','gemini'];
  assert.deepEqual(Object.keys(P.presets),ids);
  for(const id of ids){
    const config=P.config(id,'test-token');
    const r=P.wire(config,'system-rule','today-15');
    assert.ok(r.url.startsWith('https://'));assert.ok(!JSON.stringify(r.body).includes('test-token'));
    assert.ok(!r.url.includes('test-token'));
    assert.ok(JSON.stringify(r.body).includes('system-rule'));assert.ok(JSON.stringify(r.body).includes('today-15'));
    if(id==='claude'){assert.equal(r.headers['x-api-key'],'test-token');assert.ok(r.headers['anthropic-version']);assert.equal(r.body.system,'system-rule');assert.ok(r.body.max_tokens)}
    else if(id==='gemini'){assert.equal(r.headers['x-goog-api-key'],'test-token');assert.match(r.url,/:generateContent$/);assert.ok(r.body.contents)}
    else{assert.equal(r.headers.Authorization,'Bearer test-token');assert.ok(r.body.model);assert.equal(r.body.messages.length,2)}
  }
});
test('三种接口都只提取回复正文，缺失时明确失败',()=>{
  assert.equal(P.content('chat',{choices:[{message:{content:'ok'}}]}),'ok');
  assert.equal(P.content('claude',{content:[{type:'thinking',thinking:'x'},{type:'text',text:'ok'}]}),'ok');
  assert.equal(P.content('gemini',{candidates:[{content:{parts:[{thought:true,text:'bad'},{text:'ok'}]}}]}),'ok');
  for(const id of ['chat','claude','gemini'])assert.throws(()=>P.content(id,{error:'x'}));
});
test('拒绝空密钥、危险地址、含查询串地址，预设不能被覆盖',()=>{
  assert.throws(()=>P.config('qwen',''));
  assert.throws(()=>P.config('unknown','x'));
  for(const url of ['http://example.com/chat/completions','https://foo:bar@example.com/chat/completions','https://example.com/other','https://example.com/chat/completions?secret=x','https://example.com/chat/completions#abc'])assert.throws(()=>P.config('custom','x',url,'model'));
  assert.equal(P.config('deepseek','x','https://example.com/chat/completions','injected').host,'api.deepseek.com');
});
test('GLM 5.3 keeps supported thinking settings, Kimi 3.1 uses low effort for short extraction',()=>{
  const body=id=>P.wire(P.config(id,'placeholder-token'),'Return search criteria only','描述').body;
  assert.notEqual(body('glm').thinking?.type,'disabled');
  assert.equal(body('kimi').reasoning_effort,'low');
  assert.deepEqual(body('deepseek').thinking,{type:'disabled'});
  assert.equal(body('openai').store,false);
});
