'use strict';
/* Đọc ảnh giấy tờ hồ sơ TPAX NGAY TRÊN MÁY TRUNG GIAN (b103).
 * App giao lượt đọc vào Firebase caseWebPushWindows/<chủ>/tpaxAi/<mã lượt> rồi bạn có thể thoát app.
 * Bộ gửi TASCO Web Push (chạy 24/24 trên máy trung gian) nhận lượt, tải ảnh từ Drive (qua hàm tasco-drive, bằng phiên đăng nhập
 * app gửi kèm, chỉ sống tối đa 1 giờ), gọi Antigravity (CLIProxyAPI 127.0.0.1:18317 trên chính máy này) đúng mô hình bạn đã chọn,
 * ghi kết quả từng ảnh vào Supabase tpax_ai_seen (app đọc lại ngay, không gọi AI lần nữa), rồi gửi thông báo đẩy.
 * Câu lệnh (prompt) do app gửi kèm để app và máy trung gian đọc giống hệt nhau; phân tích kết quả dùng chung scene-vtt.js. */
const {readFile,writeFile,mkdtemp,rm}=require('node:fs/promises');
const {join}=require('node:path');
const {tmpdir}=require('node:os');
const {spawn}=require('node:child_process');
const vtt=require('../../../scene-vtt.js');
const {SUPABASE_URL,SUPABASE_ANON}=require('./tpax-sync.cjs');

const UPSTREAM='http://127.0.0.1:18317/v1/chat/completions';
const DRIVE_FN=SUPABASE_URL+'/functions/v1/tasco-drive';
const JOB=/^[0-9]{13}_[a-f0-9]{16}$/;
const SO=/^[A-Za-z0-9][A-Za-z0-9/_.-]{2,59}$/;
const FID=/^[A-Za-z0-9_-]{10,200}$/;
const MODEL=/^[A-Za-z0-9][A-Za-z0-9._:@+-]{0,99}$/;
const PAR=4;                                   // số ảnh đọc cùng lúc (CLIProxyAPI không xếp hàng)
const T={dl:60000,read:150000,cls:90000};      // máy trung gian không bị iPhone tạm dừng nên cho hạn rộng hơn app
const MAX_START=50*60000;                      // phiên Supabase app gửi kèm sống ~1 giờ: lượt quá 50 phút chưa chạy thì báo chạy lại
const STALE_RUN=10*60000;                      // lượt đang chạy mà bộ gửi khởi động lại: chạy lại từ đầu (ghi kết quả là ghi đè, không hại)
const MAX_FILES=12;
const AN_KEYS=['gplxSo','gplxHang','gplxTu','gplxDen','dkSo','dkTu','dkDen'];
const TEXT={ocr:'Đọc các thông tin trên giấy tờ này.',cls:'Phân loại ảnh này.',dk:'Đọc ngày cấp và ngày hết hạn trên giấy kiểm định này.'};
const str=(v,n)=>typeof v==='string'?v.slice(0,n):'';
const cut=(t,n)=>{t=String(t||'').replace(/\s+/g,' ').trim();return t.length>n?t.slice(0,n-1)+'…':t;};

