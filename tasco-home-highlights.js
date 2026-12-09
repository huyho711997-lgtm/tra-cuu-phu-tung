(() => {
  'use strict';
  const home=document.getElementById('homeSection');
  const first=home?.querySelector('.ws-home-grid > .ws-feature');
  if(!first)return;
  const slides=[
    ['remote','Hồ sơ nghiệp vụ','Giám định từ xa','Theo dõi hồ sơ, ảnh và giấy tờ gara gửi.','Mở giám định'],
    ['garage','Mạng lưới đối tác','Quản lý gara','Tìm gara và xem thông tin liên hệ khi cần.','Mở danh sách'],
    ['rescue','Hỗ trợ hiện trường','Chi phí cứu hộ','Tra đơn giá và ước tính chi phí kéo, cẩu xe.','Tính chi phí']
  ];
  const marks={
    lookup:'<circle cx="12" cy="12" r="8"/><circle cx="12" cy="12" r="3"/><path d="M12 6v1m0 10v1M6 12h1m10 0h1"/>',
    remote:'<path d="M9 5H7a2 2 0 0 0-2 2v12a2 2 0 0 0 2 2h10a2 2 0 0 0 2-2V7a2 2 0 0 0-2-2h-2"/><rect x="9" y="3" width="6" height="4" rx="1"/><path d="m9 14 2 2 4-4"/>',
    garage:'<path d="M3 11l9-6 9 6v8H3zm4 8v-7h10v7M7 15h10"/>',
    rescue:'<path d="M4 8h8v9H3V9a1 1 0 0 1 1-1Zm8 3h4l4 4v2h-2m-5 0H8"/><circle cx="6.5" cy="18" r="1.5"/><circle cx="16.5" cy="18" r="1.5"/><path d="m8 8 6-4h4m0 0v4"/>'
  };
  const glyph=key=>'<span class="wh-glyph" aria-hidden="true"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.35" stroke-linecap="round" stroke-linejoin="round">'+marks[key]+'</svg></span>';
  const arrow='<svg class="ws-icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M5 12h14m-6-6 6 6-6 6"/></svg>';
  const pauseIcon='<svg viewBox="0 0 20 20" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" aria-hidden="true"><path d="M7 5v10m6-10v10"/></svg>';
  const playIcon='<svg viewBox="0 0 20 20" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linejoin="round" aria-hidden="true"><path d="m7 4 8 6-8 6z"/></svg>';
  const part=(tag,cls)=>{const e=document.createElement(tag);e.className=cls;return e;};
  const carousel=part('section','wh-carousel'),frame=part('div','wh-frame');
  const track=part('div','wh-track'),controls=part('div','wh-controls');
  const index=part('span','wh-index'),current=part('strong','wh-index-current'),total=part('span','wh-index-total');
  const dots=part('div','wh-dots'),pause=part('button','wh-play');
  index.setAttribute('aria-hidden','true');index.append(current,total);
  carousel.setAttribute('aria-label','Nổi bật trên Trang chủ');
  track.id='tascoHighlights';
  dots.setAttribute('role','group');dots.setAttribute('aria-label','Chọn thẻ nổi bật');
  pause.type='button';pause.setAttribute('aria-controls',track.id);
  first.before(carousel);carousel.append(frame);frame.append(track,controls);controls.append(index,dots,pause);
  first.querySelector('.ws-mechanical')?.remove();
  first.querySelector('.ws-feature-foot')?.remove();
  first.insertAdjacentHTML('beforeend',glyph('lookup'));
  track.append(first);
  const cards=[{key:'lookup',label:'Tra cứu phụ tùng',node:first},...slides.map(([key,label,title,caption,action])=>{
    const node=part('article','ws-feature wh-slide');
    node.dataset.highlight=key;
    // Only constant, built-in copy and artwork are used in this markup.
    node.innerHTML='<span class="ws-eyebrow"><i></i>'+label+'</span><h2>'+title+'</h2><p>'+caption+'</p>'+
      '<button type="button" class="ws-primary">'+action+arrow+'</button>'+
      glyph(key);
    node.querySelector('button').addEventListener('click',()=>{if(allowed(key))window.tascoGo?.(key);});
    track.append(node);
    return {key,label:title,node};
  })];
  const allowed=key=>key==='lookup'||key==='remote'||window.TascoFeatures?.has?.(key)===true;
  const reduced=matchMedia('(prefers-reduced-motion: reduce)'),mouse=matchMedia('(hover: hover)');
  let active='lookup',visible=[],timer=0,lastInteraction=0,inView=false,paused=reduced.matches,hover=false,focus=false,gesture=null,suppressClickUntil=0,resumeFromPlay=false;
  const inHome=()=>!home.hidden&&document.getElementById('mainApp')?.dataset.page==='home'&&!document.hidden&&!document.documentElement.matches('.tasco-locked,.tasco-cover,.tasco-boot-pending')&&!document.querySelector('dialog[open]');
  const buttons=new Map();
  for(const card of cards){
    const btn=part('button','wh-dot');btn.type='button';btn.dataset.highlightDot=card.key;
    btn.setAttribute('aria-label',card.label);btn.setAttribute('aria-controls',track.id);btn.title=card.label;
    btn.addEventListener('click',()=>{interact();go(card.key,true);});dots.append(btn);buttons.set(card.key,btn);
  }
  function interact(){lastInteraction=Date.now();}
  function paint(){
    frame.dataset.highlight=active;
    const number=visible.findIndex(card=>card.key===active)+1;
    current.textContent=String(number).padStart(2,'0');
    total.textContent='/ '+String(visible.length).padStart(2,'0');
    for(const card of cards){
      const selected=card.key===active;
      const button=buttons.get(card.key);
      card.node.hidden=!selected;
      if(selected)button.setAttribute('aria-current','true');else button.removeAttribute('aria-current');
    }
    const label=paused?'Bật tự chuyển thẻ':'Tạm dừng tự chuyển thẻ';
    if(pause.getAttribute('aria-label')!==label){
      pause.innerHTML=paused?playIcon:pauseIcon;pause.setAttribute('aria-label',label);pause.title=label;
    }
  }
  function go(key,animate){
    const card=visible.find(x=>x.key===key);
    if(!card||active===key)return;
    const focused=track.contains(document.activeElement);
    active=key;paint();
    if(focused)buttons.get(key)?.focus({preventScroll:true});
    if(animate&&!reduced.matches)card.node.animate?.([{opacity:.68},{opacity:1}],{duration:180,easing:'ease-out'});
  }
  function sync(){
    const next=cards.filter(x=>allowed(x.key));
    if(visible.length&&next.map(x=>x.key).join()===visible.map(x=>x.key).join())return;
    visible=next;
    for(const card of cards)buttons.get(card.key).hidden=!visible.includes(card);
    controls.hidden=visible.length<2;
    if(!visible.some(x=>x.key===active))active=visible[0].key;
    paint();
  }
  function move(direction){
    const i=visible.findIndex(x=>x.key===active),j=(i+direction+visible.length)%visible.length;
    if(visible.length>1)go(visible[j].key,true);
  }
  track.addEventListener('pointerdown',e=>{
    if(!e.isPrimary||e.button!==0)return;
    suppressClickUntil=0;gesture={id:e.pointerId,x:e.clientX,y:e.clientY,horizontal:false};interact();
  },{passive:true});
  track.addEventListener('pointermove',e=>{
    if(gesture?.id!==e.pointerId||gesture.horizontal)return;
    const dx=Math.abs(e.clientX-gesture.x),dy=Math.abs(e.clientY-gesture.y);
    if(dy>12&&dy>=dx){gesture=null;return;}
    if(dx>12&&dx>dy*1.25){gesture.horizontal=true;if(e.pointerType==='mouse')try{track.setPointerCapture(e.pointerId);}catch(_){}}
  },{passive:true});
  window.addEventListener('pointerup',e=>{
    if(gesture?.id!==e.pointerId)return;
    const dx=e.clientX-gesture.x;
    const horizontal=gesture.horizontal;
    gesture=null;interact();
    if(!horizontal)return;
    suppressClickUntil=Date.now()+360;
    if(Math.abs(dx)>=42)move(dx<0?1:-1);
  },{passive:true});
  for(const event of ['pointercancel','lostpointercapture'])track.addEventListener(event,e=>{
    if(gesture?.id===e.pointerId&&(event==='pointercancel'||e.target===track)){gesture=null;interact();}
  },{passive:true});
  track.addEventListener('click',e=>{
    if(Date.now()<suppressClickUntil&&e.detail!==0){e.preventDefault();e.stopImmediatePropagation();}
  },true);
  carousel.addEventListener('pointerenter',()=>{if(mouse.matches)hover=true;});
  carousel.addEventListener('pointerleave',()=>{if(hover){hover=false;interact();}});
  carousel.addEventListener('focusin',()=>{focus=true;resumeFromPlay=false;});
  carousel.addEventListener('focusout',()=>queueMicrotask(()=>{focus=carousel.contains(document.activeElement);if(!focus)interact();paint();}));
  carousel.addEventListener('keydown',e=>{
    if(e.key!=='ArrowLeft'&&e.key!=='ArrowRight'||visible.length<2)return;
    e.preventDefault();interact();
    const i=visible.findIndex(x=>x.key===active),j=(i+(e.key==='ArrowRight'?1:visible.length-1))%visible.length;
    buttons.get(visible[j].key)?.focus({preventScroll:true});go(visible[j].key,true);
  });
  pause.addEventListener('click',()=>{paused=!paused;resumeFromPlay=!paused;interact();paint();});
  reduced.addEventListener('change',()=>{if(reduced.matches)paused=true;interact();paint();});
  new IntersectionObserver(entries=>{inView=entries[0].intersectionRatio>=.55;if(inView)interact();},{threshold:.55}).observe(carousel);
  window.addEventListener('tasco:features',sync);
  window.addEventListener('tasco:notice-view',()=>{sync();interact();});
  document.addEventListener('visibilitychange',interact);
  sync();interact();
  const dwell=7000;
  timer=setInterval(()=>{
    if(paused||hover||(focus&&!resumeFromPlay)||gesture||!inView||!inHome()||visible.length<2){interact();return;}
    if(Date.now()-lastInteraction<dwell)return;
    move(1);interact();
  },500);
  window.addEventListener('pagehide',e=>{if(!e.persisted)clearInterval(timer);});
})();
