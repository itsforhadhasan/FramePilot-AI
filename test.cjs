'use strict';
const test=require('node:test');
const assert=require('node:assert/strict');
const {makeGateway,parseVersion,validateInit,requestFor,assess,diagnostic}=require('./protocol.cjs');
const init={event:'init',init:{permission_mode:'strict',agent_mode:'plan'}};
const end={event:'result',result:{status:'SUCCESS',response:'পরিকল্পনা'}};
const ok={code:0,stderr:'',stdout:[init,end].map(e=>JSON.stringify(e)).join('\n')};
const ask={id:'agy',action:'ask',prompt:'বাংলায় সাজাও\n"quoted" & | ✓'};
function harness({version='1.6.0',mode='auto',policy=true,missing=false,response=ok,logged=true,approve=true}={}){
 const calls=[],prompts=[];
 const handle=makeGateway({
  resolve:id=>missing?null:{file:id+'.exe',prepend:[]},
  settings:()=>mode,
  confirm:async info=>{prompts.push(info);return approve},
  run:async (bin,spec)=>{
    calls.push(spec);
    const args=spec.args;
    if(args[0]==='--version')return {code:0,stdout:'agy version '+version};
    if(args[0]==='--help')return {code:0,stdout:policy?'--mode plan --settings --sandbox --disable-slash-commands --input-format --output-format':''};
    if(args[0]==='login'&&args.length===2)return {code:logged?0:1,stdout:logged?'Logged in':'Not logged in',stderr:''};
    return response
  }
 });return {handle,calls,prompts};
}
test('unknown or old build stays off',async()=>{
 for(const version of ['unknown','1.5.6','2.0.0']){
  const h=harness({version});const r=await h.handle(ask);
  assert.ok(['unknown-version','policy-unverified'].includes(r.state));
  assert.equal(h.calls.some(c=>c.input),false);
 }
 assert.equal(parseVersion('agy','agy v1.5.7').supported,true);
});
test('unsupported flags, unreadable or unknown mode block a request',async()=>{
 for(const options of [{policy:false},{mode:'unreadable'},{mode:'unexpected'}]){
   const h=harness(options);assert.equal((await h.handle(ask)).state,'policy-unverified');assert.equal(h.prompts.length,0);
 }
});
test('strict and matching execution mode must both be confirmed',()=>{
 assert.equal(validateInit(init),true);
 for(const partial of [{},{permission_mode:'strict'},{permission_mode:'strict',agent_mode:'auto'},{agent_mode:'plan',permission_mode:'request-review'},{agent_mode:'plan',permission_mode:'strict',agentMode:'auto'}]){
  assert.equal(validateInit({event:'init',init:partial}),false);
 }
});
test('status check never starts a login or sends project text',async()=>{
 const h=harness();const r=await h.handle({id:'agy',action:'check'});
 assert.equal(r.state,'signed-in');assert.equal(r.configured,'auto');assert.equal(h.prompts.length,0);
 assert.equal(h.calls.some(s=>s.input||s.args.join(' ')==='login'),false)
});
test('signed out and cancelled are separate and never send',async()=>{
 const first=harness({logged:false});assert.equal((await first.handle(ask)).state,'signed-out');
 const other=harness({approve:false});assert.equal((await other.handle(ask)).state,'cancelled');
 assert.equal(other.calls.some(s=>s.input),false);
 assert.equal(first.calls.some(s=>s.input),false);
});
test('prompt passes via stdin as one user message with strict per-session settings',async()=>{
 const h=harness();const result=await h.handle(ask);
 assert.equal(result.state,'reply');assert.equal(h.prompts.length,1);
 const spec=h.calls.at(-1),args=spec.args;
 assert.equal(args[args.indexOf('--mode')+1],'plan');
 assert.equal(JSON.parse(args[args.indexOf('--settings')+1]).toolPermission,'strict');
 assert.ok(spec.gate);assert.equal(args.join(' ').includes(ask.prompt),false);
 assert.ok(JSON.parse(spec.input).message.content.endsWith(ask.prompt));
 assert.equal(JSON.parse(spec.input).message.content,h.prompts[0].text);
});
test('zero exit plus soft denial preserves warning and never indicates clean completion',()=>{
 const r=assess('agy',{...ok,stderr:'write_file soft-denied: permission required\n'});
 assert.equal(r.state,'blocked');assert.ok(r.notice.includes('write_file'));assert.equal(r.response,'পরিকল্পনা');
 assert.equal(assess('agy',{...ok,stderr:'other CLI advisory'}).state,'review');
});
test('zero exit with missing or invalid terminal response never counts as success',()=>{
 for(const stdout of ['',JSON.stringify(init),'bad',ok.stdout.replace('SUCCESS','ERROR'),ok.stdout.replace('পরিকল্পনা','')]){
   assert.ok(assess('agy',{...ok,stdout}).state!=='reply');
 }
 assert.equal(assess('agy',{...ok,code:1}).state,'incomplete');
});
test('provider allowlist, unsupported login and credential redaction',async()=>{
 const h=harness();assert.equal((await h.handle({id:'__proto__',action:'check'})).state,'invalid');
 assert.equal((await h.handle({id:'agy',action:'tools'})).state,'invalid');
 assert.equal((await h.handle({...ask,prompt:'  '})).state,'invalid');
 assert.equal(h.calls.length,0);
 assert.ok(!diagnostic('permission denied token=SECRET123').includes('SECRET123'))
});
test('Codex requires final message and turn completion, and uses read-only',()=>{
 const req=requestFor('codex','Hello');assert.ok(req.args.includes('read-only'));assert.ok(req.args.includes('features.shell_tool=false'));
 assert.equal(req.input,'Hello');
 const item=JSON.stringify({type:'item.completed',item:{type:'agent_message',text:'one'}})
 assert.equal(assess('codex',{...ok,stdout:item}).state,'incomplete');
 assert.equal(assess('codex',{...ok,stdout:item+'\n{"type":"turn.completed"}'}).state,'reply')
});
test('no parallel prompt approvals',async()=>{
 const h=harness();const p=h.handle(ask);assert.equal((await h.handle(ask)).state,'busy');await p;
 assert.equal(h.prompts.length,1)
});

