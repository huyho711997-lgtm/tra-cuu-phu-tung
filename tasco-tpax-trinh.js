/* b311: "Trình bồi thường / bảo lãnh" sau khi duyệt phương án sửa chữa, qua máy trung gian.
   Đọc: bt_load -> tpax_catalog k='bt:'+so_hs. Sửa số vụ / giảm trừ: bt_save. Trình: bt_submit (chỉ sau khi người dùng xác nhận). Không duyệt. */
(function(root){
  'use strict';
  /* 07 Đã duyệt PASC: trình bồi thường · 09 Đã duyệt HSBT: trình bảo lãnh */
  const stepOf=code=>code==='TPAX/TTHS/07'?'bt':code==='TPAX/TTHS/09'?'bl':'';
  const NAME={BOI_THUONG:'bồi thường',BOI_THUONG_BAO_LANH:'bồi thường kèm bảo lãnh',BAO_LANH:'bảo lãnh'};
  const fmt=n=>Math.round(Number(n)||0).toLocaleString('vi-VN');
  const actions=s=>s.step==='bl'?[['BAO_LANH','Thư bảo lãnh thanh toán']]:[['BOI_THUONG_BAO_LANH','Bồi thường kèm bảo lãnh'],['BOI_THUONG','Chỉ bồi thường']];
  const actBlock=(s,h)=>h==='BOI_THUONG_BAO_LANH'&&!s.co_bl?(s.so_xe>1?'Hồ sơ từ 2 xe bảo lãnh riêng từng xe':'Hồ sơ này không có bảo lãnh'):'';
  const defaultAct=s=>s.step==='bl'?'BAO_LANH':s.co_bl?'BOI_THUONG_BAO_LANH':'BOI_THUONG';
  const draftOf=c=>({vu:c.so_vu,mt:c.mt_vu,rows:Object.fromEntries(c.rows.map(r=>[r.bt,{kh:r.kh,gt:r.gt,nn:r.nn||''}]))});
  const dirtyOf=(c,d)=>!!(c&&d)&&(d.vu!==c.so_vu||d.mt!==c.mt_vu||c.rows.some(r=>{const x=d.rows[r.bt];return x.kh!==r.kh||x.gt!==r.gt||x.nn!==(r.nn||'');}));
  const pct=v=>{const t=String(v??'').trim().replace(',','.');if(t==='')return 0;return /^\d{1,3}(\.\d{1,2})?$/.test(t)&&Number(t)<=100?Number(t):NaN;};
  function errors(c,d){
    for(const r of c.rows){const x=d.rows[r.bt];if(!Number.isFinite(x.kh)||!Number.isFinite(x.gt))return r.ten+': % phải từ 0 đến 100.';if(x.gt>0&&!x.nn)return 'Chọn nguyên nhân giảm trừ.';}
    return '';
  }
  // Dòng tiền: tiền duyệt trừ dần ra số bồi thường, đúng các số TPAX đã lưu
  function breakdown(s){
    const t=s.calc&&s.calc.tt;if(!t||!t.tien_duyet_gia)return null;
    const n=k=>Number(t[k])||0,pcts=new Set(s.calc.rows.map(r=>r.gt)),one=pcts.size===1?[...pcts][0]:0;
    const minus=[['Giảm giá',n('tien_giam_gia')],['Khấu hao',n('tien_khau_hao')],['Giảm trừ bồi thường'+(one?' ('+String(one).replace('.',',')+'%)':''),n('tien_giam_tru')],['Giảm trừ lỗi',n('tien_giam_tru_loi')],['Giảm trừ khác',n('tien_giam_tru_khac')],['Miễn thường khách hàng chịu',n('tien_mien_thuong_sau_thue')],['Đối trừ thanh lý',n('tien_dtru_thanh_ly')],['Đối trừ người thứ ba',n('tien_dtru_ntba')]].filter(x=>x[1]>0);
    const rest=n('tien_duyet_gia')-minus.reduce((a,x)=>a+x[1],0)+n('tien_thue')-(Number(s.tien)||0);
    return {gross:n('tien_duyet_gia'),minus,tax:n('tien_thue'),rest:Math.abs(rest)>1?rest:0};
  }
  const oldExt=m=>/chưa được hỗ trợ|bản cũ|chưa có lệnh|chưa nhận loại lệnh/i.test(m)?'Extension trên máy trung gian chưa có lệnh trình bồi thường. Hãy chờ extension tự nạp bản 1.35.143 rồi thử lại.':m;
  /* Thẻ mở màn trình, đặt đầu tab Duyệt */
  /* b316: thẻ gộp ở tab Làm PASC khi hồ sơ đã qua bước lập phương án: số tiền, tiến trình và nút trình.
     o = {step, stage:{wait,go,title,sub}, sub, n, gara, proposal, net}; icons = {shield, lock, ok} */
  function pascCard(o,{esc,icons}){
    const sg=o.stage||{},at=o.step==='bt'?2:o.step==='bl'?3:-1,money=v=>v==null?'<em>Chưa tính</em>':fmt(v);
    const cut=o.gara!=null&&o.net!=null&&o.gara>o.net?o.gara-o.net:0;
    const amt=o.n?'<div class="bp-amt"><small>Sau giảm</small><strong>'+(o.net==null?'<em>Chưa tính</em>':fmt(o.net)+'<i>đ</i>')+'</strong></div><dl class="bp-nums"><div><dt>Gara báo</dt><dd>'+money(o.gara)+'</dd></div><div><dt>Đề xuất</dt><dd>'+money(o.proposal)+'</dd></div><div class="is-cut"><dt>Giảm được</dt><dd>'+(cut?fmt(cut):'0')+'</dd></div></dl>':'';
    const flow=at<0?'<div class="bp-note"><b>'+esc(sg.title||'')+'</b><p>'+esc(sg.sub||'')+'</p></div>':
      '<ol class="bp-steps" aria-label="Tiến trình hồ sơ">'+['Làm PASC','Duyệt PASC','Bồi thường','Bảo lãnh'].map((l,i)=>'<li class="'+(i<at?'is-done':i===at?'is-now':'')+'"'+(i===at?' aria-current="step"':'')+'><i>'+(i<at?icons.ok:i+1)+'</i><span>'+l+'</span></li>').join('')+'</ol>';
    const main=at>=0?'<button type="button" class="bp-main" data-bt-open>Trình '+(o.step==='bt'?'bồi thường':'bảo lãnh')+'</button>':'';
    const acts=main+(sg.wait?'<button type="button" class="bp-sec" data-st-open>Hủy trình để sửa</button>':'')+(sg.go?'<button type="button" class="'+(main||sg.wait?'bp-sec':'bp-main')+'" data-go-tab="duyet">'+(main?'Xem duyệt giá':'Tới Duyệt giá')+'</button>':'');
    return '<section class="tp-bp"><header><i>'+icons.shield+'</i><div><b>Phương án sửa chữa</b><small>'+esc(o.sub||'')+'</small></div><em>'+icons.lock+'Chỉ xem</em></header>'+amt+flow+
      (acts?'<div class="bp-acts">'+acts+'</div>':'')+(at>=0?'<p class="bp-foot">Muốn làm lại phương án thì xóa phê duyệt trên TPAX trước.</p>':'')+'</section>';
  }

  function open(host,so){
    const {esc,I,client,job,toast,viewport,swipe,plate,reasons=[]}=host;
    if(document.querySelector('.tp-pl'))return;
    const st={s:null,d:null,each:false,hd:'',nd:'Kính trình',busy:'',msg:'',mk:'',ask:false,sent:false};
    const bg=document.createElement('div');bg.className='dr-sheet-bg tp-view tp-pl tp-bt';
    bg.innerHTML='<div class="dr-sheet" role="dialog" aria-modal="true" aria-label="Trình hồ sơ"><div class="dr-sheet-h"><h4>Trình hồ sơ</h4><button type="button" data-x aria-label="Đóng">'+I.x+'</button></div><div class="tp-vb pl-body"></div><footer class="pl-foot"></footer></div>';
    document.body.appendChild(bg);const release=viewport(bg),q=x=>bg.querySelector(x);let closed=false;
    const close=()=>{if(closed)return;closed=true;release();bg.remove();};
    const leave=()=>{if(st.busy==='submit'||st.busy==='save')return toast('Đang ghi lên TPAX, hãy chờ xong.');close();};
    const calc=()=>st.s&&st.s.calc&&st.s.calc.rows&&st.s.calc.rows.length?st.s.calc:null;
    const dirty=()=>!!calc()&&!calc().khoa&&dirtyOf(calc(),st.d);
    const readSnap=async()=>{const r=await client.from('tpax_catalog').select('v').eq('k','bt:'+so).maybeSingle();if(r.error)throw r.error;return r.data?.v||null;};
    const adopt=s=>{st.s=s;s.ls=s.ls||[];s.cap=s.cap||[];st.d=s.calc&&s.calc.rows&&s.calc.rows.length?draftOf(s.calc):null;if(!st.hd||!actions(s).some(([k])=>k===st.hd)||actBlock(s,st.hd))st.hd=defaultAct(s);};
    const load=async()=>{
      if(st.busy)return;st.busy='load';st.msg='';st.ask=false;paint();
      try{const w=await job('bt_load',{},60);if(!w.ok)throw Error(w.msg);const s=await readSnap();if(!s)throw Error('Không thấy dữ liệu máy trung gian vừa đọc.');adopt(s);st.sent=false;}
      catch(e){st.msg=oldExt(String(e.message||e));st.mk='err';}
      st.busy='';paint();
    };
    const submit=async()=>{
      if(st.busy||!st.s||st.sent)return;st.busy='submit';st.msg='';st.ask=false;paint();
      try{
        const at=st.s.at,w=await job('bt_submit',{hanh_dong:st.hd,nd:st.nd.trim(),expect:st.s.tien,sig:st.s.sig},160),slow=/Chờ quá lâu/.test(w.msg||'');
        /* Chưa rõ kết quả thì khóa nút trình cho tới khi đọc lại TPAX */
        if(slow){st.sent=true;throw Error('Máy trung gian chưa trả kết quả. Hãy bấm Đọc lại TPAX để xem đã trình hay chưa, đừng gửi lại ngay.');}
        const s=await readSnap().catch(()=>null);if(s&&s.at!==at)adopt(s);
        if(!w.ok){st.sent=/kiểm tra trên TPAX/.test(w.msg||'');throw Error(oldExt(w.msg));}
        st.sent=true;st.msg=w.msg;st.mk='ok';host.after?.();
      }catch(e){st.msg=String(e.message||e);st.mk='err';}
      st.busy='';paint();q('.pl-body').scrollTop=0;
    };
    const save=async()=>{
      if(st.busy||!dirty())return;const c=calc(),d=st.d,err=errors(c,d);if(err)return toast(err);
      st.busy='save';st.msg='';st.ask=false;paint();
      try{
        const at=st.s.at,w=await job('bt_save',{sig:st.s.sig,plan:{so_vu:d.vu,mt_vu:d.mt,rows:c.rows.map(r=>({bt:r.bt,hang_muc:r.hang_muc,...d.rows[r.bt]}))}},160);
        if(/Chờ quá lâu/.test(w.msg||'')){st.sent=true;throw Error('Máy trung gian chưa trả kết quả. Hãy bấm Đọc lại TPAX để xem đã lưu hay chưa.');}
        const s=await readSnap().catch(()=>null);if(s&&s.at!==at){const keep=st.d;adopt(s);if(!w.ok&&keep&&st.d&&c.rows.every(r=>st.d.rows[r.bt]))st.d=keep;}
        if(!w.ok){st.sent=/đọc lại TPAX/.test(w.msg||'');throw Error(oldExt(w.msg));}
        st.msg=w.msg;st.mk='ok';host.after?.();
      }catch(e){st.msg=String(e.message||e);st.mk='err';}
      st.busy='';paint();q('.pl-body').scrollTop=0;
    };
    const note=(k,t,x)=>'<div class="pl-note is-'+k+'" role="status">'+(k==='ok'?I.check:k==='wait'?'<i class="tp-docup-spin"></i>':'')+'<span><b>'+esc(t)+'</b>'+(x?'<small>'+esc(x)+'</small>':'')+'</span></div>';
    const ready=()=>st.s&&!st.s.chan&&!st.sent&&!dirty()&&st.nd.trim()&&!actBlock(st.s,st.hd);
    const same=f=>{const v=new Set(calc().rows.filter(f==='kh'?r=>r.vt>0:()=>true).map(r=>st.d.rows[r.bt][f]));return v.size===1?[...v][0]:v.size?null:0;};
    const pctIn=(k,v,bt,dis)=>'<span class="pl-pct"><input type="text" inputmode="decimal" autocomplete="off" enterkeyhint="done" data-bt-pct="'+k+'"'+(bt?' data-ma="'+esc(bt)+'"':'')+' value="'+(v==null||!Number.isFinite(v)?'':esc(String(v).replace('.',',')))+'"'+(v==null?' placeholder="—"':'')+(dis?' disabled':'')+' aria-label="'+(k==='kh'?'Khấu hao':'Giảm trừ')+' phần trăm"><i>%</i></span>';
    const why=()=>{const nn=new Set(calc().rows.flatMap(r=>st.d.rows[r.bt].nn.split(',').filter(Boolean)));return nn;};
    function editor(){
      const c=calc(),d=st.d;if(!c)return st.s.calc&&st.s.calc.khoa?note('warn','Số vụ và giảm trừ chỉ sửa được trên TPAX',st.s.calc.khoa):'';
      const lock=c.khoa||st.sent,dis=lock||st.busy?' disabled':'',hasGt=c.rows.some(r=>d.rows[r.bt].gt>0),nn=why();
      return (c.khoa?note('warn','Chỉ xem số vụ và giảm trừ',c.khoa):'')+
        '<section class="pl-card"><div class="pl-f"><span class="pl-l">Số vụ</span><div class="pl-step"><button type="button" data-bt-vu="-1" aria-label="Bớt một vụ"'+(d.vu<=1?' disabled':dis)+'>−</button><b>'+d.vu+'</b><button type="button" data-bt-vu="1" aria-label="Thêm một vụ"'+(d.vu>=20?' disabled':dis)+'>+</button></div></div>'+
        '<label class="pl-f"><span class="pl-l">Miễn thường / vụ</span><span class="pl-money"><input type="text" inputmode="numeric" autocomplete="off" enterkeyhint="done" data-bt-mt value="'+fmt(d.mt)+'"'+dis+'><i>đ</i></span></label>'+
        '<label class="pl-f"><span class="pl-l">Khấu hao phụ tùng</span>'+pctIn('kh',same('kh'),'',dis||!c.rows.some(r=>r.vt>0))+'</label>'+
        '<label class="pl-f"><span class="pl-l">Giảm trừ bồi thường</span>'+pctIn('gt',same('gt'),'',dis)+'</label>'+
        '<button type="button" class="pl-more" data-bt-each aria-expanded="'+st.each+'">Chỉnh riêng từng hạng mục'+(I.chev||'')+'</button>'+
        (st.each?'<ul class="pl-rows"><li class="pl-rows-h"><span>Hạng mục</span><em>Khấu hao</em><em>Giảm trừ</em></li>'+c.rows.map(r=>'<li><span><b>'+esc(r.ten)+'</b><small>'+(r.vu&&d.vu>1?'Vụ '+esc(r.vu)+' · ':'')+fmt(r.tien)+' đ'+(r.gtt>0?' · trừ '+fmt(r.gtt):'')+(r.kht>0?' · KH '+fmt(r.kht):'')+'</small></span>'+(r.vt>0?pctIn('kh',d.rows[r.bt].kh,r.bt,dis):'<em>—</em>')+pctIn('gt',d.rows[r.bt].gt,r.bt,dis)+'</li>').join('')+'</ul>':'')+'</section>'+
        '<section class="pl-card" data-bt-nnbox'+(hasGt?'':' hidden')+'><h5>Nguyên nhân giảm trừ</h5><div class="pl-nn">'+reasons.map(([m,l])=>'<button type="button" role="checkbox" aria-checked="'+nn.has(m)+'" data-bt-nn="'+m+'"'+dis+'><i>'+I.check+'</i><span>'+esc(l)+'</span></button>').join('')+'</div></section>';
    }
    function form(){
      const s=st.s,dis=st.busy?' disabled':'';
      const money=(l,v,cl)=>'<div'+(cl?' class="'+cl+'"':'')+'><dt>'+l+'</dt><dd>'+v+' đ</dd></div>',bd=breakdown(s);
      const lines=bd?money('Tiền duyệt sửa chữa',fmt(bd.gross))+bd.minus.map(([l,v])=>money(l,'−'+fmt(v),'is-minus')).join('')+(bd.tax?money('Thuế',fmt(bd.tax)):'')+(bd.rest?money('Khoản khác',(bd.rest>0?'−':'+')+fmt(Math.abs(bd.rest)),'is-minus'):''):s.mien_thuong?money('Miễn thường khách hàng chịu','−'+fmt(s.mien_thuong),'is-minus'):'';
      const sum='<dl class="pl-sum">'+lines+money('Số tiền bồi thường',fmt(s.tien),'is-sum')+'<div class="is-info"><dt>Đánh giá bồi thường viên</dt><dd>'+(s.btv?'Đã đánh giá':'Chưa có')+'</dd></div><div><dt>Người thụ hưởng</dt><dd>'+(s.so_thu_huong?s.so_thu_huong+' dòng':'Chưa nhập')+'</dd></div></dl>';
      const flow=s.cap.length?'<section class="pl-card"><h5>Luồng phê duyệt</h5><ol class="bt-flow">'+s.cap.map((c,i)=>'<li><i>'+(i+1)+'</i><span><b>'+esc(c.ten.split('/').pop().trim())+'</b><small>'+c.so_nguoi+' người có quyền'+(c.cuoi?' · duyệt cuối':'')+'</small></span></li>').join('')+'</ol></section>':'';
      const hist=s.ls.length?'<section class="pl-card"><h5>Các lần trình</h5><ul class="pl-hist">'+s.ls.map(x=>'<li><b>'+esc((x.loai?x.loai+' · ':'')+(x.tt==='D'?'Đã duyệt':x.tt==='C'?'Chờ duyệt':x.tt==='T'?'Từ chối':'Đã xử lý'))+'</b><small>'+esc(x.nguoi+' trình '+x.ngay+(x.ngay_duyet?' · '+x.duyet+' '+x.ngay_duyet:'')+(x.nd_duyet?' · '+x.nd_duyet:''))+'</small></li>').join('')+'</ul></section>':'';
      if(s.chan||st.sent)return editor()+sum+flow+hist;
      return editor()+sum+'<section class="pl-card"><h5>Loại trình</h5><div class="pl-acts" role="radiogroup">'+actions(s).map(([k,l])=>{const b=actBlock(s,k);return '<button type="button" role="radio" aria-checked="'+(st.hd===k)+'" data-bt-hd="'+k+'"'+(b?' disabled':dis)+'><i></i><span><b>'+l+'</b>'+(b?'<small>'+esc(b)+'</small>':'')+'</span></button>';}).join('')+'</div></section>'+
        '<section class="pl-card"><label class="pl-ta"><span class="pl-l">Nội dung trình</span><input type="text" maxlength="500" data-bt-nd value="'+esc(st.nd)+'"'+dis+'></label></section>'+flow+hist;
    }
    function foot(){
      if(st.busy)return '<button type="button" class="pl-btn is-main" disabled>'+({load:'Đang đọc TPAX…',save:'Đang lưu lên TPAX…',submit:'Đang trình…'}[st.busy])+'</button>';
      if(dirty()&&!st.sent)return '<button type="button" class="pl-btn" data-bt-undo>Hoàn tác</button><button type="button" class="pl-btn is-main" data-bt-save>Lưu vào TPAX</button>';
      if(!st.s||st.s.chan||st.sent)return '<button type="button" class="pl-btn" data-x>Đóng</button><button type="button" class="pl-btn is-main" data-bt-load>Đọc lại TPAX</button>';
      if(st.ask)return '<p class="pl-ask"><b>Trình '+esc(NAME[st.hd])+'?</b><span>'+esc(plate(so)||so)+' · '+fmt(st.s.tien)+' đ. Trình bằng tài khoản đang đăng nhập ở máy trung gian, TPAX gửi email cho người duyệt.</span></p><button type="button" class="pl-btn" data-bt-no>Hủy</button><button type="button" class="pl-btn is-main" data-bt-yes>Xác nhận trình</button>';
      return '<button type="button" class="pl-btn" data-bt-load>Đọc lại TPAX</button><button type="button" class="pl-btn is-main" data-bt-ask'+(ready()?'':' disabled')+'>Trình duyệt</button>';
    }
    function paint(){
      if(closed)return;const body=q('.pl-body'),top=body.scrollTop,s=st.s;let h='';
      if(st.busy==='load'&&!s)h=note('wait','Đang đọc TPAX…','Máy trung gian đang lấy số tiền và luồng duyệt');
      if(st.busy==='submit'||st.busy==='save')h=note('wait',st.busy==='save'?'Đang lưu lên TPAX…':'Đang trình…','Đừng sửa hồ sơ này trên TPAX cho đến khi xong');
      else if(st.msg)h+=note(st.mk,st.mk==='ok'?'Đã ghi lên TPAX':'Chưa hoàn tất',st.msg);
      if(s){
        h='<section class="pl-head"><div><b>'+esc(plate(so)||'')+'</b><small>'+esc(so)+'</small></div><p>'+esc(s.trang_thai)+'</p><strong>'+fmt(s.tien)+' đ<small>Số tiền trên TPAX</small></strong></section>'+h;
        if(s.chan&&!(st.mk==='ok'&&st.msg))h+=note(s.cho?'ok':'warn',s.cho?'Đã trình duyệt':'Chưa trình được',s.chan);
        h+=form();
      }
      body.innerHTML=h;q('.pl-foot').innerHTML=foot();body.scrollTop=top;
    }
    // Đồng bộ ô tổng và ô từng hạng mục tại chỗ (vẽ lại cả màn lúc rời ô sẽ nuốt cú chạm kế tiếp)
    const sync=keep=>{for(const i of bg.querySelectorAll('[data-bt-pct]')){if(i===keep)continue;const k=i.dataset.btPct,v=i.dataset.ma?st.d.rows[i.dataset.ma][k]:same(k);i.value=v==null||!Number.isFinite(v)?'':String(v).replace('.',',');i.placeholder=v==null?'—':'';i.setAttribute('aria-invalid','false');}};
    const live=()=>{const n=q('[data-bt-nnbox]');if(n)n.hidden=!calc().rows.some(r=>st.d.rows[r.bt].gt>0);st.ask=false;q('.pl-foot').innerHTML=foot();};
    const picked=()=>[...bg.querySelectorAll('[data-bt-nn][aria-checked=true]')].map(b=>b.dataset.btNn).join(',');
    bg.addEventListener('input',e=>{
      const t=e.target;
      if(t.matches('[data-bt-nd]')){st.nd=t.value;st.ask=false;q('.pl-foot').innerHTML=foot();return;}
      if(!st.d||!calc())return;
      if(t.matches('[data-bt-mt]')){const n=t.value.replace(/\D/g,'').slice(0,12);st.d.mt=n?Number(n):0;t.value=n?fmt(n):'';return live();}
      if(t.matches('[data-bt-pct]')){const k=t.dataset.btPct,v=pct(t.value);t.setAttribute('aria-invalid',String(!Number.isFinite(v)));
        for(const r of calc().rows)if(t.dataset.ma?r.bt===t.dataset.ma:k==='gt'||r.vt>0){const x=st.d.rows[r.bt];x[k]=v;if(k==='gt'&&v===0)x.nn='';if(k==='gt'&&v>0&&!x.nn)x.nn=picked();}
        sync(t);return live();}
    });
    bg.addEventListener('click',e=>{
      const t=e.target,b=t.closest('button');if(t===bg||t.closest('[data-x]'))return leave();if(!b||b.disabled)return;
      const d=b.dataset;
      if('btLoad' in d)return load();
      if(d.btVu){st.d.vu=Math.min(20,Math.max(1,st.d.vu+Number(d.btVu)));st.ask=false;return paint();}
      if('btEach' in d){st.each=!st.each;return paint();}
      if(d.btNn){b.setAttribute('aria-checked',String(b.getAttribute('aria-checked')!=='true'));const v=picked();for(const r of calc().rows){const x=st.d.rows[r.bt];if(x.gt>0)x.nn=v;}return live();}
      if('btUndo' in d){st.d=draftOf(calc());return paint();}
      if('btSave' in d)return save();
      if(d.btHd){st.hd=d.btHd;st.ask=false;return paint();}
      if('btAsk' in d){if(!ready())return;st.ask=true;return paint();}
      if('btNo' in d){st.ask=false;return paint();}
      if('btYes' in d){if(!st.ask||!ready())return;return submit();}
    });
    swipe(bg,()=>{leave();return false;},()=>!/INPUT|TEXTAREA/.test(document.activeElement?.tagName||''));
    paint();load();
  }
  const api={stepOf,actions,actBlock,defaultAct,draftOf,dirtyOf,pct,errors,oldExt,breakdown,pascCard,open};
  if(typeof module==='object'&&module.exports)module.exports=api;else root.TascoTpaxTrinh=api;
})(typeof self!=='undefined'?self:globalThis);
