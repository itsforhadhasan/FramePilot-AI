
"use strict";
const $=s=>document.getElementById(s);
const icons={download:"M12 3v12m-5-5 5 5 5-5M4 16v5h16v-5",safe:"M4 8V4h4m8 0h4v4M4 16v4h4m8 0h4v-4M8 8h8v8H8z",back:"M6 5v14M18 5 8 12l10 7Z",next:"M18 5v14M6 5l10 7-10 7Z",play:"M7 4v16l12-8z",pause:"M6 4h4v16H6zm8 0h4v16h-4z",copy:"M8 9h12v12H8zM4 15V3h12",font:"M3 19 10 4l7 15M6 13h8M17 8h5m-2 0v11",audio:"M3 10v4M7 5v14M12 2v20M17 6v12M21 10v4",cc:"M3 5h18v14H3zM10 10H7v4h3M17 10h-3v4h3",image:"M3 4h18v16H3zM3 17l6-6 4 4 3-3 5 5m-5-9v1"};
function icon(k){return '<svg width="16" height="16" viewBox="0 0 24 24" fill="'+(['play','pause','back','next'].includes(k)?'currentColor':'none')+'" stroke="currentColor" stroke-linejoin="round" stroke-linecap="round" stroke-width="1.65"><path d="'+icons[k]+'"/></svg>'}
document.querySelectorAll('[data-ic]').forEach(e=>e.innerHTML=icon(e.dataset.ic));
const clamp=(x,a,b)=>Math.min(b,Math.max(x,a)),num=n=>String(n).padStart(2,"0"),clock=t=>num(Math.floor(t/60))+":"+num(Math.floor(t%60)), pct=(t,d)=>(100*t/d).toFixed(4)+"%";
const sceneData=[
 ["Hook","Clicks, but\\nno calls?","People click your ad. Why aren’t they calling?",5,"Orbit","#403b6c"],
 ["Search","Get found\\nin search.","Reach people when they are searching for your services.",6,"Signal","#234c63"],
 ["Campaign","Reach the\\nright people.","Plan your message for the people most likely to need it.",7,"Waves","#493555"],
 ["Website","Make the next\\nstep clear.","Give every visitor a clear way to get in touch.",7,"Orbit","#274a48"],
 ["Contact","Let’s talk.","Talk to SinodTech about your next campaign.",5,"Signal","#463e70"]
];
const scenes=sceneData.map(([name,headline,script,seconds,motion,color])=>({name,headline:headline.replace(/\\n/g,"\n"),script,seconds,motion,color,locked:false}));
const stages=['Brief','Script','Scenes','Media','Motion','Export'],hints=['Check the brief and frame ratio.','Review the five voiceover lines.','Check each scene and its timing.','Check your files or use the silent sample.','Play through the sequence before approval.','Check timing and sound. Rendering needs a separate click.'];
const chosen=['briefP','sceneP','sceneP','mediaP','sceneP','handoffP'];
const sceneStart=j=>scenes.slice(0,j).reduce((u,x)=>u+x.seconds,0),lengthSec=()=>sceneStart(scenes.length);
function indexAt(t){let t0=0;for(let i=0;i<scenes.length;i++){t0+=scenes[i].seconds;if(t<t0-.000001)return i;}return scenes.length-1}
function parseSRT(s){
 const rows=[],read=t=>{const a=t.trim().replace(',','.').split(':').map(Number);return (a[0]*60+a[1])*60+a[2]};
 const lines=s.replace(/^\uFEFF/,'').replace(/\r/g,'').trim().split(/\n[ \t]*\n+/);
 for(const block of lines){
  const parts=block.split('\n'),r=parts.findIndex(line=>line.includes('-->'));if(r<0)continue;
  const m=parts[r].match(/(\d{1,3}:\d{2}:\d{2}[.,]\d{1,3})\s*-->\s*(\d{1,3}:\d{2}:\d{2}[.,]\d{1,3})/);
  if(!m)continue;const a=read(m[1]),b=read(m[2]),line=parts.slice(r+1).join(" ").replace(/<[^>]*>/g,"").trim();
  if(b>a&&a>=0&&line)rows.push({start:a,end:b,caption:line});
 }
 return rows.sort((a,b)=>a.start-b.start);
}
function advanceGate(n){return Math.min(stages.length,n+1)}
function rollBack(n,stage){return Math.min(n,stage)}
function fitLength(full){
 const fixed=scenes.reduce((a,s)=>a+(s.locked?s.seconds:0),0),free=lengthSec()-fixed;
 if(!free||full<=fixed)return false;
 const v=scenes.map(s=>s.locked?s.seconds:Math.round(s.seconds*(full-fixed)/free*100)/100);
 const idx=scenes.findLastIndex(s=>!s.locked);
 if(idx<0)return false;
 v[idx]=Math.round((v[idx]+full-v.reduce((a,b)=>a+b,0))*100)/100;
 if(v.some(n=>n<2||n>120||!Number.isFinite(n)))return false;
 scenes.forEach((s,i)=>s.seconds=v[i]);return true;
}
let pos=0,scene=0,tab='briefP',step=0,showSafe=false,isPlaying=false,captions=[],photo=null,vo=null,voiceFile=null,uploadedFont=null,summaryOn=false;
const files={},notes=[],proofs=[];
function notice(message,bad=false){const e=$('notice');e.hidden=!message;e.textContent=message;e.style.color=bad?'#ffbba9':'#e8e4ff'}
function displayTab(id){tab=id;document.querySelectorAll(".panel").forEach(e=>{e.hidden=e.id!==tab});document.querySelectorAll('[data-tab]').forEach(e=>e.setAttribute('aria-pressed',e.dataset.tab===tab));if(id==="handoffP")promptText();if(id==="sceneP")showEditor()}
function promptText(){
 const dest=$('target').value,s=scenes[scene],specific=dest==='Google Flow',brand=$('brandName').value,kind=$('kind').value;
 if(dest==='ElevenLabs'){
  $('promptTitle').textContent='Voiceover · script only';$('prompt').value=scenes.map(o=>o.script.trim()).join('\n\n');resetCopy();return;
 }
 $('promptTitle').textContent=specific?"Scene "+(scene+1)+" · "+s.name:"Project instructions";
 const direction={
 'Social reel':'Open with a strong visual hook. Keep details legible on a phone.',
 'Motion graphics':'Animate type and geometric shapes in time with the narration.',
 'Cinematic AI video':'Plan the lens, lighting and camera movement for each shot. Keep subjects consistent.',
 'Product ad':'Show the product in use, feature a detail and close with a clear call to action.',
 'Corporate video':'Use a measured pace, approved brand assets and a clear closing message.',
 'Educational video':'Teach one idea at a time with concrete examples and a brief recap.'
 }[kind];
 const text=[kind+" for "+brand+" · "+$('ratio').value,$('brief').value,direction,"",
 specific?"Create an original "+s.seconds+"s background clip. Keep the left half clear for text. No baked-in text or watermarks.":dest==='Codex'?"Plan the copy for five motion graphic scenes.":"Plan a five-scene story. Check continuity and timing.",
 ...(specific?[s]:scenes).map((o,j)=>"Scene "+(specific?scene+1:j+1)+" · "+o.seconds+"s · "+o.motion+" · "+o.name+(o.locked?" (locked)":"")+"\n"+(specific?"Context only":"On-screen text")+": "+o.headline.replace(/\n/g," ")+"\nVoiceover: "+o.script),
 "Use smooth, subtle transitions. Leave safe margins for subtitles.",...(notes.length?["Revision notes",...notes.filter(n=>!specific||n.scene===scene+1).map(n=>n.stage+" — "+n.text)]:[]),specific?"Produce only this shot after my approval.":'Treat the sample scenes as a guide. Write a new script for the creative brief in its requested language. Fit each voiceover to its duration. Preserve locked scenes. Return only a JSON array with exactly five objects in order. Each needs three string fields: headline (1–150 characters), script (1–600 characters) and motion (Orbit, Signal or Waves). No code fences. Wait for my approval before any further work.'];
 $('prompt').value=text.join('\n');resetCopy();
}
function review(show=summaryOn){
 summaryOn=show;$('summary').hidden=!show;$('scriptReview').textContent=show?"Hide script":"Review script";if(!show)return;
 const list=$('summary');list.replaceChildren();
 scenes.forEach((s,i)=>{let b=document.createElement("button");b.style.cssText="white-space:normal;justify-content:flex-start;text-align:left;font-size:12px";b.textContent=clock(sceneStart(i))+"   /   "+s.script;b.onclick=()=>pick(i);list.append(b)})
}
function showStage(){
 const bar=$('steps');bar.replaceChildren();
 stages.forEach((s,i)=>{const b=document.createElement("button");b.className=i<step?"done":i===step?"active":"";b.disabled=i>step;
 b.innerHTML='<span class="num">'+(i<step?'✓':i+1)+'</span>'+s;b.onclick=()=>{displayTab(chosen[i]);review(i===1);if(i===2)pick(scene);if(i===4)seekTo(0);notice(i<step?"Reviewing "+s.toLowerCase()+". Editing it will reopen affected approvals.":"")};bar.append(b)});
 $('stageTitle').textContent=step<6?'Review '+num(step+1)+'  /  '+stages[step]:'Ready to render';
 $('stageHelp').textContent=step<6?hints[step]:'Export locally or save the plan above.';
 $('approve').textContent=step<6?"Approve "+stages[step].toLowerCase()+"  →":"Export MP4";
}
function changed(level){
 if(step>level){step=rollBack(step,level);proofs.length=step;showStage();notice("Reopened at "+stages[step]+". Earlier approvals remain in place.")}
 if(tab==='handoffP')promptText();
}
const footage=Array(5).fill(null);
let rendering=false;
function showEditor(){let s=scenes[scene];$('sceneName').textContent=num(scene+1)+'  /  '+s.name;$('lock').textContent=s.locked?'Unlock':'Lock';$('lock').classList.toggle('active',s.locked);
 for(const [id,key] of [['copy','headline'],['narration','script'],['style','motion'],['duration','seconds']]){$(id).value=s[key];$(id).disabled=s.locked}
 $('clipName').textContent=footage[scene]?.name||'MP4 / WebM · optional';
 $('footage').disabled=s.locked;$('dropClip').hidden=!footage[scene];$('dropClip').disabled=s.locked;
 $('prevEdit').disabled=scene===0;$('nextEdit').disabled=scene===4;
}


