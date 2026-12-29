/* Trang chủ mẫu 2A: khối "hồ sơ chờ duyệt" + "Cần xử lý trước". Chỉ đọc, không ghi gì lên TPAX. */
(function(root){
  'use strict';
  const MY_LEVEL=2;   // cấp duyệt của người dùng app: LV2
  const STAGES=[
    {k:'gd',l:'Giám định',s:['chờ giám định hiện trường','đã giám định hiện trường','chờ giám định chi tiết']},
    {k:'pa',l:'Phương án',s:['đã giám định chi tiết','chờ duyệt pasc']},
    {k:'bt',l:'Bồi thường',s:['đã duyệt pasc','chờ duyệt hsbt','đã duyệt hsbt','chờ duyệt bảo lãnh','đã duyệt bảo lãnh']}
  ];
  const norm=v=>String(v||'').normalize('NFC').toLowerCase().replace(/\s+/g,' ').trim();
  function parseVn(v){
    const m=/^(\d{2})\/(\d{2})\/(\d{4})(?:\s+(\d{1,2}):(\d{2}))?/.exec(String(v||''));
    return m?new Date(+m[3],+m[2]-1,+m[1],+(m[4]||0),+(m[5]||0)).getTime():NaN;
  }
  function waitText(at,now){
    if(!Number.isFinite(at))return '';
    const day=t=>{const d=new Date(t);return Date.UTC(d.getFullYear(),d.getMonth(),d.getDate());};
    const n=Math.round((day(now)-day(at))/864e5);
    return n<=0?'Hôm nay':'Chờ '+n+' ngày';
  }
  function compute(rows,isWaiting,now){
    const mine=[],unknown=[],stages=STAGES.map(g=>({k:g.k,l:g.l,n:0,names:new Set()}));
    (rows||[]).forEach(r=>{
      const t=norm(r.trang_thai),i=STAGES.findIndex(g=>g.s.includes(t));
      if(i>=0){stages[i].n++;stages[i].names.add(r.trang_thai);}
      if(!isWaiting(r.trang_thai))return;
      const cho=Number(r.duyet&&r.duyet.cho);
      if(!cho)unknown.push(r);                       // máy trung gian chưa đọc được cấp duyệt
      else if(cho===MY_LEVEL)mine.push(Object.assign({},r,{at:parseVn(r.duyet.trinh)}));
    });
    mine.sort((a,b)=>(Number.isFinite(a.at)?a.at:Infinity)-(Number.isFinite(b.at)?b.at:Infinity));
    mine.forEach(r=>{r.wait=waitText(r.at,now);});
    return {mine,unknown:unknown.length,stages:stages.map(g=>({k:g.k,l:g.l,n:g.n,names:[...g.names]}))};
  }
  if(typeof module!=='undefined'&&module.exports)module.exports={compute,parseVn,waitText,STAGES};
  if(!root.document)return;

  const doc=root.document,$=s=>doc.querySelector('#homeSection '+s);
  /* lưới lối tắt: thu gọn còn 2 hàng (8 ô đang hiển thị), nhớ lựa chọn */
  (function fold(){
    const grid=$('.ws-shortcuts');if(!grid)return;
    const KEY='tasco_home_grid_open',MAX=8;let open=false;
    try{open=root.localStorage.getItem(KEY)==='1';}catch(_){}
    const btn=doc.createElement('button');btn.type='button';btn.className='hb-fold';
    btn.innerHTML='<span></span><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="m6 9 6 6 6-6"/></svg>';
    grid.appendChild(btn);
    function apply(){
      const all=[...grid.querySelectorAll('button.ws-shortcut')];
      all.forEach(b=>b.classList.remove('hb-extra'));
      const shown=all.filter(b=>!b.hidden&&root.getComputedStyle(b).display!=='none')
        .sort((a,b)=>(Number(a.dataset.t)||20)-(Number(b.dataset.t)||20));
      if(!open)shown.slice(MAX).forEach(b=>b.classList.add('hb-extra'));
      btn.hidden=shown.length<=MAX;
      btn.setAttribute('aria-expanded',String(open));
      btn.querySelector('span').textContent=open?'Thu gọn':'Xem thêm '+(shown.length-MAX);
    }
    btn.addEventListener('click',()=>{open=!open;try{root.localStorage.setItem(KEY,open?'1':'0');}catch(_){}apply();});
    /* quyền / tính năng đổi thì tính lại; chỉ theo dõi thuộc tính hidden và style để không tự lặp */
    if(root.MutationObserver)new root.MutationObserver(apply).observe(grid,{subtree:true,attributes:true,attributeFilter:['hidden','style']});
    apply();
  })();
  const esc=v=>String(v??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
  let data=null,at=0,busy=false,again=false,gen=0;
  const api=()=>root.TascoTpaxClaims;
  const visible=()=>{const s=$('[data-hb]');return !!s&&!s.hidden&&!doc.getElementById('homeSection').hidden&&!doc.hidden;};
  let failed=false;
  function paint(error){
    const card=$('[data-hb]');if(!card)return;
    failed=!!error;
    const set=(k,v)=>{card.querySelector('[data-hb-'+k+']').textContent=v;};
    const top=data&&data.mine[0],n=data?data.mine.length:0;
    set('title',data?(n?n+' hồ sơ chờ bạn duyệt':'Không có hồ sơ chờ bạn'):'Hồ sơ chờ bạn duyệt');
    set('plate',top?(top.bien_xe||top.so_hs):data?'Đã xử lý hết':'–');
    set('sub',error&&!data?'Không tải được · chạm để thử lại':top?[top.trang_thai,top.wait].filter(Boolean).join(' · '):data?'Cấp LV'+MY_LEVEL:'Đang tải…');
    set('note',error&&data?'Chưa cập nhật được số liệu mới':data&&data.unknown?'+'+data.unknown+' hồ sơ chờ duyệt chưa rõ cấp':'');
    card.classList.toggle('is-clear',!n);
    card.querySelector('[data-hb-go]').hidden=!top;
    const bars=card.querySelectorAll('.hb-bar i');
    card.querySelectorAll('[data-hb-stage]').forEach((btn,i)=>{const g=data?.stages.find(x=>x.k===btn.dataset.hbStage);btn.querySelector('b').textContent=g?g.n:'–';btn.disabled=!g||!g.n;bars[i].style.flexGrow=g?g.n:1;bars[i].hidden=!!g&&!g.n;});
  }
  async function refresh(force){
    if(!api()?.homeRows||!visible())return;
    if(busy){again=again||!!force;return;}
    if(!force&&data&&Date.now()-at<30000)return;
    busy=true;const g=gen;
    try{
      const rows=await api().homeRows();
      if(g===gen&&rows){data=compute(rows,api().isWaiting,Date.now());at=Date.now();paint();}
    }catch(_){if(g===gen)paint(true);}
    busy=false;
    if(again){again=false;refresh(true);}
  }
  const list=o=>api()?.openList(o);
  doc.addEventListener('click',e=>{
    const t=e.target.closest&&e.target.closest('#homeSection [data-hb] button,#homeSection [data-hb] .hb-next');if(!t)return;
    if(t.dataset.hbStage){const g=data?.stages.find(x=>x.k===t.dataset.hbStage);if(g&&g.n)list({names:g.names});return;}
    if(t.matches('[data-hb-all]'))return void list({});
    if(t.matches('[data-hb-mine]')){if(data?.mine.length)list({find:'chờ lv'+MY_LEVEL});return;}
    /* nút Duyệt hoặc cả khối navy: mở thẳng tab Duyệt giá của hồ sơ (b415), chỉ mở, không ghi gì lên TPAX.
       App bản cũ chưa có openReview thì quay về mở hồ sơ như trước */
    if(data?.mine[0]){const a=api(),so=data.mine[0].so_hs;return void(a?.openReview?a.openReview(so):a?.openCase(so));}
    if(failed)refresh(true);
  });
  /* đổi tài khoản / mất quyền: xoá số liệu cũ ngay */
  let who='';
  function sync(){
    const card=$('[data-hb]');if(!card)return;
    const me=card.hidden?'':(root.TascoAppShell?.user?.email||doc.getElementById('userEmail')?.textContent||'');
    if(me!==who){who=me;gen++;data=null;at=0;paint();return void refresh(true);}
    refresh();
  }
  const card=$('[data-hb]');
  if(card&&root.MutationObserver){const mo=new root.MutationObserver(()=>setTimeout(sync,0));mo.observe(card,{attributes:true,attributeFilter:['hidden']});mo.observe(doc.getElementById('homeSection'),{attributes:true,attributeFilter:['hidden']});}
  root.addEventListener('tasco:notice-view',()=>setTimeout(sync,0));
  doc.addEventListener('visibilitychange',()=>{if(!doc.hidden)refresh(true);});
  /* đóng màn Hồ sơ TPAX thì đọc lại; client có thể cấu hình sau khi trang đã tải */
  root.addEventListener('tasco:tpax-closed',()=>refresh(true));
  [800,2500,6000].forEach(ms=>root.setTimeout(()=>{if(!data)sync();},ms));
  root.setInterval(()=>refresh(true),120000);
})(typeof window!=='undefined'?window:globalThis);