function jwtExp(token){
  try{const p=JSON.parse(Buffer.from(String(token).split('.')[1]||'','base64url'));return Number(p.exp)||0;}catch(_){return 0;}
}
/* Kiểm tra lượt đọc app gửi lên. Trả null nếu không hợp lệ (bỏ qua, không đụng tới). */
function parseJob(id,raw){
  if(!JOB.test(id||'')||!raw||typeof raw!=='object')return null;
  const so=str(raw.so,60),model=str(raw.model,100),token=str(raw.token,4096);
  if(!SO.test(so)||!MODEL.test(model))return null;
  const files=Object.values(raw.files&&typeof raw.files==='object'?raw.files:{})
    .filter(f=>f&&FID.test(f.id||'')).slice(0,MAX_FILES).map(f=>({id:f.id,name:str(f.name,200)||'ảnh giấy tờ'}));
  const P=raw.prompts||{},prompts={ocr:str(P.ocr,8000),cls:str(P.cls,8000),dk:str(P.dk,8000)};
  if(!prompts.ocr||!prompts.cls)return null;
  const notice=model===NOTICE_MODEL?parseNotice(prompts.cls):null;
  if(model===NOTICE_MODEL&&!notice)return null;
  return {id,so,plate:str(raw.plate,20),model,token,dk:raw.dk===true,files,prompts,at:Number(raw.at)||Number(id.slice(0,13)),state:raw.state&&typeof raw.state==='object'?raw.state:null,...(notice?{notice}:{})};
}
/* b106: "lượt báo" — app đã tự đọc xong trên điện thoại, chỉ nhờ máy này gửi thông báo đẩy + ghi dòng trong chuông (không đọc ảnh nào). */
const NOTICE_MODEL='tasco-notice';
const NOTICE_MAX_AGE=15*60000;                 // bộ gửi tắt lâu rồi mới bật lại: không bắn thông báo cũ
function parseNotice(t){
  const m=/^read=(\d{1,2});total=(\d{1,2});fail=(\d{1,2});err=([01])$/.exec(String(t||''));
  if(!m)return null;
  const [read,total,fail]=[m[1],m[2],m[3]].map(Number);
  return read+fail>total?null:{read,total,fail,err:m[4]==='1'};
}
async function noticeJob({db,base,job,notify=async()=>{},log=()=>{},clock=Date.now}){
  const n=job.notice,late=clock()-job.at>NOTICE_MAX_AGE;
  const st={st:n.err&&!n.read?'error':'done',done:n.total,total:n.total,read:n.read,fail:n.fail,at:clock(),
    msg:late?'Lượt báo quá hạn, không gửi thông báo.':'App đã tự đọc xong, máy trung gian gửi thông báo.'};
  await db.raw(base+'/tpaxAi/'+job.id+'/state',{method:'PUT',body:st});
  if(!late){try{await notify(job,{...st,err:n.err});}catch(_){log('Chưa gửi được thông báo AI đọc xong.');}}
  return st;
}
/* b128: "lượt đẩy" — app đã giao các lệnh đẩy hồ sơ giám định từ xa vào Supabase tpax_jobs (extension trên máy này làm lần lượt)
 * rồi có thể thoát app. Máy này chỉ theo dõi trạng thái các lệnh (bằng phiên đăng nhập app gửi kèm) và gửi thông báo khi tất cả xong.
 * Không đọc ảnh, không đụng TPAX. prompts.cls để trống nên bộ gửi bản cũ bỏ qua lượt này. */
