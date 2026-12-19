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
  const CATS=[['ho_so','Giấy tờ','GPLX, đăng kiểm, CCCD, giấy tờ…'],['ton_that','Ảnh tổn thất','Ảnh xe, hiện trường, báo giá…']];
  const TPST={pending:['Chờ đưa vào TPAX','#8a5a00','#fff1d6'],done:['Đã vào TPAX','#17653a','#dff5e8'],error:['Lỗi đưa vào TPAX','#9b3a1d','#fde4dc']};
  const size=n=>n>=1048576?(n/1048576).toFixed(1)+' MB':Math.max(1,Math.round(n/1024))+' KB';
  const blobs=new Map();
  function clearBlobs(){blobs.forEach(u=>URL.revokeObjectURL(u));blobs.clear();}
  async function blobUrl(f){
    if(blobs.has(f.drive_file_id))return blobs.get(f.drive_file_id);
    const b=await root.TascoDrive.download(f.drive_file_id);const u=URL.createObjectURL(b);blobs.set(f.drive_file_id,u);return u;
  }
  async function loadFiles(so){
    const r=await client.from('tpax_claim_files').select('*').eq('so_hs',so).order('created_at',{ascending:true});
    return r.error?null:r.data;
  }
  function fileRow(f,mine){
    const t=TPST[f.tpax_status]||TPST.pending,img=/^image\//.test(f.mime);
    return '<div class="tp-file"><button type="button" class="tp-th" data-open="'+esc(f.drive_file_id)+'" aria-label="Mở '+esc(f.name)+'">'+(img?'<img alt="" data-thumb="'+esc(f.drive_file_id)+'">':'<span>'+(f.mime==='application/pdf'?'PDF':'VIDEO')+'</span>')+'</button><div class="tp-fi"><b>'+esc(f.name)+'</b><small>'+size(f.size)+' · '+esc(gname(f.uploaded_by_email))+' · '+new Date(f.created_at).toLocaleDateString('vi-VN')+'</small><i style="color:'+t[1]+';background:'+t[2]+'" title="'+esc(f.tpax_note||'')+'">'+t[0]+'</i></div>'+(mine?'<button type="button" class="tp-del" data-del="'+esc(f.id)+'" data-fid="'+esc(f.drive_file_id)+'" aria-label="Xóa">✕</button>':'')+'</div>';
  }
  async function paintFiles(so){
    const box=ov.querySelector('[data-tp-files]');if(!box)return;
    const list=await loadFiles(so);
    if(!list){box.innerHTML='<p class="tp-empty">Không đọc được danh sách tài liệu.</p>';return;}
    const me=(await client.auth.getUser()).data?.user?.id;
    box.innerHTML=CATS.map(([k,l,hint])=>{
      const items=list.filter(f=>f.category===k);
      return '<section class="tp-sec"><div class="tp-sh"><div><b>'+l+'</b><small>'+hint+'</small></div><label class="tp-add"><input type="file" multiple accept="image/*,application/pdf" data-up="'+k+'" hidden>＋ Thêm</label></div><div class="tp-fl">'+(items.length?items.map(f=>fileRow(f,f.uploaded_by===me&&f.tpax_status==='pending')).join(''):'<p class="tp-none">Chưa có tệp nào.</p>')+'</div><p class="tp-prog" data-prog="'+k+'" hidden></p></section>';
    }).join('');
    box.querySelectorAll('img[data-thumb]').forEach(async(im,i)=>{if(i>11)return;try{im.src=await blobUrl({drive_file_id:im.dataset.thumb});}catch(_){im.replaceWith(Object.assign(document.createElement('span'),{textContent:'ẢNH'}));}});
  }
  async function uploadFiles(so,cat,files){
    const D=root.TascoDrive,prog=ov.querySelector('[data-prog="'+cat+'"]');
    const say=t=>{if(!prog)return;prog.hidden=!t;prog.textContent=t||'';};
    if(!D){say('Chưa sẵn sàng tải lên Drive.');return;}
    let st;try{st=await D.status({force:true});}catch(e){say(e.message);return;}
    if(!st.connected){say('Quản trị viên chưa kết nối Google Drive cho hệ thống.');return;}
    let ok=0;const errs=[];
    for(const [i,f] of [...files].entries()){
      const mime=(f.type||'').split(';')[0]||(/\.pdf$/i.test(f.name)?'application/pdf':'');
      if(!/^image\/(?!svg)/.test(mime)&&mime!=='application/pdf'){errs.push(f.name+': chỉ nhận ảnh hoặc PDF');continue;}
      try{
        say('Đang tải '+(i+1)+'/'+files.length+': '+f.name+' (0%)');
        const d=await D.upload(f,{key:'tpax:'+so+':'+cat+':'+f.name+':'+f.size,name:f.name,mime,extra:{claim:so,category:cat},onProgress:(a,t)=>say('Đang tải '+(i+1)+'/'+files.length+': '+f.name+' ('+Math.round(a*100/t)+'%)')});
        const email=(await client.auth.getUser()).data?.user?.email||null;
        const ins=await client.from('tpax_claim_files').insert({so_hs:so,category:cat,name:String(d.name||f.name).slice(0,200),mime,size:Number(d.size)||f.size,drive_file_id:d.id,uploaded_by_email:email});
        if(ins.error)throw ins.error;ok++;
      }catch(e){errs.push(f.name+': '+(e?.message||'lỗi'));}
    }
    await paintFiles(so);
    const p2=ov.querySelector('[data-prog="'+cat+'"]');if(p2&&errs.length){p2.hidden=false;p2.textContent='Đã tải '+ok+' tệp. Lỗi: '+errs.join('; ');}
  }
  async function detail(so){
    const box=ov.querySelector('[data-tp-detail]');box.hidden=false;box.innerHTML='<p class="tp-empty">Đang tải…</p>';sel=so;
    const r=await client.from('tpax_claims').select('*').eq('so_hs',so).maybeSingle();
    if(r.error||!r.data){box.innerHTML='<button type="button" class="tp-back" data-tp-close>‹ Quay lại</button><p class="tp-empty">Không đọc được hồ sơ.</p>';return;}
    const d=r.data;d.trang_thai=clean(d.trang_thai);const f=(l,v)=>'<div class="tp-f"><span>'+esc(l)+'</span><b>'+esc(v||'—')+'</b></div>';
    box.innerHTML='<button type="button" class="tp-back" data-tp-close>‹ Quay lại</button><h3>'+esc(d.bien_xe||'—')+'</h3><p class="tp-code">'+esc(d.so_hs)+'</p>'+f('Trạng thái',d.trang_thai+(d.pt_hoan_thanh!=null?' ('+d.pt_hoan_thanh+'%)':''))+f('Khách hàng',d.ten_kh)+f('Gara',d.gara)+f('Giám định viên',d.gdv)+f('Ngày mở',dmy(d.ngay_mo))+f('Ngày tai nạn',dmy(d.ngay_tai_nan))+f('Ước tổn thất',money(d.so_tien))+f('Loại hình',d.lh_nv)+f('Số hợp đồng',d.so_hd)+f('Số GCN',d.gcn)+f('Đơn vị xử lý',d.don_vi_xu_ly)+'<button type="button" class="tp-copy" data-copy="'+esc(d.so_hs)+'">Sao chép số hồ sơ</button><h4 class="tp-h4">Tài liệu đính kèm</h4><div data-tp-files><p class="tp-empty">Đang tải…</p></div>';
    paintFiles(so);
  }
  async function removeFile(fid,btn){
    btn.disabled=true;
    try{await root.TascoDrive.remove(fid);blobs.delete(fid);}catch(e){alert(e?.message||'Không xóa được tệp.');}
    await paintFiles(sel);
  }
  async function openFile(fid){
    const f=(await loadFiles(sel))?.find(x=>x.drive_file_id===fid);if(!f)return;
    const v=document.createElement('div');v.className='tp-view';v.innerHTML='<button type="button" class="tp-vx" aria-label="Đóng">✕</button><div class="tp-vb"><p class="tp-empty" style="color:#fff">Đang mở…</p></div>';
    ov.appendChild(v);v.querySelector('.tp-vx').onclick=()=>v.remove();
    try{
      const u=await blobUrl(f),b=v.querySelector('.tp-vb');
      if(/^image\//.test(f.mime))b.innerHTML='<img alt="" src="'+u+'">';
      else b.innerHTML='<a class="tp-copy" style="display:block;text-align:center;text-decoration:none" href="'+u+'" download="'+esc(f.name)+'">Tải về: '+esc(f.name)+'</a>';
    }catch(e){v.querySelector('.tp-vb').innerHTML='<p class="tp-empty" style="color:#fff">'+esc(e.message||'Không mở được tệp.')+'</p>';}
  }
  function build(){
    ov=document.createElement('div');ov.className='tp-ov';ov.setAttribute('role','dialog');ov.setAttribute('aria-label','Hồ sơ TPAX');
    ov.innerHTML='<header><button type="button" class="tp-x" data-tp-x aria-label="Đóng">‹</button><div><h2>Hồ sơ TPAX</h2><div data-tp-sync class="tp-sync"></div></div></header><div class="tp-tools"><input type="search" data-tp-q placeholder="Tìm biển số, khách hàng, số hồ sơ…" autocomplete="off"><div class="tp-sel"><select data-tp-gdv></select><select data-tp-st></select></div><small data-tp-count></small></div><div class="tp-body" data-tp-body></div><div class="tp-detail" data-tp-detail hidden></div>';
    document.body.appendChild(ov);
    ov.addEventListener('click',e=>{
      if(e.target.closest('[data-tp-x]'))return close();
      if(e.target.closest('[data-tp-close]')){ov.querySelector('[data-tp-detail]').hidden=true;return;}
      const c=e.target.closest('.tp-card');if(c)return detail(c.dataset.so);
      const op=e.target.closest('[data-open]');if(op)return openFile(op.dataset.open);
      const dl=e.target.closest('[data-del]');if(dl){if(confirm('Xóa tệp này? Tệp cũng sẽ bị xóa trên Drive.'))removeFile(dl.dataset.fid,dl);return;}
      const cp=e.target.closest('[data-copy]');if(cp){try{navigator.clipboard.writeText(cp.dataset.copy);cp.textContent='Đã sao chép';}catch(_){}}
    });
    ov.addEventListener('change',e=>{const i=e.target.closest('input[data-up]');if(i&&i.files.length){const fs=[...i.files];i.value='';uploadFiles(sel,i.dataset.up,fs);}});
    ov.querySelector('[data-tp-q]').addEventListener('input',e=>{q=e.target.value;paint();});
    ov.querySelector('[data-tp-gdv]').addEventListener('change',e=>{gdv=e.target.value;paint();});
    ov.querySelector('[data-tp-st]').addEventListener('change',e=>{st=e.target.value;paint();});
  }
  function open(){client=getClient?getClient():null;if(!client){return;}if(!ov)build();ov.hidden=false;document.documentElement.classList.add('tp-lock');paint();load(!!rows.length);subscribe();}
  function close(){clearBlobs();if(ov)ov.hidden=true;document.documentElement.classList.remove('tp-lock');unsubscribe();}
  root.TascoTpaxClaims={configure(o){if(typeof o?.client==='function')getClient=o.client;},open,close};
})(window);
