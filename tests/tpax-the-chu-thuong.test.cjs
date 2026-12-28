const test=require('node:test'),assert=require('node:assert'),fs=require('node:fs'),path=require('node:path');
const S=fs.readFileSync(path.join(__dirname,'..','tasco-tpax-claims.js'),'utf8');
const C=fs.readFileSync(path.join(__dirname,'..','tasco-tpax-claims.css'),'utf8');
const cardCase=new Function(S.slice(S.indexOf('/* b407: tên xe'),S.indexOf('/* b337: thẻ trắng'))+'return cardCase;')();
test('b407: chuỗi toàn in hoa về chữ thường viết hoa chữ cái đầu, đúng dấu tiếng Việt',()=>{
  assert.equal(cardCase('KIA SELTOS'),'Kia Seltos');
  assert.equal(cardCase('H KA CHIA KBUÔR'),'H Ka Chia Kbuôr');
  assert.equal(cardCase('TRẦN THỊ VÂN ANH'),'Trần Thị Vân Anh');
  assert.equal(cardCase('CARPLA ĐẮK LẮK'),'Carpla Đắk Lắk');
  assert.equal(cardCase('VINFAST LINH LỰC – BUÔN MA THUỘT'),'VinFast Linh Lực – Buôn Ma Thuột');
});
test('b407: giữ nguyên từ viết tắt, mã xe và chuỗi đã có chữ thường',()=>{
  assert.equal(cardCase('THACO Trường Linh'),'THACO Trường Linh');
  assert.equal(cardCase('HONDA CR-V'),'Honda CR-V');
  assert.equal(cardCase('MAZDA CX5'),'Mazda CX5');
  assert.equal(cardCase('BMW X5'),'BMW X5');
  assert.equal(cardCase('MERCEDES-BENZ C200'),'Mercedes-Benz C200');
  assert.equal(cardCase('CÔNG TY TNHH MTV Ô TÔ ĐẮK LẮK'),'Công ty TNHH MTV Ô tô Đắk Lắk');
  assert.equal(cardCase(''),'');assert.equal(cardCase(null),'');
});
test('b407: thẻ dùng cardCase cho xe, chủ xe, gara; CSS bỏ in hoa và đồng bộ cỡ chữ',()=>{
  assert.match(S,/dr-xe">'\+esc\(cardCase\(carName\(r\)\)\)/);
  assert.match(S,/dr-kh">'\+esc\(cardCase\(r\.ten_kh\)\|\|'—'\)/);
  assert.match(S,/dr-gara">'\+esc\(cardCase\(r\.gara\)\|\|'Chưa chọn gara'\)/);
  const tail=C.slice(C.indexOf('/* b407:'));
  assert.match(tail,/small\.dr-xe,small\.dr-kh,small\.dr-gara\)\{font-size:12px;font-weight:600;letter-spacing:0;text-transform:none\}/);
  assert.match(tail,/\.dr-dp\{font-size:12px/);
});
