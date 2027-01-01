/* PhoWhisper trên máy trung gian: chép giọng nói tiếng Việt theo từng câu (chữ hiện ngay khi người nói ngừng).
   Đường đi: app → https://<máy>.ts.net:8444/stt (Tailscale) → tools/phowhisper/server.py. Không qua Supabase.
   Máy tắt/chưa cài: ready() trả false, nơi gọi tự dùng cách cũ. */
(function(root,make){
  const api=make(root);
  if(typeof module==='object'&&module.exports)module.exports=api;else root.TascoPho=api;
})(typeof self!=='undefined'?self:globalThis,function(root){
  'use strict';
  const PORT=8444,OK_TTL=300000,BAD_TTL=30000;
  const PROMPT='Giám định, bồi thường bảo hiểm xe cơ giới: hồ sơ, báo giá, kho giá, khấu hao, giảm giá, gara, cản trước, cản sau, đèn pha, đèn hậu, lưới tản nhiệt, ba đờ sốc, két nước, gương chiếu hậu, Toyota, Hyundai, Kia, Honda, Mazda, VinFast, Ford.';
  // Câu "ma" của Whisper khi gặp tiếng ồn (máy chủ cũng lọc; lọc thêm ở đây phòng máy chủ bản cũ).
  const HALLU=/(subscribe|đăng\s*ký\s*(kênh|cho\s*kênh)|cảm\s*ơn\s*các\s*bạn\s*đã\s*(theo\s*dõi|xem|lắng\s*nghe)|hãy\s*like|ghiền\s*mì\s*gõ|vietsub)/i;

  /* Địa chỉ dịch vụ: ưu tiên địa chỉ tự đặt (localStorage 'tasco.phowhisper'), không thì cùng máy Tailscale với Antigravity, cổng 8444. */
  function baseFor(agyBase,override){
    const o=String(override||'').trim().replace(/\/+$/,'');
    if(o){try{const u=new URL(o);if(u.protocol==='https:'&&!u.username&&!u.password&&!u.search)return u.origin;}catch(_){}return '';}
    try{const u=new URL(String(agyBase||''));if(u.protocol==='https:'&&/\.ts\.net$/i.test(u.hostname))return 'https://'+u.hostname+':'+PORT;}catch(_){}
    return '';
  }
  function storedOverride(){try{return root.localStorage?.getItem('tasco.phowhisper')||'';}catch(_){return '';}}

  let probe={base:'',at:0,ok:false,info:null},inflight=null;
  /* Máy trung gian có PhoWhisper sẵn sàng không. Nhớ 5 phút nếu có; nếu không thì nhớ 30 giây,
     riêng lúc bấm micro (opt.retryBad) luôn hỏi lại vì Tailscale trên iPhone hay "ngủ", lần đầu đánh thức có thể mất vài giây. */
  async function ready(base,opt={}){
    const now=(opt.now||Date.now)(),f=opt.fetch||root.fetch;
    if(!base||typeof f!=='function')return false;
    if(!opt.force&&probe.base===base&&now-probe.at<(probe.ok?OK_TTL:(opt.retryBad?0:BAD_TTL)))return probe.ok;
    if(inflight&&inflight.base===base)return inflight.p;
    const p=(async()=>{
      let ok=false,info=null;
      try{
        const signal=typeof AbortSignal!=='undefined'&&AbortSignal.timeout?AbortSignal.timeout(opt.timeout||6000):undefined;
        const r=await f(base+'/health',{cache:'no-store',signal});
        info=r&&r.ok?await r.json():null;ok=!!(info&&info.ok&&info.service==='phowhisper');
      }catch(_){ok=false;}
      probe={base,at:(opt.now||Date.now)(),ok,info};
      return ok;
    })();
    inflight={base,p};
    try{return await p;}finally{if(inflight&&inflight.p===p)inflight=null;}
  }
  const info=()=>probe.ok?probe.info:null;
  function forget(){probe={base:'',at:0,ok:false,info:null};inflight=null;}

  function tidy(t){
    const s=String(t||'').replace(/\s+/g,' ').trim();
    return !s||HALLU.test(s)?'':s;
  }
  /* Nối câu mới vào đoạn đã có: viết hoa đầu đoạn và sau dấu kết câu; dấu phẩy/chấm dính liền chữ trước. */
  function join(prev,add){
    const a=String(prev||'').replace(/\s+$/,''),b=tidy(add);
    if(!b)return a;
    const up=!a||/[.?!…]$/.test(a);
    const bb=up?b.charAt(0).toLocaleUpperCase('vi')+b.slice(1):b;
    if(!a)return bb;
    return /^[,.;:?!…)]/.test(bb)?a+bb:a+' '+bb;
  }

  async function stt(blob,opt){
    const f=opt.fetch||root.fetch,prompt=String(opt.prompt==null?PROMPT:opt.prompt).slice(0,300);
    const signals=[opt.signal].filter(Boolean);
    if(typeof AbortSignal!=='undefined'&&AbortSignal.timeout)signals.push(AbortSignal.timeout(opt.timeout||20000));
    const signal=signals.length>1&&AbortSignal.any?AbortSignal.any(signals):signals[0];
    const r=await f(opt.base+'/stt?prompt='+encodeURIComponent(prompt),{method:'POST',signal,headers:{'Content-Type':(blob&&blob.type)||'application/octet-stream'},body:blob});
    let data=null;try{data=await r.json();}catch(_){}
    if(!r.ok)throw new Error((data&&data.error)||('Máy trung gian trả lỗi '+r.status));
    return {text:tidy(data&&data.text),ms:Number(data&&data.ms)||0};
  }

  /* Cắt câu theo chỗ ngừng nói: đo ồn nền nửa giây đầu → ngưỡng; nói ≥0,5 giây rồi im ~0,9 giây thì cắt.
     iPhone đôi khi không đo được âm lượng (AudioContext 'suspended' hoặc toàn số 0) → cắt theo thời gian (blind). */
  function makeCutter(o={}){
    const pauseMs=o.pauseMs||900,minSpeech=o.minSpeechMs||500,maxMs=o.maxMs||14000,blindMs=o.blindMs||6000,tick=o.tickMs||60;
    const floor=[];let thr=0,maxRms=0,blind=!!o.blind,segT0=0,speech=0,lastVoice=0;
    return {
      get blind(){return blind;},get threshold(){return thr;},
      start(now){segT0=now;speech=0;lastVoice=now;},
      step({now,rms,elapsed,running=true}){
        if(rms>maxRms)maxRms=rms;
        if(!blind&&elapsed>1200&&!running)blind=true;
        if(!blind&&elapsed>2000&&maxRms<0.0005)blind=true;
        if(elapsed<500)floor.push(rms);
        else if(!thr){floor.sort((a,b)=>a-b);thr=Math.min(0.06,Math.max(0.018,(floor[floor.length>>2]||0)*2.5+0.01));}
        const speaking=!blind&&thr>0&&rms>thr;
        if(speaking){speech+=tick;lastVoice=now;}
        const age=now-segT0;
        const cut=blind?age>=blindMs:(speech>=minSpeech&&now-lastVoice>=pauseMs)||(age>=maxMs&&speech>=300);
        return {cut,speaking,keep:blind||speech>=300};
      }
    };
  }

  /* Phiên nghe: tự cắt câu, gửi lần lượt lên PhoWhisper, báo chữ qua onText. stop() → chữ hoàn chỉnh; cancel() → bỏ hết. */
  function live(opt){
    const {stream,base}=opt,MR=opt.MediaRecorder||root.MediaRecorder;
    const mime=['audio/mp4','audio/webm;codecs=opus','audio/webm','audio/ogg'].find(t=>MR.isTypeSupported&&MR.isTypeSupported(t))||'';
    const ctl=new AbortController(),texts=[],t0=Date.now(),cutter=makeCutter();
    let seg=null,pending=0,queue=Promise.resolve(),timer=0,stopping=false,dead=false,ctx=opt.ctx||null,an=null,buf=null,firstErr=null,lastMs=0;
    const emit=fresh=>{if(dead)return;let s='';texts.forEach(t=>{s=join(s,t);});opt.onText&&opt.onText(s,{fresh,pending,ms:lastMs});};
    const submit=blob=>{
      const idx=texts.length;texts.push('');pending++;opt.onPend&&opt.onPend(pending);
      queue=queue.then(()=>dead?null:stt(blob,{base,signal:ctl.signal,prompt:opt.prompt,fetch:opt.fetch}).then(r=>{texts[idx]=r.text;lastMs=r.ms;}).catch(e=>{if(!dead&&!firstErr)firstErr=e;}))
        .finally(()=>{pending--;opt.onPend&&opt.onPend(pending);emit(idx);});
    };
    const startRec=()=>{const mr=mime?new MR(stream,{mimeType:mime}):new MR(stream),sg={mr,chunks:[]};mr.ondataavailable=e=>{if(e.data&&e.data.size)sg.chunks.push(e.data);};mr.start();cutter.start(Date.now());return sg;};
    // Mở bộ ghi mới trước rồi mới dừng bộ cũ: không mất đầu câu kế tiếp.
    const cut=(old,last,keep)=>{
      const next=last?null:startRec();
      const done=new Promise(res=>{old.mr.onstop=()=>{try{if(keep&&!dead){const b=new Blob(old.chunks,{type:old.mr.mimeType||mime||'audio/mp4'});if(b.size>=800)submit(b);}}finally{res();}};});
      try{old.mr.stop();}catch(_){}
      return {next,done};
    };
    try{
      if(!ctx){const AC=root.AudioContext||root.webkitAudioContext;ctx=new AC();}
      if(ctx.state==='suspended')ctx.resume().catch(()=>{});
      an=ctx.createAnalyser();an.fftSize=1024;ctx.createMediaStreamSource(stream).connect(an);buf=new Uint8Array(an.fftSize);
    }catch(_){an=null;}
    seg=startRec();
    let lastKeep=false;
    timer=setInterval(()=>{
      if(dead||stopping)return;
      const now=Date.now();let rms=0;
      if(an){an.getByteTimeDomainData(buf);let s=0;for(let i=0;i<buf.length;i++){const x=(buf[i]-128)/128;s+=x*x;}rms=Math.sqrt(s/buf.length);}
      if(an&&ctx&&ctx.state==='suspended'&&now-t0>400){try{ctx.resume();}catch(_){}}
      opt.onLevel&&opt.onLevel(Math.min(1,rms*5));
      const r=cutter.step({now,rms,elapsed:now-t0,running:!!an&&(!ctx||ctx.state==='running')});
      lastKeep=r.keep;
      if(r.cut){const c=cut(seg,false,r.keep);seg=c.next;}
    },60);
    async function stop(){
      if(stopping||dead)return '';stopping=true;clearInterval(timer);
      const c=cut(seg,true,true);seg=null;await c.done;await queue;
      const out=texts.reduce((s,t)=>join(s,t),'');
      cleanup();
      if(!out&&firstErr)throw firstErr;
      return out;
    }
    function cleanup(){clearInterval(timer);try{if(seg&&seg.mr.state!=='inactive')seg.mr.stop();}catch(_){}try{stream.getTracks().forEach(t=>t.stop());}catch(_){}try{if(!opt.ctx&&ctx&&ctx.state!=='closed')ctx.close();}catch(_){}}
    function cancel(){if(dead)return;dead=true;ctl.abort();cleanup();}
    return {stop,cancel,get pending(){return pending;},get blind(){return cutter.blind;}};
  }

  return {PORT,PROMPT,baseFor,storedOverride,ready,info,forget,tidy,join,stt,makeCutter,live};
});
