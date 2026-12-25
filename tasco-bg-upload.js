/* b239: tải nền trên app iPhone (vỏ TascoApp/4 trở lên). Giao tệp cho native/ios/App/App/TascoBgUploader.swift;
   từ lúc giao xong, iOS tự tải kể cả khi thoát app. Trên web hoặc app cũ thì ok() = false và app tải như trước. */
(function(root){'use strict';
  const NAME='TascoBgUpload',STEP=1.5*1024*1024;
  const cap=()=>root.Capacitor;
  const vo=()=>+((root.navigator?.userAgent||'').match(/TascoApp\/(\d+)/)||[])[1]||0;
  const native=()=>{try{return !!cap()?.isNativePlatform?.();}catch(_){return false;}};
  let ready=null;
  /* Hàm không có trong vỏ app thì iOS không trả lời, nên luôn có hạn chờ */
  function ask(method,args={},ms=20000){
    const c=cap(),p=c?.Plugins?.[NAME];
    let t;const stop=new Promise((_,n)=>{t=setTimeout(()=>n(Error('iPhone chưa trả lời. Thử lại sau.')),ms);});
    return Promise.race([Promise.resolve().then(()=>p&&p[method]?p[method](args):c.nativePromise(NAME,method,args)),stop]).finally(()=>clearTimeout(t));
  }
  /* Chỉ hỏi một lần; hỏng thì lần sau hỏi lại */
  function ok(){
    if(!native()||vo()<4)return Promise.resolve(false);
    if(!ready)ready=ask('info',{},4000).then(r=>Number(r?.version)>=1).catch(()=>{ready=null;return false;});
    return ready;
  }
  const b64=blob=>new Promise((r,n)=>{const f=new FileReader();f.onload=()=>r(String(f.result).split(',')[1]||'');f.onerror=()=>n(Error('Không đọc được ảnh'));f.readAsDataURL(blob);});
  const id=()=>root.crypto?.randomUUID?.()||'t'+Date.now().toString(36)+'-'+Math.random().toString(36).slice(2,12);
  /* Trả mã tệp trong máy. Tệp lớn (PDF) chuyển từng khúc để không dồn bộ nhớ. */
  async function send(blob,o){
    const k=id();
    for(let at=0;at<blob.size;at+=STEP)await ask('write',{id:k,first:at===0,data:await b64(blob.slice(at,at+STEP))},30000);
    await ask('add',{id:k,job:String(o.job),uid:o.uid,so:o.so,cat:o.cat,name:o.name,mime:o.mime,size:blob.size,url:o.url,ticket:o.ticket});
    return k;
  }
  root.TascoBgUpload={ok,send,old:()=>native()&&vo()<4,
    list:async uid=>(await ask('list',{uid}))?.items||[],
    renew:(k,url,ticket)=>ask('renew',{id:k,url,ticket}),
    remove:ids=>ids.length?ask('remove',{ids}):Promise.resolve(),
    hold:on=>ask('hold',{on:!!on}).catch(()=>{})};
})(typeof window==='undefined'?globalThis:window);
