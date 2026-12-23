'use strict';
const fs=require('node:fs'),os=require('node:os'),path=require('node:path'),crypto=require('node:crypto');
const {spawn}=require('node:child_process');
function locate(){
 for(const entry of (process.env.PATH||'').split(path.delimiter)){
  const root=entry.replace(/^"|"$/g,'');
  if(!path.isAbsolute(root)||root.startsWith('\\\\')||path.resolve(root)===process.cwd())continue;
  const file=path.join(root,process.platform==='win32'?'ffmpeg.exe':'ffmpeg');
  try{if(fs.statSync(file).isFile())return file}catch{}
 }
 return null
}
function encoder(outDir=path.join(os.homedir(),'Documents','Codex','FramePilot-Exports')){
 let task=null;
 function abandon(t){
  if(!t)return;
  clearTimeout(t.expiry);t.skip=true;
  if(t.child&&!t.closed){t.child.kill();return}
  for(const f of [t.tmp,t.pcm]){try{fs.unlinkSync(f)}catch{}}
  try{fs.rmdirSync(t.folder)}catch{}
  if(task===t)task=null;
 }
 function touch(t){
  clearTimeout(t.expiry);t.expiry=setTimeout(()=>abandon(t),300000);t.expiry.unref();
 }
 function cancel(){abandon(task)}
 function start({ratio,frames,voice}){
  if(task)return {state:'busy'};
  const codec=locate();
  if(!codec)return {state:'no-encoder'};
  const size={'16:9':'1920x1080','1:1':'1080x1080','9:16':'1080x1920'};
  if(!Object.hasOwn(size,ratio)||!Number.isInteger(frames)||frames<1||frames>18000||typeof voice!=='boolean')return {state:'invalid'};
  fs.mkdirSync(outDir,{recursive:true});
  const folder=fs.mkdtempSync(path.join(outDir,'.render-'));
  const key=crypto.randomUUID();
  task={key,folder,voice,frames,size:size[ratio],count:0,codec,tmp:path.join(folder,'video.mp4'),pcm:path.join(folder,'voice.pcm'),
   file:path.join(outDir,'FramePilot-'+new Date().toISOString().slice(0,19).replace(/:/g,'-')+'-'+key.slice(0,8)+'.mp4')};
  touch(task);return {state:'ready',key};
 }
 function open(t){
  const args=['-hide_banner','-nostdin','-loglevel','error','-threads','2','-f','image2pipe','-framerate','30','-vcodec','mjpeg','-i','pipe:0'];
  if(t.voice)args.push('-f','s16le','-ar','48000','-ac','2','-i',t.pcm,'-map','0:v','-map','1:a','-af','apad','-c:a','aac','-b:a','192k');
  args.push('-t',(t.frames/30).toFixed(6),'-s',t.size,'-c:v','libx264','-preset','veryfast','-crf','18','-threads','4','-pix_fmt','yuv420p','-movflags','+faststart','-n',t.tmp);
  const c=t.child=spawn(t.codec,args,{shell:false,windowsHide:true,stdio:['pipe','ignore','pipe']});
  c.stderr.on('data',()=>{t.error=true});
  c.stdin.on('error',()=>{t.error=true});
  t.end=new Promise(resolve=>{
   c.on('error',()=>{t.error=true});
   c.on('close',code=>{t.closed=true;resolve(code===0&&!t.error&&!t.skip);if(t.skip)abandon(t)});
  });
 }
 async function write(action,key,b,n){
  const t=task;
  if(!t||key!==t.key||t.skip)return {state:'expired'};
  if(action==='cancel'){cancel();return {state:'cancelled'}}
  if(t.busy)return {state:'busy'};
  t.busy=true;touch(t);
  try{
   if(action==='voice'&&t.voice&&!t.child&&!t.audio&&b.length>0&&b.length%4===0&&b.length<=t.frames*6400){
    await fs.promises.writeFile(t.pcm,b,{flag:'wx'});t.audio=true;
   }else if(action==='frames'&&(!t.voice||t.audio)&&n>=1&&n<=12&&Number.isInteger(n)&&t.count+n<=t.frames&&b.length>3&&b.readUInt16BE()===0xffd8&&b.readUInt16BE(b.length-2)===0xffd9){
    if(!t.child)open(t);
    if(t.closed||t.error)throw Error();
    await new Promise((ok,fail)=>t.child.stdin.write(b,e=>e?fail(e):ok()));
    t.count+=n;
   }else if(action==='finish'&&t.child&&t.count===t.frames){
    t.child.stdin.end();
    const timer=setTimeout(()=>abandon(t),90000);
    const saved=await t.end;clearTimeout(timer);
    if(!saved||fs.statSync(t.tmp).size<500)throw Error();
    fs.renameSync(t.tmp,t.file);abandon(t);
    return {state:'saved',path:t.file};
   }else throw Error();
   return {state:'ready',count:t.count};
  }catch{abandon(t);return {state:'render-failed'}}
  finally{t.busy=false}
 }
 return {start,write,cancel};
}
module.exports={encoder,locate};
