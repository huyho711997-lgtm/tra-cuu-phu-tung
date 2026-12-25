/* b251: trong trình xem ảnh hồ sơ:
   1) "Ảnh cấp đơn": chia đôi màn hình (dọc: ảnh đơn ở trên, ảnh tổn thất ở dưới; ngang: đơn bên trái).
      Nhớ đang mở hay đóng, đang xem ảnh đơn nào, mức phóng và chiều xoay, nên sang hạng mục khác vẫn giữ nguyên.
   2) Hiệu ứng làm rõ ảnh chạy ngay trên ảnh đang tải bản nét. */
(function(root,factory){const api=factory(root);if(typeof module==='object'&&module.exports)module.exports=api;else root.TascoTpaxCmp=api;})(typeof self!=='undefined'?self:this,function(root){'use strict';
  const KEY='tpaxCmp';
  const esc=v=>String(v??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
  let memory=null;
  const state=()=>{if(memory)return memory;try{memory=JSON.parse(root.localStorage.getItem(KEY)||'null');}catch(_){}
    memory=memory&&typeof memory==='object'?memory:{};memory.on=!!memory.on;memory.pick=memory.pick||{};memory.view={};return memory;};
  const save=()=>{const s=state();try{const k=Object.keys(s.pick);if(k.length>100)k.slice(0,k.length-100).forEach(x=>delete s.pick[x]);root.localStorage.setItem(KEY,JSON.stringify({on:s.on,pick:s.pick}));}catch(_){}};
  /* Ảnh đang chọn: đúng ảnh đã xem lần trước; chưa có thì ảnh đầu của đơn hồ sơ */
  function pickIndex(list,so){const i=list.findIndex(x=>x.url===state().pick[so]);if(i>=0)return i;const c=list.findIndex(x=>x.cur);return c>=0?c:0;}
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

    /* ---- chia đôi: ảnh cấp đơn ---- */
    const open=el('button','tp-cmp-open','<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><rect x="3" y="3" width="18" height="18" rx="3"/><path d="M3 12h18"/></svg><span>Ảnh cấp đơn</span>');
    open.type='button';stage.appendChild(open);
    let pane=null,list=[],index=0,loading=false,err='',folded=false;
    const view=()=>{const it=list[index];return it?(S.view[it.url]=S.view[it.url]||{z:1,x:0,y:0,r:0}):null;};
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
        msg.innerHTML=loading?'<i class="tp-cmp-spin" aria-hidden="true"></i><p>Đang lấy ảnh cấp đơn từ ERP…</p>':'<p>'+esc(err||'Đơn chưa có ảnh đính kèm trên ERP.')+'</p><button type="button" data-cmp="reload">Lấy lại</button>';
      }else{
        pane.classList.remove('is-empty');const img=box.querySelector('img');img.hidden=false;if(img.getAttribute('src')!==it.url){img.src=it.url;}img.alt=it.title;
        S.pick[so]=it.url;save();
      }
      top.querySelector('b').textContent=it?it.title:'Ảnh cấp đơn';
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
    async function load(force){
      const E=root.TascoTpaxErp;if(!E?.load){err='Hãy đóng hẳn app rồi mở lại để cập nhật.';return paint();}
      loading=true;err='';paint();
      try{const r=await E.load(o,force);list=E.items(r.v);err=r.err||'';}catch(e){err=String(e?.message||'Không lấy được ảnh cấp đơn.');}
      loading=false;if(!pane||!ov.isConnected)return;index=pickIndex(list,so);thumbs();paint();
    }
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
      if(pane)return;
      pane=el('section','tp-cmp-pane','<div class="tp-cmp-top"><span><b></b><small></small></span><em aria-live="polite"></em><button type="button" data-cmp="rotate" aria-label="Xoay ảnh cấp đơn">⟳</button><button type="button" data-cmp="close" aria-label="Đóng chia đôi">✕</button></div>'
        +'<div class="tp-cmp-view"><img alt="" draggable="false" referrerpolicy="no-referrer" hidden><div class="tp-cmp-msg"></div><button type="button" class="tp-cmp-nav is-prev" data-cmp="prev" aria-label="Ảnh đơn trước">‹</button><button type="button" class="tp-cmp-nav is-next" data-cmp="next" aria-label="Ảnh đơn sau">›</button></div><div class="tp-cmp-strip" hidden></div>');
      pane.setAttribute('aria-label','Ảnh cấp đơn để so sánh');
      ov.insertBefore(pane,stage);ov.classList.add('tp-cmp');open.hidden=true;
      gestures(pane.querySelector('.tp-cmp-view'));drag(pane.querySelector('.tp-cmp-strip'));
      pane.addEventListener('click',e=>{
        const strip=pane.querySelector('.tp-cmp-strip'),t=e.target.closest('[data-cmp-i]');if(t){if(!(strip._skip>Date.now()))go(+t.dataset.cmpI);return;}
        const a=e.target.closest('[data-cmp]')?.dataset.cmp;if(!a)return;
        if(a==='close'){S.on=false;save();pane.remove();pane=null;ov.classList.remove('tp-cmp');open.hidden=false;if(folded){folded=false;ov.querySelector('.viewer-doc-head[aria-expanded="false"]')?.click();}return;}
        if(a==='prev')go(index-1);if(a==='next')go(index+1);if(a==='reload')load(true);
        if(a==='rotate'){const v=view();if(v){v.r=(v.r+90)%360;v.z=1;v.x=0;v.y=0;layout();}}
      });
      if(root.ResizeObserver)new root.ResizeObserver(layout).observe(pane.querySelector('.tp-cmp-view'));
      /* Thu gọn khung đối chiếu để ảnh tổn thất còn đủ chỗ; chạm đầu khung là mở lại */
      root.setTimeout(()=>{const h=ov.querySelector('.viewer-doc-head[aria-expanded="true"]');if(h&&pane){h.click();folded=true;}},0);
      if(list.length){index=pickIndex(list,so);thumbs();paint();}else load(false);
    }
    open.addEventListener('click',()=>{S.on=true;save();show();});
    if(S.on)show();
    return {busy};
  }
  return {attach,pickIndex,state};
});
