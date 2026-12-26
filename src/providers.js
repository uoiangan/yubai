const P=(()=>{
  const presets={
    deepseek:{label:'DeepSeek',color:'#4276fa',model:'deepseek-flash',url:'https://api.deepseek.com/chat/completions'},
    qwen:{label:'通义千问',color:'#7858ef',model:'qwen-plus',url:'https://dashscope.aliyuncs.com/compatible-mode/v1/chat/completions'},
    glm:{label:'智谱 GLM',color:'#2985db',model:'glm-5.3-flash',url:'https://open.bigmodel.cn/api/paas/v4/chat/completions'},
    kimi:{label:'Kimi',color:'#263644',model:'kimi-k3.1-pro',url:'https://api.moonshot.cn/v1/chat/completions'},
    openai:{label:'OpenAI',color:'#222b31',model:'gpt-6.1-terra',url:'https://api.openai.com/v1/chat/completions'},
    claude:{label:'Claude',color:'#d87252',model:'claude-haiku-5-5',url:'https://api.anthropic.com/v1/messages',format:'claude'},
    gemini:{label:'Gemini',color:'#4771e7',model:'gemini-3.8-flash',url:'https://generativelanguage.googleapis.com/v1beta/models/gemini-3.8-flash:generateContent',format:'gemini'}
  };
  function describe(id,endpoint,model){
    const cfg=id==='custom'?{label:'自定义',model,url:endpoint}:Object.hasOwn(presets,id)?presets[id]:null;
    const resolvedModel=typeof cfg?.model==='string'?cfg.model.trim():'';
    if(!cfg||!resolvedModel)throw Error('请选择服务商或填写模型名称');
    let u;
    try{u=new URL(cfg.url)}catch{throw Error('请输入完整的 HTTPS 地址')}
    if(u.protocol!=='https:'||u.username||u.password||u.search||u.hash||(id==='custom'&&!u.pathname.endsWith('/chat/completions')))throw Error('自定义接口需为以 /chat/completions 结尾的 HTTPS 地址');
    return {id,label:cfg.label,url:u.href,model:resolvedModel,host:u.host,format:cfg.format||'chat'};
  }
  function config(id,secret,endpoint,model){
    if(typeof secret!=='string'||!/^[!-~]{1,512}$/.test(secret))throw Error('请填写有效的 API Key，不能包含空格');
    return {...describe(id,endpoint,model),secret};
  }
  // The Android bridge only returns public routing metadata. Reconstruct the
  // preset locally and refuse silent endpoint or model changes on upgrade.
  function restore(record){
    if(!record||typeof record.id!=='string'||'secret' in record)throw Error('无效的接口配置');
    const {id,url,model,format}=record;
    const cfg=describe(id,url,model);
    if(cfg.url!==url||cfg.model!==model||cfg.format!==format)throw Error('接口已变更，请重新配置');
    return {...cfg,saved:true};
  }
  function wire(api,system,text){
    const {format,secret,url,model}=api;
    const headers={'Content-Type':'application/json'};
    let body;
    if(format==='claude'){
      if(!api.saved)headers['x-api-key']=secret;
      headers['anthropic-version']='2023-06-01';
      body={model,max_tokens:1024,system,messages:[{role:'user',content:text}]};
    }else if(format==='gemini'){
      if(!api.saved)headers['x-goog-api-key']=secret;
      body={systemInstruction:{parts:[{text:system}]},contents:[{role:'user',parts:[{text}]}]};
    }else{
      if(!api.saved)headers.Authorization='Bearer '+secret;
      body={model,messages:[{role:'system',content:system},{role:'user',content:text}],stream:false};
      // GLM-5.3-Flash accepts enabled thinking only. Leave it at its supported default.
      if(api.id==='deepseek')body.thinking={type:'disabled'};
      if(api.id==='kimi')body.reasoning_effort='low';
      if(api.id==='qwen')body.enable_thinking=false;
      if(api.id==='openai')body.store=false;
    }
    return {headers,body,url};
  }
  function content(format,data){
    if(!data||typeof data!=='object')throw Error('接口返回内容为空或格式无效');
    let text;
    if(format==='claude'){
      if(!Array.isArray(data.content))throw Error('Claude 接口未返回正文内容');
      text=data.content.filter(c=>c&&c.type==='text'&&typeof c.text==='string').map(c=>c.text).join('');
    }else if(format==='gemini'){
      const parts=data.candidates?.[0]?.content?.parts;
      if(!Array.isArray(parts))throw Error('Gemini 接口未返回正文内容');
      text=parts.filter(p=>p&&!p.thought&&typeof p.text==='string').map(p=>p.text).join('');
    }else{
      const msg=data.choices?.[0]?.message?.content;
      text=Array.isArray(msg)?msg.filter(c=>c&&c.type==='text'&&typeof c.text==='string').map(c=>c.text).join(''):msg;
    }
    if(typeof text!=='string'||!text.trim())throw Error('Empty response');
    return text.trim();
  }
  // Never show the remote error body. It may contain a request excerpt or key.
  function httpProblem(status){
    const label='（HTTP '+status+'）';
    if(status>=300&&status<400)return '接口重定向已拦截'+label+'。请核对最终 HTTPS 地址。';
    const reason={
      400:'请求格式不支持，请核对接口和模型',
      401:'密钥认证失败，请在「AI 接口」检查服务商和密钥',
      402:'服务商账户余额或可用额度不足，请检查账户',
      403:'没有访问权限，请核对模型权限或账号状态',
      404:'找不到接口或模型，请核对地址和模型名称',
      408:'请求超时，请检查网络后重试',
      413:'发送的内容太长，请缩短输入',
      422:'请求参数不匹配，请核对模型和接口格式',
      429:'请求过于频繁或已达到限额，请稍后再试',
      500:'服务商内部错误，请稍后再试',
      502:'服务商网关暂时不可用，请稍后再试',
      503:'服务商繁忙，请稍后再试',
      504:'服务商网关超时，请稍后再试'
    }[status];
    return (reason||'服务商未能完成请求')+label+'。';
  }
  return {presets,config,describe,restore,wire,content,httpProblem};
})();
if(typeof module!=='undefined')module.exports=P;
