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
  const esc=v=>String(v??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
  let data=null,at=0,busy=false,again=false,gen=0;
  const api=()=>root.TascoTpaxClaims;
  const visible=()=>{const s=$('[data-hb]');return !!s&&!s.hidden&&!doc.getElementById('homeSection').hidden&&!doc.hidden;};
  function paint(error){
    const card=$('[data-hb]'),todo=$('[data-hb-todo]');if(!card||!todo)return;
    card.querySelector('[data-hb-n]').textContent=data?data.mine.length:'–';
    card.querySelector('[data-hb-note]').textContent=error?'Không tải được, chạm số để thử lại':data&&data.unknown?'+'+data.unknown+' hồ sơ chờ duyệt chưa rõ cấp':'';
    card.querySelector('[data-hb-go]').disabled=!data||!data.mine.length;
    card.querySelectorAll('[data-hb-stage]').forEach(b=>{const g=data?.stages.find(x=>x.k===b.dataset.hbStage);b.querySelector('b').textContent=g?g.n:'–';b.disabled=!g||!g.n;});
    const top=data?data.mine.slice(0,3):[];
    todo.hidden=!top.length;
    todo.querySelector('[data-hb-list]').innerHTML=top.map(r=>'<button type="button" class="hb-line" data-hb-so="'+esc(r.so_hs)+'"><i></i><span><b>'+esc(r.bien_xe||r.so_hs)+'</b><small>'+esc([r.trang_thai,r.gara].filter(Boolean).join(' · '))+'</small></span>'+(r.wait?'<em>'+esc(r.wait)+'</em>':'')+'</button>').join('');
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
    const t=e.target.closest&&e.target.closest('#homeSection [data-hb-go],#homeSection [data-hb-stage],#homeSection [data-hb-so],#homeSection [data-hb-all],#homeSection [data-hb-retry]');if(!t)return;
    if(t.matches('[data-hb-retry]'))return void refresh(true);
    if(t.dataset.hbSo)return void api()?.openCase(t.dataset.hbSo);
    if(t.dataset.hbStage){const g=data?.stages.find(x=>x.k===t.dataset.hbStage);if(g&&g.n)list({names:g.names});return;}
    if(t.matches('[data-hb-go]')&&data?.mine.length===1)return void api()?.openCase(data.mine[0].so_hs);
    if(data?.mine.length)list({find:'chờ lv'+MY_LEVEL});else list({});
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
