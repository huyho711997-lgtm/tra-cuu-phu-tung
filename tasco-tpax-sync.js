/* b157 (b158: tự đồng bộ, đăng nhập trong menu 3 chấm): Đồng bộ lịch sử duyệt (giá từng hạng mục + đánh giá giấy tờ) giữa app điện thoại và extension TPAX trên máy tính.
   Extension lưu vào dự án Supabase riêng của nó (gocjdqcxckxqibpylwcj), bảng public.tpax_review_sync:
     (user_id uuid, claim_code text, payload jsonb, revision bigint, updated_at timestamptz), khoá chính (user_id, claim_code),
     RLS: mỗi tài khoản chỉ đọc / thêm / sửa dòng của mình; không có quyền xoá.
   claim_code = số hồ sơ TPAX (vd TPAX/XCG-01/2026/0007884). payload (đọc từ dữ liệu thật 22/12/2026):
     {version:1, key, tpax, pasc, returnReason, lines:[...], docs:[...], reviewHistory?, priceChanges?, returnHistory?}
     lines[i] = {id, name, sub, pa:'Thay thế'|'Sửa chữa'|'', p, a, q, sourceA (đều {x,nc,vt,son}), d, d0, dr, src:'table', ok, returned, returnNote?}
       p = đề xuất, a = duyệt, sourceA = duyệt TPAX gốc, q.x = tiền giám định, d = giảm giá dòng, d0 = giảm giá TPAX gốc,
       dr = tỷ lệ giảm đều (0 = theo tỷ lệ từng cột của TPAX), ok = đã duyệt dòng, returned/returnNote = trả lại dòng.
       id dòng là chuỗi ngẫu nhiên của extension (không phải mã hạng mục TPAX) -> app ghép theo tên + mức độ, GIỮ NGUYÊN id.
     docs[i] = {id:'<kind>:<tên bỏ dấu>', name, kind:'img'|'pdf'|'print'|'ct', st:'ok'|'bad'|'', note}
   Quy tắc an toàn (bản mô tả extension 1.35.95): không thêm trường lạ vào payload / dòng / giấy tờ (làm hỏng đồng bộ hồ sơ đó),
   giữ nguyên các khoá app không hiểu (reviewHistory, priceChanges...), ghi bằng PATCH có điều kiện revision, revision + 1 mỗi lần.
   Phần thuần ở trên (có test tests/tpax-review-sync.test.cjs); phần mạng (Supabase Auth email + mật khẩu, client riêng) ở cuối. */
