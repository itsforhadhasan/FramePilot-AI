'use strict';
(()=>{
 const box=$('exportBox'),status=$('exportText'),bar=$('exportBar'),yes=$('exportYes'),no=$('exportNo');
 const api=bridge?.exportFile;
 let running=false,cancelled=false,job=null;
 function check(){if(cancelled||step!==6)throw Error('Cancelled')}
 const jpeg=()=>new Promise((ok,fail)=>monitor.toBlob(b=>b?ok(b):fail(Error('Frame capture failed.')),'image/jpeg',.94));
 async function trackPCM(file,frames){
  const audio=new OfflineAudioContext(2,1,48000);
  const buf=await audio.decodeAudioData(await file.arrayBuffer());
  const length=Math.min(buf.length,frames*1600);
  const a=buf.getChannelData(0),b=buf.getChannelData(buf.numberOfChannels>1?1:0);
  const out=new Int16Array(length*2);
  for(let i=0;i<length;i++){out[2*i]=Math.round(clamp(a[i],-1,1)*32767);out[2*i+1]=Math.round(clamp(b[i],-1,1)*32767)}
  return out;
 }
 async function push(action,body=new Uint8Array(0),count){
  check();
  const outcome=await api('export/'+action,body,job,count);
  if(outcome.state!==(action==='finish'?'saved':'ready'))throw Error('The local encoder stopped. Check FFmpeg and free disk space, then try again.');
  return outcome;
 }
 function dismiss(){
  if(running){cancelled=true;no.disabled=true;status.textContent='Stopping local render…'}
  else box.close();
 }
 no.onclick=dismiss;
 box.addEventListener('cancel',ev=>{ev.preventDefault();dismiss()});
 window.reviewExport=()=>{
  if(step!==6||running||loadingMedia)return;
  stop();
  $('exportTitle').textContent='Export MP4';
  const ratio=$('ratio').value;
  const dim={'16:9':'1920 × 1080','9:16':'1080 × 1920','1:1':'1080 × 1080'}[ratio];
  status.textContent=api?dim+'  ·  '+lengthSec().toFixed(1)+' seconds  ·  '+(vo?'voice included':'silent')+'  ·  '+captions.length+' captions\n\nThis saves the five scenes to Documents / Codex / FramePilot-Exports. Safe guides are excluded. Nothing is published.':'Start FramePilot AI from the Windows launcher to use local export.';
  no.textContent='Cancel';no.disabled=false;yes.hidden=!api;yes.disabled=false;bar.hidden=true;bar.value=0;
  box.showModal();
 };
 yes.onclick=async()=>{
  if(running||step!==6||!api||loadingMedia)return;
  running=true;rendering=true;cancelled=false;yes.hidden=true;bar.hidden=false;no.textContent='Stop';
  const ratio=$('ratio').value,frames=Math.ceil(lengthSec()*30-1e-7),wasSafe=showSafe,wasPos=pos,wasScene=scene;
  try{
   status.textContent='Preparing the local encoder…';
   const start=await api('export',{ratio,frames,voice:!!vo});
   if(start.state!=='ready')throw Error(start.state==='no-encoder'?'FFmpeg was not found on your PATH.':start.state==='busy'?'Another render is in progress.':'Unable to start the local encoder.');
   job=start.key;check();
   if(vo){status.textContent='Preparing voice track…';await push('voice',await trackPCM(voiceFile,frames))}
   showSafe=false;
   monitor.width=ratio==='16:9'?1920:1080;monitor.height=ratio==='9:16'?1920:1080;
   for(let i=0;i<frames;){
    const blobs=[];
    for(let j=0;j<8&&i<frames;j++,i++){
      check();pos=i/30;scene=indexAt(pos);await prepareClip(scene,pos-sceneStart(scene));check();paint();blobs.push(await jpeg())
    }
    await push('frames',new Blob(blobs),blobs.length);
    bar.value=i*100/frames;status.textContent='Rendering scene '+(scene+1)+' of 5  ·  '+Math.floor(bar.value)+'%';
   }
   status.textContent='Finishing MP4…';no.disabled=true;
   const saved=await push('finish');job=null;
   $('exportTitle').textContent='MP4 saved';status.textContent=saved.path;
   notice('MP4 saved to '+saved.path);bar.value=100;
  }catch(e){
   if(job)try{await api('export/cancel',new Uint8Array(0),job)}catch{}
   $('exportTitle').textContent=cancelled?'Render cancelled':'Export stopped';
   status.textContent=cancelled?'Your plan is unchanged.':e.message;bar.hidden=true;
  }finally{
   job=null;running=false;rendering=false;no.disabled=false;no.textContent='Close';
   pos=wasPos;scene=wasScene;showSafe=wasSafe;aspect();sync();
  }
 };
})();
