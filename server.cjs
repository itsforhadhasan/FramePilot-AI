'use strict';
const http=require('node:http'),fs=require('node:fs'),path=require('node:path'),crypto=require('node:crypto');
const {spawn}=require('node:child_process');
const runtime=require('./runtime.cjs'),{makeGateway,instruction}=require('./protocol.cjs');
const {encoder,locate}=require('./render.cjs');
function server({rt=runtime,outDir}={}){
 const key=crypto.randomBytes(32).toString('hex'),renderer=encoder(outDir);
 const assets={'/':'index.html','/logo.svg':'logo.svg','/studio.css':'studio.css','/bridge.js':'bridge.js','/studio.js':'studio.js','/export.js':'export.js'};
 let pending=null,active=null,renewed=Date.now();
 const gate=makeGateway({...rt,confirm:async review=>{
  const token=active;
  if(!token||Date.now()>token.expires||review.action!==token.action||review.name!==token.name||review.text!==token.text)return false;
  active=null;return true;
 }});
 async function api(route,data){
  if(route==='/api/alive')return {state:'ready',export:!!locate()};
  if(route==='/api/stop'){pending=active=null;rt.cancel();return {state:'stopped'}}
  if(route==='/api/confirm'){
   const p=pending;
   if(!p||data.ticket!==p.ticket||Date.now()>p.expires)return {state:'expired'};
   pending=null;
   if(data.approve!==true)return {state:'cancelled'};
   if(active)return {state:'busy'};
   active=p;
   try{return await gate({action:p.action,id:p.id,prompt:p.prompt})}finally{if(active===p)active=null}
  }
  if(route==='/api/export')return renderer.start(data);
  const {id,action,prompt}=data;
  if(!['agy','codex'].includes(id))return {state:'invalid'};
  if(route==='/api/check')return gate({id,action:'check'});
  if(route!=='/api/review'||!['login','ask'].includes(action))return {state:'invalid'};
  if(action==='ask'&&(typeof prompt!=='string'||!prompt.trim()||prompt.length>12000||/[\0\u202a-\u202e\u2066-\u2069]/.test(prompt)))return {state:'invalid'};
  const name=id==='codex'?'Codex':'Antigravity';
  const ticket=crypto.randomUUID(),text=action==='ask'?instruction+prompt:undefined;
  pending={id,action,prompt:action==='ask'?prompt:undefined,name,text,ticket,expires:Date.now()+180000};
  return {state:'review',ticket,name,text};
 }
 const srv=http.createServer(async(req,res)=>{
  const host='127.0.0.1:'+srv.address()?.port;
  const h=req.headers,url=req.url;
  res.setHeader('Cache-Control','no-store');
  res.setHeader('X-Content-Type-Options','nosniff');
  res.setHeader('X-Frame-Options','DENY');
  res.setHeader('Referrer-Policy','no-referrer');
  res.setHeader('Content-Security-Policy',"frame-ancestors 'none'; object-src 'none'; base-uri 'none'");
  res.setHeader('Cross-Origin-Resource-Policy','same-origin');
  const send=(code,body,type='application/json')=>{res.writeHead(code,{'Content-Type':type+'; charset=utf-8'});res.end(typeof body==='string'?body:JSON.stringify(body))};
  const invalid=()=>send(403,{state:'rejected'});
  try{
   if(h.host!==host||!['none','same-origin',undefined].includes(h['sec-fetch-site']))return invalid();
   if(req.method==='GET'&&Object.hasOwn(assets,url)){
    const file=assets[url];let body=fs.readFileSync(path.join(__dirname,file),'utf8');
    if(url==='/'){renewed=Date.now();body=body.replace('<head>','<head><meta name="fp-key" content="'+key+'">')}
    return send(200,body,url==='/'?'text/html':file.endsWith('.svg')?'image/svg+xml':file.endsWith('.css')?'text/css':'text/javascript');
   }
   if(req.method!=='POST'||h['x-fp-key']!==key||h.origin!=='http://'+host)return invalid();
   const stream=url.match(/^\/api\/export\/(voice|frames|finish|cancel)$/)?.[1];
   const limit=stream==='voice'?116000000:stream==='frames'?24000000:65536;
   if(h['content-type']!==(stream?'application/octet-stream':'application/json'))return invalid();
   if(+h['content-length']>limit)return send(413,{state:'overflow'});
   const parts=[];let len=0;
   for await(const p of req){len+=p.length;if(len>limit)return send(413,{state:'overflow'});parts.push(p)}
   renewed=Date.now();
   const buf=Buffer.concat(parts);
   const result=stream?await renderer.write(stream,h['x-fp-job'],buf,Number(h['x-fp-count'])):await api(url,JSON.parse(buf.toString()));
   send(200,result);
  }catch{send(400,{state:'invalid'})}
 });
 const idle=setInterval(()=>{if(Date.now()-renewed>1200000)srv.close()},60000);idle.unref();
 srv.on('close',()=>{clearInterval(idle);rt.cancel();renderer.cancel()});
 return srv;
}
function launch(url){
 const roots=[process.env['ProgramFiles(x86)'],process.env.ProgramFiles,process.env.LOCALAPPDATA].filter(Boolean);
 for(const relative of ['Microsoft/Edge/Application/msedge.exe','Google/Chrome/Application/chrome.exe']){
  const file=roots.map(r=>path.join(r,relative)).find(f=>fs.existsSync(f));
  if(file){const c=spawn(file,['--app='+url],{stdio:'ignore',detached:true,shell:false});c.unref();return}
 }
 console.error('Edge or Chrome not found. Open the local link in your browser.');
}
if(require.main===module){
 const app=server();
 app.listen(0,'127.0.0.1',async()=>{
  const url='http://127.0.0.1:'+app.address().port+'/';
  console.log('FramePilot AI   '+url);
  if(process.argv.includes('--verify')){
   try{
    for(const file of ['','studio.css','bridge.js','studio.js','export.js']){
     const r=await fetch(url+file,{signal:AbortSignal.timeout(3000)});
     if(!r.ok||!(await r.text()).length)throw Error('Missing studio asset');
    }
    console.log('Local startup OK');
   }catch{process.exitCode=1}finally{app.close();app.closeAllConnections()}
  }else if(!process.argv.includes('--no-open'))launch(url);
 });
 process.on('SIGINT',()=>app.close());
}
module.exports={server};
