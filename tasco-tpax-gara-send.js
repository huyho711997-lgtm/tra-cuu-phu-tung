/* b442: Gửi gara nằm ngay trong hồ sơ (bảng "Tài liệu bồi thường"), không còn trang riêng.
   "Gửi ngay" tạo lệnh guarantee_send (changes.gara) cho máy trung gian (gara-send-jobs.js).
   "Ghép Zalo" lưu người / nhóm nhận của từng gara (tpax_gara_zalo). GIAI ĐOẠN THỬ: tin vẫn chỉ gửi vào TEST_TO. */
(function(root,factory){const api=factory(root);if(typeof module==='object'&&module.exports)module.exports=api;else root.TascoTpaxGaraSend=api;})(typeof self!=='undefined'?self:this,function(root){'use strict';
  const STATUS='TPAX/TTHS/11',TEST_TO='Tài khoản chính',KIND='guarantee_send',MIN_EXT=200,TABLE='tpax_gara_zalo';
  const LOAI={ca_nhan:'Cá nhân',nhom:'Nhóm'};
  const esc=v=>String(v??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
  /* Lời nhắn chỉ có biển số: không tên chủ xe, số điện thoại hay giá */
  const message=c=>'Em gửi Anh/Chị thông báo duyệt phương án sửa chữa và bảo lãnh thanh toán của xe '+(c.bien_xe||c.so_hs)+'.';
  const hhmm=v=>{const d=new Date(v||'');return isNaN(d)?'':d.toLocaleString('vi-VN',{hour:'2-digit',minute:'2-digit',day:'2-digit',month:'2-digit'});};
  /* Trạng thái gửi từ lệnh mới nhất của hồ sơ (đã gửi thành công một lần thì luôn là "Đã gửi") */
  function sendState(jobs){
    const list=jobs||[],done=list.find(j=>j.status==='done');
    if(done){const at=hhmm(done.created_at);return{k:'sent',text:(done.result||'Đã gửi.')+(at?' ('+at+')':'')};}
    const j=list[0];
    if(!j)return{k:'new',text:''};
    if(j.status==='pending'||j.status==='running')return{k:'wait',text:'Máy trung gian đang gửi…',id:j.id};
    return{k:String(j.result||'').startsWith('CẦN KIỂM TRA')?'check':'fail',text:j.result||'Chưa gửi được.'};
  }
  const BTN={new:'Gửi ngay',fail:'Gửi lại',check:'Đã xem Zalo, gửi lại',wait:'Đang gửi…'};

  /* v: {claim, state, pair, edit:{loai,ten}|null, err} */
  function boxHtml(v){
    const c=v.claim,st=v.state,pair=v.pair,ed=v.edit,ready=c.ma_trang_thai===STATUS;
    const head='<h5>Gửi gara qua Zalo</h5><small class="gs-sub">Gửi 2 tệp: thông báo duyệt PASC và bảo lãnh thanh toán</small>';
    const to='<div class="gs-to"><div><b>'+TEST_TO+'</b><small>'+esc(c.gara||'Chưa chọn gara')+' · đang thử</small>'+
      (pair?'<small class="gs-paired">Đã ghép '+LOAI[pair.loai].toLowerCase()+': '+esc(pair.ten)+'</small>':'')+'</div>'+
      (c.gara&&!ed?'<button type="button" data-gs-pair>'+(pair?'Đổi Zalo':'Ghép Zalo')+'</button>':'')+'</div>';
    const form=ed?'<form class="gs-form" data-gs-form><div class="gs-seg" role="radiogroup" aria-label="Loại người nhận">'+Object.entries(LOAI).map(([k,l])=>'<button type="button" role="radio" aria-checked="'+(ed.loai===k)+'" data-gs-loai="'+k+'">'+l+'</button>').join('')+'</div>'+
      '<label><span>Tên '+(ed.loai==='nhom'?'nhóm':'người nhận')+' đúng như trên Zalo phụ</span><input data-gs-ten maxlength="120" autocomplete="off" value="'+esc(ed.ten)+'"></label>'+
      (ed.loai==='nhom'?'<p class="gs-note">Mọi người trong nhóm đều xem được 2 tệp, gồm cả giá duyệt.</p>':'')+
      '<p class="gs-note">Đang thử nên tin vẫn gửi vào “'+TEST_TO+'”, chưa gửi cho gara.</p>'+
      '<div class="gs-act">'+(pair?'<button type="button" class="gs-ghost" data-gs-unpair>Gỡ ghép</button>':'')+'<button type="button" class="gs-ghost" data-gs-cancel>Thôi</button><button type="submit" class="gs-go">Lưu</button></div></form>':'';
    const note=st.text?'<p class="gs-state is-'+st.k+'" role="status">'+esc(st.text)+'</p>':'';
    let act='';
    if(!ed&&st.k!=='sent')act=ready?'<p class="gs-msg">“'+esc(message(c))+'”</p><button type="button" class="gs-go" data-gs-send'+(st.k==='wait'?' disabled':'')+'>'+BTN[st.k]+'</button>':'<p class="gs-note">Chỉ gửi được khi hồ sơ ở trạng thái “Đã duyệt bảo lãnh”.</p>';
    return head+to+form+(v.err?'<p class="gs-state is-fail" role="alert">'+esc(v.err)+'</p>':'')+note+act;
  }

  /* ctx: {client, so, checkRelay(minPatch)}; trả về hàm gỡ. Đóng bảng thì thôi theo dõi, lệnh vẫn chạy trên máy trung gian. */
  function mount(host,ctx){
    const S={alive:true,claim:null,jobs:[],note:null,pair:null,edit:null,err:'',watching:false};
    const state=()=>S.note||sendState(S.jobs);
    const paint=()=>{if(S.alive&&S.claim){host.className='gs-box';host.innerHTML=boxHtml({claim:S.claim,state:state(),pair:S.pair,edit:S.edit,err:S.err});}};
    const loadJobs=async()=>{
      const r=await ctx.client.from('tpax_jobs').select('id,status,result,created_at').eq('kind',KIND).eq('changes->>gara','1').eq('so_hs',ctx.so).order('created_at',{ascending:false}).limit(20);
      if(r.error)throw r.error;S.jobs=r.data||[];
    };
    const watch=async()=>{
      if(S.watching)return;S.watching=true;
      for(let i=0;i<120&&S.alive&&state().k==='wait';i++){
        await new Promise(ok=>root.setTimeout(ok,2000));
        try{await loadJobs();}catch(_){continue;}
        if(!S.edit)paint();
      }
      S.watching=false;
    };
    const send=async()=>{
      const before=state();if(before.k==='wait'||before.k==='sent')return;
      S.note={k:'wait',text:'Đang kiểm tra máy trung gian…'};paint();
      try{
        await ctx.checkRelay(MIN_EXT);
        await loadJobs();
        const now=sendState(S.jobs);
        if(now.k!=='wait'&&now.k!=='sent'){
          const changes=before.k==='check'?{gara:1,daKiemTra:1}:{gara:1};
          const r=await ctx.client.from('tpax_jobs').insert({kind:KIND,so_hs:ctx.so,changes,before:{}}).select('id,status,result,created_at').single();
          if(r.error)throw r.error;
          S.jobs=[r.data,...S.jobs];
        }
        S.note=null;paint();void watch();
      }catch(e){S.note={k:before.k==='check'?'check':'fail',text:'Chưa gửi: '+(e.message||e)};paint();}
    };
    const save=async remove=>{
      const gara=S.claim.gara,ten=String(S.edit.ten||'').replace(/\s+/g,' ').trim(),loai=S.edit.loai;
      if(!remove&&!ten){S.err='Hãy nhập tên đúng như trên Zalo.';return paint();}
      const r=remove?await ctx.client.from(TABLE).delete().eq('gara',gara):await ctx.client.from(TABLE).upsert({gara,loai,ten},{onConflict:'gara'});
      if(r.error){S.err='Chưa lưu được: '+r.error.message;return paint();}
      S.pair=remove?null:{loai,ten};S.edit=null;S.err='';paint();
    };
    const click=e=>{
      const on=s=>e.target.closest(s);
      if(on('[data-gs-send]'))return void send();
      if(on('[data-gs-pair]')){S.edit={loai:S.pair?.loai||'ca_nhan',ten:S.pair?.ten||''};return paint();}
      if(on('[data-gs-cancel]')){S.edit=null;S.err='';return paint();}
      if(on('[data-gs-unpair]'))return void save(true);
      const l=on('[data-gs-loai]');if(l){S.edit.loai=l.dataset.gsLoai;return paint();}
    };
    const input=e=>{if(S.edit&&e.target.closest('[data-gs-ten]'))S.edit.ten=e.target.value;};
    const submit=e=>{e.preventDefault();if(S.edit)void save(false);};
    host.addEventListener('click',click);host.addEventListener('input',input);host.addEventListener('submit',submit);
    (async()=>{
      try{
        const c=await ctx.client.from('tpax_claims').select('so_hs,bien_xe,gara,ma_trang_thai').eq('so_hs',ctx.so).maybeSingle();
        if(c.error)throw c.error;if(!S.alive||!c.data)return;
        await loadJobs();
        if(c.data.gara){const p=await ctx.client.from(TABLE).select('loai,ten').eq('gara',c.data.gara).maybeSingle();if(!p.error)S.pair=p.data||null;}
        if(!S.alive)return;S.claim=c.data;paint();if(state().k==='wait')void watch();
      }catch(e){if(S.alive){host.className='gs-box';host.innerHTML='<p class="gs-note">Chưa đọc được phần gửi gara: '+esc(e.message||e)+'</p>';}}
    })();
    return ()=>{S.alive=false;host.removeEventListener('click',click);host.removeEventListener('input',input);host.removeEventListener('submit',submit);};
  }
  /* ---------- b443: "Gara đang hỏi" (extension gara-hoi.js ghi câu hỏi, người bấm mới gửi) ---------- */
  const REPLY_EXT=203,HOI='tpax_zalo_hoi';
  /* Tên bước theo TPAX; true = chắc chắn chưa có bảo lãnh */
  const BUOC={'02':['chờ giám định hiện trường',true],'03':['đã giám định hiện trường',true],'04':['chờ giám định chi tiết',true],'05':['đã giám định chi tiết',true],'06':['chờ duyệt phương án sửa chữa',true],'07':['đã duyệt phương án sửa chữa',true],'08':['chờ duyệt hồ sơ bồi thường',false],'09':['đã duyệt hồ sơ bồi thường',false],'12':['chờ duyệt đề nghị thanh toán',false],'14':['ở bước kế toán duyệt',false],'15':['đã thanh toán',false]};
  const plain=v=>String(v||'').toUpperCase().replace(/[^A-Z0-9]/g,'');
  /* Soạn câu trả lời. Không nêu giá. Không chắc (không thấy, nhiều hồ sơ, bước lạ) thì không soạn, để người xử lý. */
  function draft(q,claims){
    const list=(claims||[]).filter(c=>plain(c.bien_xe)===plain(q.bien_so)&&c.ma_trang_thai!=='TPAX/TTHS/17');
    if(!list.length)return{claim:null,why:'Không tìm thấy hồ sơ của biển số này trong Zone.'};
    if(list.length>1)return{claim:list[0],why:'Biển số này có '+list.length+' hồ sơ. Anh mở hồ sơ để tự trả lời.'};
    const c=list[0],xe='Tin tự động: xe '+(c.bien_xe||q.bien_so);
    if(c.ma_trang_thai===STATUS)return{claim:c,files:true,text:xe+' đã duyệt bảo lãnh. Em gửi kèm thông báo duyệt phương án và bảo lãnh thanh toán.'};
    const b=BUOC[String(c.ma_trang_thai||'').split('/').pop()];
    if(!b)return{claim:c,why:'Hồ sơ đang ở bước chưa có câu trả lời sẵn.'};
    return{claim:c,files:false,text:xe+(b[0].startsWith('chờ')||b[0].startsWith('ở')?' đang ':' ')+b[0]+(b[1]?', chưa có bảo lãnh':'')+'.'};
  }
  function hoiHtml(items){
    if(!items.length)return '';
    return '<p class="gs-hoi-h">GARA ĐANG HỎI · '+items.length+'</p>'+items.map(({q,d,st})=>{
      const c=d.claim,plate=c?.bien_xe||q.bien_so,wait=st.k==='wait';
      return '<article class="gs-hoi"><h5>'+esc(plate)+'</h5><small>'+esc(q.chat)+(q.chat===TEST_TO?' · đang thử':'')+' · '+esc(hhmm(q.tao_luc))+'</small><p class="gs-q">'+esc(q.noi_dung)+'</p>'
        +(d.text?'<p class="gs-a">'+esc(d.text)+'</p>':'<p class="gs-note">'+esc(d.why)+'</p>')
        +(c?'<div class="gs-meta"><em class="'+(d.files?'':'is-warn')+'">'+esc(c.trang_thai||'—')+'</em><button type="button" data-gs-claim="'+esc(c.so_hs)+'">Mở hồ sơ ›</button></div>':'')
        +(st.text?'<p class="gs-state is-'+st.k+'" role="status">'+esc(st.text)+'</p>':'')
        +'<div class="gs-act"><button type="button" class="gs-ghost" data-gs-skip="'+q.id+'"'+(wait?' disabled':'')+'>Bỏ qua</button>'
        +(d.text?'<button type="button" class="gs-go" data-gs-reply="'+q.id+'"'+(wait?' disabled':'')+'>'+(wait?'Đang gửi…':st.k==='check'?'Đã xem Zalo, gửi lại':d.files?'Gửi trả lời + 2 tệp':'Gửi trả lời')+'</button>':'')+'</div></article>';
    }).join('');
  }
  /* ctx: {client, checkRelay(minPatch), openClaim(so)}; trả về hàm gỡ */
  function mountHoi(host,ctx){
    const S={alive:true,items:[],busy:new Set(),err:new Map(),timer:0,loading:false};
    const paint=()=>{if(!S.alive)return;host.className='gs-hois';host.innerHTML=hoiHtml(S.items.map(x=>({...x,st:S.busy.has(x.q.id)?{k:'wait',text:''}:S.err.get(x.q.id)||x.job})));};
    const load=async()=>{
      const r=await ctx.client.from(HOI).select('id,chat,noi_dung,bien_so,tao_luc').eq('trang_thai','moi').order('tao_luc',{ascending:false}).limit(20);
      if(r.error)throw r.error;
      const qs=r.data||[];
      if(!qs.length){S.items=[];return;}
      const [c,j]=await Promise.all([
        ctx.client.from('tpax_claims').select('so_hs,bien_xe,ma_trang_thai,trang_thai').eq('in_zone',true).order('ngay_mo',{ascending:false}).limit(1000),
        ctx.client.from('tpax_jobs').select('status,result,changes').eq('kind',KIND).not('changes->>traloi','is',null).order('created_at',{ascending:false}).limit(100)]);
      if(c.error)throw c.error;if(j.error)throw j.error;
      S.items=qs.map(q=>({q,d:draft(q,c.data),job:sendState((j.data||[]).filter(x=>String(x.changes?.traloi)===String(q.id)))}));
      /* Đã gửi mà câu hỏi còn "mới" (máy trung gian ghi hụt): tự đóng, không cho gửi lần hai */
      const xong=S.items.filter(i=>i.job.k==='sent').map(i=>i.q.id);
      if(xong.length){S.items=S.items.filter(i=>i.job.k!=='sent');await ctx.client.from(HOI).update({trang_thai:'da_tra_loi'}).in('id',xong);}
    };
    const refresh=async()=>{
      if(S.loading){S.again=true;return;}S.loading=true;
      try{do{S.again=false;await load();paint();}while(S.again&&S.alive);}catch(_){/* lượt sau đọc lại */}
      S.loading=false;
    };
    const tick=()=>{if(!S.alive)return;if(!root.document?.hidden&&!S.busy.size)void refresh();S.timer=root.setTimeout(tick,S.items.some(x=>x.job.k==='wait')?3000:15000);};
    const reply=async id=>{
      const x=S.items.find(i=>i.q.id===id);if(!x||!x.d.text||S.busy.has(id)||x.job.k==='wait')return;
      S.busy.add(id);S.err.delete(id);paint();
      try{
        await ctx.checkRelay(REPLY_EXT);
        const before=x.d.text,check=x.job.k==='check';
        await load();
        const now=S.items.find(i=>i.q.id===id);
        if(now&&now.job.k!=='wait'){
          /* Hồ sơ đổi bước giữa lúc xem và lúc bấm: cho xem câu mới, chưa gửi */
          if(now.d.text!==before)throw Error('Hồ sơ vừa đổi trạng thái, hãy đọc lại câu trả lời rồi bấm gửi.');
          const changes={traloi:id,text:before,...(now.d.files?{gara:1}:{}),...(check?{daKiemTra:1}:{})};
          const r=await ctx.client.from('tpax_jobs').insert({kind:KIND,so_hs:now.d.claim.so_hs,changes,before:{}});
          if(r.error)throw r.error;
          await load();
        }
      }catch(e){S.err.set(id,{k:x.job.k==='check'?'check':'fail',text:'Chưa gửi: '+(e.message||e)});}
      S.busy.delete(id);paint();
    };
    const skip=async id=>{
      const r=await ctx.client.from(HOI).update({trang_thai:'bo_qua'}).eq('id',id).eq('trang_thai','moi');
      if(r.error)S.err.set(id,{k:'fail',text:'Chưa bỏ qua được: '+r.error.message});else S.items=S.items.filter(i=>i.q.id!==id);
      paint();
    };
    const click=e=>{
      const on=s=>e.target.closest(s);
      const g=on('[data-gs-reply]');if(g){e.stopPropagation();return void reply(Number(g.dataset.gsReply));}
      const s=on('[data-gs-skip]');if(s){e.stopPropagation();return void skip(Number(s.dataset.gsSkip));}
      const o=on('[data-gs-claim]');if(o){e.stopPropagation();return ctx.openClaim(o.dataset.gsClaim);}
    };
    host.addEventListener('click',click);tick();
    /* b444: có câu hỏi mới là hiện ngay; nhịp 15 giây chỉ còn để dự phòng khi mất kết nối */
    const live=ctx.client.channel?.('tpax-zalo-hoi').on('postgres_changes',{event:'*',schema:'public',table:HOI},()=>{if(S.alive&&!S.busy.size)void refresh();}).subscribe();
    return ()=>{S.alive=false;if(live)void ctx.client.removeChannel(live);root.clearTimeout(S.timer);host.removeEventListener('click',click);};
  }
  return {STATUS,TEST_TO,MIN_EXT,REPLY_EXT,message,sendState,boxHtml,mount,draft,hoiHtml,mountHoi};
});
