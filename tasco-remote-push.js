/* Đẩy hồ sơ Giám định từ xa đã xong lên hồ sơ TPAX liên kết (b108).
   Phần thuần, không đụng DOM/mạng (test được bằng Node): ghép từng hạng mục garage đã chụp với đúng mục giấy tờ trên TPAX,
   ghép thông tin GPLX / đăng kiểm đã đọc với ô của tab Tai nạn, và quyết định mục nào cần đẩy, mục nào đã có trên TPAX.
   Nguyên tắc: chỉ BỔ SUNG. Mục giấy tờ TPAX đã có ảnh thì bỏ qua; ô Tai nạn TPAX đã có giá trị thì không ghi đè (chỉ báo khớp / khác). */
(function(root,factory){
  const m=factory();
  if(typeof module==='object'&&module.exports)module.exports=m;
  else root.TascoRemotePush=m;
})(typeof self!=='undefined'?self:this,function(){
  'use strict';
  const plain=s=>String(s??'').normalize('NFD').replace(/[\u0300-\u036f]/g,'').replace(/đ/g,'d').replace(/Đ/g,'D').toLowerCase().replace(/[^a-z0-9]+/g,' ').trim();
  const clip=(v,n)=>String(v??'').replace(/\s+/g,' ').trim().slice(0,n);

  /* Mục giấy tờ trên TPAX (mã lấy từ danh sách "Hồ sơ giấy tờ" của hồ sơ TPAX). Thứ tự quan trọng: tem trước đăng kiểm. */
  const DOCS=[
    {k:'gplx',ma:'03',l:'Bằng lái xe',re:/\bgplx\b|giay phep lai xe|bang lai/},
    {k:'dkx',ma:'04',l:'Đăng ký xe',re:/ca ?vet|giay dang ky|dang ky (xe|o to|phuong tien)/},
    {k:'tem',ma:'17',l:'Tem đăng kiểm',re:/tem dang kiem|tem kiem dinh/},
    {k:'dk',ma:'05',l:'Đăng kiểm xe',re:/dang kiem|kiem dinh/},
    {k:'sk',ma:'15',l:'Số khung',re:/so khung|\bvin\b/},
    {k:'sm',ma:'16',l:'Số máy',re:/so may/,ext:false},
    {k:'lop',ma:'18',l:'Thông số lốp',re:/thong so lop/,ext:false},
    {k:'gcn',ma:'06',l:'Giấy chứng nhận bảo hiểm',re:/chung nhan bao hiem|\bgcn ?bh\b|giay bao hiem|\bbao hiem\b/},
    {k:'bg',ma:'19',l:'Báo giá',re:/bao gia|du toan/},
    {k:'tb',ma:'01',l:'Thông báo tai nạn',re:/thong bao tai nan|bao tai nan/},
    {k:'tt',ma:'02',l:'Bản tường trình của lái xe',re:/tuong trinh/,ext:false},
    {k:'bb',ma:'14',l:'Biên bản giám định',re:/bien ban giam dinh/}
  ];
  const DOC_BY=Object.fromEntries(DOCS.map(d=>[d.k,d]));
  const MAX_PHOTOS=6;   /* giống nút đẩy giấy tờ hiện có: tối đa 6 ảnh một mục */

  /* b274: hai mục ảnh riêng trên TPAX (danh mục TOAN_CANH, cùng mã với khối "Ảnh xe" tab Tổn thất, docs/tpax-photos-cloud.md):
     GTTL/58 "Ảnh toàn cảnh xe" = ảnh tổng thể / 4 góc chéo của giám định; GTTL/51 "Ảnh hiện trường" = ảnh nơi xảy ra tai nạn.
     "Toàn cảnh, hiện trường" chỉ là tên LOẠI ảnh (loai TC) gom cả hai, không phải một mục để chọn. */
  const OVERALL_L='Ảnh toàn cảnh xe',SCENE_L='Ảnh hiện trường';
  const OVERALL_RE=/tong the|toan canh|goc cheo|\b(4|bon) goc\b|hien trang tong the/;
  /* Hạng mục garage chụp -> loại: doc (có mục trên TPAX) | idcard (TPAX không có mục CCCD) | overall (ảnh tổng thể -> Ảnh toàn cảnh xe)
     | scene (ảnh hiện trường -> Ảnh hiện trường) | loss (ảnh tổn thất theo hạng mục) */
  function classify(item){
    const name=String(item&&item.tenHangMuc||'');
    const n=plain(name),cat=String(item&&item.phanLoai||'');
    if(/cccd|can cuoc|chung minh nhan dan|\bcmnd\b/.test(n))return {type:'idcard'};
    /* "Lốp/Mâm xe", "Kính chắn gió"… là tổn thất; chỉ coi là giấy tờ khi tên đúng là giấy tờ */
    for(const d of DOCS)if(d.re.test(n))return {type:'doc',k:d.k};
    /* b274: có chữ tổng thể / toàn cảnh / 4 góc là ảnh toàn cảnh giám định, kể cả tên cũ "Toàn cảnh, hiện trường";
       chỉ ghi hiện trường (không kèm toàn cảnh) mới là ảnh hiện trường */
    if(OVERALL_RE.test(n))return {type:'overall'};
    if(/hien truong/.test(n))return {type:'scene'};
    if(/hien trang/.test(n)||cat==='overall')return {type:'overall'};
    /* b127: mục người dùng xếp vào nhóm Giấy tờ mà TPAX không có mục tương ứng (vd "Giấy tờ khác") -> GĐV tải tay, KHÔNG coi là tổn thất */
    if(cat==='documents')return {type:'idcard'};
    return {type:'loss'};
  }

  /* b127: tên mục theo TPAX để đổi tên thẻ Giấy tờ / Ảnh tổng thể trong app (lấy từ danh sách "Hồ sơ giấy tờ" và các mục ảnh loại Toàn cảnh của TPAX).
     b274: bỏ "Toàn cảnh, hiện trường" (tên loại ảnh), thay bằng hai mục thật "Ảnh toàn cảnh xe" (GTTL/58) và "Ảnh hiện trường" (GTTL/51). */
  const NAME_PICK={
    documents:[
      {g:'Giấy tờ xe',l:'Đăng ký xe'},{g:'Giấy tờ xe',l:'Đăng ký xe - Mặt sau'},{g:'Giấy tờ xe',l:'Bằng lái xe'},{g:'Giấy tờ xe',l:'Bằng lái xe - Mặt sau'},
      {g:'Giấy tờ xe',l:'Đăng kiểm xe'},{g:'Giấy tờ xe',l:'Đăng kiểm xe - Mặt sau'},{g:'Giấy tờ xe',l:'Giấy chứng nhận bảo hiểm'},
      {g:'Khác trên TPAX',l:'Thông báo tai nạn và yêu cầu bồi thường'},{g:'Khác trên TPAX',l:'Bản tường trình của lái xe'},
      {g:'Khác trên TPAX',l:'Biên bản giám định'},{g:'Khác trên TPAX',l:'Báo giá/dự toán sửa chữa'}
    ],
    overall:[
      {g:'Ảnh xe trên TPAX',l:OVERALL_L},{g:'Ảnh xe trên TPAX',l:SCENE_L},{g:'Ảnh xe trên TPAX',l:'Tem đăng kiểm'},{g:'Ảnh xe trên TPAX',l:'Số khung'},
      {g:'Ảnh xe trên TPAX',l:'Số máy'},{g:'Ảnh xe trên TPAX',l:'Thông số lốp'}
    ]
  };
  const PICK_SET=new Set([...NAME_PICK.documents,...NAME_PICK.overall].map(x=>plain(x.l)));
  const isTpaxName=name=>PICK_SET.has(plain(name));
  /* b274: tên đã lưu ở hồ sơ cũ -> mục TPAX đúng (hồ sơ đã chọn "Toàn cảnh, hiện trường" trước b274 là ảnh toàn cảnh giám định) */
  const LEGACY={'toan canh hien truong':OVERALL_L};
  const pickName=name=>{const n=plain(name);if(PICK_SET.has(n))return [...NAME_PICK.documents,...NAME_PICK.overall].find(x=>plain(x.l)===n).l;return LEGACY[n]||'';};
  /* Thẻ giấy tờ / tổng thể này sẽ vào mục nào trên TPAX, và extension có tự đẩy được không */
  function target(item){
    const c=classify(item);
    if(c.type==='doc'){const d=DOC_BY[c.k];return {l:d.l,push:d.ext!==false,why:d.ext===false?'extension chưa nhận':''};}
    /* b274: mục đích đúng trên TPAX; đẩy từ hồ sơ từ xa chưa nối cho hai mục ảnh này nên GĐV tải tay */
    if(c.type==='overall')return {l:OVERALL_L,push:false,why:'chưa đẩy tự động'};
    if(c.type==='scene')return {l:SCENE_L,push:false,why:'chưa đẩy tự động'};
    if(c.type==='idcard')return {l:'',push:false,why:'TPAX không có mục này'};
    return null;
  }

  /* Ô tab Tai nạn trên TPAX có thể bổ sung từ thông tin giấy tờ của hồ sơ từ xa (đã đọc bằng AI hoặc nhập tay) */
  const FIELDS=[
    ['driver','ten_lxe','Tên lái xe'],['driverPhone','dthoai_lxe','Điện thoại lái xe'],
    ['gplxSo','gplx_so','Số GPLX'],['gplxHang','gplx_hang','Hạng GPLX'],['gplxFrom','gplx_hieu_luc','Ngày cấp GPLX'],['gplxTo','gplx_het_han','Ngày hết hạn GPLX'],
    ['dkSo','dangkiem_so','Số đăng kiểm'],['dkFrom','dangkiem_hieu_luc','Đăng kiểm từ ngày'],['dkTo','dangkiem_het_han','Đăng kiểm đến ngày']
  ];
  const HANG=/^(A1|A2|A3|A4|A|B1|B2|B|C1|C|D1|D2|D|E|F|BE|C1E|CE|D1E|D2E|DE|FB2|FC|FD|FE)$/;
  const two=n=>String(Number(n)).padStart(2,'0');
  /* Ngày về dd/mm/yyyy (TPAX dùng dạng này); nhận cả yyyy-mm-dd và "ngày 15 tháng 1 năm 2026" */
  function parseDate(raw){
    const s=String(raw??'').trim();if(!s)return '';
    let d,m,y,x;
    if((x=/(\d{1,2})\s*[\/.\-]\s*(\d{1,2})\s*[\/.\-]\s*(\d{4})/.exec(s)))[d,m,y]=[x[1],x[2],x[3]];
    else if((x=/(\d{4})-(\d{1,2})-(\d{1,2})/.exec(s)))[d,m,y]=[x[3],x[2],x[1]];
    else if((x=/ng[aà]y\s*(\d{1,2})\s*th[aá]ng\s*(\d{1,2})\s*n[aă]m\s*(\d{4})/i.exec(s)))[d,m,y]=[x[1],x[2],x[3]];
    else return '';
    const dt=new Date(+y,+m-1,+d);
    if(dt.getFullYear()!==+y||dt.getMonth()!==+m-1||dt.getDate()!==+d)return '';
    return two(d)+'/'+two(m)+'/'+y;
  }
  const dayKey=v=>{const m=/^(\d{2})\/(\d{2})\/(\d{4})$/.exec(v||'');return m?+(m[3]+m[2]+m[1]):0;};
  function norm(key,raw){
    let v=clip(raw,300);if(!v||/^(—|-|null|undefined|không có|khong co)$/i.test(v))return '';
    if(key==='gplx_so'){v=v.toUpperCase().replace(/[^A-Z0-9]/g,'');return /^[A-Z0-9]{6,15}$/.test(v)?v:'';}
    if(key==='gplx_hang'){v=v.toUpperCase().replace(/^HẠNG\s*|^HANG\s*/,'').replace(/\s+/g,'');return HANG.test(v)?v:'';}
    if(/_(hieu_luc|het_han)$/.test(key))return parseDate(v);
    if(key==='dangkiem_so'){v=v.replace(/\s+/g,'').toUpperCase();return /^[A-Z0-9\-\/]{4,20}$/.test(v)?v:'';}
    if(key==='dthoai_lxe'){const p=v.replace(/[.\s-]/g,'').match(/(?:\+?84|0)\d{9,10}/);return p?p[0].replace(/^\+?84/,'0'):'';}
    if(key==='ten_lxe')return /\d{3,}/.test(v)?'':clip(v,120);
    return v;
  }
  const same=(key,a,b)=>{
    if(/_(hieu_luc|het_han)$/.test(key))return !!parseDate(b)&&parseDate(a)===parseDate(b);
    if(key==='ten_lxe')return !!plain(b)&&plain(a)===plain(b);
    return !!String(b||'').trim()&&String(a).toUpperCase().replace(/[^A-Z0-9]/g,'')===String(b).toUpperCase().replace(/[^A-Z0-9]/g,'');
  };

  const plateKey=v=>String(v||'').toUpperCase().replace(/[^A-Z0-9]/g,'');
  const samePlate=(a,b)=>!!plateKey(a)&&plateKey(a)===plateKey(b);
  /* Số hồ sơ TPAX mà hồ sơ từ xa được tạo từ đó (nút "Tạo hồ sơ giám định từ xa" ghi vào Mã vụ tổn thất) */
  function soOf(kase){
    const s=clip(kase&&kase.thongTinVuTonThat&&kase.thongTinVuTonThat.maVuTonThat,60).toUpperCase().replace(/\s+/g,'');
    return /^TPAX\/[A-Z0-9-]+\/\d{4}\/\d{3,}$/.test(s)?s:'';
  }

  // Mã VTT nhập/dán vào hồ sơ nguồn chỉ là gợi ý; không dùng để tự chọn đích.
  function sourceIdentity(kase){
    return {plate:plateKey(kase?.bienSo),linked:soOf(kase),date:parseDate(kase?.thongTinVuTonThat?.ngayVTT)};
  }
  function targetIdentity(kase,row){
    const source=sourceIdentity(kase),so=String(row?.so_hs||'').toUpperCase().trim(),id=String(row?.so_id??'').trim();
    if(!source.plate||!samePlate(source.plate,row?.bien_xe)||!/^TPAX\/[A-Z0-9-]+\/\d{4}\/\d{3,}$/.test(so)||!/^\d+$/.test(id)||/^0+$/.test(id)||row.in_zone!==true)return null;
    const date=parseDate(row.ngay_tai_nan);
    return {so_hs:so,so_id:id,plate:source.plate,date,source_so:source.linked,source_date:source.date,
      conflict:(!source.linked||source.linked!==so||!source.date||!date||source.date!==date)};
  }
  function sameTarget(a,b){
    return Boolean(a&&b&&['so_hs','so_id','plate','date','source_so','source_date','conflict'].every(k=>a[k]===b[k]));
  }
  /* Mục giấy tờ đã có ảnh trên TPAX, theo danh sách ảnh máy trung gian vừa lấy (mã TPAX/GTTL/xx của ảnh, hoặc tên nhóm ảnh) */
  function haveFromTpax(list){
    const have=new Set();
    (Array.isArray(list)?list:[]).forEach(x=>{
      if(!x||x.loai==='TT')return;
      const c=/TPAX\/GTTL\/(\d{2})/.exec(String(x.ma_file||''));
      const byCode=c&&DOCS.find(d=>d.ma===c[1]);
      if(byCode){have.add(byCode.k);return;}
      const n=plain(x.nhom_anh||x.ten_file);
      const byName=n&&DOCS.find(d=>d.re.test(n));
      if(byName&&(x.loai==='TL'||x.loai==='CPL'))have.add(byName.k);
    });
    return have;
  }

  const photosOf=it=>{const r=it&&(it.hinhAnhGarage??it.linkAnhGarage);const a=Array.isArray(r)?r:r&&typeof r==='object'?Object.values(r):typeof r==='string'&&r?[r]:[];return a.filter(u=>typeof u==='string'&&/^https:\/\//.test(u));};
  const listOf=v=>Array.isArray(v)?v.filter(Boolean):v&&typeof v==='object'?Object.values(v).filter(Boolean):[];

  /* Hạng mục tổn thất của hồ sơ từ xa có trùng tên với hạng mục trên TPAX không (tên đã theo danh mục TPAX từ b113).
     Chỉ nhận trùng tên tuyệt đối (bỏ dấu, hoa thường): "Cản trước" không được ghép nhầm vào "Cản trước phải". */
  function lossMatch(name,tpaxItems){
    const n=plain(name);if(!n)return '';
    const names=(tpaxItems||[]).map(x=>clip(x&&typeof x==='object'?(x.ten||x.ten_hang_muc):x,120)).filter(Boolean);
    return names.find(t=>plain(t)===n)||'';
  }
  /* b109: mức độ tổn thất theo danh mục TPAX (cùng bảng với màn sửa hạng mục), lấy từ mô tả tổn thất của hồ sơ từ xa */
  const MD=[['TPAX/MĐTT/04','Xước',/xuoc|tray/],['TPAX/MĐTT/05','Móp',/mop|lom/],['TPAX/MĐTT/06','Cong vênh',/cong|venh/],['TPAX/MĐTT/07','Rách/thủng',/rach|thung/],
    ['TPAX/MĐTT/08','Gãy',/gay/],['TPAX/MĐTT/19','Vỡ mất do tai nạn',/vo mat/],['TPAX/MĐTT/09','Vỡ',/\bvo\b|nut/],['TPAX/MĐTT/10','Cháy',/chay/],['TPAX/MĐTT/11','Bó/kẹt',/\bbo\b|ket/]];
  /* b122: mã mức độ TPAX đã chọn trong app (mucDoMa) được ưu tiên; không có thì đoán theo chữ */
  const MD_NAME={'TPAX/MĐTT/04':'Xước','TPAX/MĐTT/05':'Móp','TPAX/MĐTT/06':'Cong vênh','TPAX/MĐTT/07':'Rách/thủng','TPAX/MĐTT/08':'Gãy','TPAX/MĐTT/09':'Vỡ','TPAX/MĐTT/10':'Cháy','TPAX/MĐTT/11':'Bó/kẹt','TPAX/MĐTT/12':'Ô xy hóa','TPAX/MĐTT/13':'Ngấm nước','TPAX/MĐTT/14':'Vật tư dùng 1 lần','TPAX/MĐTT/15':'Hư hỏng khác','TPAX/MĐTT/16':'Chưa xác định','TPAX/MĐTT/17':'Tổn thất đơn cứu hộ','TPAX/MĐTT/18':'Tổn thất toàn bộ','TPAX/MĐTT/19':'Vỡ mất do tai nạn','TPAX/MĐTT/20':'Mất cắp/mất cướp Bộ phận','TPAX/MĐTT/21':'Mất cắp/mất cướp Toàn bộ'};
  function mdOf(text,code){if(code&&MD_NAME[code])return {code,l:MD_NAME[code]};const n=plain(text);if(!n)return null;const m=MD.find(x=>x[2].test(n));return m?{code:m[0],l:m[1]}:null;}
  const planOf=v=>v==='thay_the'?{code:'T',l:'Thay thế'}:v==='sua_chua'?{code:'S',l:'Sửa chữa'}:null;
  /* Mã hạng mục trong danh mục TPAX theo tên, học từ các hồ sơ TPAX đã đồng bộ (mã dùng chung giữa các hồ sơ) */
  function codeBook(rows){
    const cnt=new Map(),names=new Map();
    (rows||[]).forEach(r=>{const n=plain(r&&r.ten),c=String(r&&r.hang_muc||'');if(!n||!/^TPAX\/HMTT\//.test(c)||(r.loai&&r.loai!=='CHINH'))return;
      if(!names.has(n))names.set(n,clip(r.ten,120));
      const m=cnt.get(n)||new Map();m.set(c,(m.get(c)||0)+1);cnt.set(n,m);});
    const out=new Map();cnt.forEach((m,n)=>{out.set(n,{code:[...m].sort((a,b)=>b[1]-a[1])[0][0],ten:names.get(n)||n});});
    return out;
  }
  // Danh mục trực tiếp từ objDanhMuc, chỉ dùng mã hạng mục chính của ô tô.
  // Các tên trùng mã khác nhau không tự chọn; vẫn cho người dùng chọn mã trong picker.
  function masterCodeBook(rows){
    const grouped=new Map(),out=new Map();
    for(const r of rows||[]){
      const code=String(r?.ma||''),ten=clip(r?.ten,200),n=plain(ten);
      if(!n||r.scope!=='car'||!/^TPAX\/HMTT\//.test(code)||(r.loai?r.loai!=='CHINH':r.list!=='hang_muc_chinh'))continue;
      const m=grouped.get(n)||new Map();m.set(code,{code,ten});grouped.set(n,m);
    }
    for(const [n,m] of grouped){
      if(m.size===1)out.set(n,[...m.values()][0]);
      else for(const [code,v] of m)out.set(n+'|'+code,{...v,ambiguous:true});
    }
    return out;
  }
  /* b112: tên garage/GĐV đặt không trùng danh mục TPAX (vd "Cửa cốp sau" ~ "Cốp sau"). Gợi ý hạng mục TPAX gần nhất:
     phải cùng các từ chỉ vị trí (trước/sau/trái/phải/trên/dưới); "chắc" khi mọi từ của tên TPAX nằm trong tên garage. */
  const SIDE=new Set(['truoc','sau','trai','phai','tren','duoi','giua']);
  /* b113: các từ chỉ tầng (trên/dưới/giữa) được phép thiếu ở tên TPAX nhưng khi đó chỉ là gợi ý, không tự chọn.
     Từ đệm không tính là "từ lạ" khi so độ khớp. */
  const VSIDE=new Set(['tren','duoi','giua']),FILL=new Set(['phia','ben','xe']);
  /* Tách từ GIỮ dấu (để phân biệt "cua" (cua vè) với "cửa"), cùng cách tách với plain() */
  const toks=s=>String(s??'').normalize('NFC').toLowerCase().replace(/[^\p{L}\p{N}]+/gu,' ').trim().split(' ').filter(Boolean);
  const marked=s=>/[\u0300-\u036f\u0111\u0110]/.test(String(s??'').normalize('NFD'));
  function suggest(name,book){
    const a=plain(name).split(' ').filter(Boolean);if(!a.length||!book||!book.size)return null;
    const aa=toks(name),aStrict=aa.length===a.length&&marked(name);
    const aSides=a.filter(w=>SIDE.has(w)),aSide=aSides.slice().sort().join(' ');
    let best=null;
    book.forEach((v,n)=>{
      if(v?.ambiguous)return;
      const b=n.split(' ').filter(Boolean);if(b.length<2)return;
      const bb=toks(v&&v.ten),bStrict=bb.length===b.length&&marked(v&&v.ten),strict=aStrict&&bStrict;
      const bSides=b.filter(w=>SIDE.has(w));
      /* vị trí: phải trùng hết; chỉ cho tên TPAX thiếu từ chỉ tầng (Cản trên sau phải ~ Cản sau phải) và khi đó không "chắc" */
      let loose=false;
      if(bSides.slice().sort().join(' ')!==aSide){
        if(!bSides.every(w=>aSides.includes(w)))return;
        if(!aSides.filter(w=>!bSides.includes(w)).every(w=>VSIDE.has(w)))return;
        loose=true;
      }
      const used=new Set(),eq=(i,j)=>a[i]===b[j]&&(!strict||aa[i]===bb[j]);
      let common=0,content=0;
      b.forEach((w,j)=>{for(let i=0;i<a.length;i++)if(!used.has(i)&&eq(i,j)){used.add(i);common++;if(!SIDE.has(w)&&!FILL.has(w))content++;break;}});
      if(!content)return;
      const extra=a.filter((w,i)=>!used.has(i)&&!SIDE.has(w)&&!FILL.has(w)).length;
      const sub=common===b.length,score=common/(new Set([...a,...b]).size)+(sub?1:0)-(loose?0.5:0);
      if(score<0.5)return;
      const sure=sub&&!loose&&extra<=1;
      if(!best||score>best.score||(score===best.score&&b.length>best.len))best={code:v.code,ten:v.ten,score,len:b.length,sure};
    });
    return best&&{code:best.code,ten:best.ten,sure:best.sure};
  }

  /* Kế hoạch đẩy.
     kase: hồ sơ từ xa; vals(k): giá trị thông tin giấy tờ đã gộp (sửa tay đè AI) theo khoá biểu mẫu;
     tpax: {plate, cur:{gplx_so:…}, items:[tên hạng mục TPAX]}; have: Set mục giấy tờ đã có trên TPAX (null = chưa kiểm tra được);
     pushed: {docs:Set k đã đẩy từ hồ sơ này, fields:Set key} */
  /* Một hạng mục tổn thất: đã có trên hồ sơ TPAX (tải ảnh vào) hay phải tạo mới (biết mã trong danh mục thì tạo được) */
  function lossPlan(it,name,ph,t,pushed){
    const rows=Array.isArray(t.rows)?t.rows:[],n=plain(name);
    const row=rows.find(r=>plain(r&&r.ten)===n&&(!r.loai||r.loai==='CHINH'))||null;
    const hit=!row&&t.codes?t.codes.get(n):null,ambiguous=!row&&!hit&&t.codes&&[...t.codes.keys()].some(k=>k.startsWith(n+'|')),sg=!row&&!hit&&!ambiguous&&t.codes?suggest(name,t.codes):null;
    const code=row?String(row.hang_muc||''):hit?hit.code:sg&&sg.sure?sg.code:'';
    const md=mdOf(it.mucDoHuHong,it.mucDoMa),pa=planOf(it.phuongAnDeXuat);
    const x={name,photos:ph,match:row?clip(row.ten,120):'',code,tpName:row?clip(row.ten,120):hit?hit.ten:sg&&sg.sure?sg.ten:'',guess:!!(sg&&sg.sure),hint:sg&&!sg.sure?{code:sg.code,ten:sg.ten}:null,exists:!!row,so_id_doi_tuong:String(row&&row.so_id_doi_tuong||t.object&&t.object.so_id_doi_tuong||''),lh_nv:String(row&&row.lh_nv||t.object&&t.object.lh_nv||''),md,pa,mota:clip(it.mucDoHuHong,200)};
    if(ph.length>MAX_PHOTOS){x.more=ph.length-MAX_PHOTOS;x.photos=ph.slice(0,MAX_PHOTOS);}
    if(!ph.length)x.state='empty';
    else if(pushed&&pushed.tt&&pushed.tt.has(n))x.state='pushed';
    else if(!t.ttHave)x.state='unknown';
    /* b115: TPAX đã có ảnh cho đúng mã hạng mục (kể cả hạng mục vừa tạo, bảng tổn thất chưa đồng bộ kịp) thì coi là đã có */
    else if(code&&t.ttHave.has(code))x.state='have';
    else if(!code)x.state='pick';
    else if(!x.so_id_doi_tuong||!x.exists&&!x.lh_nv)x.state='noobj';
    else x.state=row?'new':'create';
    return x;
  }
  function plan({kase,vals,tpax,have,pushed}={}){
    const items=listOf(kase&&kase.hangMucYeuCauAnh),val=typeof vals==='function'?vals:(k=>vals&&vals[k]);
    const t=tpax||{},cur=t.cur||{},pd=pushed&&pushed.docs||new Set(),pf=pushed&&pushed.fields||new Set();
    const out={docs:[],fields:[],losses:[],overall:[],scene:[],idcard:[],warn:[]},byK=new Map();
    for(const it of items){
      const name=clip(it.tenHangMuc,120)||'Hạng mục',ph=photosOf(it),c=classify(it);
      if(c.type==='doc'){
        const d=DOC_BY[c.k];let e=byK.get(c.k);
        if(!e){e={k:c.k,ma:'TPAX/GTTL/'+d.ma,l:d.l,names:[],photos:[]};byK.set(c.k,e);}
        e.names.push(name);ph.forEach(u=>{if(!e.photos.includes(u))e.photos.push(u);});
      }else if(c.type==='loss')out.losses.push(lossPlan(it,name,ph,t,pushed));
      else out[c.type].push({name,photos:ph});
    }
    for(const d of DOCS){
      const e=byK.get(d.k);if(!e)continue;
      if(!e.photos.length)e.state='empty';
      else if(d.ext===false)e.state='nosupport';   /* b112: extension chỉ nhận 9 mục giấy tờ bắt buộc, mục khác báo "Mã mục giấy tờ không hợp lệ" */
      else if(pd.has(d.k))e.state='pushed';
      else if(have&&have.has(d.k))e.state='have';
      else e.state=have?'new':'unknown';
      if(e.photos.length>MAX_PHOTOS){e.more=e.photos.length-MAX_PHOTOS;e.photos=e.photos.slice(0,MAX_PHOTOS);}
      out.docs.push(e);
    }
    const read={};
    for(const [src,key,l] of FIELDS){
      const v=norm(key,val(src));if(!v)continue;
      read[key]=v;
      const now=String(cur[key]??'').trim();
      out.fields.push({key,l,value:v,tpax:now,state:pf.has(key)&&!now?'pushed':now?(same(key,v,now)?'same':'diff'):'new'});
    }
    /* ngày không hợp lý thì không đề xuất (giống bộ đọc ảnh ở tab Bổ sung) */
    const drop=(key,why)=>{const f=out.fields.find(x=>x.key===key&&x.state==='new');if(f){f.state='bad';f.why=why;}};
    const today=+(new Date().toISOString().slice(0,10).replace(/-/g,''));
    if(read.gplx_hieu_luc&&dayKey(read.gplx_hieu_luc)>today)drop('gplx_hieu_luc','Ngày cấp sau hôm nay');
    if(read.gplx_het_han&&read.gplx_hieu_luc&&dayKey(read.gplx_het_han)<=dayKey(read.gplx_hieu_luc))drop('gplx_het_han','Ngày hết hạn trước ngày cấp');
    if(read.dangkiem_het_han&&read.dangkiem_hieu_luc&&dayKey(read.dangkiem_het_han)<=dayKey(read.dangkiem_hieu_luc))drop('dangkiem_het_han','Ngày hết hạn trước ngày cấp');
    if(t.plate&&kase&&kase.bienSo&&!samePlate(t.plate,kase.bienSo))out.warn.push('Biển số hồ sơ từ xa ('+clip(kase.bienSo,20)+') khác biển số hồ sơ TPAX ('+clip(t.plate,20)+').');
    return out;
  }
  /* Những gì sẽ đẩy theo lựa chọn của người dùng */
  function picked(p,sel){
    const s=sel||{};
    return {docs:(p.docs||[]).filter(d=>(d.state==='new')&&s['d:'+d.k]!==false),fields:(p.fields||[]).filter(f=>f.state==='new'&&s['f:'+f.key]!==false),
      losses:(p.losses||[]).map((x,i)=>{const c=s['lc:'+i];return c&&c.code&&(x.state==='pick'||x.state==='create')?{...x,ix:i,code:c.code,tpName:c.ten,guess:false,picked:true,state:x.so_id_doi_tuong&&x.lh_nv?'create':'noobj'}:{...x,ix:i};})
        .filter((x,i)=>(x.state==='new'||x.state==='create')&&s['l:'+i]!==false)};
  }
  /* Máy trung gian sẵn sàng nhận lệnh ghi lên TPAX: máy đã chọn (hoặc máy nào đó nếu chưa chọn) báo về trong 10 phút và đang mở TPAX */
  function relayState(devs,relayId,now){
    const t=now||Date.now(),fresh=d=>d&&d.last_seen&&t-new Date(d.last_seen).getTime()<10*60000;
    const list=Array.isArray(devs)?devs:[];
    const d=relayId?list.find(x=>x.id===relayId):list.filter(fresh).sort((a,b)=>new Date(b.last_seen)-new Date(a.last_seen))[0];
    const name=d&&(d.name||d.id)||'';
    if(relayId&&!d)return {ok:false,name:'',why:'Máy trung gian đã chọn chưa báo lên lần nào.'};
    if(!d)return {ok:false,name:'',why:list.length?'Chưa có máy nào chạy extension trong 10 phút qua.':'Chưa có máy nào chạy extension báo lên.'};
    if(!fresh(d))return {ok:false,name,why:'Máy trung gian '+name+' không hoạt động (lần cuối '+new Date(d.last_seen).toLocaleString('vi-VN')+').'};
    if(d.tpax_open===false)return {ok:false,name,why:'Máy trung gian '+name+' đang chạy nhưng chưa mở tab claim.tpax.vn.'};
    return {ok:true,name,why:''};
  }
  /* b276: danh mục gara để chọn ở điều kiện "Gara giám định". tpax = tên gara trên các hồ sơ TPAX đã đồng bộ (đúng cách TPAX ghi),
     manage = tên trong Quản lý gara của app, hints = gara của hồ sơ nguồn / hồ sơ nhận. Trả về gợi ý, nhóm TPAX (nhiều hồ sơ trước) và nhóm Quản lý gara (bỏ trùng).
     b277: catalog = danh mục gara của TPAX (gara liên kết và chưa liên kết) do máy trung gian đồng bộ về tpax_catalog k='gara_giam_dinh'
     ({at, items:[{ma, ten, lk, dia_chi}]}, đặc tả docs/tpax-gara-catalog.md). Có danh mục thì gara trong danh mục đứng trước, chia Liên kết / Chưa liên kết. */
  const GARA_STOP=/\b(cong ty|tnhh|mtv|cp|co phan|dich vu|thuong mai|ho kinh doanh|hkd|garage|gara|auto|o to|oto|xe|chi nhanh|cn)\b/g;
  const garaKey=s=>plain(s).replace(GARA_STOP,' ').replace(/\s+/g,' ').trim();
  const RANK={lk:3,nlk:3,cat:3,tpax:2,manage:1};
  /* đọc danh mục gara TPAX đã lưu, bỏ dòng hỏng; lk: true liên kết, false chưa liên kết, null chưa rõ */
  function garaCatalog(v){
    const list=Array.isArray(v)?v:v&&Array.isArray(v.items)?v.items:[],out=[];
    for(const x of list.slice(0,8000)){
      if(!x||typeof x!=='object')continue;const ten=clip(x.ten,160);if(!ten)continue;
      out.push({ma:clip(x.ma,60),ten,lk:x.lk===true||x.lk===false?x.lk:null,dia_chi:clip(x.dia_chi,200)});
    }
    return out;
  }
  function garageList({tpax,manage,hints,catalog}={}){
    const by=new Map(),src=v=>Array.isArray(v)?v:[];
    /* b383: đã có danh mục TPAX thì chỉ hiện đúng danh mục đó, mỗi mã một dòng (không gộp theo tên, không trộn tên trên hồ sơ) */
    const full=garaCatalog(catalog);
    if(full.length){
      const used=new Map();src(tpax).forEach(x=>{const k=garaKey(x);used.set(k,(used.get(k)||0)+1);});
      const all=full.map(x=>({name:x.ten,k:garaKey(x.ten),kind:x.lk===true?'lk':x.lk===false?'nlk':'cat',n:used.get(garaKey(x.ten))||0,ma:x.ma,...(x.dia_chi?{dia_chi:x.dia_chi}:{})}));
      /* TPAX có nhiều gara trùng tên: hiện mã để phân biệt */
      const same=new Map();all.forEach(e=>{const k=e.name.toLowerCase();same.set(k,(same.get(k)||0)+1);});
      all.forEach(e=>{if(same.get(e.name.toLowerCase())>1&&e.ma)e.code=e.ma;});
      const cmp=(a,b)=>(b.n-a.n)||a.name.localeCompare(b.name,'vi'),sug=[];
      for(const h of src(hints)){const hk=garaKey(h);if(hk.length<3)continue;const toks=hk.split(' ');
        all.filter(e=>{const w=e.k.split(' ');return toks.every(t=>w.includes(t));}).sort((a,b)=>Number(b.k===hk)-Number(a.k===hk)||cmp(a,b)).slice(0,4).forEach(e=>{if(!sug.includes(e))sug.push(e);});}
      const of=k=>all.filter(e=>e.kind===k).sort(cmp);
      return {sug,lk:of('lk'),nlk:of('nlk'),cat:of('cat'),tpax:[],manage:[],hasCatalog:true,key:garaKey};
    }
    /* cùng một gara có thể ghi nhiều kiểu (hoa/thường, "Công ty TNHH ..."): gộp theo garaKey. Tên hiện: theo danh mục TPAX nếu có,
       không thì cách ghi gặp nhiều nhất trên hồ sơ TPAX */
    const put=(raw,kind,extra)=>{const name=clip(raw,160),k=garaKey(name);if(!name||k.length<2)return;let e=by.get(k);
      if(!e){e={name,k,kind,n:0,raw:new Map(),...(extra||{})};by.set(k,e);}
      else if(RANK[kind]>RANK[e.kind]){e.kind=kind;e.raw.clear();if(extra)Object.assign(e,extra);}
      if(kind==='tpax')e.n++;
      if(kind===e.kind)e.raw.set(name,(e.raw.get(name)||0)+(RANK[kind]===3?1000:1));};
    src(tpax).forEach(x=>put(x,'tpax'));src(manage).forEach(x=>put(x,'manage'));
    const all=[...by.values()].map(e=>{const top=[...e.raw.entries()].sort((a,b)=>b[1]-a[1])[0];return {name:top?top[0]:e.name,k:e.k,kind:e.kind,n:e.n,...(e.ma?{ma:e.ma}:{}),...(e.dia_chi?{dia_chi:e.dia_chi}:{})};});
    const cmp=(a,b)=>(b.n-a.n)||a.name.localeCompare(b.name,'vi');
    const sug=[];
    for(const h of src(hints)){
      const hk=garaKey(h);if(hk.length<3)continue;const toks=hk.split(' ');
      const hit=all.filter(e=>e.k===hk).concat(all.filter(e=>e.k!==hk&&(toks.every(t=>e.k.split(' ').includes(t))||e.k.length>=4&&hk.split(' ').length>1&&e.k.split(' ').every(t=>toks.includes(t))))).sort((a,b)=>(RANK[b.kind]-RANK[a.kind])||cmp(a,b));
      hit.slice(0,3).forEach(e=>{if(!sug.includes(e))sug.push(e);});
    }
    const of=k=>all.filter(e=>e.kind===k).sort(cmp);
    return {sug,lk:of('lk'),nlk:of('nlk'),cat:of('cat'),tpax:of('tpax'),manage:of('manage'),hasCatalog:all.some(e=>RANK[e.kind]===3),key:garaKey};
  }
  /* Hạng mục đã có ảnh trên TPAX (ảnh tổn thất gắn theo mã hạng mục) */
  function ttHaveFromTpax(list){const s=new Set();(Array.isArray(list)?list:[]).forEach(x=>{if(x&&x.loai==='TT'&&x.ma_file)s.add(String(x.ma_file));});return s;}
  return {suggest,DOCS,NAME_PICK,isTpaxName,pickName,OVERALL_L,SCENE_L,target,FIELDS,MD,MAX_PHOTOS,classify,norm,parseDate,samePlate,soOf,sourceIdentity,targetIdentity,sameTarget,haveFromTpax,ttHaveFromTpax,lossMatch,mdOf,codeBook,masterCodeBook,plan,picked,relayState,garageList,garaKey,garaCatalog};
});
