'use strict';
/* b371: hạn mức Antigravity còn lại cho khung "Cài đặt AI" trên app.
 * App ghi một lượt model 'tasco-usage' vào caseWebPushWindows/<chủ>/tpaxAi (dùng đúng luật Firebase đã có);
 * máy trung gian chạy lệnh chính thức `agy -p /usage` rồi ghi phần trăm vào state.msg. Không gửi email, khoá hay token.
 * prompts không có ocr/cls nên bộ đọc ảnh bỏ qua lượt này. */
const {execFile,spawn}=require('node:child_process');
const {existsSync,readdirSync,statSync}=require('node:fs');
const {join,delimiter}=require('node:path');
const {tmpdir}=require('node:os');
const MODEL='tasco-usage',JOB=/^[0-9]{13}_[a-f0-9]{16}$/;
const FRESH=10*60000,CACHE=60000,MIN=[1,1,11];

const agyPath=()=>{const p=join(process.env.LOCALAPPDATA||'','agy','bin','agy.exe');return existsSync(p)?p:'agy';};
const exec=args=>new Promise((ok,no)=>execFile(agyPath(),args,{cwd:tmpdir(),timeout:45000,windowsHide:true,maxBuffer:1<<20},
  (e,out)=>e?no(e):ok(String(out))));
