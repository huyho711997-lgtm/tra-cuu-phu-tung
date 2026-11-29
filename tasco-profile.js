/* Thông tin cá nhân của người dùng (họ tên, liên hệ, chức danh, căn cước công dân) để các chức năng sau tự điền.
   Lưu trên thiết bị này, tách theo từng tài khoản (email); không gửi lên máy chủ.
   API: TascoProfile.open() · get() · set(patch) · clear() · mask(idNumber) · onChange(fn) */
(function(root,factory){
  const api=factory(root);
  if(typeof module==='object'&&module.exports)module.exports=api;else root.TascoProfile=api;
})(typeof window!=='undefined'?window:globalThis,function(root){
  const FIELDS=[
    {g:'Cá nhân',k:'fullName',l:'Họ và tên',ph:'Theo giấy tờ',ac:'name',max:80,caps:true},
    {g:'Cá nhân',k:'dob',l:'Ngày sinh',ph:'dd/mm/yyyy',date:true,inputmode:'numeric',max:10,half:true},
    {g:'Cá nhân',k:'sex',l:'Giới tính',choice:['Nam','Nữ','Khác'],half:true},
    {g:'Cá nhân',k:'phone',l:'Số điện thoại',ph:'09xx xxx xxx',type:'tel',ac:'tel',inputmode:'tel',max:15,half:true},
    {g:'Cá nhân',k:'altEmail',l:'Email liên hệ',ph:'Email khác (nếu có)',type:'email',ac:'email',max:100,half:true},
    {g:'Công tác',k:'position',l:'Chức danh',ph:'VD: Giám định viên',max:80,half:true},
    {g:'Công tác',k:'unit',l:'Đơn vị / Phòng ban',ph:'VD: Tasco Đắk Lắk',max:100,half:true},
    {g:'Căn cước công dân',k:'idNumber',l:'Số CCCD / CCD',ph:'12 chữ số',inputmode:'numeric',max:16,digits:true},
    {g:'Căn cước công dân',k:'idIssued',l:'Ngày cấp',ph:'dd/mm/yyyy',date:true,inputmode:'numeric',max:10,half:true},
    {g:'Căn cước công dân',k:'idExpiry',l:'Có giá trị đến',ph:'dd/mm/yyyy',date:true,inputmode:'numeric',max:10,half:true},
    {g:'Căn cước công dân',k:'idPlace',l:'Nơi cấp',ph:'VD: Cục Cảnh sát QLHC về TTXH',max:120},
    {g:'Căn cước công dân',k:'hometown',l:'Quê quán',ph:'Theo CCCD',max:160,area:true},
    {g:'Căn cước công dân',k:'residence',l:'Nơi thường trú',ph:'Số nhà, đường, xã/phường, huyện, tỉnh',max:200,area:true},
    {g:'Liên hệ',k:'address',l:'Chỗ ở hiện nay',ph:'Nếu khác nơi thường trú',max:200,area:true}
  ];
  const KEYS=FIELDS.map(f=>f.k);
  let email='',listeners=[];
  const keyOf=()=>'tasco_profile_v1:'+String(email||'').trim().toLowerCase();
  const esc=s=>String(s==null?'':s).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
  function clean(o){const out={};for(const k of KEYS){const v=String(o&&o[k]!=null?o[k]:'').replace(/\s+/g,' ').trim();if(v)out[k]=v;}return out;}
  function get(){if(!email)return {};try{return clean(JSON.parse(root.localStorage.getItem(keyOf())||'{}'));}catch(_){return {};}}
  function persist(v){if(!email)throw new Error('Chưa đăng nhập tài khoản.');try{if(Object.keys(v).length)root.localStorage.setItem(keyOf(),JSON.stringify(v));else root.localStorage.removeItem(keyOf());}catch(_){throw new Error('Không lưu được trên thiết bị này (bộ nhớ đầy hoặc bị chặn).');}}
  function notify(){const v=get();listeners.slice().forEach(f=>{try{f(v);}catch(_){}});paintRow();}
  function set(patch){const v=Object.assign(get(),clean(patch));persist(clean(v));notify();return get();}
  function clear(){persist({});notify();}
  const mask=n=>{n=String(n||'').replace(/\D/g,'');return n.length>=6?'•••• •••• '+n.slice(-4):n;};
  function paintRow(){
    const sub=root.document&&root.document.querySelector('[data-profile-sub]');if(!sub)return;
    const v=get(),n=Object.keys(v).length;
    sub.textContent=!n?'Họ tên, liên hệ, căn cước công dân':(v.idNumber?'CCCD '+mask(v.idNumber)+' · ':'')+(v.fullName||'Đã cập nhật')+(!v.idNumber&&v.phone?' · '+v.phone:'');
  }
  let acct={};
  function setUser(u){acct=u||{};const e=String(u&&u.email||'').toLowerCase();if(e!==email){email=e;paintRow();}if(u&&u.fullName&&email){/* gợi ý họ tên từ tài khoản, chỉ khi chưa có */}}
  function validate(v){
    const err={};
    if(v.idNumber&&!/^(\d{9}|\d{12})$/.test(v.idNumber))err.idNumber='Số CCCD gồm 12 chữ số (CMND cũ 9 số).';
    if(v.phone&&!/^(\+?84|0)\d{8,10}$/.test(v.phone.replace(/[\s.\-]/g,'')))err.phone='Số điện thoại chưa đúng.';
    if(v.altEmail&&!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(v.altEmail))err.altEmail='Email chưa đúng.';
    for(const f of FIELDS)if(f.date&&v[f.k]&&!/^\d{2}\/\d{2}\/\d{4}$/.test(v[f.k]))err[f.k]='Nhập ngày dạng dd/mm/yyyy.';
    return err;
  }
  const normDate=s=>{try{const T=root.TascoDT;const r=T&&T.normDate?T.normDate(s):null;return r||s;}catch(_){return s;}};
  function css(){
    if(root.document.getElementById('tasco-profile-css'))return;
    const st=root.document.createElement('style');st.id='tasco-profile-css';
    st.textContent=`
.tpf-ov{position:fixed;inset:0;z-index:2147481200;display:flex;align-items:flex-end;justify-content:center;background:rgba(8,20,38,.62);-webkit-backdrop-filter:blur(3px);backdrop-filter:blur(3px);font:500 13px/1.45 'Plus Jakarta Sans',system-ui,sans-serif;color:#183056}
.tpf{box-sizing:border-box;display:flex;flex-direction:column;width:min(100%,520px);max-height:94dvh;border-radius:22px 22px 0 0;background:#f4f9fa;box-shadow:0 -12px 40px rgba(5,15,30,.35);overflow:hidden}
.tpf-head{display:flex;align-items:center;gap:11px;padding:16px 16px 12px;background:linear-gradient(135deg,#18345e,#244b7d);color:#fff}
.tpf-head i{display:grid;place-items:center;width:40px;height:40px;border-radius:13px;background:rgba(255,255,255,.14)}.tpf-head svg{width:22px;height:22px;stroke:currentColor;fill:none;stroke-width:1.8;stroke-linecap:round;stroke-linejoin:round}
.tpf-head div{flex:1;min-width:0}.tpf-head strong{display:block;font-size:16px}.tpf-head small{display:block;opacity:.75;font-size:11px}
.tpf-x{width:36px;height:36px;border:0;border-radius:11px;background:rgba(255,255,255,.14);color:#fff;font-size:22px;line-height:1}
.tpf-body{padding:12px 14px;overflow:auto;-webkit-overflow-scrolling:touch;display:flex;flex-direction:column;gap:12px}
.tpf-note{display:flex;gap:8px;padding:9px 11px;border-radius:12px;background:#e4f1f3;color:#3d6470;font-size:11px}.tpf-note svg{flex:none;width:15px;height:15px;stroke:currentColor;fill:none;stroke-width:1.9;stroke-linecap:round;stroke-linejoin:round;margin-top:1px}
.tpf-sec{padding:12px;border:1px solid #d5e6ea;border-radius:16px;background:#fff}
.tpf-sec>h3{display:flex;align-items:center;justify-content:space-between;gap:8px;margin:0 0 9px;font-size:11px;font-weight:800;letter-spacing:.08em;text-transform:uppercase;color:#39808b}
.tpf-grid{display:grid;grid-template-columns:1fr 1fr;gap:9px}.tpf-f{display:flex;flex-direction:column;gap:4px;min-width:0}.tpf-f.full{grid-column:1/-1}
.tpf-f label{font-size:11px;font-weight:700;color:#53708a}
.tpf-f input,.tpf-f textarea{box-sizing:border-box;width:100%;min-height:42px;padding:10px 12px;border:1px solid #cfe1e6;border-radius:11px;background:#f4f9fa;color:#183056;font:500 15px/1.3 inherit;outline:none;transition:border-color .15s,box-shadow .15s}
.tpf-f textarea{min-height:62px;resize:vertical}.tpf-f input:focus,.tpf-f textarea:focus{border-color:#58a9b4;box-shadow:0 0 0 3px rgba(88,169,180,.18);background:#fff}
.tpf-f input[readonly]{opacity:.7}.tpf-f.bad input,.tpf-f.bad textarea{border-color:#d4474f}.tpf-e{font-size:10.5px;color:#d4474f}
.tpf-seg{display:grid;grid-template-columns:repeat(3,1fr);gap:5px}.tpf-seg button{min-height:42px;border:1px solid #cfe1e6;border-radius:11px;background:#f4f9fa;color:#183056;font:700 12.5px inherit}.tpf-seg button[aria-pressed=true]{border-color:#18345e;background:#18345e;color:#fff}
.tpf-scan{display:inline-flex;align-items:center;gap:6px;min-height:32px;padding:0 11px;border:0;border-radius:10px;background:linear-gradient(135deg,#9be3e8,#6cc0cc);color:#062033;font:800 11px inherit;text-transform:none;letter-spacing:0}.tpf-scan svg{width:14px;height:14px;stroke:currentColor;fill:none;stroke-width:2;stroke-linecap:round;stroke-linejoin:round}.tpf-scan:disabled{opacity:.6}
.tpf-help{min-height:16px;font-size:11px;color:#627b91}.tpf-help.err{color:#d4474f}
.tpf-foot{display:grid;grid-template-columns:auto 1fr 1.3fr;gap:8px;padding:10px 14px calc(12px + env(safe-area-inset-bottom,0px));border-top:1px solid #d5e6ea;background:#fff}
.tpf-foot button{min-height:46px;padding:0 14px;border:1px solid #cfe1e6;border-radius:13px;background:#eef5f7;color:#183056;font:750 13px inherit}.tpf-foot .pri{border-color:#18345e;background:#18345e;color:#fff}.tpf-foot .del{color:#b53a41}.tpf-foot button:disabled{opacity:.55}
.dark .tpf{background:#101c2e;color:#e6eefb}.dark .tpf-sec,.dark .tpf-foot{background:#16243a;border-color:#2a3d5a}.dark .tpf-f input,.dark .tpf-f textarea,.dark .tpf-seg button,.dark .tpf-foot button{background:#0f1b2e;border-color:#2a3d5a;color:#e6eefb}.dark .tpf-f label{color:#a9bdd9}.dark .tpf-note{background:#16304a;color:#a9d3dc}
/* Biểu mẫu cá nhân: cùng nhịp khoảng cách và màu sắc với các màn hình trong app. */
.tpf,.tpf *{box-sizing:border-box}
.tpf{max-height:min(94dvh,920px);border:1px solid rgba(206,227,233,.7);border-bottom:0;border-radius:24px 24px 0 0;background:#f1f7f8;box-shadow:0 -12px 38px rgba(6,22,42,.24)}
.tpf-head{position:relative;gap:12px;padding:22px 16px 14px;background:#fff;color:#183056;border-bottom:1px solid #e3eef0}
.tpf-head:before{content:'';position:absolute;top:8px;left:50%;width:34px;height:4px;border-radius:4px;background:#c9dfe3;transform:translateX(-50%)}
.tpf-head .tpf-eyebrow{display:block;margin-bottom:3px;color:#4c8793;font-size:10px;font-weight:750;letter-spacing:.06em;line-height:1.3;text-transform:uppercase}
.tpf-head strong{font-size:15px;line-height:1.3;letter-spacing:-.02em}.tpf-head small{margin-top:3px;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;color:#698396;opacity:1}
.tpf-x{display:grid;place-items:center;flex:0 0 36px;border:1px solid #cee3e8;background:#eef6f7;color:#183056;cursor:pointer}.tpf-x svg{width:17px;height:17px}
.tpf-body{gap:10px;padding:14px 14px 18px;overscroll-behavior:contain}
.tpf-note{align-items:flex-start;margin:0;padding:11px 12px;border:1px solid #d5e9ec;border-radius:14px;background:#e8f4f5;color:#4a6f7d;font-size:11.5px;line-height:1.5}
.tpf-sec{padding:15px 13px;border-color:#dfedf0;border-radius:18px;box-shadow:0 3px 12px rgba(25,67,85,.035)}
.tpf-sec>h3{min-height:22px;margin-bottom:12px;font-size:11px;letter-spacing:.08em;color:#4a7e8e}
.tpf-grid{grid-template-columns:repeat(2,minmax(0,1fr));gap:12px 9px}.tpf-f{gap:6px}.tpf-f label{font-size:11.5px;line-height:1.35;color:#55728a}
.tpf-f input,.tpf-f textarea{min-height:44px;padding:10px 11px;border-color:#d7e8ec;border-radius:12px;background:#f4f8f9;color:#183056;font-family:inherit;font-size:14px;font-weight:500;line-height:1.35}
.tpf-f input::placeholder,.tpf-f textarea::placeholder{color:#94a6b5;opacity:1}.tpf-f textarea{min-height:68px}
.tpf-seg{gap:4px}.tpf-seg button{min-width:0;min-height:44px;padding:0 3px;border-radius:11px;font-family:inherit;font-size:12px;font-weight:650}.tpf-seg button[aria-pressed=true]{box-shadow:0 3px 8px rgba(24,48,86,.16)}
.tpf-scan{display:flex;width:100%;min-height:64px;gap:12px;padding:10px 12px;text-align:left;border:1px solid #c9e4e8;border-radius:16px;background:linear-gradient(135deg,#e5f4f5,#f3fafa);color:#183b54;font-family:inherit;cursor:pointer;box-shadow:0 4px 12px rgba(39,102,114,.06)}
.tpf-scan-icon{display:grid;place-items:center;flex:0 0 40px;width:40px;height:40px;border-radius:12px;background:#cde9eb;color:#277b89}.tpf-scan .tpf-scan-icon svg{width:20px;height:20px}
.tpf-scan-copy{display:flex;flex:1;min-width:0;flex-direction:column;gap:2px}.tpf-scan-copy strong{font-size:13px;font-weight:750;line-height:1.35}.tpf-scan-copy small{color:#5e8190;font-size:11.5px;font-weight:500;line-height:1.4}.tpf-scan-arrow{font-size:20px;font-weight:400;color:#578a95}
.tpf-help:empty{display:none}.tpf-help{line-height:1.45}
.tpf-body[hidden],.tpf-foot[hidden],.tpf-scan-view[hidden]{display:none}
.tpf-scan-view{display:flex;flex-direction:column;min-height:0;overflow:auto;padding:16px 14px calc(14px + env(safe-area-inset-bottom,0px));gap:12px}
.tpf-scan-heading{display:flex;align-items:flex-start;gap:10px}.tpf-scan-heading button{flex:0 0 38px;height:38px;border:1px solid #d1e5e9;border-radius:12px;background:#fff;color:#183056;font-size:22px;cursor:pointer}.tpf-scan-heading h2{margin:0;color:#183056;font-size:15px;line-height:1.4}.tpf-scan-heading p{margin:3px 0 0;color:#607e90;font-size:11.5px;line-height:1.45}
.tpf-scan-photos{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:9px}.tpf-photo{min-width:0;padding:10px;border:1px solid #d8eaed;border-radius:16px;background:#fff}.tpf-photo strong{display:block;margin:0 0 8px;font-size:12px}.tpf-photo button{display:flex;align-items:center;justify-content:center;flex-direction:column;gap:6px;width:100%;min-height:126px;padding:10px;border:1px dashed #aacfd5;border-radius:12px;background:#f2f9fa;color:#377b89;font-family:inherit;font-size:11px;font-weight:600;line-height:1.4;cursor:pointer}.tpf-photo button svg{width:24px;height:24px;fill:none;stroke:currentColor;stroke-width:1.8;stroke-linecap:round;stroke-linejoin:round}.tpf-photo button img{display:block;width:100%;height:95px;object-fit:contain;border-radius:8px}.tpf-photo button span{font-family:inherit;font-size:11px;font-weight:650}.tpf-scan-message{margin:0;color:#58798b;font-size:11.5px;line-height:1.5}.tpf-scan-message:empty{display:none}.tpf-scan-message.err{color:#b43d45}
.tpf-scan-submit{min-height:46px;border:0;border-radius:13px;background:#18345e;color:#fff;font-family:inherit;font-size:13px;font-weight:700;line-height:1.3;cursor:pointer}.tpf-scan-submit:disabled{opacity:.5;cursor:default}
.dark .tpf-scan-heading h2,.dark .tpf-photo strong{color:#e6eefb}.dark .tpf-scan-heading p,.dark .tpf-scan-message{color:#aac5d2}.dark .tpf-photo,.dark .tpf-scan-heading button{background:#16243a;border-color:#2a3d5a;color:#e6eefb}.dark .tpf-photo button{background:#102237;border-color:#426777;color:#b8e5e9}.dark .tpf-scan-submit{background:#76bdc7;color:#0c2537}
.tpf-foot{grid-template-columns:minmax(0,.75fr) minmax(0,.9fr) minmax(0,1.35fr);gap:8px;padding:10px 14px calc(10px + env(safe-area-inset-bottom,0px));box-shadow:0 -5px 18px rgba(24,48,86,.05)}
.tpf-foot button{min-width:0;min-height:44px;padding:0 12px;border-radius:12px;font-family:inherit;font-size:12.5px;font-weight:700;cursor:pointer}.tpf-foot .del{background:#fff5f4;border-color:#f2dedd}.tpf-foot .del.armed{font-size:10px;white-space:normal;line-height:1.2}
.tpf :is(button,input,textarea):focus-visible{outline:2px solid #5ca9b4;outline-offset:2px}
@media(max-width:350px){.tpf-sec>h3{flex-wrap:wrap}.tpf-foot button{padding:0 8px}.tpf-seg button{font-size:11px}}
@media(prefers-reduced-motion:reduce){.tpf *{transition:none!important}}
.dark .tpf{background:#101c2e;border-color:#2a3d5a}.dark .tpf-head{background:#16243a;border-color:#2a3d5a;color:#e6eefb}.dark .tpf-head:before{background:#486474}.dark .tpf-head .tpf-eyebrow{color:#8fcbd2}.dark .tpf-head small{color:#a9bdd9}.dark .tpf-x{background:#20344b;border-color:#385568;color:#e6eefb}.dark .tpf-sec,.dark .tpf-foot{background:#16243a;border-color:#2a3d5a}.dark .tpf-note{background:#16304a;border-color:#274b61;color:#c1dce2}.dark .tpf-scan{background:#19374b;border-color:#31596a;color:#e2f4f5}.dark .tpf-scan-icon{background:#29586a;color:#b8e5e9}.dark .tpf-scan-copy small{color:#a7c6d0}.dark .tpf-f input,.dark .tpf-f textarea,.dark .tpf-seg button,.dark .tpf-foot button{background:#0f1b2e;border-color:#2a3d5a;color:#e6eefb}.dark .tpf-seg button[aria-pressed=true]{background:#76bdc7;border-color:#76bdc7;color:#0c2537}.dark .tpf-foot .pri{background:#76bdc7;border-color:#76bdc7;color:#0c2537}.dark .tpf-foot .del{color:#f2a5a4}.dark .tpf-f label{color:#b4c9dc}`;
    root.document.head.appendChild(st);
  }
  const ICO={id:'<svg viewBox="0 0 24 24"><rect x="3" y="5" width="18" height="14" rx="3"/><circle cx="9" cy="11" r="2.2"/><path d="M5.8 16c.6-1.6 1.9-2.4 3.2-2.4s2.6.8 3.2 2.4M14.5 10h3.5M14.5 13.5h3"/></svg>',lock:'<svg viewBox="0 0 24 24"><rect x="5" y="10" width="14" height="10" rx="3"/><path d="M8 10V7a4 4 0 0 1 8 0v3"/></svg>',cam:'<svg viewBox="0 0 24 24"><path d="M4 8.5A2.5 2.5 0 0 1 6.5 6h1.6l1.4-2h5l1.4 2h1.6A2.5 2.5 0 0 1 20 8.5v8A2.5 2.5 0 0 1 17.5 19h-11A2.5 2.5 0 0 1 4 16.5z"/><circle cx="12" cy="12.5" r="3.4"/></svg>'};
  function open(){
    if(!root.document||root.document.querySelector('.tpf-ov'))return;
    if(!email){if(root.alert)root.alert('Hãy đăng nhập để cập nhật thông tin cá nhân.');return;}
    css();
    const d=root.document,cur=get(),prev=d.activeElement;
    const ov=d.createElement('div');ov.className='tpf-ov';
    const groups=[];FIELDS.forEach(f=>{let g=groups.find(x=>x.n===f.g);if(!g){g={n:f.g,f:[]};groups.push(g);}g.f.push(f);});
    const fieldHtml=f=>{
      const val=esc(cur[f.k]||''),cls='tpf-f'+(f.half?'':' full');
      if(f.choice)return '<div class="'+cls+'" data-f="'+f.k+'"><label>'+f.l+'</label><div class="tpf-seg" role="group" aria-label="'+f.l+'">'+f.choice.map(c=>'<button type="button" data-seg="'+f.k+'" data-v="'+c+'" aria-pressed="'+(cur[f.k]===c)+'">'+c+'</button>').join('')+'</div></div>';
      const attrs=' name="'+f.k+'" maxlength="'+f.max+'" placeholder="'+esc(f.ph||'')+'"'+(f.ac?' autocomplete="'+f.ac+'"':' autocomplete="off"')+(f.inputmode?' inputmode="'+f.inputmode+'"':'');
      return '<div class="'+cls+'" data-f="'+f.k+'"><label for="tpf-'+f.k+'">'+f.l+'</label>'+(f.area?'<textarea id="tpf-'+f.k+'" rows="2"'+attrs+'>'+val+'</textarea>':'<input id="tpf-'+f.k+'" type="'+(f.type||'text')+'"'+attrs+' value="'+val+'">')+'<span class="tpf-e" hidden></span></div>';
    };
    ov.innerHTML='<div class="tpf" role="dialog" aria-modal="true" aria-label="Thông tin cá nhân"><header class="tpf-head"><div><span class="tpf-eyebrow">Tài khoản</span><strong>Thông tin cá nhân</strong><small>'+esc(email)+'</small></div><button type="button" class="tpf-x" data-a="close" aria-label="Đóng"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M6 6l12 12M18 6 6 18"/></svg></button></header>'+
      '<div class="tpf-body"><button type="button" class="tpf-scan" data-a="scan"><span class="tpf-scan-icon">'+ICO.cam+'</span><span class="tpf-scan-copy"><strong>Quét CCCD bằng AI</strong><small>Chụp hai mặt để tự điền thông tin</small></span><span class="tpf-scan-arrow" aria-hidden="true">›</span></button><div class="tpf-help" role="status" data-help></div><p class="tpf-note">'+ICO.lock+'<span>Thông tin đã lưu chỉ có trên thiết bị này và gắn với tài khoản của bạn. Khi quét, ảnh CCCD được gửi tới dịch vụ AI để đọc; vui lòng kiểm tra trước khi lưu.</span></p>'+
      groups.map(g=>'<section class="tpf-sec"><h3><span>'+g.n+'</span></h3><div class="tpf-grid">'+g.f.map(fieldHtml).join('')+'</div></section>').join('')+'</div>'+
      '<footer class="tpf-foot"><button type="button" class="del" data-a="clear">Xoá</button><button type="button" data-a="close">Đóng</button><button type="button" class="pri" data-a="save">Lưu thông tin</button></footer>'+
      '<section class="tpf-scan-view" aria-label="Chụp hai mặt căn cước" hidden><div class="tpf-scan-heading"><button type="button" data-a="scan-back" aria-label="Quay lại">‹</button><div><h2>Chụp căn cước công dân</h2><p>Chụp rõ hai mặt, đủ bốn góc và tránh bị loá sáng.</p></div></div><div class="tpf-scan-photos">'+['Mặt trước','Mặt sau'].map((label,i)=>'<div class="tpf-photo"><strong>'+label+'</strong><button type="button" data-photo="'+i+'" aria-label="Chụp '+label.toLowerCase()+' CCCD">'+ICO.cam+'<span>Chụp ảnh</span></button><input type="file" accept="image/*" capture="environment" data-scanfile="'+i+'" hidden></div>').join('')+'</div><p class="tpf-scan-message" role="status" aria-live="polite" data-scan-message></p><button type="button" class="tpf-scan-submit" data-a="scan-read" disabled>Đọc thông tin</button><p class="tpf-scan-message">Hai ảnh được gửi tới dịch vụ AI để đọc. Kiểm tra thông tin trước khi lưu.</p></section></div>';
    d.body.appendChild(ov);const oldOv=d.body.style.overflow;d.body.style.overflow='hidden';
    const help=ov.querySelector('[data-help]'),say=(t,bad)=>{help.textContent=t||'';help.classList.toggle('err',!!bad);};
    const read=()=>{const v={};for(const f of FIELDS){if(f.choice){const b=ov.querySelector('[data-seg="'+f.k+'"][aria-pressed=true]');if(b)v[f.k]=b.dataset.v;continue;}const el=ov.querySelector('[name="'+f.k+'"]');if(!el)continue;let t=el.value;if(f.digits)t=t.replace(/\D/g,'');if(f.date)t=normDate(t);if(f.caps)t=t.toLocaleUpperCase('vi-VN');v[f.k]=t;}return clean(v);};
    const fill=v=>{for(const f of FIELDS){if(f.choice){ov.querySelectorAll('[data-seg="'+f.k+'"]').forEach(b=>b.setAttribute('aria-pressed',String(b.dataset.v===v[f.k])));continue;}const el=ov.querySelector('[name="'+f.k+'"]');if(el)el.value=v[f.k]||'';}};
    const scanView=ov.querySelector('.tpf-scan-view'),scanBody=ov.querySelector('.tpf-body'),scanFooter=ov.querySelector('.tpf-foot'),scanMsg=ov.querySelector('[data-scan-message]'),scanSubmit=ov.querySelector('[data-a="scan-read"]');
    const photos=[null,null],photoUrls=[null,null];let scanController=null;
    function clearPhotos(){for(let i=0;i<2;i++){if(photoUrls[i])root.URL.revokeObjectURL(photoUrls[i]);photoUrls[i]=null;photos[i]=null;const button=ov.querySelector('[data-photo="'+i+'"]');button.innerHTML=ICO.cam+'<span>Chụp ảnh</span>';const input=ov.querySelector('[data-scanfile="'+i+'"]');input.value='';}scanSubmit.disabled=true;scanMsg.textContent='';scanMsg.classList.remove('err');}
    function scanBack(){if(scanController){scanController.abort();scanController=null;}clearPhotos();scanView.hidden=true;scanBody.hidden=false;scanFooter.hidden=false;ov.querySelector('[data-a="scan"]').focus({preventScroll:true});}
    function close(){if(scanController)scanController.abort();clearPhotos();ov.remove();d.body.style.overflow=oldOv;if(prev&&prev.isConnected)prev.focus({preventScroll:true});}
    ov.addEventListener('focusout',e=>{const el=e.target;if(!el.name)return;const f=FIELDS.find(x=>x.k===el.name);if(!f)return;if(f.date)el.value=normDate(el.value);if(f.digits)el.value=el.value.replace(/\D/g,'');});
    ov.addEventListener('keydown',e=>{if(e.key==='Escape')close();});
    ov.addEventListener('click',async e=>{
      if(e.target===ov){close();return;}
      const photo=e.target.closest('[data-photo]');if(photo){if(!scanController)ov.querySelector('[data-scanfile="'+photo.dataset.photo+'"]').click();return;}
      const seg=e.target.closest('[data-seg]');if(seg){const same=seg.getAttribute('aria-pressed')==='true';ov.querySelectorAll('[data-seg="'+seg.dataset.seg+'"]').forEach(b=>b.setAttribute('aria-pressed','false'));if(!same)seg.setAttribute('aria-pressed','true');return;}
      const b=e.target.closest('[data-a]');if(!b)return;const a=b.dataset.a;
      if(a==='close')close();
      else if(a==='save'){
        const v=read(),err=validate(v);ov.querySelectorAll('.tpf-f').forEach(x=>{const k=x.dataset.f,m=x.querySelector('.tpf-e');x.classList.toggle('bad',!!err[k]);if(m){m.hidden=!err[k];m.textContent=err[k]||'';}});
        if(Object.keys(err).length){say('Kiểm tra lại các mục báo đỏ.',true);const first=ov.querySelector('.tpf-f.bad input,.tpf-f.bad textarea');if(first)first.focus();return;}
        try{persist(v);notify();say('Đã lưu.');setTimeout(close,350);}catch(x){say(x.message,true);}
      }
      else if(a==='clear'){
        if(!b.classList.contains('armed')){b.classList.add('armed');b.textContent='Chạm lần nữa để xoá';setTimeout(()=>{if(b.isConnected){b.classList.remove('armed');b.textContent='Xoá';}},3000);return;}
        try{clear();fill({});say('Đã xoá toàn bộ thông tin cá nhân trên thiết bị này.');}catch(x){say(x.message,true);}
      }
      else if(a==='scan'){
        if(!root.TascoAsk||!root.TascoAsk.readIdCard){say('Chưa dùng được AI đọc ảnh. Hãy tải lại trang.',true);return;}
        say('');scanBody.hidden=true;scanFooter.hidden=true;scanView.hidden=false;scanView.querySelector('[data-a="scan-back"]').focus({preventScroll:true});
      }
      else if(a==='scan-back'){scanBack();}
      else if(a==='scan-read'){
        if(scanController||!photos.every(Boolean))return;
        const ctl=new AbortController();scanController=ctl;scanSubmit.disabled=true;scanMsg.textContent='AI đang đọc hai mặt CCCD…';scanMsg.classList.remove('err');
        try{
          const r=await root.TascoAsk.readIdCard(photos.slice(),{signal:ctl.signal,parallel:false});if(ctl.signal.aborted||!ov.isConnected)return;
          const f=r.fields||{},v=read();let n=0;
          for(const k of Object.keys(f)){if(!KEYS.includes(k))continue;let x=f[k];if(k==='idNumber')x=String(x).replace(/\D/g,'');if(['dob','idIssued','idExpiry'].includes(k))x=normDate(x);if(k==='fullName')x=String(x).toLocaleUpperCase('vi-VN');if(x){v[k]=x;n++;}}
          fill(v);scanController=null;scanBack();say('Đã đọc '+n+' mục từ CCCD'+(r.engine?' ('+r.engine+')':'')+'. Kiểm tra lại rồi bấm Lưu.');
        }catch(x){if(!ctl.signal.aborted&&ov.isConnected){scanMsg.textContent=x&&x.message||'Chưa đọc được CCCD.';scanMsg.classList.add('err');}}
        finally{if(scanController===ctl){scanController=null;scanSubmit.disabled=!photos.every(Boolean);}}
      }
    });
    ov.querySelectorAll('[data-scanfile]').forEach(input=>input.addEventListener('change',e=>{
      const file=e.target.files&&e.target.files[0],i=Number(e.target.dataset.scanfile);e.target.value='';if(!file)return;
      if(!/^image\//i.test(file.type)||file.size>20*1024*1024){scanMsg.textContent='Vui lòng chọn ảnh dưới 20 MB.';scanMsg.classList.add('err');return;}
      if(photoUrls[i])root.URL.revokeObjectURL(photoUrls[i]);photos[i]=file;photoUrls[i]=root.URL.createObjectURL(file);
      const button=ov.querySelector('[data-photo="'+i+'"]');button.innerHTML='<img alt="Ảnh '+(i?'mặt sau':'mặt trước')+' CCCD"><span>Chụp lại</span>';button.querySelector('img').src=photoUrls[i];button.setAttribute('aria-label','Chụp lại '+(i?'mặt sau':'mặt trước')+' CCCD');
      scanMsg.textContent='';scanMsg.classList.remove('err');scanSubmit.disabled=!photos.every(Boolean);
    }));
    setTimeout(()=>{const f=ov.querySelector('input:not([type=file]):not([readonly])');if(f&&!cur.fullName)f.focus({preventScroll:true});},60);
  }
  if(root.document){const init=()=>paintRow();if(root.document.readyState==='loading')root.document.addEventListener('DOMContentLoaded',init);else init();}
  return {open,get,set,account:()=>acct,clear,mask,setUser,fields:()=>FIELDS.map(f=>f.k),onChange:fn=>{if(typeof fn==='function')listeners.push(fn);return()=>{listeners=listeners.filter(x=>x!==fn);};}};
});
