'use strict';
const fs=require('node:fs');
const os=require('node:os');
const path=require('node:path');
const {spawn}=require('node:child_process');
const {validateInit}=require('./protocol.cjs');
const children=new Set();
const home=os.homedir();
function isFile(file){try{return fs.statSync(file).isFile()}catch{return false}}
function resolve(id){
  if(!['codex','agy'].includes(id))return null;
  const roots=[...(process.env.PATH||'').split(path.delimiter),
    path.join(home,'.local','bin'),path.join(home,'AppData','Local','agy','bin'),
    path.join(home,'AppData','Roaming','npm'),path.join(process.env.ProgramFiles||'C:\\Program Files','nodejs')]
    .map(d=>d.replace(/^"|"$/g,'')).filter(d=>path.isAbsolute(d)&&!d.startsWith('\\\\')&&path.resolve(d)!==process.cwd());
  const first=name=>roots.map(d=>path.join(d,name)).find(isFile);
  const exe=first(id+'.exe');
  if(exe)return {file:exe,prepend:[]};
  if(id==='codex'){
    const node=first('node.exe'),entry=first(path.join('node_modules','@openai','codex','bin','codex.js'));
    if(node&&entry)return {file:node,prepend:[entry]};
  }
  return null;
}
function settings(){
  const file=path.join(home,'.gemini','antigravity-cli','settings.json');
  try{
    if(fs.statSync(file).size>1000000)return 'unreadable';
    const data=JSON.parse(fs.readFileSync(file,'utf8').replace(/^\uFEFF/,''));
    if(!Object.hasOwn(data,'agentMode'))return 'unset (auto may apply)';
    if(data.agentMode==='')return 'default';
    return ['default','auto','accept-edits','plan'].includes(data.agentMode)?data.agentMode:'unreadable';
  }catch(e){return e.code==='ENOENT'?'unset (auto may apply)':'unreadable'}
}
function cliEnvironment(){
 const env={...process.env};
 for(const k of Object.keys(env)){
  if(/^(OPENAI_API_KEY|CODEX_API_KEY|CODEX_ACCESS_TOKEN|GEMINI_API_KEY|GOOGLE_API_KEY|ELECTRON_RUN_AS_NODE|NODE_OPTIONS|NODE_PATH)$/i.test(k))delete env[k];
 }
 return env;
}
function accountEmail(binary){
 return require('./accounts.cjs').readCodexEmail(binary,children,cliEnvironment());
}
function run(binary,spec,timeout){
  return new Promise(resolveResult=>{
    let dir,child,tm,handshake,stdout='',stderr='',final=false,sent=false,failed='';
    function finish(code){
      if(final)return;
      final=true;clearTimeout(tm);clearTimeout(handshake);
      if(child)children.delete(child);
      // Only remove the newly-created empty directory. Never recursively delete content.
      if(dir){try{fs.rmdirSync(dir)}catch{}}
      resolveResult({code,issue:failed,stdout,stderr});
    }
    function stop(reason){
      failed=failed||reason;
      if(child){try{child.kill()}catch{}}
    }
    function send(){
      sent=true;clearTimeout(handshake);child.stdin.end(spec.input||'','utf8')
    }
    try{
      dir=fs.mkdtempSync(path.join(os.tmpdir(),'framepilot-'));
      const env=cliEnvironment();
      child=spawn(binary.file,[...binary.prepend,...spec.args],{
        shell:false,cwd:dir,windowsHide:true,env,stdio:['pipe','pipe','pipe']
      });
      children.add(child);
      tm=setTimeout(()=>stop('timeout'),timeout);
      child.on('error',()=>{failed=failed||'unavailable';finish(null)});
      child.on('close',code=>{
        if(spec.gate&&!sent&&!failed)failed='policy-unverified';
        finish(code)
      });
      child.stdin.on('error',()=>stop('input-failed'));
      child.stdout.setEncoding('utf8');child.stderr.setEncoding('utf8');
      child.stderr.on('data',s=>{
        if(stderr.length+s.length>262144){stderr=(stderr+s).slice(-262144);stop('overflow');return}
        stderr+=s;
      });
      child.stdout.on('data',s=>{
        if(stdout.length+s.length>2097152){stop('overflow');return}
        stdout+=s;
        if(!spec.gate||sent||failed||!stdout.includes('\n'))return;
        let first;
        try{first=JSON.parse(stdout.slice(0,stdout.indexOf('\n')).trim())}catch{}
        if(stderr.trim()||!validateInit(first)){stop('policy-unverified');return}
        send();
      });
      // Do not send even a sample prompt when a CLI has no pre-input handshake.
      if(spec.gate)handshake=setTimeout(()=>stop('policy-unverified'),20000);
      else send();
    }catch{failed='unavailable';finish(null)}
  })
}
function cancel(){for(const child of children){try{child.kill()}catch{}}}
module.exports={resolve,settings,run,cancel,accountEmail};