test('reported 1.5.31 / unset defaults never authorize automatic execution',async()=>{
 const mode='unset (auto may apply)';
 const h=harness({version:'1.5.31',mode,approve:false});
 const r=await h.handle(ask);
 assert.equal(r.version,'1.5.31');assert.equal(r.configured,mode);
 assert.equal(r.state,'cancelled');assert.equal(h.calls.some(x=>x.input),false);
 const probe=harness({version:'1.5.31',mode,response:{code:0,issue:'policy-unverified',stderr:''}});
 const out=await probe.handle(ask);
 assert.equal(out.state,'policy-unverified');
 const argv=probe.calls.at(-1).args;
 assert.equal(argv[argv.indexOf('--mode')+1],'plan');
 assert.equal(JSON.parse(argv[argv.indexOf('--settings')+1]).toolPermission,'strict');
 assert.equal(argv.includes('auto'),false)
});
test('only a verified unambiguous account address is accepted',()=>{
 const {emailFromStatus,codexAddress,address}=require('./accounts.cjs');
 assert.equal(emailFromStatus('Signed in as Person+work@Example.com\nWarning: help@invalid.test'),'Person+work@Example.com');
 assert.equal(emailFromStatus('Logged in to Google (abc@example.org)'),'abc@example.org');
 assert.equal(emailFromStatus('Authenticated\nEmail: abc@example.org'),'abc@example.org');
 for(const row of ['Warning: contact support@example.org','Signed in\nError: help@site.test','Not signed in as other@site.test','a@b.co\nc@d.co','https://foo@site.test'])assert.equal(emailFromStatus(row),null);
 for(const s of ['<b>a@site.test</b>','a@domain','me@site.com\nPassword: 4','x@site.com\u202e','a..b@site.com'])assert.equal(address(s),null);
 const chat={id:2,result:{account:{type:'chatgpt',email:'somebody@example.org'}}};
 assert.equal(codexAddress(chat),'somebody@example.org');
 assert.equal(codexAddress({...chat,id:1}),null);
 assert.equal(codexAddress({...chat,error:{message:'not signed in'}}),null);
 assert.equal(codexAddress({id:2,result:{account:{type:'apiKey',email:'ignored@site.test'}}}),null);
});
test('read-only identity check returns only the verified email and safely degrades if absent',async()=>{
 let lookups=0,login=false;
 const handle=makeGateway({resolve:id=>({file:id}),settings:()=> 'plan',confirm:()=>{throw Error()},
  run:async(_,s)=>{
   const [cmd,flag]=s.args;assert.ok(!s.input);
   if(cmd==='--version')return {code:0,stdout:'0.175.0'};
   assert.equal(cmd,'login');assert.equal(flag,'status');
   return login?{code:0,stdout:'Logged in using ChatGPT'}:{code:1,stdout:'Not logged in'}
  },accountEmail:async()=>{if(++lookups===1)return 'one@example.org';throw Error('not available')}
 });
 const probe=()=>handle({action:'check',id:'codex'});
 assert.equal((await probe()).state,'signed-out');assert.equal(lookups,0);login=true;
 assert.deepEqual(await probe(),{state:'signed-in',version:'0.175.0',email:'one@example.org'});
 assert.deepEqual(await probe(),{state:'signed-in',version:'0.175.0',email:null})
});
test('Antigravity login only reports identity from the verified subsequent status',async()=>{
 let logged=false;
 const gate=makeGateway({resolve:()=>({}),settings:()=> 'plan',confirm:r=>r.action==='login',
  run:async(_,s)=>{
   if(s.args[0]==='--version')return {code:0,stdout:'1.5.31'};
   if(s.args[0]==='--help')return {code:0,stderr:'--mode plan --settings --sandbox --disable-slash-commands --input-format --output-format'};
   if(s.args[1]==='--status')return logged?{code:0,stdout:'Signed in as new@example.org'}:{code:1,stderr:'not signed in'};
   assert.deepEqual(s.args,['login']);logged=true;return {code:0,stdout:'old@example.org'}
  }});
 const result=await gate({action:'login',id:'agy'});
 assert.equal(result.email,'new@example.org');assert.equal(result.state,'signed-in');
});
test('identity subprocess performs only the read-only handshake and ignores unrelated messages',async()=>{
 const {readCodexEmail}=require('./accounts.cjs');
 const mock=`
  const readline=require('node:readline').createInterface({input:process.stdin});
  const expected=['initialize','initialized','account/read'];
  const reply=obj=>console.log(JSON.stringify(obj));
  if(!process.argv.includes('app-server')||!process.argv.includes('stdio://'))process.exit(1);
  readline.on('line',line=>{
    const item=JSON.parse(line);
    if(item.method!==expected.shift())process.exit(2);
    if(item.method==='initialize')reply({id:item.id,result:{userAgent:'mock'}});
    if(item.method==='initialized')reply({method:'account/updated',params:{email:'ignore@example.org'}});
    if(item.method==='account/read'){
      if(JSON.stringify(item.params)!=='{"refreshToken":false}')process.exit(3);
      reply({id:item.id,result:{account:{type:'chatgpt',email:'reader@example.org',planType:'test'}}});
    }
  })`;
 const cli={file:process.execPath,prepend:['-e',mock,'--']};
 const children=new Set();
 assert.equal(await readCodexEmail(cli,children,{SystemRoot:process.env.SystemRoot}),'reader@example.org');
 const broken={...cli,prepend:['-e','console.log("Access denied");','--']};
 assert.equal(await readCodexEmail(broken,children,{SystemRoot:process.env.SystemRoot}),null);
});