(function(root,factory){
  const m=factory(root);
  if(typeof module==='object'&&module.exports)module.exports=m;
  else root.TascoTpaxSync=m;
})(typeof self!=='undefined'?self:this,function(root){
  'use strict';
  const URL='https://gocjdqcxckxqibpylwcj.supabase.co';
  /* khoá công khai (publishable) của dự án extension: chỉ dùng được cùng RLS, không phải bí mật */
  const KEY='sb_publishable_gdlCaNqfzWRMg4syP8-RmA_-8K_shhy';
  const TABLE='tpax_review_sync';
  const STORE='tasco_tpax_review_sync_auth';
  const num=v=>{const n=typeof v==='number'?v:Number(v);return Number.isFinite(n)?n:0;};
  const nrm=s=>String(s??'').normalize('NFD').replace(/[\u0300-\u036f]/g,'').replace(/đ/g,'d').replace(/Đ/g,'D').toLowerCase();
  /* id giấy tờ của extension: "img:bao gia du toan sua chua", "print:bm.tpax.xcg.01.07 de xuat ..." (giữ dấu chấm) */
  const fold=s=>nrm(s).replace(/[^a-z0-9.]+/g,' ').trim();
  const key=s=>nrm(s).replace(/[^a-z0-9]+/g,' ').trim();
  const PA_TXT={T:'Thay thế',S:'Sửa chữa'};
  const paTxt=c=>PA_TXT[c]||'';
  const paCode=t=>{const f=key(t);return f==='thay the'?'T':f==='sua chua'?'S':'';};
  /* tiền bốn cột theo đúng thứ tự khoá extension đang ghi */
  const c4=v=>({x:num(v?.x),nc:num(v?.nc),vt:num(v?.vt),son:num(v?.son)});
  const r6=v=>Math.round(num(v)*1e6)/1e6;
  const sum4=v=>num(v?.x)+num(v?.nc)+num(v?.vt)+num(v?.son);

  /* ---------- trạng thái so sánh của một dòng (chỉ các phần người duyệt thay đổi) ---------- */
  function fromExt(e){return {a:c4(e?.a),pa:String(e?.pa||''),ok:!!e?.ok,returned:!!e?.returned,returnNote:String(e?.returnNote||''),d:Math.round(num(e?.d)),dr:r6(e?.dr)};}
  function fromRow(l,D){return {a:c4(l.a),pa:paTxt(l.pa)||String(l.pa||''),ok:!!l.ok,returned:!!l.returned,returnNote:l.returned?String(l.returnNote||''):'',d:Math.round(D.discount(l)),dr:l.dkOff?r6(l.dr):0};}
  /* chữ ký để so sánh: bỏ dr (cùng một số giảm có thể ghi bằng dr khác nhau) */
  function sig(s){return JSON.stringify([s.a.vt,s.a.nc,s.a.son,s.a.x,s.pa,s.ok,s.returned,s.returned?s.returnNote:'',s.d]);}

  /* ---------- ghép dòng extension với dòng app ----------
     Lượt 1: tên + mức độ (đã bỏ dấu), theo thứ tự xuất hiện khi trùng; lượt 2: chỉ tên. Mỗi dòng chỉ ghép một lần. */
  function matchLines(ext,rows){
    const pairs=[],usedE=new Set(),usedR=new Set();
    const pass=kf=>{
      const q=new Map();
      (ext||[]).forEach((e,i)=>{if(usedE.has(i)||!e||typeof e!=='object')return;const k=kf(e.name,e.sub);if(!k)return;if(!q.has(k))q.set(k,[]);q.get(k).push(i);});
      (rows||[]).forEach(r=>{if(usedR.has(r.id))return;const k=kf(r.name,r.sub);const l=q.get(k);if(!l||!l.length)return;const i=l.shift();usedE.add(i);usedR.add(r.id);pairs.push({row:r,i,ext:ext[i]});});
    };
    pass((n,s)=>key(n)?key(n)+'|'+key(s):'');
    pass(n=>key(n));
    return pairs;
  }
  /* Áp trạng thái extension vào dòng app (không cắt theo đề xuất: giữ đúng số người duyệt đã ghi) */
  function applyToRow(l,s,D){
    l.a={...l.a,vt:s.a.vt,nc:s.a.nc,son:s.a.son,x:s.a.x};
    const pc=paCode(s.pa);if(pc){l.pa=pc;l.paEdit=l.pa!==l.pa0;}
    l.ok=s.ok;l.returned=s.returned;l.returnNote=s.returned?s.returnNote:'';
    l.dk={...l.dk0};l.dkOff=!!l.dkOff0;l.dr=l.dr0||0;
    if(s.dr>0){l.dkOff=true;l.dr=s.dr;}
    else if(Math.abs(D.discount(l)-s.d)>1){const t=D.sum(l.a);l.dkOff=true;l.dr=t?Math.min(t,s.d)/t:0;}
    D.refresh(l);return l;
  }
  /* Ghi trạng thái dòng app vào dòng extension: giữ id và mọi khoá khác, chỉ đổi a, pa, d, dr, ok, returned, returnNote */
  function writeExt(e,l,D){
    const s=fromRow(l,D),o={...e};
    o.a=c4(s.a);if(s.pa)o.pa=s.pa;o.ok=s.ok;o.returned=s.returned;
    if(s.returned||Object.prototype.hasOwnProperty.call(e,'returnNote'))o.returnNote=s.returnNote;
    let dr=s.dr;
    if(!l.dkOff){const q=D.quickOn?D.quickOn(l):0;if(q)dr=q/100;else if(Math.abs(s.d-Math.round(num(e.d)))<=1)dr=r6(e.dr);else{const t=sum4(s.a);dr=t?r6(s.d/t):0;}}
    o.d=s.d;o.dr=dr;return o;
  }
  function newId(rnd){const r=rnd||Math.random;let s=String.fromCharCode(97+Math.floor(r()*26));while(s.length<10){const c=Math.floor(r()*36);s+=c.toString(36);}return s;}
  function newExt(l,D,id){
    const s=fromRow(l,D),o={id,name:String(l.name||''),sub:String(l.sub||''),pa:s.pa,p:c4(l.p),a:c4(s.a),q:c4(l.q),sourceA:c4(l.sourceA),
      d:s.d,d0:Math.round(num(l.d0)),dr:l.dkOff?s.dr:(D.quickOn&&D.quickOn(l)?D.quickOn(l)/100:0),src:'table',ok:s.ok,returned:s.returned};
    if(s.returned)o.returnNote=s.returnNote;
    return o;
  }

  /* ---------- giấy tờ ----------
     req = danh sách giấy tờ của app [{k,l,re,not}] (REQ_ALL). Một mục app có thể ứng với nhiều giấy tờ extension (mặt trước/sau, ảnh/pdf). */
  const DOC_KINDS=new Set(['img','pdf','ct']);
  /* tên nhóm TPAX dùng khi extension chưa có mục đó (id = 'img:' + tên bỏ dấu, đúng cách extension đặt) */
  const DOC_CANON={gplx:'Bằng lái xe',dk:'Đăng kiểm xe',dkx:'Đăng ký xe',sk:'Số khung',tem:'Tem đăng kiểm',bg:'Báo giá/dự toán sửa chữa',
    gcn:'Giấy chứng nhận bảo hiểm',tb:'Thông báo tai nạn và yêu cầu bồi thường',bb:'Biên bản giám định',lop:'Thông số lốp'};
  function docMatch(list,q){
    const out=[];(list||[]).forEach((d,i)=>{if(!d||typeof d!=='object'||!DOC_KINDS.has(String(d.kind||'')))return;const n=nrm(d.name||String(d.id||'').replace(/^[a-z]+:/,''));if(q.re&&q.re.test(n)&&!(q.not&&q.not.test(n)))out.push(i);});
    return out;
  }
  function docAgg(list,idx){
    const ds=idx.map(i=>list[i]);
    const bad=ds.filter(d=>d.st==='bad');
    if(bad.length){const notes=[];bad.forEach(d=>{const n=String(d.note||'').trim();if(n&&!notes.includes(n))notes.push(n);});return {m:'bad',note:notes.join(' / ').slice(0,200)};}
    if(ds.some(d=>d.st==='ok'))return {m:'ok',note:''};
    return {m:'',note:''};
  }
  const docSig=s=>(s.m||'')+'|'+(s.m==='bad'?String(s.note||'').trim():'');
  const markOf=x=>({m:x&&(x.m==='ok'||x.m==='bad')?x.m:'',note:String(x?.note||'').trim()});

  /* ---------- kéo về: áp bản extension vào app ----------
     base = chữ ký lần đồng bộ trước (null khi mới mở hồ sơ). Một dòng / giấy tờ:
       app chưa đổi so với base -> lấy bản extension; app đã đổi mà extension không đổi -> giữ app (sẽ đẩy lên);
       cả hai cùng đổi -> bên nào mới hơn thắng (localAt / at của giấy tờ so với updated_at của dòng Supabase).
     Lần đầu (không có base): dòng app "đã đổi" = đã chỉnh hoặc đã duyệt trên app; giấy tờ app "đã đổi" = đã đánh dấu. */
  function pullApply(o){
    const {rows,marks,payload,base,D,req}=o,rAt=Date.parse(o.remoteAt||'')||0,lAt=Date.parse(o.localAt||'')||0;
    const lines=Array.isArray(payload?.lines)?payload.lines:[],docs=Array.isArray(payload?.docs)?payload.docs:[];
    const nb={lines:{},docs:{}},res={applied:0,kept:0,marks:{...(marks||{})},docsApplied:0,docsKept:0,base:nb};
    const pairs=matchLines(lines,rows);
    pairs.forEach(({row,ext})=>{
      const rs=fromExt(ext),rsig=sig(rs),asig=sig(fromRow(row,D)),id=String(ext.id||'');
      nb.lines[id]=rsig;
      if(asig===rsig)return;
      const b=base&&base.lines?base.lines[id]:undefined;
      const dirty=b!==undefined?asig!==b:(D.changed(row)||!!row.ok);
      const remoteCh=b!==undefined?rsig!==b:true;
      if(!dirty||(remoteCh&&!(lAt>rAt))){applyToRow(row,rs,D);res.applied++;}else res.kept++;
    });
    (req||[]).forEach(q=>{
      const idx=docMatch(docs,q);if(!idx.length)return;
      const rem=docAgg(docs,idx),rsig=docSig(rem),cur=markOf(res.marks[q.k]),asig=docSig(cur);
      nb.docs[q.k]=rsig;
      if(asig===rsig)return;
      const b=base&&base.docs?base.docs[q.k]:undefined;
      const dirty=b!==undefined?asig!==b:!!cur.m;
      const remoteCh=b!==undefined?rsig!==b:!!rem.m;
      const kAt=Date.parse(res.marks[q.k]?.at||'')||0;
      if(remoteCh&&(!dirty||!(kAt>rAt))){res.marks[q.k]={m:rem.m,note:rem.m==='bad'?rem.note:cur.note,at:o.remoteAt||new Date().toISOString()};res.docsApplied++;}
      else if(dirty)res.docsKept++;
    });
    return res;
  }
  /* ---------- đẩy lên: dựng payload mới từ bản extension đang có ----------
     Chỉ ghi dòng / giấy tờ app đã đổi so với base; dòng extension mới thêm sau lần kéo (chưa có base) giữ nguyên.
     Dòng app không ghép được và đã chỉnh / đã duyệt -> thêm dòng mới (id mới). Trả {payload, changed}. */
  function buildPayload(o){
    const {so,rows,marks,prev,base,D,req}=o;
    const p=prev&&typeof prev==='object'?{...prev}:{version:1,key:so,tpax:so,pasc:'',returnReason:'',lines:[],docs:[]};
    const lines=(Array.isArray(p.lines)?p.lines:[]).slice(),docs=(Array.isArray(p.docs)?p.docs:[]).map(d=>d&&typeof d==='object'?{...d}:d);
    let changed=false;
    const pairs=matchLines(lines,rows),hit=new Set();
    pairs.forEach(({row,i,ext})=>{
      hit.add(row.id);
      const a=fromRow(row,D),asig=sig(a),id=String(ext.id||''),b=base&&base.lines?base.lines[id]:undefined;
      if(asig===sig(fromExt(ext)))return;
      if(prev&&b===undefined)return;
      if(b!==undefined&&asig===b)return;
      lines[i]=writeExt(ext,row,D);changed=true;
    });
    const ids=new Set(lines.map(e=>e&&e.id));
    (rows||[]).forEach(row=>{
      if(hit.has(row.id)||!(D.changed(row)||row.ok))return;
      let id;do{id=newId(o.rnd);}while(ids.has(id));ids.add(id);
      lines.push(newExt(row,D,id));changed=true;
    });
    (req||[]).forEach(q=>{
      const cur=markOf((marks||{})[q.k]),asig=docSig(cur),idx=docMatch(docs,q);
      const b=base&&base.docs?base.docs[q.k]:undefined;
      if(idx.length){
        const rsig=docSig(docAgg(docs,idx));
        if(asig===rsig||(b!==undefined&&asig===b)||(b===undefined&&!cur.m))return;
        idx.forEach(i=>{docs[i]={...docs[i],st:cur.m,note:cur.m==='bad'?cur.note:''};});changed=true;
      }else if(cur.m&&DOC_CANON[q.k]){
        const name=DOC_CANON[q.k];docs.push({id:'img:'+fold(name),name,kind:'img',st:cur.m,note:cur.m==='bad'?cur.note:''});changed=true;
      }
    });
    p.lines=lines;p.docs=docs;
    if(!p.key)p.key=so;if(!p.tpax)p.tpax=so;
    return {payload:p,changed};
  }
  /* chữ ký base sau khi đẩy / kéo thành công */
  function baseOf(payload,req){
    const nb={lines:{},docs:{}};
    (Array.isArray(payload?.lines)?payload.lines:[]).forEach(e=>{if(e&&e.id!=null)nb.lines[String(e.id)]=sig(fromExt(e));});
    const docs=Array.isArray(payload?.docs)?payload.docs:[];
    (req||[]).forEach(q=>{const idx=docMatch(docs,q);if(idx.length)nb.docs[q.k]=docSig(docAgg(docs,idx));});
    return nb;
  }

  /* ---------- mạng: client Supabase riêng cho dự án extension (phiên riêng, không đụng phiên đăng nhập chính của app) ---------- */
  let cli=null;
  async function client(){
    if(cli)return cli;
    let cc=root&&root.supabase&&root.supabase.createClient;
    if(typeof cc!=='function')({createClient:cc}=await import('https://esm.sh/@supabase/supabase-js@2.119.0'));
    cli=cc(URL,KEY,{auth:{persistSession:true,autoRefreshToken:true,detectSessionInUrl:false,storageKey:STORE}});
    return cli;
  }
  function setClient(c){cli=c;}
  async function user(){const c=await client();const r=await c.auth.getSession();return r?.data?.session?.user||null;}
  function authMsg(e){
    const m=String(e?.message||e||'');
    if(/invalid login|invalid credentials|invalid_grant/i.test(m))return 'Sai email hoặc mật khẩu của tài khoản đồng bộ extension.';
    if(/email not confirmed/i.test(m))return 'Tài khoản đồng bộ chưa xác nhận email.';
    if(/fetch|network|failed to/i.test(m))return 'Không kết nối được máy chủ đồng bộ. Kiểm tra mạng rồi thử lại.';
    return m||'Không đăng nhập được.';
  }
  async function signIn(email,password){
    const c=await client();const r=await c.auth.signInWithPassword({email:String(email||'').trim(),password:String(password||'')});
    if(r.error)throw Error(authMsg(r.error));return r.data.user;
  }
  async function signOut(){const c=await client();await c.auth.signOut();}
  const COLS_SEL='claim_code,payload,revision,updated_at';
  /* Dòng của hồ sơ: theo claim_code = số hồ sơ TPAX; không có thì tìm dòng có payload.tpax = số hồ sơ (hồ sơ lưu theo mã PASC) */
  async function fetchRow(so){
    const c=await client();
    let r=await c.from(TABLE).select(COLS_SEL).eq('claim_code',so).maybeSingle();
    if(r.error)throw Error(r.error.message||'Không đọc được bản đồng bộ.');
    if(r.data)return r.data;
    r=await c.from(TABLE).select(COLS_SEL).eq('payload->>tpax',so).order('updated_at',{ascending:false}).limit(1);
    if(r.error)throw Error(r.error.message||'Không đọc được bản đồng bộ.');
    return (r.data&&r.data[0])||null;
  }
  /* Chỉ revision + updated_at (dò thay đổi định kỳ, rất nhẹ); null = chưa có dòng */
  async function fetchMeta(code){
    const c=await client();
    const r=await c.from(TABLE).select('revision,updated_at').eq('claim_code',code).maybeSingle();
    if(r.error)throw Error(r.error.message||'Không đọc được bản đồng bộ.');
    return r.data||null;
  }
  /* b159: nghe thay đổi qua Supabase Realtime (bảng đã thêm vào publication supabase_realtime 22/12/2026).
     Lọc theo user_id của tài khoản (RLS vẫn áp); chỉ báo claim_code + revision, app tự đọc lại cả dòng. Trả hàm huỷ. */
  async function watch(onChange,onStatus){
    const c=await client(),u=await user();if(!u||typeof c.channel!=='function')return ()=>{};
    try{const s=(await c.auth.getSession())?.data?.session;if(s&&c.realtime&&typeof c.realtime.setAuth==='function')c.realtime.setAuth(s.access_token);}catch(_){}
    const ch=c.channel('tpax-review-sync-'+u.id)
      .on('postgres_changes',{event:'*',schema:'public',table:TABLE,filter:'user_id=eq.'+u.id},p=>{const r=p&&(p.new||p.record)||{};if(r.claim_code)onChange({claim_code:r.claim_code,revision:r.revision,updated_at:r.updated_at});})
      .subscribe(st=>{if(onStatus)onStatus(st);});
    return ()=>{try{c.removeChannel(ch);}catch(_){}};
  }
  /* Ghi: chưa có dòng -> thêm (revision 1); có -> sửa có điều kiện revision cũ, revision + 1. Trả {ok, row} hoặc {conflict:true}. */
  async function saveRow(code,payload,rev){
    const c=await client(),u=await user();if(!u)throw Error('Chưa đăng nhập tài khoản đồng bộ.');
    if(rev==null){
      const r=await c.from(TABLE).insert({user_id:u.id,claim_code:code,payload,revision:1}).select('revision,updated_at').single();
      if(r.error){if(/duplicate|23505|unique/i.test((r.error.code||'')+' '+(r.error.message||'')))return {conflict:true};throw Error(r.error.message||'Không ghi được bản đồng bộ.');}
      return {ok:true,row:r.data};
    }
    const r=await c.from(TABLE).update({payload,revision:num(rev)+1,updated_at:new Date().toISOString()}).eq('user_id',u.id).eq('claim_code',code).eq('revision',rev).select('revision,updated_at');
    if(r.error)throw Error(r.error.message||'Không ghi được bản đồng bộ.');
    if(!r.data||!r.data.length)return {conflict:true};
    return {ok:true,row:r.data[0]};
  }
  return {URL,KEY,TABLE,STORE,fold,key,paTxt,paCode,c4,fromExt,fromRow,sig,matchLines,applyToRow,writeExt,newExt,newId,DOC_CANON,docMatch,docAgg,docSig,pullApply,buildPayload,baseOf,
    client,setClient,user,signIn,signOut,fetchRow,fetchMeta,saveRow,watch,authMsg};
});
