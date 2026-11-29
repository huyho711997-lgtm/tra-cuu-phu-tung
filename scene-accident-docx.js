/* Biên bản tai nạn (BM.Tasco.XCG.01.05): dựng nội dung Word từ dữ liệu nhập, giữ gói mẫu (logo, kiểu chữ) trong assets/BM.Tasco.XCG.01.05.docx.
   Ô để trống giữ dòng chấm "......" để điền tay. Dùng chung trong trình duyệt và node (kiểm thử). */
(function(root,factory){
  const api=factory();
  if(typeof module==='object'&&module.exports)module.exports=api;else root.TascoAccidentDocx=api;
})(typeof window!=='undefined'?window:globalThis,function(){
  const dots=n=>'.'.repeat(n);
  const esc=s=>String(s).replace(/&/g,'&amp;').replace(/</g,'&lt;').replace(/>/g,'&gt;');
  const FONT='<w:rFonts w:ascii="Times New Roman" w:hAnsi="Times New Roman" w:cs="Times New Roman" w:eastAsia="Times New Roman"/>';
  const run=(t,st,sz)=>{
    st=st||'';
    return '<w:r><w:rPr>'+FONT+(/b/.test(st)?'<w:b/>':'')+(/i/.test(st)?'<w:i/>':'')+(/u/.test(st)?'<w:u w:val="single"/>':'')+'<w:sz w:val="'+(sz||24)+'"/><w:szCs w:val="'+(sz||24)+'"/></w:rPr>'+
      (t==='\n'?'<w:br/>':'<w:t xml:space="preserve">'+esc(t)+'</w:t>')+'</w:r>';
  };
  const para=(segs,o)=>{
    o=o||{};
    return '<w:p><w:pPr><w:spacing w:before="'+(o.before||0)+'" w:after="'+(o.after==null?30:o.after)+'" w:line="'+(o.line||252)+'" w:lineRule="auto"/><w:jc w:val="'+(o.jc||'both')+'"/></w:pPr>'+
      segs.map(([t,st])=>run(t,st,o.sz)).join('')+'</w:p>';
  };
  const NOB='<w:tblBorders><w:top w:val="nil"/><w:left w:val="nil"/><w:bottom w:val="nil"/><w:right w:val="nil"/><w:insideH w:val="nil"/><w:insideV w:val="nil"/></w:tblBorders>';
  const cell=(w,inner)=>'<w:tc><w:tcPr><w:tcW w:w="'+w+'" w:type="dxa"/></w:tcPr>'+inner+'</w:tc>';
  const table=(widths,cells)=>'<w:tbl><w:tblPr><w:tblW w:w="'+widths.reduce((a,b)=>a+b,0)+'" w:type="dxa"/>'+NOB+'<w:tblLayout w:type="fixed"/></w:tblPr><w:tblGrid>'+widths.map(w=>'<w:gridCol w:w="'+w+'"/>').join('')+'</w:tblGrid><w:tr>'+cells.map((c,i)=>cell(widths[i],c)).join('')+'</w:tr></w:tbl>';
  const LOGO='<w:p><w:pPr><w:spacing w:before="0" w:after="0"/></w:pPr><w:r><w:drawing><wp:inline distT="0" distB="0" distL="0" distR="0"><wp:extent cx="1363980" cy="550545"/><wp:docPr id="1" name="Logo"/><a:graphic xmlns:a="http://schemas.openxmlformats.org/drawingml/2006/main"><a:graphicData uri="http://schemas.openxmlformats.org/drawingml/2006/picture"><pic:pic xmlns:pic="http://schemas.openxmlformats.org/drawingml/2006/picture"><pic:nvPicPr><pic:cNvPr id="1" name="Logo"/><pic:cNvPicPr/></pic:nvPicPr><pic:blipFill><a:blip r:embed="rId2"/><a:stretch><a:fillRect/></a:stretch></pic:blipFill><pic:spPr><a:xfrm><a:off x="0" y="0"/><a:ext cx="1363980" cy="550545"/></a:xfrm><a:prstGeom prst="rect"><a:avLst/></a:prstGeom></pic:spPr></pic:pic></a:graphicData></a:graphic></wp:inline></w:drawing></w:r></w:p>';

  const QUICK={
    xetNghiem:'Yêu cầu lái xe đi xét nghiệm nồng độ cồn và ma túy; thời gian lấy mẫu xét nghiệm trong vòng 06 (sáu) giờ kể từ khi xảy ra tai nạn.',
    boiThuong:'Bảo hiểm sẽ bồi thường lại chi phí khắc phục tài sản của bên thứ ba theo chi phí sửa chữa hợp lý, giá duyệt theo giá thị trường; khấu hao các phụ tùng thay mới được tính theo năm sản xuất của tài sản bên thứ ba.'
  };
  function documentXml(n){
    const v=k=>String(n&&n[k]!=null?n[k]:'').replace(/[ \t]+/g,' ').trim();
    const val=(k,len)=>v(k)||dots(len);
    const timeTxt=(g,d)=>{const m=v(g).match(/^(\d{1,2}):(\d{2})$/);return (m?m[1]+' giờ '+m[2]+' phút':(v(g)||'...... giờ ...... phút'))+', ngày '+(v(d)||'...... tháng ...... năm 20......');};
    /* Ô dài: có nội dung thì in nguyên văn (giữ xuống dòng), trống thì 2 dòng chấm để viết tay. */
    const longField=(label,k,lines)=>{
      const t=v(k),out=[];
      if(t){const parts=String(n[k]).split(/\r?\n/).map(x=>x.trim()).filter(Boolean);out.push(para([[label+' ','b'],[parts[0]||'']]));parts.slice(1).forEach(x=>out.push(para([[x]])));}
      else{out.push(para([[label+' ','b'],[dots(90)]]));for(let i=1;i<(lines||2);i++)out.push(para([[dots(120)]]));}
      return out.join('');
    };
    const relLines=()=>{
      /* Chỉ in bên liên quan có trong app; không có thì ẩn cả dòng. */
      const rel=(Array.isArray(n&&n.tnRel)?n.tnRel:[]).map(x=>({name:String(x&&x.name||'').trim(),role:String(x&&x.role||'').trim()})).filter(x=>x.name||x.role);
      return rel.map((x,i)=>para([[(i+3)+'. Đại diện Bên liên quan (Ông/Bà): '+(x.name||dots(38))+(x.role?'  Chức vụ: '+x.role:'')]])).join('');
    };
    const resolveLines=()=>{
      const lines=String(n&&n.tnGiaiQuyet||'').split(/\r?\n/).map(x=>x.trim()).filter(Boolean);
      if(n&&n.tnXetNghiem)lines.push(QUICK.xetNghiem);
      if(n&&n.tnBhBoiThuong)lines.push(QUICK.boiThuong);
      return lines.length?lines.map(x=>para([[x]])).join(''):[1,2,3,4].map(()=>para([[dots(120)]])).join('');
    };
    const head=table([3200,6700],[LOGO,
      para([['CỘNG HÒA XÃ HỘI CHỦ NGHĨA VIỆT NAM','b']],{jc:'center',after:20})+para([['Độc lập – Tự do – Hạnh phúc','b']],{jc:'center',after:20})+para([['-----***-----','b']],{jc:'center',after:0})]);
    const body=[
      head,
      para([['BIÊN BẢN TAI NẠN','b']],{jc:'center',before:200,after:160,sz:32}),
      para([['Hồi '+timeTxt('tnLapGio','tnLapNgay')+', tại: '+val('tnLapTai',60)]]),
      para([['Chúng tôi gồm:','bu']]),
      para([['1. Chủ xe hoặc lái xe gây tai nạn (Ông/Bà): '+val('tnChuXe',60)+(v('tnChuXeCv')?'  Chức vụ: '+v('tnChuXeCv'):'')]]),
      para([['2. Đại diện Bảo hiểm (Ông/Bà): '+val('tnBaoHiem',60)+(v('tnBaoHiemCv')?'  Chức vụ: '+v('tnBaoHiemCv'):'')]]),
      relLines(),
      para([['Tiến hành lập biên bản vụ tai nạn giữa xe '+val('tnXeA',22)+' với '+val('tnXeB',22)+'.']]),
      para([['Tai nạn xảy ra hồi '+timeTxt('tnGio','tnNgay')+'.']]),
      para([['Tại: '+val('tnDiaDiem',90)]]),
      longField('Nội dung diễn biến tai nạn:','tnDienBien',8),
      longField('Nguyên nhân tai nạn:','tnNguyenNhan',3),
      longField('Lỗi các bên liên quan:','tnLoi',3),
      longField('Hậu quả:','tnHauQua',3),
      para([['Sau khi thoả thuận trên tinh thần tự nguyện, các bên liên quan trong vụ tai nạn trên thống nhất giải quyết như sau:']]),
      resolveLines(),
      para([['Các bên liên quan trong vụ tai nạn này hoàn toàn đồng ý với cách giải quyết như trên và cùng thống nhất ký tên xác nhận dưới đây đồng thời cam kết chịu trách nhiệm trước pháp luật về nội dung biên bản này.']]),
      table([3300,3300,3300],[
        para([['Xác nhận của Chủ Xe/lái xe','b']],{jc:'center',after:0})+para([['(Ký, ghi rõ họ tên)','i']],{jc:'center'})+para([['']],{after:600}),
        para([['Những người tham gia','b']],{jc:'center',after:0})+para([['(Ký, ghi rõ họ tên)','i']],{jc:'center'})+para([['']],{after:600}),
        para([['Người lập biên bản','b']],{jc:'center',after:0})+para([['(Ký, ghi rõ họ tên)','i']],{jc:'center'})+para([['']],{after:600})]),
      para([['']],{after:0})
    ].join('');
    return '<?xml version="1.0" encoding="UTF-8" standalone="yes"?><w:document xmlns:w="http://schemas.openxmlformats.org/wordprocessingml/2006/main" xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships" xmlns:wp="http://schemas.openxmlformats.org/drawingml/2006/wordprocessingDrawing"><w:body>'+body+
      '<w:sectPr><w:pgSz w:w="11906" w:h="16838"/><w:pgMar w:left="1152" w:right="1008" w:top="720" w:bottom="720" w:header="0" w:footer="0" w:gutter="0"/></w:sectPr></w:body></w:document>';
  }
  async function build(notice,opt){
    opt=opt||{};
    const Z=opt.JSZip||(typeof window!=='undefined'?window.JSZip:null);if(typeof Z!=='function')throw new Error('Chưa có bộ nén ZIP.');
    const res=await fetch(opt.templateUrl||'assets/BM.Tasco.XCG.01.05.docx',{cache:'no-cache'});if(!res.ok)throw new Error('Không tải được tệp mẫu ('+res.status+').');
    const zip=await Z.loadAsync(await res.arrayBuffer());
    zip.file('word/document.xml',documentXml(notice));
    return zip.generateAsync({type:'blob',mimeType:'application/vnd.openxmlformats-officedocument.wordprocessingml.document',compression:'DEFLATE'});
  }
  return {documentXml,build,QUICK};
});
