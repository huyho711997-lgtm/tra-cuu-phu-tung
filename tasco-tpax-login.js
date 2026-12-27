/* b336: đăng nhập lại TPAX trên máy trung gian ngay trong app.
   App chỉ gửi lệnh: extension chụp ảnh mã xác thực, NGƯỜI DÙNG tự nhập kết quả, extension bấm Đăng nhập
   bằng tài khoản Brave đã lưu trên máy đó. Mật khẩu không đi qua app hay máy chủ. */
(function(root){'use strict';
  const HOURS=12,WAIT=90e3,SO='TPAX/LOGIN';   // 12 giờ là mốc suy ra từ nhật ký, nên luôn ghi "dự kiến"
  const esc=s=>String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
  const hm=t=>new Date(t).toLocaleTimeString('vi-VN',{hour:'2-digit',minute:'2-digit'});
  const sv=(p,w=2.1)=>'<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="'+w+'" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">'+p+'</svg>';
  const X=sv('<path d="M6 6l12 12M18 6 6 18"/>'),RE=sv('<path d="M20 12a8 8 0 1 1-2.3-5.6M20 4v5h-5"/>'),OK=sv('<path d="M5 12.5l4.5 4.5L19 7.5"/>',2.6),WARN=sv('<circle cx="12" cy="12" r="9"/><path d="M12 7v6M12 16.5v.5"/>');
  const parse=s=>{try{const v=JSON.parse(s);return v?.v==='login1'?v:null;}catch(_){return null;}};

  /* Giao một lệnh cho máy trung gian và chờ kết quả. Hết giờ mà chưa ai nhận thì hủy, để máy không tự làm muộn. */
  async function job(client,kind,changes,alive,{wait=WAIT,step=900,sleep=ms=>new Promise(r=>setTimeout(r,ms))}={}){
    const ins=await client.from('tpax_jobs').insert({kind,so_hs:SO,changes}).select('id').single();
    if(ins.error)throw Error('Không gửi được lệnh: '+ins.error.message);
    const id=ins.data.id,end=Date.now()+wait;let st='pending';
    while(Date.now()<end){
      await sleep(step);if(!alive())return null;
      const r=await client.from('tpax_jobs').select('status,result').eq('id',id).maybeSingle();
      const j=r.data;if(!j)continue;st=j.status;
      if(st==='done'){const v=parse(j.result);if(!v)throw Error('Máy trung gian trả kết quả lạ. Cập nhật extension rồi thử lại.');return v;}
      if(st==='error'||st==='conflict')throw Error(j.result||'Máy trung gian báo lỗi.');
    }
    if(st==='pending')await client.from('tpax_jobs').update({status:'error',result:'Hủy: máy trung gian không nhận lệnh.',done_at:new Date().toISOString()}).eq('id',id).eq('status','pending');
    throw Error(st==='pending'?'Máy trung gian chưa nhận lệnh. Kiểm tra máy còn bật, có mạng và trình duyệt đang mở.':'Máy trung gian làm quá lâu. Hãy lấy ảnh mới.');
  }

  let ov=null,seq=0,S=null,cl=null,done=null;
  function html(s){
    const head=(sub,big,nums)=>'<div class="tpl-hd"><small>PHIÊN TPAX</small><p>'+esc(sub)+'</p><strong>'+esc(big)+'</strong><dl>'+nums.map(n=>'<div><dt>'+n[0]+'</dt><dd>'+esc(n[1])+'</dd></div>').join('')+'</dl></div>';
    const dock=(label,sub,act,off)=>'<div class="tpl-dock"><button type="button" class="tpl-round" data-tpl="x" aria-label="Đóng">'+X+'</button><button type="button" class="tpl-main" data-tpl="'+act+'"'+(off?' disabled':'')+'><b>'+label+'</b><small>'+sub+'</small></button></div>';
    const lost=[['Máy trung gian','Đang bật'],['Mất phiên',s.since?hm(s.since):'—'],['Đồng bộ','Đang dừng']];
    if(s.step==='ok'){const at=s.at||Date.now();
      return head('Laptop trung gian đã đăng nhập','Đã kết nối lại',[['Đăng nhập lúc',hm(at)],['Dự kiến hết',hm(at+HOURS*3600e3)],['Đồng bộ','Đang chạy']])+'<div class="tpl-card tpl-mid is-ok"><span>'+OK+'</span><b>Đã đăng nhập TPAX</b><small>Danh sách hồ sơ đang được cập nhật.</small></div>'+dock('Xong','Quay lại danh sách','x');}
    if(s.step==='alive')return head('Máy trung gian báo phiên vẫn còn','Không cần đăng nhập',[['Máy trung gian','Đang bật'],['Phiên','Còn dùng được'],['Đồng bộ','Đang chạy lại']])+dock('Xong','Quay lại danh sách','x');
    if(s.step==='captcha'||s.step==='send'){const busy=s.step==='send';
      return head('Nhập kết quả phép tính để đăng nhập lại','Cần mã xác thực',lost)+'<div class="tpl-card">'+(s.msg?'<p class="tpl-err" role="alert">'+esc(s.msg)+'</p>':'')+'<label for="tplCode">Ảnh từ trang TPAX</label><div class="tpl-cap"><div><img src="'+esc(s.img)+'" alt="Phép tính xác thực của TPAX"></div><button type="button" data-tpl="new" aria-label="Lấy ảnh mới"'+(busy?' disabled':'')+'>'+RE+'</button></div><input id="tplCode" data-tpl-code type="text" inputmode="numeric" autocomplete="off" maxlength="4" placeholder="Kết quả" value="'+esc(s.code||'')+'"'+(busy?' readonly':'')+'><em>Mật khẩu lưu sẵn trên laptop, không gửi qua app.</em></div>'+dock(busy?'Đang đăng nhập…':'Đăng nhập','Trên laptop trung gian','go',busy||!s.code);}
    if(s.step==='err')return head('Chưa đăng nhập được','Thử lại',lost)+'<div class="tpl-card tpl-mid is-bad"><span>'+WARN+'</span><small role="alert">'+esc(s.msg)+'</small></div>'+dock('Lấy ảnh mới','Gửi lại cho máy trung gian','new');
    return head('Đang hỏi laptop trung gian','Đang lấy ảnh mã…',lost)+'<div class="tpl-card tpl-mid"><i class="tpl-spin" aria-hidden="true"></i><small>Máy trung gian đang mở trang đăng nhập TPAX.</small></div>'+dock('Đăng nhập','Chờ ảnh mã','go',true);
  }
  function paint(){
    if(!ov)return;const box=ov.querySelector('.tpl-body');box.innerHTML=html(S);
    const inp=box.querySelector('[data-tpl-code]');
    if(inp&&S.step==='captcha')inp.focus({preventScroll:true});
  }
  function set(next){S={since:S?.since,...next};paint();}
  async function fetchCaptcha(){
    const n=++seq,alive=()=>n===seq&&!!ov;set({step:'load'});
    try{const v=await job(cl,'login_captcha',{},alive);if(v&&alive())await take(v,alive);}
    catch(e){if(alive())set({step:'err',msg:e.message});}
  }
  async function take(v,alive){
    if(v.state==='ok'){set({step:'ok',at:Date.now()});done?.();return;}
    if(v.state==='alive'){set({step:'alive'});done?.();return;}
    const r=await cl.from('tpax_catalog').select('v').eq('k','tpax_login_captcha').maybeSingle();
    if(!alive())return;
    const c=r.data?.v;
    if(!c||c.id!==v.id||!/^data:image\/png;base64,[A-Za-z0-9+/=]+$/.test(c.img||''))throw Error('Không đọc được ảnh mã. Hãy lấy ảnh mới.');
    set({step:'captcha',id:c.id,img:c.img,code:'',msg:v.state==='wrong'?v.msg:''});
  }
  async function submit(){
    if(S.step!=='captcha'||!S.code)return;
    const n=++seq,alive=()=>n===seq&&!!ov,{id,code,img}=S;set({step:'send',id,code,img});
    try{const v=await job(cl,'login_submit',{id,captcha:code},alive);if(v&&alive())await take(v,alive);}
    catch(e){if(alive())set({step:'err',msg:e.message});}
  }
  /* Bàn phím iPhone che đáy màn hình: nâng tờ lên trên bàn phím */
  function fit(){const v=root.visualViewport;if(ov&&v)ov.style.paddingBottom=Math.max(0,root.innerHeight-v.height-v.offsetTop)+'px';}
  function close(){seq++;root.visualViewport?.removeEventListener('resize',fit);root.visualViewport?.removeEventListener('scroll',fit);ov?.remove();ov=null;S=null;}
  function open(client,{since='',onDone}={}){
    if(!client||ov)return;cl=client;done=onDone;S={since};
    ov=root.document.createElement('div');ov.className='tpl-ov';
    ov.innerHTML='<section class="tpl-sheet" role="dialog" aria-modal="true" aria-label="Đăng nhập lại TPAX"><i class="tpl-grip" aria-hidden="true"></i><div class="tpl-body"></div></section>';
    ov.addEventListener('click',e=>{const a=e.target.closest?.('[data-tpl]')?.dataset.tpl;if(a==='x'||e.target===ov)close();else if(a==='new')fetchCaptcha();else if(a==='go')submit();});
    ov.addEventListener('input',e=>{const t=e.target;if(!t.matches?.('[data-tpl-code]'))return;t.value=t.value.replace(/[^0-9]/g,'').slice(0,4);S.code=t.value;const b=ov.querySelector('[data-tpl="go"]');if(b)b.disabled=!t.value;});
    ov.addEventListener('keydown',e=>{if(e.key==='Enter'&&e.target.matches?.('[data-tpl-code]')){e.preventDefault();submit();}});
    root.document.body.appendChild(ov);
    root.visualViewport?.addEventListener('resize',fit);root.visualViewport?.addEventListener('scroll',fit);fit();
    fetchCaptcha();
  }
  const api={open,close,html,job,parse};
  if(typeof module==='object'&&module.exports)module.exports=api;else root.TascoTpaxLogin=api;
})(typeof window!=='undefined'?window:globalThis);
