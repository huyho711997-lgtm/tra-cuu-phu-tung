/* Xuất "Thông báo tai nạn và yêu cầu bồi thường" thành .docx THẬT, đi từ chính tệp mẫu BM.Tasco.XCG.01.03.docx:
 * giữ nguyên bố cục, logo, khung, chân trang của mẫu; chỉ điền dữ liệu vào đúng ô.
 * fillNoticeXml() chỉ dùng DOM chuẩn nên kiểm thử được bằng node (tests/scene-notice-docx.test.cjs). */
(function(root,factory){
  const api=factory();
  if(typeof module==='object'&&module.exports)module.exports=api;
  else root.TascoNoticeDocx=api;
})(typeof window!=='undefined'?window:globalThis,function(){
  'use strict';
  const NS='http://schemas.openxmlformats.org/wordprocessingml/2006/main';
  const NBSP=' ',CHECK='',BOX='';
  const kids=(el,name)=>Array.from(el.childNodes).filter(n=>n.nodeType===1&&n.localName===name);
  const first=(el,name)=>kids(el,name)[0]||null;
  const textOf=p=>Array.from(p.getElementsByTagNameNS(NS,'t')).map(t=>t.textContent).join('');
  const blank=s=>!String(s||'').replace(/[\s ]/g,'');

  function fillNoticeXml(xml,n,Parser,Serializer){
    const doc=new Parser().parseFromString(xml,'application/xml'),body=doc.getElementsByTagNameNS(NS,'body')[0];
    const tbls=kids(body,'tbl'),T=tbls[0],A=tbls[1];
    const el=(name,attrs)=>{const e=doc.createElementNS(NS,'w:'+name);for(const k in attrs||{})e.setAttributeNS(NS,'w:'+k,attrs[k]);return e;};
    const rows=t=>kids(t,'tr'),cells=tr=>kids(tr,'tc'),C=(r,c)=>cells(rows(T)[r])[c];
    /* kiểu chữ cho giá trị: bê rPr của chữ nhãn, bỏ đậm, đổi màu đen để phân biệt với nhãn xanh của mẫu */
    const valRPr=p=>{
      let src=null;for(const r of kids(p,'r')){const f=first(r,'rPr')&&first(first(r,'rPr'),'rFonts');const t=textOf(r);if(!blank(t)&&!(f&&/Wingdings/i.test(f.getAttributeNS(NS,'ascii')||''))){src=first(r,'rPr');break;}}
      if(!src){const pp=first(p,'pPr');src=pp&&first(pp,'rPr');}
      const rp=src?src.cloneNode(true):el('rPr');
      for(const nm of ['b','bCs','i','iCs','u'])kids(rp,nm).forEach(x=>rp.removeChild(x));
      let col=first(rp,'color');if(!col){col=el('color');rp.appendChild(col);}col.setAttributeNS(NS,'w:val','000000');for(const t of ['themeColor','themeShade','themeTint'])col.removeAttributeNS(NS,t);
      /* ô trống của mẫu không khai báo phông → Word dùng phông mặc định khác nhãn; ép Times New Roman 9pt như nhãn */
      let f=first(rp,'rFonts');if(!f){f=el('rFonts');rp.insertBefore(f,rp.firstChild);}
      for(const a of ['ascii','hAnsi','cs','eastAsia'])f.setAttributeNS(NS,'w:'+a,'Times New Roman');
      if(!first(rp,'sz')){const z=el('sz',{val:'18'}),zc=el('szCs',{val:'18'});rp.appendChild(z);rp.appendChild(zc);}
      return rp;
    };
    const run=(text,rPr)=>{const r=el('r');if(rPr)r.appendChild(rPr.cloneNode(true));const t=el('t');t.setAttributeNS('http://www.w3.org/XML/1998/namespace','xml:space','preserve');t.textContent=text;r.appendChild(t);return r;};
    const addValue=(p,v)=>{v=String(v==null?'':v).trim();if(!v)return;const last=textOf(p);p.appendChild(run((/[\s ]$/.test(last)?'':' ')+v,valRPr(p)));};
    /* thay toàn bộ nội dung đoạn bằng các đoạn chữ [text, 'label'|'value'] */
    const rewrite=(p,segs)=>{
      const lab=(()=>{for(const r of kids(p,'r')){const rp=first(r,'rPr');if(rp&&!blank(textOf(r)))return rp.cloneNode(true);}const pp=first(p,'pPr');return pp&&first(pp,'rPr')?first(pp,'rPr').cloneNode(true):el('rPr');})();
      const vr=valRPr(p);
      Array.from(p.childNodes).forEach(c=>{if(!(c.nodeType===1&&c.localName==='pPr'))p.removeChild(c);});
      segs.forEach(([t,k])=>{
        if(k==='box'){const rp=lab.cloneNode(true);let f=first(rp,'rFonts');if(!f){f=el('rFonts');rp.insertBefore(f,rp.firstChild);}for(const a of ['ascii','hAnsi','cs','eastAsia'])f.setAttributeNS(NS,'w:'+a,'Segoe UI Symbol');p.appendChild(run(t,rp));}
        else p.appendChild(run(t,k==='value'?vr:lab));
      });
    };
    const P0=tc=>kids(tc,'p')[0];
    /* ô giá trị riêng (ô trống nbsp): ghi giá trị vào đoạn đầu */
    const setCell=(tc,v)=>{
      const ps=kids(tc,'p');ps.slice(1).forEach(p=>tc.removeChild(p));const p=ps[0];
      const rp=valRPr(p);Array.from(p.childNodes).forEach(c=>{if(!(c.nodeType===1&&c.localName==='pPr'))p.removeChild(c);});
      p.appendChild(run(String(v==null?'':v).trim()||NBSP,rp));
    };
    /* gộp các ô từ vị trí from đến hết hàng thành một ô */
    const mergeRow=(tr,from)=>{
      const cs=cells(tr).slice(from||0);if(cs.length<2)return cs[0];
      let span=0,w=0;for(const c of cs){const pr=first(c,'tcPr'),gs=pr&&first(pr,'gridSpan'),tw=pr&&first(pr,'tcW');span+=gs?+gs.getAttributeNS(NS,'val'):1;w+=tw?+tw.getAttributeNS(NS,'w'):0;}
      const f=cs[0],pr=first(f,'tcPr');let gs=first(pr,'gridSpan');
      if(!gs){gs=el('gridSpan');const tw=first(pr,'tcW');pr.insertBefore(gs,tw?tw.nextSibling:pr.firstChild);}
      gs.setAttributeNS(NS,'w:val',String(span));const tw=first(pr,'tcW');if(tw&&w)tw.setAttributeNS(NS,'w:w',String(w));
      cs.slice(1).forEach(c=>c.parentNode.removeChild(c));return f;
    };
    const wrap=(text,width)=>{
      const out=[];for(const para of String(text||'').replace(/\r/g,'').split('\n')){
        let s=para.trim();if(!s){out.push('');continue;}
        while(s.length>width){let k=s.lastIndexOf(' ',width);if(k<width*0.5)k=width;out.push(s.slice(0,k).trim());s=s.slice(k).trim();}
        out.push(s);
      }
      return out;
    };
    /* nhiều dòng vào 2 ô có sẵn (ô thứ hai nhận các dòng còn lại, thêm đoạn khi cần) */
    const putLines=(tcA,tcB,lines)=>{
      if(!lines.length)return;
      setCell(tcA,lines[0]);if(!tcB)return;
      setCell(tcB,lines[1]||'');const p0=P0(tcB);
      lines.slice(2).forEach(l=>{const p=p0.cloneNode(true);const t=p.getElementsByTagNameNS(NS,'t')[0];if(t)t.textContent=l;p0.parentNode.appendChild(p);});
    };
    const setBox=(tc,idx,on)=>{
      let i=0;for(const t of Array.from(tc.getElementsByTagNameNS(NS,'t'))){
        if(t.textContent===BOX){if(i===idx){if(on)t.textContent=CHECK;}i++;}
      }
    };
    const lastRun=p=>{const rs=kids(p,'r');return rs[rs.length-1];};
    const setLastText=(p,txt)=>{const r=lastRun(p);if(r){const t=r.getElementsByTagNameNS(NS,'t')[0];if(t)t.textContent=txt;}};
    const only=(n.bhVcx&&!n.bhTndsbb&&!n.bhTndsTn&&!n.bhTndsHh);
    const v=k=>{const x=String(n[k]==null?'':n[k]).trim();return x||(only&&['tonHangHoa','loaiHh','tsLoai','tsCoQuan','tsLienHe','nguoiTuVong','nguoiBiThuong'].includes(k)?'Không':'');};

    /* --- Thông tin chủ xe --- */
    addValue(P0(C(1,0)),v('chuXe'));addValue(P0(C(1,1)),v('sdtChuXe'));
    addValue(P0(C(2,0)),v('diaChi'));addValue(P0(C(2,1)),v('email'));
    addValue(P0(C(3,0)),[v('bienSo'),v('soKhung')].filter(Boolean).join(' / '));addValue(P0(C(3,1)),v('hieuLoai'));addValue(P0(C(3,3)),v('tenXe'));
    addValue(P0(C(4,0)),v('laiXe'));addValue(P0(C(4,1)),v('sdtLaiXe'));
    addValue(P0(C(5,0)),v('gplxSo'));addValue(P0(C(5,1)),v('gplxHang'));
    if(v('gplxTu')||v('gplxDen'))rewrite(P0(C(5,2)),[['Hiệu lực từ ','label'],[v('gplxTu')||'……………','value'],[' đến ','label'],[v('gplxDen')||'……………','value']]);
    /* loại hình bảo hiểm */
    {const p=P0(C(6,1)),bx=on=>on?'☑':'□';
      rewrite(p,[[bx(n.bhTndsbb),'box'],['   TNDSBB                  ','label'],[bx(n.bhVcx),'box'],[' VCX                 ','label'],[bx(n.bhTndsTn),'box'],['  TNDS TN            ','label'],[bx(n.bhTndsHh),'box'],[' TNDS với HH','label']]);}
    /* GCN */
    /* ô hẹp: "14 giờ 00 phút 19/12/2025" → "14:00 19/12/2025" (gọn, 1 dòng) và chữ nhỏ 8pt */
    const cpt=x=>{x=String(x==null?'':x).trim();const m=x.match(/^(\d{1,2})\s*giờ\s*(\d{1,2})\s*phút\s*(?:ngày\s*)?(.+)$/i);return m?m[1].padStart(2,'0')+':'+m[2].padStart(2,'0')+' '+m[3]:x;};
    const small=tc=>{tc&&kids(tc,'p').forEach(p=>kids(p,'r').forEach(r=>{const rp=first(r,'rPr');if(!rp)return;for(const nm of ['sz','szCs']){const z=first(rp,nm);if(z)z.setAttributeNS(NS,'w:val','16');}}));};
    setCell(C(7,1),v('gcnBbSo'));setCell(C(7,3),cpt(v('gcnBbTu')));small(C(7,3));
    mergeRow(rows(T)[7],5);setCell(C(7,5),cpt(v('gcnBbDen')));small(C(7,5));
    addValue(P0(C(8,0)),v('gcnTnSo'));setCell(C(8,2),cpt(v('gcnTnTu')));small(C(8,2));addValue(P0(C(8,3)),cpt(v('gcnTnDen')));
    /* --- Thông tin tai nạn --- */
    addValue(P0(C(10,0)),v('ngayGio'));
    rewrite(P0(C(10,1)),[['Số người/ Trọng tải: ','label'],[v('soNguoi')||'…...','value'],[' Người/ ','label'],[v('trongTai')||'…..........','value'],[' Tấn','label']]);
    addValue(P0(C(11,0)),v('diaDiem'));addValue(P0(C(12,0)),v('dkSo'));
    if(v('dkTu')||v('dkDen'))rewrite(P0(C(12,1)),[['Hiệu lực từ ','label'],[v('dkTu')||'……………','value'],[' đến ','label'],[v('dkDen')||'……………','value']]);
    setBox(C(13,1),0,n.dbXuocSat);
    setBox(C(13,2),0,n.vuCount==='mot');setBox(C(13,2),1,n.vuCount==='hai');setBox(C(13,2),2,n.vuCount==='nhieu');
    if(n.vuCount==='nhieu'&&v('vuNhieu'))setLastText(P0(C(13,2)),': '+v('vuNhieu'));
    setBox(C(14,1),0,n.dbVatCoDinh);if(v('vatThe'))setLastText(P0(C(14,2)),' thể: '+v('vatThe'));
    setBox(C(15,1),0,n.dbBaoNgay);if(v('baoChoAi'))setLastText(P0(C(15,2)),' ai: '+v('baoChoAi'));
    setBox(C(16,1),0,n.dbKhongBaoNgay);
    addValue(kids(C(17,1),'p').slice(-1)[0],v('nguyenNhanKhac'));
    addValue(P0(C(18,0)),v('congAn'));
    /* --- Thông tin tổn thất --- */
    {const r20=rows(T)[20],r21=rows(T)[21],a=mergeRow(r20,1),b=mergeRow(r21,1);putLines(a,b,wrap(v('tonVcx'),95));}
    {const r22=rows(T)[22],r23=rows(T)[23],a=mergeRow(r22,1),b=mergeRow(r23,1);putLines(a,b,wrap(v('tonHangHoa'),95));}
    addValue(P0(C(24,0)),v('loaiHh'));
    {const tr=rows(T)[25],c=mergeRow(tr,2);setCell(c,v('tsLoai'));}
    {const tr=rows(T)[26];setCell(cells(tr)[2],v('tsCoQuan'));mergeRow(tr,4);setCell(cells(tr)[4],v('tsLienHe'));}
    {const tr=rows(T)[27],c=mergeRow(tr,2);setCell(c,v('nguoiTuVong'));}
    {const tr=rows(T)[28],c=mergeRow(tr,2);setCell(c,v('nguoiBiThuong'));}
    /* đề xuất khác: 2 dòng của mẫu, dư thì xuống dòng thêm trong ô thứ hai */
    {const l=wrap(v('deXuat'),100);const a=C(30,0),r31=rows(T)[31],b=mergeRow(r31,0);putLines(a,b,l);}
    /* --- Phụ lục --- */
    /* gợi ý ngắt trang cũ của Word (lastRenderedPageBreak) làm trình xem trước ngắt trang hai lần → bỏ hết */
    Array.from(doc.getElementsByTagNameNS(NS,'lastRenderedPageBreak')).forEach(n=>n.parentNode.removeChild(n));
    /* tiêu đề "PHỤ LỤC" không được mồ côi cuối trang 1: ép sang trang mới cùng bảng */
    {let n=A.previousSibling;while(n){if(n.nodeType===1&&n.localName==='p'&&/PHỤ\s*LỤC/i.test(textOf(n))){let pp=first(n,'pPr');if(!pp){pp=el('pPr');n.insertBefore(pp,n.firstChild);}
          if(!first(pp,'pageBreakBefore')){const pb=el('pageBreakBefore');const ps=first(pp,'pStyle');pp.insertBefore(pb,ps?ps.nextSibling:pp.firstChild);}
          if(!first(pp,'keepNext')){const k=el('keepNext');const ps=first(pp,'pStyle');pp.insertBefore(k,ps?ps.nextSibling:pp.firstChild);}
          break;}n=n.previousSibling;}}
    {const lines=wrap(v('phuLuc'),96),trs=rows(A);
      while(trs.length<lines.length){const nr=trs[trs.length-1].cloneNode(true);trs[trs.length-1].parentNode.appendChild(nr);trs.push(nr);}
      /* bỏ các dòng trống thừa (giữ tối thiểu 1 dòng) */
      /* để trống → giữ nguyên các dòng kẻ của mẫu cho người khai viết tay */
      const keep=String(v('phuLuc')||'').trim()?Math.max(1,lines.length):trs.length;
      trs.forEach((tr,i)=>{if(i>=keep){tr.parentNode.removeChild(tr);return;}const c=mergeRow(tr,0);setCell(c,lines[i]||'');});
      /* chữ ký cuối phụ lục: thay các đoạn "Ngày… Chủ xe" của mẫu bằng bảng 2 cột Người khai | Chủ xe, có chỗ ký */
      {const tail=[];let n=A.nextSibling;while(n&&!(n.nodeType===1&&n.localName==='sectPr')){if(n.nodeType===1&&n.localName==='p')tail.push(n);n=n.nextSibling;}
        const body=A.parentNode,ref=tail.length?tail[0]:null;
        const rp=(b,i,sz)=>{const r=el('rPr');if(b)r.appendChild(el('b'));if(i)r.appendChild(el('i'));r.appendChild(el('color',{val:'002060'}));r.appendChild(el('sz',{val:String(sz)}));r.appendChild(el('szCs',{val:String(sz)}));return r;};
        const cellOf=lines=>{const tc=el('tc');const pr=el('tcPr');pr.appendChild(el('tcW',{w:'4900',type:'dxa'}));tc.appendChild(pr);
          lines.forEach(([t,b,i,sz])=>{const p=el('p');const pp=el('pPr');pp.appendChild(el('jc',{val:'center'}));p.appendChild(pp);if(t)p.appendChild(run(t,rp(b,i,sz)));tc.appendChild(p);});return tc;};
        const tbl=el('tbl');const tp=el('tblPr');tp.appendChild(el('tblW',{w:'9800',type:'dxa'}));const bd=el('tblBorders');for(const k of ['top','left','bottom','right','insideH','insideV'])bd.appendChild(el(k,{val:'nil'}));tp.appendChild(bd);tbl.appendChild(tp);
        const g=el('tblGrid');g.appendChild(el('gridCol',{w:'4900'}));g.appendChild(el('gridCol',{w:'4900'}));tbl.appendChild(g);
        const tr=el('tr');
        const blk=who=>[['Ngày..............tháng..............năm 20...',0,1,20],[who,1,1,20],[who==='Người khai'?'(Ký, ghi rõ họ tên)':'(Ký tên, đóng dấu)',0,1,16],['',0,0,20],['',0,0,20],['',0,0,20]];
        tr.appendChild(cellOf(blk('Người khai')));tr.appendChild(cellOf(blk('Chủ xe')));tbl.appendChild(tr);
        const sp=el('p');
        tail.forEach(p=>body.removeChild(p));
        body.insertBefore(sp,n);body.insertBefore(tbl,n);body.insertBefore(el('p'),n);}
    }
    return new Serializer().serializeToString(doc);
  }

  /* Trình duyệt: tải mẫu, điền, đóng gói. Trả về Blob .docx (hoặc ném lỗi để nơi gọi dùng bản dự phòng). */
  async function build(notice,opt){
    opt=opt||{};
    const Z=opt.JSZip||(typeof window!=='undefined'?window.JSZip:null);if(typeof Z!=='function')throw new Error('Chưa có bộ nén ZIP.');
    const res=await fetch(opt.templateUrl||'assets/BM.Tasco.XCG.01.03.docx',{cache:'no-cache'});if(!res.ok)throw new Error('Không tải được tệp mẫu ('+res.status+').');
    const zip=await Z.loadAsync(await res.arrayBuffer());
    const xml=await zip.file('word/document.xml').async('string');
    zip.file('word/document.xml',fillNoticeXml(xml,notice,DOMParser,XMLSerializer));
    return zip.generateAsync({type:'blob',mimeType:'application/vnd.openxmlformats-officedocument.wordprocessingml.document',compression:'DEFLATE'});
  }
  return {fillNoticeXml,build};
});