const monitor=$("screen"),ctx=monitor.getContext('2d');
function aspect(){
 const [w,h]=$('ratio').value.split(':').map(Number);monitor.width=w===h?960:w>h?1280:720;monitor.height=w===h?960:w>h?720:1280;paint()
}
function wrapText(str,w){
 let lines=[];
 for(const part of str.split('\n')){
   let row="";for(const word of part.split(/\s+/)){
    if(!word)continue;
    if(row&&ctx.measureText(row+" "+word).width>w){lines.push(row);row=""}
    if(ctx.measureText(word).width>w){
      const seg=typeof Intl!=='undefined'&&Intl.Segmenter?Array.from(new Intl.Segmenter(undefined,{granularity:"grapheme"}).segment(word),p=>p.segment):Array.from(word);
      for(const c of seg){if(row&&ctx.measureText(row+c).width>w){lines.push(row);row=""}row+=c}
    }else row+=(row?" ":"")+word
   }if(row)lines.push(row)
 }return lines
}
function font(f,w=650){ctx.font=w+' '+f+'px '+(uploadedFont?'"FPUser",':'')+'"Segoe UI",Arial,sans-serif'}
function paint(){
 const w=monitor.width,h=monitor.height,x=ctx,t=pos-sceneStart(scene),s=scenes[scene],v=w<h,q=w===h,a=Math.min(w,h),k=w*.086,loc=clamp(t/s.seconds,0,1);
 const bg=x.createLinearGradient(0,0,w,h);bg.addColorStop(0,"#0a101d");bg.addColorStop(.51,'#10132a');bg.addColorStop(1,"#090d22");x.fillStyle=bg;x.fillRect(0,0,w,h);
 const layer=footage[scene]?.video;
 if(layer){
  if(!rendering)followClip(layer,t);
  if(layer.readyState>=2){
   const zoom=Math.max(w/layer.videoWidth,h/layer.videoHeight),dw=layer.videoWidth*zoom,dh=layer.videoHeight*zoom;
   x.drawImage(layer,(w-dw)/2,(h-dh)/2,dw,dh);
   x.fillStyle='#03071247';x.fillRect(0,0,w,h)
  }
 }else{
 const cx=v?w*.56:w*.774,cy=v?h*.631:h*.477,rad=(v?.371:q?.276:.398)*a;
 x.save();x.translate(cx,cy);
 const glow=x.createRadialGradient(0,0,0,0,0,rad*1.72);glow.addColorStop(0,'#49379877');glow.addColorStop(.58,'#3050be44');glow.addColorStop(1,'#12153100');x.fillStyle=glow;x.fillRect(-rad*2,-rad*2,rad*4,rad*4);
 const tm=t*.46+.6+scene*1.3;
 x.rotate(s.motion==="Signal"?-.38:-.43+Math.sin(tm*.55)*.14);
 x.globalCompositeOperation="lighter";
 const gradients=x.createLinearGradient(-rad,-rad*.25,rad,rad*.65);
 gradients.addColorStop(0,'#6264e9');gradients.addColorStop(.4,'#9750e9');gradients.addColorStop(.68,'#006acb');gradients.addColorStop(1,'#41c9d0');
 x.strokeStyle=gradients;
 if(s.motion==='Orbit'){
  for(let i=0;i<86;i++){
   const p=i/85;x.beginPath();x.globalAlpha=.3+.24*Math.pow(Math.cos(p*Math.PI*2),2);x.lineWidth=(i%12===0?1.9:1.15)*a/720;
   const rz=p*1.85+tm*.48,cs=Math.cos(rz),sn=Math.sin(rz);
   for(let j=0;j<=146;j++){
    const z=j/146*Math.PI*2,rr=rad*(.85+.085*Math.sin(3*z+tm+p*4)),xx=rr*Math.cos(z)*1.14,yy=rr*Math.sin(z)*(.58+.12*Math.cos(p*5))+.09*rad*Math.sin(z*3+tm);
    const fx=xx*cs-yy*sn,fy=xx*sn+yy*cs;if(j===0)x.moveTo(fx,fy);else x.lineTo(fx,fy)
   }x.stroke()
  }
 }else if(s.motion==='Signal'){
  x.lineWidth=a*.019;x.lineCap='round';
  for(let i=-21;i<22;i++){
   const n=i/22,f=(.18+Math.cos(n*1.5)*(.69+.27*Math.sin(i*.39+tm*2)))*rad;
   x.globalAlpha=.5+.37*Math.sin(.36*i+tm)**2;x.beginPath();x.moveTo(n*rad,-f);x.lineTo(n*rad,f);x.stroke();
  }
 }else{
  for(let i=-31;i<=31;i++){
   const p=i/32;x.globalAlpha=.52;x.lineWidth=1.6;x.beginPath();
   for(let j=-80;j<=80;j++){
    let f=j/70,yy=(.44*p+.58*Math.sin(f*3+tm+p*1.6))*(1-.3*f*f)*rad;
    if(j===-80)x.moveTo(f*rad,yy);else x.lineTo(f*rad,yy);
   }x.stroke()
  }
 }
 x.restore();
 }
 let wash=x.createLinearGradient(0,0,v?0:w,v?h:0);wash.addColorStop(0,"#080d1aff");wash.addColorStop(v?.32:.34,"#0b1021dd");wash.addColorStop(v?.51:.64,"#0b102100");x.fillStyle=wash;x.fillRect(0,0,w,h);
 x.textBaseline='middle';x.textAlign='left';
 const y0=h*(v?.092:.133);
 if(photo){let z=Math.min(w*.23/photo.width,h*.077/photo.height);x.drawImage(photo,k,y0-photo.height*z*.5,photo.width*z,photo.height*z)}
 else{font(a*.039,650);x.fillStyle='#f8f9ff';x.fillText($('brandName').value||"Your brand",k,y0,w*.70)}
 const maxW=v?w*.823:w*.527,maxH=h*(v?.29:.438);
 let size=a*(v?.1:q?.085:.122),lines;
 do{font(size,720);lines=wrapText(s.headline,maxW);if(lines.length*size*1.16<maxH||size<19)break;size-=2}while(size>1)
 const top=h*(v?.31:.495)-(lines.length-1)*size*.58;
 const bounce=.5-.5*Math.cos(Math.PI*clamp(t/.65,0,1));
 for(let i=0;i<lines.length;i++){
   x.fillStyle=i===lines.length-1&&lines.length>1?'#a8d3ff':'#f4f5fe';
   x.fillText(lines[i],k,top+i*size*1.16+size*.1*(1-bounce),maxW)
 }
 const active=captionAt(pos);
 if(active){
  let fs=a*.045,L;
  do{font(fs,590);L=wrapText(active.caption,w*.78);if(L.length*fs<h*.24||fs<16)break;fs--}while(fs>0);
  const dy=fs*1.32,cy=h*.883-dy*L.length/2;
  x.fillStyle="#04060BE6";x.fillRect(w*.081,cy-dy*L.length/2-dy*.13,w*.838,dy*(L.length+.26));x.fillStyle="#fff";x.textAlign="center";
  L.forEach((l,i)=>x.fillText(l,w/2,cy+(i-(L.length-1)/2)*dy,w*.796))
 }else{
  x.fillStyle="#c3d3ed";font(a*.023,550);x.fillText(num(scene+1)+"   /   05",k,h*.866);
  x.fillStyle="#7f93b157";x.fillRect(k+a*.14,h*.866,a*.135,2.2);x.fillStyle="#b2c1ff";x.fillRect(k+a*.14,h*.866,a*.135*loc,2.2)
 }
 if(showSafe){x.strokeStyle='#e2edffaa';x.lineWidth=1.3;x.setLineDash([9,9]);x.strokeRect(.069*w,.069*h,.862*w,.842*h);x.setLineDash([])}
}
function captionAt(time){let i=0,j=captions.length;while(i<j){const m=(i+j)>>>1;if(captions[m].start<=time)i=m+1;else j=m}return i&&captions[i-1].end>time?captions[i-1]:null}
function track(id,title,start,end,cl){
 const tag=document.createElement('span');tag.className=cl;tag.textContent=title;tag.style.left=pct(start,lengthSec());tag.style.width=pct(Math.min(lengthSec(),end)-start,lengthSec());$(id).append(tag)
}
function timeline(){
 const len=lengthSec();$("seek").max=len;$('count').textContent="5 scenes  ·  "+clock(len);
 const clips=$('clips');clips.replaceChildren();
 scenes.forEach((s,i)=>{const el=document.createElement("button");el.style.flex=s.seconds+' 1 0%';el.style.setProperty('--tile',s.color);el.title=s.name+" · Edit scene";el.setAttribute("aria-pressed",i===scene);
 el.innerHTML="<b>"+(s.locked?'◇ ':'')+s.name+"</b><small>"+s.seconds+" s</small>";el.onclick=()=>pick(i);clips.append(el)});
 $('cc').replaceChildren();$('vo').replaceChildren();$('cc').classList.toggle('empty',!captions.length);$('vo').classList.toggle("empty",!vo);
 if(vo)track('vo','Voice · '+files.audio,0,vo.duration,'voice');else $('vo').innerHTML='<span>＋   Add voiceover</span>';
 if(captions.length){for(const c of captions.slice(0,800)){if(c.start<len)track('cc',c.caption,c.start,c.end,'word')}}else $('cc').innerHTML='<span>＋   Add SRT captions</span>';
 const out=[];
 if(vo&&Math.abs(vo.duration-len)>.25)out.push('Voice '+vo.duration.toFixed(1)+'s · edit '+len.toFixed(1)+'s. The shorter track ends first.');
 const last=captions.reduce((m,c)=>Math.max(m,c.end),0);
 if(last>len+.03)out.push("Some captions end after the current timeline.");
 if(captions.length>800)out.push('Timeline shows the first 800 cues. Playback includes all cues.');
 $('fit').hidden=!vo||Math.abs(vo.duration-len)<.25;$('mediaNote').textContent=out.join(' ')||'Files stay in this session. Captions follow their original SRT times.';$('mediaNote').classList.toggle('error',!!out.length);
 sync();
}
let marker=0,offset=0,frame=0;
function sync(){
 const i=indexAt(pos);
 if(i!==scene){footage[scene]?.video.pause();scene=i;if(tab==='sceneP')showEditor();if(tab==="handoffP")promptText()}
 Array.from($("clips").children).forEach((b,k)=>b.setAttribute('aria-pressed',k===scene));
 $("time").textContent=clock(pos)+' / '+clock(lengthSec());$("seek").value=pos;$("needle").style.left=pct(pos,lengthSec());$("shot").textContent=num(scene+1)+" / "+scenes[scene].name;paint()
}
function stop(){
 for(const clip of footage)clip?.video.pause();
 cancelAnimationFrame(frame);isPlaying=false;if(vo)vo.pause();
 $("play").innerHTML=icon('play');$('play').setAttribute('aria-label','Play')
}
function tick(){
 if(!isPlaying)return;
 pos=vo&&!vo.ended&&offset<vo.duration?vo.currentTime:offset+(performance.now()-marker)/1000;
 if(pos>=lengthSec()){pos=lengthSec();stop()}else frame=requestAnimationFrame(tick);sync()
}
function start(){
 if(isPlaying)return;if(pos>=lengthSec()-.01)pos=0;
 offset=pos;marker=performance.now();isPlaying=true;
 if(vo&&pos<vo.duration){vo.currentTime=pos;vo.play().catch(()=>{if(isPlaying){stop();notice("Voice playback failed. Check the file or remove it for a silent preview.",true)}})}
 $('play').innerHTML=icon('pause');$('play').setAttribute('aria-label','Pause');tick()
}
function seekTo(t,play=false){stop();pos=clamp(t,0,lengthSec());sync();if(play)start()}
function pick(i){i=clamp(i,0,4);seekTo(sceneStart(i));displayTab('sceneP')}


