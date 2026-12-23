/* Danh mục tên hạng mục tổn thất theo TPAX (b113).
   Nguồn: bảng "Đánh giá thiệt hại chi tiết" của các hồ sơ TPAX đã đồng bộ (tpax_claims.ton_that, 748 hạng mục, 20/12/2026),
   đã bỏ trùng (gộp lỗi gõ/viết hoa), đếm số lần dùng, bỏ các dòng nhân công/vật tư (Công…, Tháo lắp…, Keo…, Gas…).
   Mức độ tổn thất theo danh mục TPAX (tpax_catalog.muc_do_ton_that, nhóm XE), xếp theo số lần dùng.
   Khi người dùng có quyền xem hồ sơ TPAX, app bổ sung thêm tên mới từ dữ liệu đồng bộ (refresh). Thuần, không ghi gì. */
(function(root,factory){
  const m=factory();
  if(typeof module==='object'&&module.exports)module.exports=m;
  else root.TascoTpaxItems=m;
})(typeof self!=='undefined'?self:this,function(){
  'use strict';
  const RAW='Cản trước|41;Tai xe trái|27;Cửa sau phải|25;Cửa trước phải|24;Tai xe phải|23;Cửa trước trái|19;Hông xe phải|19;Capo|16;Cốp sau|16;Cửa sau trái|15;Ốp đen cản trước|15;Cản sau Badosox sau|14;Ốp tai xe phải|11;Kính chắn gió trước|10;Cản trước phải|9;Đèn pha phải|9;Hông xe trái|9;Cản sau phải|8;Ốp đen cản sau|8;Ca lăng|7;Ốp cản trước|7;Ốp tai xe trái|7;Chắn bùn gầm máy|6;Đèn pha trái|6;Lazang trước phải|6;Ốp bạc cản trước|6;Ốp hông xe phải|6;Ốp gương chiếu hậu trái|5;Cản trước phía dưới|4;Cản trước trái|4;Cao su chắn bùn bánh trước bên phụ|4;Đèn hậu phải|4;Ốp bạc cản sau|4;Xương cản sau|4;Xương đèn pha trái|4;1/2 cản trước|3;Bát cản trước, bên lái|3;Càng A dưới trước phải|3;Chắn bùn tai xe bên phụ|3;Lazang trước trái|3;Ốp cản sau|3;Ốp cản trước dưới|3;Ốp cản trước phải|3;Ốp cửa sau phải|3;Ốp cửa trước phải|3;Ốp gương chiếu hậu phải|3;Ốp hông xe trái|3;Ốp lazang trước phụ|3;Ốp lườn phải (ốp Pavole)|3;Tay nắm cửa trước phải|3;Thanh đứng khung xương két nước phụ|3;Thanh đứng khung xương két nước tài|3;Vỏ pin|3;Xương đèn pha phải|3;Bản lề capo trái|2;Bát cản trước, bên phụ|2;Bình nước rửa kính|2;Bo nóc bên lái|2;Bo nóc bên phụ|2;Bộ Pin|2;Cản sau giữa|2;Cụm gương chiếu hậu phải|2;Đèn xi nhan gương phải|2;Đèn xi nhan trước phải|2;Giảm xóc trước phải|2;Gò má phải|2;Hướng gió két nước|2;Két nước|2;Khung xương két nước|2;Lòng vè chắn bùn trước trái|2;Lốp trước phải|2;Mặt gương chiếu hậu trái|2;Nẹp trái ca lăng trước|2;Ốp bệ bước chân dưới phải|2;Ốp che khóa capo|2;Ốp đèn pha phải|2;Ốp đèn pha trái|2;Ốp lườn trái (ốp Pavole)|2;Pavole phải|2;Rotuyn lái trong bên phải|2;Thanh dưới khung xương két nước|2;Thanh trên khung xương két nước|2;Thước lái|2;Trụ A trước phải|2;Trụ cabin phải|2;Van lốp xe|2;Xương cản trước|2;Xương tai xe trái|2;Ăng ten phía sau|1;Bầu lọc gió động cơ|1;Bệ bước chân bên lái|1;Bệ bước chân bên phụ|1;Bệ đỡ động cơ|1;Bi moay ơ trước bên phụ|1;Bình nước phụ|1;Bộ dây điện động cơ xe điện|1;Bộ dây điện khoang máy|1;Bộ dây điện taplo|1;Bông tăng trước phải|1;Bơm nước động cơ|1;Bửng sau|1;Cảm biến nhiệt độ ngoài trời|1;Cảm biến túi khí phía trước|1;Cản bảo vệ hông thùng xe|1;Cản trước trên|1;Càng A dưới trước trái|1;Càng A trên bên trái|1;Cao su chắn bùn bánh trước bên lái|1;Cáp còi|1;Cần gạt mưa trước phải|1;Cầu trước|1;Chắn bùn bánh xe sau trái|1;Chắn bùn bánh xe trước phải|1;Chắn bùn bánh xe trước trái|1;Chắn bùn hông xe phải|1;Chắn bùn tai xe bên lái|1;Chắn bùn trước phải|1;Chắn gầm pin|1;Chân bắt đèn pha bên phụ|1;Chụp móc cứu hộ|1;Cua vè trước phải|1;Cụm giàn nóng két nước quạt gió|1;Cụm gương chiếu hậu trái|1;Cụm taplo|1;Cửa thông gió cản trước phải|1;Dầm cầu sau|1;Dây đai an toàn ghế trước phụ|1;Dây đai an toàn ghế trước tài|1;Dây điện cao áp máy nén khí|1;Đèn cản sau phải|1;Đèn định vị trước phải (Daytime Running Light - DRL)|1;Đèn hậu ngoài bên phải|1;Đèn hậu ngoài bên trái|1;Đèn hậu trái|1;Đèn led định vị ban ngày bên phải|1;ĐÈN NÓC|1;Đèn phản quang giữa cản sau|1;Đèn phản quang sau phải|1;Đèn phản quang sau trái|1;Đèn soi biển số|1;Đèn stop (trên cốp sau)|1;Đèn xin nhan trên cửa trước trái|1;Đế logo|1;Giá cài chắn bùn tai xe trái|1;Giá nhựa bắt đèn pha bên phụ|1;Giàn nóng|1;Giắc điện|1;Gò má trái|1;Gương chiếu hậu nhỏ bên phải|1;Gương chiếu hậu trái|1;Gương soi đầu cabin|1;Hộp điều khiển túi khí|1;Két turbo|1;Khóa capo|1;Khung hướng gió két nước trên|1;La zăng sau lái|1;Lazang sau phải|1;Logo trước|1;Lòng vè chắn trước phải|1;LỐC LẠNH|1;Lốp sau phải|1;Lốp trước trái|1;Lưới cản trước|1;Lườn trong trái|1;Má cản sau phải|1;Má cản sau trái|1;Má cản trước phải|1;Má cản trước trái|1;Nắp chụp móc kéo xe cản sau|1;Nẹp cản sau giữa|1;Nẹp chân kính cửa trước R|1;Nẹp crom cản sau|1;Nẹp cửa sau trái|1;Nẹp đèn pha phải|1;Nẹp phải ca lăng trước|1;Nẹp phải ca lăng trước phía trên|1;Nẹp viền ca lăng trái|1;Ống nước vào mô tơ bơm|1;Ốp bạc pavole phải|1;Ốp bảo vệ sườn phải|1;Ốp bảo vệ sườn trái|1;Ôp bậc bước chân phải|1;Ốp cản sau phải|1;Ốp cản trước phải (miếng trên)|1;Ốp cản trước trái|1;Ốp cản trước trên|1;Ốp chắn bùn trước phải|1;Ốp chắn bùn trước trái|1;Ốp chân kính chắn gió|1;Ốp che nắp cổng sạc|1;Ốp cốp sau|1;Ốp crom cản trước|1;Ốp cua lốp sau R|1;Ốp cua lốp trước L|1;Ốp cửa sau trái|1;Ốp đen cản sau phải|1;Ốp đèn cản trước phụ|1;Ốp đen cửa sau phải|1;Ốp đèn gầm trước phải|1;Ốp đen pavole phải|1;Ốp lazang sau phụ|1;Ốp lazang trước lái|1;Ốp nhựa trên cản sau|1;Ốp trên Ca lăng|1;Ốp trên cản trước|1;Ốp trên két nước|1;Ốp trước cản hông trái|1;Pavole trái|1;Puly bơm nước làm mát|1;Quang nhíp sau|1;Quang nhíp trước|1;Rive tán gối nhíp|1;Ruồi nhíp|1;Sàn sắt si|1;Sàn thùng|1;Sắt xi hai bên đầu xe|1;Sắt xi thân xe bên phải|1;Sắt xi thân xe bên trái|1;Sắt xi trái|1;Tấm bảo về gầm trước|1;Tấm chắn gầm động cơ|1;Tấm hướng gió két nước trên phải|1;Thanh dọc thùng xe phía trên bên trái|1;Thanh gia cường cản trước|1;Thanh lái ngang trục 1|1;Trụ Cabin lái|1;Trụ cửa sau phải|1;Trụ kính chắn gió phải|1;Túi khí trước phụ|1;Túi khí vô lăng|1;Vè sau bên phải|1;Xương bắt chắn bùn trái|1;Xương bắt đèn pha|1;Xương bệ bước dưới trái|1;Xương cản hông trái|1;Xương cản trước trái|1;Xương cốp xe|1;Xương tai xe phải|1;Xương tăng cứng cản trước|1';
  const fold=s=>String(s??'').normalize('NFD').replace(/[\u0300-\u036f]/g,'').replace(/đ/g,'d').replace(/Đ/g,'D').toLowerCase()
    .replace(/[^a-z0-9/ ]+/g,' ').replace(/\s+/g,' ').trim().replace(/\bla zang\b/g,'lazang').replace(/\bca po\b/g,'capo');
  const LABOR=/^(cong |nhan cong|thao lap|hut |thay cau chi|gas\b|dau |nuoc lam mat|keo|bang dan|chat tao|vat tu)/;
  let list=RAW.split(';').map(x=>{const [t,n]=x.split('|');return {t,n:+n||1,k:fold(t)};});
  let byKey=new Map(list.map(x=>[x.k,x]));
  // Danh mục gốc lấy từ extension. Tách chữ có dấu để không nhầm đèn/đen, cửa/cua.
  const literal=s=>String(s??'').normalize('NFC').toLocaleLowerCase('vi').replace(/[^\p{L}\p{N}/]+/gu,' ').trim();
  let master=[],masterNames=new Map(),masterFold=new Map(),owner='',ownerRev=0;
  function clearMaster(){master=[];masterNames=new Map();masterFold=new Map();}
  function setOwner(uid){uid=String(uid||'');if(owner!==uid){owner=uid;ownerRev++;clearMaster();}}
  function setMaster(rows){
    if(!Array.isArray(rows)||!rows.length)return 0;
    const names=new Map(),folded=new Map(),clean=[];
    for(const row of rows){
      const t=String(row?.ten||'').trim(),ma=String(row?.ma||'').trim(),k=fold(t),l=literal(t);
      if(!ma||!t||!k||!l||t.length>200||row.loai==='TOAN_CANH')continue;
      if(!['car','motorcycle','property'].includes(row.scope))continue;
      // Giám định xe ô tô: không tự đổi tên theo danh mục xe máy.
      if(row.scope==='motorcycle')continue;
      clean.push({...row,ten:t,ma});
      if(!names.has(l)){const x={t,k,l,n:byKey.get(k)?.n||0,source:'master'};names.set(l,x);const a=folded.get(k)||[];a.push(x);folded.set(k,a);}
    }
    if(!names.size)return 0;
    master=clean;masterNames=names;masterFold=folded;return names.size;
  }
  function masterMatch(name){
    const exact=masterNames.get(literal(name));if(exact)return exact.t;
    const same=masterFold.get(fold(name));return same?.length===1?same[0].t:null;
  }
  function candidates(){
    if(!master.length)return list;
    return [...masterNames.values()];
  }
  /* cách gọi quen thuộc → tên TPAX (chỉ những cặp chắc chắn) */
  const ALIAS={'nap capo':'Capo','capo xe':'Capo','nap may':'Capo','mat ca lang':'Ca lăng','calang':'Ca lăng','luoi ca lang':'Ca lăng',
    'guong trai':'Cụm gương chiếu hậu trái','guong phai':'Cụm gương chiếu hậu phải','guong chieu hau phai':'Cụm gương chiếu hậu phải',
    'kinh chan gio':'Kính chắn gió trước','kinh lai':'Kính chắn gió trước','kinh truoc':'Kính chắn gió trước',
    'can sau':'Cản sau Badosox sau','badosoc sau':'Cản sau Badosox sau','badosoc truoc':'Cản trước','ba do soc truoc':'Cản trước','ba do soc sau':'Cản sau Badosox sau',
    'cop':'Cốp sau','cop xe':'Cốp sau','nap cop':'Cốp sau','nap cop sau':'Cốp sau',
    've truoc trai':'Tai xe trái','ve truoc phai':'Tai xe phải','ve trai':'Tai xe trái','ve phai':'Tai xe phải',
    'mam truoc phai':'Lazang trước phải','mam truoc trai':'Lazang trước trái','mam sau phai':'Lazang sau phải',
    'cua truoc ben phai':'Cửa trước phải','cua truoc ben trai':'Cửa trước trái','cua sau ben phai':'Cửa sau phải','cua sau ben trai':'Cửa sau trái'};
  /* từ đồng nghĩa khi tìm: gõ "mâm" vẫn ra Lazang, "vè" ra Tai xe… */
  const SYN={mam:'lazang',ve:'tai',badosoc:'can',gio:'gio',kinh:'kinh'};
  const MUC_DO=['Xước','Móp','Cong vênh','Vỡ','Rách/thủng','Gãy','Cháy','Bó/kẹt','Ô xy hóa','Ngấm nước','Hư hỏng khác','Chưa xác định'];
  /* b122: danh mục "Mức độ tổn thất" của TPAX, nhóm XE (tpax_catalog.muc_do_ton_that, đồng bộ 20/12/2026), mã + tên đúng như trên TPAX.
     8 mục đầu hay dùng nhất; còn lại xếp theo mã. Chỉ được chọn trong danh mục này. */
  const MUC_DO_TPAX=[['TPAX/MĐTT/04','Xước'],['TPAX/MĐTT/05','Móp'],['TPAX/MĐTT/06','Cong vênh'],['TPAX/MĐTT/09','Vỡ'],['TPAX/MĐTT/07','Rách/thủng'],['TPAX/MĐTT/08','Gãy'],['TPAX/MĐTT/11','Bó/kẹt'],['TPAX/MĐTT/10','Cháy'],
    ['TPAX/MĐTT/12','Ô xy hóa'],['TPAX/MĐTT/13','Ngấm nước'],['TPAX/MĐTT/14','Vật tư dùng 1 lần'],['TPAX/MĐTT/15','Hư hỏng khác'],['TPAX/MĐTT/16','Chưa xác định'],['TPAX/MĐTT/17','Tổn thất đơn cứu hộ'],
    ['TPAX/MĐTT/18','Tổn thất toàn bộ'],['TPAX/MĐTT/19','Vỡ mất do tai nạn'],['TPAX/MĐTT/20','Mất cắp/mất cướp Bộ phận'],['TPAX/MĐTT/21','Mất cắp/mất cướp Toàn bộ']].map(([c,l],i)=>({c,l,hot:i<8}));
  /* mức độ TPAX của một hạng mục: theo mã đã lưu, không thì theo chữ garage ghi nếu khớp đúng MỘT mục */
  function mucDo(text,code){
    if(code){const x=MUC_DO_TPAX.find(m=>m.c===code);if(x)return x;}
    const k=fold(text);if(!k)return null;
    const ex=MUC_DO_TPAX.find(m=>fold(m.l)===k);if(ex)return ex;
    const hit=MUC_DO_TPAX.filter(m=>(' '+k+' ').includes(' '+fold(m.l)+' '));
    return hit.length===1?hit[0]:null;
  }
  const PHUONG_AN=['Sửa chữa','Thay thế'];
  const GROUPS=['Đầu xe','Đuôi xe','Thân bên','Kính, gương, đèn','Gầm, máy, bánh xe','Khác'];
  function group(name){
    const k=fold(name),l=' '+String(name||'').normalize('NFC').toLocaleLowerCase('vi').replace(/[^\p{L}\p{N}/]+/gu,' ')+' ';
    const has=w=>l.includes(' '+w+' ')||l.includes(' '+w);
    /* "đèn"/"đen" cùng chữ khi bỏ dấu nên xét chữ có dấu */
    if((has('kính')||has('gương')||has('đèn ')||has('xi nhan')||has('xin nhan')||has('gạt mưa'))&&!/xuong (bat )?den|chan bat den|gia nhua bat den|keo/.test(k))return 'Kính, gương, đèn';
    if(/can truoc|ca lang|capo|logo|go ma|tai xe|luoi can|huong gio|khung xuong ket|xuong ket|ket nuoc|thanh .*ket|xuong (bat )?den|chan bat den|gia nhua bat den|1\/2 can|chup moc|long ve|thanh gia cuong|xuong tang cung/.test(k))return 'Đầu xe';
    if(/can sau|\bcop\b|bung sau|ve sau|nap chup moc keo|can hong/.test(k))return 'Đuôi xe';
    if(/\bgam\b/.test(k))return 'Gầm, máy, bánh xe';
    if(/\bcua\b|hong xe|pavole|luon|be buoc|bac buoc|bo noc|\btru\b|chan bun|cua ve|tay nam|thung|cabin|suon|ang ten|san /.test(k))return 'Thân bên';
    if(/lop|lazang|cang a|giam xoc|rotuyn|thuoc lai|\bcau\b|nhip|moay o|sat xi|\bgam\b|dong co|ket turbo|bom |\bpin\b|loc |day dien|loc lanh|gian nong|bong tang|dam cau|thanh lai|be do|van lop|may nen|quat gio|tui khi|taplo|cam bien|day dai/.test(k))return 'Gầm, máy, bánh xe';
    return 'Khác';
  }
  const labor=name=>LABOR.test(fold(name));
  function canon(name){
    const k=fold(name);if(!k)return null;
    if(master.length){
      const hit=masterMatch(name);if(hit)return hit;
      // Khi danh mục gốc đã tải, không coi tên lịch sử hay alias chưa kiểm chứng là đúng TPAX.
      const a=ALIAS[k];return a?masterMatch(a):null;
    }
    const hit=byKey.get(k);if(hit)return hit.t;
    const a=ALIAS[k];return a||null;
  }
  const toks=q=>fold(q).split(' ').filter(Boolean).map(t=>SYN[t]||t);
  const sides=new Set(['trai','phai','truoc','sau','tren','duoi','giua']);
  const fill=new Set(['ben','phia','xe']);
  // Tìm gần đúng chỉ để gợi ý: không đi qua canon, không tự lưu mã.
  function related(q,ex,limit){
    const tokens=fold(q).split(' ').filter(Boolean).filter(w=>!fill.has(w));
    const body=tokens.filter(w=>!sides.has(w)),pos=tokens.filter(w=>sides.has(w));
    if(body.length<2)return [];
    const opposites={trai:'phai',phai:'trai',truoc:'sau',sau:'truoc',tren:'duoi',duoi:'tren'};
    const sideWords=w=>w==='lai'||w==='tai'?'trai':w==='phu'?'phai':w;
    const alt=(a,b)=>a===b||(a==='tru'&&b==='cot')||(a==='cot'&&b==='tru')||SYN[a]===b;
    const out=[];
    for(const x of masterNames.values()){
      if(ex.has(x.k))continue;
      const words=x.k.split(' '),p=words.map(sideWords);
      if(pos.some(w=>opposites[w]&&p.includes(opposites[w])&&!p.includes(w)))continue;
      if(pos.some(w=>w==='trai'||w==='phai')&&!pos.filter(w=>w==='trai'||w==='phai').every(w=>p.includes(w)))continue;
      const matches=body.filter(w=>words.some(v=>alt(w,v))).length;
      if(matches<Math.max(2,Math.ceil(body.length*.6)))continue;
      const position=pos.filter(w=>p.includes(w)).length;
      const score=matches*4+position*2+Math.log2(1+x.n)*.15-(words.length-matches-position)*.1;
      out.push({t:x.t,n:x.n,s:score,g:group(x.t),near:true});
    }
    return out.sort((a,b)=>b.s-a.s||b.n-a.n||a.t.localeCompare(b.t,'vi')).slice(0,limit);
  }
  /* tìm theo từng chữ (không dấu), ưu tiên tên bắt đầu bằng chữ gõ, rồi tên hay dùng */
  function search(q,{limit=8,exclude=[]}={}){
    const raw=fold(q).split(' ').filter(Boolean).filter(t=>!master.length||!fill.has(t)),ts=raw.map(t=>SYN[t]||t),ex=new Set(exclude.map(fold)),lit=literal(q);if(!ts.length)return [];
    const out=[];
    for(const x of candidates()){
      if(ex.has(x.k))continue;
      const words=x.k.split(' ');
      const match=t=>words.some(w=>w.startsWith(t))||x.k.includes(t);
      if(!ts.every((t,i)=>match(t)||(master.length&&match(raw[i]))))continue;
      const s=(x.k.startsWith(ts.join(' '))?3:0)+(words[0].startsWith(ts[0])?2:0)+ts.filter(t=>words.includes(t)).length*0.5+Math.log2(1+x.n)*0.4+(x.source==='master'?1:0)+(x.l===lit?12:0);
      out.push({t:x.t,n:x.n,s,g:group(x.t)});
    }
    const a=ALIAS[fold(q)],alias=a&&(master.length?masterMatch(a):a);if(alias&&!ex.has(fold(alias))&&!out.some(o=>o.t===alias))out.push({t:alias,n:(byKey.get(fold(alias))||{n:1}).n,s:9,g:group(alias)});
    if(!out.length&&master.length)return related(q,ex,limit);
    return out.sort((x,y)=>y.s-x.s||y.n-x.n).slice(0,limit);
  }
  /* tên hay dùng nhất (ảnh tổn thất), có thể lọc theo nhóm bộ phận */
  function top(n=8,{exclude=[],grp=''}={}){const ex=new Set(exclude.map(fold));return candidates().filter(x=>!ex.has(x.k)&&(!grp||group(x.t)===grp)).sort((a,b)=>b.n-a.n).slice(0,n).map(x=>x.t);}
  /* thêm tên mới từ dữ liệu TPAX đồng bộ (mảng ton_that của các hồ sơ) */
  function merge(rows){
    let added=0;
    for(const r of rows||[])for(const h of Array.isArray(r)?r:[]){
      const t=String(h&&h.ten||'').replace(/<[^>]*>/g,' ').replace(/\s+/g,' ').trim();if(!t||t.length>80)continue;
      const k=fold(t);if(!k||LABOR.test(k)||byKey.has(k))continue;
      const x={t,n:1,k};list.push(x);byKey.set(k,x);added++;
    }
    return added;
  }
  /* mô tả hư hỏng theo mức độ TPAX: bật/tắt một cụm trong chuỗi "Xước, Móp" */
  function toggleMucDo(text,word){
    const parts=String(text||'').split(/\s*[,;]\s*/).map(s=>s.trim()).filter(Boolean);
    const i=parts.findIndex(p=>fold(p)===fold(word));
    if(i>=0)parts.splice(i,1);else parts.push(word);
    return parts.join(', ');
  }
  const hasMucDo=(text,word)=>String(text||'').split(/\s*[,;]\s*/).some(p=>fold(p)===fold(word));
  return {fold,canon,search,top,group,labor,merge,setMaster,masterMatch,clearMaster,setOwner,get ownerRev(){return ownerRev;},get masterSize(){return masterNames.size;},get masterRows(){return master.slice();},toggleMucDo,hasMucDo,MUC_DO,MUC_DO_TPAX,mucDo,PHUONG_AN,GROUPS,get size(){return list.length;}};
});
