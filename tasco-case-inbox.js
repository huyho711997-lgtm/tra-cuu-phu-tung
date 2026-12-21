(function(){
  'use strict';
  const REF=/^[a-f0-9]{32}$/, UID=/^[A-Za-z0-9_-]{1,128}$/, ID=/^[0-9]{13}_[a-f0-9]{16}$/;
  const titles={received:'Hoàn thành giám định từ xa',returned:'Hồ sơ đã trả lại',photos:'Đã đủ ảnh giám định',ocr:'AI đã đọc giấy tờ',
    tpax_error:'Đồng bộ TPAX bị lỗi',tpax_stale:'Đồng bộ TPAX đã dừng',tpax_ok:'Đồng bộ TPAX đã chạy lại'};
  const isTpax=k=>/^tpax_/.test(k);
  function parse(raw){
    return Object.entries(raw&&typeof raw==='object'?raw:{}).filter(([id,x])=>ID.test(id)&&x&&Object.hasOwn(titles,x.kind)&&
      typeof x.ref==='string'&&REF.test(x.ref)&&Number.isSafeInteger(x.at)&&x.at>0&&x.at<=Date.now()+60000)
      .map(([id,x])=>({id,kind:x.kind,ref:x.ref,at:x.at,read:x.read===true,
        plate:typeof x.plate==='string'?x.plate.slice(0,20):'',garage:typeof x.garage==='string'?x.garage.slice(0,110):''}))
      .sort((a,b)=>b.id.localeCompare(a.id)).slice(0,60);
  }
  const changes=rows=>Object.fromEntries(rows.filter(x=>ID.test(x.id)&&!x.read).map(x=>[x.id+'/read',true]));
  if(typeof module==='object'&&module.exports){module.exports={parse,changes};return;}
  let list=[],session=null,epoch=0,mutation=0,userId='',sheet=null,busy=false,reading=false,mode='loading',cachedAt=0;
  const $=s=>document.querySelector(s);
  const home=()=>window.TascoAppShell?.page==='home'&&!document.hidden&&!document.documentElement.matches('.tasco-locked,.tasco-cover,.tasco-boot-pending');
  const stamp=new Intl.DateTimeFormat('vi-VN',{hour:'2-digit',minute:'2-digit',day:'2-digit',month:'2-digit'});
  function reset(){
    epoch++;session=null;list=[];mode='loading';cachedAt=0;busy=false;reading=false;
    if(sheet?.open)sheet.close();paintBadge();
  }
  function setUser(user){
    const id=user?.id||user?.email||'';
    if(id!==userId){userId=id;reset();if(id)queueMicrotask(()=>void load(true));}
  }
  function paintBadge(){
    const badge=$('[data-inbox-badge]'),btn=$('[data-case-inbox]');
    const count=list.filter(x=>!x.read).length;
    if(badge){badge.hidden=!count;badge.textContent=count?String(count):'';}
    if(btn)btn.setAttribute('aria-label',count?'Thông báo, '+count+' chưa đọc':'Thông báo');
  }
  const icons={bell:'M18 8a6 6 0 0 0-12 0c0 6-3 6-3 8h18c0-2-3-2-3-8m-8 11a2 2 0 0 0 4 0',settings:'M4 7h16M4 17h16M8 4v6m8 4v6',close:'m6 6 12 12M18 6 6 18',check:'m5 12 4 4L19 6'};
  const symbol=(path,cls='')=>'<svg class="ws-icon '+cls+'" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="'+path+'"/></svg>';
  const el=(tag,cls,label)=>{const x=document.createElement(tag);if(cls)x.className=cls;if(label)x.textContent=label;return x;};
  function paint(){
    paintBadge();if(!sheet?.open||!home())return;
    const box=sheet.querySelector('[data-inbox-list]'),mark=sheet.querySelector('[data-inbox-all]');
    const unread=list.filter(x=>!x.read).length;
    mark.hidden=!unread;
    mark.disabled=busy||!unread;
    sheet.querySelector('[data-inbox-summary]').textContent=unread?unread+' chưa đọc':'Giám định từ xa';
    const sign=mode+':'+list.map(x=>x.id+'/'+x.read).join(',');
    if(box.dataset.sign===sign)return;
    box.dataset.sign=sign;box.replaceChildren();
    if(!list.length){
      const text={loading:'Đang tải thông báo…',login:'Đăng nhập Giám định từ xa để xem thông báo của bạn.',error:'Chưa tải được thông báo. Hãy thử lại.',ready:'Chưa có thông báo'}[mode];
      const empty=el('div','ci-empty-box');
      if(mode==='ready'){
        const graphic=el('span','ci-empty-icon');graphic.innerHTML=symbol(icons.bell);
        empty.append(graphic,el('strong','ci-empty-title',text),el('p','ci-empty','Thông báo hồ sơ mới sẽ xuất hiện tại đây.'));
      }else empty.append(el('p','ci-empty',text));
      box.append(empty);
      if(mode==='login'||mode==='error'){
        const b=el('button','ci-retry',mode==='login'?'Mở Giám định từ xa':'Thử lại');b.type='button';
        b.addEventListener('click',()=>{if(mode==='login'){sheet?.close();window.updateView?.('remote');}else void load(true);});empty.append(b);
      }
      return;
    }
    const rows=el('ul','ci-rows');
    for(const item of list){
      const li=el('li',''),btn=el('button',item.read?'ci-item':'ci-item ci-unread');btn.type='button';
      const visual=el('span','ci-dot');visual.setAttribute('aria-hidden','true');
      const copy=el('span','ci-copy');copy.append(el('strong','',titles[item.kind]));
      // Đồng bộ TPAX: ô garage chứa giờ cập nhật được gần nhất (HH:MM dd/mm), không có biển số.
      const detail=isTpax(item.kind)?(item.garage?(item.kind==='tpax_ok'?'Cập nhật lại lúc ':'Cập nhật được gần nhất lúc ')+item.garage:''):[item.plate,item.kind==='received'?'':item.garage].filter(Boolean).join(' · ');
      if(detail)copy.append(el('small','',detail));
      const time=el('time','ci-time',stamp.format(item.at));time.dateTime=new Date(item.at).toISOString();
      btn.setAttribute('aria-label',[titles[item.kind],detail,item.read?'Đã đọc':'Chưa đọc',time.textContent].filter(Boolean).join(', '));
      btn.append(visual,copy,time);
      btn.insertAdjacentHTML('beforeend',symbol('m9 18 6-6-6-6','ci-next'));
      btn.addEventListener('click',()=>{
        if(isTpax(item.kind)){void markRead([item]);sheet?.close();window.TascoTpaxClaims?.openFromNotice?.();return;}
        const route=window.TascoNoticeOpen;
        if(!route?.openHistory)return;
        void markRead([item]);sheet?.close();route.openHistory(item.ref);
      });li.append(btn);rows.append(li);
    }
    box.append(rows);
  }
  async function load(force=false){
    if(!home()||reading||busy||(!force&&Date.now()-cachedAt<20000))return;
    const seq=epoch,revision=mutation;reading=true;
    try{
      const api=await window.TascoWeekly?.askBridge?.();
      if(seq!==epoch)return;
      const uid=api?.me?.()?.uid;
      if(!UID.test(uid||'')){
        session=null;list=[];mode='login';return;
      }
      if(session?.uid!==uid){list=[];paint();}
      session={api,uid};const current=session;
      const url=await api.url('/caseNoticeInbox/'+encodeURIComponent(uid)+'/items');
      if(seq!==epoch||api.me()?.uid!==uid)return;
      const response=await fetch(url+'&orderBy=%22%24key%22&limitToLast=60',{cache:'no-store',signal:AbortSignal.timeout(12000)});
      if(!response.ok)throw Error('read');
      const rows=parse(await response.json());
      if(seq!==epoch||revision!==mutation||session!==current||api.me()?.uid!==uid)return;
      list=rows;mode='ready';cachedAt=Date.now();
    }catch(_){if(seq===epoch)mode='error';}
    finally{if(seq===epoch){reading=false;paint();}}
  }
  async function markRead(items){
    const patch=changes(items),active=session,seq=epoch;
    if(!active||busy||!Object.keys(patch).length)return;
    busy=true;mutation++;paint();
    try{
      const {api,uid}=active,url=await api.url('/caseNoticeInbox/'+encodeURIComponent(uid)+'/items');
      if(seq!==epoch||active!==session||api.me()?.uid!==uid)return;
      const result=await fetch(url,{method:'PATCH',headers:{'Content-Type':'application/json'},body:JSON.stringify(patch),signal:AbortSignal.timeout(12000)});
      if(!result.ok)throw Error('write');
      if(seq===epoch&&active===session&&api.me()?.uid===uid)for(const item of list)if(Object.hasOwn(patch,item.id+'/read'))item.read=true;
    }catch(_){if(seq===epoch&&sheet?.open)sheet.querySelector('[data-inbox-status]').textContent='Chưa đánh dấu được. Bạn thử lại nhé.';}
    finally{if(seq===epoch){busy=false;paint();}}
  }
  function setupPreferences(d){
    const find=sel=>d.querySelector(sel);
    const panel=find('[data-inbox-settings]'),history=find('[data-inbox-history]');
    const toggle=find('[data-inbox-gear]'),inboxTab=find('[data-inbox-history-tab]');
    const status=find('[data-inbox-pref-status]'),fields=find('[data-inbox-pref-fields]');
    const master=find('[data-inbox-pref-master]'),save=find('[data-inbox-pref-save]'),retry=find('[data-inbox-pref-retry]');
    const inputs=Array.from(fields.querySelectorAll('[data-inbox-pref-key]'));
    let auth=null, preferences=null, pending=false, serial=0, previous=null;
    const raw=()=>Object.fromEntries(inputs.map(input=>[input.dataset.inboxPrefKey,input.checked]));
    const equal=(a,b)=>a&&b&&Object.keys(titles).every(key=>a[key]===b[key]);
    const alive=()=>sheet===d&&d.open&&!panel.hidden&&home();
    const same=(context,request)=>alive()&&serial===request&&context.seq===epoch&&context.api.me()?.uid===context.uid;
    function paintPrefs(){
      const val=raw();
      master.checked=Object.values(val).some(Boolean);
      fields.disabled=pending||!preferences;
      save.disabled=pending||!preferences||!!equal(preferences,val);
      toggle.disabled=inboxTab.disabled=pending&&!!auth;
    }
    function values(settings){for(const input of inputs)input.checked=settings[input.dataset.inboxPrefKey];paintPrefs();}
    async function ask(context,path,request,init={}){
      const url=await context.api.url('/caseWebPushWindows/'+encodeURIComponent(context.uid)+path);
      if(!same(context,request))throw Error('context');
      const response=await fetch(url,{cache:'no-store',credentials:'omit',redirect:'error',signal:AbortSignal.timeout(12000),...init});
      if(!response.ok)throw Error('request');
      const result=await response.json();
      if(!same(context,request))throw Error('context');
      return result;
    }
    async function refresh(){
      const request=++serial,seq=epoch;
      pending=true;preferences=null;previous=null;auth=null;fields.hidden=true;retry.hidden=true;
      status.textContent='Đang tải cài đặt…';paintPrefs();
      try{
        const prefs=window.TascoNoticePreferences;
        const api=await window.TascoWeekly?.askBridge?.(),uid=api?.me?.()?.uid;
        if(!alive()||request!==serial||seq!==epoch)return;
        if(!UID.test(uid||'')){status.textContent='Đăng nhập Giám định từ xa trước khi chỉnh thông báo.';retry.hidden=false;return;}
        const context={api,uid,seq};
        const [config,saved]=await Promise.all([ask(context,'/config',request),ask(context,'/preferences',request)]);
        if(typeof config?.publicKey!=='string'||!config.publicKey){status.textContent='Tài khoản này chưa được thiết lập nhận thông báo.';return;}
        auth=context;preferences=prefs.normalize(saved);fields.hidden=false;values(preferences);
        status.textContent='';
      }catch(_){if(alive()&&request===serial){status.textContent='Không tải được cài đặt. Bạn thử lại nhé.';retry.hidden=false;}}
      finally{if(alive()&&request===serial){pending=false;paintPrefs();}}
    }
    function select(settings){
      if((pending&&auth)||settings===!panel.hidden)return;
      panel.hidden=!settings;history.hidden=settings;
      toggle.setAttribute('aria-pressed',String(settings));
      inboxTab.setAttribute('aria-pressed',String(!settings));
      if(settings){
        const hasDraft=preferences&&auth?.seq===epoch&&auth.api.me()?.uid===auth.uid&&!equal(preferences,raw());
        if(!hasDraft)void refresh();
      }else ++serial;
    }
    toggle.addEventListener('click',()=>select(true));
    inboxTab.addEventListener('click',()=>select(false));
    retry.addEventListener('click',()=>void refresh());
    master.addEventListener('change',()=>{
      const selected=raw();
      if(master.checked)values(previous||window.TascoNoticePreferences.defaults);
      else {previous=selected;values(Object.fromEntries(Object.keys(titles).map(key=>[key,false])));}
    });
    for(const input of inputs)input.addEventListener('change',paintPrefs);
    save.addEventListener('click',async()=>{
      if(save.disabled||!auth)return;
      const context=auth,request=++serial,next=raw();
      if(!same(context,request)){void refresh();return;}
      pending=true;status.textContent='Đang lưu…';paintPrefs();
      try{
        const stored=await ask(context,'/preferences',request,{method:'PUT',headers:{'Content-Type':'application/json'},body:JSON.stringify(next)});
        if(!equal(next,stored))throw Error('not confirmed');
        preferences=next;
        status.textContent=Object.values(next).some(Boolean)?'Đã lưu cài đặt.':'Đã tắt thông báo mới. Lịch sử vẫn giữ nguyên.';
      }catch(_){
        if(alive()&&request===serial)status.textContent='Chưa xác nhận được thay đổi. Bạn thử lưu lại.';
      }finally{if(alive()&&request===serial){pending=false;paintPrefs();}}
    });
  }
  const prefsPanel='<section id="ciSettings" class="ci-settings" data-inbox-settings aria-label="Cài đặt thông báo" hidden>'+
    '<header class="ci-settings-intro"><h3>Nhận thông báo</h3><p>Áp dụng cho tài khoản này trên mọi thiết bị. Lịch sử cũ vẫn được giữ.</p></header>'+
    '<fieldset data-inbox-pref-fields hidden disabled><label class="ci-pref-row ci-pref-main"><span>Nhận thông báo hồ sơ<small>Khi bật lại, mặc định nhận hoàn thành và trả hồ sơ.</small></span><input type="checkbox" role="switch" aria-label="Nhận thông báo hồ sơ" data-inbox-pref-master></label><div class="ci-pref-categories" role="group" aria-label="Loại thông báo">'+
    Object.entries(titles).map(([key,title])=>'<label class="ci-pref-row"><span>'+title+'</span><input type="checkbox" role="switch" data-inbox-pref-key="'+key+'"></label>').join('')+
    '</div><button type="button" class="ci-pref-save" data-inbox-pref-save disabled>Lưu cài đặt</button></fieldset>'+
    '<p class="ci-pref-status" data-inbox-pref-status role="status"></p><button type="button" class="ci-retry" data-inbox-pref-retry hidden>Thử tải lại</button></section>';
  function open(){
    if(!home()||sheet?.open)return;
    const d=el('dialog','ci-sheet'),trigger=$('[data-case-inbox]');
    d.setAttribute('aria-labelledby','ciTitle');
    d.innerHTML='<header class="ci-header"><div class="ci-grab" aria-hidden="true"></div><div class="ci-heading"><div class="ci-heading-label"><span class="ci-heading-icon" aria-hidden="true">'+symbol(icons.bell)+'</span><h2 id="ciTitle" tabindex="-1">Thông báo</h2></div><button type="button" class="ci-close" data-inbox-close aria-label="Đóng">'+symbol(icons.close)+'</button></div></header>'+
      '<div class="ci-nav" role="group" aria-label="Bảng thông báo"><button type="button" data-inbox-history-tab aria-pressed="true" aria-controls="ciHistory">'+symbol(icons.bell)+'Lịch sử</button><button type="button" data-inbox-gear aria-pressed="false" aria-controls="ciSettings">'+symbol(icons.settings)+'Cài đặt</button></div>'+
      '<section id="ciHistory" data-inbox-history aria-label="Lịch sử thông báo"><div class="ci-bar"><span data-inbox-summary>Giám định từ xa</span><button type="button" data-inbox-all hidden disabled>'+symbol(icons.check)+'Đọc tất cả</button></div><div data-inbox-status class="ci-status" role="status"></div><div data-inbox-list class="ci-list"></div></section>'+prefsPanel;
    d.querySelector('[data-inbox-close]').addEventListener('click',()=>d.close());
    d.querySelector('[data-inbox-all]').addEventListener('click',()=>{d.querySelector('[data-inbox-status]').textContent='';void markRead(list.slice());});
    d.addEventListener('click',e=>{if(e.target===d){const r=d.getBoundingClientRect();if(e.clientX<r.left||e.clientX>r.right||e.clientY<r.top||e.clientY>r.bottom)d.close();}});
    d.addEventListener('close',()=>{d.remove();if(sheet===d)sheet=null;if(home())trigger?.focus({preventScroll:true});});
    setupPreferences(d);sheet=d;document.body.append(d);d.showModal();d.querySelector('#ciTitle').focus({preventScroll:true});paint();void load(true);
  }
  window.TascoCaseInbox={open,setUser,reset};
  const onContext=()=>{if(!home()&&sheet?.open)sheet.close();void load();};
  window.addEventListener('tasco:notice-view',onContext);
  new MutationObserver(()=>{if(!home()&&sheet?.open)sheet.close();}).observe(document.documentElement,{attributes:true,attributeFilter:['class']});
  window.addEventListener('tasco:case-web-push-session',()=>{if(!reading)void load(true);});
  document.addEventListener('visibilitychange',onContext);
  setInterval(()=>{void load();},25000);
  void load();
})();