const types={font:['Custom font','.ttf,.otf,.woff,.woff2','TTF, OTF, WOFF or WOFF2'],audio:['Voiceover','audio/*,.wav,.m4a,.mp3','WAV, MP3 or M4A'],cc:['Subtitles','.srt','SRT · UTF-8'],image:['Brand logo','image/png,image/webp,image/jpeg','PNG, JPG or WebP']};
function fileView(){
 const place=$('uploads');place.replaceChildren();
 for(const [type,[name,accept,caption]] of Object.entries(types)){
  const holder=document.createElement('div');holder.className='asset';
  const lab=document.createElement('label');lab.className="file";
  lab.innerHTML=icon(type)+'<strong>'+name+'</strong><small></small>';
  lab.querySelector('small').textContent=files[type]||caption;
  const input=document.createElement('input');input.type="file";input.accept=accept;input.ariaLabel=name;input.onchange=()=>{if(input.files[0])readAsset(type,input.files[0])};lab.append(input);holder.append(lab);
  if(files[type]){
   let remove=document.createElement('button');remove.title='Remove '+name;remove.ariaLabel=remove.title;remove.textContent='×';remove.onclick=()=>{stop();removeFile(type);changed(3);fileView();timeline()};holder.append(remove)
  }
  place.append(holder);
 }
}
function removeFile(type){
 if(type==='font'&&uploadedFont){document.fonts.delete(uploadedFont);uploadedFont=null}
 if(type==='audio'&&vo){vo.pause();URL.revokeObjectURL(vo.src);vo=null;voiceFile=null}
 if(type==='cc')captions=[];
 if(type==='image')photo=null;
 delete files[type]
}
let loadingMedia=0;
async function readAsset(type,file){
 loadingMedia++;
 stop();notice('Reading '+file.name+'…');
 let url='';
 try{
  if(file.size>(type==='audio'?150:type==='cc'?3:18)*1024*1024)throw Error("This file is too large for the preview.");
  if(type==='cc'){
   const rows=parseSRT(await file.text());if(!rows.length)throw Error('Choose a valid UTF-8 SRT file.');captions=rows;
   seekTo(rows[0].start<lengthSec()?rows[0].start:0)
  }else if(type==='font'){
   const face=new FontFace('FPUser',await file.arrayBuffer());await face.load();removeFile(type);document.fonts.add(face);uploadedFont=face
  }else if(type==='audio'){
   const el=new Audio();url=URL.createObjectURL(file);
   await new Promise((ok,fail)=>{el.onloadedmetadata=ok;el.onerror=()=>fail(Error("Unsupported audio. Try a WAV or MP3 file."));el.src=url;el.preload='auto';el.load()});
   if(!Number.isFinite(el.duration)||el.duration<=0)throw Error("Cannot read the audio length.");
   removeFile(type);vo=el;voiceFile=file;url='';
  }else{
   const img=new Image();url=URL.createObjectURL(file);img.src=url;await img.decode();photo=img;
  }
  files[type]=file.name;notice("");changed(3);fileView();timeline()
 }catch(e){notice(e.message||'The selected file could not be opened.',true);fileView()}
 finally{loadingMedia--;if(url)URL.revokeObjectURL(url)}
}
function planData(){return {project:$('brandName').value,type:$('kind').value,brief:$('brief').value,format:$('ratio').value,duration:lengthSec(),scenes,assets:files,backgroundFiles:footage.map(x=>x?.name||null),revisionNotes:notes,previewApprovals:proofs,nextReview:stages[step]||null,mode:"Video plan only, no production authorization"};
}
function saveJSON(){
 const state=planData();
 const u=URL.createObjectURL(new Blob([JSON.stringify(state,null,2)],{type:'application/json'}));const a=document.createElement("a");a.download="FramePilot-Plan.json";a.href=u;document.body.append(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(u),10000)
}
$('savePlan').onclick=saveJSON;
function approve(){
 if(loadingMedia){notice('Wait for the selected media to finish loading.',true);return}
 stop();if(step===6){window.reviewExport();return}
 if(!$('brief').value.trim()||!$('brandName').value.trim()){displayTab("briefP");notice("Fill in the project brief and brand first.",true);return}
 if(step===1||step===2){
  const missing=scenes.findIndex(s=>!(step===1?s.script:s.headline).trim());
  if(missing>=0){pick(missing);notice("This scene needs "+(step===1?"a voiceover line.":"on-screen text."),true);return}
 }
 if(step===3&&$('mediaNote').classList.contains("error")&&((vo&&vo.duration>lengthSec()+.25)||captions.some(q=>q.end>lengthSec()+.03))){displayTab('mediaP');notice('Media runs past the edit. Extend the scenes or choose a shorter file before approval.',true);return}
 proofs.push({stage:stages[step],previewAt:new Date().toISOString()});
 step=advanceGate(step);notice("");$('changeBox').hidden=true;review(step===1);
 if(step<6){displayTab(chosen[step]);if(step===4||step===1||step===2)seekTo(0);if(step===5)notice('Final check · '+$('ratio').value+' · '+lengthSec().toFixed(1)+'s · '+(vo?'voice loaded':'silent')+' · '+captions.length+' captions.')}
 else notice("Reviews complete. Choose Export MP4 to render this edit locally.");
 showStage()
}
$('approve').onclick=approve;
$('revisit').onclick=()=>{stop();$('changeBox').hidden=false;$('changeText').focus()};
$('cancelNote').onclick=()=>{$('changeBox').hidden=true};
$('addNote').onclick=()=>{
 const s=$('changeText').value.trim();if(!s)return;
 const j=Math.min(5,step);notes.push({stage:stages[j],scene:scene+1,text:s});$('changeText').value="";$('changeBox').hidden=true;
 changed(j);notice("Revision saved for "+stages[j].toLowerCase()+". You can edit the draft or copy the updated AI prompt.");if(tab==='handoffP')promptText()
};
for(const b of document.querySelectorAll('[data-tab]'))b.onclick=()=>{stop();displayTab(b.dataset.tab)};
$('ratio').onchange=()=>{stop();changed(0);aspect()};
$('safe').onclick=()=>{showSafe=!showSafe;$('safe').setAttribute('aria-pressed',showSafe);$('safe').classList.toggle('active',showSafe);paint()};
$('play').onclick=()=>isPlaying?stop():start();
$('back').onclick=$('prevEdit').onclick=()=>pick(scene-1);
$('next').onclick=$('nextEdit').onclick=()=>pick(scene+1);
$('seek').oninput=e=>seekTo(+e.target.value,isPlaying);
for(const id of ['brandName','kind','brief'])$(id).oninput=()=>{changed(0);$('projectTop').textContent=$('brandName').value+" / "+$('kind').value;paint()};
for(const [id,key,gate] of [['copy','headline',2],['narration','script',1],['style','motion',4]]){
 $(id).onfocus=stop;
 $(id).oninput=()=>{stop();if(scenes[scene].locked)return;scenes[scene][key]=$(id).value;changed(gate);paint();if(summaryOn)review(true)}
}
$('lock').onclick=()=>{stop();scenes[scene].locked=!scenes[scene].locked;showEditor();timeline()};
$('duration').onfocus=stop;$('duration').onchange=()=>{stop();const s=scenes[scene];if(s.locked)return;s.seconds=clamp(Number($('duration').value)||s.seconds,2,120);$('duration').value=s.seconds;pos=sceneStart(scene);changed(2);timeline();review()};
$('fit').onclick=()=>{if(!vo)return;stop();if(!fitLength(vo.duration)){notice('Cannot fit this length with locked scenes or the 2–120 second scene range.',true);return}
 pos=0;notice('Scene durations adjusted proportionally. SRT timestamps stay unchanged.');changed(2);timeline();review()};
