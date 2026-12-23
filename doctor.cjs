'use strict';
// Read-only diagnostic. Does not invoke login, send prompts, or print credential data.
const runtime=require('./runtime.cjs');
const {parseVersion}=require('./protocol.cjs');
(async()=>{
 for(const id of ['agy','codex']){
  const bin=runtime.resolve(id);
  if(!bin){console.log(id+': not located');continue}
  const r=await runtime.run(bin,{args:['--version']},12000);
  const v=parseVersion(id,r.stdout||r.stderr);
  console.log(id+' version: '+(r.code===0&&v?v.version:'unverified'));
  if(id==='agy'){
    const help=await runtime.run(bin,{args:['--help']},12000);
    console.log('Configured agentMode: '+runtime.settings());
    console.log('Plan switch documented by installed CLI: '+Boolean(help.code===0&&(help.stdout+help.stderr).includes('--mode')&&/\bplan\b/i.test(help.stdout+help.stderr)));
    console.log('Request policy: --mode plan, toolPermission strict. Runtime handshake is not tested by this diagnostic.');
  }
 }
})().catch(()=>{console.error('Local check unavailable.');process.exitCode=1});
