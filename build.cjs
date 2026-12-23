'use strict';
const fs=require('node:fs'),path=require('node:path');
const {execFileSync}=require('node:child_process');
const scale=4,side=32*scale,mask=side*side/8;
const b=Buffer.alloc(62+side*side*4+mask);
b.writeUInt16LE(1,2);b.writeUInt16LE(1,4);b[6]=b[7]=side;
b.writeUInt16LE(1,10);b.writeUInt16LE(32,12);b.writeUInt32LE(b.length-22,14);b.writeUInt32LE(22,18);
b.writeUInt32LE(40,22);b.writeUInt32LE(side,26);b.writeUInt32LE(side*2,30);
b.writeUInt16LE(1,34);b.writeUInt16LE(32,36);b.writeUInt32LE(side*side*4,42);
for(let r=0;r<side;r++)for(let c=0;c<side;c++){
 const x=(c+.5)/scale,y=(r+.5)/scale,dx=Math.max(0,Math.abs(x-16)-7),dy=Math.max(0,Math.abs(y-16)-7);
 const dark=(x>=7&&y>=7&&y<=22&&x<=26-(y-7)*2/3&&(y<=13||x<=13-(y-13)*2/3))||(y>=15&&y<=25&&x>=14-(y-15)*.7&&x<=21-(y-15)*.7);
 const color=dx*dx+dy*dy>81?0:dark?0xff17142d:0xffb6acff;
 b.writeUInt32LE(color,62+((side-r-1)*side+c)*4)
}
fs.writeFileSync('FramePilot.ico',b);
execFileSync(path.join(process.env.SystemRoot,'Microsoft.NET','Framework64','v4.0.30319','csc.exe'),['/nologo','/target:winexe','/platform:x64','/optimize+','/win32icon:FramePilot.ico','/out:FramePilot AI.exe','/reference:System.Windows.Forms.dll','Launcher.cs'],{stdio:'inherit'});
console.log('Windows launcher built. Run FramePilot AI.exe --verify for the startup test.');