$('target').onchange=promptText;

let copyTurn=0;
function autoCopyLimit(){
 if(typeof navigator==="undefined")return "Auto-copy unavailable.";
 try{
  const policy=document.permissionsPolicy||document.featurePolicy;
  if(policy && typeof policy.allowsFeature==="function" && (!policy.features||policy.features().includes("clipboard-write")) && !policy.allowsFeature("clipboard-write"))return "Host blocks auto-copy.";
 }catch{}
 try{if(!navigator.clipboard||typeof navigator.clipboard.writeText!=="function")return "Auto-copy unavailable."}catch{return "Clipboard access blocked."}
 return "";
}
function copyStatus(s,state){
 const e=$('copyStatus');e.dataset.state=state;e.textContent=s;
}
function reveal(el){el.scrollIntoView?.({block:"nearest",inline:"nearest",behavior:"instant"})}
function resetCopy(){
 copyTurn++;const limit=autoCopyLimit();
 copyStatus(limit||"Copies the prompt text only.",limit?"manual":"ready")
}
$('clip').onclick=async()=>{
 const n=++copyTurn,field=$('prompt'),txt=field.value,active=()=>n===copyTurn&&tab==='handoffP'&&field.value===txt;
 if(!txt){copyStatus("Choose a prompt first.","manual");reveal($('copyRow'));return}
 let reason=autoCopyLimit();
 if(!reason){
   copyStatus("Copying…","waiting");
   try{
    await navigator.clipboard.writeText(txt);
    if(active()){copyStatus("Prompt copied.","ok");reveal($('copyRow'))}
    return;
   }catch(err){reason=err?.name==='NotAllowedError'?"Auto-copy denied.":"Auto-copy failed."}
 }
 if(!active())return;
 field.focus({preventScroll:true});field.select();
 const selected=field.selectionStart===0&&field.selectionEnd===txt.length;
 copyStatus(reason+(selected?" Prompt selected. Press Ctrl+C.":" Select text and press Ctrl+C."),"manual");
 reveal($('copyRow'));
};
$('scriptReview').onclick=()=>review(!summaryOn);
for(const id of ['vo','cc']){$(id).onclick=()=>{stop();displayTab('mediaP')};$(id).onkeydown=e=>{if(e.key==='Enter'||e.key===' '){e.preventDefault();$(id).click()}}}
displayTab('briefP');fileView();showStage();aspect();timeline();

