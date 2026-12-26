const test=require('node:test'),assert=require('node:assert'),fs=require('fs'),path=require('path');
const js=fs.readFileSync(path.join(__dirname,'..','tasco-tpax-claims.js'),'utf8');
const i=js.indexOf('const chkFold='),j=js.indexOf('function chkTexts(',i);
const m=new Function(js.slice(i,j)+'\nreturn {chkRow,lhRow,chkAsk,chkFields};')();
const R=(l,v)=>({l,v:v||'',s:v?'ok':'miss',n:''});
const gara=(full,short,seen)=>m.chkRow({...R('Gara',full),alt:[short]},[{Gara:seen}]).ai;

test('gara so theo tên đầy đủ, vẫn nhận tên viết tắt, không lẫn hai gara cùng họ',()=>{
  const full='CÔNG TY TRÁCH NHIỆM HỮU HẠN TRƯỜNG LINH',short='THACO Trường Linh';
  assert.strictEqual(gara(full,short,'Công ty TNHH Trường Linh'),'ok');
  assert.strictEqual(gara(full,short,'THACO Trường Linh'),'ok');
  assert.strictEqual(gara(full,short,'CÔNG TY TNHH Ô TÔ MAZDA TRƯỜNG LINH'),'bad');
  assert.strictEqual(gara('CÔNG TY TNHH Ô TÔ MAZDA TRƯỜNG LINH','Mazda Trường Linh','Công ty TNHH Trường Linh'),'bad');
});
test('loại hình hiển thị VCX/TNDS và so với phần đã mua trên GCN',()=>{
  const row=code=>m.lhRow({detail:{lh_nv:[{ma:code}]}},{},R),check=(code,seen)=>m.chkRow(row(code),[{'Loại hình':seen}]).ai;
  assert.strictEqual(row('VCX_MAIN').v,'VCX');assert.strictEqual(row('TNDS_BB_TS').v,'TNDS bắt buộc');
  assert.strictEqual(check('VCX_MAIN','Bảo hiểm vật chất xe'),'ok');
  assert.strictEqual(check('VCX_MAIN','TNDS bắt buộc'),'bad');
  assert.strictEqual(check('TNDS_BB_N','VCX'),'bad');
  assert.strictEqual(check('TNDS_BB_N','VCX, TNDS bắt buộc'),'ok');
  assert.strictEqual(check('TNDS_BB_TS','TNDS tự nguyện'),'bad');
  const ask=m.chkAsk('Loại hình');assert.notStrictEqual(ask,'Loại hình');assert.deepStrictEqual(m.chkFields({[ask]:'VCX'},['Loại hình']),{'Loại hình':'VCX'});
});
