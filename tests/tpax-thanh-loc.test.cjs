/* b237: nút xóa / dấu tích của ô ảnh không đè lên thanh lọc của "Tất cả ảnh trên Drive" */
const test=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs');
const css=fs.readFileSync(require.resolve('../tasco-tpax-claims.css'),'utf8'),js=fs.readFileSync(require.resolve('../tasco-tpax-claims.js'),'utf8');
test('ô ảnh tự tạo lớp riêng, thanh lọc dính nằm trên và có nền kín',()=>{
  assert.match(css,/\.tp-ac\{[^}]*isolation:isolate/);
  const top=/\.tp-all-top\{([^}]*)\}/.exec(css)[1];assert.match(top,/position:sticky/);assert.match(top,/z-index:4/);assert.match(top,/background:var\(--ws-surface/);
  assert.match(js,/class="tp-all-top"><div class="tp-up-seg tp-all-seg"/);
});
test('vuốt đóng bảng: chỉ giữ con trỏ khi đã kéo, để bấm chuột vào nút trên tiêu đề vẫn ăn',()=>{
  const i=js.indexOf('  function swipeClose('),f=js.slice(i,js.indexOf('  /* ---------- Tạo nhanh',i)),down=f.slice(0,f.indexOf("'pointermove'"));
  assert.doesNotMatch(down,/setPointerCapture/);assert.match(f,/dy>6/);
});
