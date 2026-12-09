/* Web push opens a tiny choice sheet. The native app receives only this one route. */
(function(){
  'use strict';
  const H=window.TascoNoticeHandoff;
  if(!H)return;
  const native=!!(window.TASCO_NATIVE||window.Capacitor?.isNativePlatform?.());
  const onIOS=/iPhone|iPad|iPod/.test(navigator.userAgent)||(navigator.platform==='MacIntel'&&navigator.maxTouchPoints>1);
  let pending=null,queued=null,sheet=null,waiting=false;
  const blocked=()=>document.hidden||document.documentElement.matches('.tasco-locked,.tasco-cover,.tasco-boot-pending');
  function pump(){
    if(blocked()||!pending||!window.TascoAppShell?.page||window.TascoAppShell.page==='login'||typeof window.updateView!=='function')return;
    const request=pending; pending=null;
    queued=request.ref?request:null;
    window.updateView('remote');
    if(window.TascoAppShell.page!=='remote')queued=null;
  }
  function proceed(ref){
    pending={ref:H.ref(ref)};
    pump();
  }
  function show(ref){
    if(blocked()||!document.body){waiting={ref};return;}
    waiting=false;
    if(native||!onIOS||typeof HTMLDialogElement==='undefined'){proceed(ref);return;}
    if(sheet?.open)sheet.close();
    sheet=document.createElement('dialog');const d=sheet;
    d.className='tn-handoff';
    d.setAttribute('aria-labelledby','tnHandoffTitle');
    d.innerHTML='<div class="tn-handoff-head"><div class="tn-handoff-brand"><img src="icons/icon-180.png?v=tasco-notice" width="44" height="44" alt=""><span><strong>TASCO DLK</strong><small>Giám định từ xa</small></span></div><button type="button" data-close aria-label="Đóng"><svg width="19" height="19" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" aria-hidden="true"><path d="m6 6 12 12M18 6 6 18"/></svg></button></div><div class="tn-handoff-copy"><h2 id="tnHandoffTitle">Mở hồ sơ giám định</h2><p>Mở bằng ứng dụng TASCO đã cài hoặc xem ngay trên web.</p></div><div class="tn-handoff-actions"><a data-open>Mở trong TASCO <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M5 12h14m-6-6 6 6-6 6"/></svg></a><button type="button" data-web>Tiếp tục trên web</button></div>';
    d.querySelector('[data-open]').href=H.url(ref);
    d.querySelector('[data-web]').addEventListener('click',()=>{d.close();proceed(ref);});
    d.querySelector('[data-close]').addEventListener('click',()=>d.close());
    d.addEventListener('close',()=>{d.remove();if(sheet===d)sheet=null;});
    document.body.appendChild(d);
    d.showModal();
  }
  function readPage(){
    if(native)return;
    const u=new URL(location.href);
    if(u.searchParams.get('case-notice')!=='1')return;
    const ref=H.ref(u.searchParams.get('notice-ref'));
    u.searchParams.delete('case-notice');u.searchParams.delete('notice-ref');
    history.replaceState(history.state,'',u);
    show(ref);
  }
  function onReady(){
    if(waiting&&!blocked())show(waiting.ref);
    pump();
    if(window.TascoAppShell?.page==='remote')window.dispatchEvent(new Event('tasco:resume-notice'));
  }
  window.TascoNoticeOpen={
    openHistory:ref=>{if(H.ref(ref))proceed(ref);},
    peek:()=>queued,
    done:request=>{if(request!==queued)return false;queued=null;return true;}
  };
  new MutationObserver(onReady).observe(document.documentElement,{attributes:true,attributeFilter:['class']});
  window.addEventListener('tasco:case-web-push-session',onReady);
  window.addEventListener('tasco:notice-view',()=>queueMicrotask(onReady));
  document.addEventListener('visibilitychange',onReady);
  if(!native){
    navigator.serviceWorker?.addEventListener('message',event=>{
      if(event.data?.type==='TASCO_OPEN_CASE_NOTICES')show(H.ref(event.data.ref));
    });
    readPage();
  }else{
    const app=window.Capacitor?.Plugins?.App;
    let lastEvent='';
    if(app?.addListener&&app?.getLaunchUrl){
      function receive(url){
        const route=H.parse(url);if(!route)return;
        if(sheet?.open)sheet.close();
        proceed(route.ref);
      }
      try{
        Promise.resolve(app.addListener('appUrlOpen',event=>{lastEvent=event?.url;receive(lastEvent);}))
          .then(()=>app.getLaunchUrl()).then(data=>{if(!lastEvent)receive(data?.url);}).catch(()=>{});
      }catch(_){}
    }
  }
})();
