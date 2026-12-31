(() => {
  'use strict';
  const home=document.getElementById('homeSection');
  const first=home?.querySelector('.ws-home-grid > .ws-feature');
  if(!first)return;
  const slides=[
    ['remote','Hồ sơ nghiệp vụ','Giám định từ xa.','Theo dõi hồ sơ, ảnh và giấy tờ gara gửi.','Mở giám định',
      '<g class="fx-bob"><g transform="rotate(-9 107 99)"><rect x="56" y="29" width="95" height="140" rx="13" fill="#0c273e" opacity=".57" transform="translate(5 7)"/><rect x="56" y="29" width="95" height="140" rx="13" fill="{{body}}"/><rect x="65" y="38" width="77" height="121" rx="8" fill="#163751" stroke="#abd6d7" stroke-opacity=".34"/><path d="M85 33a5 5 0 0 1 5-5h8a6 6 0 0 1 12 0h8a5 5 0 0 1 5 5v10H85z" fill="{{accent}}"/><g stroke="#a7cfd1" stroke-opacity=".75" stroke-width="2.5" stroke-linecap="round"><path class="fx-line" pathLength="1" d="M78 68h46"/><path class="fx-line l2" pathLength="1" d="M78 78h31"/><path class="fx-line l3" pathLength="1" d="M78 88h35"/></g><rect x="77" y="102" width="54" height="38" rx="6" fill="#42697b"/><circle class="fx-sun" cx="93" cy="113" r="4" fill="#d9f0ee"/><path d="m79 134 13-11 10 6 12-13 14 16v5H79z" fill="#9bbfc3"/><rect class="fx-scan" x="66" y="48" width="75" height="3" rx="1.5" fill="#bff0ee"/></g></g><g class="fx-badge"><g transform="rotate(9 146 130)"><rect x="119" y="101" width="57" height="58" rx="11" fill="#102b43" opacity=".7" transform="translate(4 5)"/><rect x="119" y="101" width="57" height="58" rx="11" fill="{{accent}}" stroke="#d0e9e5" stroke-opacity=".6"/><path class="fx-check" pathLength="1" d="M135 130l8 8 17-18" fill="none" stroke="#123d50" stroke-width="4" stroke-linecap="round" stroke-linejoin="round"/></g></g>'],
    ['garage','Mạng lưới đối tác','Quản lý gara.','Tìm gara và xem thông tin liên hệ khi cần.','Mở danh sách',
      '<path d="M29 154h145v10H29z" fill="#0c263d" opacity=".68"/><path d="m31 76 70-36 70 36v73H31z" fill="{{body}}"/><path d="m28 77 73-38 73 38-5 9-68-35-68 35z" fill="{{accent}}"/><path d="M53 89h95v60H53z" fill="#183c50"/><ellipse class="fx-lamp" cx="100" cy="122" rx="45" ry="28" fill="#f3e3b0" opacity=".16"/><g class="fx-door"><path d="M55 93h91v54H55z" fill="#769ba4"/><path d="M55 101h91m-91 9h91m-91 9h91m-91 9h91m-91 9h91" fill="none" stroke="#a8c9c9" stroke-opacity=".6" stroke-width="1.5"/></g><g class="fx-car"><path d="M66 134l9-15h47l11 15 5 4v12H60v-12z" fill="{{accent}}"/><path d="m79 122-7 12h55l-7-12z" fill="#31586a"/><path d="M66 141h8m51 0h7" fill="none" stroke="#e1eeeb" stroke-width="2" stroke-linecap="round"/><circle cx="73" cy="151" r="6" fill="#16384d"/><circle cx="125" cy="151" r="6" fill="#16384d"/><g class="fx-head" fill="#ffe7a3"><circle cx="69" cy="141" r="3.2"/><circle cx="128" cy="141" r="3.2"/></g></g>'],
    ['rescue','Hỗ trợ hiện trường','Chi phí cứu hộ.','Tra đơn giá và ước tính chi phí kéo, cẩu xe.','Tính chi phí',
      '<path d="M28 152h149v10H28z" fill="#0c263d" opacity=".7"/><path class="fx-road" d="M22 160h164" stroke="#a1c8cb" stroke-opacity=".55" stroke-width="2" stroke-dasharray="14 12" fill="none"/><g class="fx-drive"><g class="fx-body"><path d="m101 117 58-64h14v9l-58 58z" fill="{{accent}}"/><path class="fx-hook" d="M166 64v25q0 9 8 9 6 0 6-7" fill="none" stroke="#cfe6e4" stroke-width="2.2" stroke-linecap="round"/><path d="M33 113h9l3-28h34l17 23h10v10h69v26H33z" fill="{{body}}"/><path d="M49 90h27l13 19H47z" fill="#235169"/><path d="M52 92h22l10 14H50z" fill="#a4c9ce"/><path d="M107 117h68v8h-68zM33 135h9v5h-9z" fill="{{accent}}"/><path d="M42 144h126" fill="none" stroke="#adcdd1" stroke-opacity=".55"/><circle class="fx-halo" cx="63" cy="81" r="11" fill="#ffb547"/><rect class="fx-beacon" x="56" y="78" width="14" height="7" rx="3.5" fill="#ffb547"/></g><g fill="#17384b" stroke="#a1c8cb" stroke-width="1.8"><circle cx="65" cy="143" r="13"/><circle cx="152" cy="143" r="13"/></g><g stroke="#c1dcda" stroke-width="1.8" stroke-linecap="round"><path class="fx-wheel w1" d="M65 134v18M56 143h18"/><path class="fx-wheel w2" d="M152 134v18M143 143h18"/></g><g fill="#c1dcda"><circle cx="65" cy="143" r="4"/><circle cx="152" cy="143" r="4"/></g></g>']
  ];
  function illustration(key,art){
    const body='wh-'+key+'-body',accent='wh-'+key+'-accent';
    return '<svg class="wh-art" viewBox="0 0 200 190" aria-hidden="true"><defs>'+
      '<linearGradient id="'+body+'" x1="0" x2="1" y1="0" y2="1" gradientUnits="objectBoundingBox"><stop stop-color="#729eaa"/><stop offset="1" stop-color="#3b637a"/></linearGradient>'+
      '<linearGradient id="'+accent+'" x1="0" x2="1" y1="0" y2="1" gradientUnits="objectBoundingBox"><stop stop-color="#c1dcda"/><stop offset="1" stop-color="#86b5bc"/></linearGradient></defs>'+
      '<path d="M47 155h108a12 12 0 0 0 12-12V64a51 51 0 0 0-51-51H86a51 51 0 0 0-51 51v79a12 12 0 0 0 12 12z" fill="#abcfd7" opacity=".07"/>'+
      art.replaceAll('{{body}}','url(#'+body+')').replaceAll('{{accent}}','url(#'+accent+')')+'</svg>';
  }
  const arrow='<svg class="ws-icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M5 12h14m-6-6 6 6-6 6"/></svg>';
  const part=(tag,cls)=>{const e=document.createElement(tag);e.className=cls;return e;};
  const carousel=part('section','wh-carousel'),frame=part('div','wh-frame');
  const track=part('div','wh-track'),controls=part('div','wh-controls');
  const dots=part('div','wh-dots');
  carousel.setAttribute('aria-label','Nổi bật trên Trang chủ');
  track.id='tascoHighlights';
  dots.setAttribute('role','group');dots.setAttribute('aria-label','Chọn thẻ nổi bật');
  const sheen=part('i','wh-sheen');sheen.setAttribute('aria-hidden','true');
  first.before(carousel);carousel.append(frame);frame.append(track,controls,sheen);controls.append(dots);
  track.append(first);
  const cards=[{key:'lookup',label:'Tra cứu phụ tùng',node:first},...slides.map(([key,label,title,caption,action,art])=>{
    const node=part('article','ws-feature wh-slide');
    node.dataset.highlight=key;
    // Only constant, built-in copy and artwork are used in this markup.
    node.innerHTML='<span class="ws-eyebrow"><i></i>'+label+'</span><h2>'+title+'</h2><p>'+caption+'</p>'+
      '<button type="button" class="ws-primary">'+action+arrow+'</button>'+
      illustration(key,art);
    node.querySelector('button').addEventListener('click',()=>{if(allowed(key))window.tascoGo?.(key);});
    track.append(node);
    return {key,label:({remote:'Giám định từ xa',garage:'Quản lý gara',rescue:'Chi phí cứu hộ'})[key],node};
  })];
  const allowed=key=>key==='lookup'||key==='remote'||window.TascoFeatures?.has?.(key)===true;
  const reduced=matchMedia('(prefers-reduced-motion: reduce)'),mouse=matchMedia('(hover: hover)');
  let active='lookup',visible=[],timer=0,lastInteraction=0,inView=false,paused=reduced.matches,hover=false,focus=false,gesture=null,suppressClickUntil=0,resumeFromPlay=false;
  const inHome=()=>!home.hidden&&document.getElementById('mainApp')?.dataset.page==='home'&&!document.hidden&&!document.documentElement.matches('.tasco-locked,.tasco-cover,.tasco-boot-pending')&&!document.querySelector('dialog[open]');
  const buttons=new Map();
  for(const card of cards){
    const btn=part('button','wh-dot');btn.type='button';btn.dataset.highlightDot=card.key;
    btn.setAttribute('aria-label',card.label);btn.setAttribute('aria-controls',track.id);btn.title=card.label;
    btn.addEventListener('click',()=>{
      interact();
      if(card.key===active){paused=!paused;resumeFromPlay=!paused;paint();return;}
      go(card.key,true);
    });
    dots.append(btn);buttons.set(card.key,btn);
  }
  function interact(){lastInteraction=Date.now();}
  function paint(){
    frame.dataset.highlight=active;
    controls.dataset.autoplay=paused?'paused':'playing';
    for(const card of cards){
      const selected=card.key===active;
      const button=buttons.get(card.key);
      card.node.dataset.shown=String(selected);
      card.node.hidden=!selected&&card.node!==leaving;
      if(selected)button.setAttribute('aria-current','true');else button.removeAttribute('aria-current');
      const label=selected?card.label+' · '+(paused?'Bật tự chuyển thẻ':'Tạm dừng tự chuyển thẻ'):card.label;
      if(button.getAttribute('aria-label')!==label){button.setAttribute('aria-label',label);button.title=label;}
    }
  }
  function go(key,animate,direction){
    const card=visible.find(x=>x.key===key);
    if(!card||active===key)return;
    const focused=track.contains(document.activeElement);
    const from=cards.find(x=>x.key===active),step=direction||(visible.indexOf(card)>visible.findIndex(x=>x.key===active)?1:-1);
    settle();
    active=key;paint();
    if(focused)buttons.get(key)?.focus({preventScroll:true});
    if(animate&&!reduced.matches&&from&&typeof card.node.animate==='function')transition(from.node,card.node,step);
  }
  // Chuyển thẻ nhiều lớp: chữ thẻ cũ rút đi, chữ thẻ mới vào lần lượt, hình minh hoạ lướt vào sau cùng.
  let running=[],leaving=null;
  function settle(){
    running.forEach(a=>a.cancel());running=[];
    if(leaving){leaving.classList.remove('wh-leaving');leaving.hidden=leaving.dataset.shown!=='true';leaving=null;}
  }
  const parts=node=>[...node.querySelectorAll(':scope > .ws-eyebrow,:scope > h2,:scope > p,:scope > .ws-primary')];
  const artOf=node=>node.querySelector(':scope > .wh-art,:scope > .ws-mechanical');
  const rest='translate3d(0,-50%,0) rotate(0deg) scale(1)';
  function transition(before,after,dir){
    leaving=before;before.hidden=false;before.classList.add('wh-leaving');
    const run=(node,frames,options)=>{if(node)running.push(node.animate(frames,{fill:'both',...options}));};
    parts(before).forEach((node,i)=>run(node,[{opacity:1,transform:'translate3d(0,0,0)',filter:'blur(0px)'},{opacity:0,transform:`translate3d(${-34*dir}px,0,0)`,filter:'blur(5px)'}],{duration:260,delay:i*30,easing:'cubic-bezier(.5,0,.75,0)'}));
    run(artOf(before),[{opacity:1,transform:rest},{opacity:0,transform:`translate3d(${-46*dir}px,-50%,0) rotate(${-10*dir}deg) scale(.78)`}],{duration:380,easing:'cubic-bezier(.5,0,.75,0)'});
    parts(after).forEach((node,i)=>run(node,[{opacity:0,transform:`translate3d(${42*dir}px,0,0)`,filter:'blur(7px)'},{opacity:1,transform:'translate3d(0,0,0)',filter:'blur(0px)'}],{duration:640,delay:170+i*75,easing:'cubic-bezier(.16,1,.3,1)'}));
    run(artOf(after),[{opacity:0,transform:`translate3d(${74*dir}px,-50%,0) rotate(${13*dir}deg) scale(.74)`},{opacity:1,transform:rest}],{duration:900,delay:140,easing:'cubic-bezier(.2,1.18,.3,1)'});
    run(sheen,[{opacity:0,transform:`translateX(${dir>0?330:-130}%) skewX(-16deg)`},{opacity:1,offset:.45},{opacity:0,transform:`translateX(${dir>0?-130:330}%) skewX(-16deg)`}],{duration:950,delay:80,easing:'cubic-bezier(.4,0,.2,1)'});
    const own=running;
    Promise.all(own.map(a=>a.finished)).then(()=>{if(own===running)settle();}).catch(()=>{});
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
    if(visible.length>1)go(visible[j].key,true,direction);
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
