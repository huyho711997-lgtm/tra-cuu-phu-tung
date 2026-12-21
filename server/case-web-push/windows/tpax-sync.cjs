'use strict';
/* Theo dõi tình trạng đồng bộ hồ sơ TPAX (extension trên máy trung gian -> Supabase) và quyết định khi nào báo.
 * Chỉ báo khi CHUYỂN trạng thái: bình thường -> lỗi/dừng, và lỗi/dừng -> bình thường. Không báo lặp mỗi lần kiểm tra.
 * Trạng thái đã báo được lưu ở LocalAppData nên khởi động lại máy hay bộ gửi cũng không báo lại. */
const {readFileSync,writeFileSync,mkdirSync}=require('node:fs');
const {join,dirname}=require('node:path');

// Supabase của app TASCO mobile. Khoá anon là khoá công khai (đã nằm trong mobile.html), không phải khoá quản trị.
const SUPABASE_URL='https://yxwmcpoklxpzlikxojez.supabase.co';
const SUPABASE_ANON='eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6Inl4d21jcG9rbHhwemxpa3hvamV6Iiwicm9sZSI6ImFub24iLCJpYXQiOjE3ODA1Njk0MDEsImV4cCI6MjA5NjE0NTQwMX0.dmyjtDDo_KTlUFyxQgoCGqEt5Bsq2krEEYg2BCyXeFc';

const MIN=60000;
const STALE_MS=30*MIN;      // giống app: quá 30 phút không có lần thành công = máy đồng bộ có thể đang tắt
const ERROR_GRACE_MS=12*MIN; // lỗi 1 lần rồi tự hết (mạng chập chờn) thì không báo; extension chạy mỗi 5 phút
const POLL_MS=3*MIN;

const time=v=>{const t=v?Date.parse(v):NaN;return Number.isFinite(t)?t:0;};
/* Trạng thái từ kết quả tpax_sync_health(): 'ok' | 'error' | 'stale' | '' (chưa có dữ liệu -> không báo gì). */
function classify(h,now=Date.now()){
  if(!h||typeof h!=='object')return '';
  const ok=time(h.last_ok_at),run=time(h.last_run_at);
  if(!ok&&!run)return '';
  if(h.has_error===true&&now-ok>ERROR_GRACE_MS)return 'error';
  if(now-Math.max(ok,h.has_error===true?0:run)>STALE_MS)return 'stale';
  return 'ok';
}
/* prev: trạng thái đã báo gần nhất ('ok' | 'error' | 'stale'). Trả về loại thông báo cần gửi hoặc ''. */
function transition(prev,next){
  if(!next||next===prev)return '';
  if(next==='ok')return prev==='error'||prev==='stale'?'tpax_ok':'';
  // error <-> stale: vẫn là "đang hỏng", không báo thêm.
  if(prev==='error'||prev==='stale')return '';
  return next==='error'?'tpax_error':'tpax_stale';
}
const pad=n=>String(n).padStart(2,'0');
/* "HH:MM dd/mm" theo giờ Việt Nam (UTC+7, không có giờ mùa hè). */
function vnStamp(iso){
  const t=time(iso);if(!t)return '';
  const d=new Date(t+7*3600000);
  return pad(d.getUTCHours())+':'+pad(d.getUTCMinutes())+' '+pad(d.getUTCDate())+'/'+pad(d.getUTCMonth()+1);
}
async function fetchHealth(fetchImpl=fetch){
  const res=await fetchImpl(SUPABASE_URL+'/rest/v1/rpc/tpax_sync_health',{
    method:'POST',redirect:'error',signal:AbortSignal.timeout(15000),
    headers:{apikey:SUPABASE_ANON,Authorization:'Bearer '+SUPABASE_ANON,'Content-Type':'application/json'},body:'{}'
  });
  if(!res.ok){await res.body?.cancel?.();const e=Error('Supabase HTTP '+res.status);e.status=res.status;throw e;}
  return res.json();
}
function stateStore(file){
  return {
    read(){try{const x=JSON.parse(readFileSync(file,'utf8'));return ['ok','error','stale'].includes(x?.state)?x.state:'ok';}catch(_){return 'ok';}},
    write(state){try{mkdirSync(dirname(file),{recursive:true});writeFileSync(file,JSON.stringify({state,at:new Date().toISOString()}));}catch(_){}}
  };
}
const defaultStateFile=()=>join(process.env.LOCALAPPDATA||__dirname,'TASCO-WebPush','tpax-sync-state.json');
/* Vòng theo dõi. notify(kind,since) gửi thông báo; chỉ ghi nhận trạng thái mới khi đã gửi (hoặc không cần gửi). */
function watcher({notify,log=()=>{},store=stateStore(defaultStateFile()),fetchImpl=fetch,clock=Date.now}){
  let warned=false;
  async function check(){
    let h;
    try{h=await fetchHealth(fetchImpl);warned=false;}
    catch(e){
      if(!warned){warned=true;log(e.status===404?'Chưa có hàm tpax_sync_health trên Supabase; chưa theo dõi được đồng bộ TPAX.':'Chưa đọc được tình trạng đồng bộ TPAX. Sẽ thử lại.');}
      return '';
    }
    const next=classify(h,clock()),prev=store.read(),kind=transition(prev,next);
    if(kind){
      await notify(kind,vnStamp(h.last_ok_at));
      log(kind==='tpax_ok'?'Đồng bộ TPAX đã chạy lại, đã báo.':'Đồng bộ TPAX '+(next==='error'?'bị lỗi':'đã dừng')+', đã báo.');
    }
    if(next&&next!==prev)store.write(next); // chỉ tới được đây khi notify không lỗi
    return kind;
  }
  let timer=null;
  return {
    check,
    start(){if(timer)return;const loop=()=>check().catch(()=>log('Không gửi được thông báo đồng bộ TPAX.'));loop();timer=setInterval(loop,POLL_MS);},
    stop(){clearInterval(timer);timer=null;}
  };
}
module.exports={SUPABASE_URL,SUPABASE_ANON,classify,transition,vnStamp,fetchHealth,stateStore,watcher,STALE_MS,ERROR_GRACE_MS,POLL_MS};
