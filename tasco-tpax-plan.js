/* b205: "Phương án & trình duyệt" — chỉnh phương án, đánh giá bồi thường viên, trình duyệt PASC lên TPAX qua máy trung gian.
   Đọc: pasc_plan_load -> tpax_catalog k='pasc2:'+so_hs. Ghi: pasc_plan_save. Trình: pasc_submit (chỉ sau khi người dùng xác nhận). Không duyệt. */
(function(root){
  'use strict';
  const LIMIT=10000000,ACT={PHUONG_AN:'Chỉ phương án',PHUONG_AN_BOI_THUONG:'Phương án kèm bồi thường',PHUONG_AN_BOI_THUONG_BAO_LANH:'Kèm bồi thường và bảo lãnh'};
  /* Tên rút gọn của danh mục NGUYEN_NHAN_GIAM_TRU trên TPAX (24/12/2026) */
  const REASONS=[['TPAX/GTBT/01','Không hạn chế thiệt hại, không báo ngay (10%)'],['TPAX/GTBT/02','Báo tổn thất quá 05 ngày (10%)'],['TPAX/GTBT/03','Tự ý di chuyển xe khỏi hiện trường, tự sửa (20–50%)'],['TPAX/GTBT/04','Chạy quá tốc độ trên 20% đến 50% (20–50%)'],['TPAX/GTBT/05','Kê khai không đầy đủ, tăng rủi ro không báo (20–50%)'],['TPAX/GTBT/06','Không bảo lưu quyền đòi người thứ ba (từ 50%)'],['TPAX/GTBT/07','Không trung thực, che giấu thông tin (từ 50%)'],['TPAX/GTBT/08','Quá tải hoặc quá số người (20–50%)'],['TPAX/GTBT/09','Nguyên nhân khác']];
  const fmt=n=>Math.round(Number(n)||0).toLocaleString('vi-VN');
  const pctText=n=>Number.isFinite(n)?String(n).replace('.',','):'';
  function pct(v){const t=String(v??'').trim().replace(',','.');if(t==='')return 0;return /^\d{1,3}(\.\d{1,2})?$/.test(t)&&Number(t)<=100?Number(t):NaN;}
  /* Đúng thứ tự như TPAX: khấu hao trên vật tư sau giảm giá, giảm trừ trên phần còn lại, rồi trừ miễn thường.
     b454: giảm trừ cộng số lẻ của mọi hạng mục rồi mới làm tròn MỘT lần (làm tròn từng hạng mục làm app lệch TPAX 1 đ); khấu hao vẫn làm tròn từng hạng mục. */
  function calc(pa,d){
    const o={dx:0,gg:0,kh:0,gt:0,mt:(d.mt||0)*(d.vu||0)};
    for(const r of pa.rows){const x=d.rows[r.hang_muc]||{kh:r.kh,gt:r.gt},kh=Math.round((r.vt-r.gg_vt)*(x.kh||0)/100),gt=(r.dx-kh-r.gg)*(x.gt||0)/100;o.dx+=r.dx;o.gg+=r.gg;o.kh+=kh;o.gt+=gt;}
    o.gt=Math.round(o.gt);
    o.bt=Math.max(0,o.dx-o.gg-o.kh-o.gt-o.mt);return o;
  }
  const draftPlan=pa=>({vu:pa.so_vu||1,mt:pa.mt_vu,rows:Object.fromEntries(pa.rows.map(r=>[r.hang_muc,{kh:r.kh,gt:r.gt,nn:r.nn||''}]))});
  const draftBtv=s=>({v:{...s.btv.v},danh_gia:s.btv.danh_gia||''});
  const planDirty=(pa,d)=>!!pa&&(d.vu!==pa.so_vu||d.mt!==pa.mt_vu||pa.rows.some(r=>{const x=d.rows[r.hang_muc];return x.kh!==r.kh||x.gt!==r.gt||x.nn!==(r.nn||'');}));
  const btvDirty=(s,d)=>d.danh_gia.trim()!==(s.btv.danh_gia||'').trim()||s.crit.some(([k])=>(d.v[k]||'')!==(s.btv.v[k]||''));
  function planErrors(pa,d){
    const e=[];if(!Number.isInteger(d.vu)||d.vu<1||d.vu>20)e.push('Số vụ phải từ 1 đến 20.');
    if(!Number.isSafeInteger(d.mt)||d.mt<0)e.push('Mức miễn thường chưa hợp lệ.');
    for(const r of pa.rows){const x=d.rows[r.hang_muc];if(!Number.isFinite(x.kh)||!Number.isFinite(x.gt)){e.push(r.ten+': % phải từ 0 đến 100, tối đa 2 số lẻ.');break;}}
    return e;
  }
  const btvMissing=(s,d)=>s.crit.filter(([k,,o])=>!o.some(([m])=>m===d.v[k])).map(x=>x[1]).concat(d.danh_gia.trim()?[]:['Nhận xét']);
  /* b290: bản nháp "Làm PASC" trên app so với đề xuất trong phương án TPAX, theo hạng mục. Màn này chỉ đọc số TPAX,
     nên số sửa trên app sau khi đã đẩy báo giá phải được chỉ ra. draft: {rows:[{hang_muc,ten,dx}], complete}. */
  function drift(pa,draft){
    if(!pa||!draft||!draft.rows.length)return [];
    const mine=new Map(),out=[];
    for(const r of draft.rows)mine.set(r.hang_muc,{ten:r.ten,dx:(mine.get(r.hang_muc)?.dx||0)+r.dx});
    for(const r of pa.rows){
      const m=mine.get(r.hang_muc);mine.delete(r.hang_muc);
      if(!m&&!draft.complete)continue; // còn dòng nháp chưa ghép hạng mục: không kết luận là app thiếu
      const app=m?m.dx:0;if(app!==r.dx)out.push({ten:r.ten,app,tpax:r.dx});
    }
    for(const m of mine.values())if(m.dx)out.push({ten:m.ten,app:m.dx,tpax:0});
    return out;
  }
  /* b453: điền khấu hao đã nhập ở bản nháp "Làm PASC" vào phương án đang sửa. Chỉ điền để người dùng xem rồi tự bấm lưu. */
  function fillKh(pa,plan,draft){
    const done=[],mix=[];
    for(const m of draft?.rows||[]){
      const r=pa.rows.find(x=>x.hang_muc===m.hang_muc),x=plan.rows[m.hang_muc];if(!r||!x||!(r.vt>0))continue;
      if(m.khMix){mix.push(m.ten);continue;}
      if(m.kh>0&&m.kh!==x.kh){done.push(m.ten+' '+pctText(x.kh||0)+'% → '+pctText(m.kh)+'%');x.kh=m.kh;}
    }
    return [done.length?'Đã điền: '+done.join(', ')+'. Kiểm tra rồi bấm lưu.':'',mix.length?'Các dòng khác mức khấu hao, chưa điền: '+mix.join(', ')+'.':''].filter(Boolean).join(' ');
  }
  /* Không sửa được: trả lý do. */
  function locked(s){
    if(!s.pa)return 'Hồ sơ chưa có phương án trên TPAX. Hãy đẩy báo giá và chọn "Lưu và tạo phương án" trước.';
    if(s.cho)return 'Đang chờ duyệt, trình bởi '+s.cho.nguoi+' lúc '+s.cho.ngay+'.';
    if(s.ma_trang_thai!=='TPAX/TTHS/05')return 'Hồ sơ đang ở "'+s.trang_thai+'", không sửa hoặc trình phương án từ app được.';
    if(s.pa.da_duyet!=='K'||s.pa.rows.some(r=>r.khoa))return 'Phương án này đã được duyệt.';
    if(s.so_nv!==1||s.nv_dt!=='XE')return 'Hồ sơ có nhiều nghiệp vụ, hãy làm trên TPAX.';
    return '';
  }
  /* Riêng phần tính tiền có khoản app chưa hỗ trợ thì không cho sửa số, vẫn đánh giá và trình được */
  const planLocked=s=>s.pa&&s.pa.rows.some(r=>r.khac)?'Phương án có khoản khấu trừ, đối trừ hoặc % trách nhiệm nhập trên TPAX. Hãy chỉnh số trên TPAX.':'';
  const defaultAct=s=>s.pa&&s.pa.tong<LIMIT?'PHUONG_AN_BOI_THUONG':'PHUONG_AN';
  function actBlock(s,h){if(h==='PHUONG_AN')return '';if(s.pa.tong>=LIMIT)return 'Chỉ khi bồi thường dưới 10 triệu';if(h==='PHUONG_AN_BOI_THUONG_BAO_LANH'&&s.so_xe>1)return 'Không dùng cho hồ sơ từ 2 xe';return '';}
  function gates(s,d){
    const out=[],add=(ok,t)=>out.push({ok:!!ok,t});
    add(!planDirty(s.pa,d.plan),planDirty(s.pa,d.plan)?'Phương án có thay đổi chưa lưu':'Phương án đã lưu trên TPAX');
    add(s.btv.xong&&s.btv.danh_gia.trim()&&!btvDirty(s,d.btv),!s.btv.xong?'Chưa có đánh giá của bồi thường viên':btvDirty(s,d.btv)?'Đánh giá có thay đổi chưa lưu':'Bồi thường viên đã đánh giá');
    if(s.pa.tong<=0)add(false,'Số tiền bồi thường bằng 0');
    if(s.so_cho!==1)add(false,'Hồ sơ có '+s.so_cho+' phương án chờ trình, hãy trình trên TPAX');
    if(s.pa.chon!=='D')add(false,'Phương án chưa được chọn để trình trên TPAX');
    if(s.pa.xe_xong==='K')add(false,'Xe chưa kết thúc giám định chi tiết');
    if(s.pa.khoa==='T')add(false,'Phương án đang chờ duyệt ở lần trình khác');
    if(s.pa.vuot_tran==='C')add(false,'Có hạng mục vượt giá trần');
    if(!s.duyet.length)add(false,'TPAX chưa xác định người duyệt');
    const b=actBlock(s,d.hd);if(b)add(false,b);
    if(!d.nd.trim())add(false,'Chưa có nội dung trình');
    return out;
  }
  const oldExt=m=>/chưa được hỗ trợ|bản cũ|chưa có lệnh|chưa nhận loại lệnh/i.test(m)?'Extension trên máy trung gian chưa có phần trình duyệt. Hãy nạp lại bản 1.35.116 rồi F5 tab TPAX.':m;

  function open(host,so){
    const {esc,I,client,job,toast,viewport,swipe,pdf,confirm,plate}=host;
    if(document.querySelector('.tp-pl'))return;
    const st={s:null,d:null,busy:'',msg:'',mk:'',tab:'pa',ask:false,each:true,who:false,upd:null,old:false,pick:new Set(),bulk:''};
    const bg=document.createElement('div');bg.className='dr-sheet-bg tp-view tp-pl';
    bg.innerHTML='<div class="dr-sheet" role="dialog" aria-modal="true" aria-label="Phương án và trình duyệt"><div class="dr-sheet-h"><h4>Phương án &amp; trình duyệt</h4><button type="button" data-x aria-label="Đóng">'+I.x+'</button></div><div class="tp-vb pl-body"></div><footer class="pl-foot"></footer><div class="pl-upd" hidden></div></div>';
    document.body.appendChild(bg);const release=viewport(bg),q=x=>bg.querySelector(x);let closed=false;
    const close=()=>{if(closed)return;closed=true;release();bg.remove();};
    const dirty=()=>st.s&&!locked(st.s)&&(planDirty(st.s.pa,st.d.plan)||btvDirty(st.s,st.d.btv));
    const leave=async()=>{if(st.busy==='save'||st.busy==='submit'||st.upd?.phase==='run')return toast('Đang ghi lên TPAX, hãy chờ xong.');if(dirty()&&!await confirm({title:'Bỏ thay đổi chưa lưu?',text:'Các số vừa sửa chưa được ghi lên TPAX.',ok:'Bỏ'}))return;close();};
    /* Bản đọc mới: giữ phần đang sửa dở, trừ phần vừa lưu xong */
    const adopt=(s,done)=>{
      const o=st.s,d=st.d;s.crit=s.crit||[];
      const keepP=o&&o.pa&&s.pa&&!done?.plan&&planDirty(o.pa,d.plan)&&s.pa.so_id_pa===o.pa.so_id_pa&&s.pa.rows.every(r=>d.plan.rows[r.hang_muc]),keepB=o&&!done?.btv&&btvDirty(o,d.btv);
      st.s=s;st.d={plan:keepP?d.plan:s.pa?draftPlan(s.pa):null,btv:keepB?d.btv:draftBtv(s),hd:d&&s.pa&&!actBlock(s,d.hd)?d.hd:defaultAct(s),nd:d?d.nd:'Kính trình'};
      if(!keepP&&!done?.plan&&s.pa&&!locked(s)&&!planLocked(s)){const m=fillKh(s.pa,st.d.plan,host.draft?.());if(m){st.msg=m;st.mk='warn';}}
    };
    const readSnap=async()=>{const r=await client.from('tpax_catalog').select('v').eq('k','pasc2:'+so).maybeSingle();if(r.error)throw r.error;return r.data?.v||null;};
    const load=async()=>{
      if(st.busy)return;st.busy='load';st.msg='';st.ask=false;paint();
      try{const w=await job('pasc_plan_load',{},60);if(!w.ok)throw Error(w.msg);const s=await readSnap();if(!s)throw Error('Không thấy dữ liệu máy trung gian vừa đọc.');adopt(s);}
      catch(e){st.msg=oldExt(String(e.message||e));st.mk='err';}
      st.busy='';paint();
    };
    const send=async(kind,busy,changes,done)=>{
      if(st.busy)return;st.busy=busy;st.msg='';st.ask=false;paint();
      try{
        const w=await job(kind,{so_id_pa:st.s.pa.so_id_pa,sig:st.s.sig,...changes},140),slow=/Chờ quá lâu/.test(w.msg||'');
        const s=slow?null:await readSnap().catch(()=>null);if(s&&s.at!==st.s.at)adopt(s,w.ok?done:null);
        if(!w.ok)throw Error(slow?'Máy trung gian chưa trả kết quả. Hãy bấm Đọc lại TPAX để xem đã ghi hay chưa, đừng gửi lại ngay.':oldExt(w.msg));
        st.msg=w.msg;st.mk='ok';host.after?.(kind);
      }catch(e){st.msg=String(e.message||e);st.mk='err';}
      st.busy='';paint();q('.pl-body').scrollTop=0;
    };
    const save=()=>{
      const s=st.s,d=st.d,p=planDirty(s.pa,d.plan),b=btvDirty(s,d.btv);
      if(st.tab==='pa'){const e=planErrors(s.pa,d.plan);if(e.length)return toast(e[0]);if(!p)return;
        return send('pasc_plan_save','save',{plan:{so_vu:d.plan.vu,mt_vu:d.plan.mt,expect:calc(s.pa,d.plan).bt,rows:s.pa.rows.map(r=>({hang_muc:r.hang_muc,...d.plan.rows[r.hang_muc]}))}},{plan:true});}
      const m=btvMissing(s,d.btv);if(m.length)return toast('Còn thiếu: '+m[0]+'.');if(!b&&s.btv.xong)return;
      return send('pasc_plan_save','save',{btv:{danh_gia:d.btv.danh_gia.trim(),v:Object.fromEntries(s.crit.map(([k])=>[k,d.btv.v[k]]))}},{btv:true});
    };
    const note=(k,t,x)=>'<div class="pl-note is-'+k+'" role="status">'+(k==='ok'?I.check:k==='wait'?'<i class="tp-docup-spin"></i>':'')+'<span><b>'+esc(t)+'</b>'+(x?'<small>'+esc(x)+'</small>':'')+'</span></div>';
    const differ=()=>st.s&&st.s.pa&&st.s.so_xe===1&&st.s.so_nv===1?drift(st.s.pa,host.draft?.()):[];
    const canUpdate=()=>!!(st.s&&!st.s.cho&&host.canUpdate?.());
    /* b331: TPAX còn giữ giá cũ -> thẻ so sánh cũ/mới và một nút cập nhật; phương án cũ thu gọn */
    const stale=()=>canUpdate()&&differ().length>0;
    const driftCard=list=>{
      if(!list.length)return '';
      const mine=host.draft?.(),now=mine&&mine.complete?mine.rows.reduce((n,r)=>n+r.dx,0):null,old=st.s.pa.dx;
      return '<section class="pl-diff" role="alert"><header><b>TPAX đang giữ giá cũ</b><span>'+list.length+' mục lệch</span></header>'+
        (now!=null&&old!=null?'<div class="pl-tot"><div><small>Đề xuất trên TPAX</small><s>'+fmt(old)+'</s></div><i>→</i><div><small>Giá mới trên app</small><strong>'+fmt(now)+'</strong></div></div>':'')+
        '<ul>'+list.map(x=>'<li><b>'+esc(x.ten)+'</b><span><s>'+fmt(x.tpax)+'</s> → <strong>'+fmt(x.app)+'</strong></span></li>').join('')+'</ul></section>';
    };
    const oldRow=()=>{const p=st.s.pa;return '<button type="button" class="pl-oldrow" data-pl-old aria-expanded="'+st.old+'"><span>Phương án cũ: '+p.so_vu+' vụ · miễn thường '+fmt(p.mt_vu)+(st.s.btv.xong?' · đã đánh giá':'')+'</span>'+I.chev+'</button>';};
    const STEPS=['Mở lại báo giá gara','Lưu giá mới','Tạo phương án mới'];
    function updPanel(){
      const u=st.upd;if(!u)return '';
      const info=host.updateInfo?.()||{},li=(n,cls,t,x)=>'<li class="'+cls+'"><i>'+(cls==='is-done'?I.check:cls==='is-run'?'<em class="tp-docup-spin"></em>':cls==='is-err'?I.x:n)+'</i><span><b>'+t+'</b><small>'+x+'</small></span></li>';
      const cls=n=>u.phase==='ask'?'':u.phase==='done'||n<u.step?'is-done':n===u.step?(u.phase==='err'?'is-err':'is-run'):'';
      const sub=['Mở giám định rồi kết thúc lại ngay',(info.lines||0)+' dòng · đề xuất '+fmt(info.proposal||0),'Báo giá được kết thúc và khóa lại'];
      const title={ask:'Cập nhật giá mới?',run:'Đang cập nhật…',err:'Dừng ở bước '+u.step,done:'Đã cập nhật giá mới'}[u.phase];
      const lead={ask:esc(info.bien||so)+' · ghi lên TPAX, khoảng vài phút',run:'Bước '+u.step+'/3 · giữ app mở, đừng sửa hồ sơ này trên TPAX',err:'',done:'Kiểm tra số vụ, giảm trừ, đánh giá rồi trình duyệt'}[u.phase];
      const btns=u.phase==='ask'?'<button type="button" class="pl-btn" data-pl-upd-close>Để sau</button><button type="button" class="pl-btn is-main" data-pl-upd-go>Bắt đầu</button>':
        u.phase==='err'?'<button type="button" class="pl-btn" data-pl-upd-close>Đóng</button>'+(u.retry?'<button type="button" class="pl-btn is-main" data-pl-upd-go>Chạy tiếp</button>':'<button type="button" class="pl-btn is-main" data-pl-upd-reload>Đọc lại TPAX</button>'):
        u.phase==='done'?'<button type="button" class="pl-btn is-main" data-pl-upd-close>Kiểm tra phương án</button>':'';
      return '<div class="pl-upd-dim"></div><div class="pl-upd-card" role="dialog" aria-label="'+title+'"><h5>'+title+'</h5>'+(lead?'<p>'+lead+'</p>':'')+(u.msg?'<p class="pl-upd-msg" role="alert">'+esc(u.msg)+'</p>':'')+
        '<ol>'+STEPS.map((t,i)=>li(i+1,cls(i+1),t,sub[i])).join('')+li(4,'is-you','Bạn kiểm tra rồi trình duyệt','App không tự trình')+'</ol>'+(btns?'<div class="pl-upd-btns'+(u.phase==='done'?' is-one':'')+'">'+btns+'</div>':'')+'</div>';
    }
    function paintUpd(){const x=q('.pl-upd');x.innerHTML=updPanel();x.hidden=!st.upd;}
    async function runUpdate(){
      if(st.busy||st.upd?.phase==='run')return;
      st.upd={phase:'run',step:1};st.msg='';paintUpd();
      const r=await host.update(n=>{st.upd={phase:'run',step:n};paintUpd();});
      if(closed)return;
      if(!r.ok){st.upd={phase:'err',step:r.step,msg:r.msg,retry:true};paintUpd();await load();paintUpd();return;}
      /* Đọc lại phương án để chắc TPAX đã tính theo giá mới, không chỉ tin lệnh lưu */
      await load();if(closed)return;
      const left=st.mk==='err'?null:differ();
      st.upd=left===null?{phase:'err',step:3,msg:'Đã lưu giá và kết thúc báo giá nhưng chưa đọc lại được phương án. '+st.msg,retry:false}:
        left.length?{phase:'err',step:3,msg:'Đã lưu báo giá nhưng phương án trên TPAX còn '+left.length+' mục khác giá mới. Hãy kiểm tra trên TPAX trước khi trình.',retry:false}:{phase:'done',step:3};
      st.old=false;paint();paintUpd();
    }
    const same=f=>{const v=new Set(st.s.pa.rows.filter(f==='kh'?r=>r.vt>0:()=>true).map(r=>st.d.plan.rows[r.hang_muc][f]));return v.size===1?[...v][0]:v.size?null:0;};
    /* b334: số tiền nằm ngay trên thẻ đầu, đổi theo tay đang sửa */
    const sums=()=>{const s=st.s,c=calc(s.pa,st.d.plan),dirty=planDirty(s.pa,st.d.plan),cell=(l,v)=>'<div><dt>'+l+'</dt><dd>'+v+'</dd></div>';
      return '<strong>'+fmt(dirty?c.bt:s.pa.boi_thuong)+' đ<small>'+(dirty?'Bồi thường tạm tính':'Bồi thường trên TPAX')+'</small></strong><dl class="pl-nums">'+cell('Đề xuất',fmt(c.dx))+(c.gg?cell('Giảm giá','−'+fmt(c.gg)):'')+(c.kh?cell('Khấu hao','−'+fmt(c.kh)):'')+(c.gt?cell('Giảm trừ','−'+fmt(c.gt)):'')+cell('Miễn thường · '+(st.d.plan.vu||0)+' vụ','−'+fmt(c.mt))+'</dl>';};
    const pctIn=(k,v,ma,dis)=>'<span class="pl-pct"><input type="text" inputmode="decimal" autocomplete="off" enterkeyhint="done" data-pl-pct="'+k+'"'+(ma?' data-ma="'+esc(ma)+'"':'')+' value="'+(v==null?'':esc(Number.isFinite(v)?pctText(v):''))+'"'+(v==null?' placeholder="—" title="Các hạng mục đang khác nhau"':'')+(dis?' disabled':'')+' aria-label="'+(k==='kh'?'Khấu hao':'Giảm trừ')+' phần trăm"><i>%</i></span>';
    function tabPlan(lock){
      const s=st.s,d=st.d.plan,no=lock||planLocked(s),dis=no||st.busy?' disabled':'',nn=new Set(s.pa.rows.flatMap(r=>d.rows[r.hang_muc].nn.split(',').filter(Boolean))),hasGt=s.pa.rows.some(r=>d.rows[r.hang_muc].gt>0),n=s.pa.rows.filter(r=>st.pick.has(r.hang_muc)).length;
      const name=r=>'<span><b>'+esc(r.ten)+'</b><small'+(r.dx?'':' class="is-zero"')+'>'+(r.dx?fmt(r.dx-r.gg)+' đ':'Đang 0 đ')+'</small></span>';
      return (no&&!lock?note('warn','Không chỉnh số được từ app',no):'')+
        '<section class="pl-grid"><div class="pl-tile"><span class="pl-l">Số vụ</span><div class="pl-step"><button type="button" data-pl-vu="-1" aria-label="Bớt một vụ"'+(d.vu<=1?' disabled':dis)+'>−</button><b data-pl-vuv>'+d.vu+'</b><button type="button" data-pl-vu="1" aria-label="Thêm một vụ"'+(d.vu>=20?' disabled':dis)+'>+</button></div></div>'+
        '<label class="pl-tile"><span class="pl-l">Miễn thường / vụ</span><span class="pl-money"><input type="text" inputmode="numeric" autocomplete="off" enterkeyhint="done" data-pl-mt value="'+fmt(d.mt)+'"'+dis+'><i>đ</i></span></label>'+
        '<label class="pl-tile"><span class="pl-l">Khấu hao phụ tùng</span>'+pctIn('kh',same('kh'),'',dis||!s.pa.rows.some(r=>r.vt>0))+'</label>'+
        '<label class="pl-tile"><span class="pl-l">Giảm trừ chung</span>'+pctIn('gt',same('gt'),'',dis)+'</label></section>'+
        '<section class="pl-card pl-items"><div class="pl-items-h"><b>Hạng mục<i>'+(n?n+'/':'')+s.pa.rows.length+'</i></b>'+(dis?'':'<button type="button" data-pl-all>'+(n===s.pa.rows.length?'Bỏ chọn':'Chọn tất cả')+'</button>')+'</div>'+
        '<ul class="pl-rows"><li class="pl-rows-h"><span></span><em>Khấu hao</em><em>Giảm trừ</em></li>'+s.pa.rows.map(r=>'<li'+(!dis&&st.pick.has(r.hang_muc)?' class="is-picked"':'')+'>'+(dis?name(r):'<button type="button" class="pl-pick" role="checkbox" aria-checked="'+st.pick.has(r.hang_muc)+'" data-pl-pick="'+esc(r.hang_muc)+'"><i>'+I.check+'</i>'+name(r)+'</button>')+(r.vt>0?pctIn('kh',d.rows[r.hang_muc].kh,r.hang_muc,dis):'<em></em>')+pctIn('gt',d.rows[r.hang_muc].gt,r.hang_muc,dis)+'</li>').join('')+'</ul></section>'+
        '<section class="pl-card pl-why" data-pl-nnbox'+(hasGt?'':' hidden')+'><h5>Nguyên nhân giảm trừ</h5><div class="pl-nn">'+REASONS.map(([m,l])=>'<button type="button" role="checkbox" aria-checked="'+nn.has(m)+'" data-pl-nn="'+m+'"'+dis+'><i>'+I.check+'</i><span>'+esc(l)+'</span></button>').join('')+'</div></section>';
    }
    const picking=lock=>st.tab==='pa'&&st.each&&!lock&&!planLocked(st.s)?st.s.pa.rows.filter(r=>st.pick.has(r.hang_muc)).length:0;
    const bulkOk=()=>st.bulk!==''&&Number.isFinite(pct(st.bulk));
    const bulkText=()=>bulkOk()?'Áp giảm trừ '+pctText(pct(st.bulk))+'%':'Chọn mức giảm trừ';
    const SVG=p=>'<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">'+p+'</svg>';
    const IC={load:SVG('<path d="M20 11a8 8 0 1 0-2.3 6.3M20 4v7h-7"/>'),undo:SVG('<path d="M9 7 4 12l5 5M4 12h10a6 6 0 0 1 6 6"/>'),x:SVG('<path d="M6 6l12 12M18 6 6 18"/>')};
    /* Một kiểu thanh đáy: nút tròn phụ + nút chính bo tròn có dòng phụ */
    const dock=(side,label,main,sub,dis)=>'<div class="pl-dock"><button type="button" class="pl-round" aria-label="'+label+'" '+side[1]+'>'+side[0]+'</button><button type="button" class="pl-main" '+main[1]+(dis?' disabled':'')+'><b>'+main[0]+'</b>'+(sub?'<small>'+sub+'</small>':'')+'</button></div>';
    function tabBtv(lock){
      const s=st.s,d=st.d.btv,dis=lock||st.busy?' disabled':'';
      /* b335: tiêu đề có số mục đã chọn, mỗi tiêu chí là một thanh 2 nấc */
      return '<section class="pl-card pl-crits"><div class="pl-items-h"><b>Tiêu chí đánh giá<i>'+s.crit.filter(([k])=>d.v[k]).length+'/'+s.crit.length+'</i></b></div>'+s.crit.map(([k,t,o])=>'<div class="pl-crit"><span>'+esc(t)+'</span><div role="radiogroup" aria-label="'+esc(t)+'">'+o.map(([m,l],i)=>'<button type="button" role="radio" class="'+(i?'is-no':'is-yes')+'" aria-checked="'+(d.v[k]===m)+'" data-pl-cr="'+esc(k)+'" data-v="'+esc(m)+'"'+dis+'>'+esc(l)+'</button>').join('')+'</div></div>').join('')+'</section>'+
        '<section class="pl-card"><label class="pl-ta"><span class="pl-l">Nhận xét của bồi thường viên</span><textarea rows="3" maxlength="1000" data-pl-dg placeholder="Ví dụ: 1 vụ, giải quyết theo quy định"'+dis+'>'+esc(d.danh_gia)+'</textarea></label></section>';
    }
    function tabSend(lock){
      const s=st.s,d=st.d,dis=lock||st.busy?' disabled':'',g=lock?[]:gates(s,d),tr=s.ls||[];
      const hist=tr.length?'<section class="pl-card"><h5>Các lần trình</h5><ul class="pl-hist">'+tr.map(x=>'<li><b>'+esc(x.tt==='D'?'Đã duyệt':x.tt==='C'?'Chờ duyệt':x.tt==='T'?'Từ chối':'Đã xử lý')+'</b><small>'+esc(x.nguoi+' trình '+x.ngay+(x.ngay_duyet?' · '+x.duyet+' '+x.ngay_duyet:'')+(x.nd_duyet?' · '+x.nd_duyet:''))+'</small></li>').join('')+'</ul></section>':'';
      const docs='<div class="pl-docs"><button type="button" data-pl-pdf="pasc">'+I.file+'Tờ trình phương án</button>'+(d.hd!=='PHUONG_AN'?'<button type="button" data-pl-pdf="pascbt">'+I.file+'Tờ trình bồi thường</button>':'')+'</div>';
      if(lock)return docs+hist;
      return '<section class="pl-card"><h5>Loại trình</h5><div class="pl-acts" role="radiogroup">'+Object.entries(ACT).map(([k,l])=>{const b=actBlock(s,k);return '<button type="button" role="radio" aria-checked="'+(d.hd===k)+'" data-pl-hd="'+k+'"'+(b?' disabled':dis)+'><i></i><span><b>'+l+'</b>'+(b?'<small>'+esc(b)+'</small>':'')+'</span></button>';}).join('')+'</div></section>'+
        docs+
        '<section class="pl-card"><label class="pl-ta"><span class="pl-l">Nội dung trình</span><input type="text" maxlength="500" data-pl-nd value="'+esc(d.nd)+'"'+dis+'></label>'+
        '<button type="button" class="pl-more" data-pl-who aria-expanded="'+st.who+'"><span>Người duyệt <small>'+esc([...new Set(s.duyet.map(x=>x.ten_cap.split('-').pop().trim()))].join(', '))+' · '+s.duyet.length+' người</small></span>'+I.chev+'</button>'+(st.who?'<p class="pl-who">'+esc(s.duyet.map(x=>x.ten||x.nsd).join(', '))+'</p>':'')+'</section>'+
        '<section class="pl-card"><h5>Điều kiện</h5><ul class="pl-gate">'+g.map(x=>'<li class="'+(x.ok?'is-ok':'is-no')+'"><i>'+(x.ok?I.check:I.x)+'</i>'+esc(x.t)+'</li>').join('')+'</ul></section>'+hist;
    }
    function foot(lock){
      const s=st.s,d=st.d,reload=[IC.load,'data-pl-load'];
      if(st.busy)return '<div class="pl-dock"><button type="button" class="pl-main" disabled><b>'+({load:'Đang đọc TPAX…',save:'Đang lưu lên TPAX…',submit:'Đang trình duyệt…'}[st.busy])+'</b></button></div>';
      if(s&&s.pa&&!st.old&&stale())return dock(reload,'Đọc lại TPAX',['Cập nhật giá mới lên TPAX','data-pl-upd'],differ().length+' mục lệch');
      if(!s||lock)return dock([IC.x,'data-x'],'Đóng',['Đọc lại TPAX','data-pl-load'],'');
      if(st.tab==='gui'){
        if(st.ask)return '<p class="pl-ask"><b>Trình duyệt '+esc(ACT[d.hd].toLowerCase())+'?</b><span>'+esc(plate(so)||so)+' · bồi thường '+fmt(s.pa.tong)+' đ. '+(differ().length?'Còn '+differ().length+' hạng mục khác tab Làm PASC. ':'')+'Trình bằng tài khoản '+esc(s.nsd||'đang đăng nhập ở máy trung gian')+', TPAX sẽ gửi email cho người duyệt.</span></p>'+dock([IC.x,'data-pl-no'],'Hủy',['Xác nhận trình duyệt','data-pl-yes'],'');
        return dock(reload,'Đọc lại TPAX',['Trình duyệt','data-pl-ask'],fmt(s.pa.tong)+' đ',gates(s,d).some(x=>!x.ok));
      }
      const n=picking(lock);
      if(n)return '<div class="pl-seg" role="group" aria-label="Mức giảm trừ">'+[0,10,20,30].map(x=>'<button type="button" aria-pressed="'+(st.bulk===String(x))+'" data-pl-q="'+x+'">'+x+'%</button>').join('')+'<span class="pl-pct"><input type="text" inputmode="decimal" autocomplete="off" data-pl-bulk placeholder="khác" value="'+([0,10,20,30].map(String).includes(st.bulk)?'':esc(st.bulk))+'" aria-label="Mức khác"><i>%</i></span></div>'+
        dock([IC.x,'data-pl-clear'],'Bỏ chọn',[bulkText(),'data-pl-apply'],n+' hạng mục',!bulkOk());
      const pa=st.tab==='pa',can=pa?planDirty(s.pa,d.plan)&&!planLocked(s):btvDirty(s,d.btv)||!s.btv.xong;
      return can?dock([IC.undo,'data-pl-undo'],'Hoàn tác',[pa?'Lưu phương án':'Lưu đánh giá','data-pl-save'],pa?'Bồi thường tạm tính '+fmt(calc(s.pa,d.plan).bt)+' đ':'')
        :dock(reload,'Đọc lại TPAX',['Tiếp tục','data-pl-tab="'+(pa?'btv':'gui')+'"'],pa?'Đánh giá':'Trình duyệt');
    }
    function paint(){
      if(closed)return;const body=q('.pl-body'),top=body.scrollTop,s=st.s,lock=s?locked(s):'';
      let h='';
      if(st.busy==='load'&&!s)h=note('wait','Đang đọc TPAX…','Máy trung gian đang lấy phương án và người duyệt');
      if(st.busy==='save'||st.busy==='submit')h=note('wait',st.busy==='save'?'Đang lưu lên TPAX…':'Đang trình duyệt…','Đừng sửa hồ sơ này trên TPAX cho đến khi xong');
      else if(st.msg)h+=note(st.mk,st.mk==='ok'?'Đã ghi lên TPAX':st.mk==='warn'?'Khấu hao từ bản nháp':'Chưa hoàn tất',st.msg);
      if(s){
        if(s.pa)h='<section class="pl-head"><div><b>'+esc(plate(so)||'')+'</b><small>'+esc(so)+'</small></div><p>'+esc(s.pa.ten)+'</p><div data-pl-sum>'+sums()+'</div></section>'+h;
        if(lock&&!stale()&&!(st.mk==='ok'&&st.msg))h+=note(s.cho?'ok':'warn',s.cho?'Đã trình duyệt':'Chỉ xem',lock);
        if(s.pa){
          const ok={pa:!planDirty(s.pa,st.d.plan),btv:s.btv.xong&&!btvDirty(s,st.d.btv),gui:!!s.cho};
          const old=stale();
          if(old){h+=driftCard(differ())+oldRow();}
          else if(differ().length&&st.tab!=='btv')h+=driftCard(differ());
          if(!old||st.old)h+='<div class="pl-tabs" role="tablist">'+[['pa','Phương án'],['btv','Đánh giá'],['gui','Trình duyệt']].map(([k,l],i)=>'<button type="button" role="tab" aria-selected="'+(st.tab===k)+'" class="'+(ok[k]?'is-done':'')+'" data-pl-tab="'+k+'"><i>'+(ok[k]?I.check:i+1)+'</i>'+l+'</button>').join('')+'</div>'+(st.tab==='pa'?tabPlan(lock):st.tab==='btv'?tabBtv(lock):tabSend(lock));
        }
      }
      body.innerHTML=h;q('.pl-foot').innerHTML=foot(lock);body.scrollTop=top;
    }
    /* Khi đang gõ: chỉ cập nhật tổng, chân bảng và khối nguyên nhân, giữ nguyên ô đang nhập */
    const live=()=>{const x=q('[data-pl-sum]');if(x)x.innerHTML=sums();const n=q('[data-pl-nnbox]');if(n)n.hidden=!st.s.pa.rows.some(r=>st.d.plan.rows[r.hang_muc].gt>0);q('.pl-foot').innerHTML=foot(locked(st.s));};
    bg.addEventListener('input',e=>{
      const t=e.target,d=st.d;if(!d)return;
      if(t.matches('[data-pl-bulk]')){st.bulk=t.value.trim();const go=q('[data-pl-apply]');if(go){go.disabled=!bulkOk();go.querySelector('b').textContent=bulkText();}bg.querySelectorAll('[data-pl-q]').forEach(x=>x.setAttribute('aria-pressed',String(x.dataset.plQ===st.bulk)));return;}
      if(t.matches('[data-pl-mt]')){const n=t.value.replace(/\D/g,'').slice(0,12),right=(t.value.slice(t.selectionStart??t.value.length).match(/\d/g)||[]).length;d.plan.mt=n?Number(n):0;const f=n?fmt(n):'';if(t.value!==f){t.value=f;let p=f.length,k=right;while(p>0&&k>0)if(/\d/.test(f[--p]))k--;try{t.setSelectionRange(p,p);}catch(_){}}return live();}
      if(t.matches('[data-pl-pct]')){const k=t.dataset.plPct,v=pct(t.value);t.setAttribute('aria-invalid',String(!Number.isFinite(v)));
        for(const r of st.s.pa.rows)if(t.dataset.ma?r.hang_muc===t.dataset.ma:k==='gt'||r.vt>0){const x=d.plan.rows[r.hang_muc];x[k]=v;if(k==='gt'&&v===0)x.nn='';if(k==='gt'&&v>0&&!x.nn)x.nn=[...bg.querySelectorAll('[data-pl-nn][aria-checked=true]')].map(b=>b.dataset.plNn).join(',');}
        return live();}
      if(t.matches('[data-pl-dg]')){d.btv.danh_gia=t.value;return live();}
      if(t.matches('[data-pl-nd]')){d.nd=t.value;st.ask=false;q('.pl-foot').innerHTML=foot('');}
    });
    /* b332: bàn phím mở thì đưa ô đang gõ vào giữa phần còn nhìn thấy. Bàn phím iOS trồi lên chậm nên cuộn lại vài nhịp. */
    const reveal=t=>{if(closed||document.activeElement!==t)return;const b=q('.pl-body'),r=t.getBoundingClientRect(),v=b.getBoundingClientRect();if(!b.contains(t))return;b.scrollTop+=r.top-v.top-Math.max(8,(v.height-r.height)/2);};
    bg.addEventListener('focusin',e=>{const t=e.target;if(!t.matches?.('input:not([type=checkbox]),textarea'))return;for(const ms of [80,320,600])setTimeout(()=>reveal(t),ms);});
    bg.addEventListener('focusout',e=>{if(e.target.matches('[data-pl-pct]')&&!e.target.dataset.ma&&st.each)paint();});
    bg.addEventListener('click',e=>{
      const t=e.target,b=t.closest('button');if(t===bg||t.closest('[data-x]'))return leave();if(!b||b.disabled)return;
      const d=st.d,ds=b.dataset;
      if(ds.plTab){st.tab=ds.plTab;st.ask=false;if(st.mk==='ok')st.msg='';paint();q('.pl-body').scrollTop=0;return;}
      if('plLoad' in ds)return load();
      /* b331: cập nhật giá mới một nút */
      if('plUpd' in ds){if(!st.busy){st.upd={phase:'ask',step:1};paintUpd();}return;}
      if('plUpdGo' in ds)return runUpdate();
      if('plUpdClose' in ds){st.upd=null;st.tab='pa';paintUpd();return paint();}
      if('plUpdReload' in ds){st.upd=null;paintUpd();return load();}
      if('plOld' in ds){st.old=!st.old;return paint();}
      if('plSave' in ds)return save();
      if('plUndo' in ds){if(st.tab==='pa')d.plan=draftPlan(st.s.pa);else d.btv=draftBtv(st.s);return paint();}
      if(ds.plPick){st.pick.has(ds.plPick)?st.pick.delete(ds.plPick):st.pick.add(ds.plPick);return paint();}
      if('plAll' in ds){const rs=st.s.pa.rows,all=rs.every(r=>st.pick.has(r.hang_muc));st.pick=new Set(all?[]:rs.map(r=>r.hang_muc));return paint();}
      if('plClear' in ds){st.pick.clear();return paint();}
      if(ds.plQ!=null){st.bulk=ds.plQ;return paint();}
      if('plApply' in ds){const v=pct(st.bulk),nn=[...bg.querySelectorAll('[data-pl-nn][aria-checked=true]')].map(x=>x.dataset.plNn).join(',');let n=0;
        for(const r of st.s.pa.rows)if(st.pick.has(r.hang_muc)){const x=d.plan.rows[r.hang_muc];x.gt=v;if(v===0)x.nn='';else if(!x.nn)x.nn=nn;n++;}
        st.pick.clear();toast('Đã áp giảm trừ '+pctText(v)+'% cho '+n+' hạng mục. Bấm Lưu phương án để ghi lên TPAX.');return paint();}
      if(ds.plVu){d.plan.vu=Math.min(20,Math.max(1,d.plan.vu+Number(ds.plVu)));return paint();}
      if('plEach' in ds){st.each=!st.each;return paint();}
      if('plWho' in ds){st.who=!st.who;return paint();}
      if(ds.plNn){const on=b.getAttribute('aria-checked')!=='true';b.setAttribute('aria-checked',String(on));const v=[...bg.querySelectorAll('[data-pl-nn][aria-checked=true]')].map(x=>x.dataset.plNn).join(',');for(const r of st.s.pa.rows){const x=d.plan.rows[r.hang_muc];if(x.gt>0)x.nn=v;}return live();}
      if(ds.plCr){d.btv.v[ds.plCr]=ds.v;return paint();}
      if(ds.plHd){d.hd=ds.plHd;st.ask=false;return paint();}
      if(ds.plPdf){if(dirty())return toast('Hãy lưu thay đổi trước khi xem tờ trình.');return pdf(ds.plPdf);}
      if('plAsk' in ds){st.ask=true;return paint();}
      if('plNo' in ds){st.ask=false;return paint();}
      if('plYes' in ds){if(gates(st.s,d).some(x=>!x.ok))return paint();return send('pasc_submit','submit',{hanh_dong:d.hd,nd:d.nd.trim(),expect:st.s.pa.tong},null);}
    });
    swipe(bg,()=>{leave();return false;},()=>!/INPUT|TEXTAREA/.test(document.activeElement?.tagName||''));
    paint();load();
    Promise.resolve(host.ready?.()).then(()=>{if(st.s&&!st.busy)paint();});
  }
  const api={drift,fillKh,calc,pct,planDirty,btvDirty,draftPlan,draftBtv,planErrors,btvMissing,locked,planLocked,defaultAct,actBlock,gates,oldExt,REASONS,ACT,open};
  if(typeof module==='object'&&module.exports)module.exports=api;else root.TascoTpaxPlan=api;
})(typeof self!=='undefined'?self:globalThis);
