/* b251/b252: trong trình xem ảnh hồ sơ:
   1) Thanh "Ảnh cấp đơn · Báo giá": chia đôi màn hình (dọc: ảnh đơn ở trên, ảnh tổn thất ở dưới; ngang: đơn bên trái).
      Nhớ đang mở hay đóng, đang xem ảnh đơn nào, mức phóng và chiều xoay, nên sang hạng mục khác vẫn giữ nguyên.
   2) Hiệu ứng làm rõ ảnh chạy ngay trên ảnh đang tải bản nét. */
(function(root,factory){const api=factory(root);if(typeof module==='object'&&module.exports)module.exports=api;else root.TascoTpaxCmp=api;})(typeof self!=='undefined'?self:this,function(root){'use strict';
  const KEY='tpaxCmp';
  const esc=v=>String(v??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
  let memory=null;
  const state=()=>{if(memory)return memory;try{memory=JSON.parse(root.localStorage.getItem(KEY)||'null');}catch(_){}
    memory=memory&&typeof memory==='object'?memory:{};memory.on=memory.on==='gia'?'gia':memory.on?'don':'';memory.pick=memory.pick||{};memory.view={};return memory;};
  const save=()=>{const s=state();try{const k=Object.keys(s.pick);if(k.length>100)k.slice(0,k.length-100).forEach(x=>delete s.pick[x]);root.localStorage.setItem(KEY,JSON.stringify({on:s.on,pick:s.pick}));}catch(_){}};
  /* Ảnh đang chọn: đúng ảnh đã xem lần trước; chưa có thì ảnh đầu của đơn hồ sơ */
  function pickIndex(list,key){const i=list.findIndex(x=>(x.key||x.url)===state().pick[key]);if(i>=0)return i;const c=list.findIndex(x=>x.cur);return c>=0?c:0;}
  const clamp=(v,a,b)=>Math.min(b,Math.max(a,v));

  function attach(ov,o){
    const stage=ov.querySelector('.viewer-stage');if(!stage||!ov.insertBefore)return {busy(){}};
    const doc=ov.ownerDocument,so=o.so,S=state();
    const el=(tag,cls,html)=>{const n=doc.createElement(tag);n.className=cls;if(html!=null)n.innerHTML=html;return n;};

    /* ---- hiệu ứng làm rõ ảnh ---- */
    const fx=el('div','tp-fx','<i class="tp-fx-beam"></i><i class="tp-fx-grid"></i><i class="tp-fx-c a"></i><i class="tp-fx-c b"></i><i class="tp-fx-c c"></i><i class="tp-fx-c d"></i><span class="tp-fx-chip" role="status"><i></i><b>Đang làm rõ ảnh</b></span>');
    fx.hidden=true;stage.appendChild(fx);
    let fxOn=false,raf=0,endT=0,offT=0,fxId='';
    const follow=()=>{raf=0;if(!ov.isConnected||fx.hidden)return;
      const im=ov.querySelector('.viewer-image');if(im){const s=stage.getBoundingClientRect(),r=im.getBoundingClientRect();
        const l=Math.max(0,r.left-s.left),t=Math.max(0,r.top-s.top),w=Math.min(s.width,r.right-s.left)-l,h=Math.min(s.height,r.bottom-s.top)-t;
        const show=w>40&&h>40;fx.style.opacity=show?'':'0';if(show){fx.style.left=l+'px';fx.style.top=t+'px';fx.style.width=w+'px';fx.style.height=h+'px';fx.style.setProperty('--w',w+'px');}}
      raf=root.requestAnimationFrame(follow);};
    function busy(on,ok){
      const id=ov.dataset.photoId||'';
      if(on){root.clearTimeout(offT);if(fxOn&&fxId===id&&!fx.hidden)return;fxOn=true;fxId=id;root.clearTimeout(endT);fx.classList.remove('is-done');fx.querySelector('b').textContent='Đang làm rõ ảnh';fx.hidden=false;if(!raf)follow();return;}
      if(!fxOn)return;
      /* Chờ một nhịp: làm nét xong thường nối ngay sang tải ảnh gốc, không chớp "Đã rõ" giữa chừng.
         Chỉ báo "Đã làm rõ" khi đúng ảnh đang xem vừa được làm nét; đổi ảnh hoặc lỗi thì tắt. */
      root.clearTimeout(offT);offT=root.setTimeout(()=>{fxOn=false;
        if(ok&&fxId===(ov.dataset.photoId||'')){fx.classList.add('is-done');fx.querySelector('b').textContent='Đã làm rõ';endT=root.setTimeout(()=>{fx.hidden=true;},900);}else fx.hidden=true;},90);
    }

    /* ---- thanh chọn + chia đôi ---- */
    const icon={don:'<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M12 3 5 6v5c0 4.6 3 8.3 7 10 4-1.7 7-5.4 7-10V6z"/><path d="m9 12 2 2 4-4"/></svg>',
      gia:'<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M6 3h12v18l-3-2-3 2-3-2-3 2z"/><path d="M9 8h6M9 12h6"/></svg>'};
    const NAME={don:'Ảnh cấp đơn',gia:'Báo giá'};
    const seg=(cls)=>Object.keys(NAME).map(m=>'<button type="button" class="'+cls+'" data-src="'+m+'">'+icon[m]+'<span>'+NAME[m]+'</span></button>').join('');
    const dock=el('div','tp-refdock',seg('tp-ref'));dock.setAttribute('role','group');dock.setAttribute('aria-label','Mở ảnh đối chiếu');stage.appendChild(dock);
    const refit=()=>{const d=ov.querySelector('.viewer-doc');dock.style.bottom=(d&&!d.hidden?d.offsetHeight+16:12)+'px';ov.dispatchEvent(new root.Event('tp-refit'));};
    if(root.ResizeObserver){const d=ov.querySelector('.viewer-doc');if(d)new root.ResizeObserver(()=>{if(!dock.hidden)refit();}).observe(d);}
    dock.addEventListener('click',e=>{const m=e.target.closest('[data-src]')?.dataset.src;if(!m)return;S.on=m;save();show();});
    let pane=null,list=[],index=0,loading=false,err='',folded=false,mode='don',seq=0;
    const key=()=>so+(mode==='don'?'':'|'+mode);
    const view=()=>{const it=list[index];return it?(S.view[it.key||it.url]=S.view[it.key||it.url]||{z:1,x:0,y:0,r:0}):null;};
    function layout(){
      const v=view(),box=pane?.querySelector('.tp-cmp-view'),img=box?.querySelector('img');if(!v||!img)return;
      const W=box.clientWidth,H=box.clientHeight,turn=v.r%180!==0;
      img.style.width=(turn?H:W)+'px';img.style.height=(turn?W:H)+'px';
      const lx=W*(v.z-1)/2+W*.2,ly=H*(v.z-1)/2+H*.2;v.x=v.z<=1.01?0:clamp(v.x,-lx,lx);v.y=v.z<=1.01?0:clamp(v.y,-ly,ly);
      img.style.transform='translate(-50%,-50%) translate3d('+v.x+'px,'+v.y+'px,0) scale('+v.z+') rotate('+v.r+'deg)';
    }
    function paint(){
      if(!pane)return;
      const it=list[index],box=pane.querySelector('.tp-cmp-view'),top=pane.querySelector('.tp-cmp-top'),strip=pane.querySelector('.tp-cmp-strip'),msg=pane.querySelector('.tp-cmp-msg');
      msg.hidden=!!it;
      if(!it){box.querySelector('img').removeAttribute('src');box.querySelector('img').hidden=true;strip.hidden=true;pane.classList.add('is-empty');
        msg.innerHTML=loading?'<i class="tp-cmp-spin" aria-hidden="true"></i><p>'+(mode==='don'?'Đang lấy ảnh cấp đơn từ ERP…':'Đang tải ảnh báo giá…')+'</p>':'<p>'+esc(err||(mode==='don'?'Đơn chưa có ảnh đính kèm trên ERP.':'Hồ sơ chưa có ảnh báo giá.'))+'</p><button type="button" data-cmp="reload">Lấy lại</button>';
      }else{
        pane.classList.remove('is-empty');const img=box.querySelector('img');img.hidden=false;if(img.getAttribute('src')!==it.url){img.src=it.url;}img.alt=it.title;
        S.pick[key()]=it.key||it.url;save();sharpen(it);
      }
      box.classList.toggle('is-sharpening',!!it?.busy);
      pane.querySelectorAll('.tp-cmp-seg [data-src]').forEach(b=>b.setAttribute('aria-pressed',String(b.dataset.src===mode)));
      top.querySelector('b').textContent=it?it.title:NAME[mode];
      top.querySelector('small').textContent=it?it.category+(err?' · '+err:''):'';
      top.querySelector('em').textContent=list.length?(index+1)+'/'+list.length:'';
      pane.querySelectorAll('[data-cmp="prev"],[data-cmp="next"],[data-cmp="rotate"]').forEach(b=>{b.hidden=b.dataset.cmp==='rotate'?!it:list.length<2;});
      strip.querySelectorAll('button').forEach((b,i)=>b.classList.toggle('is-on',i===index));
      const on=strip.children[index];if(on)strip.scrollLeft=Math.max(0,on.offsetLeft-strip.clientWidth/2+on.offsetWidth/2);
      layout();
    }
    const thumbs=()=>{const strip=pane.querySelector('.tp-cmp-strip');strip.hidden=list.length<2;
      strip.innerHTML=list.map((x,i)=>'<button type="button" data-cmp-i="'+i+'" aria-label="'+esc(x.title)+'"><img src="'+esc(x.url)+'" alt="" loading="lazy" decoding="async" referrerpolicy="no-referrer" draggable="false"></button>').join('');};
    const go=i=>{if(!list.length)return;index=(i+list.length)%list.length;paint();};
    /* Ảnh báo giá còn mờ: nhờ tải bản gốc, có hiệu ứng làm rõ ngay trong khung */
    function sharpen(it){
      if(!it.sharpen||it.busy||it.full)return;it.busy=true;
      it.sharpen().then(u=>{if(u){it.url=u;it.full=true;}}).catch(e=>{err=String(e?.message||'Chưa tải được ảnh nét.');}).finally(()=>{it.busy=false;it.sharpen=null;
        if(pane&&list[index]===it){paint();const t=pane.querySelectorAll('.tp-cmp-strip img')[index];if(t&&it.full)t.src=it.url;}});
    }
    async function load(force){
      const mine=++seq,m=mode,E=root.TascoTpaxErp;let next=[],msg='';
      list=[];index=0;err='';
      if(m==='don'&&!E?.load){err='Hãy đóng hẳn app rồi mở lại để cập nhật.';thumbs();return paint();}
      loading=true;thumbs();paint();
      try{
        if(m==='don'){const r=await E.load(o,force);next=E.items(r.v);msg=r.err||'';}
        else next=(await o.quote?.())||[];
      }catch(e){msg=String(e?.message||'Không lấy được ảnh.');}
      if(mine!==seq||!pane||!ov.isConnected)return;
      list=next;err=msg;loading=false;index=pickIndex(list,key());thumbs();paint();
    }
    const swap=m=>{if(m===mode)return;mode=m;S.on=m;save();load(false);};
    function gestures(box){
      const pts=new Map();let g=null,lastTap=null;
      const mid=()=>{const [a,b]=[...pts.values()];return {x:(a.x+b.x)/2,y:(a.y+b.y)/2,d:Math.max(1,Math.hypot(a.x-b.x,a.y-b.y))};};
      const start=moved=>{const v=view();if(!v)return;if(pts.size===2){const m=mid();g={pinch:1,d:m.d,z:v.z,mx:m.x,my:m.y,x:v.x,y:v.y,moved:true};}else{const p=[...pts.values()][0];g={px:p.x,py:p.y,x:v.x,y:v.y,moved};}};
      box.addEventListener('pointerdown',e=>{if(!view()||e.target.closest('button')||pts.size>=2)return;e.preventDefault();try{box.setPointerCapture(e.pointerId);}catch(_){}pts.set(e.pointerId,{x:e.clientX,y:e.clientY});box.classList.add('is-moving');start(false);});
      box.addEventListener('pointermove',e=>{const v=view();if(!pts.has(e.pointerId)||!g||!v)return;e.preventDefault();pts.set(e.pointerId,{x:e.clientX,y:e.clientY});
        if(g.pinch&&pts.size===2){const m=mid(),r=box.getBoundingClientRect(),z=clamp(g.z*m.d/g.d,1,6),ax=g.mx-r.left-r.width/2,ay=g.my-r.top-r.height/2;v.x=ax-(ax-g.x)*z/g.z+(m.x-g.mx);v.y=ay-(ay-g.y)*z/g.z+(m.y-g.my);v.z=z;}
        else{const dx=e.clientX-g.px,dy=e.clientY-g.py;if(Math.hypot(dx,dy)>8)g.moved=true;if(v.z>1.01){v.x=g.x+dx;v.y=g.y+dy;}else g.dx=dx,g.dy=dy;}
        layout();});
      const end=(e,cancel)=>{if(!pts.has(e.pointerId))return;pts.delete(e.pointerId);const was=g,v=view();
        if(pts.size){start(true);return;}
        g=null;box.classList.remove('is-moving');if(!was||!v||cancel)return layout();
        if(v.z<=1.01&&was.dx&&Math.abs(was.dx)>44&&Math.abs(was.dx)>Math.abs(was.dy)*1.3)return go(index+(was.dx<0?1:-1));
        if(!was.moved){const now={t:Date.now(),x:e.clientX,y:e.clientY};
          if(lastTap&&now.t-lastTap.t<320&&Math.hypot(now.x-lastTap.x,now.y-lastTap.y)<30){lastTap=null;const r=box.getBoundingClientRect(),z=v.z>1.01?1:2.5,ax=now.x-r.left-r.width/2,ay=now.y-r.top-r.height/2;v.x=ax-(ax-v.x)*z/v.z;v.y=ay-(ay-v.y)*z/v.z;v.z=z;}else lastTap=now;}
        layout();};
      box.addEventListener('pointerup',e=>end(e,false));box.addEventListener('pointercancel',e=>end(e,true));
    }
    /* Dải ảnh nhỏ: trình xem chặn cuộn mặc định nên tự kéo ngang */
    function drag(strip){let d=null;
      strip.addEventListener('pointerdown',e=>{if(e.pointerType!=='mouse')d={id:e.pointerId,x:e.clientX,s:strip.scrollLeft,moved:false};});
      strip.addEventListener('pointermove',e=>{if(!d||d.id!==e.pointerId)return;const dx=e.clientX-d.x;if(Math.abs(dx)>6)d.moved=true;if(d.moved){e.preventDefault();strip.scrollLeft=d.s-dx;}});
      const end=e=>{if(!d||d.id!==e.pointerId)return;if(d.moved)strip._skip=Date.now()+300;d=null;};
      strip.addEventListener('pointerup',end);strip.addEventListener('pointercancel',end);}
    function show(){
      mode=S.on||'don';
      if(pane)return;
      pane=el('section','tp-cmp-pane','<div class="tp-cmp-bar"><div class="tp-cmp-seg" role="group" aria-label="Nguồn ảnh đối chiếu">'+seg('')+'</div><button type="button" data-cmp="rotate" aria-label="Xoay ảnh đối chiếu">⟳</button><button type="button" data-cmp="close" aria-label="Đóng chia đôi">✕</button></div>'
        +'<div class="tp-cmp-view"><img alt="" draggable="false" referrerpolicy="no-referrer" hidden><div class="tp-cmp-msg"></div><div class="tp-cmp-top"><b></b><small></small><em aria-live="polite"></em></div><i class="tp-cmp-scan" aria-hidden="true"></i><button type="button" class="tp-cmp-nav is-prev" data-cmp="prev" aria-label="Ảnh trước">‹</button><button type="button" class="tp-cmp-nav is-next" data-cmp="next" aria-label="Ảnh sau">›</button></div><div class="tp-cmp-strip" hidden></div>');
      pane.setAttribute('aria-label','Ảnh đối chiếu');
      ov.insertBefore(pane,stage);ov.classList.add('tp-cmp');dock.hidden=true;refit();
      gestures(pane.querySelector('.tp-cmp-view'));drag(pane.querySelector('.tp-cmp-strip'));
      pane.addEventListener('click',e=>{
        const strip=pane.querySelector('.tp-cmp-strip'),t=e.target.closest('[data-cmp-i]');if(t){if(!(strip._skip>Date.now()))go(+t.dataset.cmpI);return;}
        const src=e.target.closest('[data-src]')?.dataset.src;if(src)return swap(src);
        const a=e.target.closest('[data-cmp]')?.dataset.cmp;if(!a)return;
        if(a==='close'){S.on='';save();seq++;pane.remove();pane=null;ov.classList.remove('tp-cmp');dock.hidden=false;if(folded){folded=false;ov.querySelector('.viewer-doc-head[aria-expanded="false"]')?.click();}root.setTimeout(refit,0);return;}
        if(a==='prev')go(index-1);if(a==='next')go(index+1);if(a==='reload')load(true);
        if(a==='rotate'){const v=view();if(v){v.r=(v.r+90)%360;v.z=1;v.x=0;v.y=0;layout();}}
      });
      if(root.ResizeObserver)new root.ResizeObserver(layout).observe(pane.querySelector('.tp-cmp-view'));
      /* Thu gọn khung đối chiếu để ảnh tổn thất còn đủ chỗ; chạm đầu khung là mở lại */
      root.setTimeout(()=>{const h=ov.querySelector('.viewer-doc-head[aria-expanded="true"]');if(h&&pane){h.click();folded=true;}},0);
      load(false);
    }
    if(S.on)show();else root.setTimeout(refit,0);
    return {busy};
  }
  return {attach,pickIndex,state};
});
