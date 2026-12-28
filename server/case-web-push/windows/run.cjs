'use strict';
const {spawnSync}=require('node:child_process');
const {setTimeout:sleep}=require('node:timers/promises');
const {join}=require('node:path');
const {readFileSync}=require('node:fs');
const {createHmac,webcrypto}=require('node:crypto');
const caseNotice=require('../../../tasco-case-notice.js');
const handoff=require('../../../tasco-notice-handoff.js');
const inbox=require('./inbox.cjs');
const notifyPrefs=require('../../../tasco-notice-preferences.js');
const {allPhotos,ocrStamp,extraEvents}=require('./extra-events.cjs');
const push=require('web-push');
const {safeKey,changeTracker,parseFrame,eligible}=require('./core.cjs');
const tpaxSync=require('./tpax-sync.cjs');
const tpaxPasc=require('./tpax-pasc.cjs');
const tpaxAi=require('./tpax-ai-worker.cjs');
const {point,bytes}=require('../core');
const KEY='AIzaSyCZoQ3_YFxGLPb7eRJ6Ming0mghMUafSKI'; // Existing public Firebase web config. Not an admin credential.
const ROOT='https://doi-chieu-gara-default-rtdb.asia-southeast1.firebasedatabase.app';
const HTTP_ERROR='Yêu cầu Firebase không thành công';
const log=s=>console.log(new Date().toISOString(),s);
const date=()=>Date.now();
const hasFlag=f=>process.argv.includes(f);
function makeKeys(){process.stdout.write(JSON.stringify(push.generateVAPIDKeys()));}
function readLocal(){
 if(process.platform!=='win32')throw Error('Cần Windows để mở cấu hình thiết bị.');
 const res=spawnSync('powershell.exe',['-NoProfile','-NonInteractive','-ExecutionPolicy','Bypass','-File',join(__dirname,'setup.ps1'),'-Read'],{encoding:'utf8',windowsHide:true,timeout:15000});
 if(res.status!==0)throw Error('Chưa có cấu hình trên tài khoản Windows này. Chạy setup.ps1 trước.');
 const cfg=JSON.parse(res.stdout.replace(/^\uFEFF/,''));
 if(cfg.useOcr===true){
   if(!/^[A-Za-z0-9_-]{1,128}$/.test(cfg.senderUid||'')||!/^[A-Za-z0-9_-]{1,128}$/.test(cfg.recipientUid||'')||
      cfg.senderUid===cfg.recipientUid)throw Error('Cấu hình không hợp lệ.');
   // Read only the existing OCR Firebase credentials, on the same Windows account.
   // Never copy them to the TASCO config or print them.
   const input=join(process.env.LOCALAPPDATA,'codex-antigravity-bridge','local-settings.json');
   const saved=JSON.parse(readFileSync(input,'utf8').replace(/^\uFEFF/,'')).ocrWorker;
   cfg.email=saved?.email?.trim();
   cfg.password=saved?.password;
 }
 if(typeof cfg.email!=='string'||!cfg.email.includes('@')||typeof cfg.password!=='string'||!cfg.password||
    !point(cfg.publicKey)||!bytes(cfg.privateKey,32))throw Error('Cấu hình không hợp lệ.');
 return cfg;
}
function firebase(cfg){
 let uid='',token='',refresh='',expiry=0;
 async function auth(){
   if(token&&expiry>date()+120000)return {uid,token};
   const res=await fetch(refresh?'https://securetoken.googleapis.com/v1/token?key='+KEY:
     'https://identitytoolkit.googleapis.com/v1/accounts:signInWithPassword?key='+KEY,{
     method:'POST',redirect:'error',signal:AbortSignal.timeout(15000),
     headers:{'Content-Type':refresh?'application/x-www-form-urlencoded':'application/json'},
     body:refresh?new URLSearchParams({grant_type:'refresh_token',refresh_token:refresh}):
       JSON.stringify({email:cfg.email,password:cfg.password,returnSecureToken:true})
   });
   if(!res.ok){refresh='';throw Error('Không xác thực được tài khoản Firebase (HTTP '+res.status+').');}
   const x=await res.json(),next=x.localId||x.user_id;
   if(!safeKey(next)||uid&&uid!==next)throw Error('Firebase trả về tài khoản ngoài dự kiến.');
   uid=next;token=x.idToken||x.id_token;refresh=x.refreshToken||x.refresh_token;
   expiry=date()+Number(x.expiresIn||x.expires_in)*1000;
   if(!token||!refresh||!Number.isFinite(expiry))throw Error('Không tạo được phiên Firebase.');
   return {uid,token};
 }
 async function raw(path,{query={},method='GET',body,stream=false}={}){
   const {token:access}=await auth();
   if(!access)throw Error('Thiếu phiên Firebase.');
   const u=new URL(ROOT+path+'.json');
   for(const [k,v] of Object.entries(query))u.searchParams.set(k,v);
   u.searchParams.set('auth',access);
   // Firebase REST streaming can redirect to a Firebase-owned regional host.
   const follow=async(url)=>{
     let r=await fetch(url,{
       method,redirect:'manual',headers:stream?{Accept:'text/event-stream'}:{'Content-Type':'application/json'},
       ...(body===undefined?{}:{body:JSON.stringify(body)}),
       signal:AbortSignal.timeout(stream?50*60000:15000)
     });
     if(stream&&r.status===307){
       const next=new URL(r.headers.get('location'),url);
       if(next.protocol!=='https:'||next.port||next.username||next.password||
          !/^(?:[a-z0-9-]+\.)+(?:firebaseio\.com|firebasedatabase\.app)$/.test(next.hostname))throw Error('Chuyển hướng Firebase ngoài dự kiến.');
       await r.body?.cancel();r=await fetch(next,{headers:{Accept:'text/event-stream'},redirect:'error',signal:AbortSignal.timeout(50*60000)});
     }
     return r;
   };
   const res=await follow(u);
   if(!res.ok){await res.body?.cancel();throw Error(HTTP_ERROR+' (HTTP '+res.status+').');}
   return stream?res:res.json();
 }
 return {auth,raw};
}
async function run(){
 const cfg=readLocal(),db=firebase(cfg),{uid:senderUid}=await db.auth();
 if(cfg.useOcr&&senderUid!==cfg.senderUid)throw Error('Firebase trả về tài khoản ngoài dự kiến.');
 const uid=cfg.useOcr?cfg.recipientUid:senderUid;
 const base='/caseWebPushWindows/'+encodeURIComponent(uid);
 const control=base+'/config';
 const sendOpts={vapidDetails:{subject:'mailto:'+cfg.email,publicKey:cfg.publicKey,privateKey:cfg.privateKey},TTL:300,urgency:'normal',timeout:5000};
 if(hasFlag('--disable')){
   await db.raw(cfg.useOcr?control:base,{method:'DELETE'});
   log(cfg.useOcr?'Đã gỡ cấu hình nhận; chủ thiết bị có thể tự gỡ đăng ký.':'Đã gỡ cấu hình và mọi đăng ký của tài khoản thử.');return;
 }
 if(hasFlag('--test')||hasFlag('--test-tpax')||hasFlag('--test-tpax-ai')){
   // --test-tpax: mẫu "Đồng bộ TPAX bị lỗi" (dữ liệu giả, không đọc hồ sơ) để xem trên màn hình khoá.
   const sample=hasFlag('--test-tpax')?caseNotice.payload('tpax_error','','','',tpaxSync.vnStamp(new Date().toISOString())):hasFlag('--test-tpax-ai')?caseNotice.payload('tpax_ai','51K12345',String(Date.now())+'_'+'0'.repeat(16),{read:5,total:6,fail:1}):caseNotice.payload('demo','51K12345','Gara An Phú');
   const devices=eligible(await db.raw(base+'/devices',{query:{orderBy:'"$key"',limitToLast:20}}));
   if(!devices.length)throw Error('Chưa có iPhone đăng ký. Bật chuông trên TASCO web trước.');
   let ok=0;
   for(const d of devices)try{await push.sendNotification(d.sub,JSON.stringify(sample),sendOpts);ok++;}catch(_){}
   if(!ok)throw Error('Dịch vụ Push không nhận được thông báo thử. Kiểm tra mạng/quyền rồi thử lại.');
   log('Dịch vụ Push đã nhận thông báo thử cho '+ok+' thiết bị.');return;
 }
 let delay=3000,publish=0,connected=false;
 const heartbeat=async()=>{
   if(!connected||date()-publish<60000)return;
   publish=date();await db.raw(control,{method:'PUT',body:{publicKey:cfg.publicKey,heartbeat:{'.sv':'timestamp'}}});
 };
 await db.raw(control); // fail before tracking if scoped rules not installed
 if(hasFlag('--check')){
   await Promise.all([db.raw(base+'/devices',{query:{shallow:true}}),db.raw(base+'/preferences')]);
   log('Đã xác thực bộ gửi và quyền đọc đăng ký. Chưa gửi thông báo.');
   try{const h=await tpaxSync.fetchHealth();log('Đọc được tình trạng đồng bộ TPAX: '+(tpaxSync.classify(h)||'chưa có dữ liệu')+'.');}
   catch(e){log(e.status===404?'Chưa có hàm tpax_sync_health trên Supabase (chạy migration 20261221090000).':'Chưa đọc được tình trạng đồng bộ TPAX.');}
   try{await db.raw(base+'/tpaxAi',{query:{shallow:true}});log('Đọc được hàng chờ AI đọc hồ sơ TPAX.');}
   catch(_){log('Chưa đọc được hàng chờ AI (cần thêm luật tpaxAi vào Firebase Rules, xem docs/tpax-ai-nen.md).');}
   log((await tpaxAi.upstreamKey())?'Đọc được khoá CLIProxyAPI cho AI đọc nền.':'Chưa đọc được khoá CLIProxyAPI (config.yaml của cầu nối Antigravity).');
   return;
 }
 log('TASCO Web Push đã xác thực. Chờ kết nối theo dõi hồ sơ, không thay đổi OCR.');
 /* Đồng bộ TPAX: chạy song song, độc lập với luồng theo dõi hồ sơ. Không gắn hồ sơ nào nên dùng một mã tham chiếu cố định. */
 const tpaxRef=createHmac('sha256',cfg.privateKey).update('tpax-sync').digest('hex').slice(0,32);
 tpaxSync.watcher({log,notify:async(kind,since)=>{
   const data=caseNotice.payload(kind,'','','',since);
   try{await inbox.record(db,uid,data,tpaxRef);}catch(_){log('Chưa lưu được lịch sử thông báo đồng bộ TPAX.');}
   const picked=eligible(await db.raw(base+'/devices',{query:{orderBy:'"$key"',limitToLast:20}}));
   for(const d of picked){
     try{await push.sendNotification(d.sub,JSON.stringify(data),{...sendOpts,TTL:3600});}
     catch(e){if(e.statusCode!==404&&e.statusCode!==410)log('Dịch vụ Push chưa nhận thông báo đồng bộ TPAX.');}
   }
 }}).start();
 // PASC: nhận dữ liệu tối thiểu sau lần đồng bộ thành công, cùng bộ gửi đã xác thực.
 tpaxPasc.start({log,notify:async p=>{
   const ref=await handoff.reference(uid,p.so,webcrypto);
   const group=createHmac('sha256',cfg.privateKey).update('pasc:'+p.so+':'+p.at).digest('hex').slice(0,24);
   const data=caseNotice.payload('tpax_pasc',p.plate,p.garage,group,p.x);
   const devices=eligible(await db.raw(base+'/devices',{query:{orderBy:'"$key"',limitToLast:20}}));
   const freshDevices=[];
   for(const d of devices){const fresh=eligible({[d.id]:await db.raw(base+'/devices/'+d.id)})[0];if(fresh&&fresh.at===d.at&&fresh.sub.endpoint===d.sub.endpoint)freshDevices.push(fresh);}
   // Firebase history trước, để mở lại trong chuông nếu thiết bị không có push.
   try{await inbox.record(db,uid,data,ref);}catch(_){log('Chưa lưu được lịch sử thông báo PASC.');}
   for(const fresh of freshDevices){
     try{await push.sendNotification(fresh.sub,JSON.stringify({...caseNotice.pascPush(data),noticeRef:ref}),{...sendOpts,TTL:1800});log('Đã gửi thông báo hồ sơ mới chờ duyệt PASC.');}
     catch(e){if(e.statusCode!==404&&e.statusCode!==410)log('Dịch vụ Push chưa nhận thông báo PASC.');}
   }
 }});
 /* AI đọc hồ sơ TPAX chạy nền trên máy này: app giao lượt rồi có thể thoát; đọc xong gửi thông báo (bấm vào mở đúng hồ sơ). */
 try{require('./ai-usage.cjs').watcher({db,base,log}).start();}catch(_){log('Chưa bật được phần hạn mức AI.');}
 tpaxAi.watcher({db,base,log,notifyPush:async(job,n)=>{
   /* b128: đẩy hồ sơ giám định từ xa lên TPAX xong (app đã giao lệnh rồi thoát) */
   const data=caseNotice.payload('tpax_push',job.plate,job.id,n);
   if(!data)return;
   const ref=createHmac('sha256',cfg.privateKey).update('tpax-push:'+job.id).digest('hex').slice(0,32);
   try{await inbox.record(db,uid,data,ref);}catch(_){log('Chưa lưu được lịch sử thông báo đẩy lên TPAX.');}
   const picked=eligible(await db.raw(base+'/devices',{query:{orderBy:'"$key"',limitToLast:20}}));
   for(const d of picked){
     try{await push.sendNotification(d.sub,JSON.stringify(data),{...sendOpts,TTL:3600});log('Đã gửi thông báo đẩy lên TPAX xong.');}
     catch(e){if(e.statusCode!==404&&e.statusCode!==410)log('Dịch vụ Push chưa nhận thông báo đẩy lên TPAX.');}
   }
 },notify:async(job,st)=>{
   const data=caseNotice.payload('tpax_ai',job.plate,job.id,{read:st.read,total:st.total,fail:st.fail,err:st.st==='error'});
   if(!data)return;
   const ref=createHmac('sha256',cfg.privateKey).update('tpax-ai:'+job.id).digest('hex').slice(0,32);
   try{await inbox.record(db,uid,{...data,so:job.so},ref);}catch(_){log('Chưa lưu được lịch sử thông báo AI đọc xong.');}
   const picked=eligible(await db.raw(base+'/devices',{query:{orderBy:'"$key"',limitToLast:20}}));
   for(const d of picked){
     try{await push.sendNotification(d.sub,JSON.stringify(data),{...sendOpts,TTL:3600});log('Đã gửi thông báo AI đọc xong hồ sơ TPAX.');}
     catch(e){if(e.statusCode!==404&&e.statusCode!==410)log('Dịch vụ Push chưa nhận thông báo AI đọc xong.');}
   }
 }}).start();
 while(true){
   let tick=null;
   try{
     const resp=await db.raw('/cases',{stream:true,query:{orderBy:'"nguoiTao/uid"',equalTo:JSON.stringify(uid),limitToLast:60}});
     const reader=resp.body.getReader(), dec=new TextDecoder(),track=changeTracker(uid),extra=extraEvents(uid);
     let buffer='',baseline=false,events=Promise.resolve(),queued=0;
     try{
       while(true){
         const {done,value}=await reader.read();if(done)break;
         buffer+=dec.decode(value,{stream:true});
         if(buffer.length>12*1024*1024)throw Error('Gói dữ liệu vượt giới hạn.');
         let sep;
         while((sep=/\r?\n\r?\n/.exec(buffer))){
           const frame=parseFrame(buffer.slice(0,sep.index));buffer=buffer.slice(sep.index+sep[0].length);
           if(!frame)continue;
           if(['cancel','auth_revoked'].includes(frame.type))throw Error('Firebase đã ngắt quyền theo dõi.');
           const transitions=track(frame.type,frame.data).concat(extra.hints(frame.type,frame.data));
           if(!baseline&&frame.type==='put'&&frame.data?.path==='/'){
             baseline=true;connected=true;publish=0;delay=3000;
             await heartbeat();log('Đang theo dõi trạng thái trực tiếp.');
             tick=setInterval(()=>heartbeat().catch(()=>{}),30000);
           }
           for(const change of transitions){
             if(queued>=20)continue;
             queued++;
             events=events.then(async()=>{
               const path='/cases/'+encodeURIComponent(change.id);
               const owner=await db.raw(path+'/nguoiTao/uid');
               if(owner!==uid)return;
               const prefs=notifyPrefs.normalize(await db.raw(base+'/preferences'));
               if(change.notice==='photos'){
                 const complete=allPhotos(await db.raw(path+'/hangMucYeuCauAnh'));
                 if(!extra.observe(change.id,'photos',complete)||!prefs.photos)return;
               }else if(change.notice==='ocr'){
                 const [at,sig]=await Promise.all([db.raw(path+'/thongTinGiayTo/at'),db.raw(path+'/thongTinGiayTo/sig')]);
                 if(!extra.observe(change.id,'ocr',ocrStamp(at,sig))||!prefs.ocr)return;
               }else{
                 if(!prefs[change.notice])return;
                 const status=await db.raw(path+'/trangThai');
                 if(status!==change.next)return;
               }
               // Only these two fields are read for the preview, after verifying ownership.
               const [plate,garage]=await Promise.all([
                 db.raw(path+'/bienSo').catch(()=>null),db.raw(path+'/tenGara').catch(()=>null)
               ]);
               // Unique case group without sending any case ID or case link to a device.
               const group=createHmac('sha256',cfg.privateKey).update(change.id+(change.notice==='ocr'||change.notice==='photos'?':'+change.notice:'')).digest('hex').slice(0,24);
               const noticeRef=await handoff.reference(uid,change.id,webcrypto);
               const data=caseNotice.payload(change.notice,plate,garage,group);
               // History is written once per observed event, even if this account has no push device.
               // A history permission/network failure never suppresses an otherwise valid push.
               try{await inbox.record(db,uid,data,noticeRef);}catch(_){log('Chưa lưu được lịch sử thông báo.');}
               const picked=eligible(await db.raw(base+'/devices',{query:{orderBy:'"$key"',limitToLast:20}}));
               if(!picked.length)return;
               const message=JSON.stringify({...data,noticeRef});
               for(const d of picked){
                 const fresh=eligible({[d.id]:await db.raw(base+'/devices/'+d.id)})[0];
                 if(!fresh||fresh.at!==d.at||fresh.sub.endpoint!==d.sub.endpoint)continue;
                 try{await push.sendNotification(fresh.sub,message,sendOpts);log('Đã gửi một thông báo hồ sơ.');}
                 catch(e){if(e.statusCode!==404&&e.statusCode!==410)log('Dịch vụ Push chưa nhận một thông báo.');}
               }
             }).catch(()=>log('Không gửi được một thay đổi; kiểm tra kết nối/quyền.')).finally(()=>queued--);
           }
         }
       }
     }finally{await reader.cancel().catch(()=>{});await events;}
   }catch(_){log('Mất kết nối theo dõi. Sẽ kết nối lại.');}
   finally{connected=false;clearInterval(tick);}
   await sleep(delay);delay=Math.min(delay*2,60000);
 }
}
if(require.main===module){
 if(hasFlag('--generate-keys'))makeKeys();
 else run().catch(e=>{
   const m=e.message||'';
   console.error(/^(Cần Windows|Chưa có (cấu hình|iPhone)|Cấu hình không hợp lệ|Không xác thực được|Không tạo được|Firebase trả về|Yêu cầu Firebase|Dịch vụ Push)/.test(m)?
     m.replace(/https?:\/\/\S+/g,'[đã ẩn]'):'Không khởi động được bộ gửi. Kiểm tra cấu hình cục bộ và quyền Firebase.');
   process.exitCode=1;
 });

}