function validatePlan(p){
 const fail=()=>{throw Error('Select a valid FramePilot plan saved by this preview.')};
 if(!p||!['16:9','1:1','9:16'].includes(p.format)||!['Social reel','Motion graphics','Cinematic AI video','Product ad','Corporate video','Educational video'].includes(p.type))fail();
 const clean=(x,l)=>{if(typeof x!=='string'||x.length>l)fail();return x};
 if(!Array.isArray(p.scenes)||p.scenes.length!==5||!Array.isArray(p.revisionNotes)||p.revisionNotes.length>1000)fail();
 const saved=p.scenes.map((s,i)=>{
   if(!s||!Number.isFinite(s.seconds)||s.seconds<2||s.seconds>120||!['Orbit','Signal','Waves'].includes(s.motion))fail();
   return {name:sceneData[i][0],headline:clean(s.headline,150),script:clean(s.script,600),motion:s.motion,seconds:s.seconds,color:sceneData[i][5],locked:s.locked===true};
 });
 const memo=p.revisionNotes.map(v=>{if(!v||!Number.isInteger(v.scene)||v.scene<1||v.scene>5||!stages.includes(v.stage))fail();return {text:clean(v.text,1000),stage:v.stage,scene:v.scene}});
 return {project:clean(p.project,48),type:p.type,brief:clean(p.brief,2000),format:p.format,scenes:saved,notes:memo};
}
function openDraft(d){
 stop();for(let type of Object.keys(types))removeFile(type);
 for(let i=0;i<5;i++)clearFootage(i);
 notes.splice(0,notes.length,...d.notes);proofs.length=0;step=0;pos=0;scene=0;scenes.splice(0,scenes.length,...d.scenes);
 $('brandName').value=d.project;$('brief').value=d.brief;$('ratio').value=d.format;$('kind').value=d.type;
 $('projectTop').textContent=d.project+' / '+d.type;$('changeBox').hidden=true;$('changeText').value='';
 fileView();review(false);displayTab('briefP');aspect();timeline();showStage();notice("");
}

