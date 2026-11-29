const assert=require('node:assert/strict');const fs=require('fs');const path=require('path');
let DOMParser,XMLSerializer,JSZip;try{({DOMParser,XMLSerializer}=require('@xmldom/xmldom'));JSZip=require('jszip');}catch(_){try{({DOMParser,XMLSerializer}=require('/tmp/nt2/node_modules/@xmldom/xmldom'));JSZip=require('/tmp/nt2/node_modules/jszip');}catch(e){console.log('scene-notice-docx skipped (thiếu @xmldom/xmldom, jszip)');process.exit(0);}}
const D=require('../scene-notice-docx.js'),V=require('../scene-vtt.js');
(async()=>{
  const buf=fs.readFileSync(path.join(__dirname,'../assets/BM.Tasco.XCG.01.03.docx'));
  const zip=await JSZip.loadAsync(buf);const xml=await zip.file('word/document.xml').async('string');
  const n=V.normalizeNotice({chuXe:'NGUYỄN MAI ANH',bienSo:'47A-220.35',soKhung:'MALA751',hieuLoai:'HYUNDAI',tenXe:'GRAND I10',laiXe:'NGUYỄN LÊ HÙNG',sdtLaiXe:'0915588805',gplxSo:'660077816021',gplxHang:'B2',gplxTu:'05/06/2019',gplxDen:'05/06/2029',bhVcx:true,gcnTnSo:'VCX2512/280615',gcnTnTu:'14 giờ 00 phút 19/12/2025',gcnTnDen:'19/12/2026',ngayGio:'22 giờ 00 phút ngày 28/11/2026',soNguoi:'5',diaDiem:'Hà Đông - Hà Nội',dkSo:'VA 3019600',dkTu:'20/12/2025',dkDen:'19/12/2026',dbVatCoDinh:true,vatThe:'cây',nguyenNhanKhac:'Lùi xe va vào cây',tonVcx:'Móp đuôi xe, cốp sau',deXuat:'Sửa chữa tại gara chính hãng',phuLuc:'Xe lùi vào bãi đỗ thì va vào cây bên đường. '.repeat(8)});
  const out=D.fillNoticeXml(xml,n,DOMParser,XMLSerializer);
  for(const s of ['NGUYỄN MAI ANH','47A-220.35 / MALA751','660077816021','VCX2512/280615','Móp đuôi xe, cốp sau','Không','cây','Sửa chữa tại gara chính hãng','☑','Lùi xe va vào cây'])assert.ok(out.includes(s),'thiếu: '+s);
  assert.ok(out.includes(''),'ô tích Wingdings');
  zip.file('word/document.xml',out);await zip.generateAsync({type:'nodebuffer',compression:'DEFLATE'});
  console.log('scene-notice-docx ok');
})().catch(e=>{console.error(e);process.exit(1);});
