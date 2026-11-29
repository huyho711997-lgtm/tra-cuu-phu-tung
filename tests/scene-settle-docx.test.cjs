const assert=require('node:assert/strict');const fs=require('fs');const path=require('path');
let DOMParser,XMLSerializer,JSZip;try{({DOMParser,XMLSerializer}=require('@xmldom/xmldom'));JSZip=require('jszip');}catch(_){({DOMParser,XMLSerializer}=require('/tmp/nt2/node_modules/@xmldom/xmldom'));JSZip=require('/tmp/nt2/node_modules/jszip');}
const D=require('../scene-settle-docx.js'),V=require('../scene-vtt.js');
(async()=>{
  assert.equal(D.moneyWords('5000000'),'Năm triệu đồng chẵn');
  assert.equal(D.fmtMoney('5000000'),'5.000.000');
  const zip=await JSZip.loadAsync(fs.readFileSync(path.join(__dirname,'../assets/BM.Thoa-thuan-boi-thuong.docx')));
  const xml=await zip.file('word/document.xml').async('string');
  const n=V.normalizeNotice({ttATen:'NGUYỄN VĂN A',ttABienSo:'47A-123.45',ttBTen:'TRẦN THỊ B',ttSoTien:'5000000',ttHinhThuc:'tm',ttDaTra:true,ttNguyenNhan:'Lùi xe va quẹt'});
  const out=D.fillSettleXml(xml,n,DOMParser,XMLSerializer);
  for(const s of ['NGUYỄN VĂN A','47A-123.45','TRẦN THỊ B','5.000.000','Năm triệu đồng chẵn','Lùi xe va quẹt','Tiền mặt.','đã giao và nhận đủ 100%'])assert.ok(out.includes(s),s);
  const blank=D.fillSettleXml(xml,V.normalizeNotice({}),DOMParser,XMLSerializer);assert.ok(blank.length>1000);
  console.log('scene-settle-docx ok');
})().catch(e=>{console.error(e);process.exit(1)});