let pending=null,openTurn=0;
const dialog=$('replaceBox');
function planStatus(message="",state="info"){
 const el=$('planStatus');el.dataset.state=state;el.textContent=message;
 if(message)reveal(el)
}
function hideReplace(){
 if(dialog.open&&typeof dialog.close==='function')dialog.close();
 else dialog.removeAttribute('open');
 dialog.classList.toggle('inline',false)
}
function showReplace(){
 const name=pending.project.trim()||'Untitled plan';
 $('importText').textContent='Open “'+name+'” in place of your current draft? Unsaved edits will be lost. You’ll need to reattach media and review each step again.';
 try{dialog.showModal()}catch{
  dialog.classList.toggle('inline',true);dialog.setAttribute('open','');reveal(dialog);
 }
 $('declineOpen').focus({preventScroll:true});
}
function cancelOpen(){
 ++openTurn;pending=null;hideReplace();$('opener').focus({preventScroll:true});planStatus("Opening cancelled. This draft is unchanged.");
}
dialog.addEventListener('cancel',e=>{e.preventDefault();cancelOpen()});
dialog.addEventListener('keydown',e=>{if(e.key==='Escape'&&dialog.classList.contains("inline")){e.preventDefault();cancelOpen()}});
$('opener').onchange=async e=>{
 const f=e.target.files[0];e.target.value='';if(!f)return;
 if(loadingMedia){planStatus('Wait for media to finish loading.','error');return}
 stop();const token=++openTurn;pending=null;hideReplace();planStatus("Checking plan…");
 try{
   if(f.size>2500000)throw Error("File is too large.");
   const txt=await f.text();if(token!==openTurn)return;
   pending=validatePlan(JSON.parse(txt.replace(/^\uFEFF/,'')));
 }catch{
   if(token===openTurn)planStatus("Cannot open this file. Choose a FramePilot JSON plan under 2.5 MB.","error");
   return;
 }
 planStatus();showReplace()
};
$('declineOpen').onclick=cancelOpen;
$('yesOpen').onclick=()=>{
 if(!pending)return;
 const d=pending;pending=null;++openTurn;hideReplace();openDraft(d);
 planStatus('Opened “'+(d.project.trim()||'Untitled plan')+'”. Reattach your media and review each step.',"ok");
 $('opener').focus({preventScroll:true})
};


