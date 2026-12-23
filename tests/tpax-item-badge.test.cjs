'use strict';
const {test}=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),vm=require('node:vm');
const T=require('../tasco-tpax-items.js'),html=fs.readFileSync('mobile.html','utf8');
const block=(start,end)=>html.slice(html.indexOf(start),html.indexOf(end,html.indexOf(start)));
const esc=x=>String(x).replace(/[&<>"']/g,ch=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[ch]));
test('badge tên bên cạnh AI: exact, alias, thiếu, chưa tải',()=>{
 const env={TPX:()=>T,I:{ok:'<svg></svg>'},esc};
 vm.runInNewContext(block('  function hmTpaxPillState(', '  // Chỉ đổi nhãn'),env);
 assert.match(env.hmTpaxPill('Capo'),/is-wait.*TPAX: chưa đối chiếu/);
 T.setMaster([{ma:'TPAX/HMTT/1',ten:'Capo',scope:'car'},{ma:'TPAX/HMTT/2',ten:'Đèn trái',scope:'car'}]);
 assert.match(env.hmTpaxPill('CAPO'),/is-ok.*TPAX: khớp/);
 assert.match(env.hmTpaxPill('nắp capo'),/is-warn.*TPAX: chưa khớp/);
 assert.match(env.hmTpaxPill('Đèn phải'),/is-warn.*TPAX: chưa khớp/);
 assert.match(env.hmTpaxPill('"><test>'),/data-tpx-name="&quot;&gt;&lt;test&gt;"/);
 T.clearMaster();
});
test('thẻ Hình ảnh chỉ thêm nhãn cho tổn thất, không thay AI hoặc dựng lại lưới',()=>{
 const env={dvCol:new Set(),PGI:{},I:{chev:'',ok:'',spark:''},esc,hmHook:()=>null,dnHook:()=>null,tpxLabel:n=>n,hmTpaxPill:n=>'<span data-tpx-name="'+esc(n)+'">TPAX</span>'};
 vm.runInNewContext(block('  function galleryHtml(', '  const photoZoom='),env);
 const items=[{name:'Đèn trái',images:[],start:0,ref:{}}],groups=[{key:'damages',label:'Tổn thất',images:[],items},{key:'overall',label:'Tổng thể',images:[],items}];
 const rendered=env.galleryHtml(groups,2,'Ảnh');
 assert.equal((rendered.match(/data-tpx-name=/g)||[]).length,1);
 assert.match(rendered,/rm-item-pills[^>]*>.*data-ck-n="Đèn trái" hidden.*data-tpx-name="Đèn trái"/);
 assert.match(html,/function hmTpaxRefresh\(el\)/);
 assert.match(html,/detEl=el;ckPills\(id\);hmTpaxRefresh\(el\)/);
 assert.match(html,/html\.dark \.rm-tpxp\.is-warn/);
 const f=block('  function hmTpaxRefresh(', '  /* sửa hạng mục');
 assert.doesNotMatch(f,/openDetail\(|replaceWith\(|dvPics\(/);
});