const versionOk=text=>{
  const m=/(\d+)\.(\d+)\.(\d+)/.exec(text||'');if(!m)return false;
  for(let i=0;i<3;i++){const d=Number(m[i+1])-MIN[i];if(d)return d>0;}
  return true;
};
/* Đầu ra JSON của agy -> {v:1,g:[[%5h,giờ làm mới],[%tuần,giờ làm mới]],c:[...]} (giờ tính bằng giây) */
function parseUsage(text){
  const groups=JSON.parse(text)?.command?.data?.groups;
  const out={v:1};
  for(const g of Array.isArray(groups)?groups:[]){
    const key=/gemini/i.test(g?.name)?'g':/claude|gpt/i.test(g?.name)?'c':'';if(!key)continue;
    const pick=w=>{
      const b=(g.buckets||[]).find(x=>x?.window===w),f=b?.remaining_fraction;
      return typeof f==='number'&&f>=0&&f<=1?[Math.round(f*100),Math.floor(Date.parse(b.reset_time)/1000)||0]:null;
    };
    out[key]=[pick('5h'),pick('weekly')];
  }
  if(!out.g&&!out.c)throw Error('no groups');
  return out;
}
async function readUsage(run=exec){
  let version;
  try{version=await run(['--version']);}catch(e){throw Object.assign(Error('NOAGY'),{code:e.code==='ENOENT'?'NOAGY':'FAIL'});}
  /* bản cũ hiểu /usage là câu hỏi và tốn hạn mức */
  if(!versionOk(version))throw Object.assign(Error('OLD'),{code:'OLD'});
  try{return parseUsage(await run(['-p','/usage','--output-format','json']));}
  catch(e){throw Object.assign(Error('FAIL'),{code:/login|sign.?in|auth/i.test(String(e.stderr||e.message))?'LOGIN':'FAIL'});}
}
/* Codex (tài khoản ChatGPT) mà phần OCR của extension đang dùng. Tìm codex.exe giống bridge/ocr-run.js */
function findCodex(env=process.env){
  const exe=process.platform==='win32'?'codex.exe':'codex';let bundled=[];
  try{
    const bin=join(env.LOCALAPPDATA,'OpenAI','Codex','bin');
    bundled=readdirSync(bin).map(d=>join(bin,d,exe)).filter(p=>existsSync(p)).sort((a,b)=>statSync(b).mtimeMs-statSync(a).mtimeMs);
  }catch(_){}
  return [env.CODEX_PATH,...bundled,...String(env.PATH||'').split(delimiter).filter(Boolean).map(d=>join(d,exe))].find(p=>p&&existsSync(p))||'';
}
/* Hỏi `codex app-server` bằng lệnh chỉ đọc account/rateLimits/read: không mở phiên, không tốn hạn mức */
function codexRpc(exe=findCodex(),args=['app-server'],wait=30000){
  if(!exe)return Promise.reject(Object.assign(Error('NOCODEX'),{code:'NOCODEX'}));
  return new Promise((ok,no)=>{
    const p=spawn(exe,args,{cwd:tmpdir(),windowsHide:true,stdio:['pipe','pipe','ignore']});
    let buf='',done=false;
    const end=(err,val)=>{if(done)return;done=true;clearTimeout(tm);p.kill();err?no(err):ok(val);};
    const fail=code=>end(Object.assign(Error(code),{code}));
    const tm=setTimeout(()=>fail('FAIL'),wait);
    const send=m=>p.stdin.write(JSON.stringify(m)+'\n');
    p.on('error',()=>fail('FAIL'));p.on('exit',()=>fail('FAIL'));p.stdin.on('error',()=>{});
    p.stdout.on('data',d=>{
      buf+=d;let i;
      while((i=buf.indexOf('\n'))>=0){
        const line=buf.slice(0,i);buf=buf.slice(i+1);let m;try{m=JSON.parse(line);}catch(_){continue;}
        if(m.id===1){send({method:'initialized'});send({id:2,method:'account/rateLimits/read'});}
        else if(m.id===2){
          if(m.error)fail(/auth|login|log in|401/i.test(String(m.error.message))?'LOGIN':'FAIL');
          else end(null,m.result);
        }
      }
    });
    send({id:1,method:'initialize',params:{clientInfo:{name:'tasco-web-push',title:'TASCO Web Push',version:'1'}}});
  });
}
/* -> [[% còn lại,giờ làm mới (giây),độ dài cửa sổ (phút)],…] cửa sổ ngắn đứng trước */
function parseCodex(result){
  const r=result?.rateLimits;
  const list=[r?.primary,r?.secondary].filter(w=>w&&typeof w.usedPercent==='number')
    .map(w=>[Math.max(0,Math.min(100,Math.round(100-w.usedPercent))),Number(w.resetsAt)||0,Number(w.windowDurationMins)||0])
    .sort((a,b)=>a[2]-b[2]);
  if(!list.length)throw Object.assign(Error('FAIL'),{code:'FAIL'});
  return list;
}
/* Hai nguồn độc lập: một bên lỗi vẫn trả số của bên kia */
async function readAll(run=exec,rpc=codexRpc){
  const [a,x]=await Promise.allSettled([readUsage(run),Promise.resolve().then(rpc).then(parseCodex)]);
  if(a.status==='rejected'&&x.status==='rejected')throw a.reason;
  const out=a.status==='fulfilled'?a.value:{v:1,ae:a.reason.code||'FAIL'};
  if(x.status==='fulfilled')out.x=x.value;else out.xe=x.reason.code||'FAIL';
  return out;
}
function watcher({db,base,log=()=>{},run=exec,rpc=codexRpc,clock=Date.now,every=4000}){
  const seen=new Set();let busy=false,timer=null,cache=null;
  async function handle(id){
    const path=base+'/tpaxAi/'+id,state=(st,msg)=>db.raw(path+'/state',{method:'PUT',body:{st,done:st==='run'?0:1,total:1,read:0,fail:st==='error'?1:0,msg,at:clock()}});
    await state('run','');
    try{
      if(!cache||clock()-cache.at>CACHE)cache={at:clock(),data:await readAll(run,rpc)};
      await state('done',JSON.stringify(cache.data));
    }catch(e){log('Chưa lấy được hạn mức Antigravity ('+(e.code||'FAIL')+').');await state('error',e.code||'FAIL');}
  }
  async function tick(){
    if(busy)return;busy=true;
    try{
      const keys=Object.keys(await db.raw(base+'/tpaxAi',{query:{shallow:true}})||{});
      for(const id of [...seen])if(!keys.includes(id))seen.delete(id);
      for(const id of keys){
        if(seen.has(id)||!JOB.test(id)||Math.abs(clock()-Number(id.slice(0,13)))>FRESH)continue;
        const model=await db.raw(base+'/tpaxAi/'+id+'/model');
        if(model===MODEL&&!(await db.raw(base+'/tpaxAi/'+id+'/state')))await handle(id);
        seen.add(id);
      }
    }catch(_){/* mất mạng: thử lại lượt sau */}
    finally{busy=false;}
  }
  return {tick,start(){if(!timer){tick();timer=setInterval(tick,every);}},stop(){clearInterval(timer);timer=null;}};
}
module.exports={MODEL,parseUsage,readUsage,versionOk,findCodex,codexRpc,parseCodex,readAll,watcher};