const connectUI=$('connectDialog'),bridge=window.studioBridge,info={},links={codex:'Codex',agy:'Antigravity'};
let talking=false,selected='',stopping=false;
const explain={
 'signed-in':'Signed in · CLI reported an active account',
 'signed-out':'Sign in to use this CLI',
 'expired':'Approval expired. Review this request again.',
 'missing':'CLI not found. Check your Windows PATH.',
 'unknown-version':'Version not verified. Direct requests are off.',
 'policy-unverified':'Cannot verify CLI protections. Text was withheld. Use Copy text.',
 'check-failed':'Unable to verify login. Check the CLI in your terminal.',
 'login-failed':'Sign-in did not finish. Check the CLI before retrying.',
 'timeout':'The CLI timed out. Check it before retrying.',
 'input-failed':'Input was interrupted. Check the CLI before retrying.',
 'unavailable':'The process could not start. Check your local setup.',
 'overflow':'Output exceeded the safety limit. Result incomplete.',
 'invalid':'Check the prompt length and remove unsupported control characters.',
 'busy':'A request is already in progress.',
 'cancelled':'Cancelled. No new prompt was sent.',
 'blocked':'Action denied. The response may be incomplete. No action has been approved.',
 'review':'CLI warnings or tool activity detected. Review the response before using it.',
 'incomplete':'Incomplete or failed response. No automatic retry.',
 'reply':'Text response received. No video or tool action was approved.',
 'stopped':'Stopped waiting. Check the CLI before retrying.'
};
let checkingAccounts=false,lastAccountCheck=0,accountTimer=null;
const activeAccounts=()=>Object.keys(links).filter(id=>info[id]?.state==='signed-in');
function hideAccountNotice(){
 const n=$('accountNotice');clearTimeout(accountTimer);accountTimer=null;
 if(n.matches?.(':popover-open'))n.hidePopover();
 n.hidden=true;$('accountNoticeTitle').textContent='';$('accountNoticeBody').textContent='';
}
function showAccountNotice(ids){
 if(!ids.length)return;
 hideAccountNotice();
 const n=$('accountNotice');
 if(document.body)(connectUI.open?connectUI:document.body).append(n);
 $('accountNoticeTitle').textContent=ids.length===1?'Signed in to '+links[ids[0]]:'Signed in to '+ids.length+' accounts';
 $('accountNoticeBody').textContent=ids.map(id=>(ids.length>1?links[id]+' · ':'')+(info[id].email||'Email unavailable from this provider')).join('\n');
 n.hidden=false;
 if(n.showPopover)n.showPopover();
 accountTimer=setTimeout(hideAccountNotice,6500);accountTimer.unref?.()
}
$('dismissAccount').onclick=hideAccountNotice;
function showAccounts(){
 const ids=activeAccounts(),button=$('connections'),line=$('accountEmail');
 const target=$('target').value==='Antigravity'?'agy':'codex';
 const first=ids.includes(selected)?selected:ids.includes(target)?target:ids[0];
 const rec=info[first],email=rec?.email;
 button.dataset.active=String(ids.length>0);
 $('accountTitle').textContent=first?links[first]+' · Signed in'+(ids.length>1?'  +1':''):(checkingAccounts?'Checking accounts…':'Sign in & accounts');
 line.hidden=!first;line.textContent=first?(email||'Email unavailable'):'';
 button.title=ids.length?ids.map(id=>links[id]+' · '+(info[id].email||'Signed in')).join('\n'):'Sign in & accounts';
 button.setAttribute('aria-label','Sign in & accounts'+(ids.length?' · '+button.title:''));
}
function rememberAccount(id,result){
 const prior=info[id],state=['reply','review','blocked','incomplete'].includes(result.state)?'signed-in':result.state;
 // Replace the entire snapshot. Do not retain a previous email on logout, lookup failure or a change of account.
 info[id]={state,version:result.version,configured:result.configured,
   email:state==='signed-in'&&typeof result.email==='string'&&result.email.includes('@')?result.email:null};
 const changed=prior?.state!==state||prior?.email!==info[id].email;
 if(changed&&prior?.state==='signed-in')hideAccountNotice();
 showAccounts();
 return changed&&state==='signed-in'
}
async function refreshAccounts(force=false){
 if(!bridge||talking||checkingAccounts||rendering||(!force&&Date.now()-lastAccountCheck<45000))return;
 checkingAccounts=true;showAccounts();if(connectUI.open)connections();
 const announce=[];
 try{
  for(const id of Object.keys(links)){
   try{
    const res=await bridge.check(id);
    if(res.state!=='busy'&&rememberAccount(id,res))announce.push(id)
   }catch{rememberAccount(id,{state:'unavailable'})}
  }
  lastAccountCheck=Date.now();
 }finally{
  checkingAccounts=false;showAccounts();if(connectUI.open)connections();
  if(announce.length)showAccountNotice(announce)
 }
}
window.addEventListener?.('load',()=>refreshAccounts(true),{once:true});
window.addEventListener?.('focus',()=>refreshAccounts());
$('target').addEventListener('change',showAccounts);
connectUI.addEventListener('close',()=>{hideAccountNotice();selected='';showAccounts()});
function connections(){
 showAccounts();
 const list=$('providers');list.replaceChildren();
 for(const [id,label] of Object.entries(links)){
   if(selected&&selected!==id)continue;
   const rec=info[id]||{},card=document.createElement('section');card.className='box';
   const row=document.createElement('div');row.className='space wrap';
   const title=document.createElement('h3');title.textContent=label+(rec.version?'  ·  '+rec.version:'');row.append(title);
   const actions=document.createElement('div');actions.className='row';
   for(const [act,txt] of [['check',rec.state?'Recheck':'Check status'],['login',id==='codex'?'Sign in with ChatGPT':'Sign in with Google']]){
     if(act==='login'&&rec.state==='signed-in')continue;
     const btn=document.createElement('button');btn.textContent=txt;btn.className=act==='login'?'tiny bright':'tiny';
     btn.disabled=!bridge||talking||checkingAccounts||(act==='login'&&['missing','unknown-version','policy-unverified'].includes(rec.state));
     btn.onclick=async()=>{
      if(act==='login'&&rec.state!=='signed-out'){
       const result=await dispatch('check',id);
       if(result!=='signed-out')return;
      }
      await dispatch(act,id);
     };actions.append(btn)
   }
   row.append(actions);card.append(row);
   const desc=document.createElement('small');desc.textContent=bridge?(explain[rec.state]||'Not checked'): 'Desktop required';
   if(rec.state==='signed-in'){
    card.dataset.connected='true';desc.className='ok';desc.textContent='✓  Signed in';
    const person=document.createElement('div');person.className='providerIdentity';
    const text=document.createElement('span');text.className='identityText'+(rec.email?'':' unlisted');
    text.textContent=rec.email||'Email unavailable from this provider';
    person.append(text);card.append(desc,person);
   }else{
    if(checkingAccounts)desc.textContent='Checking this PC…';
    card.append(desc)
   }
   const detail=document.createElement('div');detail.className='methods';
   detail.textContent=id==='codex'?'On ChatGPT, choose Google, Microsoft, Apple or email and password if offered for your account.':'Use your Google account on the official Antigravity sign-in page.';
   if(rec.state!=='signed-in')card.append(detail);
   const policy=document.createElement('small');
   policy.textContent=id==='agy'?'Mode · '+(rec.configured||'check to verify')+'. Requests require verified plan mode and strict tool review.':'Read-only sandbox · shell and web search disabled for requests.';
   card.append(policy);list.append(card);
 }
 $('sendOnce').disabled=!bridge||talking||checkingAccounts||info[selected]?.state!=='signed-in';
 $('draftSend').disabled=talking;$('stopRequest').hidden=!talking;
}
function banner(s,warn=false){
 const el=$('bridgeStatus');el.textContent=s;el.hidden=!s;el.dataset.warning=warn?'true':'false';
 if(s)reveal(el)
}
function openConnections(id){
 stop();hideAccountNotice();selected=id||'';connectUI.showModal();connectUI.scrollTop=0;
 $('sendBox').hidden=!selected;$('manualFlow').hidden=!!selected;
 $('replyBox').hidden=true;$('reply').textContent='';$('textFeedback').textContent='';
 if(!bridge)$('bridgeInfo').textContent='This browser preview cannot access installed CLIs. Use the Windows project to check a connection.';
 if(selected){$('sendTitle').textContent='Send to '+links[selected];$('draftSend').value=$('prompt').value}
 banner('');connections();
 if(lastAccountCheck)refreshAccounts()
}
async function dispatch(action,id){
 if(!bridge||talking||checkingAccounts||!Object.hasOwn(links,id))return;
 hideAccountNotice();
 if(action==='ask'&&(!selected||selected!==id||info[id]?.state!=='signed-in'))return;
 const prompt=$('draftSend').value;
 if(action==='ask'&&!prompt.trim()){banner('Enter a prompt.',true);return}
 talking=true;stopping=false;connections();
 $('replyBox').hidden=true;$('reply').textContent='';
 banner(action==='check'?'Checking the local CLI…':action==='login'?'Waiting for browser sign-in…':'Checking permission and waiting for your decision…');
 try{
  const result=action==='ask'?await bridge.ask(id,prompt):await bridge[action](id);
  const state=stopping?'stopped':result.state;
  if(!stopping&&state!=='cancelled'&&state!=='busy'){
   const newSession=rememberAccount(id,result);
   if(state==='signed-in'&&(action==='login'||action==='check'||newSession))showAccountNotice([id]);
  }
  if(result.response&&!stopping){
    $('replyBox').hidden=false;$('replyTitle').textContent=state==='reply'?'Response · '+links[id]:'Unverified response';
    $('reply').textContent=result.response;
    $('reviewReply').hidden=state!=='reply';
  }
  banner((state==='signed-in'?links[id]+' · Signed in':explain[state]||'Unknown CLI result. Check before retrying.')+(result.notice?'\n\nCLI notices\n'+result.notice:''),!['signed-in','reply','cancelled'].includes(state))
  return state;
 }catch{rememberAccount(id,{state:'unavailable'});banner("Connection interrupted. Check the CLI before retrying.",true)}
 finally{talking=false;connections()}
}
$('connections').onclick=()=>openConnections('');
$('requestOpen').onclick=()=>{
 if(webServices.has($('target').value))return
 openConnections($('target').value==='Codex'?'codex':'agy');
};
const webServices=new Map([
 ['Google Flow','https://labs.google/fx/tools/flow'],['ElevenLabs','https://elevenlabs.io/app/sign-in'],
 ['Google AI Studio','https://aistudio.google.com/'],['Gemini','https://gemini.google.com/'],['ChatGPT','https://chatgpt.com/auth/login']
]);
for(const [name,link] of webServices){
 const a=document.createElement('a');a.className='siteLink';a.textContent=name+' ↗';a.href=link;a.target='_blank';a.rel='noopener noreferrer';$('webTools').append(a);
}
$('fromBrief').onclick=()=>{stop();displayTab('handoffP');if(['ElevenLabs','Google Flow'].includes($('target').value))$('target').value='Codex';promptText();setRequestLabel();reveal($('copyRow'))};
function setRequestLabel(){
 const dest=$('target').value,manual=webServices.has(dest),link=$('manualOpen');
 $('importScript').hidden=['ElevenLabs','Google Flow'].includes(dest);$('requestOpen').hidden=manual;link.hidden=!manual;
 if(manual){link.textContent='Open '+dest+'  ↗';link.href=webServices.get(dest)}
 $('requestHelp').textContent=manual?'Sign in on the official site, then paste the copied '+(dest==='ElevenLabs'?'script.':'prompt.'):'Review text before sending. Your files stay local.';
}
$('target').addEventListener('change',setRequestLabel);setRequestLabel();
$('closeConnect').onclick=()=>{if(talking){banner('A request is open. Stop waiting before closing.');return}connectUI.close()};
connectUI.addEventListener('cancel',e=>{if(talking)e.preventDefault()});
$('sendOnce').onclick=()=>dispatch('ask',selected);
$('stopRequest').onclick=()=>{stopping=true;bridge?.cancel();banner('Stopping. This does not undo a request already sent.')};
$('manualCopy').onclick=async()=>{
 const f=$('draftSend');
 try{await navigator.clipboard.writeText(f.value);$('textFeedback').textContent='Copied.'}catch{f.focus({preventScroll:true});f.select();$('textFeedback').textContent='Selected. Press Ctrl+C.'}
};

