const test=require('node:test'),assert=require('node:assert'),fs=require('node:fs'),path=require('node:path');
const S=fs.readFileSync(path.join(__dirname,'..','tasco-tpax-claims.js'),'utf8');
const code=S.slice(S.indexOf('/* b338: hãng + hiệu xe'),S.indexOf('function infoHtml(r){'));
const card=new Function('esc','hue','capDuyet','capHtml','gname','dmy','I',code+'return card;')(
  v=>String(v??'').replace(/[&<>"]/g,c=>'&#'+c.charCodeAt(0)+';'),()=>130,()=>null,()=>'',v=>v,v=>v,{chev:''});
test('b364: thẻ đủ dữ liệu có 4 icon đúng thứ tự, dữ liệu được thoát HTML',()=>{
  const h=card({bien_xe:'47A<1',hang:'Mazda',hieu:'3',ten_kh:'A & B',gara:'G',so_tien:1000});
  assert.deepEqual([...h.matchAll(/dr-l dr-l-(\w+)/g)].map(m=>m[1]),['bien','xe','kh','gara']);
  assert.ok(h.includes('47A&#60;1')&&h.includes('A &#38; B'));
});
test('b364: không có tên xe thì không có icon xe, số dự phòng vẫn hiện',()=>{
  const h=card({bien_xe:'47A1',so_tien:5000});
  assert.ok(!h.includes('dr-l-xe'));
  assert.match(h,/dr-dp/);
  assert.match(h,/Chưa chọn gara/);
});
