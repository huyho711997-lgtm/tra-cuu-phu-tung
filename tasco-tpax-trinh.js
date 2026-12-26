/* b311: "Trình bồi thường / bảo lãnh" sau khi duyệt phương án sửa chữa, qua máy trung gian.
   Đọc: bt_load -> tpax_catalog k='bt:'+so_hs. Trình: bt_submit (chỉ sau khi người dùng xác nhận). Không duyệt. */
(function(root){
  'use strict';
  /* 07 Đã duyệt PASC: trình bồi thường · 09 Đã duyệt HSBT: trình bảo lãnh */
  const stepOf=code=>code==='TPAX/TTHS/07'?'bt':code==='TPAX/TTHS/09'?'bl':'';
  const NAME={BOI_THUONG:'bồi thường',BOI_THUONG_BAO_LANH:'bồi thường kèm bảo lãnh',BAO_LANH:'bảo lãnh'};
  const fmt=n=>Math.round(Number(n)||0).toLocaleString('vi-VN');
  const actions=s=>s.step==='bl'?[['BAO_LANH','Thư bảo lãnh thanh toán']]:[['BOI_THUONG_BAO_LANH','Bồi thường kèm bảo lãnh'],['BOI_THUONG','Chỉ bồi thường']];
  const actBlock=(s,h)=>h==='BOI_THUONG_BAO_LANH'&&!s.co_bl?(s.so_xe>1?'Hồ sơ từ 2 xe bảo lãnh riêng từng xe':'Hồ sơ này không có bảo lãnh'):'';
  const defaultAct=s=>s.step==='bl'?'BAO_LANH':s.co_bl?'BOI_THUONG_BAO_LANH':'BOI_THUONG';
  const oldExt=m=>/chưa được hỗ trợ|bản cũ|chưa có lệnh|chưa nhận loại lệnh/i.test(m)?'Extension trên máy trung gian chưa có lệnh trình bồi thường. Hãy chờ extension tự nạp bản 1.35.141 rồi thử lại.':m;
  /* Thẻ mở màn trình, đặt đầu tab Duyệt */
  function card(step,{esc,icon}){
    if(!step)return '';
    const bl=step==='bl';
    return '<section class="tp-bt-entry"><i aria-hidden="true">'+icon+'</i><div><b>'+esc(bl?'Trình bảo lãnh':'Trình bồi thường')+'</b><small>'+esc(bl?'Hồ sơ bồi thường đã duyệt':'Phương án sửa chữa đã duyệt')+'</small></div><button type="button" data-bt-open>Mở</button></section>';
  }

  function open(host,so){
    const {esc,I,client,job,toast,viewport,swipe,plate}=host;
    if(document.querySelector('.tp-pl'))return;
    const st={s:null,hd:'',nd:'Kính trình',busy:'',msg:'',mk:'',ask:false,sent:false};
    const bg=document.createElement('div');bg.className='dr-sheet-bg tp-view tp-pl tp-bt';
    bg.innerHTML='<div class="dr-sheet" role="dialog" aria-modal="true" aria-label="Trình hồ sơ"><div class="dr-sheet-h"><h4>Trình hồ sơ</h4><button type="button" data-x aria-label="Đóng">'+I.x+'</button></div><div class="tp-vb pl-body"></div><footer class="pl-foot"></footer></div>';
    document.body.appendChild(bg);const release=viewport(bg),q=x=>bg.querySelector(x);let closed=false;
    const close=()=>{if(closed)return;closed=true;release();bg.remove();};
    const leave=()=>{if(st.busy==='submit')return toast('Đang trình trên TPAX, hãy chờ xong.');close();};
    const readSnap=async()=>{const r=await client.from('tpax_catalog').select('v').eq('k','bt:'+so).maybeSingle();if(r.error)throw r.error;return r.data?.v||null;};
    const adopt=s=>{st.s=s;s.ls=s.ls||[];s.cap=s.cap||[];if(!st.hd||!actions(s).some(([k])=>k===st.hd)||actBlock(s,st.hd))st.hd=defaultAct(s);};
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
    const note=(k,t,x)=>'<div class="pl-note is-'+k+'" role="status">'+(k==='ok'?I.check:k==='wait'?'<i class="tp-docup-spin"></i>':'')+'<span><b>'+esc(t)+'</b>'+(x?'<small>'+esc(x)+'</small>':'')+'</span></div>';
    const ready=()=>st.s&&!st.s.chan&&!st.sent&&st.nd.trim()&&!actBlock(st.s,st.hd);
    function form(){
      const s=st.s,dis=st.busy?' disabled':'';
      const sum='<dl class="pl-sum">'+(s.mien_thuong?'<div><dt>Miễn thường khách hàng chịu</dt><dd>'+fmt(s.mien_thuong)+' đ</dd></div>':'')+'<div><dt>Đánh giá bồi thường viên</dt><dd>'+(s.btv?'Đã đánh giá':'Chưa có')+'</dd></div><div><dt>Người thụ hưởng</dt><dd>'+(s.so_thu_huong?s.so_thu_huong+' dòng':'Chưa nhập')+'</dd></div><div class="is-sum"><dt>Số tiền bồi thường</dt><dd>'+fmt(s.tien)+' đ</dd></div></dl>';
      const flow=s.cap.length?'<section class="pl-card"><h5>Luồng phê duyệt</h5><ol class="bt-flow">'+s.cap.map((c,i)=>'<li><i>'+(i+1)+'</i><span><b>'+esc(c.ten.split('/').pop().trim())+'</b><small>'+c.so_nguoi+' người có quyền'+(c.cuoi?' · duyệt cuối':'')+'</small></span></li>').join('')+'</ol></section>':'';
      const hist=s.ls.length?'<section class="pl-card"><h5>Các lần trình</h5><ul class="pl-hist">'+s.ls.map(x=>'<li><b>'+esc((x.loai?x.loai+' · ':'')+(x.tt==='D'?'Đã duyệt':x.tt==='C'?'Chờ duyệt':x.tt==='T'?'Từ chối':'Đã xử lý'))+'</b><small>'+esc(x.nguoi+' trình '+x.ngay+(x.ngay_duyet?' · '+x.duyet+' '+x.ngay_duyet:'')+(x.nd_duyet?' · '+x.nd_duyet:''))+'</small></li>').join('')+'</ul></section>':'';
      if(s.chan||st.sent)return sum+flow+hist;
      return sum+'<section class="pl-card"><h5>Loại trình</h5><div class="pl-acts" role="radiogroup">'+actions(s).map(([k,l])=>{const b=actBlock(s,k);return '<button type="button" role="radio" aria-checked="'+(st.hd===k)+'" data-bt-hd="'+k+'"'+(b?' disabled':dis)+'><i></i><span><b>'+l+'</b>'+(b?'<small>'+esc(b)+'</small>':'')+'</span></button>';}).join('')+'</div></section>'+
        '<section class="pl-card"><label class="pl-ta"><span class="pl-l">Nội dung trình</span><input type="text" maxlength="500" data-bt-nd value="'+esc(st.nd)+'"'+dis+'></label></section>'+flow+hist;
    }
    function foot(){
      if(st.busy)return '<button type="button" class="pl-btn is-main" disabled>'+(st.busy==='load'?'Đang đọc TPAX…':'Đang trình…')+'</button>';
      if(!st.s||st.s.chan||st.sent)return '<button type="button" class="pl-btn" data-x>Đóng</button><button type="button" class="pl-btn is-main" data-bt-load>Đọc lại TPAX</button>';
      if(st.ask)return '<p class="pl-ask"><b>Trình '+esc(NAME[st.hd])+'?</b><span>'+esc(plate(so)||so)+' · '+fmt(st.s.tien)+' đ. Trình bằng tài khoản đang đăng nhập ở máy trung gian, TPAX gửi email cho người duyệt.</span></p><button type="button" class="pl-btn" data-bt-no>Hủy</button><button type="button" class="pl-btn is-main" data-bt-yes>Xác nhận trình</button>';
      return '<button type="button" class="pl-btn" data-bt-load>Đọc lại TPAX</button><button type="button" class="pl-btn is-main" data-bt-ask'+(ready()?'':' disabled')+'>Trình duyệt</button>';
    }
    function paint(){
      if(closed)return;const body=q('.pl-body'),top=body.scrollTop,s=st.s;let h='';
      if(st.busy==='load'&&!s)h=note('wait','Đang đọc TPAX…','Máy trung gian đang lấy số tiền và luồng duyệt');
      if(st.busy==='submit')h=note('wait','Đang trình…','Đừng sửa hồ sơ này trên TPAX cho đến khi xong');
      else if(st.msg)h+=note(st.mk,st.mk==='ok'?'Đã trình trên TPAX':'Chưa hoàn tất',st.msg);
      if(s){
        h='<section class="pl-head"><div><b>'+esc(plate(so)||'')+'</b><small>'+esc(so)+'</small></div><p>'+esc(s.trang_thai)+'</p><strong>'+fmt(s.tien)+' đ<small>Số tiền trên TPAX</small></strong></section>'+h;
        if(s.chan&&!(st.mk==='ok'&&st.msg))h+=note(s.cho?'ok':'warn',s.cho?'Đã trình duyệt':'Chưa trình được',s.chan);
        h+=form();
      }
      body.innerHTML=h;q('.pl-foot').innerHTML=foot();body.scrollTop=top;
    }
    bg.addEventListener('input',e=>{if(e.target.matches('[data-bt-nd]')){st.nd=e.target.value;st.ask=false;q('.pl-foot').innerHTML=foot();}});
    bg.addEventListener('click',e=>{
      const t=e.target,b=t.closest('button');if(t===bg||t.closest('[data-x]'))return leave();if(!b||b.disabled)return;
      const d=b.dataset;
      if('btLoad' in d)return load();
      if(d.btHd){st.hd=d.btHd;st.ask=false;return paint();}
      if('btAsk' in d){if(!ready())return;st.ask=true;return paint();}
      if('btNo' in d){st.ask=false;return paint();}
      if('btYes' in d){if(!st.ask||!ready())return;return submit();}
    });
    swipe(bg,()=>{leave();return false;},()=>!/INPUT|TEXTAREA/.test(document.activeElement?.tagName||''));
    paint();load();
  }
  const api={stepOf,actions,actBlock,defaultAct,oldExt,card,open};
  if(typeof module==='object'&&module.exports)module.exports=api;else root.TascoTpaxTrinh=api;
})(typeof self!=='undefined'?self:globalThis);
