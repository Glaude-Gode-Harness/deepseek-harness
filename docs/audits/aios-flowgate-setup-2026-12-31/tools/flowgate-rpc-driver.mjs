import { readFileSync, writeFileSync, mkdirSync } from 'node:fs'
const logPath='relay/flowgate-host.log'
let m=null
for(let i=0;i<40 && !m;i++){ try{ const b=readFileSync(logPath); let s=b.toString('utf8'); if(s.includes('\u0000')) s=b.toString('utf16le'); m=s.match(/dsh web:\s+(https?:\/\/\S+)/) }catch{} if(!m) await new Promise(r=>setTimeout(r,500)) }
if(!m){ console.error('no host url'); process.exit(1) }
const url=new URL(m[1]); const base=url.origin; const token=url.searchParams.get('token')
const conn=await fetch(`${base}/connect?token=${encodeURIComponent(token)}`,{redirect:'manual',signal:AbortSignal.timeout(30000)})
const cookie=(conn.headers.get('set-cookie')||'').split(';')[0].trim()
console.log('host',base,'connect',conn.status,'cookie',cookie.slice(0,14)+'...')
mkdirSync('relay/_scratch/setup',{recursive:true})
async function rpc(endpoint,payload,method){
  const body={type:'client-request',rpcId:'setup-'+Date.now().toString(36)+'-'+Math.random().toString(36).slice(2,6),method:method||endpoint,payload:{args:payload}}
  const r=await fetch(`${base}/api/${endpoint}`,{method:'POST',headers:{'content-type':'application/json',origin:base,cookie},body:JSON.stringify(body),signal:AbortSignal.timeout(60000)})
  const text=await r.text(); let json=null; try{json=JSON.parse(text)}catch{}
  return {status:r.status,json,text}
}
const wt='C:\\Apps\\ai-os-desktop-2027-flowgate-test'
const created=await rpc('session/create',{request:{cwd:wt}},'session/create')
const sid=created.json?.result?.value?.sessionId
console.log('session',sid,'http',created.status)
if(!sid){ console.error(created.text.slice(0,800)); process.exit(1) }
await new Promise(r=>setTimeout(r,2000))
async function cmd(label,line,file){
  const r=await rpc('commands/execute',{agentId:sid,line,submittedAttachments:[]},'commands/execute')
  writeFileSync(`relay/_scratch/setup/${file}.json`,JSON.stringify({request:{line,sessionId:sid,at:new Date().toISOString()},httpStatus:r.status,response:r.json??r.text},null,2)+'\n','utf8')
  const text=r.json?.result?.value?.result?.text ?? r.json?.result?.error?.message ?? r.text
  console.log(`\n===== ${label} [${line}] HTTP ${r.status} kind=${r.json?.result?.value?.result?.kind} =====\n${text}`)
  return r
}
await cmd('before','/flow doctor','doctor-before')
const init=await cmd('init','/flow init','flow-init')
await new Promise(r=>setTimeout(r,1500))
await cmd('status','/flow status','flow-status')
await cmd('after','/flow doctor','doctor-after')
writeFileSync('relay/_scratch/setup/session.json',JSON.stringify({base,sessionId:sid,testProject:wt,createdAt:new Date().toISOString()},null,2)+'\n','utf8')
