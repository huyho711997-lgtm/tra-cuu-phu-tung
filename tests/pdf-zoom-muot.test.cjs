const test=require('node:test'),assert=require('node:assert'),fs=require('node:fs'),path=require('node:path');
const m=fs.readFileSync(path.join(__dirname,'..','mobile.html'),'utf8');
test('b462: đang chụm chỉ co giãn bằng transform, không dựng lại trang và không vẽ PDF',()=>{
  const move=m.slice(m.indexOf('function pinchMove'),m.indexOf('function pinchEnd'));
  assert.match(move,/style\.transform=/);assert.doesNotMatch(move,/layout\(|setZoom\(|applyZoom\(|pdfPump/);
  assert.match(m,/if\(st\.pumping\|\|st\.pinch\|\|/);
});
