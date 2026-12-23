'use strict';
(()=>{
 const key=document.querySelector('meta[name="fp-key"]')?.content;
 if(!key)return;
 const el=id=>document.getElementById(id);
 async function post(route,body={},job,count){
  const headers={'x-fp-key':key,'Content-Type':job?'application/octet-stream':'application/json'};
  if(job){headers['x-fp-job']=job;headers['x-fp-count']=String(count||0)}
  const r=await fetch('/api/'+route,{method:'POST',headers,body:job?body:JSON.stringify(body),mode:'same-origin',credentials:'omit'});
  if(!r.ok)throw Error('Local session disconnected. Save the plan and restart FramePilot.');
  return r.json()
 }
 const box=el('authorize');
 async function review(action,id,prompt){
  const offer=await post('review',{action,id,prompt});
  if(offer.state!=='review')return offer;
  const login=action==='login',provider=id==='codex'?'ChatGPT':'Google';
  el('authTitle').textContent=login?'Continue with '+provider+'?':'Send this text to '+offer.name+'?';
  el('authDetail').textContent=login?'The '+offer.name+' CLI will open its sign-in page in your browser. Enter your details only on the official page. No project text goes with this request.':
   'This uses your '+offer.name+' account and may use quota. Only the text below is approved. Tool actions, media uploads and publishing are excluded.';
  el('authPayload').textContent=offer.text||'';el('authPayload').hidden=login;
  el('authYes').textContent=login?'Open sign-in':'Send text once';
  const approve=await new Promise(done=>{
   box.returnValue='';
   box.addEventListener('close',()=>done(box.returnValue==='yes'),{once:true});
   el('authNo').onclick=()=>box.close('no');el('authYes').onclick=()=>box.close('yes');
   box.showModal();box.scrollTop=0;
  });
  el('bridgeStatus').textContent=approve?(login?'Waiting for '+provider+' in your browser…':'Checking the CLI before sending…'):'Cancelling…';
  return post('confirm',{ticket:offer.ticket,approve})
 }
 window.studioBridge=Object.freeze({
  check:id=>post('check',{id}),login:id=>review('login',id),ask:(id,prompt)=>review('ask',id,prompt),
  cancel:()=>post('stop').catch(()=>{}),exportFile:post
 });
 setInterval(()=>post('alive').catch(()=>{}),60000);
})();