const PUSH_MODEL='tasco-push';
const UUID=/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/;
const PUSH_MAX=45*60000;      // quá 45 phút còn lệnh chưa xong: báo "chưa đẩy xong" rồi thôi
const PUSH_EVERY=10000;
function parsePush(id,raw){
  if(!JOB.test(id||'')||!raw||typeof raw!=='object'||raw.model!==PUSH_MODEL)return null;
  const so=str(raw.so,60);if(!SO.test(so))return null;
  const jobs=Object.values(raw.files&&typeof raw.files==='object'?raw.files:{}).filter(f=>f&&UUID.test(f.id||'')).slice(0,99).map(f=>({id:f.id,name:str(f.name,200)||'Mục'}));
  if(!jobs.length)return null;
  return {id,so,plate:str(raw.plate,20),push:true,token:str(raw.token,4096),files:jobs,at:Number(raw.at)||Number(id.slice(0,13)),state:raw.state&&typeof raw.state==='object'?raw.state:null};
}
async function pushStatus(job,fetchImpl=fetch){
  const u=SUPABASE_URL+'/rest/v1/tpax_jobs?select=id,status&id=in.('+job.files.map(f=>f.id).join(',')+')';
  const r=await fetchImpl(u,{headers:{apikey:SUPABASE_ANON,Authorization:'Bearer '+job.token},redirect:'error',signal:AbortSignal.timeout(15000)});
  if(r.status===401)throw fatal('Phiên đăng nhập app đã hết hạn.');
  if(!r.ok)throw Error('Supabase HTTP '+r.status);
  const rows=await r.json();return new Map((Array.isArray(rows)?rows:[]).map(x=>[x.id,String(x.status||'')]));
}
async function pushJob({db,base,job,notify=async()=>{},log=()=>{},fetchImpl=fetch,clock=Date.now,sleep=ms=>new Promise(r=>setTimeout(r,ms))}){
  const path=base+'/tpaxAi/'+job.id,total=job.files.length;
  const st={st:'run',done:0,total,read:0,fail:0,msg:'Máy trung gian đang theo dõi lệnh đẩy lên TPAX.',at:clock()};
  const put=()=>{st.at=clock();return db.raw(path+'/state',{method:'PUT',body:{...st}}).catch(()=>{});};
  const end=async(extra,send)=>{
    Object.assign(st,extra);await put();db.raw(path+'/token',{method:'DELETE'}).catch(()=>{});
    if(send){try{await notify(job,{ok:st.read,total,fail:st.fail,late:extra.late===true});}catch(_){log('Chưa gửi được thông báo đẩy lên TPAX.');}}
    return st;
  };
  await put();
  for(;;){
    if(clock()-job.at>PUSH_MAX)return end({st:'error',msg:'Quá '+Math.round(PUSH_MAX/60000)+' phút máy trung gian chưa đẩy xong.',late:true},true);
    if(jwtExp(job.token)*1000<clock()+30000)return end({st:'error',msg:'Phiên đăng nhập app hết hạn, chưa theo dõi tiếp được.',late:true},true);
    let map;
    try{map=await pushStatus(job,fetchImpl);}
    catch(e){if(e.fatal)return end({st:'error',msg:e.message,late:true},true);await sleep(PUSH_EVERY);continue;}
    const fin=s=>s==='done'||s==='error'||s==='conflict';
    const ok=job.files.filter(f=>map.get(f.id)==='done').length,bad=job.files.filter(f=>fin(map.get(f.id))&&map.get(f.id)!=='done').length;
    if(ok!==st.read||bad!==st.fail){st.read=ok;st.fail=bad;st.done=ok+bad;await put();}
    if(ok+bad>=total)return end({st:'done',msg:'Đã đẩy '+ok+'/'+total+' mục'+(bad?', '+bad+' mục lỗi':'')+'.'},true);
    await sleep(PUSH_EVERY);
  }
}
/* Lượt nào cần xử lý: chưa có trạng thái, hoặc đang chạy nhưng lâu không cập nhật (bộ gửi vừa khởi động lại). */
/* b107: "đã nhận, chờ đến lượt" = trạng thái run chưa có items (máy này ghi ngay khi thấy lượt, để app biết bộ đọc nền đang chạy thật) */
const acked=s=>!!s&&s.st==='run'&&!(s.items&&typeof s.items==='object');
function pending(job,now=Date.now()){
  if(!job)return false;
  if(!job.state||acked(job.state))return true;
  return job.state.st==='run'&&now-(Number(job.state.at)||0)>STALE_RUN;
}
/* Khoá CLIProxyAPI cục bộ: đọc từ cùng config.yaml mà cầu nối Antigravity dùng. Không in ra, không gửi đi đâu. */
async function upstreamKey(dir=join(process.env.LOCALAPPDATA||'','codex-antigravity-bridge'),read=readFile){
  try{
    const raw=await read(join(dir,'config.yaml'),'utf8');
    return /^\s*api-keys:\r?\n\s*-\s+['"]?([a-f0-9]+)['"]?\s*$/m.exec(raw)?.[1]||/^\s+- '([a-f0-9]+)'\r?$/m.exec(raw)?.[1]||'';
  }catch(_){return '';}
}
/* Thu nhỏ ảnh còn cạnh dài 2200px (giống app) bằng System.Drawing có sẵn trong Windows, xoay theo EXIF. Lỗi thì dùng ảnh gốc. */
const PS_SHRINK=`
$ErrorActionPreference='Stop'
Add-Type -AssemblyName System.Drawing
$img=[System.Drawing.Image]::FromFile($args[0])
try{
  if($img.PropertyIdList -contains 274){
    $o=[int]$img.GetPropertyItem(274).Value[0]
    $map=@{2='RotateNoneFlipX';3='Rotate180FlipNone';4='Rotate180FlipX';5='Rotate90FlipX';6='Rotate90FlipNone';7='Rotate270FlipX';8='Rotate270FlipNone'}
    if($map.ContainsKey($o)){$img.RotateFlip([System.Drawing.RotateFlipType]$map[$o])}
  }
  $k=[Math]::Min(1.0,2200.0/[Math]::Max($img.Width,$img.Height))
  $w=[Math]::Max(1,[int]($img.Width*$k));$h=[Math]::Max(1,[int]($img.Height*$k))
  $bmp=New-Object System.Drawing.Bitmap $w,$h
  $g=[System.Drawing.Graphics]::FromImage($bmp)
  $g.InterpolationMode=[System.Drawing.Drawing2D.InterpolationMode]::HighQualityBicubic
  $g.DrawImage($img,0,0,$w,$h);$g.Dispose()
  $codec=[System.Drawing.Imaging.ImageCodecInfo]::GetImageEncoders()|Where-Object{$_.MimeType -eq 'image/jpeg'}
  $ep=New-Object System.Drawing.Imaging.EncoderParameters 1
  $ep.Param[0]=New-Object System.Drawing.Imaging.EncoderParameter([System.Drawing.Imaging.Encoder]::Quality,[long]85)
  $bmp.Save($args[1],$codec,$ep);$bmp.Dispose()
}finally{$img.Dispose()}`;
async function shrink(buf,mime){
  if(process.platform!=='win32')return {buf,mime};
  let dir='';
  try{
    dir=await mkdtemp(join(tmpdir(),'tasco-ai-'));
    const src=join(dir,'in'),out=join(dir,'out.jpg'),ps=join(dir,'shrink.ps1');
    await writeFile(src,buf);await writeFile(ps,PS_SHRINK,'utf8');
    await new Promise((ok,no)=>{
      const p=spawn('powershell.exe',['-NoProfile','-NonInteractive','-ExecutionPolicy','Bypass','-File',ps,src,out],{windowsHide:true,stdio:'ignore'});
      const tm=setTimeout(()=>{p.kill();no(Error('shrink timeout'));},30000);
      p.on('error',e=>{clearTimeout(tm);no(e);});p.on('exit',c=>{clearTimeout(tm);c===0?ok():no(Error('shrink '+c));});
    });
    return {buf:await readFile(out),mime:'image/jpeg'};
  }catch(_){return {buf,mime};}
  finally{if(dir)rm(dir,{recursive:true,force:true}).catch(()=>{});}
}
function limit(ms,what,fn){
  const ctl=new AbortController();let tm;
  const late=new Promise((_,no)=>{tm=setTimeout(()=>{ctl.abort();no(Object.assign(Error(what+' quá '+Math.round(ms/1000)+' giây chưa xong'),{late:true}));},ms);});
  return Promise.race([Promise.resolve().then(()=>fn(ctl.signal)),late]).finally(()=>clearTimeout(tm));
}
const fatal=(msg)=>Object.assign(Error(msg),{fatal:true});

function makeReader({job,key,fetchImpl=fetch,shrinkImpl=shrink}){
  const auth={apikey:SUPABASE_ANON,Authorization:'Bearer '+job.token};
  async function download(fid){
    return limit(T.dl,'Tải ảnh từ Drive',async signal=>{
      const r=await fetchImpl(DRIVE_FN,{method:'POST',signal,headers:{...auth,'Content-Type':'application/json'},body:JSON.stringify({action:'download',fileId:fid})});
      if(r.status===401)throw fatal('Phiên đăng nhập app đã hết hạn. Mở app rồi bấm đọc lại.');
      if(!r.ok){let m='';try{m=(await r.json())?.error||'';}catch(_){}throw Error(m||'Không tải được ảnh từ Drive (mã '+r.status+').');}
      const buf=Buffer.from(await r.arrayBuffer());
      const mime=String(r.headers.get('content-type')||'image/jpeg').split(';')[0];
      if(!/^image\//.test(mime))throw Error('Tệp không phải ảnh.');
      return {buf,mime};
    });
  }
  async function ask(kind,img,ms){
    return limit(ms,kind==='cls'?'AI nhận dạng ảnh':'AI đọc ảnh',async signal=>{
      const body={model:job.model,stream:false,temperature:0,max_tokens:900,messages:[{role:'system',content:job.prompts[kind]},
        {role:'user',content:[{type:'text',text:TEXT[kind]},{type:'image_url',image_url:{url:img}}]}]};
      let r;
      try{r=await fetchImpl(UPSTREAM,{method:'POST',signal,headers:{'Content-Type':'application/json',Authorization:'Bearer '+key},body:JSON.stringify(body)});}
      catch(e){if(signal.aborted)throw e;throw fatal('Không kết nối được Antigravity (CLIProxyAPI cổng 18317) trên máy trung gian.');}
      if(r.status===401)throw fatal('Khoá CLIProxyAPI trên máy trung gian không khớp (HTTP 401).');
      if(!r.ok){await r.body?.cancel?.();throw Error(job.model+' trả lỗi '+r.status);}
      const data=await r.json();let c=data?.choices?.[0]?.message?.content;
      if(Array.isArray(c))c=c.map(x=>x?.text||'').join('');
      return String(c||'');
    });
  }
  const engine='Antigravity · '+job.model+' · máy trung gian';
  function asOcr(content){
    let out;try{out=vtt.ocrToNotice(content);}catch(_){return null;}
    return Object.keys(out.fields||{}).length?Object.assign(out,{engine}):null;
  }
  function asCls(content){
    let j=null;try{const m=/\{[\s\S]*\}/.exec(content);j=m?JSON.parse(m[0]):null;}catch(_){}
    return j&&j.kind?{type:'cls',kind:String(j.kind).slice(0,20),side:String(j.side||'').slice(0,10),fields:{},engine}:null;
  }
  /* Giống luồng đọc trong app (tasco-tpax-claims.js, hàm one): đọc -> (không có thông tin) nhận dạng -> (đăng kiểm thiếu ngày) đọc riêng 2 ngày */
  async function readOne(f,cache){
    let img=cache.get(f.id);
    if(!img){
      const d=await download(f.id),s=await shrinkImpl(d.buf,d.mime);
      img='data:'+s.mime+';base64,'+s.buf.toString('base64');cache.set(f.id,img);
    }
    let r=null,rerr=null;
    try{r=asOcr(await ask('ocr',img,T.read));}catch(e){if(e.fatal||e.late)throw e;rerr=e;}
    if(!r||r.type==='other'||!Object.keys(r.fields||{}).some(k=>AN_KEYS.includes(k)||k==='bienSo')){
      try{const c=asCls(await ask('cls',img,T.cls));if(c&&(!r||r.type==='other'))r=c;}
      catch(e){if(e.fatal||!r)throw e;}
    }
    if(!r)throw rerr||Error('Chưa đọc được ảnh này');
    if(r.type==='inspection'&&job.dk&&job.prompts.dk&&(!r.fields.dkTu||!r.fields.dkDen)){
      try{
        const d=asOcr(await ask('dk',img,T.cls));
        ['dkTu','dkDen'].forEach(k=>{if(!r.fields[k]&&d?.fields?.[k])r.fields[k]=d.fields[k];});
      }catch(e){if(e.fatal)throw e;}
    }
    if(r.type==='inspection')r.dkTried=true;   // app thấy cờ này thì không hỏi lại ngày đăng kiểm
    return r;
  }
  async function save(f,r){
    const row={so_hs:job.so,drive_file_id:f.id,name:f.name,model:job.model,result:r,processed:false,updated_at:new Date().toISOString()};
    const res=await fetchImpl(SUPABASE_URL+'/rest/v1/tpax_ai_seen?on_conflict=so_hs,drive_file_id',{method:'POST',signal:AbortSignal.timeout(15000),
      headers:{...auth,'Content-Type':'application/json',Prefer:'resolution=merge-duplicates,return=minimal'},body:JSON.stringify(row)});
    if(res.status===401)throw fatal('Phiên đăng nhập app đã hết hạn. Mở app rồi bấm đọc lại.');
    if(!res.ok){await res.body?.cancel?.();throw Error('Chưa lưu được kết quả (mã '+res.status+').');}
  }
  return {readOne,save};
}

/* Chạy một lượt đọc. db: Firebase REST của bộ gửi; base: /caseWebPushWindows/<chủ>. notify(job,state) gửi thông báo. */
async function runJob({db,base,job,key,notify=async()=>{},log=()=>{},fetchImpl=fetch,shrinkImpl=shrink,clock=Date.now,par=PAR}){
  const path=base+'/tpaxAi/'+job.id;
  const items={};job.files.forEach((f,i)=>{items[i]={st:'wait',txt:'Chờ đến lượt'};});
  const st={st:'run',done:0,total:job.files.length,read:0,fail:0,msg:'Máy trung gian đang đọc ảnh…',at:clock(),items};
  let lastPut=0,putting=Promise.resolve();
  const put=(force)=>{
    if(!force&&clock()-lastPut<1500)return putting;
    lastPut=clock();st.at=clock();const body=JSON.parse(JSON.stringify(st));
    putting=putting.then(()=>db.raw(path+'/state',{method:'PUT',body})).catch(()=>{});
    return putting;
  };
  const finish=async(extra)=>{
    Object.assign(st,extra);await put(true);
    db.raw(path+'/token',{method:'DELETE'}).catch(()=>{});
    try{await notify(job,st);}catch(_){log('Chưa gửi được thông báo AI đọc xong.');}
    return st;
  };
  if(clock()-job.at>MAX_START||jwtExp(job.token)*1000<clock()+60000){
    return finish({st:'error',msg:'Lượt đọc đã quá hạn (phiên đăng nhập app hết hạn). Mở app rồi bấm đọc lại.'});
  }
  if(!key)return finish({st:'error',msg:'Máy trung gian chưa đọc được khoá CLIProxyAPI (config.yaml của cầu nối Antigravity).'});
  if(!job.files.length)return finish({st:'done',msg:'Không có ảnh cần đọc.'});
  await put(true);
  const reader=makeReader({job,key,fetchImpl,shrinkImpl}),cache=new Map(),retry=[];
  let stop=null,cancelled=false;
  const cancelCheck=async()=>{try{if(await db.raw(path+'/ctl/cancel')===true)cancelled=true;}catch(_){}};
  const one=async(i,last)=>{
    const f=job.files[i],it=items[i];
    if(stop||cancelled)return;
    it.st='read';it.txt=(last?'Thử lại · ':'')+'Đang đọc';put();
    try{
      const r=await reader.readOne(f,cache);
      await reader.save(f,r);cache.delete(f.id);
      st.read++;st.done++;it.st='ok';it.txt=r.type==='cls'?'Đã nhận dạng loại giấy tờ':'Đã đọc';
    }catch(e){
      if(e.fatal){stop=e;it.st='err';it.txt=cut(e.message,150);return;}
      if(!last){it.st='wait';it.txt='Chưa đọc được, sẽ thử lại cuối lượt';retry.push(i);return;}
      cache.delete(f.id);st.fail++;st.done++;it.st='err';it.txt=cut(e.message,150);
    }
    put();
  };
  const pool=async(idx,last)=>{let k=0;await Promise.all(Array.from({length:Math.min(par,idx.length)},async()=>{
    for(;;){if(stop||cancelled)return;const j=k++;if(j>=idx.length)return;await cancelCheck();if(cancelled)return;await one(idx[j],last);}}));};
  await pool(job.files.map((_,i)=>i),false);
  if(!stop&&!cancelled&&retry.length)await pool(retry.splice(0),true);
  if(cancelled){Object.assign(st,{st:'cancel',msg:'Đã huỷ lượt đọc.'});await put(true);db.raw(path+'/token',{method:'DELETE'}).catch(()=>{});return st;}
  if(stop)return finish({st:'error',msg:cut(stop.message,280)});
  return finish({st:'done',msg:'Đọc được '+st.read+'/'+st.total+' ảnh'+(st.fail?', '+st.fail+' ảnh lỗi':'')+'.'});
}

/* Vòng nhận lượt: mỗi 5 giây xem Firebase có lượt mới không.
 * b107: thấy lượt mới là ghi ngay "đã nhận" (kể cả khi đang đọc lượt khác), để app biết bộ đọc nền chạy thật;
 * app không thấy dấu nhận sau ~20 giây thì tự đọc. Lượt báo (app đã tự đọc) gửi thông báo ngay, không phải chờ. Lượt đọc chạy lần lượt. */
function watcher({db,base,notify,notifyPush=async()=>{},log=()=>{},keyLoader=upstreamKey,fetchImpl=fetch,shrinkImpl=shrink,clock=Date.now,every=5000}){
  let busy=false,scanning=false,timer=null,warned=false;const doing=new Set();
  async function tick(){
    if(scanning)return;scanning=true;
    let jobs=[];
    try{
      let list;
      try{list=await db.raw(base+'/tpaxAi',{query:{orderBy:'"$key"',limitToLast:10}});warned=false;}
      catch(e){if(!warned){warned=true;log(/HTTP 401|HTTP 403/.test(e.message)?'Chưa có quyền đọc lượt AI (cần thêm luật tpaxAi vào Firebase Rules).':'Chưa đọc được hàng chờ AI. Sẽ thử lại.');}return;}
      const all=Object.entries(list&&typeof list==='object'?list:{});
      /* b128: lượt đẩy chạy song song với lượt đọc (chỉ chờ Supabase), không giữ chỗ của hàng đọc */
      for(const job of all.map(([id,raw])=>parsePush(id,raw)).filter(j=>j&&pending(j,clock()))){
        if(doing.has(job.id))continue;doing.add(job.id);
        pushJob({db,base,job,notify:notifyPush,log,fetchImpl,clock}).then(st=>log('Lượt đẩy lên TPAX kết thúc: '+st.read+'/'+st.total+' mục.'))
          .catch(()=>log('Chưa theo dõi được lượt đẩy lên TPAX.')).finally(()=>doing.delete(job.id));
      }
      jobs=all.map(([id,raw])=>parseJob(id,raw)).filter(j=>pending(j,clock()));
      for(const job of jobs){
        if(doing.has(job.id))continue;
        if(job.notice){
          doing.add(job.id);
          try{const st=await noticeJob({db,base,job,notify,log,clock});log('Đã nhận lượt báo AI đọc xong (app tự đọc): '+st.read+'/'+st.total+'.');}
          catch(_){log('Chưa xử lý được lượt báo AI đọc xong.');}
          finally{doing.delete(job.id);}
          continue;
        }
        if(!job.state){
          const ack={st:'run',done:0,total:job.files.length,read:0,fail:0,msg:busy?'Máy trung gian đã nhận, đang đọc lượt khác, sẽ đọc ngay sau đó…':'Máy trung gian đã nhận, bắt đầu đọc…',at:clock()};
          try{await db.raw(base+'/tpaxAi/'+job.id+'/state',{method:'PUT',body:ack});job.state=ack;}catch(_){log('Chưa ghi được dấu đã nhận lượt AI.');}
        }
      }
    }catch(_){log('Lượt đọc AI gặp lỗi, sẽ thử lại.');}
    finally{scanning=false;}
    if(busy)return;busy=true;
    try{
      for(const job of jobs){
        if(job.notice||doing.has(job.id))continue;
        doing.add(job.id);
        try{
          log('Máy trung gian bắt đầu đọc '+job.files.length+' ảnh cho một hồ sơ TPAX.');
          const st=await runJob({db,base,job,key:await keyLoader(),notify,log,fetchImpl,shrinkImpl,clock});
          log('Lượt đọc AI kết thúc: '+st.st+' ('+st.read+'/'+st.total+').');
        }finally{doing.delete(job.id);}
      }
    }catch(_){log('Lượt đọc AI gặp lỗi, sẽ thử lại.');}
    finally{busy=false;}
  }
  return {tick,start(){if(!timer){tick();timer=setInterval(tick,every);}},stop(){clearInterval(timer);timer=null;}};
}
module.exports={acked,NOTICE_MODEL,PUSH_MODEL,parsePush,pushJob,pushStatus,PUSH_MAX,parseNotice,noticeJob,parseJob,pending,upstreamKey,runJob,watcher,makeReader,jwtExp,shrink,PS_SHRINK,MAX_START,STALE_RUN,PAR};
