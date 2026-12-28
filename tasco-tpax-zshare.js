/* b400: Gửi nhanh ảnh/PDF trong hồ sơ qua Zalo bằng bảng chia sẻ của điện thoại.
 * Tin đi từ chính app Zalo của người dùng; app không đăng nhập, không điều khiển Zalo, không đi qua máy trung gian.
 * Hai bước: (1) chọn tệp, (2) soát lời nhắn rồi chia sẻ. Tệp được tải sẵn ở bước 2 vì iOS chỉ cho mở bảng chia sẻ
 * ngay trong lúc người dùng bấm: tải xong mới bật nút, không tải sau khi bấm.
 * b401: icon PDF dùng đúng mẫu của app (.tp-btd-pdf ở danh sách, .tp-pdf-tile ở tệp gửi kèm);
 *       ô lời nhắn bọc trong .tp-zq-msg (giữ 16px chống phóng to iPhone, thu nhỏ bằng transform để đồng bộ cỡ chữ sheet). */
(function(root){
  'use strict';
  const MAX=20;
  const esc=v=>String(v??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
  const sv=p=>'<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">'+p+'</svg>';
  const IC={
    chat:sv('<path d="M21 12a8.5 8.5 0 0 1-12.6 7.4L3 21l1.6-5.1A8.5 8.5 0 1 1 21 12z"/>'),
    ok:sv('<path d="M5 12.5l4.5 4.5L19 7.5"/>'),
    x:sv('<path d="M6 6l12 12M18 6L6 18"/>'),
    back:sv('<path d="M15 5l-7 7 7 7"/>'),
    send:sv('<path d="M12 16V3m0 0L8 7m4-4 4 4M5 13v6a2 2 0 0 0 2 2h10a2 2 0 0 0 2-2v-6"/>'),
    clear:sv('<circle cx="12" cy="12" r="8.5"/><path d="M9.2 9.2l5.6 5.6M14.8 9.2l-5.6 5.6"/>')
  };
  /* Tên tệp an toàn, không trùng nhau (hai ảnh cùng hạng mục). */
  function fileName(plate,label,ext,used){
    const base=[plate,label].map(s=>String(s||'').replace(/[\\/:*?"<>|\u0000-\u001f]+/g,' ').replace(/\s+/g,' ').trim()).filter(Boolean).join(' - ').replace(/\.(pdf|jpe?g|png)$/i,'').slice(0,80)||'Tep';
    let n=base+'.'+ext;for(let i=2;used.has(n.toLowerCase());i++)n=base+' ('+i+').'+ext;
    used.add(n.toLowerCase());return n;
  }
  const extOf=type=>/pdf/i.test(type)?'pdf':/png/i.test(type)?'png':'jpg';
  function message({plate,so,approved,amount}){
    const L=['Anh/chị cố vấn, em gửi file hồ sơ xe '+(plate||so)+(plate&&so?' ('+so+')':'')+'.'];
    if(approved)L.push('Hồ sơ đã được duyệt'+(amount>0?': '+Math.round(amount).toLocaleString('vi-VN')+' đ':'')+'.');
    return L.join('\n');
  }
  /* 'ok' | 'cancelled' | 'unsupported' */
  async function share(files){
    const native=!!root.Capacitor?.isNativePlatform?.();
    if(native&&root.TascoNativeShare){
      const r=await root.TascoNativeShare(files,{title:'Gửi qua Zalo'});
      if(r)return r==='cancelled'?'cancelled':'ok';
    }
    if(!root.navigator.canShare?.({files}))return 'unsupported';
    try{await root.navigator.share({files});return 'ok';}
    catch(e){if(e?.name==='AbortError')return 'cancelled';throw e;}
  }

  /* src() trả {photos:[{id,group,label,thumb,get():Promise<Blob>}], docs:[{id,label,size,get()}], busy:'...'} */
  function open({plate,so,src,text,swipe,toast,onClose}){
    const sel=new Set();let step=1,msg=text,files=null,ready=0,total=0,err='',run=0,busy=false,dead=false;
    const bg=root.document.createElement('div');bg.className='dr-sheet-bg tp-view tp-zq';
    bg.innerHTML='<div class="dr-sheet" role="dialog" aria-modal="true" aria-label="Gửi Zalo"><div class="tp-zq-h"></div><div class="tp-zq-b"></div><div class="tp-zq-f"></div></div>';
    const q=s=>bg.querySelector(s);
    const items=()=>{const s=src();return [...s.photos,...s.docs];};
    const chosen=()=>items().filter(x=>sel.has(x.id));
    function close(){if(dead)return;dead=true;run++;bg.remove();onClose?.();}
    function head(){
      q('.tp-zq-h').innerHTML=(step===2?'<button type="button" class="tp-zq-ic" data-zq-back aria-label="Chọn lại tệp">'+IC.back+'</button>':'<span class="tp-zq-brand" aria-hidden="true">'+IC.chat+'</span>')+
        '<h4>Gửi Zalo<small>'+(step===1?'Chọn ảnh, tài liệu cần gửi':'Kiểm tra trước khi gửi')+' · '+esc(plate||so)+'</small></h4><button type="button" class="tp-zq-ic" data-x aria-label="Đóng">'+IC.x+'</button>';
    }
    const tick=on=>'<span class="tp-zq-c" aria-hidden="true">'+(on?IC.ok:'')+'</span>';
    function paintPick(){
      const s=src(),groups=new Map();s.photos.forEach(x=>{if(!groups.has(x.group))groups.set(x.group,[]);groups.get(x.group).push(x);});
      let h='';
      if(s.docs.length)h+='<h5>Tài liệu <em>'+s.docs.length+'</em></h5>'+s.docs.map(x=>'<button type="button" class="tp-zq-doc'+(sel.has(x.id)?' is-on':'')+'" data-zq-id="'+esc(x.id)+'" aria-pressed="'+sel.has(x.id)+'"><i class="tp-btd-pdf" aria-hidden="true">PDF</i><span><b>'+esc(x.label)+'</b><small>PDF · '+x.size+' KB</small></span>'+tick(sel.has(x.id))+'</button>').join('');
      if(s.busy)h+='<p class="tp-zq-note">'+esc(s.busy)+'</p>';
      for(const [g,arr] of groups)h+='<h5>'+esc(g)+' <em>'+arr.length+'</em></h5><div class="tp-zq-g">'+arr.map(x=>'<button type="button" class="tp-zq-t'+(sel.has(x.id)?' is-on':'')+'" data-zq-id="'+esc(x.id)+'" aria-pressed="'+sel.has(x.id)+'" aria-label="'+esc(x.label)+'"><img loading="lazy" alt="" src="'+esc(x.thumb)+'"><b>'+esc(x.label)+'</b>'+tick(sel.has(x.id))+'</button>').join('')+'</div>';
      if(!s.docs.length&&!s.photos.length&&!s.busy)h+='<p class="tp-zq-note">Hồ sơ chưa có ảnh hoặc tài liệu trên app.</p>';
      const b=q('.tp-zq-b'),top=b.scrollTop;b.innerHTML=h;b.scrollTop=top;
      const n=chosen().length;
      q('.tp-zq-f').innerHTML='<button type="button" class="dt-btn tp-zq-clear" data-zq-clear'+(n?'':' disabled')+'>'+IC.clear+'Bỏ chọn</button><button type="button" class="dt-btn is-main" data-zq-next'+(n?'':' disabled')+'>'+IC.chat+'Gửi Zalo'+(n?' ('+n+')':'')+'</button>';
    }
    function paintConfirm(){
      const list=chosen();
      q('.tp-zq-b').innerHTML='<p class="tp-zq-lab">Tệp gửi kèm <span>'+list.length+' tệp</span></p><div class="tp-zq-chips">'+list.map(x=>x.thumb?'<i><img alt="" src="'+esc(x.thumb)+'"></i>':'<span class="tp-pdf-tile tp-zq-pdf" title="'+esc(x.label)+'"><i>PDF</i><small>'+esc(x.label)+'</small></span>').join('')+'</div>'+
        '<label class="tp-zq-lab" for="tpZqMsg">Lời nhắn <span>Sửa được</span></label><div class="tp-zq-msg"><textarea id="tpZqMsg" rows="5" maxlength="2000" aria-label="Lời nhắn">'+esc(msg)+'</textarea></div>'+
        '<p class="tp-zq-note">Lời nhắn được sao chép khi bạn bấm gửi. Chọn người nhận trong Zalo rồi dán vào khung chat.</p>';
      paintFoot();
    }
    function paintFoot(){
      if(step!==2)return;
      const f=q('.tp-zq-f');
      if(err){f.innerHTML='<p class="tp-zq-err">'+esc(err)+'</p><button type="button" class="dt-btn is-main" data-zq-retry>Tải lại tệp</button>';return;}
      if(!files){f.innerHTML='<button type="button" class="dt-btn is-main" disabled>Đang chuẩn bị tệp '+ready+'/'+total+'…</button>';return;}
      const img=files.filter(x=>x.type!=='application/pdf'),pdf=files.filter(x=>x.type==='application/pdf');
      f.innerHTML='<button type="button" class="dt-btn is-main" data-zq-send="all">'+IC.send+'Chọn người nhận trong Zalo</button>'+
        (img.length&&pdf.length?'<div class="tp-zq-split"><span>Zalo không nhận chung? Gửi tách:</span><button type="button" data-zq-send="img">'+img.length+' ảnh</button><button type="button" data-zq-send="pdf">'+pdf.length+' PDF</button></div>':'');
    }
    function paint(){if(dead)return;head();if(step===1)paintPick();else paintConfirm();}
    async function prepare(){
      const list=chosen(),my=++run,used=new Set();files=null;err='';ready=0;total=list.length;paintFoot();
      try{
        const out=[];
        for(const x of list){
          const blob=await x.get();if(my!==run||dead)return;
          if(!blob||!blob.size)throw Error('Tệp "'+x.label+'" bị rỗng.');
          out.push(new root.File([blob],fileName(plate,x.label,extOf(blob.type),used),{type:blob.type||'image/jpeg'}));
          ready++;paintFoot();
        }
        files=out;
      }catch(e){if(my!==run||dead)return;err='Chưa tải được tệp: '+String(e?.message||e);}
      paintFoot();
    }
    async function send(kind){
      if(busy||!files)return;busy=true;
      const set=kind==='all'?files:files.filter(x=>(x.type==='application/pdf')===(kind==='pdf'));
      /* sao chép phải gọi ngay trong lúc bấm, không await trước đó */
      const copied=msg.trim()?Promise.resolve(root.navigator.clipboard?.writeText(msg.trim())).then(()=>!!root.navigator.clipboard,()=>false):Promise.resolve(false);
      try{
        const r=await share(set);
        if(r==='unsupported')toast('Máy này không chia sẻ được tệp từ trình duyệt. Hãy mở app trên điện thoại.');
        else if(r==='ok'&&await copied)toast('Đã sao chép lời nhắn, dán vào khung chat Zalo.');
      }catch(e){toast('Chưa mở được bảng chia sẻ: '+String(e?.message||e));}
      finally{busy=false;}
    }
    bg.addEventListener('input',e=>{if(e.target.matches('textarea'))msg=e.target.value;});
    bg.addEventListener('click',e=>{
      if(e.target===bg||e.target.closest('[data-x]'))return close();
      const t=e.target.closest('[data-zq-id]');
      if(t){const id=t.dataset.zqId;if(sel.has(id))sel.delete(id);else if(chosen().length>=MAX)return toast('Mỗi lần gửi tối đa '+MAX+' tệp.');else sel.add(id);return paint();}
      if(e.target.closest('[data-zq-clear]')){sel.clear();return paint();}
      if(e.target.closest('[data-zq-next]')){step=2;paint();return void prepare();}
      if(e.target.closest('[data-zq-back]')){step=1;run++;return paint();}
      if(e.target.closest('[data-zq-retry]'))return void prepare();
      const s=e.target.closest('[data-zq-send]');if(s)return void send(s.dataset.zqSend);
    });
    bg.addEventListener('keydown',e=>{if(e.key==='Escape'){e.stopPropagation();close();}});
    root.document.body.appendChild(bg);swipe?.(bg,close);paint();
    /* dữ liệu về thêm (ảnh, tài liệu) thì vẽ lại bước chọn; bước soát giữ nguyên để không mất chữ đang gõ */
    return {paint:()=>{if(step===1)paint();},close};
  }
  const api={open,fileName,message,share,MAX};
  if(typeof module==='object'&&module.exports)module.exports=api;
  root.TascoTpaxZshare=api;
})(typeof window!=='undefined'?window:globalThis);
