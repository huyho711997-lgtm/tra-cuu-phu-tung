/* Hồ sơ TPAX: xem danh sách hồ sơ giám định đã được extension đồng bộ lên Supabase (bảng tpax_claims). Chỉ đọc. */
(function(root){
  'use strict';
  let getClient=null,client=null,ov=null,rows=[],status=null,loading=false,err='',q='',gdv='',st='',chan=null,timer=0,sel=null;
  const esc=v=>String(v??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
  const plain=t=>String(t??'').normalize('NFD').replace(/[\u0300-\u036f]/g,'').replace(/đ/gi,'d').toLowerCase();
  const money=n=>n==null||n===''?'—':Number(n).toLocaleString('vi-VN')+' đ';
  const dmy=s=>{const m=/^(\d{4})-(\d{2})-(\d{2})/.exec(s||'');return m?m[3]+'/'+m[2]+'/'+m[1]:'—';};
  const clean=v=>String(v??'').replace(/<[^>]*>/g,'').replace(/&nbsp;/g,' ').replace(/\s+/g,' ').trim();
  const gname=e=>String(e||'').split('@')[0]||'—';
  const ago=iso=>{if(!iso)return 'chưa có';const m=Math.round((Date.now()-new Date(iso))/60000);return m<1?'vừa xong':m<60?m+' phút trước':m<1440?Math.floor(m/60)+' giờ trước':new Date(iso).toLocaleString('vi-VN');};
  async function load(quiet){
    if(!client||loading)return;loading=true;err='';if(!quiet)paint();
    try{
      const all=[];
      for(let s=0;;s+=1000){
        const r=await client.from('tpax_claims').select('so_hs,bien_xe,ten_kh,gara,gdv,trang_thai,pt_hoan_thanh,ngay_mo,so_tien,lh_nv,zone').eq('in_zone',true).order('ngay_mo',{ascending:false}).order('so_hs',{ascending:false}).range(s,s+999);
        if(r.error)throw r.error;all.push(...(r.data||[]));if((r.data||[]).length<1000)break;
      }
      all.forEach(r=>{r.trang_thai=clean(r.trang_thai);r._s=plain([r.so_hs,r.bien_xe,r.ten_kh,r.gara,r.gdv,r.trang_thai].join(' '));});
      rows=all;
      const s=await client.from('tpax_sync_status').select('*').eq('key','claims').maybeSingle();
      status=s.data||null;
    }catch(e){err=/permission|policy|42501|JWT/i.test(e?.message||'')?'Bạn chưa được cấp quyền xem mục này.':(e?.message||'Không tải được hồ sơ.');}
    loading=false;paint();
  }
  function subscribe(){
    if(chan||!client?.channel)return;
    const kick=()=>{clearTimeout(timer);timer=setTimeout(()=>load(true),1500);};
    chan=client.channel('tpax-claims-live').on('postgres_changes',{event:'*',schema:'public',table:'tpax_claims'},kick).on('postgres_changes',{event:'*',schema:'public',table:'tpax_sync_status'},kick).subscribe();
  }
  function unsubscribe(){clearTimeout(timer);if(chan){try{client.removeChannel(chan);}catch(_){}chan=null;}}
  function paint(){
    if(!ov)return;
    const body=ov.querySelector('[data-tp-body]');
    const stale=status?.last_ok_at&&Date.now()-new Date(status.last_ok_at)>30*60000;
    const head=ov.querySelector('[data-tp-sync]');
    head.className='tp-sync'+(status?.last_error||stale?' is-warn':'');
    head.textContent=status?('Cập nhật '+ago(status.last_ok_at)+' · '+(status.total??rows.length)+' hồ sơ'+(status.last_error?' · Lỗi: '+status.last_error:stale?' · máy đồng bộ có thể đang tắt':'')):'Chưa có dữ liệu đồng bộ';
    if(loading&&!rows.length){body.innerHTML='<p class="tp-empty">Đang tải…</p>';return;}
    if(err){body.innerHTML='<p class="tp-empty">'+esc(err)+'</p>';return;}
    const gs=[...new Set(rows.map(r=>r.gdv).filter(Boolean))].sort(),ss=[...new Set(rows.map(r=>r.trang_thai).filter(Boolean))].sort();
    ov.querySelector('[data-tp-gdv]').innerHTML='<option value="">Tất cả GĐV</option>'+gs.map(g=>'<option value="'+esc(g)+'"'+(g===gdv?' selected':'')+'>'+esc(gname(g))+'</option>').join('');
    ov.querySelector('[data-tp-st]').innerHTML='<option value="">Mọi trạng thái</option>'+ss.map(g=>'<option value="'+esc(g)+'"'+(g===st?' selected':'')+'>'+esc(g)+'</option>').join('');
    const k=plain(q).trim();
    const list=rows.filter(r=>(!gdv||r.gdv===gdv)&&(!st||r.trang_thai===st)&&(!k||r._s.includes(k)));
    ov.querySelector('[data-tp-count]').textContent=list.length+' hồ sơ';
    body.innerHTML=list.length?list.slice(0,300).map(r=>'<button type="button" class="tp-card" data-so="'+esc(r.so_hs)+'"><div class="tp-r1"><b>'+esc(r.bien_xe||'—')+'</b><span class="tp-st">'+esc(r.trang_thai||'—')+'</span></div><div class="tp-r2">'+esc(r.ten_kh||'—')+' · '+esc(r.gara||'—')+'</div><div class="tp-r3"><span>'+esc(r.so_hs)+'</span><span>'+esc(gname(r.gdv))+' · '+dmy(r.ngay_mo)+'</span></div></button>').join('')+(list.length>300?'<p class="tp-empty">Hiển thị 300 hồ sơ đầu — hãy lọc hoặc tìm để thu hẹp.</p>':''):'<p class="tp-empty">Không có hồ sơ phù hợp.</p>';
  }
  async function detail(so){
    const box=ov.querySelector('[data-tp-detail]');box.hidden=false;box.innerHTML='<p class="tp-empty">Đang tải…</p>';
    const r=await client.from('tpax_claims').select('*').eq('so_hs',so).maybeSingle();
    if(r.error||!r.data){box.innerHTML='<button type="button" class="tp-back" data-tp-close>‹ Quay lại</button><p class="tp-empty">Không đọc được hồ sơ.</p>';return;}
    const d=r.data;d.trang_thai=clean(d.trang_thai);const f=(l,v)=>'<div class="tp-f"><span>'+esc(l)+'</span><b>'+esc(v||'—')+'</b></div>';
    box.innerHTML='<button type="button" class="tp-back" data-tp-close>‹ Quay lại</button><h3>'+esc(d.bien_xe||'—')+'</h3><p class="tp-code">'+esc(d.so_hs)+'</p>'+f('Trạng thái',d.trang_thai+(d.pt_hoan_thanh!=null?' ('+d.pt_hoan_thanh+'%)':''))+f('Khách hàng',d.ten_kh)+f('Gara',d.gara)+f('Giám định viên',d.gdv)+f('Ngày mở',dmy(d.ngay_mo))+f('Ngày tai nạn',dmy(d.ngay_tai_nan))+f('Ước tổn thất',money(d.so_tien))+f('Loại hình',d.lh_nv)+f('Số hợp đồng',d.so_hd)+f('Số GCN',d.gcn)+f('Đơn vị xử lý',d.don_vi_xu_ly)+'<button type="button" class="tp-copy" data-copy="'+esc(d.so_hs)+'">Sao chép số hồ sơ</button>';
  }
  function build(){
    ov=document.createElement('div');ov.className='tp-ov';ov.setAttribute('role','dialog');ov.setAttribute('aria-label','Hồ sơ TPAX');
    ov.innerHTML='<header><button type="button" class="tp-x" data-tp-x aria-label="Đóng">‹</button><div><h2>Hồ sơ TPAX</h2><div data-tp-sync class="tp-sync"></div></div></header><div class="tp-tools"><input type="search" data-tp-q placeholder="Tìm biển số, khách hàng, số hồ sơ…" autocomplete="off"><div class="tp-sel"><select data-tp-gdv></select><select data-tp-st></select></div><small data-tp-count></small></div><div class="tp-body" data-tp-body></div><div class="tp-detail" data-tp-detail hidden></div>';
    document.body.appendChild(ov);
    ov.addEventListener('click',e=>{
      if(e.target.closest('[data-tp-x]'))return close();
      if(e.target.closest('[data-tp-close]')){ov.querySelector('[data-tp-detail]').hidden=true;return;}
      const c=e.target.closest('.tp-card');if(c)return detail(c.dataset.so);
      const cp=e.target.closest('[data-copy]');if(cp){try{navigator.clipboard.writeText(cp.dataset.copy);cp.textContent='Đã sao chép';}catch(_){}}
    });
    ov.querySelector('[data-tp-q]').addEventListener('input',e=>{q=e.target.value;paint();});
    ov.querySelector('[data-tp-gdv]').addEventListener('change',e=>{gdv=e.target.value;paint();});
    ov.querySelector('[data-tp-st]').addEventListener('change',e=>{st=e.target.value;paint();});
  }
  function open(){client=getClient?getClient():null;if(!client){return;}if(!ov)build();ov.hidden=false;document.documentElement.classList.add('tp-lock');paint();load(!!rows.length);subscribe();}
  function close(){if(ov)ov.hidden=true;document.documentElement.classList.remove('tp-lock');unsubscribe();}
  root.TascoTpaxClaims={configure(o){if(typeof o?.client==='function')getClient=o.client;},open,close};
})(window);
