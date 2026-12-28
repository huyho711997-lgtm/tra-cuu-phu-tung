// b387: "Số đăng kiểm" = số seri tem KĐ, đọc đúng cả giấy kiểm định mẫu mới (xe dùng động cơ điện) lẫn mẫu cũ
const test=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),vm=require('node:vm');
const src=fs.readFileSync(require.resolve('../tasco-tpax-claims.js'),'utf8'),html=fs.readFileSync(require.resolve('../mobile.html'),'utf8');
const cut=(a,b)=>{const i=src.indexOf(a);assert.ok(i>=0,a);return src.slice(i,src.indexOf(b,i));};
const line=rx=>{const m=src.match(rx);assert.ok(m,String(rx));return m[0];};
const an=src.slice(src.lastIndexOf('\n',src.indexOf('const anPlate=v=>'))+1,src.indexOf('  function anMerge('));
/* DOM tối thiểu cho ocrMissing */
const mkBox=vals=>{const ws={};for(const [k,v] of Object.entries(vals)){const notes=[];ws[k]={notes,input:{dataset:{},value:v},querySelector(s){return s==='.tp-ocr-n'?null:this.input;},appendChild(n){notes.push(n.textContent);}};}
  return {ws,querySelector(s){const m=/data-fk="([^"]+)"/.exec(s);return m?ws[m[1]]||null:null;}};};
const ctx=vm.createContext({console,svg:x=>x,I:{},esc:String,root:{tascoAiAllowed:()=>true,TascoAsk:{readDocument(){}}},document:{createElement:()=>({className:'',textContent:''})}});
vm.runInContext([line(/  const nrm=.*\n/),line(/  const AN_LBL=.*\n/),line(/  const GPLX=.*\n/),cut('  const gplxList=','  const gplxText='),an,cut('  const OCR={','  /* Điền vào form'),
  'this.merge=ocrMerge;this.seri=anSeri;this.norm=anNorm;this.missing=ocrMissing;this.summary=ocrSummary;'].join('\n'),ctx);
const V=require('../scene-vtt.js');
/* Các dòng số trên giấy "Chứng nhận kiểm định ... (sử dụng động cơ điện)" của xe VinFast VF6, hồ sơ 47B10197 */
const NEW_FORM={so:'Số: 26KĐG/006549/4702D',phieu:'Số phiếu KĐ (Inspection report No): 08516/26',ql:'Số quản lý (Vehicle inspection No): 4702D - 16016',seri:'Số seri tem KĐ (Inspection sticker serial No): XB-0034815'};

test('số seri tem: lấy đúng số kể cả khi AI chép kèm nhãn; giữ dấu gạch như trên giấy',()=>{
  assert.equal(ctx.seri('XB-0034815'),'XB-0034815');
  assert.equal(ctx.seri(NEW_FORM.seri),'XB-0034815');
  assert.equal(ctx.seri('VB-2646014'),'VB-2646014');
  assert.equal(ctx.seri('VA 4076673'),'VA4076673');     // mẫu cũ / tem in cách
  assert.equal(ctx.seri('Seri: KC 0000001'),'KC0000001');
  assert.equal(ctx.norm('dangkiem_so','xb-0034815'),'XB-0034815');
});
test('không nhận số chứng nhận, số phiếu, số quản lý, biển số hay số khung làm Số đăng kiểm',()=>{
  for(const v of [NEW_FORM.so,'26KĐG/006549/4702D','26KDG/006549/4702D',NEW_FORM.phieu,'08516/26',NEW_FORM.ql,'4702D - 16016','4702D-16016','47B-101.97','RLLVAG8C6TH763680','KĐG006549'])
    assert.equal(ctx.seri(v),'',v);
  /* cả đoạn chữ của giấy: chỉ ra số seri tem */
  assert.equal(ctx.seri(Object.values(NEW_FORM).join(' ')+' Biển số xe: 47B-101.97 Số khung: RLLVAG8C6TH763680'),'XB-0034815');
});
test('gộp kết quả đọc giấy mẫu mới: AI trả số chứng nhận thì không điền nhầm; lần hỏi riêng số seri thì điền đúng',()=>{
  const p={plate:'47B10197'};
  const wrong=ctx.merge('dk',[{type:'inspection',fields:{dkSo:'26KĐG/006549/4702D',dkTu:'30/09/2026',dkDen:'29/09/2029',bienSo:'47B-101.97'}}],p);
  assert.equal(wrong.fields.dangkiem_so,undefined);assert.equal(wrong.fields.dangkiem_het_han,'29/09/2029');
  const r=V.ocrToNotice('{"type":"inspection","inspection":{"number":"XB-0034815"}}');   // dạng trả về của DOC_DKSERIAL_PROMPT
  assert.equal(r.fields.dkSo,'XB-0034815');
  const ok=ctx.merge('dk',[{type:'inspection',fields:{dkSo:r.fields.dkSo,dkTu:'30/09/2026',dkDen:'29/09/2029',bienSo:'47B-101.97'}}],p);
  assert.equal(ok.fields.dangkiem_so,'XB-0034815');assert.deepEqual([...ok.warn],[]);
});
test('ô Số đăng kiểm trên hồ sơ còn trống mà AI không đọc ra: không báo "khớp, không có gì cần sửa"',()=>{
  const box=mkBox({dangkiem_so:'',dangkiem_hieu_luc:'30/09/2026',dangkiem_het_han:'29/09/2029'});
  const m={fields:{dangkiem_hieu_luc:'30/09/2026',dangkiem_het_han:'29/09/2029'},warn:[]};
  const miss=[...ctx.missing('dk',m,box)];
  assert.deepEqual(miss,['dangkiem_so']);assert.deepEqual(box.ws.dangkiem_so.notes,['AI chưa đọc được']);
  const t=ctx.summary(0,1,miss,[]);
  assert.doesNotMatch(t,/không có gì cần sửa/);assert.match(t,/chưa đọc được Số đăng kiểm \(số seri tem KĐ\)/);
  assert.equal(ctx.summary(0,1,[],[]),'Thông tin trên ảnh khớp với hồ sơ, không có gì cần sửa.');
  assert.match(ctx.summary(2,1,['dangkiem_so'],['x']),/^AI điền 2 mục từ 1 ảnh\. Chưa đọc được Số đăng kiểm.* Lưu ý: x$/);
  /* ô đã có số thì không ghi chú gì */
  const full=mkBox({dangkiem_so:'XB-0034815'});assert.deepEqual([...ctx.missing('dk',{fields:{},warn:[]},full)],[]);assert.deepEqual(full.ws.dangkiem_so.notes,[]);
});
test('câu lệnh AI: Số đăng kiểm là số seri tem, có lượt hỏi riêng số seri, ô Đọc giấy tờ gọi lượt đó khi thiếu',()=>{
  const ocr=/const DOC_OCR_PROMPT='([^']*)'/.exec(html)[1];
  assert.match(ocr,/Số seri tem KĐ \(Inspection sticker serial No\)/);assert.match(ocr,/KHÔNG lấy số chứng nhận/);assert.match(ocr,/động cơ điện/);
  const ser=/const DOC_DKSERIAL_PROMPT='([^']*)'/.exec(html)[1];
  assert.match(ser,/"type":"inspection","inspection":\{"number":""\}/);assert.match(ser,/Inspection report No/);
  assert.match(html,/opt\.focus==='dkSerial'\?DOC_DKSERIAL_PROMPT:DOC_OCR_PROMPT/);
  assert.match(cut('  async function ocrOpen(','  /* b212: lùi'),/!anSeri\(r\.fields\?\.dkSo\)&&alive\(\)\)\{try\{const d=await ask\(\{focus:'dkSerial'\}\)/);
});
