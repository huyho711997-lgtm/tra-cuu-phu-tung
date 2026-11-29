/* Biên bản thỏa thuận bồi thường thiệt hại: điền dữ liệu vào đúng file mẫu .docx (assets/BM.Thoa-thuan-boi-thuong.docx).
   Ô để trống giữ nguyên dòng chấm "......" để điền tay. Dùng chung trong trình duyệt và node (kiểm thử). */
(function(root,factory){
  const api=factory();
  if(typeof module==='object'&&module.exports)module.exports=api;else root.TascoSettleDocx=api;
})(typeof window!=='undefined'?window:globalThis,function(){
  const NS='http://schemas.openxmlformats.org/wordprocessingml/2006/main';
  const dots=n=>'.'.repeat(n);
  /* số tiền → chữ tiếng Việt: 5000000 → "Năm triệu đồng chẵn" */
  const D=['không','một','hai','ba','bốn','năm','sáu','bảy','tám','chín'];
  const UNITS=['','nghìn','triệu','tỷ','nghìn tỷ','triệu tỷ'];
  function grp(n,full){
    const h=Math.floor(n/100),t=Math.floor(n/10)%10,u=n%10,out=[];
    if(h>0||full)out.push(D[h]+' trăm');
    if(t>1){out.push(D[t]+' mươi');if(u===1)out.push('mốt');else if(u===4)out.push('tư');else if(u===5)out.push('lăm');else if(u>0)out.push(D[u]);}
    else if(t===1){out.push('mười');if(u===5)out.push('lăm');else if(u>0)out.push(D[u]);}
    else if(u>0){if(h>0||full)out.push('lẻ');out.push(D[u]);}
    return out.join(' ');
  }
  function moneyWords(v){
    const s=String(v==null?'':v).replace(/\D/g,'').replace(/^0+(?=\d)/,'');
    if(!s||s.length>15)return '';
    if(/^0+$/.test(s))return 'Không đồng';
    const parts=[];let i=0,rest=s;
    while(rest.length){const g=parseInt(rest.slice(-3),10);rest=rest.slice(0,-3);parts.push(g);i++;}
    const out=[];
    for(let k=parts.length-1;k>=0;k--){
      const g=parts[k];if(!g)continue;
      const full=k<parts.length-1;
      out.push(grp(g,full)+(UNITS[k]?' '+UNITS[k]:''));
    }
    const text=out.join(' ').replace(/\s+/g,' ').trim();
    return text.charAt(0).toLocaleUpperCase('vi-VN')+text.slice(1)+' đồng chẵn';
  }
  const fmtMoney=v=>{const s=String(v==null?'':v).replace(/\D/g,'').replace(/^0+(?=\d)/,'');return s.replace(/\B(?=(\d{3})+(?!\d))/g,'.');};

  function fillSettleXml(xml,n,Parser,Serializer){
    const doc=new Parser().parseFromString(xml,'application/xml');
    const body=doc.getElementsByTagNameNS(NS,'body')[0];
    const kids=(p,name)=>Array.from(p.childNodes).filter(c=>c.nodeType===1&&c.localName===name);
    const first=(p,name)=>kids(p,name)[0]||null;
    const P=kids(body,'p');
    const v=k=>String(n&&n[k]!=null?n[k]:'').replace(/\s+/g,' ').trim();
    const val=(k,len)=>v(k)||dots(len);
    const el=(name,attrs)=>{const e=doc.createElementNS(NS,'w:'+name);for(const a in attrs||{})e.setAttributeNS(NS,'w:'+a,attrs[a]);return e;};
    const rpr=st=>{const r=el('rPr');if(/b/.test(st))r.appendChild(el('b'));if(/i/.test(st))r.appendChild(el('i'));return r;};
    const run=(t,st)=>{const r=el('r');if(t==='\n'){r.appendChild(el('br'));return r;}r.appendChild(rpr(st||''));const x=el('t');x.setAttributeNS('http://www.w3.org/XML/1998/namespace','xml:space','preserve');x.textContent=t;r.appendChild(x);return r;};
    const set=(p,segs)=>{Array.from(p.childNodes).forEach(c=>{if(!(c.nodeType===1&&c.localName==='pPr'))p.removeChild(c);});segs.forEach(([t,st])=>p.appendChild(run(t,st)));};
    const box=on=>on?'☑':'☐';
    const dateTxt=()=>{const d=v('ttNgay');return d?d:'....../....../202....';};
    const timeTxt=()=>{const t=v('ttGio');if(!t)return '...... giờ ......';const m=t.match(/^(\d{1,2}):(\d{2})$/);return m?m[1]+' giờ '+m[2]+' phút':t;};
    set(P[4],[['Hôm nay, lúc '+timeTxt()+(v('ttGio')?'':' phút')+', ngày '+dateTxt()+', tại: '+val('ttDiaDiem',70)]]);
    const side=(h,pre,plate,name,phone,cccd,addr)=>{
      set(P[h],[[pre,'b'],[val(plate,50)]]);
      set(P[h+1],[['- Họ và tên: '+val(name,50)+'   Số điện thoại: '+val(phone,30)]]);
      set(P[h+2],[['- Số CCCD: '+val(cccd,30)+'   Địa chỉ (hoặc theo ảnh CCCD): '+val(addr,40)]]);
    };
    side(5,'1. BÊN NHẬN BỒI THƯỜNG (BÊN A) – Chủ/Lái xe biển số: ','ttABienSo','ttATen','ttASdt','ttACccd','ttADiaChi');
    side(8,'2. BÊN BỒI THƯỜNG (BÊN B) – Chủ/Lái xe biển số: ','ttBBienSo','ttBTen','ttBSdt','ttBCccd','ttBDiaChi');
    set(P[11],[['3. NGƯỜI LÀM CHỨNG (nếu có): ','b'],['Họ và tên: '+val('ttLamChung',40)+'   SĐT: '+val('ttLamChungLh',22)],['\n'],['- Số CCCD: '+val('ttCCccd',30)+'   Địa chỉ (hoặc theo ảnh CCCD): '+val('ttCDiaChi',40)]]);
    (Array.isArray(n&&n.ttRelated)?n.ttRelated:[]).forEach((person,i)=>{
      if(!person||typeof person!=='object')return;
      const read=k=>String(person[k]||'').replace(/\s+/g,' ').trim(),parts=[read('name'),read('role'),read('plate'),read('phone'),read('idNumber'),read('address')];
      if(!parts.some(Boolean))return;
      const p=P[11].cloneNode(true),items=[['BÊN LIÊN QUAN '+(i+1)+': ','b'],['Họ và tên: '+(parts[0]||dots(25))+'   Vai trò: '+(parts[1]||dots(20))],['\n'],['Biển số: '+(parts[2]||dots(15))+'   SĐT: '+(parts[3]||dots(15))],['\n'],['CCCD: '+(parts[4]||dots(20))+'   Địa chỉ: '+(parts[5]||dots(25))],['\n'],['Ký, ghi rõ họ tên: '+dots(30)]];
      set(p,items);body.insertBefore(p,P[12]);
    });
    set(P[13],[['1. Sự việc: ','b'],['Vào lúc '+timeTxt()+(v('ttGio')?'':' phút')+' ngày '+dateTxt()+', tại '+val('ttDiaDiem',70)+' đã xảy ra va chạm giao thông giữa hai phương tiện nêu trên làm hư hỏng xe của Bên A. Nguyên nhân/lỗi va chạm do: '+val('ttNguyenNhan',90)]]);
    /* Xác định lỗi + phương án thỏa thuận: thêm 2 đoạn ngay sau "1. Sự việc" (nhân bản định dạng của đoạn đó). */
    {const mk=segs=>{const c=P[13].cloneNode(true);set(c,segs);body.insertBefore(c,P[14]);};
      const LI={a:'Lỗi thuộc về Bên A',b:'Lỗi thuộc về Bên B',ca:'Cả hai bên cùng có lỗi',kxd:'Chưa xác định được lỗi'},PA={b:'Bên B bồi thường cho Bên A',chia:'Hai bên chia tỷ lệ chịu trách nhiệm',tuchiu:'Mỗi bên tự chịu thiệt hại của mình',tamung:'Bên B tạm ứng cho Bên A, sau đó quyết toán theo báo giá sửa chữa tại gara do Bên A chỉ định'};
      const line=(head,pick,txt,dots)=>{const parts=[pick,String(txt||'').trim()].filter(Boolean).map(x=>/[.!?…]$/.test(x)?x:x+'.');return [[head,'b'],[parts.length?parts.join(' '):dots]];};
      mk(line('- Xác định lỗi: ',LI[v('ttLoiDo')],v('ttLoiMoTa'),'.'.repeat(70)));
      mk(line('- Phương án thỏa thuận: ',PA[v('ttPhuongAn')],v('ttPhuongAnCt'),'.'.repeat(70)));}
    const money=fmtMoney(v('ttSoTien')),words=v('ttBangChu')||(money?moneyWords(money):''),tam=v('ttPhuongAn')==='tamung';
    if(tam)set(P[14],[['2. Mức bồi thường & Thanh toán: ','b'],['Hai bên thống nhất Bên B tạm ứng cho Bên A một khoản tiền để sửa chữa, khắc phục thiệt hại; khoản tạm ứng sẽ được quyết toán theo báo giá sửa chữa chính thức tại gara do Bên A chỉ định, cụ thể như sau:']]);
    set(P[15],[[tam?'- Số tiền tạm ứng: ':'- Số tiền: ','b'],[(money||dots(30))+' đồng '],['(Bằng chữ: '+(words||dots(70))+').','i']]);
    {const HT={tm:'Tiền mặt',ck:'Chuyển khoản'}[v('ttHinhThuc')],paid=!!(n&&n.ttDaTra);
      set(P[16],[['- Hình thức giao nhận: ','b'],[(HT||dots(25))+'.'],['  Tình trạng: ','b'],[paid?(tam?'Hai bên xác nhận đã giao và nhận đủ số tiền tạm ứng nêu trên.':'Hai bên xác nhận đã giao và nhận đủ 100% số tiền trên.'):dots(45)+'.']]);}
    if(tam){
      const add=segs=>{const c=P[16].cloneNode(true);set(c,segs);body.insertBefore(c,P[17]);};
      const D=settleDiff(n),quote=fmtMoney(v('ttBaoGia')),df=D.diff==null?'':fmtMoney(String(D.diff));
      add([['- Gara báo giá: ','b'],['Bên A đưa xe đến gara do Bên A chỉ định: '+val('ttGara',60)+' để lập báo giá sửa chữa chính thức.']]);
      add([['- Nguyên tắc quyết toán: ','b'],['Nếu báo giá cao hơn số tiền tạm ứng thì Bên B tiếp tục chi trả phần còn thiếu cho Bên A; nếu báo giá thấp hơn thì Bên A hoàn lại phần chênh lệch cho Bên B.']]);
      add([['- Kết quả quyết toán: ','b'],[(quote?'Báo giá '+quote+' đồng; ':'Báo giá '+dots(20)+' đồng; ')+(D.dir==='thieu'?'tiền tạm ứng còn thiếu '+df+' đồng, Bên B chi trả thêm cho Bên A.':D.dir==='thua'?'tiền tạm ứng dư '+df+' đồng, Bên A hoàn lại cho Bên B.':D.dir==='bang'?'báo giá bằng số tiền tạm ứng, không phát sinh chênh lệch.':'chênh lệch '+dots(20)+' đồng, bên '+dots(10)+' chi trả/hoàn lại cho bên '+dots(10)+'.')]]);
      /* Điều 3: nghĩa vụ chỉ chấm dứt sau khi quyết toán xong. */
      for(const t of P[17].getElementsByTagName('w:t')){if(t.textContent.includes('số tiền nêu tại Mục 2')){t.textContent=t.textContent.replace('số tiền nêu tại Mục 2','số tiền nêu tại Mục 2 (kể cả phần chênh lệch sau khi quyết toán theo báo giá, nếu có)');break;}}
    }
    return new Serializer().serializeToString(doc);
  }
  /* Quyết toán tạm ứng: so báo giá gara với số tiền tạm ứng. thieu = báo giá cao hơn tạm ứng (Bên B chi thêm), thua = tạm ứng dư (Bên A hoàn lại Bên B). */
  function settleDiff(n){
    const num=x=>{const d=String(x||'').replace(/\D/g,'');return d?Number(d):null;};
    const adv=num(n&&n.ttSoTien),quote=num(n&&n.ttBaoGia);
    if(adv==null||quote==null)return {adv,quote,diff:null,dir:null};
    const diff=quote-adv;return {adv,quote,diff:Math.abs(diff),dir:diff>0?'thieu':diff<0?'thua':'bang'};
  }
  async function build(notice,opt){
    opt=opt||{};
    const Z=opt.JSZip||(typeof window!=='undefined'?window.JSZip:null);if(typeof Z!=='function')throw new Error('Chưa có bộ nén ZIP.');
    const res=await fetch(opt.templateUrl||'assets/BM.Thoa-thuan-boi-thuong.docx',{cache:'no-cache'});if(!res.ok)throw new Error('Không tải được tệp mẫu ('+res.status+').');
    const zip=await Z.loadAsync(await res.arrayBuffer());
    const xml=await zip.file('word/document.xml').async('string');
    zip.file('word/document.xml',fillSettleXml(xml,notice,DOMParser,XMLSerializer));
    return zip.generateAsync({type:'blob',mimeType:'application/vnd.openxmlformats-officedocument.wordprocessingml.document',compression:'DEFLATE'});
  }
  return {fillSettleXml,build,moneyWords,fmtMoney,settleDiff};
});
