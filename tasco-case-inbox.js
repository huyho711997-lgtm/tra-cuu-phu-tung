(function(){
  'use strict';
  const REF=/^[a-f0-9]{32}$/, UID=/^[A-Za-z0-9_-]{1,128}$/, ID=/^[0-9]{13}_[a-f0-9]{16}$/;
  const titles={received:'Hoàn thành giám định từ xa',returned:'Hồ sơ đã trả lại',photos:'Đã đủ ảnh giám định',ocr:'AI đã đọc giấy tờ'};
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
  const symbol=(path,cls='')=>'<svg class="ws-icon '+cls+'" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="'+path+'"/></svg>';
  const el=(tag,cls,label)=>{const x=document.createElement(tag);if(cls)x.className=cls;if(label)x.textContent=label;return x;};
  function paint(){
    paintBadge();if(!sheet?.open||!home())return;
    const box=sheet.querySelector('[data-inbox-list]'),mark=sheet.querySelector('[data-inbox-all]');
    mark.disabled=busy||!list.some(x=>!x.read);
    const sign=mode+':'+list.map(x=>x.id+'/'+x.read).join(',');
    if(box.dataset.sign===sign)return;
    box.dataset.sign=sign;box.replaceChildren();
    if(!list.length){
      const text={loading:'Đang tải thông báo…',login:'Đăng nhập Giám định từ xa để xem thông báo của bạn.',error:'Chưa tải được thông báo. Hãy thử lại.',ready:'Chưa có thông báo mới để xem.'}[mode];
      const empty=el('div','ci-empty-box');
      empty.append(el('p','ci-empty',text));box.append(empty);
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
      const detail=[item.plate,item.kind==='received'?'':item.garage].filter(Boolean).join(' · ');
      if(detail)copy.append(el('small','',detail));
      const time=el('time','ci-time',stamp.format(item.at));time.dateTime=new Date(item.at).toISOString();
      btn.setAttribute('aria-label',[titles[item.kind],detail,item.read?'Đã đọc':'Chưa đọc',time.textContent].filter(Boolean).join(', '));
      btn.append(visual,copy,time);
      btn.insertAdjacentHTML('beforeend',symbol('m9 18 6-6-6-6','ci-next'));
      btn.addEventListener('click',()=>{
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
  function open(){
    if(!home()||sheet?.open)return;
    const d=el('dialog','ci-sheet'),trigger=$('[data-case-inbox]');
    d.setAttribute('aria-labelledby','ciTitle');
    d.innerHTML='<div class="ci-grab" aria-hidden="true"></div><header class="ci-header"><div class="ci-heading"><span class="ci-emblem" aria-hidden="true">'+symbol('M18 8a6 6 0 0 0-12 0c0 6-3 6-3 8h18c0-2-3-2-3-8m-8 11a2 2 0 0 0 4 0')+'</span><div><span class="ci-eyebrow">TRANG CHỦ TASCO</span><h2 id="ciTitle">Thông báo</h2></div></div><button type="button" class="ci-close" data-inbox-close aria-label="Đóng">'+symbol('m6 6 12 12M18 6 6 18')+'</button></header><div class="ci-bar"><span>Giám định từ xa</span><button type="button" data-inbox-all disabled>Đọc tất cả</button></div><div data-inbox-status class="ci-status" role="status"></div><div data-inbox-list class="ci-list"></div>';
    d.querySelector('[data-inbox-close]').addEventListener('click',()=>d.close());
    d.querySelector('[data-inbox-all]').addEventListener('click',()=>{d.querySelector('[data-inbox-status]').textContent='';void markRead(list.slice());});
    d.addEventListener('click',e=>{if(e.target===d){const r=d.getBoundingClientRect();if(e.clientX<r.left||e.clientX>r.right||e.clientY<r.top||e.clientY>r.bottom)d.close();}});
    d.addEventListener('close',()=>{d.remove();if(sheet===d)sheet=null;if(home())trigger?.focus({preventScroll:true});});
    sheet=d;document.body.append(d);d.showModal();paint();void load(true);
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
