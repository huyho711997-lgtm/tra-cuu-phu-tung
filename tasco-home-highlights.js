(() => {
  'use strict';
  const home=document.getElementById('homeSection');
  const first=home?.querySelector('.ws-home-grid > .ws-feature');
  if(!first)return;
  const slides=[
    ['remote','Giám định từ xa',['Hồ sơ.','Trong tầm tay.'],'Theo dõi ảnh, giấy tờ và tiến độ hồ sơ gara gửi.','Mở giám định',
      '<rect x="58" y="31" width="102" height="151" rx="16"/><path d="M88 32v-4a8 8 0 0 1 8-8h26a8 8 0 0 1 8 8v4M76 67h65M76 90h43"/><rect x="73" y="108" width="75" height="51" rx="8"/><circle cx="98" cy="123" r="5"/><path d="m76 150 18-13 11 8 16-18 24 19"/><circle class="wh-art-fill" cx="151" cy="154" r="23"/><path d="m141 154 7 7 13-15"/>'],
    ['garage','Quản lý gara',['Đúng gara.','Rõ đầu mối.'],'Xem thông tin gara và tìm đầu mối khi cần.','Mở danh sách',
      '<path d="m34 90 76-53 76 53v73H34z"/><path d="M50 162v-56h120v56M42 89h137"/><path d="m62 138 12-17h66l14 17 7 4v13H59v-13z"/><path d="M76 140h6m55 0h7M80 121l-9 17h77l-10-17"/><circle cx="78" cy="155" r="8"/><circle cx="142" cy="155" r="8"/>'],
    ['rescue','Chi phí cứu hộ',['Cứu hộ.','Tính nhanh.'],'Tra đơn giá, ước tính chi phí kéo và cẩu xe.','Tính chi phí',
      '<path d="M37 130h18V93h31l18 23h19v-8h70v39H37z"/><path d="M59 98h23l16 19H59zM119 108l51-49h9v10l-39 39m38-40v31a7 7 0 0 0 14 0M110 138h68"/><circle class="wh-art-fill" cx="72" cy="148" r="13"/><circle class="wh-art-fill" cx="164" cy="148" r="13"/><circle cx="72" cy="148" r="4"/><circle cx="164" cy="148" r="4"/>']
  ];
  const arrow='<svg class="ws-icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M5 12h14m-6-6 6 6-6 6"/></svg>';
  const pauseIcon='<svg viewBox="0 0 20 20" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" aria-hidden="true"><path d="M7 5v10m6-10v10"/></svg>';
  const playIcon='<svg viewBox="0 0 20 20" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linejoin="round" aria-hidden="true"><path d="m7 4 8 6-8 6z"/></svg>';
  const part=(tag,cls)=>{const e=document.createElement(tag);e.className=cls;return e;};
  const carousel=part('section','wh-carousel'),track=part('div','wh-track'),controls=part('div','wh-controls');
  const dots=part('div','wh-dots'),pause=part('button','wh-play');
  carousel.setAttribute('aria-label','Nổi bật trên Trang chủ');
  track.id='tascoHighlights';
  dots.setAttribute('role','group');dots.setAttribute('aria-label','Chọn thẻ nổi bật');
  pause.type='button';pause.setAttribute('aria-controls',track.id);
  first.before(carousel);carousel.append(track,controls);controls.append(dots,pause);
  track.append(first);
  const cards=[{key:'lookup',label:'Tra cứu phụ tùng',node:first},...slides.map(([key,label,title,caption,action,art])=>{
    const node=part('article','ws-feature wh-slide');
    node.dataset.highlight=key;
    // Only constant, built-in copy and artwork are used in this markup.
    node.innerHTML='<span class="ws-eyebrow"><i></i>'+label+'</span><h2>'+title.join('<br>')+'</h2><p>'+caption+'</p>'+
      '<button type="button" class="ws-primary">'+action+arrow+'</button>'+
      '<svg class="wh-art" viewBox="0 0 220 200" aria-hidden="true"><circle class="wh-art-halo" cx="111" cy="103" r="93"/><circle class="wh-art-ring" cx="111" cy="103" r="82"/><g>'+art+'</g></svg>';
    node.querySelector('button').addEventListener('click',()=>{if(allowed(key))window.tascoGo?.(key);});
    track.append(node);
    return {key,label,node};
  })];
  const allowed=key=>key==='lookup'||key==='remote'||window.TascoFeatures?.has?.(key)===true;
  const reduced=matchMedia('(prefers-reduced-motion: reduce)'),mouse=matchMedia('(hover: hover)');
  let active='lookup',visible=[],timer=0,lastInteraction=0,inView=false,paused=reduced.matches,hover=false,focus=false,drag=false,frame=0,target=null,resumeFromPlay=false;
  const inHome=()=>!home.hidden&&document.getElementById('mainApp')?.dataset.page==='home'&&!document.hidden&&!document.documentElement.matches('.tasco-locked,.tasco-cover,.tasco-boot-pending')&&!document.querySelector('dialog[open]');
  const buttons=new Map();
  for(const card of cards){
    const btn=part('button','wh-dot');btn.type='button';btn.dataset.highlightDot=card.key;
    btn.setAttribute('aria-label',card.label);btn.setAttribute('aria-controls',track.id);
    btn.addEventListener('click',()=>{interact();go(card.key,true);});dots.append(btn);buttons.set(card.key,btn);
  }
  function interact(){lastInteraction=Date.now();}
  function paint(){
    for(const card of cards){
      const selected=card.key===active;
      const button=buttons.get(card.key);
      if(selected)button.setAttribute('aria-current','true');else button.removeAttribute('aria-current');
      if(!card.node.contains(document.activeElement))card.node.inert=!selected;
    }
    const label=paused?'Bật tự chuyển thẻ':'Tạm dừng tự chuyển thẻ';
    if(pause.getAttribute('aria-label')!==label){
      pause.innerHTML=paused?playIcon:pauseIcon;pause.setAttribute('aria-label',label);pause.title=label;
    }
  }
  const offset=node=>node.offsetLeft;
  function go(key,animate){
    const card=visible.find(x=>x.key===key);
    if(!card||!track.clientWidth)return;
    target=key;active=key;paint();
    track.scrollTo({left:offset(card.node),behavior:animate&&!reduced.matches?'smooth':'instant'});
  }
  function sync(){
    const next=cards.filter(x=>allowed(x.key));
    if(visible.length&&next.map(x=>x.key).join()===visible.map(x=>x.key).join())return;
    visible=next;
    for(const card of cards){const show=visible.includes(card);card.node.hidden=!show;buttons.get(card.key).hidden=!show;}
    controls.hidden=visible.length<2;
    if(!visible.some(x=>x.key===active))active=visible[0].key;
    paint();requestAnimationFrame(()=>go(active,false));
  }
  track.addEventListener('scroll',()=>{
    if(frame)return;
    frame=requestAnimationFrame(()=>{
      frame=0;
      if(target){const dest=visible.find(x=>x.key===target);if(dest&&Math.abs(offset(dest.node)-track.scrollLeft)>2)return;target=null;}
      const nearest=visible.reduce((best,card)=>Math.abs(offset(card.node)-track.scrollLeft)<Math.abs(offset(best.node)-track.scrollLeft)?card:best,visible[0]);
      if(nearest&&active!==nearest.key){active=nearest.key;interact();paint();}
    });
  },{passive:true});
  track.addEventListener('pointerdown',()=>{drag=true;target=null;interact();},{passive:true});
  for(const event of ['pointerup','pointercancel'])window.addEventListener(event,()=>{if(drag){drag=false;interact();}},{passive:true});
  track.addEventListener('wheel',()=>{target=null;interact();},{passive:true});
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
  new ResizeObserver(()=>{if(track.clientWidth)go(active,false);}).observe(track);
  window.addEventListener('tasco:features',sync);
  window.addEventListener('tasco:notice-view',()=>{sync();interact();});
  document.addEventListener('visibilitychange',interact);
  sync();interact();
  const dwell=7000;
  timer=setInterval(()=>{
    if(paused||hover||(focus&&!resumeFromPlay)||drag||!inView||!inHome()||visible.length<2){interact();return;}
    if(Date.now()-lastInteraction<dwell)return;
    const i=visible.findIndex(x=>x.key===active),j=(i+1)%visible.length;
    go(visible[j].key,j!==0);interact();
  },500);
  window.addEventListener('pagehide',e=>{if(!e.persisted)clearInterval(timer);});
})();
