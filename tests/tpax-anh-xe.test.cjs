// b209: ảnh xe (4 góc, toàn cảnh, số khung, số máy, lốp) ở tab Tổn thất, đẩy từ máy lên đúng nhóm TPAX
const test=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),vm=require('node:vm');
const src=fs.readFileSync(require.resolve('../tasco-tpax-claims.js'),'utf8');
const take=(a,b)=>{const i=src.indexOf(a),j=src.indexOf(b,i);assert.ok(i>=0&&j>i,a);return src.slice(i,j);};
function fx(list=[],extra={}){
  const box={html:'',n:0,inputs:[],set innerHTML(v){this.html=v;this.n++;this.inputs=[...v.matchAll(/data-xeadd="(\w+)"/g)].map(m=>({dataset:{xeadd:m[1]},addEventListener(_,f){this.fire=f;}}));},get innerHTML(){return this.html;},querySelectorAll(){return this.inputs;},querySelector(){return {scrollLeft:0};}};
  const sent=[],toast=[];
  const ctx={ph:{list,busy:''},dEl:()=>({querySelector:()=>box}),esc:String,I:{plus:'+',addph:'@'},phBtn:x=>'<button data-ph-open="'+x.bt+'"></button>',pqPhotos:()=>[],openSo:'S',recBySo:{S:{}},lastRec:null,document:{querySelector:()=>null},tpToast:t=>toast.push(t),
    ttObjects:()=>[{dt:'20',lh:'VCX_MAIN'},{dt:'30',lh:'TNDS'}],tpUploadBox:(so,f,o)=>sent.push({so,n:f.length,o}),...extra};
  vm.createContext(ctx);
  vm.runInContext('const svg=x=>x;'+take('  const REQ=[','  /* ---------- hiệu ứng chờ ảnh TPAX')+take('  function xeUpload(','  /* b203: bổ sung ảnh vào một hạng mục')+';Object.assign(this,{xeSlot,xePaint,xeUpload,XE_SLOTS,REQ_DOC,REQ_ALL});',ctx);
  return {ctx,box,sent,toast};
}
test('xếp ảnh đúng ô theo mã TPAX, thiếu mã thì theo tên; tổn thất, hiện trường và giấy tờ không lẫn vào',()=>{
  const {ctx}=fx(),s=(loai,nhom_anh,ma_file)=>ctx.xeSlot({loai,nhom_anh,ma_file});
  for(const [m,k] of [['53','lt'],['55','pt'],['54','ls'],['56','ps'],['58','tc'],['15','sk'],['16','sm'],['18','lop'],['17','tem']])assert.equal(s('TC','x','TPAX/GTTL/'+m),k);
  for(const [n,k] of [['Ảnh bên lái trước xe','lt'],['Góc phải sau','ps'],['Ảnh phía trước xe','tc'],['Số khung ','sk'],['Số máy','sm'],['Thông số lốp','lop'],['Tem đăng kiểm','tem']])assert.equal(s('TL',n),k,n);
  assert.equal(s('TT','Lốp trước phải'),'');assert.equal(s('TC','Ảnh hiện trường','TPAX/GTTL/51'),'');assert.equal(s('TL','Bằng lái xe - Mặt sau'),'');assert.equal(s('TL','Đăng kiểm xe - Mặt sau'),'');
});
test('Giấy tờ chỉ còn 8 giấy tờ, Duyệt giấy tờ vẫn soát đủ 11 mục',()=>{
  const {ctx}=fx();assert.equal(ctx.REQ_DOC.length,8);assert.ok(!ctx.REQ_DOC.some(q=>['sk','tc','lop'].includes(q.k)));assert.equal(ctx.REQ_ALL.length,11);
  assert.match(src,/data-tp-xe><\/div><div data-tt>/);
  assert.ok(ctx.REQ_DOC.some(q=>q.k==='tem'));assert.match(src,/!xeSlot\(x\)\|\|xeSlot\(x\)==='tem'/,'ảnh tem vẫn tính ở Giấy tờ');
});
test('ô có ảnh mở được cả bộ, ô nào cũng thêm được ảnh, dữ liệu không đổi thì không vẽ lại',()=>{
  const {ctx,box}=fx([{bt:1,loai:'TC',ma_file:'TPAX/GTTL/53'},{bt:2,loai:'TC',ma_file:'TPAX/GTTL/53'},{bt:3,loai:'TL',ma_file:'TPAX/GTTL/15'},{bt:9,loai:'TT',ma_file:'X'}]);
  ctx.xePaint();ctx.xePaint();assert.equal(box.n,1);assert.match(box.html,/Thiếu 7</);assert.equal((box.html.match(/<u class="on">/g)||[]).length,2);assert.match(box.html,/Lái trước <b>2<\/b>/);assert.match(box.html,/data-ph-bts="1,2,3"/);assert.equal(box.inputs.length,9);
  ctx.ph={list:[],busy:'list'};ctx.xePaint();assert.equal(box.n,2);assert.equal(box.inputs.length,0);assert.match(box.html,/Đang tải/);
});
test('ảnh vừa thêm hiện ngay ở đầu ô và tính là đã có; ảnh lỗi thì không tính, không lẫn vào bộ xem ảnh',()=>{
  const up=(st,ma)=>({up:'e',bt:'up-e-0',st,loai:'TC',ma_file:'TPAX/GTTL/'+ma,nhom_anh:'x'});
  let {ctx,box}=fx([{bt:1,loai:'TC',ma_file:'TPAX/GTTL/53'}],{pqPhotos:()=>[up('queue','55'),up('queue','53')]});ctx.xePaint();
  assert.match(box.html,/Thiếu 7</);assert.match(box.html,/data-ph-bts="1"/);assert.match(box.html,/Lái trước <b>2<\/b>/);assert.match(box.html,/up-e-0/);assert.doesNotMatch(box.html,/data-ph-open="1"/,'ô hiện ảnh vừa thêm');
  ({ctx,box}=fx([{bt:1,loai:'TC',ma_file:'TPAX/GTTL/53'}],{pqPhotos:()=>[up('error','55')]}));ctx.xePaint();assert.match(box.html,/Thiếu 8</);
  ({ctx,box}=fx([],{pqPhotos:()=>[up('prep','55')],ph:{list:[],busy:'list'}}));ctx.xePaint();assert.match(box.html,/up-e-0/,'đang tải danh sách vẫn thấy ảnh vừa thêm');
});
test('đẩy ảnh: hỏi trước, đúng mã nhóm, gắn xe VCX; không rõ xe thì để chung',()=>{
  const f=n=>Array(n).fill({type:'image/jpeg',name:'a.jpg'});
  let {ctx,sent,toast,box}=fx();ctx.xePaint();box.inputs[2].files=f(15);box.inputs[2].fire({stopPropagation(){}});
  assert.equal(sent[0].n,12);assert.equal(sent[0].o.ask,true);assert.deepEqual(JSON.parse(JSON.stringify(sent[0].o.changes(['p']))),{k:'xe_ls',ma:'TPAX/GTTL/54',label:'Ảnh bên lái sau xe',so_id_doi_tuong:'20',paths:['p']});
  assert.equal(sent[0].o.ma,'TPAX/GTTL/54');assert.equal(toast.length,1);
  ({ctx,sent}=fx([],{ttObjects:()=>[{dt:'30',lh:'TNDS'}]}));ctx.xeUpload('sm',f(1));assert.equal('so_id_doi_tuong' in sent[0].o.changes([]),false);
  ctx.xeUpload('tem',f(1));assert.equal(sent[1].o.changes([]).ma,'TPAX/GTTL/17');
  ctx.xeUpload('sm',[{type:'application/pdf',name:'a.pdf'}]);assert.equal(sent.length,2);
});
