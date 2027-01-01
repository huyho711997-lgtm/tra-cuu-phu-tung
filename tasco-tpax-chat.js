/* b445: bong bóng chat gara. Extension (gara-hoi.js 1.35.206) đọc Zalo phụ, GPT soạn câu trả lời vào tpax_zalo_hoi.
   Ở đây chỉ hiện và cho người duyệt sửa, chọn tệp rồi BẤM GỬI.
   b459 (nấc 2): app KHÔNG tự gửi. Máy trung gian chấm cổng autoGate() và hẹn giờ (tu_gui_luc); app chỉ hiện giờ hẹn, cho huỷ hoặc gửi ngay. */
(function(root,factory){const api=factory(root);if(typeof module==='object'&&module.exports)module.exports=api;else root.TascoTpaxChat=api;})(typeof self!=='undefined'?self:this,function(root){'use strict';
  const HOI='tpax_zalo_hoi',BAO='tpax_zalo_bao',CFG='tpax_zalo_cfg',BAO_EXT=211,KIND='guarantee_send',MIN_EXT=206,READY='TPAX/TTHS/11',NO_CLAIM='TPAX/XCG-01/0000/0000000';
  const FILES={'08':'Thông báo duyệt phương án','14':'Bảo lãnh thanh toán'},SHORT={'08':'Duyệt phương án','14':'Bảo lãnh'},ORDER=['08','14']/* khóa '14' là số nguyên nên Object.keys đảo thứ tự */;
  const esc=v=>String(v??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
  const ic=(p,w=2)=>'<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="'+w+'" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">'+p+'</svg>';
  const I={back:ic('<path d="M15 5l-7 7 7 7"/>',2.2),clip:ic('<path d="M20 11.5l-8 8a5 5 0 0 1-7-7l8.5-8.5a3.4 3.4 0 0 1 4.8 4.8L9.8 17.3a1.7 1.7 0 0 1-2.4-2.4L15 7.3"/>'),up:ic('<path d="M12 19V5M6 11l6-6 6 6"/>',2.6),ok:ic('<path d="M5 12.5l4.5 4.5L19 7.5"/>',3.6),go:ic('<path d="M9 6l6 6-6 6"/>',2.4),x:ic('<path d="M7 7l10 10M17 7L7 17"/>',2.6),find:ic('<circle cx="11" cy="11" r="6.5"/><path d="M16 16l4 4"/>'),bolt:ic('<path d="M13 3L5 13.5h6L10 21l8-10.5h-6z"/>'),warn:ic('<path d="M12 4l9 16H3z"/><path d="M12 10v4M12 17.2v.3"/>'),gear:ic('<circle cx="12" cy="12" r="3.2"/><path d="M19.4 13.5a7.6 7.6 0 0 0 0-3l2-1.6-2-3.4-2.4 1a7.6 7.6 0 0 0-2.6-1.5L14 2.5h-4L9.6 5A7.6 7.6 0 0 0 7 6.5l-2.4-1-2 3.4 2 1.6a7.6 7.6 0 0 0 0 3l-2 1.6 2 3.4 2.4-1a7.6 7.6 0 0 0 2.6 1.5l.4 2.5h4l.4-2.5a7.6 7.6 0 0 0 2.6-1.5l2.4 1 2-3.4z"/>',1.8)};
  const initials=n=>String(n||'?').trim().split(/\s+/).slice(-2).map(w=>[...w][0]||'').join('').toUpperCase();
  const avatar=r=>'<span class="gc-av"><i>'+esc(initials(r.nguoi||r.chat))+'</i>'+(/^https:\/\//.test(r.anh||'')?'<img src="'+esc(r.anh)+'" alt="" referrerpolicy="no-referrer">':'')+'</span>';
  const who=r=>r.nguoi||r.chat,key=r=>r.chat+'|'+who(r);
  const time=v=>{const d=new Date(v||'');return isNaN(d)?'':d.toLocaleTimeString('vi-VN',{hour:'2-digit',minute:'2-digit'});};
  const day=(v,now=new Date())=>{const d=new Date(v||'');if(isNaN(d))return'';const n=x=>new Date(x.getFullYear(),x.getMonth(),x.getDate()).getTime(),k=Math.round((n(now)-n(d))/864e5);return k===0?'HÔM NAY':k===1?'HÔM QUA':d.toLocaleDateString('vi-VN',{day:'2-digit',month:'2-digit'});};
  /* rows mới nhất trước -> mỗi người một cuộc, lấy câu chờ mới nhất */
  function threads(rows){
    const m=new Map();
    for(const r of rows||[]){if(r.trang_thai!=='moi')continue;const k=key(r);if(!m.has(k))m.set(k,{key:k,q:r,ids:[]});m.get(k).ids.push(r.id);}
    return [...m.values()];
  }
  /* Dòng gợi ý dưới ô soạn */
  function hint(q,now=Date.now()){
    const a=q.ai;
    if(!a)return now-new Date(q.tao_luc).getTime()<18e4?'GPT đang đọc và soạn…':'Chưa có câu soạn sẵn, anh tự gõ';
    if(a.loi)return'GPT chưa đọc được, anh tự gõ';
    if(a.bo)return'Câu AI soạn chưa khớp hồ sơ, anh tự gõ';
    if(a.can_anh)return'Cần anh quyết · đọc kỹ trước khi gửi';
    return a.tra_loi?'AI soạn sẵn · chạm để sửa':'Anh tự gõ câu trả lời';
  }
  const bubble=(side,text,extra='')=>'<div class="gc-m is-'+side+'">'+esc(text)+extra+'</div>';
  /* b449: tệp đã gửi kèm câu trả lời, hiện trước lời nhắn đúng thứ tự trên Zalo. Chạm để mở hồ sơ. */
  function filesHtml(r,tep,claims){
    const plate=claims?.get(r.so_hs)?.bien_xe||r.bien_so||'';
    return (tep?.get(r.id)||[]).filter(k=>FILES[k]).map(k=>'<button type="button" class="gc-sent"'+(r.so_hs?' data-gc-claim="'+esc(r.so_hs)+'"':'')+'><i>PDF</i><span><b>'+FILES[k]+'</b><small>'+(plate?esc(plate)+' · ':'')+'đã gửi</small></span></button>').join('');
  }
  /* b450/b465: ảnh gara gửi (Cloudinary riêng tư, đường dẫn 'cld:'; ảnh cũ còn ở kho zalo-anh). urls = Map(đường dẫn -> url) */
  function picsHtml(r,urls){
    const p=Array.isArray(r.anh_gui)?r.anh_gui:[];
    return p.length?'<div class="gc-pics'+(p.length===1?' is-one':'')+'">'+p.map(x=>urls?.get(x)?'<button type="button" data-gc-pic="'+esc(urls.get(x))+'" aria-label="Xem ảnh"><img src="'+esc(urls.get(x))+'" alt="Ảnh gara gửi"></button>':'<i></i>').join('')+'</div>':'';
  }
  /* dòng chỉ có ảnh thì không hiện bong bóng chữ "[Hình ảnh]" */
  const textIn=r=>r.anh_gui?.length&&r.noi_dung==='[Hình ảnh]'?'':bubble('in',r.noi_dung);
  /* b459: auto = Map(id câu -> {chac, at}) của các câu máy trung gian tự trả lời */
  const autoTag=a=>'<div class="gc-auto">'+I.bolt+'<b>Tự trả lời</b>'+(a.chac?' · AI chắc '+Math.round(a.chac)+'%':'')+(a.at?' · '+time(a.at):'')+'</div>';
  function historyHtml(rows,tep,claims,urls,auto){
    let last='',h='';
    for(const r of [...rows].reverse()){
      const d=day(r.tao_luc);if(d!==last){h+='<div class="gc-day">'+d+(d==='HÔM NAY'?' · '+time(r.tao_luc):'')+'</div>';last=d;}
      h+=picsHtml(r,urls)+textIn(r)+(r.tra_loi?filesHtml(r,tep,claims)+bubble('out',r.tra_loi)+(auto?.get(r.id)?autoTag(auto.get(r.id)):''):'');
    }
    return h;
  }
  function headHtml(q,claim,others){
    return '<div class="gc-top"><button type="button" class="gc-bk" data-gc-close aria-label="Quay lại">'+I.back+'</button><span>TASCO DLK · TIN NHẮN</span>'+
      (others.length?'<button type="button" class="gc-other" data-gc-open="'+esc(others[0].key)+'" aria-label="Người đang chờ: '+esc(who(others[0].q))+'">'+esc(initials(who(others[0].q)))+'<em>'+others.length+'</em></button>':'<i class="gc-gap"></i>')+'</div>'+
      '<div class="gc-id"><div class="gc-who">'+avatar(q)+'<div><b>'+esc(who(q))+'</b><small>'+esc(claim?.gara||(q.chat===who(q)?'Đang thử trên Zalo':q.chat))+'</small></div></div>'+
      (claim?'<button type="button" class="gc-hs" data-gc-claim="'+esc(claim.so_hs)+'"><b>'+esc(claim.bien_xe||claim.so_hs)+'</b><em>'+esc(claim.trang_thai||'—')+'</em><span>Hồ sơ '+I.go+'</span></button>':'<div class="gc-hs is-none">Chưa xác định được hồ sơ</div>')+'</div>';
  }
  /* v: {claim, picked:Set, state:{k,text}, hint} */
  function dockHtml(v){
    const n=v.picked.size,wait=v.state.k==='wait';
    return (v.state.text?'<p class="gc-state is-'+v.state.k+'" role="status">'+esc(v.state.text)+'</p>':'')+
      '<div class="gc-comp">'+(n?'<div class="gc-ats">'+ORDER.filter(k=>v.picked.has(k)).map(k=>'<button type="button" class="gc-at" data-gc-drop="'+k+'" aria-label="Bỏ tệp '+SHORT[k]+'"><i>PDF</i><span>'+SHORT[k]+'</span>'+I.x+'</button>').join('')+'</div>':'')+
      '<textarea data-gc-text rows="2" maxlength="400" placeholder="Nhập câu trả lời…" aria-label="Câu trả lời"></textarea>'+
      '<div class="gc-bar"><button type="button" class="gc-clip" data-gc-attach aria-label="Đính kèm tệp">'+I.clip+(n?'<b>'+n+'</b>':'')+'</button><span>'+esc(v.hint)+'</span><button type="button" class="gc-send" data-gc-send aria-label="'+(v.state.k==='check'?'Đã xem Zalo, gửi lại':'Gửi')+'"'+(wait?' disabled':'')+'>'+I.up+'</button></div></div>'+
      '<button type="button" class="gc-skip" data-gc-skip'+(wait?' disabled':'')+'>Không cần trả lời</button>';
  }
  function sheetHtml(q,claim,picked){
    const ready=claim?.ma_trang_thai===READY;
    return '<button type="button" class="gc-dim" data-gc-sheet-close aria-label="Đóng"></button><div class="gc-sheet" role="dialog" aria-label="Đính kèm"><div class="gc-grab"></div><h4>Đính kèm</h4><p>'+(ready?'Chọn tệp gửi cho '+esc(who(q)):'Chỉ đính kèm được khi hồ sơ “Đã duyệt bảo lãnh”')+'</p>'+
      ORDER.map(k=>[k,FILES[k]]).map(([k,l])=>'<button type="button" class="gc-file" role="checkbox" aria-checked="'+picked.has(k)+'" data-gc-file="'+k+'"'+(ready?'':' disabled')+'><i>PDF</i><span><b>'+l+'</b><small>'+esc(claim?.bien_xe||'—')+' · lấy từ TPAX khi gửi</small></span><u>'+I.ok+'</u></button>').join('')+
      '<button type="button" class="gc-done" data-gc-sheet-close>'+(picked.size?'Đính kèm '+picked.size+' tệp':'Xong')+'</button></div>';
  }
  /* Lệnh gửi: chỉ tệp đã tích; đủ cả hai tệp thì hồ sơ tính là đã gửi gara */
  function changesFor(id,text,picked,check){
    const tep=ORDER.filter(k=>picked.has(k));
    return{traloi:id,text,tep,...(tep.length===2?{gara:1}:{}),...(check?{daKiemTra:1}:{})};
  }

  /* ---------- b459: nấc 2, tự trả lời gara hỏi trạng thái hồ sơ ----------
     autoGate là cổng an toàn DUY NHẤT: máy trung gian (gara-hoi.js) chép nguyên hàm này để quyết định có hẹn tự gửi hay không,
     app dùng lại để ghi lý do "chờ anh". Chỉ cần một điều kiện không đạt là chờ người duyệt. */
  const TU_EXT=214,TU_Y=['tien_do','duyet_gia'];
  const plateKey=v=>fold(v).replace(/[^a-z0-9]/g,'');
  const MONEY=/tiền|triệu|\d[\d.,]*\s*(k|tr|đ|đồng|vnđ|vnd|nghìn|ngàn)(?![\p{L}])/iu;
  const COMPLAIN=/khiếu nại|phàn nàn|vô lý|không đồng ý|bức xúc|xem lại|tại sao|sao lại/i;
  const PROMISE=/sẽ (được )?duyệt|duyệt ngay|trong (hôm nay|ngày)|ngày mai|chắc chắn/i;
  /* Câu trả lời phải nói đúng bước của hồ sơ; bước khác (HSBT, thanh toán, huỷ…) để người duyệt trả lời */
  function statusWords(claim){
    const t=fold(claim?.trang_thai);
    if(claim?.ma_trang_thai===READY||t.includes('bao lanh'))return{need:[['bao lanh']],deny:[]};
    if(t==='da duyet pasc')return{need:[['da duyet','da duoc duyet'],['phuong an','pasc']],deny:['bao lanh']};
    if(t==='cho duyet pasc')return{need:[['cho duyet'],['phuong an','pasc']],deny:['da duyet','duoc duyet','bao lanh']};
    if(t.startsWith('cho giam dinh'))return{need:[['cho giam dinh']],deny:['da duyet','duoc duyet','bao lanh']};
    if(t.startsWith('da giam dinh'))return{need:[['da giam dinh','da duoc giam dinh']],deny:['da duyet','duoc duyet','bao lanh']};
    return null;
  }
  /* v: {q, claim, cfg, sentGara, recent:{lastAt, today}, now}. Trả {ok, ly_do} hoặc {ok:true, tep, chac, text}; cfg tắt thì null */
  function autoGate(v){
    const{q,claim,cfg}=v,a=q?.ai||{},now=v.now??Date.now();
    if(!cfg?.auto_gui||!cfg?.tu_tra_loi)return null;
    const no=ly_do=>({ok:false,ly_do});
    const text=String(a.tra_loi||'').replace(/\s+/g,' ').trim(),hoi=String(q.noi_dung||''),at=new Date(q.tao_luc).getTime();
    if(!(at>=new Date(cfg.tu_bat_luc||0).getTime())||now-at>864e5)return no('tin đến trước lúc bật tự trả lời hoặc đã quá 1 ngày');
    if(!TU_Y.includes(a.y_dinh))return no('không phải câu hỏi trạng thái hồ sơ');
    if(q.anh_gui?.length)return no('tin có ảnh');
    if(MONEY.test(hoi))return no('tin có hỏi số tiền');
    if(COMPLAIN.test(hoi))return no('tin có ý thắc mắc, phàn nàn');
    const pk=plateKey(q.bien_so);
    if(pk.length<5||!plateKey(hoi).includes(pk))return no('tin chưa ghi rõ biển số');
    if(!claim||!q.so_hs||claim.so_hs!==q.so_hs||plateKey(claim.bien_xe)!==pk)return no('chưa khớp được đúng một hồ sơ');
    if(a.loi||a.bo||a.can_anh||a.gap)return no(a.can_anh?'AI cần anh quyết':a.gap?'tin gấp, anh xem trực tiếp':'câu AI soạn chưa khớp hồ sơ');
    const sw=statusWords(claim);
    if(!sw)return no('hồ sơ ở bước “'+(claim.trang_thai||'—')+'”, để anh trả lời');
    const chac=Number(a.chac);
    if(!Number.isFinite(chac))return no('AI chưa chấm độ chắc chắn');
    if(chac<(cfg.tu_chac||90))return no('AI chỉ chắc '+Math.round(chac)+'%');
    if(!text)return no('chưa có câu soạn sẵn');
    const rk=plateKey(text);
    if(!rk.includes(pk))return no('câu soạn thiếu biển số');
    if(MONEY.test(text))return no('câu soạn có số tiền');
    if(/\d/.test(rk.replace(pk,'')))return no('câu soạn có con số khác biển số');
    if(PROMISE.test(text))return no('câu soạn hứa trước thời gian');
    const f=fold(text);
    if(!sw.need.every(g=>g.some(w=>f.includes(w)))||sw.deny.some(w=>f.includes(w)))return no('câu soạn chưa đúng bước “'+claim.trang_thai+'”');
    const tep=claim.ma_trang_thai===READY&&cfg.tu_kem_tep!==false&&a.gui_tep&&!v.sentGara?['08','14']:[];
    if(!tep.length&&/gửi kèm|đính kèm/i.test(text))return no('câu soạn nói gửi kèm tệp nhưng không kèm');
    const last=v.recent?.lastAt?new Date(v.recent.lastAt).getTime():0;
    if(last&&now-last<(cfg.tu_nghi_phut??30)*6e4)return no('vừa tự trả lời người này lúc '+time(last));
    if((v.recent?.today||0)>=(cfg.toi_da||20))return no('đã đủ '+(cfg.toi_da||20)+' tin tự gửi hôm nay');
    return{ok:true,tep,chac,text};
  }
  /* Thẻ "Sẽ tự gửi": q.tu_gui_luc do máy trung gian hẹn; người duyệt huỷ hoặc gửi ngay */
  const RING=106.8;
  function ringOf(at,cfg,now=Date.now()){
    const left=Math.max(0,new Date(at).getTime()-now),span=Math.max(1,(cfg?.cho_phut||5)*6e4),s=Math.ceil(left/1e3);
    return{text:left?Math.floor(s/60)+':'+String(s%60).padStart(2,'0'):'…',off:(RING*(1-Math.min(1,left/span))).toFixed(1)};
  }
  function pendHtml(q,claim,cfg,now=Date.now()){
    const r=ringOf(q.tu_gui_luc,cfg,now),due=new Date(q.tu_gui_luc).getTime()<=now,chac=Number(q.ai?.chac);
    return '<div class="gc-pend"><header><span class="gc-ring" data-gc-ring="'+esc(q.tu_gui_luc)+'"><svg viewBox="0 0 38 38" aria-hidden="true"><circle class="bg" cx="19" cy="19" r="17"/><circle class="fg" cx="19" cy="19" r="17" style="stroke-dashoffset:'+r.off+'"/></svg><i>'+r.text+'</i></span>'+
      '<span><b>'+(due?'Máy trung gian đang tự gửi…':'Sẽ tự gửi lúc '+time(q.tu_gui_luc))+'</b><small>Hỏi trạng thái · khớp hồ sơ '+esc(claim?.bien_xe||q.bien_so||'')+'</small></span>'+(Number.isFinite(chac)?'<em>AI chắc '+Math.round(chac)+'%</em>':'')+'</header>'+
      '<p>'+esc(q.ai?.tra_loi||'')+'</p>'+
      '<div class="gc-why"><span>'+I.ok+'Biển số có trong tin</span><span>'+I.ok+'Đúng trạng thái TPAX</span><span>'+I.ok+'Không nói số tiền</span></div>'+
      '<footer><button type="button" class="gc-no" data-gc-tuhuy'+(due?' disabled':'')+'>Huỷ, để em tự trả lời</button><button type="button" class="gc-go" data-gc-tugo'+(due?' disabled':'')+'>Gửi ngay</button></footer></div>';
  }
  const waitHtml=ly=>'<div class="gc-wait" role="status">'+I.warn+'<span><b>Chờ anh bấm:</b> '+esc(ly)+' nên không tự gửi</span></div>';
  const pending=q=>Boolean(q?.tu_gui_luc&&!q.tu_huy&&q.trang_thai==='moi');

  /* ---------- b447: màn quản lý toàn bộ tin nhắn, mỗi người một dòng ---------- */
  const TABS={bao:'Cần báo',cho:'Chờ trả lời',xong:'Đã trả lời',all:'Tất cả'};
  const fold=v=>String(v||'').normalize('NFD').replace(/[\u0300-\u036f]/g,'').replace(/[đĐ]/g,'d').toLowerCase();
  /* rows mới nhất trước; tep = Map(id câu -> số tệp đã gửi) */
  function inbox(rows,claims,tep,auto){
    const m=new Map();
    for(const r of rows||[]){
      const k=key(r);let c=m.get(k);if(!c)m.set(k,c={key:k,q:r,n:0,claim:null});
      if(r.trang_thai==='moi')c.n++;
      if(!c.claim&&r.so_hs)c.claim=claims?.get(r.so_hs)||null;
    }
    return [...m.values()].map(c=>{
      const q=c.q,files=tep?.get(q.id)?.length||0;
      const chip=c.n?(pending(q)?['Tự gửi '+time(q.tu_gui_luc),'a']:q.ai?.can_anh?['Cần anh quyết','w']:[c.claim?.trang_thai||'Chờ trả lời','']):
        q.trang_thai==='da_tra_loi'?(auto?.get(q.id)?['Tự trả lời'+(files?' · '+files+' tệp':''),'a']:[files?'Đã gửi '+files+' tệp':'Đã trả lời','g']):['Không cần trả lời','m'];
      const mine=!c.n&&q.trang_thai==='da_tra_loi'&&q.tra_loi;
      return{...c,chip,mine:Boolean(mine),text:mine?q.tra_loi:q.noi_dung};
    });
  }
  function search(list,tab,q){
    const want=fold(q).trim(),plate=want.replace(/[^a-z0-9]/g,'');
    return list.filter(c=>(tab==='all'||(tab==='cho')===(c.n>0))&&(!want||fold([who(c.q),c.q.chat,c.claim?.gara].join(' ')).includes(want)||
      (plate.length>2&&fold([c.claim?.bien_xe,c.q.bien_so].join('|')).replace(/[^a-z0-9|]/g,'').includes(plate))));
  }
  function boxFrame(){
    return '<div class="gc-top"><button type="button" class="gc-bk" data-gc-close aria-label="Quay lại">'+I.back+'</button><span>TASCO DLK · TIN NHẮN</span><button type="button" class="gc-gear" data-gc-cfg aria-label="Cài đặt gửi tự động">'+I.gear+'</button></div>'+
      '<div class="gc-flt"><label class="gc-find">'+I.find+'<input type="search" data-gc-q placeholder="Tìm tên, gara, biển số…" aria-label="Tìm tin nhắn" autocomplete="off"></label><div class="gc-seg" role="tablist" data-gc-tabs></div></div><div class="gc-ls" data-gc-list></div>';
  }
  function tabsHtml(list,tab,bao=0){
    const n=list.filter(c=>c.n).length;
    return Object.entries(TABS).map(([k,l])=>'<button type="button" role="tab" aria-selected="'+(k===tab)+'" data-gc-tab="'+k+'">'+l+(k==='cho'&&n?' · '+n:k==='bao'&&bao?' · '+bao:'')+'</button>').join('');
  }
  /* b452: báo trước cho gara. v: {b, claim, text, state:{k,text}, autoAt} */
  const LOAI={bao_lanh:{st:'Đã duyệt bảo lãnh',tep:['08','14']},pa:{st:'Đã duyệt phương án',tep:['08']}};
  const ago=(v,now=Date.now())=>{const m=Math.max(0,Math.round((now-new Date(v).getTime())/6e4));return m<1?'vừa xong':m<60?m+' phút trước':m<1440?Math.floor(m/60)+' giờ trước':day(v);};
  /* Giờ máy trung gian sẽ tự gửi mục này; rỗng = không tự gửi */
  function autoAt(b,cfg,now=Date.now()){
    if(!cfg?.auto_gui||!b.text||!(b.loai==='pa'?cfg.ev_pa:cfg.ev_bao_lanh))return'';
    const t=new Date(b.tao_luc).getTime();
    if(t<new Date(cfg.bat_luc).getTime()||now-t>864e5)return'';
    const due=new Date(Math.max(now,t+cfg.cho_phut*6e4)),hm=time(due);
    return hm<cfg.gio_tu||hm>cfg.gio_den?'Tự gửi từ '+cfg.gio_tu:'Tự gửi lúc '+hm;
  }
  function baoCard(v){
    const{b,claim}=v,wait=v.state.k==='wait',k=LOAI[b.loai];
    return '<article class="gc-nw" data-gc-bao="'+b.id+'"><header><b>'+esc(claim?.bien_xe||b.so_hs)+'</b><em>'+k.st+'</em></header><small>'+esc(claim?.gara||'Chưa rõ gara')+' · '+ago(b.tao_luc)+'</small>'+
      '<textarea data-gc-baotext="'+b.id+'" rows="3" maxlength="400" aria-label="Lời báo" placeholder="'+(b.text==null?'AI đang soạn…':'Nhập lời báo…')+'">'+esc(v.text)+'</textarea>'+
      '<div class="gc-fs">'+k.tep.map(x=>'<span><i>PDF</i>'+SHORT[x]+'</span>').join('')+'</div>'+
      (v.state.text?'<p class="gc-state is-'+v.state.k+'" role="status">'+esc(v.state.text)+'</p>':v.autoAt?'<p class="gc-state is-wait">'+esc(v.autoAt)+' · bấm Bỏ qua để huỷ</p>':'')+
      '<footer><button type="button" class="gc-no" data-gc-baoskip="'+b.id+'"'+(wait?' disabled':'')+'>Bỏ qua</button><button type="button" class="gc-go" data-gc-baosend="'+b.id+'"'+(wait?' disabled':'')+'>'+(v.state.k==='check'?'Đã xem Zalo, gửi lại':'Gửi cho gara')+'</button></footer></article>';
  }
  function sentHtml(rows,claims){
    return rows.length?'<h6>ĐÃ GỬI GẦN ĐÂY</h6>'+rows.map(b=>'<div class="gc-did"><b>'+esc(claims.get(b.so_hs)?.bien_xe||b.so_hs)+'</b><span>'+LOAI[b.loai].st+'</span><time>'+ago(b.gui_luc||b.tao_luc)+'</time></div>').join(''):'';
  }
  const HOURS=['07:30-17:30','07:00-19:00','00:00-23:59'],WAITS=[5,10,30],MAXES=[10,20,50],SURE=[90,95,85],RESTS=[30,60,10];
  const nextOf=(list,v)=>list[(list.indexOf(v)+1)%list.length];
  function cfgHtml(c){
    if(!c)return '<button type="button" class="gc-dim" data-gc-cfg-close aria-label="Đóng"></button><div class="gc-sheet gc-cfg" role="dialog" aria-label="Gửi tự động"><div class="gc-grab"></div><h4>Gửi tự động</h4><p>Đang tải cài đặt…</p></div>';
    const sw=(f,b,s)=>'<button type="button" class="gc-r" role="switch" aria-checked="'+Boolean(c[f])+'" data-gc-sw="'+f+'"><span><b>'+b+'</b><small>'+s+'</small></span><i class="gc-sw"></i></button>';
    const pick=(f,b,s,v)=>'<button type="button" class="gc-r" data-gc-pick="'+f+'"><span><b>'+b+'</b>'+(s?'<small>'+s+'</small>':'')+'</span><em>'+v+'</em></button>';
    return '<button type="button" class="gc-dim" data-gc-cfg-close aria-label="Đóng"></button><div class="gc-sheet gc-cfg" role="dialog" aria-label="Gửi tự động"><div class="gc-grab"></div><h4>Gửi tự động</h4>'+
      '<div class="gc-bx gc-main">'+sw('auto_gui','Tự động gửi cho gara',c.auto_gui?'Đang bật · máy trung gian tự gửi':'Đang tắt · mọi tin chờ anh bấm gửi')+'</div>'+
      '<h6>GỬI KHI</h6><div class="gc-bx">'+sw('ev_bao_lanh','Đã duyệt bảo lãnh','Gửi thông báo duyệt phương án và bảo lãnh')+sw('ev_pa','Đã duyệt phương án','Gửi thông báo duyệt phương án')+sw('tu_tra_loi','Gara hỏi trạng thái hồ sơ','AI đọc tin, tra hồ sơ rồi tự trả lời khi chắc chắn. Tin khó vẫn chờ anh')+'</div>'+
      '<h6>TỰ TRẢ LỜI GARA</h6><div class="gc-bx'+(c.tu_tra_loi?'':' is-off')+'">'+pick('tu_chac','AI chắc chắn từ','Thấp hơn mức này thì chờ anh bấm',(c.tu_chac||90)+'%')+
      sw('tu_kem_tep','Kèm tệp khi đã duyệt bảo lãnh','Gửi luôn thông báo PASC và bảo lãnh nếu gara chưa nhận')+pick('tu_nghi_phut','Nghỉ giữa 2 lần cùng gara','Gara nhắn liên tục thì chờ anh',(c.tu_nghi_phut??30)+' phút')+'</div>'+
      '<h6>GIỚI HẠN AN TOÀN</h6><div class="gc-bx"><div class="gc-r"><span><b>Người nhận</b><small>Đang thử: chỉ gửi vào chat này</small></span><em>Tài khoản chính</em></div>'+
      pick('gio','Khung giờ gửi','Ngoài giờ thì chờ đến giờ',c.gio_tu+' – '+c.gio_den)+pick('cho_phut','Chờ trước khi gửi','Trong lúc chờ anh bấm huỷ được',c.cho_phut+' phút')+pick('toi_da','Tối đa mỗi ngày','Tính chung báo trước và tự trả lời',c.toi_da+' tin')+'</div>'+
      '<p class="gc-note">Hỏi giá, số tiền, khiếu nại, ảnh, tin chưa rõ xe<br>hoặc hồ sơ đổi bước lúc chờ: luôn chờ anh duyệt.</p></div>';
  }
  function cfgPatch(c,field){
    if(field==='gio'){const[a,b]=nextOf(HOURS,c.gio_tu+'-'+c.gio_den).split('-');return{gio_tu:a,gio_den:b};}
    if(field==='cho_phut')return{cho_phut:nextOf(WAITS,c.cho_phut)};
    if(field==='toi_da')return{toi_da:nextOf(MAXES,c.toi_da)};
    if(field==='tu_chac')return{tu_chac:nextOf(SURE,c.tu_chac||90)};
    if(field==='tu_nghi_phut')return{tu_nghi_phut:nextOf(RESTS,c.tu_nghi_phut??30)};
    if(field==='tu_kem_tep')return{tu_kem_tep:c.tu_kem_tep===false};
    return{[field]:!c[field]};
  }
  function listHtml(list,tab,loaded){
    if(!list.length)return '<p class="gc-empty">'+(!loaded?'Đang tải…':tab==='cho'?'Không còn tin nào chờ trả lời.':'Không có tin nhắn phù hợp.')+'</p>';
    let last='';
    return list.map(c=>{
      const d=day(c.q.tao_luc),head=tab!=='cho'&&d!==last?'<h6>'+d+'</h6>':'';last=d;
      const plate=c.claim?.bien_xe||c.q.bien_so;
      return head+'<button type="button" class="gc-row'+(c.n?' is-new':'')+'" data-gc-open="'+esc(c.key)+'">'+avatar(c.q)+'<span class="gc-bd"><span class="gc-l1"><b>'+esc(who(c.q))+'</b><time>'+time(c.q.tao_luc)+'</time></span><small>'+esc(c.claim?.gara||(c.q.chat===who(c.q)?'Chưa rõ gara':c.q.chat))+'</small>'+
        '<span class="gc-pv">'+(c.mine?'<i>Bạn: </i>':'')+esc(c.text)+'</span><span class="gc-l3">'+(plate?'<strong>'+esc(plate)+'</strong>':'')+'<em class="'+c.chip[1]+'">'+esc(c.chip[0])+'</em>'+(c.n?'<u>'+c.n+'</u>':'')+'</span></span></button>';
    }).join('');
  }
  /* b446: vị trí bong bóng sau khi kéo: dính mép trái/phải, y = cách đáy. Luôn kẹp trong màn hình (xoay máy, đổi cỡ) */
  const POS='tascoGcPos',SIZE=56,EDGE=14;
  function place(pos,w,h){
    const side=pos?.side==='l'?'l':'r',y=Math.min(Math.max(Number(pos?.y)||98,16),Math.max(16,h-SIZE-60));
    return{side,y,top:y+SIZE/2>h/2};
  }
  /* ctx: {client(), checkRelay(minPatch), openClaim(so)} */
  let ctx=null,started=false,openInbox=null;
  function boot(c){
    ctx=c;if(started||!root.document)return;started=true;
    const doc=root.document,getDb=()=>ctx.client?.();
    const S={box:false,tab:'cho',find:'',bao:[],baoJobs:new Map(),cfg:null,setting:false,tep:new Map(),auto:new Map(),urls:new Map(),urlAt:0,loaded:false,sub:false,rows:[],claims:new Map(),jobs:new Map(),open:'',sheet:false,draft:new Map(),picked:new Map(),busy:new Set(),err:new Map(),seen:null,toast:0,toastId:0,live:null,loading:false,again:false,timer:0,db:null};
    const fab=doc.createElement('div');fab.className='gc-fab';fab.hidden=true;
    const view=doc.createElement('div');view.className='gc-chat';view.hidden=true;
    const allowed=()=>root.TascoFeatures?.isAdmin?.()===true;
    const list=()=>threads(S.rows);
    const current=()=>{
      const t=list().find(x=>x.key===S.open),q=t?.q||S.rows.find(r=>key(r)===S.open);
      return q?{t,q,claim:S.claims.get(q.so_hs)||null}:null;
    };
    /* Chưa chạm thì theo AI; chạm vào rồi thì giữ ý người duyệt */
    const pickedOf=(q,claim)=>{const p=S.picked.get(q.id);if(claim?.ma_trang_thai!==READY)return new Set();return p||new Set(q.ai?.gui_tep?ORDER:[]);};
    const textOf=q=>S.draft.has(q.id)?S.draft.get(q.id):q.ai?.tra_loi||'';
    const stateOf=q=>S.busy.has(q.id)?{k:'wait',text:'Đang kiểm tra máy trung gian…'}:S.err.get(q.id)||S.jobs.get(q.id)||{k:'new',text:''};

    let pos=null,drag=null,dragged=false;
    try{pos=JSON.parse(root.localStorage.getItem(POS)||'null');}catch(_){}
    /* Ở nửa trên thì neo theo mép trên và cho lời xem trước hiện BÊN DƯỚI bong bóng */
    function dock(){
      const h=root.innerHeight,p=place(pos,root.innerWidth,h),st=fab.style;
      st.left=p.side==='l'?EDGE+'px':'auto';st.right=p.side==='r'?EDGE+'px':'auto';
      st.top=p.top?(h-p.y-SIZE)+'px':'auto';st.bottom=p.top?'auto':p.y+'px';
      fab.classList.toggle('is-left',p.side==='l');fab.classList.toggle('is-top',p.top);
    }
    function move(e){
      if(!drag||e.pointerId!==drag.id)return;
      if(!drag.on){
        if(Math.hypot(e.clientX-drag.x,e.clientY-drag.y)<8)return; // rung tay khi chạm không tính là kéo
        drag.on=true;fab.querySelector('.gc-toast')?.remove();S.toastId=0;
        const b=fab.querySelector('.gc-bubble').getBoundingClientRect();drag.dx=drag.x-b.left;drag.dy=drag.y-b.top;
        fab.classList.remove('is-top');fab.classList.add('is-drag');
      }
      e.preventDefault();
      const x=Math.min(Math.max(e.clientX-drag.dx,4),root.innerWidth-SIZE-4),y=Math.min(Math.max(e.clientY-drag.dy,4),root.innerHeight-SIZE-4);
      Object.assign(fab.style,{left:x+'px',top:y+'px',right:'auto',bottom:'auto'});drag.at={x,y};
    }
    function drop(e){
      if(!drag||e.pointerId!==drag.id)return;
      const d=drag;drag=null;
      root.removeEventListener('pointermove',move);root.removeEventListener('pointerup',drop);root.removeEventListener('pointercancel',drop);
      if(!d.on)return;
      fab.classList.remove('is-drag');
      pos={side:d.at.x+SIZE/2<root.innerWidth/2?'l':'r',y:root.innerHeight-d.at.y-SIZE};
      try{root.localStorage.setItem(POS,JSON.stringify(pos));}catch(_){}
      dock();paintFab();
      dragged=true;root.setTimeout(()=>{dragged=false;},60); // thả chuột xong không coi là bấm mở
    }
    fab.addEventListener('pointerdown',e=>{
      if(drag||e.button>0||!e.target.closest('.gc-bubble'))return;
      drag={id:e.pointerId,x:e.clientX,y:e.clientY,on:false};
      root.addEventListener('pointermove',move,{passive:false});root.addEventListener('pointerup',drop);root.addEventListener('pointercancel',drop);
    });
    root.addEventListener('resize',()=>{if(!drag)dock();});

    function paintFab(){
      if(drag?.on)return; // đang kéo thì không vẽ lại dưới ngón tay
      const ts=list(),show=allowed()&&ts.length&&!S.open&&!S.box;
      const badge=doc.querySelector('[data-gc-count]');
      if(badge){const c=ts.length?String(ts.reduce((a,t)=>a+t.ids.length,0)):'';if(badge.textContent!==c)badge.textContent=c;if(badge.hidden!==!c)badge.hidden=!c;}
      fab.hidden=!show;if(!show)return;
      dock();
      const n=ts.reduce((a,t)=>a+t.ids.length,0),t=ts.find(x=>x.q.id===S.toastId);
      fab.innerHTML=(t?'<button type="button" class="gc-toast" data-gc-open="'+esc(t.key)+'"><b>'+esc(who(t.q))+' · '+time(t.q.tao_luc)+'</b><small>'+esc(S.claims.get(t.q.so_hs)?.gara||t.q.chat)+'</small><span>'+esc(t.q.noi_dung)+'</span></button>':'')+
        '<button type="button" class="gc-bubble" data-gc-open="'+esc(ts[0].key)+'" aria-label="'+n+' tin nhắn đang chờ">'+avatar(ts[0].q)+'<em>'+n+'</em></button>';
    }
    function paintView(){
      const v=S.open&&allowed()?current():null;
      if(!v){S.open='';S.sheet=false;if(S.box&&allowed())return paintBox();view.hidden=true;S.box=false;view.dataset.mode='';return;}
      if(view.dataset.mode!=='chat'){view.innerHTML='';view.dataset.mode='chat';}
      const {q,t,claim}=v,others=list().filter(x=>x.key!==S.open),old=view.querySelector('[data-gc-text]'),typing=old&&doc.activeElement===old,caret=typing?[old.selectionStart,old.selectionEnd]:null;
      const th=view.querySelector('.gc-th'),bottom=!th||th.scrollHeight-th.scrollTop-th.clientHeight<60,top=th?.scrollTop||0;
      view.hidden=false;
      const zoom=view.querySelector('.gc-zoom');
      view.innerHTML=headHtml(q,claim,others)+'<div class="gc-th"><div>'+historyHtml(S.rows.filter(r=>key(r)===S.open).slice(0,20),S.tep,S.claims,S.urls,S.auto)+'</div></div>'+
        '<div class="gc-dock">'+(!t?'<p class="gc-state is-sent" role="status">Đã xử lý xong tin này.</p>':pending(q)&&stateOf(q).k==='new'?pendHtml(q,claim,S.cfg):waitOf(q,claim)+dockHtml({claim,picked:pickedOf(q,claim),state:stateOf(q),hint:hint(q)}))+'</div>'+(S.sheet&&t?sheetHtml(q,claim,pickedOf(q,claim)):'');
      if(zoom)view.append(zoom);
      const area=view.querySelector('[data-gc-text]');
      if(area){area.value=textOf(q);area.dataset.id=q.id;if(typing){area.focus({preventScroll:true});area.setSelectionRange(...caret);}}
      const now=view.querySelector('.gc-th');now.scrollTop=bottom?now.scrollHeight:top;
    }
    /* Khung danh sách dựng một lần để ô tìm không mất chữ, mất bàn phím khi có tin mới */
    function paintBox(){
      view.hidden=false;
      if(view.dataset.mode!=='box'){view.innerHTML=boxFrame();view.dataset.mode='box';view.querySelector('[data-gc-q]').value=S.find;}
      const all=inbox(S.rows,S.claims,S.tep,S.auto),ls=view.querySelector('[data-gc-list]'),top=ls.scrollTop;
      const wait=S.bao.filter(b=>b.trang_thai==='moi');
      view.querySelector('[data-gc-tabs]').innerHTML=tabsHtml(all,S.tab,wait.length);
      const act=doc.activeElement,typing=act?.dataset?.gcBaotext,caret=typing?[act.selectionStart,act.selectionEnd]:null;
      if(S.tab==='bao'){
        const q=fold(S.find).trim(),hit=b=>!q||fold([S.claims.get(b.so_hs)?.bien_xe,S.claims.get(b.so_hs)?.gara,b.so_hs].join(' ')).replace(/[-.]/g,'').includes(q.replace(/[-.]/g,''));
        const cards=wait.filter(hit).map(b=>baoCard({b,claim:S.claims.get(b.so_hs),text:baoText(b),state:baoState(b),autoAt:autoAt(b,S.cfg)})).join('');
        ls.innerHTML=(cards||'<p class="gc-empty">'+(S.loaded?'Chưa có hồ sơ mới duyệt cần báo.':'Đang tải…')+'</p>')+sentHtml(S.bao.filter(b=>b.trang_thai==='da_gui'&&hit(b)).slice(0,10),S.claims);
      }else ls.innerHTML=listHtml(search(all,S.tab,S.find),S.tab,S.loaded);
      ls.scrollTop=top;
      if(typing){const a=ls.querySelector('[data-gc-baotext="'+typing+'"]');if(a){a.focus({preventScroll:true});a.setSelectionRange(...caret);}}
      // chỉ vẽ lại bảng cài đặt khi nội dung đổi, tránh chớp và mất vị trí cuộn
      const sheet=view.querySelector(':scope > .gc-cfg'),want=S.setting?cfgHtml(S.cfg):'';
      if(!sheet||sheet.dataset.html!==want){
        const top2=sheet?.scrollTop||0;
        view.querySelectorAll(':scope > .gc-dim,:scope > .gc-sheet').forEach(n=>n.remove());
        if(want){const t=doc.createElement('div');t.innerHTML=want;view.append(...t.children);const n=view.querySelector(':scope > .gc-cfg');n.dataset.html=want;n.scrollTop=top2;if(sheet)n.style.animation='none';}
      }
    }
    /* b459: lý do không tự gửi. Máy trung gian ghi ai.ly_do_cho; chưa có thì app tự chấm cùng cổng autoGate */
    function recentOf(q){
      const mine=S.rows.filter(r=>r.chat===q.chat&&S.auto.has(r.id)).map(r=>S.auto.get(r.id).at).filter(Boolean).sort().reverse();
      const d0=new Date();d0.setHours(0,0,0,0);
      return{lastAt:mine[0]||null,today:[...S.auto.values()].filter(a=>new Date(a.at)>=d0).length};
    }
    function waitOf(q,claim){
      if(!S.cfg?.auto_gui||!S.cfg?.tu_tra_loi||!q.ai||q.tu_huy)return'';
      if(q.ai.ly_do_cho)return waitHtml(q.ai.ly_do_cho);
      const g=autoGate({q,claim,cfg:S.cfg,recent:recentOf(q)});
      return g&&!g.ok?waitHtml(g.ly_do):'';
    }
    const baoText=b=>S.draft.has('b'+b.id)?S.draft.get('b'+b.id):b.text||'';
    const baoState=b=>S.busy.has('b'+b.id)?{k:'wait',text:'Đang kiểm tra máy trung gian…'}:S.err.get('b'+b.id)||S.baoJobs.get(b.id)||{k:'new',text:''};
    const paint=()=>{paintFab();paintView();};

    async function load(){
      const db=getDb();if(!db||!allowed()){S.rows=[];return;}
      if(S.db!==db){S.db=db;S.sub=false;S.live=db.channel?.('tpax-zalo-chat').on('postgres_changes',{event:'*',schema:'public',table:HOI},()=>void refresh()).on('postgres_changes',{event:'*',schema:'public',table:BAO},()=>void refresh()).subscribe(st=>{S.sub=st==='SUBSCRIBED';});}
      const r=await db.from(HOI).select('id,chat,nguoi,anh,anh_gui,noi_dung,bien_so,so_hs,ai,tra_loi,trang_thai,tao_luc,tu_gui_luc,tu_huy').order('id',{ascending:false}).limit(S.box?300:80); // chỉ tải dài khi đang mở danh sách
      if(r.error)throw r.error;S.rows=r.data||[];S.loaded=true;
      if(S.box||S.open){
        const d=await db.from('tpax_jobs').select('changes,created_at').eq('kind',KIND).eq('status','done').not('changes->>traloi','is',null).order('created_at',{ascending:false}).limit(200);
        if(!d.error){S.tep=new Map((d.data||[]).map(x=>[Number(x.changes?.traloi),x.changes?.tep||[]]));S.auto=new Map((d.data||[]).filter(x=>x.changes?.auto).map(x=>[Number(x.changes.traloi),{chac:Number(x.changes.chac)||0,at:x.created_at}]));}
      }
      if(S.open){
        if(Date.now()-S.urlAt>3e6){S.urls=new Map();S.urlAt=Date.now();} // đường dẫn sống 1 giờ
        const can=S.rows.filter(x=>key(x)===S.open).slice(0,20).flatMap(x=>x.anh_gui||[]).filter(p=>!S.urls.has(p));
        const cld=can.filter(p=>p.startsWith('cld:')),cu=can.filter(p=>!p.startsWith('cld:'));
        if(cld.length){const u=await db.functions.invoke('tasco-tpax-zalo-anh',{body:{action:'zalo-urls',paths:cld}});if(!u.error)for(const [p,url] of Object.entries(u.data?.urls||{}))S.urls.set(p,url);}
        if(cu.length){const u=await db.storage.from('zalo-anh').createSignedUrls(cu,3600);if(!u.error)for(const x of u.data||[])if(x.signedUrl)S.urls.set(x.path,x.signedUrl);}
      }
      if(S.box||S.open){const c=await db.from(CFG).select('*').eq('id',1);if(!c.error)S.cfg=c.data?.[0]||null;}
      if(S.box){
        const b=await db.from(BAO).select('id,so_hs,loai,text,trang_thai,tao_luc,gui_luc').in('trang_thai',['moi','da_gui']).order('id',{ascending:false}).limit(60);if(!b.error)S.bao=b.data||[];
        const j=await db.from('tpax_jobs').select('status,result,changes').eq('kind',KIND).not('changes->>bao','is',null).order('created_at',{ascending:false}).limit(100);
        if(!j.error)S.baoJobs=new Map(S.bao.filter(x=>x.trang_thai==='moi').map(x=>[x.id,root.TascoTpaxGaraSend.sendState((j.data||[]).filter(y=>String(y.changes?.bao)===String(x.id)))]));
      }
      const so=[...new Set([...S.rows,...S.bao].map(x=>x.so_hs).filter(Boolean))],ids=list().map(t=>t.q.id);
      if(so.length){const c=await db.from('tpax_claims').select('so_hs,bien_xe,gara,ma_trang_thai,trang_thai').in('so_hs',so);if(c.error)throw c.error;S.claims=new Map((c.data||[]).map(x=>[x.so_hs,x]));}
      if(ids.length){
        const j=await db.from('tpax_jobs').select('status,result,changes').eq('kind',KIND).not('changes->>traloi','is',null).order('created_at',{ascending:false}).limit(100);if(j.error)throw j.error;
        const sendState=root.TascoTpaxGaraSend.sendState,xong=[];
        S.jobs=new Map(ids.map(id=>{const st=sendState((j.data||[]).filter(x=>String(x.changes?.traloi)===String(id)));if(st.k==='sent')xong.push(id);return[id,st];}));
        /* Đã gửi mà câu hỏi còn "mới" (máy trung gian ghi hụt): tự đóng, không cho gửi lần hai */
        if(xong.length){await db.from(HOI).update({trang_thai:'da_tra_loi'}).in('id',xong);S.rows=S.rows.map(x=>xong.includes(x.id)?{...x,trang_thai:'da_tra_loi'}:x);}
      }
      const top=list()[0]?.q.id||0;
      if(S.seen!==null&&top>S.seen){S.toastId=top;root.clearTimeout(S.toast);S.toast=root.setTimeout(()=>{S.toastId=0;paintFab();},7000);}
      S.seen=Math.max(S.seen||0,top);
    }
    async function refresh(){
      if(S.loading){S.again=true;return;}S.loading=true;
      try{do{S.again=false;await load();paint();}while(S.again);}catch(_){/* lượt sau đọc lại */}
      S.loading=false;
    }
    const tick=()=>{root.clearTimeout(S.timer);if(!doc.hidden&&!S.busy.size)void refresh();const wait=[...S.jobs.values(),...S.baoJobs.values()].some(s=>s.k==='wait')||S.rows.some(r=>r.trang_thai==='moi'&&!r.ai&&Date.now()-new Date(r.tao_luc).getTime()<18e4)||S.rows.some(pending)/* quá 3 phút chưa có câu soạn thì thôi đọc dồn */;S.timer=root.setTimeout(tick,wait?3000:S.sub?60000:15000);/* đã có realtime thì đọc thưa lại, đỡ tốn băng thông */};

    /* Đóng các câu chờ của cùng người (câu cũ đã được trả lời chung, hoặc không cần trả lời) */
    const closeIds=async ids=>{if(!ids.length)return null;const r=await S.db.from(HOI).update({trang_thai:'bo_qua'}).in('id',ids).eq('trang_thai','moi');return r.error;};
    async function send(){
      const v=current();if(!v?.t)return;
      const {q,t,claim}=v,st=stateOf(q),picked=pickedOf(q,claim),text=textOf(q).replace(/\s+/g,' ').trim();
      if(S.busy.has(q.id)||st.k==='wait')return;
      if(!text){S.err.set(q.id,{k:'fail',text:'Chưa có câu trả lời để gửi.'});return paint();}
      const check=S.jobs.get(q.id)?.k==='check';
      S.busy.add(q.id);S.err.delete(q.id);S.draft.set(q.id,text);S.picked.set(q.id,picked);paint();
      try{
        await ctx.checkRelay(MIN_EXT);
        await load();
        const now=S.rows.find(r=>r.id===q.id);
        if(now?.trang_thai==='moi'&&S.jobs.get(q.id)?.k!=='wait'){
          /* Hồ sơ đổi bước giữa lúc xem và lúc bấm: cho xem lại, chưa gửi */
          if((S.claims.get(q.so_hs)?.ma_trang_thai||'')!==(claim?.ma_trang_thai||''))throw Error('Hồ sơ vừa đổi trạng thái, hãy đọc lại rồi bấm gửi.');
          const r=await S.db.from('tpax_jobs').insert({kind:KIND,so_hs:q.so_hs||NO_CLAIM,changes:changesFor(q.id,text,picked,check),before:{}});
          if(r.error)throw r.error;
          await closeIds(t.ids.filter(id=>id!==q.id));
          await load();
        }
      }catch(e){S.err.set(q.id,{k:check?'check':'fail',text:'Chưa gửi: '+(e.message||e)});}
      S.busy.delete(q.id);paint();tick();
    }
    /* b459: huỷ giờ hẹn tự gửi (máy trung gian kiểm tra lại tu_huy ngay trước khi gửi) */
    async function tuHuy(go){
      const v=current();if(!v?.t||!pending(v.q))return;
      const r=await S.db.from(HOI).update({tu_huy:true}).eq('id',v.q.id).eq('trang_thai','moi');
      if(r.error){S.err.set(v.q.id,{k:'fail',text:'Chưa huỷ được tự gửi: '+r.error.message});return paint();}
      S.rows=S.rows.map(x=>x.id===v.q.id?{...x,tu_huy:true}:x);paint();
      if(go)return send();
    }
    async function skip(){
      const v=current();if(!v?.t)return;
      const error=await closeIds(v.t.ids);
      if(error){S.err.set(v.q.id,{k:'fail',text:'Chưa bỏ qua được: '+error.message});return paint();}
      S.rows=S.rows.map(r=>v.t.ids.includes(r.id)?{...r,trang_thai:'bo_qua'}:r);S.open=S.box?'':list()[0]?.key||'';paint();
    }
    async function sendBao(id){
      const k='b'+id,b=S.bao.find(x=>x.id===id);if(!b||S.busy.has(k)||baoState(b).k==='wait')return;
      const text=baoText(b).replace(/\s+/g,' ').trim(),check=S.baoJobs.get(id)?.k==='check';
      if(!text){S.err.set(k,{k:'fail',text:'Chưa có lời báo để gửi.'});return paint();}
      S.busy.add(k);S.err.delete(k);S.draft.set(k,text);paint();
      try{
        await ctx.checkRelay(BAO_EXT);await load();
        if(S.bao.find(x=>x.id===id)?.trang_thai==='moi'&&S.baoJobs.get(id)?.k!=='wait'){
          const r=await S.db.from('tpax_jobs').insert({kind:KIND,so_hs:b.so_hs,changes:{bao:id,text,tep:LOAI[b.loai].tep,...(check?{daKiemTra:1}:{})},before:{}});
          if(r.error)throw r.error;
          await load();
        }
      }catch(e){S.err.set(k,{k:check?'check':'fail',text:'Chưa gửi: '+(e.message||e)});}
      S.busy.delete(k);paint();tick();
    }
    async function skipBao(id){
      const r=await S.db.from(BAO).update({trang_thai:'bo_qua'}).eq('id',id).eq('trang_thai','moi');
      if(r.error){S.err.set('b'+id,{k:'fail',text:'Chưa bỏ qua được: '+r.error.message});return paint();}
      S.bao=S.bao.filter(x=>x.id!==id);paint();
    }
    async function setCfg(field){
      const old=S.cfg;if(!old)return;
      const patch=cfgPatch(old,field);
      if(patch.auto_gui)patch.bat_luc=new Date().toISOString();
      if(patch.tu_tra_loi)patch.tu_bat_luc=new Date().toISOString(); // chỉ tự trả lời tin đến SAU lúc bật
      S.cfg={...old,...patch};paintView();
      try{
        if(patch.auto_gui)await ctx.checkRelay(BAO_EXT);
        if(patch.tu_tra_loi)await ctx.checkRelay(TU_EXT);
        const r=await S.db.from(CFG).update(patch).eq('id',1);if(r.error)throw r.error;
      }catch(e){S.cfg=old;paintView();root.alert?.('Chưa lưu được cài đặt: '+(e.message||e));}
    }
    function click(e){
      const on=s=>e.target.closest(s);let el;
      if((el=on('[data-gc-open]'))){S.open=el.dataset.gcOpen;S.sheet=false;S.toastId=0;view.innerHTML='';paint();return void refresh();}
      if(on('[data-gc-cfg]')){S.setting=true;doc.activeElement?.blur?.();paintView();return void refresh();}
      if(on('[data-gc-cfg-close]')){S.setting=false;return paintView();}
      if((el=on('[data-gc-sw]')))return void setCfg(el.dataset.gcSw);
      if((el=on('[data-gc-pick]')))return void setCfg(el.dataset.gcPick);
      if((el=on('[data-gc-baosend]')))return void sendBao(Number(el.dataset.gcBaosend));
      if((el=on('[data-gc-baoskip]')))return void skipBao(Number(el.dataset.gcBaoskip));
      if(on('[data-gc-close]')){S.setting=false;if(S.open)S.open='';else S.box=false;return paint();} // đang chat mở từ danh sách thì về danh sách
      if((el=on('[data-gc-tab]'))){S.tab=el.dataset.gcTab;return paintView();}
      if((el=on('[data-gc-claim]'))){S.open='';S.box=false;paint();return void ctx.openClaim(el.dataset.gcClaim);}
      if((el=on('[data-gc-pic]'))){const z=doc.createElement('button');z.type='button';z.className='gc-zoom';z.setAttribute('data-gc-unzoom','');z.setAttribute('aria-label','Đóng ảnh');const i=doc.createElement('img');i.src=el.dataset.gcPic;z.append(i);view.append(z);return;}
      if((el=on('[data-gc-unzoom]')))return el.remove();
      const v=current();if(!v)return;
      if(on('[data-gc-attach]')){S.sheet=true;doc.activeElement?.blur?.();return paintView();}
      if(on('[data-gc-sheet-close]')){S.sheet=false;return paintView();}
      if((el=on('[data-gc-file]'))||(el=on('[data-gc-drop]'))){const k=el.dataset.gcFile||el.dataset.gcDrop,p=new Set(pickedOf(v.q,v.claim));p.has(k)?p.delete(k):p.add(k);S.picked.set(v.q.id,p);return paintView();}
      if(on('[data-gc-send]'))return void send();
      if(on('[data-gc-tuhuy]'))return void tuHuy(false);
      if(on('[data-gc-tugo]'))return void tuHuy(true);
      if(on('[data-gc-skip]'))return void skip();
    }
    const stop=e=>e.stopPropagation(); // không để các bảng bên dưới hiểu nhầm thao tác trong khung chat
    for(const host of [fab,view]){host.addEventListener('click',e=>{stop(e);if(dragged&&host===fab)return;click(e);});['touchstart','touchend','pointerdown'].forEach(t=>host.addEventListener(t,stop,{passive:true}));}
    view.addEventListener('input',e=>{if(e.target.closest('[data-gc-q]')){S.find=e.target.value;return paintView();}const a=e.target.closest('[data-gc-text]');if(a)S.draft.set(Number(a.dataset.id),a.value);const n=e.target.closest('[data-gc-baotext]');if(n)S.draft.set('b'+n.dataset.gcBaotext,n.value);});
    view.addEventListener('error',e=>{if(e.target.tagName==='IMG')e.target.remove();},true);
    fab.addEventListener('error',e=>{if(e.target.tagName==='IMG')e.target.remove();},true);
    doc.body.append(fab,view);
    openInbox=()=>{if(!allowed())return;S.box=true;S.open='';S.tab=list().length?'cho':'all';paint();void refresh();};
    root.setInterval(()=>{const g=!view.hidden&&view.querySelector('[data-gc-ring]');if(!g)return;const r=ringOf(g.dataset.gcRing,S.cfg);g.querySelector('i').textContent=r.text;g.querySelector('.fg').style.strokeDashoffset=r.off;},1000);
    root.addEventListener('tasco:features',tick);
    doc.addEventListener('visibilitychange',()=>{if(!doc.hidden)tick();});
    tick();
  }
  return {TU_EXT,autoGate,statusWords,pendHtml,ringOf,waitHtml,BAO_EXT,baoCard,autoAt,cfgHtml,cfgPatch,MIN_EXT,NO_CLAIM,openBox:()=>openInbox?.(),inbox,search,listHtml,place,threads,hint,historyHtml,headHtml,dockHtml,sheetHtml,changesFor,initials,boot};
});
