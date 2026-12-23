'use strict';
const test=require('node:test'),assert=require('node:assert/strict');
const {server}=require('./server.cjs');
const {locate}=require('./render.cjs');
const path=require('node:path'),fs=require('node:fs'),os=require('node:os');
const {execFileSync}=require('node:child_process');
const {instruction}=require('./protocol.cjs');
async function local(t,options={}){
 const calls=[];let logged=false;
 const rt={
  accountEmail:async()=>options.email||null,
  resolve:id=>({file:id,prepend:[]}),settings:()=> 'unset (auto may apply)',cancel:()=>{},
  run:async(bin,{args,input})=>{
   calls.push({args,input});
   if(args[0]==='--version')return {code:0,stdout:bin.file==='agy'?'1.5.31':'0.179.0'};
   if(args[0]==='--help')return {code:0,stdout:'',stderr:'--mode plan --sandbox --disable-slash-commands --settings --input-format --output-format'};
   if(args[0]==='login'&&args.length===1){logged=true;return {code:0}}
   if(args[0]==='login'){
    if(options.failure)return {code:1,stderr:'Windows keyring unavailable'};
    return logged||bin.file==='codex'?{code:0,stderr:bin.file==='codex'?'Logged in using ChatGPT':'Logged in'}:{code:1,stderr:'Not logged in'}
   }
   if(bin.file==='codex')return {code:0,stderr:'',stdout:JSON.stringify({type:'item.completed',item:{type:'agent_message',text:'Done'}})+'\n{"type":"turn.completed"}'};
   return {code:0,stderr:'edit soft-denied for lack of approval',stdout:'{"event":"init","init":{"agent_mode":"plan","permission_mode":"strict"}}\n{"event":"result","result":{"status":"SUCCESS","response":"Partial"}}'};
  }
 };
 const app=server({rt,outDir:options.outDir});
 await new Promise((ok,fail)=>app.on('error',fail).listen(0,'127.0.0.1',ok));
 t.after(()=>{app.close();app.closeAllConnections()});
 const base='http://127.0.0.1:'+app.address().port;
 const html=await (await fetch(base+'/')).text();
 const key=html.match(/name="fp-key" content="([a-f0-9]{64})"/)?.[1];assert.ok(key);
 async function post(route,data,job,n=0,headers={}){
  const res=await fetch(base+'/api/'+route,{method:'POST',headers:{Origin:base,'X-Fp-Key':key,'Content-Type':job?'application/octet-stream':'application/json','X-Fp-Job':job||'', 'X-Fp-Count':String(n),...headers},body:job?data:JSON.stringify(data)});
  return res.json()
 }
 return {base,html,calls,post}
}
test('editor shell, local assets and cross-origin guard',async t=>{
 const {base,html,post,calls}=await local(t);
 for(const x of ['bridge.js','studio.js','studio.css','export.js'])assert.equal((await fetch(base+'/'+x)).status,200);
 assert.equal((await fetch(base+'/runtime.cjs')).status,403);
 assert.ok(!/type="password"/.test(html));
 for(const headers of [{'X-Fp-Key':'bad'},{Origin:'https://example.com'},{'Sec-Fetch-Site':'cross-site'}]){
  assert.equal((await post('check',{id:'agy'},null,0,headers)).state,'rejected')
 }
 assert.equal(calls.length,0)
});
test('stderr-only help; cancel sign-in, then confirm a mock login and verify its new status',async t=>{
 const {post,calls}=await local(t);
 const check=await post('check',{id:'agy'});
 assert.equal(check.version,'1.5.31');assert.equal(check.state,'signed-out');
 const open=()=>post('review',{action:'login',id:'agy'});
 const run=(ticket,approve)=>post('confirm',{ticket,approve});
 const one=await open();
 assert.equal((await run(one.ticket,false)).state,'cancelled');
 assert.equal((await run(one.ticket,true)).state,'expired');
 assert.ok(!calls.some(c=>c.args.join(' ')==='login'));
 const two=await open();
 assert.equal((await run(two.ticket,true)).state,'signed-in');
 assert.equal(calls.filter(c=>c.args.join(' ')==='login').length,1);
 assert.equal(calls.filter(c=>c.input).length,0);
 const next=await post('review',{id:'agy',action:'ask',prompt:'test'});
 const result=await run(next.ticket,true);assert.equal(result.state,'blocked');assert.match(result.notice,/soft-denied/);
});
test('CLI status errors must not be mistaken for logout',async t=>{
 const {post}=await local(t,{failure:true});
 assert.equal((await post('check',{id:'agy'})).state,'check-failed')
});
test('single-use approval binds the exact prompt, provider and action',async t=>{
 const {post,calls}=await local(t);
 const data={action:'ask',id:'codex',prompt:'আলো আর ছায়া'};
 const a=await post('review',data);
 assert.equal(a.text,instruction+data.prompt);
 assert.equal(calls.length,0);
 assert.equal((await post('ask',data)).state,'invalid');
 const b=await post('review',data);
 assert.equal((await post('confirm',{ticket:a.ticket,approve:true})).state,'expired');
 const go=()=>post('confirm',{ticket:b.ticket,approve:true,id:'agy',prompt:'something else'});
 assert.equal((await go()).state,'reply');
 assert.equal((await go()).state,'expired');
 assert.deepEqual(calls.filter(c=>c.input).map(c=>c.input),[a.text]);
});
for(const voice of [false,true])test('MP4 end-to-end '+(voice?'with stereo PCM':'without audio'),{skip:!locate()},async t=>{
 const outDir=fs.mkdtempSync(path.join(os.tmpdir(),'fp-test-'));
 const {post}=await local(t,{outDir});
 const frame=execFileSync(locate(),['-loglevel','error','-f','lavfi','-i','color=c=purple:s=320x180','-frames:v','1','-f','image2pipe','-vcodec','mjpeg','pipe:1']);
 const frames=12,ratio=voice?'9:16':'16:9';
 const {key}=await post('export',{ratio,voice,frames});
 assert.ok(key);
 if(voice){
  const pcm=Buffer.alloc(6400*frames);
  for(let i=0;i<pcm.length;i+=4){const n=9000*Math.sin(i*.014);pcm.writeInt16LE(n,i);pcm.writeInt16LE(n,i+2)}
  assert.equal((await post('export/voice',pcm,key)).state,'ready')
 }
 for(let n=0;n<2;n++)assert.equal((await post('export/frames',Buffer.concat(Array(6).fill(frame)),key,6)).count,(n+1)*6);
 const result=await post('export/finish',Buffer.alloc(0),key);
 assert.equal(result.state,'saved');assert.equal(path.dirname(result.path),outDir);
 const probe=JSON.parse(execFileSync('ffprobe.exe',['-v','error','-show_streams','-of','json',result.path],{encoding:'utf8'}));
 const video=probe.streams[0];
 assert.equal(video.codec_name,'h264');assert.equal(+video.nb_frames,frames);
 assert.equal(video.width,voice?1080:1920);assert.equal(video.height,voice?1920:1080);
 assert.equal(probe.streams[1]?.codec_name,voice?'aac':undefined);
 assert.equal(fs.readdirSync(outDir).length,1);
 fs.unlinkSync(result.path);fs.rmdirSync(outDir)
});
test('authenticated local status delivers an address only to the editor and never starts a login or prompt',async t=>{
 const email='video.studio@example.org';
 const {base,html,post,calls}=await local(t,{email});
 assert.match(html,/id="accountNotice" popover="manual" hidden/);
 assert.ok(!html.includes(email));
 assert.equal((await fetch(base+'/accounts.cjs')).status,403);
 assert.equal((await post('check',{id:'codex'},null,0,{'X-Fp-Key':'bad'})).state,'rejected');
 assert.equal(calls.length,0);
 assert.deepEqual(await post('check',{id:'codex'}),{state:'signed-in',version:'0.179.0',email});
 assert.deepEqual(calls.map(c=>c.args),[['--version'],['login','status']]);
 assert.ok(calls.every(c=>!c.input));
});