$('fixed').textContent="Video planning only. Reply in text. Do not use tools, execute commands, access files, generate media, or perform external actions. Stop for review.\n\n";

const offerBox=$('proposalBox');
let proposal=null;
function dropProposal(){
 proposal=null;$('proposalYes').disabled=true;$('sceneDiff').replaceChildren();$('proposalFeedback').textContent='';
}
function readScenes(){
 dropProposal();
 try{
  const raw=$('proposalData').value.trim().replace(/^\x60{3}(?:json)?\s*/i,'').replace(/\s*\x60{3}$/,'');
  const list=JSON.parse(raw);
  if(!Array.isArray(list)||list.length!==scenes.length)throw Error('Expected five scenes in a JSON array.');
  const next=list.map((s,i)=>{
   if(scenes[i].locked)return null;
   if(!s||typeof s.headline!=='string'||!s.headline.trim()||s.headline.length>150||typeof s.script!=='string'||!s.script.trim()||s.script.length>600||!['Waves','Signal','Orbit'].includes(s.motion))throw Error('Check the text and motion in scene '+(i+1)+'.');
   return {headline:s.headline.trim(),script:s.script.trim(),motion:s.motion};
  });
  const count=next.filter(Boolean).length;
  next.forEach((s,i)=>{
   const card=document.createElement('div'),title=document.createElement('strong'),line=document.createElement('div');
   title.textContent=num(i+1)+'  ·  '+(s?s.headline:scenes[i].headline);
   line.textContent=s?s.script+'  /  '+s.motion:'Locked · unchanged';card.append(title,line);$('sceneDiff').append(card);
  });
  $('proposalFeedback').textContent=count?'Replace text and motion in '+count+' scenes? Review script and later steps again after applying.':'All scenes are locked.';
  $('proposalYes').disabled=!count;proposal=next;
 }catch(e){$('proposalFeedback').textContent=e instanceof SyntaxError?'Paste just the five-scene JSON array from the response.':e.message}
}
function showProposal(text=''){
 stop();dropProposal();$('proposalData').value=text;offerBox.showModal();offerBox.scrollTop=0;
 if(text)readScenes();else $('proposalData').focus()
}
$('proposalData').oninput=dropProposal;
$('proposalRead').onclick=readScenes;
$('proposalNo').onclick=()=>offerBox.close();
$('importScript').onclick=()=>showProposal();
$('reviewReply').onclick=()=>showProposal($('reply').textContent);
$('proposalYes').onclick=()=>{
 if(!proposal||$('proposalYes').disabled)return;
 proposal.forEach((v,i)=>{if(v&&!scenes[i].locked)Object.assign(scenes[i],v)});
 offerBox.close();if(connectUI.open)connectUI.close();
 changed(1);displayTab('sceneP');timeline();review(true);
 notice('Draft updated. Review the script before continuing.');
 dropProposal();
};
function followClip(v,t){
 const expected=t%v.duration;
 if(!v.seeking&&Math.abs(v.currentTime-expected)>(isPlaying?.14:.018))v.currentTime=expected;
 if(isPlaying&&v.paused&&!v.seeking)v.play().catch(()=>{})
}
function clearFootage(i){
 const clip=footage[i];if(!clip)return;
 const video=clip.video;video.pause();video.onseeked=null;video.removeAttribute('src');video.load();
 URL.revokeObjectURL(clip.url);footage[i]=null
}
function waitMedia(v,name,init){
 return new Promise((ok,fail)=>{
  const done=()=>{clean();ok()},bad=()=>{clean();fail(Error('Cannot decode this clip. Try an H.264 MP4 file.'))};
  const timer=setTimeout(bad,15000);
  function clean(){clearTimeout(timer);v.removeEventListener(name,done);v.removeEventListener('error',bad)}
  v.addEventListener(name,done);v.addEventListener('error',bad);
  try{init()}catch{bad()}
 })
}
async function prepareClip(i,t){
 const v=footage[i]?.video;if(!v)return;
 const at=t%v.duration;
 if(v.seeking||v.readyState<2||Math.abs(v.currentTime-at)>.001)await waitMedia(v,'seeked',()=>{v.currentTime=at});
 if(v.readyState<2)throw Error('Clip frame unavailable. Check scene '+(i+1)+'.')
}
$('footage').onchange=async e=>{
 const file=e.target.files[0],index=scene;e.target.value='';
 if(!file||scenes[index].locked||rendering)return;
 stop();loadingMedia++;const url=URL.createObjectURL(file),video=document.createElement('video');
 try{
  video.muted=true;video.loop=true;video.playsInline=true;video.preload='auto';
  notice('Reading background video…');
  await waitMedia(video,'loadeddata',()=>{video.src=url;video.load()});
  if(!Number.isFinite(video.duration)||video.duration<.1||!video.videoWidth)throw Error('Choose a playable video.');
  if(scenes[index].locked)throw Error('Scene locked. Unlock to change the background.');
  clearFootage(index);
  footage[index]={url,name:file.name,video};
  video.onseeked=()=>{if(!rendering&&!isPlaying&&index===scene)paint()};
  notice('Scene '+(index+1)+' uses '+file.name+' without clip audio.');changed(3);showEditor();paint()
 }catch(err){URL.revokeObjectURL(url);notice(err.message,true)}
 finally{loadingMedia--}
};
$('dropClip').onclick=()=>{
 if(scenes[scene].locked||rendering)return;stop();clearFootage(scene);changed(3);showEditor();paint();
};
