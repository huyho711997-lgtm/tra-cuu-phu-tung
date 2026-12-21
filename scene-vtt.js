/* Vụ tổn thất + Thông báo tai nạn (BM.TASCO.XCG.01.03).
 * - parseLossInfo(): đọc văn bản "thông tin tổn thất" (dán từ hệ thống) thành dữ liệu vụ tổn thất.
 * - Notice*: mô hình dữ liệu, giá trị mặc định và bản in của "Thông báo tai nạn và yêu cầu bồi thường".
 * Không phụ thuộc DOM nên kiểm thử được bằng node (tests/scene-vtt.test.cjs). */
(function(root,factory){
  const api=factory();
  if(typeof module==='object'&&module.exports)module.exports=api;
  else root.TascoVtt=api;
})(typeof window!=='undefined'?window:globalThis,function(){
  'use strict';
  const CODE='BM.TASCO.XCG.01.03';
  const str=(v,n)=>String(v==null?'':v).replace(/[\u0000-\u0008\u000b\u000c\u000e-\u001f]/g,' ').trim().slice(0,n||300);
  const plain=s=>String(s||'').normalize('NFD').replace(/[̀-ͯ]/g,'').replace(/[đĐ]/g,'d').toLowerCase().replace(/\s+/g,' ').trim();
  const esc=v=>String(v==null?'':v).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
  const pad=n=>String(n).padStart(2,'0');

  /* ---------- đọc văn bản thông tin tổn thất ---------- */
  function splitNamePhone(v){
    const t=str(v,200);if(!t)return {name:'',phone:''};
    const m=/^(.*?)\s*[-–—]\s*([0-9][0-9 .+]{5,}|x+)?\s*$/i.exec(t);
    if(!m)return {name:t,phone:''};
    const ph=/^x+$/i.test(m[2]||'')?'':String(m[2]||'').replace(/[^0-9+]/g,'');
    return {name:str(m[1],120),phone:ph};
  }
  /* dd/mm/yyyy luôn đủ 2 chữ số; giờ dạng "HH giờ MM phút". Chạy lại nhiều lần vẫn cho cùng kết quả. */
  function normDt(x){
    return String(x==null?'':x)
      .replace(/(\d{1,2})\s*gi[oờ]\s*(\d{1,2})\s*ph[uú]t/gi,(_,h,m)=>pad(h)+' giờ '+pad(m)+' phút')
      .replace(/(\d{1,2})\/(\d{1,2})\/(\d{4})/g,(_,d,mo,y)=>pad(d)+'/'+pad(mo)+'/'+y);
  }
  const DT_KEYS=['gplxTu','gplxDen','gcnBbTu','gcnBbDen','gcnTnTu','gcnTnDen','dkTu','dkDen'];
  /* Chỉ mua VCX (không TNDS): các mục hàng hóa / tài sản bên thứ 3 / người không phát sinh. */
  const VCX_ONLY_KEYS=['tonHangHoa','loaiHh','tsLoai','tsCoQuan','tsLienHe','nguoiTuVong','nguoiBiThuong'];
  const isVcxOnly=n=>!!(n&&n.bhVcx&&!n.bhTndsbb&&!n.bhTndsTn&&!n.bhTndsHh);
  function parseValidity(v){
    const t=str(v,300),out={from:'',to:'',soGcn:''};
    const g=/\(\s*s[oố]\s*gcn\s*bh\s*:\s*([^)]+)\)/i.exec(t);if(g)out.soGcn=str(g[1],80);
    const body=t.replace(/\([^)]*\)/g,' ');
    const dt='(?:(\\d{1,2})\\s*gi[oờ]\\s*(\\d{1,2})\\s*ph[uú]t\\s*)?(\\d{1,2}\\/\\d{1,2}\\/\\d{4})';
    const m=new RegExp(dt+'\\s*[-–—]\\s*'+dt,'i').exec(body);
    if(m){
      const dd=x=>x.replace(/(\d{1,2})\/(\d{1,2})\/(\d{4})/,(_,d,mo,y)=>pad(d)+'/'+pad(mo)+'/'+y);
      out.from=(m[1]?pad(m[1])+' giờ '+pad(m[2])+' phút ':'')+dd(m[3]);
      out.to=(m[4]?pad(m[4])+' giờ '+pad(m[5])+' phút ':'')+dd(m[6]);
    }
    return out;
  }
  function emptyCover(){return {has:false,clauses:'',from:'',to:'',soGcn:'',hangXe:'',hieuXe:'',donViCapDon:'',chuXe:'',chuXePhone:''};}
  function dmy(v){const m=/(\d{1,2})\/(\d{1,2})\/(\d{4})(?:\s+(\d{1,2}):(\d{2})(?::(\d{2}))?)?/.exec(String(v||''));return m?{d:+m[1],mo:+m[2],y:+m[3],h:m[4]==null?null:+m[4],mi:m[5]==null?null:+m[5]}:null;}
  function parseLossInfo(text){
    const raw=String(text==null?'':text).replace(/\r/g,'').slice(0,20000);
    const v={gdht:'',gdct:'',hienTruong:'',bienSo:'',diaDiemVTT:'',nguyenNhan:'',moTaTonThat:'',ngayThongBao:'',ngayTonThat:'',
      laiXe:'',dienThoaiLaiXe:'',nguoiLienHe:'',dienThoaiLienHe:'',vcx:emptyCover(),tnds:emptyCover(),maVuTonThat:'',canBoXuLy:''};
    let cur=null;const seen=new Set(),flat={};
    for(const line0 of raw.split('\n')){
      const line=line0.replace(/^[\s\-–—•*·]+/,'').trim();
      if(!line){cur=null;continue;}
      const i=line.indexOf(':');if(i<1)continue;
      const key=plain(line.slice(0,i)),val=line.slice(i+1).trim();
      switch(key){
        case 'gdht':v.gdht=str(val,120);seen.add(key);break;
        case 'gdct':v.gdct=str(val,120);seen.add(key);break;
        case 'hien truong':{
          const m=/^(.*?)\s*\/\s*(?:bsx|bien so(?: xe)?)\s*:\s*(.*)$/i.exec(val.normalize('NFC'))||/^(.*?)\s*\/\s*bsx\s*:\s*(.*)$/i.exec(val);
          if(m){v.hienTruong=str(m[1],20);v.bienSo=normPlate(m[2]);}else v.hienTruong=str(val,20);seen.add(key);break;}
        case 'bsx':case 'bien so':case 'bien so xe':v.bienSo=normPlate(val);break;
        case 'dia diem vtt':case 'dia diem ton that':case 'dia diem':v.diaDiemVTT=str(val,400);break;
        case 'nguyen nhan':v.nguyenNhan=str(val,600);break;
        case 'mo ta ton that':v.moTaTonThat=str(val,1500);break;
        case 'ngay thong bao':v.ngayThongBao=str(val,40);break;
        case 'ngay ton that':case 'ngay vtt':v.ngayTonThat=str(val,40);break;
        case 'gdv tiep nhan vtt':case 'gdv tiep nhan':if(!v.gdht)v.gdht=str(val,120);break;
        case 'lai xe':{const p=splitNamePhone(val);v.laiXe=p.name;v.dienThoaiLaiXe=p.phone;break;}
        case 'nguoi lien he':{const p=splitNamePhone(val);v.nguoiLienHe=p.name;v.dienThoaiLienHe=p.phone;break;}
        case 'vcx':case 'tnds':case 'tnds bb':case 'tnds bat buoc':{
          const c=key==='vcx'?v.vcx:v.tnds;cur=c;
          const has=/^\s*(co|c\b)/i.test(plain(val));c.has=has;
          const cl=/bs\s*\d+/gi.exec(val)?val.match(/bs\s*\d+/gi).map(s=>s.replace(/\s+/g,'').toUpperCase()):[];
          c.clauses=cl.join(', ');break;}
        case 'hieu luc':{const p=parseValidity(val);if(cur){cur.from=p.from;cur.to=p.to;cur.soGcn=p.soGcn;}else Object.assign(flat,{from:p.from,to:p.to,soGcn:p.soGcn});break;}
        case 'hang xe':if(!cur){flat.hangXe=str(val,80);break;}if(cur){
          const m=/^(.*?)\s*\/\s*hi[eệ]u xe\s*:\s*(.*)$/i.exec(val);
          if(m){cur.hangXe=str(m[1],80);cur.hieuXe=str(m[2],80);}else cur.hangXe=str(val,80);}break;
        case 'hieu xe':if(cur)cur.hieuXe=str(val,80);else flat.hieuXe=str(val,80);break;
        case 'don vi cap don':case 'dv cap don':if(cur)cur.donViCapDon=str(val,200);else flat.donViCapDon=str(val,200);break;
        case 'chu xe':{const p=splitNamePhone(val);if(cur){cur.chuXe=p.name;cur.chuXePhone=p.phone;}else{flat.chuXe=p.name;flat.chuXePhone=p.phone;}break;}
        case 'ma so vu ton that':case 'ma vu ton that':v.maVuTonThat=str(val.replace(/\s+@.*$/,''),60);cur=null;break;
        case 'can bo xu ly':v.canBoXuLy=str(val,120);cur=null;break;
        default:break;
      }
    }
    /* Dạng phẳng (không chia khối VCX/TNDS): gán thông tin chung cho loại bảo hiểm đang tham gia. */
    const carriers=[v.vcx,v.tnds].filter(c=>c.has);
    for(const c of carriers.length?carriers:[v.vcx])for(const k of ['donViCapDon','hangXe','hieuXe','chuXe','chuXePhone','from','to','soGcn'])if(flat[k]&&!c[k])c[k]=flat[k];
    return v;
  }
  function normPlate(v){return str(v,30).replace(/[^0-9A-Za-zĐđ.\-\s]/g,'').replace(/\s+/g,'').toUpperCase();}
  /* Trả về danh sách mục quan trọng còn thiếu (để nhắc người dùng, không chặn tạo vụ). */
  function missingOf(v){
    const m=[];
    if(!v.bienSo)m.push('biển số');
    if(!v.maVuTonThat)m.push('mã số vụ tổn thất');
    if(!v.diaDiemVTT)m.push('địa điểm');
    if(!v.ngayTonThat)m.push('ngày tổn thất');
    if(!v.laiXe)m.push('lái xe');
    return m;
  }
  function isUsable(v){return !!(v&&(v.bienSo||v.maVuTonThat));}
  /* Dữ liệu "hồ sơ" dùng làm giá trị mặc định cho Biên bản hiện trường (cùng khoá với danh sách hồ sơ của app). */
  function toClaim(v){
    return {bienSo:v.bienSo||'',laiXe:v.laiXe||'',dienThoaiLaiXe:v.dienThoaiLaiXe||'',ngayVTT:v.ngayTonThat||'',ngayTonThat:v.ngayTonThat||'',
      diaDiemVTT:v.diaDiemVTT||'',nguyenNhan:v.nguyenNhan||'',moTaTonThat:v.moTaTonThat||'',canBoXuLy:v.gdht||'',maVuTonThat:v.maVuTonThat||'',
      chuXe:(v.vcx.chuXe||v.tnds.chuXe||''),nguoiLienHe:v.nguoiLienHe||''};
  }
  /* Chuẩn hoá dữ liệu vụ tổn thất đọc từ Firebase/ô nhập. */
  function normalizeVtt(raw){
    const base=parseLossInfo('');if(!raw||typeof raw!=='object')return base;
    const S=(k,n)=>str(raw[k],n);
    for(const k of ['gdht','gdct','hienTruong','bienSo','diaDiemVTT','nguyenNhan','moTaTonThat','ngayThongBao','ngayTonThat','laiXe','dienThoaiLaiXe','nguoiLienHe','dienThoaiLienHe','maVuTonThat','canBoXuLy'])base[k]=S(k,k==='moTaTonThat'?1500:400);
    for(const g of ['vcx','tnds']){const r=raw[g]&&typeof raw[g]==='object'?raw[g]:{},c=base[g];
      c.has=r.has===true;for(const k of ['clauses','from','to','soGcn','hangXe','hieuXe','donViCapDon','chuXe','chuXePhone'])c[k]=str(r[k],200);c.from=normDt(c.from);c.to=normDt(c.to);}
    return base;
  }

  /* ---------- Thông báo tai nạn ---------- */
  const TEXT_KEYS={chuXe:120,sdtChuXe:40,diaChi:300,email:120,bienSo:30,soKhung:60,hieuLoai:120,tenXe:120,laiXe:120,sdtLaiXe:40,
    gplxSo:40,gplxHang:20,gplxTu:60,gplxDen:60,gcnBbSo:80,gcnBbTu:60,gcnBbDen:60,gcnTnSo:80,gcnTnTu:60,gcnTnDen:60,
    ngayGio:80,soNguoi:20,trongTai:30,diaDiem:400,dkSo:60,dkTu:60,dkDen:60,vuNhieu:40,vatThe:200,baoChoAi:200,nguyenNhanKhac:1200,congAn:300,
    tonVcx:1200,tonHangHoa:600,loaiHh:200,tsLoai:300,tsCoQuan:300,tsLienHe:200,nguoiTuVong:40,nguoiBiThuong:40,deXuat:800,phuLuc:3000,ngayKy:40,
    ttGio:20,ttNgay:20,ttDiaDiem:400,ttABienSo:40,ttATen:120,ttASdt:40,ttACccd:30,ttADiaChi:300,ttBBienSo:40,ttBTen:120,ttBSdt:40,ttBCccd:30,ttBDiaChi:300,
    ttLamChung:120,ttLamChungLh:40,ttCCccd:30,ttCDiaChi:300,ttNguyenNhan:600,ttSoTien:24,ttBangChu:300,ttHinhThuc:4,ttLoiDo:4,ttLoiMoTa:600,ttPhuongAn:6,ttPhuongAnCt:600,ttGara:200,
    tnLapGio:20,tnLapNgay:20,tnLapTai:300,tnChuXe:120,tnChuXeCv:120,tnBaoHiem:120,tnBaoHiemCv:120,tnLq1:120,tnLq1Cv:80,tnLq2:120,tnLq2Cv:80,tnXeA:60,tnXeB:60,tnGio:20,tnNgay:20,tnDiaDiem:400,tnDienBien:2000,tnNguyenNhan:800,tnLoi:800,tnHauQua:800,tnGiaiQuyet:1200};
  const BOOL_KEYS=['bhTndsbb','bhVcx','bhTndsTn','bhTndsHh','dbXuocSat','dbVatCoDinh','dbBaoNgay','dbKhongBaoNgay','ttDaTra','tnXetNghiem','tnBhBoiThuong'];
  const VU=['','mot','hai','nhieu'];
  const LIM={};Object.keys(TEXT_KEYS).forEach(k=>{LIM['nt.'+k]=TEXT_KEYS[k];});
  function joinTime(d){return d?(d.h==null?'':pad(d.h)+' giờ '+pad(d.mi)+' phút ')+'ngày '+pad(d.d)+'/'+pad(d.mo)+'/'+d.y:'';}
  /* Giá trị mặc định lấy từ vụ tổn thất. Mục GPLX/đăng kiểm để trống: được đọc bằng OCR từ giấy tờ. */
  function noticeDefaults(vtt){
    const v=normalizeVtt(vtt),o={};
    const owner=v.vcx.chuXe||v.tnds.chuXe;
    o.chuXe=owner;o.sdtChuXe=v.vcx.chuXePhone||v.tnds.chuXePhone||'';
    o.bienSo=v.bienSo;o.hieuLoai=v.vcx.hangXe||v.tnds.hangXe;o.tenXe=v.vcx.hieuXe||v.tnds.hieuXe;
    o.laiXe=v.laiXe;o.sdtLaiXe=v.dienThoaiLaiXe;
    o.bhTndsbb=!!v.tnds.has;o.bhVcx=!!v.vcx.has;
    o.gcnBbSo=v.tnds.soGcn;o.gcnBbTu=v.tnds.from;o.gcnBbDen=v.tnds.to;
    o.gcnTnSo=v.vcx.soGcn;o.gcnTnTu=v.vcx.from;o.gcnTnDen=v.vcx.to;
    o.ngayGio=joinTime(dmy(v.ngayTonThat));o.diaDiem=v.diaDiemVTT;
    o.nguyenNhanKhac=v.nguyenNhan;o.tonVcx=v.moTaTonThat;
    /* Biên bản thỏa thuận: Bên A = lái/chủ xe của mình; Bên B (bên thứ ba) để trống */
    {const d=dmy(v.ngayTonThat);o.ttNgay=d?pad(d.d)+'/'+pad(d.mo)+'/'+d.y:'';o.ttGio=d&&d.h!=null?pad(d.h)+':'+pad(d.mi):'';}
    o.ttDiaDiem=v.diaDiemVTT;o.ttABienSo=v.bienSo;o.ttATen=v.laiXe||owner;o.ttASdt=v.dienThoaiLaiXe||v.vcx.chuXePhone||v.tnds.chuXePhone||'';
    o.ttNguyenNhan=v.nguyenNhan;o.ttDaTra=false;
    return o;
  }
  function normalizeNotice(raw,defaults){
    const r=raw&&typeof raw==='object'?raw:{},d=defaults&&typeof defaults==='object'?defaults:{},o={};
    for(const k of Object.keys(TEXT_KEYS)){const has=Object.prototype.hasOwnProperty.call(r,k);o[k]=str(has?r[k]:d[k],TEXT_KEYS[k]);}
    for(const k of BOOL_KEYS){const has=Object.prototype.hasOwnProperty.call(r,k);o[k]=has?r[k]===true:d[k]===true;}
    for(const k of DT_KEYS)if(o[k])o[k]=normDt(o[k]);
    o.vuCount=r.vuCount&&VU.includes(r.vuCount)?r.vuCount:'mot';
    o.tnRel=(Array.isArray(r.tnRel)?r.tnRel:[]).filter(x=>x&&typeof x==='object'&&!Array.isArray(x)).slice(0,10).map(x=>({name:str(x.name,120),role:str(x.role,120)}));o.tnRelInit=r.tnRelInit===true;
    o.ttRelated=(Array.isArray(r.ttRelated)?r.ttRelated:[]).filter(x=>x&&typeof x==='object'&&!Array.isArray(x)).map(x=>({name:str(x.name,120),role:str(x.role,120),plate:str(x.plate,40),phone:str(x.phone,40),idNumber:str(x.idNumber,30),address:str(x.address,300)}));
    o.manual=r.manual&&typeof r.manual==='object'?Object.assign({},r.manual):{};
    return o;
  }
  /* Điền giá trị từ OCR: chỉ ghi đè ô có dữ liệu OCR; trả danh sách khoá đã đổi. */
  function applyOcr(n,fields){
    const changed=[];
    for(const [k,val] of Object.entries(fields||{})){
      if(!(k in TEXT_KEYS))continue;const t=str(val,TEXT_KEYS[k]);
      const tv=DT_KEYS.includes(k)?normDt(t):t;
      if(tv&&n[k]!==tv){n[k]=tv;changed.push(k);}
    }
    if(fields&&fields.gcnTnSo&&!n.bhVcx&&!n.bhTndsTn&&!n.bhTndsHh){n.bhVcx=true;changed.push('bhVcx');}
    if(fields&&fields.gcnBbSo&&!n.bhTndsbb){n.bhTndsbb=true;changed.push('bhTndsbb');}
    return changed;
  }
  const OCR_LABEL={laiXe:'Họ tên lái xe',gplxSo:'GPLX số',gplxHang:'Hạng GPLX',gplxTu:'GPLX có hiệu lực từ',gplxDen:'GPLX có hiệu lực đến',
    dkSo:'Đăng kiểm số',dkTu:'Đăng kiểm từ',dkDen:'Đăng kiểm đến',bienSo:'Biển số',soKhung:'Số khung',hieuLoai:'Hiệu/loại xe',tenXe:'Tên xe',
    soNguoi:'Số người',trongTai:'Trọng tải',chuXe:'Chủ xe',diaChi:'Địa chỉ chủ xe',
    gcnTnSo:'GCN BH tự nguyện số',gcnTnTu:'GCN tự nguyện từ',gcnTnDen:'GCN tự nguyện đến',gcnBbSo:'GCN BH bắt buộc số',gcnBbTu:'GCN bắt buộc từ',gcnBbDen:'GCN bắt buộc đến'};
  const OCR_ORDER=Object.keys(OCR_LABEL);

  /* Cảnh báo để đối chiếu, không kết luận hiệu lực hay quyền điều khiển. */
  function documentWarnings(notice,fields){
    const n=notice&&typeof notice==='object'?notice:{},f=fields&&typeof fields==='object'?fields:{},data=Object.assign({},n);
    for(const [k,v] of Object.entries(f))if(v!=null&&String(v).trim())data[k]=v;
    const warnings=[],date=s=>{
      const t=String(s||'').trim(),m=t.match(/(?:^|[^\d])(\d{1,2})[/.\-](\d{1,2})[/.\-](\d{4})(?!\d)/),iso=t.match(/^(\d{4})-(\d{2})-(\d{2})(?:$|[T\s])/);
      if(!m&&!iso)return null;const y=+(m?m[3]:iso[1]),mo=+(m?m[2]:iso[2]),d=+(m?m[1]:iso[3]);
      const dt=new Date(Date.UTC(y,mo-1,d));return dt.getUTCFullYear()===y&&dt.getUTCMonth()===mo-1&&dt.getUTCDate()===d?y*10000+mo*100+d:null;
    };
    const accident=date(data.ngayGio);
    if(!accident)warnings.push('Chưa xác định được ngày xảy ra tai nạn; chưa thể đối chiếu thời hạn giấy tờ.');
    const check=(label,startKey,endKey,active,requiredEnd)=>{
      if(!active)return;const rawStart=String(data[startKey]||'').trim(),rawEnd=String(data[endKey]||'').trim(),start=date(rawStart),end=date(rawEnd);
      const noExpiry=/kh[oô]ng\s+(?:c[oó]\s+)?th[ờơ]i\s+h[ạa]n/i.test(rawEnd);
      if(rawStart&&!start)warnings.push(label+': ngày bắt đầu không nhận dạng được; kiểm tra lại.');
      if(rawEnd&&!end&&!noExpiry)warnings.push(label+': ngày hết hiệu lực không nhận dạng được; kiểm tra lại.');
      if(!rawEnd&&requiredEnd)warnings.push(label+': chưa có ngày hết hiệu lực; kiểm tra trên giấy tờ.');
      if(start&&end&&start>end)warnings.push(label+': ngày bắt đầu sau ngày hết hiệu lực.');
      else if(accident&&start&&accident<start)warnings.push(label+': ngày tai nạn trước ngày bắt đầu hiệu lực ghi trên giấy tờ.');
      else if(accident&&end&&accident>end)warnings.push(label+': ngày tai nạn sau ngày hết hiệu lực ghi trên giấy tờ.');
    };
    const license=!!(data.gplxSo||data.gplxHang||data.gplxTu||data.gplxDen),inspection=!!(data.dkSo||data.dkTu||data.dkDen);
    check('GPLX','gplxTu','gplxDen',license,true);check('Đăng kiểm','dkTu','dkDen',inspection,true);
    check('Bảo hiểm bắt buộc','gcnBbTu','gcnBbDen',!!data.bhTndsbb,true);
    check('Bảo hiểm tự nguyện','gcnTnTu','gcnTnDen',!!(data.bhVcx||data.bhTndsTn||data.bhTndsHh),true);
    if(license)warnings.push('Hạng GPLX: đối chiếu với loại xe, tải trọng, số chỗ và quy định áp dụng; chưa thể tự xác nhận từ dữ liệu này.');
    if(accident&&(data.bhTndsbb||data.bhVcx||data.bhTndsTn||data.bhTndsHh))warnings.push('Bảo hiểm được đối chiếu theo ngày; cần kiểm tra thêm giờ hiệu lực và điều khoản trên hợp đồng.');
    for(const [key,label] of [['bienSo','Biển số'],['soKhung','Số khung'],['gplxSo','Số GPLX']]){
      const norm=x=>String(x||'').toUpperCase().replace(/[^A-Z0-9]/g,'');
      if(norm(n[key])&&norm(f[key])&&norm(n[key])!==norm(f[key]))warnings.push(label+': thông tin đọc được khác dữ liệu hiện có; đối chiếu giấy tờ.');
    }
    return warnings;
  }

  /* Đọc JSON trả về của mô hình OCR giấy tờ → các ô của thông báo (an toàn: bỏ mọi khoá lạ, cắt độ dài). */
  function ocrToNotice(raw){
    if(typeof raw!=='string')throw new Error('Kết quả OCR không hợp lệ.');
    const a=raw.indexOf('{'),b=raw.lastIndexOf('}');if(a<0||b<a)throw new Error('Kết quả OCR không có dữ liệu.');
    let d;try{d=JSON.parse(raw.slice(a,b+1));}catch(_){throw new Error('Kết quả OCR không đọc được.');}
    if(!d||typeof d!=='object'||Array.isArray(d))throw new Error('Kết quả OCR không hợp lệ.');
    const g=(o,k)=>{const x=o&&typeof o==='object'?o[k]:'';const t=str(x&&typeof x==='object'?x.value:x,120);return /^(null|undefined|n\/a|unknown|không rõ)$/i.test(t)?'':t;};
    /* Ngày: dd/mm/yyyy, d/m/yy, yyyy-mm-dd hoặc viết chữ "ngày 15 tháng 1 năm 2026" (dòng ngày cấp trên giấy kiểm định) */
    const date=t=>{t=String(t||'');let m=/(\d{4})[\/.\-](\d{1,2})[\/.\-](\d{1,2})(?!\d)/.exec(t);if(m)return pad(m[3])+'/'+pad(m[2])+'/'+m[1];
      m=/(\d{1,2})[\/.\-](\d{1,2})[\/.\-](\d{4}|\d{2})(?!\d)/.exec(t);if(m)return pad(m[1])+'/'+pad(m[2])+'/'+(m[3].length===2?'20'+m[3]:m[3]);
      m=/ng[aà]y\s*(\d{1,2})\s*th[aá]ng\s*(\d{1,2})\s*n[aă]m\s*(\d{4})/i.exec(t);return m?pad(m[1])+'/'+pad(m[2])+'/'+m[3]:'';};
    const type=['license','inspection','registration','insurance'].includes(d.type)?d.type:'other',L=d.license||{},I=d.inspection||{},R=d.registration||{},G=d.insurance||{},f={};
    if(type==='license'||g(L,'number')){f.gplxSo=g(L,'number').replace(/\s+/g,'');f.gplxHang=g(L,'class').toUpperCase();f.gplxTu=date(g(L,'validFrom'));f.gplxDen=date(g(L,'validTo'));f.laiXe=g(L,'name');}
    if(type==='inspection'||g(I,'number')){f.dkSo=g(I,'number');f.dkTu=date(g(I,'validFrom'));f.dkDen=date(g(I,'validTo'));
      f.bienSo=normPlate(g(I,'plate'));f.soKhung=g(I,'vin').replace(/\s+/g,'').toUpperCase();f.hieuLoai=g(I,'brand');f.tenXe=g(I,'model');
      f.soNguoi=g(I,'seats').replace(/[^0-9]/g,'');f.trongTai=g(I,'payload');}
    if(type==='registration'||g(R,'owner')){
      f.chuXe=f.chuXe||g(R,'owner');f.diaChi=g(R,'address');
      if(!f.bienSo)f.bienSo=normPlate(g(R,'plate'));if(!f.soKhung)f.soKhung=g(R,'vin').replace(/\s+/g,'').toUpperCase();
      if(!f.hieuLoai)f.hieuLoai=g(R,'brand');if(!f.tenXe)f.tenXe=g(R,'model');}
    if(type==='insurance'||g(G,'number')){
      const kind=/compuls|bat buoc|bắt buộc/i.test(String(G.kind||''))?'Bb':'Tn',dt=t=>{const m=/(?:(\d{1,2})\s*gi[oờ]\s*(\d{1,2})\s*ph[uú]t\s*)?(\d{1,2})[\/.\-](\d{1,2})[\/.\-](\d{4})/i.exec(t);return m?(m[1]?pad(m[1])+' giờ '+pad(m[2])+' phút ':'')+pad(m[3])+'/'+pad(m[4])+'/'+m[5]:'';};
      f['gcn'+kind+'So']=g(G,'number').replace(/\s+/g,'');f['gcn'+kind+'Tu']=dt(g(G,'validFrom'));f['gcn'+kind+'Den']=dt(g(G,'validTo'));
      f.chuXe=f.chuXe||g(G,'owner');f.diaChi=f.diaChi||g(G,'address');
      if(!f.bienSo)f.bienSo=normPlate(g(G,'plate'));if(!f.soKhung)f.soKhung=g(G,'vin').replace(/\s+/g,'').toUpperCase();
      if(!f.hieuLoai)f.hieuLoai=g(G,'brand');if(!f.tenXe)f.tenXe=g(G,'model');
      if(!f.soNguoi)f.soNguoi=g(G,'seats').replace(/[^0-9]/g,'');
      const pl=g(G,'payload').replace(/[^0-9.,]/g,'');if(!f.trongTai&&pl&&!/^0([.,]0+)?$/.test(pl))f.trongTai=g(G,'payload');
    }
    Object.keys(f).forEach(k=>{if(!f[k]||!(k in TEXT_KEYS))delete f[k];});
    return {type,fields:f};
  }

  /* ---------- bản in ---------- */
  function noticeHtml(n,opt){
    opt=opt||{};n=normalizeNotice(n);const W=!!opt.word;
    if(isVcxOnly(n))for(const k of VCX_ONLY_KEYS)if(!n[k])n[k]='Không';
    const E=esc,box=on=>W?'<span style="font-family:\'Segoe UI Symbol\',\'MS Gothic\',Arial">'+(on?'&#9745;':'&#9744;')+'</span>':(on?'&#9745;':'&#9744;'),dots=(v,w)=>v?E(v):'<span class="dt">'+'.'.repeat(w||24)+'</span>';
    const row=(l,v,w)=>'<span class="lb">'+l+'</span> '+dots(v,w);
    const vu=n.vuCount;
    const lines=String(n.phuLuc||'').split('\n').flatMap(t=>{const out=[];let s=t;while(s.length>96){let k=s.lastIndexOf(' ',96);if(k<40)k=96;out.push(s.slice(0,k));s=s.slice(k).trim();}out.push(s);return out;});
    while(lines.length<11)lines.push('');
    const rowsHtml=(arr)=>arr.map(t=>W?'<p class="ln" style="margin:0;height:20px;line-height:20px;border-bottom:1px dashed #333">'+(t?E(t):'&nbsp;')+'</p>':'<div class="ln">'+(t?E(t):'&nbsp;')+'</div>').join('');
    const two=(t)=>{const a=String(t||'').split('\n').flatMap(x=>x.match(/.{1,100}(\s|$)/g)||['']).map(x=>x.trim());while(a.length<2)a.push('');return rowsHtml(a);};
    return '<!doctype html><html lang="vi"><head><meta charset="utf-8"><title>'+E(opt.title||'Thông báo tai nạn và yêu cầu bồi thường')+'</title><style>'+(W?'body{font:10pt "Times New Roman",serif;color:#111}td{font-size:10pt;line-height:12pt;padding:1pt 4pt}p{margin:0}':'')+
      '@page{size:A4;margin:12mm}*{box-sizing:border-box}body{margin:0;padding:14px 20px;width:826px;font:13px/1.45 "Times New Roman",Times,serif;color:#111;background:#fff}'+
      '.head{display:flex;align-items:center;gap:14px;margin-bottom:6px}.head img{height:46px}.head h1{flex:1;margin:0;text-align:center;font-size:16px;color:#1f3a6b;font-weight:700}'+
      '.warn{margin:0 0 8px;text-align:center;font-size:10.5px;font-style:italic;font-weight:700;color:#1f3a6b}'+
      'table{width:100%;border-collapse:collapse}td{border:1px solid #222;padding:4px 6px;vertical-align:top}td.sec{background:#dce6f1;font-weight:700;color:#1f3a6b;text-transform:uppercase;font-size:12px}'+
      '.lb{color:#333}.dt{color:#666;letter-spacing:1px}.hd{font-weight:700;color:#1f3a6b;text-align:center;vertical-align:middle;width:84px}.ln{min-height:20px;border-bottom:1px dashed #333;padding:1px 2px}.ln:last-child{border-bottom:0}'+
      '.sign{display:flex;justify-content:space-between;margin:10px 18px 0;color:#1f3a6b;font-style:italic}.sign div{text-align:center;min-width:230px}.sign b{display:block;color:#111}'+
      '.pl{page-break-before:always;padding-top:14px}.pl h2{margin:0 0 12px;text-align:center;font-size:16px}.pl .box{border:1px solid #222;padding:0 6px}.pl .ln{min-height:24px;line-height:22px}'+
      '.foot{margin-top:18px;font-size:10.5px;color:#999;font-style:italic}</style></head><body>'+
      (W?'<table width="100%" border="0" cellspacing="0" cellpadding="0" style="border-collapse:collapse"><tr><td width="150" style="border:0;vertical-align:middle">'+(opt.logoUrl?'<img src="'+E(opt.logoUrl)+'" width="140" alt="TASCO Insurance">':'')+'</td><td style="border:0;vertical-align:middle;text-align:center"><p style="margin:0;text-align:center;font-size:15pt;font-weight:bold;color:#1f3a6b">THÔNG BÁO TAI NẠN VÀ YÊU CẦU BỒI THƯỜNG</p></td></tr></table>':'<div class="head">'+(opt.logoUrl?'<img src="'+E(opt.logoUrl)+'" alt="TASCO Insurance">':'')+'<h1>THÔNG BÁO TAI NẠN VÀ YÊU CẦU BỒI THƯỜNG</h1></div>')+
      '<p class="warn">( Lưu ý quan trọng: Người kê khai phải đọc và hiểu rõ những yêu cầu trước khi kê khai. Bảo hiểm Tasco có quyền từ chối hoặc giảm số tiền bồi thường nếu nội dung kê khai trên đây không đúng sự thật)</p>'+
      (W?'<table width="100%" border="1" cellspacing="0" cellpadding="2" bordercolor="#222222" style="border-collapse:collapse;border:1px solid #222">':'<table>')+
      '<tr><td class="sec" colspan="4"'+(W?' bgcolor="#dce6f1"':'')+'>Thông tin chủ xe (người được bảo hiểm)</td></tr>'+
      '<tr><td colspan="3">'+row('Tên Chủ xe:',n.chuXe)+'</td><td>'+row('SĐT:',n.sdtChuXe,10)+'</td></tr>'+
      '<tr><td colspan="3">'+row('Địa chỉ:',n.diaChi)+'</td><td>'+row('Email:',n.email,10)+'</td></tr>'+
      '<tr><td>'+row('Biển số xe/ Số khung:',[n.bienSo,n.soKhung].filter(Boolean).join(' / '),14)+'</td><td>'+row('Hiệu/loại xe:',n.hieuLoai,10)+'</td><td colspan="2">'+row('Tên xe:',n.tenXe,10)+'</td></tr>'+
      '<tr><td colspan="3">'+row('Họ tên lái xe:',n.laiXe)+'</td><td>'+row('SĐT:',n.sdtLaiXe,10)+'</td></tr>'+
      '<tr><td>'+row('GPLX số:',n.gplxSo,12)+'</td><td>'+row('Hạng:',n.gplxHang,5)+'</td><td colspan="2">'+row('Hiệu lực từ',n.gplxTu,8)+' '+row('đến',n.gplxDen,8)+'</td></tr>'+
      '<tr><td colspan="4"><span class="lb">Loại hình BH tham gia:</span> &nbsp; '+box(n.bhTndsbb)+' TNDSBB &nbsp; '+box(n.bhVcx)+' VCX &nbsp; '+box(n.bhTndsTn)+' TNDS TN &nbsp; '+box(n.bhTndsHh)+' TNDS với HH</td></tr>'+
      '<tr><td colspan="2">'+row('GCN BH bắt buộc số:',n.gcnBbSo,12)+'</td><td colspan="2">'+row('Hiệu lực từ:',n.gcnBbTu,8)+' '+row('đến:',n.gcnBbDen,8)+'</td></tr>'+
      '<tr><td colspan="2">'+row('GCN BH tự nguyện số:',n.gcnTnSo,12)+'</td><td colspan="2">'+row('Hiệu lực từ:',n.gcnTnTu,8)+' '+row('đến:',n.gcnTnDen,8)+'</td></tr>'+
      '<tr><td class="sec" colspan="4"'+(W?' bgcolor="#dce6f1"':'')+'>Thông tin tai nạn</td></tr>'+
      '<tr><td colspan="3">'+row('Ngày, giờ xảy ra tai nạn:',n.ngayGio,20)+'</td><td>'+row('Số người/ Trọng tải:',[n.soNguoi&&n.soNguoi+' người',n.trongTai&&n.trongTai+' tấn'].filter(Boolean).join(' / '),8)+'</td></tr>'+
      '<tr><td colspan="4">'+row('Địa điểm:',n.diaDiem,40)+'</td></tr>'+
      '<tr><td colspan="2">'+row('Đăng kiểm số:',n.dkSo,12)+'</td><td colspan="2">'+row('Hiệu lực từ',n.dkTu,8)+' '+row('đến',n.dkDen,8)+'</td></tr>'+
      '<tr><td class="hd"'+(W?' bgcolor="#f2f2f2" width="84"':'')+' rowspan="5">Diễn biến và Nguyên nhân:</td><td colspan="2">'+box(n.dbXuocSat)+' Va chạm xước sát khi lưu hành</td><td>'+box(vu==='mot')+' Một vụ &nbsp; '+box(vu==='hai')+' Hai vụ &nbsp; '+box(vu==='nhieu')+' Nhiều vụ: '+dots(vu==='nhieu'?n.vuNhieu:'',6)+'</td></tr>'+
      '<tr><td colspan="2">'+box(n.dbVatCoDinh)+' Va chạm với vật thể cố định</td><td>'+row('Tên vật thể:',n.vatThe,14)+'</td></tr>'+
      '<tr><td colspan="2">'+box(n.dbBaoNgay)+' Khi xảy ra báo ngay</td><td>'+row('Báo cho ai:',n.baoChoAi,14)+'</td></tr>'+
      '<tr><td colspan="3">'+box(n.dbKhongBaoNgay)+' Khi xảy ra Không báo ngay</td></tr>'+
      '<tr><td colspan="3"><span class="lb">Nguyên nhân khác: (Trường hợp va chạm với xe cơ giới khác/tổn thất lớn phức tạp, BH Tasco đề nghị quý khách hàng kê khai diễn biến tại phụ lục tại mặt bên)</span><br>'+E(n.nguyenNhanKhac)+'</td></tr>'+
      '<tr><td colspan="4"><b>Cơ quan Công an giải quyết:</b> '+E(n.congAn)+'</td></tr>'+
      '<tr><td class="sec" colspan="4"'+(W?' bgcolor="#dce6f1"':'')+'>Thông tin tổn thất trong vụ tai nạn</td></tr>'+
      '<tr><td class="hd"'+(W?' bgcolor="#f2f2f2" width="84"':'')+'>Thiệt hại VCX</td><td colspan="3">'+two(n.tonVcx)+'</td></tr>'+
      '<tr><td class="hd"'+(W?' bgcolor="#f2f2f2" width="84"':'')+'>Thiệt hại Hàng hóa</td><td colspan="3">'+two(n.tonHangHoa)+'</td></tr>'+
      '<tr><td colspan="4">'+row('Loại HH vận chuyển trên xe lúc tai nạn:',n.loaiHh,30)+'</td></tr>'+
      '<tr><td class="hd"'+(W?' bgcolor="#f2f2f2" width="84"':'')+' rowspan="2">Thiệt hại về TS bên thứ 3</td><td colspan="3">'+row('Loại tài sản thiệt hại:',n.tsLoai,30)+'</td></tr>'+
      '<tr><td colspan="2">'+row('Cơ quan giải quyết:',n.tsCoQuan,16)+'</td><td>'+row('Người liên hệ',n.tsLienHe,10)+'</td></tr>'+
      '<tr><td class="hd"'+(W?' bgcolor="#f2f2f2" width="84"':'')+' rowspan="2">Thiệt hại về người</td><td colspan="3">'+row('Số người tử vong:',n.nguoiTuVong,6)+'</td></tr>'+
      '<tr><td colspan="3">'+row('Số người bị thương:',n.nguoiBiThuong,6)+'</td></tr>'+
      '<tr><td class="sec" colspan="4"'+(W?' bgcolor="#dce6f1"':'')+'>Đề xuất khác của chủ xe (Nơi sửa chữa, Người thụ hưởng ....)</td></tr>'+
      '<tr><td colspan="4">'+two(n.deXuat)+'</td></tr></table>'+
      '<p style="margin:10px 0 2px;color:#1f3a6b">Tôi xin cam đoan những thông tin kê khai trên đây là đúng sự thật và theo sự hiểu biết của tôi.</p>'+
      '<p style="margin:2px 0;color:#1f3a6b">Yêu cầu TIC bồi thường theo quy định</p><p style="margin:2px 0;color:#1f3a6b">Nếu có gì sai, tôi xin hoàn toàn chịu trách nhiệm.</p>'+
      (W?'<table width="100%" border="0" cellspacing="0" cellpadding="0" style="margin-top:10px"><tr><td align="center" style="border:0;text-align:center;font-style:italic;color:#1f3a6b">Ngày..............tháng..............năm 20...<br><b style="color:#111">Người khai</b><br>(Ký, ghi rõ họ tên)</td><td align="center" style="border:0;text-align:center;font-style:italic;color:#1f3a6b">'+(n.ngayKy?E(n.ngayKy):'Ngày..............tháng..............năm 20...')+'<br><b style="color:#111">Chủ xe</b><br>(Ký tên, đóng dấu)</td></tr></table>':'<div class="sign"><div>Ngày..............tháng..............năm 20...<b>Người khai</b>(Ký, ghi rõ họ tên)</div><div>'+(n.ngayKy?E(n.ngayKy):'Ngày..............tháng..............năm 20...')+'<b>Chủ xe</b>(Ký tên, đóng dấu)</div></div>')+
      (W?'<p style="margin:0;page-break-before:always">&nbsp;</p><p style="margin:0 0 12px;text-align:center;font-size:15pt;font-weight:bold">PHỤ LỤC KÊ KHAI VỤ TAI NẠN</p>'+rowsHtml(lines)+'<p style="margin:14px 0 0;text-align:right;font-style:italic;color:#1f3a6b">Ngày..............tháng..............năm 20...</p><p style="margin:0;text-align:right"><b>Chủ xe</b></p><p style="margin:0;text-align:right;font-style:italic">(Ký tên, đóng dấu)</p>':'<div class="pl"><h2>PHỤ LỤC KÊ KHAI VỤ TAI NẠN</h2><div class="box">'+rowsHtml(lines)+'</div>'+
      '<div class="sign" style="justify-content:flex-end"><div>Ngày..............tháng..............năm 20...<b>Chủ xe</b>(Ký tên, đóng dấu)</div></div></div>')+
      '<div class="foot">Quy trình giám định bồi thường bảo hiểm xe cơ giới – '+CODE+'</div></body></html>';
  }
  return {CODE,LIM,TEXT_KEYS,BOOL_KEYS,OCR_LABEL,OCR_ORDER,parseLossInfo,missingOf,isUsable,toClaim,normalizeVtt,noticeDefaults,normalizeNotice,isVcxOnly,VCX_ONLY_KEYS,applyOcr,ocrToNotice,documentWarnings,noticeHtml,normPlate};
});
