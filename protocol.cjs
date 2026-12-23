'use strict';
const {address,emailFromStatus}=require('./accounts.cjs');
const names=Object.freeze({codex:'Codex',agy:'Antigravity'});
const instruction='Video planning only. Reply in text. Do not use tools, execute commands, access files, generate media, or perform external actions. Stop for review.\n\n';
function clean(value){
  return String(value||'').replace(/\x1b\[[0-9;?]*[A-Za-z]/g,'')
    .replace(/[\u0000-\u0008\u000b-\u001f\u007f-\u009f\u202a-\u202e\u2066-\u2069]/g,'')
    .replace(/https?:\/\/\S+/gi,'[link hidden]')
    .replace(/(bearer|api[_-]?key|token|password|secret|authorization)\s*[:= ]+\S+/gi,'$1 [hidden]')
    .replace(/[a-zA-Z0-9_=-]{36,}/g,'[hidden]')
    .replace(/[ \t]+/g,' ').trim();
}
const denied=/soft[- ]?deni|den(?:y|ied)|disallow|blocked|permission|not (?:allowed|approved)|forbidden|needs? approval|requires? approval|could not approve|refused/i;
function diagnostic(stderr){
  const rows=clean(stderr).split('\n').filter(Boolean);
  const first=rows.filter(s=>denied.test(s));
  return [...first,...rows.filter(s=>!denied.test(s))].slice(0,6).map(s=>s.slice(0,260)).join('\n');
}
function parseVersion(id,data){
  const m=clean(data).match(/(?:^|[\s:v])(\d{1,3})\.(\d{1,3})\.(\d{1,3})(?=$|\s|\+)/i);
  if(!m)return null;
  const major=+m[1],minor=+m[2],patch=+m[3];
  return {version:[major,minor,patch].join('.'),supported:id!=='agy'||(major===1&&(minor>5||(minor===5&&patch>=7)))};
}
function requestFor(id,content){
  if(id==='agy'){
    const settings={agentMode:'plan',toolPermission:'strict',allowNonWorkspaceAccess:false};
    return {args:['--mode','plan','--sandbox','--disable-slash-commands','--settings',JSON.stringify(settings),
        '--input-format','stream-json','--output-format','stream-json'],
      input:JSON.stringify({event:'user',message:{content}})+'\n',gate:true};
  }
  if(id!=='codex')throw Error('Unknown provider');
  return {args:['exec','--json','--ephemeral','--sandbox','read-only','--skip-git-repo-check','--ignore-user-config',
     '-c','features.shell_tool=false','-c','web_search="disabled"','-c','agents.enabled=false','-c','features.apps=false',
     '-c','features.hooks=false','-c','mcp_servers={}','-'],input:content,gate:false};
}
// Require the child to identify its actual access policy *before* any project text goes to stdin.
function validateInit(evt){
  const init=evt?.init;
  return evt?.event==='init'&&init?.permission_mode==='strict'&&
    [init.agent_mode,init.agentMode,init.execution_mode].includes('plan')&&
    (init.agent_mode===undefined||init.agent_mode==='plan')&&
    (init.agentMode===undefined||init.agentMode==='plan')&&
    (init.execution_mode===undefined||init.execution_mode==='plan');
}
function assess(id,run){
  const notices=diagnostic(run.stderr);
  if(run.issue)return {state:run.issue,notice:notices};
  let message='',completed=false,fault=false,tool=false,initSeen=false;
  const details=[];
  for(const line of String(run.stdout||'').split(/\r?\n/)){
    if(!line.trim())continue;
    let e;try{e=JSON.parse(line)}catch{fault=true;continue}
    if(!e||typeof e!=='object'){fault=true;continue}
    if(id==='agy'){
      if(e.event==='init'){if(initSeen||!validateInit(e))fault=true;initSeen=true}
      else if(e.event==='result'){
        if(completed||e.result?.status!=='SUCCESS'||e.result.error)fault=true;
        else if(typeof e.result.response==='string'){message=e.result.response;completed=true}
        if(e.result?.error)details.push(clean(e.result.error));
      }else if(e.event==='step_update'){
        const s=e.step_update||{};
        if(s.state==='ERROR'||s.state==='FAILED'||s.error)fault=true;
        if(s.error)details.push(clean(s.error));
        if(!['user_input','agent_response','thinking','reasoning','planning'].includes(s.step_type))tool=true;
      }else{fault=true;details.push(clean(e.message||e.error||e.event))}
    }else{
      if(e.type==='turn.completed')completed=true;
      else if(e.type==='error'||e.type==='turn.failed'){fault=true;details.push(clean(e.message||e.error?.message))}
      else if(e.type?.startsWith('item.')){
        const item=e.item||{};
        if(!['agent_message','reasoning','todo_list','plan'].includes(item.type))tool=true;
        if(item.type==='agent_message'&&e.type==='item.completed'&&typeof item.text==='string')message=item.text;
        if(item.error||['failed','declined','denied','blocked'].includes(item.status))fault=true;
      }else if(!['turn.started','thread.started'].includes(e.type))fault=true;
    }
  }
  const notice=diagnostic([notices,...details].join('\n'));
  let state='reply';
  if(id==='agy'&&!initSeen)state='policy-unverified';
  else if(denied.test(notice))state='blocked';
  else if(run.code!==0||fault||!completed||!message.trim())state='incomplete';
  else if(tool||notice||String(run.stderr||'').trim())state='review';
  return {state,notice:notice||(tool?'Unapproved tool activity was reported. Inspect the CLI before retrying.':''),response:message.trim()};
}
function makeGateway({resolve,run,settings,confirm,accountEmail}){
  let busy=false;
  async function probe(id,binary){
    const versionRun=await run(binary,{args:['--version']},12000);
    const info=parseVersion(id,[versionRun.stdout,versionRun.stderr].join('\n'));
    if(versionRun.issue||versionRun.code!==0||!info)return {state:versionRun.issue||'unknown-version'};
    const meta={version:info.version};
    if(id==='agy'){
      meta.configured=settings();
      const h=await run(binary,{args:['--help']},12000);
      const usage=[h.stdout,h.stderr].join('\n');
      const flags=['--mode','--settings','--sandbox','--disable-slash-commands','--input-format','--output-format'];
      if(!['plan','auto','default','accept-edits','unset (auto may apply)'].includes(meta.configured)||h.issue||h.code!==0||!info.supported||!flags.every(f=>usage.includes(f))||!/\bplan\b/i.test(usage)||meta.configured==='unreadable')return {...meta,state:'policy-unverified'};
    }
    if(id==='agy'&&meta.configured==='unset (auto may apply)')meta.warning='Default setting unset';
    const check=await run(binary,{args:id==='agy'?['login','--status']:['login','status']},18000);
    if(check.issue)return {...meta,state:check.issue};
    const text=[check.stdout,check.stderr].join('\n').trim();
    const statusEmail=emailFromStatus(text);
    if(check.code===0&&!/not signed in|not logged in|not authenticated|login required|unknown (option|flag)|authentication required|permission denied|unauthenticated|soft.denied/i.test(text)
       &&(/\b(logged in|signed in|authenticated|logged_in|signed_in)\b/i.test(text)||(id==='agy'&&statusEmail))){
      let email=statusEmail;
      if(id==='codex'){
        const chatgpt=/\bchatgpt\b/i.test(text)&&!/(?:api[ _-]?key|bedrock)/i.test(text);
        email=chatgpt?statusEmail:null;
        if(chatgpt&&!email&&accountEmail){
          try{email=address(await accountEmail(binary))}catch{email=null}
        }
      }
      return {...meta,state:'signed-in',email};
    }
    if(check.code===1&&((id==='agy'&&!text)||/not logged in|not signed in|login required|not authenticated/i.test(text)))return {...meta,state:'signed-out'};
    return {...meta,state:'check-failed'};
  }
  return async function handle(req){
    if(!req||typeof req!=='object')return {state:'invalid'};
    const {id,action,prompt}=req;
    if(typeof id!=='string'||!Object.hasOwn(names,id)||!['check','login','ask'].includes(action))return {state:'invalid'};
    if(action==='ask'&&(typeof prompt!=='string'||!prompt.trim()||prompt.length>12000||/[\0\u202a-\u202e\u2066-\u2069]/.test(prompt)))return {state:'invalid'};
    if(busy)return {state:'busy'};
    busy=true;
    try{
      const binary=resolve(id);
      if(!binary)return {state:'missing'};
      const meta=await probe(id,binary);
      if(action==='check')return meta;
      if(action==='login'){
        if(meta.state!=='signed-out')return meta;
        if(!await confirm({name:names[id],binary,action}))return {...meta,state:'cancelled'};
        const result=await run(binary,{args:['login']},240000);
        if(result.issue||result.code!==0)return {...meta,state:result.issue||'login-failed'};
        return await probe(id,binary);
      }
      if(meta.state!=='signed-in')return meta;
      const text=instruction+prompt;
      if(!await confirm({name:names[id],binary,action,text}))return {...meta,state:'cancelled'};
      const result=await run(binary,requestFor(id,text),180000);
      return {...meta,...assess(id,result)};
    }catch{return {state:'unavailable'}}
    finally{busy=false}
  };
}
module.exports={makeGateway,requestFor,parseVersion,validateInit,assess,instruction,diagnostic};
