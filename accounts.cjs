'use strict';
const {spawn}=require('node:child_process');
const fs=require('node:fs'),os=require('node:os'),path=require('node:path');
const {createInterface}=require('node:readline');

// The only identity field passed back to the renderer is an address from a verified CLI.
function address(value){
 if(typeof value!=='string'||value.length>254||value.trim()!==value)return null;
 if(!/^[a-z0-9.!#$%&'*+/=?^_\x60{|}~-]{1,64}@[a-z0-9-]+(?:\.[a-z0-9-]+)+$/i.test(value))return null;
 const [user,domain]=value.split('@');
 if(user.startsWith('.')||user.endsWith('.')||user.includes('..')||domain.split('.').some(s=>s.length>63||s.startsWith('-')||s.endsWith('-')))return null;
 return value
}
function emailFromStatus(output){
 const found=new Set();
 for(const raw of String(output||'').split(/\r?\n/)){
  const line=raw.replace(/\x1b\[[0-9;?]*[A-Za-z]/g,'').trim().replace(/^(?:✓|✔|✅)\s*/,'');
  if(!line||/^(?:warn(?:ing)?|error|debug|info|failed|not |unable to|https?:)/i.test(line))continue;
  const plain=address(line);
  if(plain){found.add(plain);continue}
  if(!/^(?:(?:you are |currently |successfully )?(?:logged in|signed in|authenticated)\b|(?:active )?(?:account|user|email|e-mail|account email)\s*[:=])/i.test(line))continue;
  if(/https?:|[\\\/]|not signed|not logged|failed|warning|unauthenticated/i.test(line))continue;
  for(const s of line.split(/[\s<>()\[\]",;:=]+/)){const email=address(s);if(email)found.add(email)}
 }
 return found.size===1?[...found][0]:null
}
function codexAddress(reply){
 if(reply?.id!==2||reply.error||reply.result?.account?.type!=='chatgpt')return null;
 return address(reply.result.account.email);
}
// Dedicated read-only JSON-RPC exchange. No model turn, account login or secret file access.
function readCodexEmail(binary,children,env){
 return new Promise(resolve=>{
  let child,dir,reader,timer,closed=false,phase=0,bytes=0;
  function finish(email=null){
   if(closed)return;
   closed=true;
   clearTimeout(timer);
   reader?.close();
   if(child){
    try{child.stdin.end()}catch{}
    if(child.exitCode===null&&child.signalCode===null){
     const cleanup=setTimeout(()=>{if(children.has(child))child.kill()},1500);cleanup.unref();
    }
   }
   resolve(email);
  }
  function release(){
   children.delete(child);
   if(dir)try{fs.rmdirSync(dir)}catch{}
   finish()
  }
  function send(obj){child.stdin.write(JSON.stringify(obj)+'\n')}
  try{
   dir=fs.mkdtempSync(path.join(os.tmpdir(),'framepilot-account-'));
   child=spawn(binary.file,[...binary.prepend,'app-server','--listen','stdio://','-c','analytics.enabled=false','-c','mcp_servers={}'],{
    cwd:dir,env,windowsHide:true,shell:false,stdio:['pipe','pipe','ignore']
   });
   children.add(child);
   child.once('close',release);child.once('error',()=>finish());child.stdin.on('error',()=>finish());
   timer=setTimeout(()=>finish(),7500);
   child.stdout.on('data',chunk=>{bytes+=chunk.length;if(bytes>262144)finish()});
   reader=createInterface({input:child.stdout,crlfDelay:Infinity});
   reader.on('error',()=>finish());
   reader.on('line',line=>{
    if(closed)return;
    let msg;
    try{msg=JSON.parse(line)}catch{return finish()}
    if(!msg||msg.method||msg.id===undefined)return;
    if(phase===0&&msg.id===1){
     if(!msg.result||msg.error)return finish();
     phase=1;
     send({method:'initialized',params:{}});
     send({method:'account/read',id:2,params:{refreshToken:false}});
    }else if(phase===1&&msg.id===2)finish(codexAddress(msg));
   });
   send({method:'initialize',id:1,params:{clientInfo:{name:'framepilot_ai',title:'FramePilot AI',version:'0.2.1'}}});
  }catch{if(!child)release();else finish()}
 })
}
module.exports={address,emailFromStatus,codexAddress,readCodexEmail};
