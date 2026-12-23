'use strict';
// Pure JS editor tests. No system clipboard or browser session is used.
const test=require('node:test'),assert=require('node:assert/strict');
const fs=require('node:fs'),vm=require('node:vm');
function fixture(remote){
 const html=fs.readFileSync('index.html','utf8');
 const elements=new Map(),draw=new Proxy({measureText:s=>({width:s.length*16}),createLinearGradient:()=>({addColorStop(){}}),createRadialGradient:()=>({addColorStop(){}})},{get:(o,k)=>o[k]||(()=>{})});
 function elem(value=''){
  const events={};
  return {value,children:[],style:{setProperty(){}},dataset:{},classList:{toggle(){},contains(){return false}},
    getContext:()=>draw,querySelector:()=>elem(),addEventListener(n,f){events[n]=f},append(...n){this.children.push(...n)},
    replaceChildren(){this.children=[]},setAttribute(k,v){this[k]=v},removeAttribute(k){delete this[k]},focus(){},select(){this.selectionStart=0;this.selectionEnd=this.value.length},
    showModal(){this.open=true},close(s){this.open=false;this.returnValue=s;events.close?.()},scrollIntoView(){this.revealed=true}}
 }
 for(const m of html.matchAll(/id="([^"]+)"/g))elements.set(m[1],elem());
 function el(id){assert.ok(elements.has(id),'Element not found: '+id);return elements.get(id)}
 for(const [k,v] of Object.entries({ratio:'16:9',kind:'Social reel',brandName:'Test brand',brief:'প্রথম ভিডিও',target:'Codex'}))el(k).value=v;
 const document={getElementById:el,createElement:()=>elem(),querySelectorAll:()=>[],querySelector:()=>remote?{content:"testing"}:null};
 const ctx=vm.createContext({document,window:{},fetch:remote,setInterval(){},setTimeout,clearTimeout,Blob,cancelAnimationFrame(){},navigator:{},console});
 const run=js=>vm.runInContext(js,ctx);
 for(const name of ['bridge.js','studio.js','export.js'])run(fs.readFileSync(name,'utf8'));
 return {el,run};
}
test('each editor approval is separate and edits reopen affected stages',()=>{
 const {run,el}=fixture();
 for(let i=0;i<6;i++){assert.equal(run('step'),i);el('approve').onclick()}
 assert.equal(el('approve').textContent,'Export MP4');
 assert.equal(el('exportBox').open,undefined);
 el('approve').onclick();assert.ok(el('exportBox').open);
 el('exportNo').onclick();
 el('narration').value='New script';el('narration').oninput();assert.equal(run('step'),1)
});
test('manual voice transfer copies narration only. A failed write highlights the fallback',async()=>{
 const {run,el}=fixture();el('target').value='ElevenLabs';run("displayTab('handoffP');setRequestLabel()");
 assert.ok(el('manualOpen').href.startsWith('https://elevenlabs.io/'));
 assert.equal(el('prompt').value,run("scenes.map(s=>s.script).join('\\n\\n')"));
 await el('clip').onclick();
 assert.match(el('copyStatus').textContent,/Ctrl\+C/);assert.ok(el('copyRow').revealed);
 run('navigator.clipboard={async writeText(s){this.text=s}}');await el('clip').onclick();
 assert.equal(run('navigator.clipboard.text'),el('prompt').value);
 assert.equal(el('copyStatus').dataset.state,'ok')
});
test('opening a plan needs visible confirmation, new approvals and fresh media',async()=>{
 const {run,el}=fixture(),data=run('planData()');data.project='New project';
 const open=()=>el('opener').onchange({target:{files:[{size:100,text:async()=>JSON.stringify(data)}]}});
 await open();assert.ok(el('replaceBox').open);el('declineOpen').onclick();assert.equal(el('brandName').value,'Test brand');
 await open();el('yesOpen').onclick();assert.equal(el('brandName').value,'New project');assert.equal(run('step'),0);
 assert.equal(el('planStatus').dataset.state,'ok')
});
test('account panel separates browser-only tools and desktop providers',()=>{
 const {run,el}=fixture();el('connections').onclick();
 assert.equal(el('providers').children.length,2);assert.ok(el('connectDialog').open);
 assert.ok(el('webTools').children.every(a=>a.href.startsWith('https://')&&a.rel==='noopener noreferrer'));
 el('target').value='Google Flow';run("displayTab('handoffP');setRequestLabel()");
 assert.equal(el('requestOpen').hidden,true);assert.match(el('prompt').value,/Scene 1/);
 assert.doesNotMatch(el('prompt').value,/Scene 2/);
 el('target').value='Codex';run('setRequestLabel()');assert.ok(!el('requestOpen').hidden)
});
test('AI proposal is inert until reviewed, preserves locks and resets affected reviews',()=>{
 const {el,run}=fixture();
 el('fromBrief').onclick();assert.match(el('prompt').value,/JSON array/);
 for(let i=0;i<6;i++)el('approve').onclick();
 const first=run('scenes[0].headline');
 run('scenes[0].locked=true');el('importScript').onclick();
 el('proposalData').value='bad';el('proposalRead').onclick();assert.equal(el('proposalYes').disabled,true);
 el('proposalData').value=JSON.stringify(Array(5).fill({headline:'বাংলা',script:'Voice',motion:'Signal',seconds:60,locked:true}));
 el('proposalRead').onclick();assert.equal(el('proposalYes').disabled,false);
 assert.notEqual(run('scenes[1].headline'),'বাংলা');el('proposalYes').onclick();
 assert.equal(run('scenes[0].headline'),first);assert.equal(run('scenes[1].headline'),'বাংলা');assert.equal(run('step'),1);
 assert.equal(run('scenes[1].seconds'),6);assert.equal(run('scenes[1].locked'),false);
});
test('login and text review each show a cancellable dialog before any provider operation',async()=>{
 const calls=[];
 const {run,el}=fixture(async(route,{body})=>{
  const payload=JSON.parse(body);calls.push([route,payload]);
  const result=route==='/api/check'?{state:payload.id==='codex'?'signed-in':'signed-out'}:
   route==='/api/review'?{state:'review',name:payload.id,text:payload.prompt,ticket:'one'}:{state:'cancelled'};
  return {ok:true,json:async()=>result}
 });
 el('connections').onclick();
 const signIn=el('providers').children[1].children[0].children[1].children[1];
 const pending=signIn.onclick();await new Promise(resolve=>setImmediate(resolve));
 assert.ok(el('authorize').open);assert.match(el('authTitle').textContent,/Google/);
 assert.equal(calls.length,2);el('authNo').onclick();await pending;
 assert.equal(calls[2][1].approve,false);
 el('closeConnect').onclick();el('fromBrief').onclick();el('requestOpen').onclick();await run("dispatch('check','codex')");
 assert.equal(el('sendOnce').disabled,false);
 const p=el('sendOnce').onclick();await new Promise(resolve=>setImmediate(resolve));
 assert.equal(el('authPayload').textContent,el('prompt').value);
 el('authNo').onclick();await p;
 assert.equal(calls[5][1].approve,false);
});
test('render action is separate and streams the expected number of frames',async()=>{
 let count=0;
 const {el,run}=fixture(async(route,opt)=>{
  if(route==='/api/export/frames')count+=Number(opt.headers['x-fp-count']);
  const result=route==='/api/export/finish'?{state:'saved',path:'Test.mp4'}:{state:'ready',key:'test'};
  return {ok:true,json:async()=>result};
 });
 run("paint=()=>{};monitor.toBlob=cb=>cb(new Blob(['test']))");
 for(let i=0;i<7;i++)el('approve').onclick();
 assert.equal(count,0);await el('exportYes').onclick();
 assert.equal(count,900);assert.equal(el('exportTitle').textContent,'MP4 saved');
 assert.equal(run('pos'),0);
});
test('scene video sync loops at scene-relative time and metadata omits media content',async()=>{
 const {run}=fixture();
 run("footage[2]={name:'out.mp4',video:{duration:2,readyState:4,paused:true,addEventListener(type,fn){this[type]=fn},removeEventListener(){},set currentTime(t){this.at=t;this.seeked()},get currentTime(){return this.at||0}}}");
 await run('prepareClip(2,5.375)');
 assert.equal(run('footage[2].video.currentTime'),1.375);
 assert.equal(run('planData().backgroundFiles[2]'),'out.mp4');
 assert.ok(!JSON.stringify(run('planData()')).includes('readyState'));
});
test('signed-in popup, account card and header agree, and identity never goes into the plan',async()=>{
 let current='demo@example.net';
 const {run,el}=fixture(async(route,{body})=>{
  assert.equal(route,'/api/check');
  const {id}=JSON.parse(body);
  return {ok:true,json:async()=>id==='codex'&&current?{state:'signed-in',email:current}:{state:'signed-out'}}
 });
 await run('refreshAccounts(true)');
 assert.equal(el('accountNotice').hidden,false);
 assert.equal(el('accountNoticeTitle').textContent,'Signed in to Codex');
 assert.equal(el('accountNoticeBody').textContent,current);
 el('dismissAccount').onclick();
 assert.equal(el('accountNotice').hidden,true);
 assert.equal(el('accountEmail').textContent,current);
 el('connections').onclick();
 assert.equal(el('providers').children[0].children[2].children[0].textContent,current);
 assert.ok(!JSON.stringify(run('planData()')).includes(current));
 assert.ok(!run('promptText();$("prompt").value').includes(current));
 current='second@example.org';await run('refreshAccounts(true)');
 assert.equal(el('accountEmail').textContent,current);
 assert.equal(el('accountNoticeBody').textContent,current);
 current=null;await run('refreshAccounts(true)');
 assert.equal(el('accountEmail').textContent,'');assert.equal(el('accountNotice').hidden,true);
 assert.equal(el('connections').title,'Sign in & accounts');
 assert.equal(el('accountNoticeBody').textContent,'');
});
test('two providers stay distinct and a failed login never gets a success notice',async()=>{
 const {run,el}=fixture(async(route,{body})=>({ok:true,json:async()=>({state:'signed-in',email:JSON.parse(body).id+'@example.net'})}));
 await run('refreshAccounts(true)');assert.match(el('accountNoticeBody').textContent,/Antigravity · agy@example.net/);
 assert.match(el('accountNoticeBody').textContent,/Codex · codex@example.net/);
 el('target').value='Antigravity';run('showAccounts()');assert.equal(el('accountEmail').textContent,'agy@example.net');
 run("rememberAccount('agy',{state:'login-failed'})");
 assert.equal(el('accountNotice').hidden,true);assert.equal(el('accountEmail').textContent,'codex@example.net');
 run("rememberAccount('codex',{state:'signed-in',email:null})");
 assert.equal(el('accountEmail').textContent,'Email unavailable');
});
test('browser login waits for the confirmation and displays the subsequent account only on success',async()=>{
 let confirmed=false;
 const {run,el}=fixture(async(route,{body})=>{
   if(route==='/api/review')return {ok:true,json:async()=>({state:'review',ticket:'mock',name:'Antigravity'})};
   assert.equal(route,'/api/confirm');confirmed=JSON.parse(body).approve;
   return {ok:true,json:async()=>({state:'signed-in',email:'studio@example.org'})}
 });
 el('connections').onclick();
 const done=run("dispatch('login','agy')");await new Promise(resolve=>setImmediate(resolve));
 assert.equal(confirmed,false);assert.ok(el('authorize').open);assert.ok(!el('accountNoticeTitle').textContent);
 el('authYes').onclick();await done;assert.equal(confirmed,true);
 assert.equal(el('accountNoticeTitle').textContent,'Signed in to Antigravity');
 assert.equal(el('accountNoticeBody').textContent,'studio@example.org');
 assert.equal(el('accountEmail').textContent,'studio@example.org')
});
