const test=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs');
const C=require('../tasco-remote-check.js');

test('item names map to the photo they require',()=>{
  assert.deepEqual(C.specOf('Cà vẹt xe (2 mặt)'),{kind:'registration',group:'documents',sides:['front','back']});
  assert.equal(C.specOf('Giấy phép lái xe (2 mặt)').kind,'license');
  assert.equal(C.specOf('Căn cước công dân (2 mặt)').kind,'idcard');
  assert.equal(C.specOf('Sổ đăng kiểm xe').kind,'inspection');
  assert.deepEqual(C.specOf('Sổ đăng kiểm xe').sides,[]);
  assert.equal(C.specOf('Tem đăng kiểm xe').kind,'sticker');
  assert.equal(C.specOf('Số khung xe (VIN)').kind,'vin');
  assert.equal(C.specOf('Thông số lốp').kind,'tire');
  assert.equal(C.specOf('Hình ảnh tổng thể xe (4 góc chéo)').corners,true);
  assert.equal(C.specOf('Lốp/Mâm xe').kind,'damage');
  assert.equal(C.specOf('Cản trước').kind,'damage');
  assert.equal(C.specOf('Giấy chứng nhận bảo hiểm').kind,'insurance');
});

test('AI output is parsed per photo, unknown values are dropped and order follows i',()=>{
  const raw='```json\n{"photos":[{"i":2,"kind":"License","side":"BACK","quality":"blur","issue":"chữ nhoè","fields":{"no":"7901 2345 6789","cls":"B2","to":"null"}},{"i":1,"kind":"overall","angle":"front-left","quality":"great","fields":{"plate":"47A-123.45"}}]}\n```';
  const out=C.parse(raw,3);
  assert.equal(out.length,3);
  assert.deepEqual(out[0],{k:'overall',s:'',a:'front_left',q:'ok',f:{plate:'47A-123.45'}});
  assert.deepEqual(out[1],{k:'license',s:'back',a:'',q:'blur',is:'chữ nhoè',f:{no:'7901 2345 6789',cls:'B2'}});
  assert.equal(out[2],null);
  assert.throws(()=>C.parse('Xin lỗi, tôi không đọc được',2));
  assert.equal(C.parse('[{"kind":"vin"}]',1)[0].k,'vin');
});

const items=[
  {name:'Cà vẹt xe (2 mặt)',urls:['cv1','cv2']},
  {name:'Giấy phép lái xe (2 mặt)',urls:['gp1']},
  {name:'Căn cước công dân (2 mặt)',urls:[]},
  {name:'Hình ảnh tổng thể xe (4 góc chéo)',urls:['o1','o2','o3']},
  {name:'Số khung xe (VIN)',urls:['cc1']},
  {name:'Cản trước',urls:['d1']},
  {name:'Sổ đăng kiểm xe',urls:['x1']}
];
const R={
  cv1:{k:'registration',s:'front',a:'',q:'ok',f:{plate:'47A12345',vin:'RLUABC123456789',owner:'NGUYỄN VĂN A'}},
  cv2:{k:'registration',s:'back',a:'',q:'ok'},
  gp1:{k:'license',s:'front',a:'',q:'ok',f:{name:'Trần Văn B',no:'790123456789',cls:'B2',to:'01/01/2026'}},
  o1:{k:'overall',s:'',a:'front_left',q:'ok'},o2:{k:'overall',s:'',a:'front_right',q:'ok'},o3:{k:'overall',s:'',a:'rear_left',q:'ok'},
  cc1:{k:'idcard',s:'front',a:'',q:'ok'},
  d1:{k:'damage',s:'',a:'',q:'blur',is:'rung tay'},
  x1:{k:'inspection',s:'',a:'',q:'ok',f:{no:'KD-998877',to:'10/12/2027'}}
};
test('each item gets Đủ / Thiếu / Cần chụp lại / Sai ảnh with a garage-ready request',()=>{
  const ev=C.evaluate({items,res:u=>R[u],ref:{plate:'47A-123.45',vin:'RLUABC123456789',owner:'Nguyễn Văn A',driver:'Trần Văn B',gplxHang:'B2',accident:'15:30 20/12/2026'},shown:{}});
  const st=Object.fromEntries(ev.items.map(x=>[x.name,x]));
  assert.equal(st['Cà vẹt xe (2 mặt)'].status,'ok');
  assert.equal(st['Giấy phép lái xe (2 mặt)'].status,'missing');
  assert.match(st['Giấy phép lái xe (2 mặt)'].ask,/mặt sau/);
  // CCCD tải nhầm vào mục Số khung: mục CCCD vẫn tính đủ nhưng chỉ còn thiếu mặt sau, mục Số khung bị báo sai ảnh
  assert.equal(st['Căn cước công dân (2 mặt)'].status,'missing');
  assert.match(st['Căn cước công dân (2 mặt)'].notes[0],/mặt sau/);
  assert.equal(st['Số khung xe (VIN)'].status,'wrong');
  assert.match(st['Số khung xe (VIN)'].ask,/CCCD/);
  assert.equal(st['Hình ảnh tổng thể xe (4 góc chéo)'].status,'missing');
  assert.match(st['Hình ảnh tổng thể xe (4 góc chéo)'].notes[0],/sau phải/);
  assert.equal(st['Cản trước'].status,'poor');
  assert.match(st['Cản trước'].ask,/rung tay/);
  assert.equal(st['Sổ đăng kiểm xe'].status,'ok');
  assert.equal(ev.stats.ok,2);assert.equal(ev.stats.total,7);
  assert.deepEqual(ev.mismatches,[]);
  assert.ok(ev.alerts.some(a=>/GPLX hết hạn ngày 01\/01\/2026/.test(a.text)));
  assert.ok(!ev.alerts.some(a=>/Đăng kiểm/.test(a.text)));
  assert.deepEqual(ev.fills.map(f=>f.key).sort(),['dkSo','dkTo','driver','gplxHang','gplxSo','gplxTo','owner','vin']);
  const msg=C.reminder({garage:'Gara Minh Phát',plate:'47A-123.45',link:'https://x.test/?idCa=1'},ev);
  assert.match(msg,/^Chào Gara Minh Phát,/);
  assert.equal((msg.match(/^\d\. /gm)||[]).length,5);
  assert.ok(!/Cà vẹt/.test(msg)&&!/đăng kiểm xe/.test(msg));
  assert.match(msg,/https:\/\/x\.test\/\?idCa=1/);
});

test('mismatches are reported against case data, matching values stay quiet',()=>{
  const ev=C.evaluate({items,res:u=>R[u],ref:{plate:'47A-999.99',vin:'XXX000000111',owner:'Lê Thị C',gplxSo:'790123456789',bh:[{no:'BH1',from:'01/01/2027',to:'31/12/2027'}],accident:'20/12/2026'},shown:{vin:'RLU',owner:'x',driver:'x',gplxSo:'1',gplxHang:'1',gplxTo:'1',dkSo:'1',dkTo:'1'}});
  const labels=ev.mismatches.map(m=>m.label);
  assert.deepEqual(labels,['Biển số','Số khung','Chủ xe']);
  assert.ok(ev.alerts.some(a=>/ngoài hiệu lực bảo hiểm/.test(a.text)));
  assert.deepEqual(ev.fills,[]);
});

test('photos not yet checked keep items pending instead of guessing',()=>{
  const ev=C.evaluate({items:[{name:'Cà vẹt xe (2 mặt)',urls:['a','b']},{name:'Cản sau',urls:['c']}],res:u=>u==='a'?{k:'registration',s:'front',a:'',q:'ok'}:undefined});
  assert.equal(ev.items[0].status,'pending');
  assert.equal(ev.items[1].status,'pending');
  assert.equal(C.reminder({garage:'G',plate:'P'},ev),'');
});

test('plan sends documents first, skips checked photos and caps per item',()=>{
  const p=C.plan([{name:'Cản trước',urls:['d1','d2','d3']},{name:'Cà vẹt xe (2 mặt)',urls:['a','b','c','d','e']}],{done:u=>u==='b'});
  assert.deepEqual(p.map(x=>x.url),['a','c','d','d1','d2']);
  assert.equal(C.batches([1,2,3,4,5,6,7],6).length,2);
  assert.equal(C.batches([1,2,3,4,5,6,7]).length,2);
});

test('mobile.html wires the check card without touching user data on its own',()=>{
  const html=fs.readFileSync('mobile.html','utf8');
  assert.ok(/<script src="tasco-remote-check\.js\?v=\d+"><\/script>/.test(html),'script tag');
  const a=html.indexOf('/* ---------- AI kiểm tra hồ sơ'),b=html.indexOf('/* ---------- hết AI kiểm tra hồ sơ',a);
  assert.ok(a>0&&b>a,'check block present');
  const block=html.slice(a,b);
  assert.ok(block.includes("'/aiKiemTraHoSo'"));
  assert.ok(!/thongTinGiayTo/.test(block),'never overwrites OCR results');
  // chỉ ghi thongTinTaiNan trong hàm áp dụng do người dùng bấm
  const writes=block.match(/fmWrite\([^)]*\)/g)||[];
  assert.ok(writes.every(w=>/aiKiemTraHoSo|thongTinTaiNan/.test(w)||w==="fmWrite(id,'PATCH','',patch)"),writes.join(' | '));
  // lệnh PATCH duy nhất là chuyển ảnh, chỉ đụng hinhAnhGarage/linkAnhGarage của hạng mục
  assert.equal(writes.filter(w=>w==="fmWrite(id,'PATCH','',patch)").length,1);
  for(const k of ['ck-run','ck-apply','ck-msg'])assert.ok(html.includes("k==='"+k+"'"),k);
  const sw=fs.readFileSync('sw.js','utf8');
  assert.match(sw,/tasco-remote-check\.js/);
});

test('speed: thumbnails come from Cloudinary, calls run in parallel on the chosen model',()=>{
  const html=fs.readFileSync('mobile.html','utf8');
  const a=html.indexOf('/* ---------- AI kiểm tra hồ sơ'),b=html.indexOf('/* ---------- hết AI kiểm tra hồ sơ',a),block=html.slice(a,b);
  const m=block.match(/const ckSrc=[^\n]+/);assert.ok(m,'ckSrc');
  const f=new Function('return '+m[0].replace(/^const ckSrc=/,'').replace(/;$/,''))();
  assert.equal(f('https://res.cloudinary.com/demo/image/upload/v1/a.jpg',640),'https://res.cloudinary.com/demo/image/upload/c_limit,w_640,h_640,q_75,f_jpg/v1/a.jpg');
  assert.equal(f('https://res.cloudinary.com/demo/image/upload/s--abc--/v1/a.jpg',640),'');
  assert.equal(f('https://firebasestorage.googleapis.com/x.jpg',640),'');
  assert.ok(block.includes('ckPool(groups,3'));
  // b105: luôn dùng đúng mô hình người dùng chọn, không ép Flash, không tự đổi mô hình khi lỗi
  assert.ok(!block.includes('fast:true'));
  const rv=html.slice(html.indexOf('  async function readVision('),html.indexOf('  async function readIdCard('));
  assert.ok(rv.includes('for(const entry of [selected])')&&!rv.includes('voiceCandidates'));
  for(const fn of ['readInspection','readDocument','readIdCard']){const i=html.indexOf('  async function '+fn+'(');const body=html.slice(i,i+3000);assert.ok(body.includes('for(const entry of [selected])'),fn);}
});

test('photos dumped into one item are searched and credited to the right items',()=>{
  const docs=['cv1','cv2','gp1','gp2','cc1','cc2','dk1','tem1','vin1','lop1','x11'];
  const items=[{name:'Cà vẹt xe (2 mặt)',urls:docs},{name:'Giấy phép lái xe (2 mặt)',urls:[]},{name:'Căn cước công dân (2 mặt)',urls:[]},{name:'Sổ đăng kiểm xe',urls:[]},
    {name:'Tem đăng kiểm xe',urls:[]},{name:'Số khung xe (VIN)',urls:[]},{name:'Thông số lốp',urls:[]},{name:'Cản trước',urls:['d1','d2','d3']}];
  const p=C.plan(items,{done:()=>false});
  assert.equal(p.filter(x=>docs.includes(x.url)).length,11,'all 11 dumped photos are checked');
  assert.equal(p.filter(x=>/^d\d$/.test(x.url)).length,2,'damage items keep their small limit');
  const before=C.evaluate({items,res:()=>undefined});
  assert.ok(before.items.slice(1,7).every(x=>x.status==='pending'),'no premature Thiếu while dumped photos are unchecked');
  const K={cv1:['registration','front'],cv2:['registration','back'],gp1:['license','front'],gp2:['license','back'],cc1:['idcard','front'],cc2:['idcard','back'],dk1:['inspection',''],tem1:['sticker',''],vin1:['vin',''],lop1:['tire',''],x11:['other',''],d1:['damage',''],d2:['damage','']};
  const ev=C.evaluate({items,res:u=>K[u]&&{k:K[u][0],s:K[u][1],a:'',q:'ok'}});
  const st=Object.fromEntries(ev.items.map(x=>[x.name,x]));
  for(const n of ['Cà vẹt xe (2 mặt)','Giấy phép lái xe (2 mặt)','Căn cước công dân (2 mặt)','Sổ đăng kiểm xe','Tem đăng kiểm xe','Số khung xe (VIN)','Thông số lốp','Cản trước'])assert.equal(st[n].status,'ok',n);
  assert.match(st['Giấy phép lái xe (2 mặt)'].notes.join(' '),/Cà vẹt/);
  assert.equal(C.reminder({garage:'G',plate:'P'},ev),'');
  // ảnh không gắn hạng mục cũng được gán
  const ev2=C.evaluate({items:[{name:'Sổ đăng kiểm xe',urls:[]},{name:'Ảnh chưa gắn hạng mục',urls:['dk1'],extra:true}],res:u=>K[u]&&{k:K[u][0],s:'',a:'',q:'ok'}});
  assert.equal(ev2.items.length,1);assert.equal(ev2.items[0].status,'ok');
});

test('card shows the reading model with a button to change it',()=>{
  const html=fs.readFileSync('mobile.html','utf8');
  assert.ok(html.includes('docModelInfo')&&html.includes('function ckModelRow()'));
  assert.ok(html.includes('data-rm="fm-model" aria-label="Chọn mô hình AI đọc ảnh"'));
});

test('AI confidence is kept so unsure photos are only suggested',()=>{
  const out=C.parse('{"photos":[{"i":1,"kind":"license","conf":0.42},{"i":2,"kind":"idcard","conf":"0.9"},{"i":3,"kind":"vin"}]}',3);
  assert.equal(out[0].c,0.42);assert.equal(out[1].c,0.9);assert.equal(out[2].c,undefined);
});

test('photo mover writes only hinhAnhGarage of the changed items and can undo',()=>{
  const html=fs.readFileSync('mobile.html','utf8');
  const a=html.indexOf('  async function ckApplyMoves('),b=html.indexOf('  let ckMoveBusy',a),src=html.slice(a,b);
  assert.ok(a>0&&b>a);
  const photos=it=>{const r=it&&(it.hinhAnhGarage??it.linkAnhGarage);return Array.isArray(r)?r.filter(Boolean):r?[r]:[];};
  let db={hangMucYeuCauAnh:[{tenHangMuc:'Cà vẹt',hinhAnhGarage:['u1','u2','u3']},{tenHangMuc:'GPLX'},{tenHangMuc:'CCCD',linkAnhGarage:'old'}]};
  const writes=[];
  const env={api:{url:async p=>p},fetch:async()=>({ok:true,json:async()=>JSON.parse(JSON.stringify(db.hangMucYeuCauAnh))}),photos,
    fmWrite:async(id,m,p,patch)=>{writes.push(patch);for(const [k,v] of Object.entries(patch)){const [,i,f]=k.split('/');if(v===null)delete db.hangMucYeuCauAnh[i][f];else db.hangMucYeuCauAnh[i][f]=v;}},
    fmRow:()=>null,encodeURIComponent};
  const fn=new Function(...Object.keys(env),src+'\nreturn ckApplyMoves;')(...Object.values(env));
  const moves=[{url:'u2',idx:1,fromKey:'0',toKey:'1'},{url:'u3',idx:2,fromKey:'0',toKey:'2'},{url:'gone',idx:0,fromKey:'0',toKey:'1'}];
  return fn('C',moves,false).then(done=>{
    assert.equal(done.length,2);
    assert.deepEqual(db.hangMucYeuCauAnh[0].hinhAnhGarage,['u1']);
    assert.deepEqual(db.hangMucYeuCauAnh[1].hinhAnhGarage,['u2']);
    assert.deepEqual(db.hangMucYeuCauAnh[2].hinhAnhGarage,['old','u3']);
    assert.equal(db.hangMucYeuCauAnh[2].linkAnhGarage,undefined);
    assert.ok(Object.keys(writes[0]).every(k=>/^hangMucYeuCauAnh\/\d+\/(hinhAnhGarage|linkAnhGarage)$/.test(k)));
    return fn('C',done,true);
  }).then(back=>{
    assert.equal(back.length,2);
    assert.deepEqual(db.hangMucYeuCauAnh[0].hinhAnhGarage,['u1','u2','u3']);
    assert.equal(db.hangMucYeuCauAnh[1].hinhAnhGarage,undefined);
    assert.deepEqual(db.hangMucYeuCauAnh[2].hinhAnhGarage,['old']);
  });
});

test('AI features are admin-only: hidden for normal accounts and blocked in the AI functions',()=>{
  const html=fs.readFileSync('mobile.html','utf8');
  assert.ok(html.includes("document.documentElement.classList.toggle('tasco-ai-on',Boolean(state?.all))"));
  assert.ok(html.includes('window.tascoAiAllowed=()=>window.TascoFeatures?.isAdmin?.()===true;'));
  assert.ok(/html:not\(\.tasco-ai-on\) :is\([^)]*#btnAiSearch[^)]*#navAskBtn[^)]*\)\{display:none!important\}/.test(html));
  // TascoAsk: mọi hàm AI đi qua gate
  const ret=html.slice(html.indexOf('  const gate=fn=>async(...a)=>{if(!aiOK())throw'),html.indexOf('plateKey:plKey,'));
  for(const fn of ['relayIntent','relayTranscribe','readPlate','readInspection','readDocument','readVision','readIdCard','parseLossText','planFromText','suggestInspectionModels','analyzeScene','transcribeForScene','transcribeSegment','transcribeFull','transcribeForLookup'])
    assert.ok(ret.includes(fn+':gate('+fn+')'),fn);
  assert.ok(ret.includes('canTranscribe:async(...a)=>aiOK()?canTranscribe(...a):false'));
  // Tìm bằng AI / hiểu câu bằng AI / chuyển giọng nói bằng AI
  assert.ok(html.includes("async function callIntent(text, brands, signal, catalogMap) {\n                if (!window.tascoAiAllowed?.()) throw"));
  assert.ok(html.includes('return !!(window.tascoAiAllowed?.() && cloudCfg'));
  assert.ok(html.includes("if(view==='ask'&&!window.tascoAiAllowed?.())"));
  // Giám định từ xa
  const a=html.indexOf('<script id="tascoRemote">'),rm=html.slice(a,html.indexOf('</script>',a));
  for(const s of ["async function ckRun(id,full){\n    if(!aiOK())","async function fmReadDocs(id,target=null){\n    if(!aiOK())","async function ckMove(id,auto){\n    if(!aiOK())","async function ckApply(id,b){\n    if(!aiOK())"])assert.ok(rm.includes(s),s);
});

test('sheets opened from the remote detail sit above it and follow the visible viewport (b109)',()=>{
  const html=fs.readFileSync('mobile.html','utf8');
  const zi=re=>+(html.match(re)||[])[1];
  const detail=zi(/\n\.rb-ov\{position:fixed;inset:0;z-index:(\d+)/),base=zi(/\n\.dr-sheet-bg\{position:fixed;inset:0;z-index:(\d+)/);
  assert.ok(base<detail,'lỗi gốc: bảng trượt thấp hơn màn chi tiết');
  assert.ok(zi(/\n\.rb-ov~\.dr-sheet-bg\{z-index:(\d+)\}/)>detail);
  assert.ok(zi(/\n\.rm-cks-bg\{z-index:(\d+)\}/)>99999,'trên mọi lớp phủ của Giám định từ xa');
  assert.ok(zi(/\n\.rm-ov~\.tp-cf-sheet\{z-index:(\d+)\}/)>detail);
  assert.ok(html.includes(".rm-cks-bg.is-vv,.rm-vv.is-vv{bottom:auto;height:var(--rm-vvh,100%);top:var(--rm-vvt,0px)}"));
  assert.ok(/\.rm-cks-b textarea\{[^}]*font:500 15px/.test(html));
  assert.ok(/name="viewport" content="[^"]*maximum-scale=1/.test(html),'viewport khoá phóng to nên ô 15px không làm iPhone tự phóng to');
  const a=html.indexOf('<script id="tascoRemote">'),rm=html.slice(a,html.indexOf('</script>',a));
  assert.ok(rm.includes('unfit=vvFit(bg,sh);sheetSwipe(sh,end,{bg});'));
  assert.ok(rm.includes("document.body.appendChild(el);mdEl=el;vvFit(el);"));
  assert.ok(rm.includes('if(ckSheetEnd)ckSheetEnd();'),'chỉ một bảng soạn tin cùng lúc');
});

test('reminder sheet uses the standard sheet: one grab, title with close, swipe down to close (b110)',()=>{
  const html=fs.readFileSync('mobile.html','utf8');
  const a=html.indexOf('<script id="tascoRemote">'),rm=html.slice(a,html.indexOf('</script>',a));
  const ck=rm.slice(rm.indexOf('function ckMsg('),rm.indexOf('/* ---------- hết AI kiểm tra hồ sơ'));
  assert.ok(!ck.includes('rb-grab'),'chỉ một thanh kéo (của .dr-sheet)');
  assert.ok(ck.includes('<div class="dr-sheet-h"><h4 id="rmCksT">Tin nhắc garage bổ sung</h4><button type="button" data-ck="close" aria-label="Đóng">'));
  assert.ok(ck.includes("if(b.dataset.ck==='close')return end();"));
  for(const s of ["sheetSwipe(bg.querySelector('.tp-cf'),()=>end(false),{bg})","sheetSwipe(el.querySelector('.rm-fms'),()=>{el.remove();","sheetSwipe(el.querySelector('.rm-fms'),()=>fmClose(),{headOnly:true})"])assert.ok(rm.includes(s),s);
  const sw=rm.slice(rm.indexOf('function sheetSwipe('),rm.indexOf('/* b109: bảng trượt bám'));
  assert.ok(sw.includes("if(t.closest('textarea,input,select,[contenteditable=\"true\"]'))return;"),'không đóng khi kéo trong ô soạn');
  assert.ok(sw.includes("if(!head(t)&&scrolled(t))return;"),'nội dung còn cuộn lên được thì không đóng');
});
test('reminder wording keeps sentence case mid-sentence',()=>{
  assert.equal(C.lc1('Không đọc rõ số khung'),'không đọc rõ số khung');
  assert.equal(C.lc1('VIN mờ'),'VIN mờ');
  const ev=C.evaluate({items:[{name:'Số khung xe (VIN)',urls:['u1']}],res:u=>u==='u1'?{k:'vin',s:'',a:'',q:'blur',is:'Không đọc rõ số khung'}:undefined});
  const msg=C.reminder({garage:'G',plate:'48C08607'},ev);
  assert.ok(msg.includes('ảnh không đọc rõ số khung'),msg);
});

test('GPLX theo quy định mới: cần màn hình VNeID/VNeTraffic có điểm (b112)',()=>{
  const N='Giấy phép lái xe trên VNeID/VNeTraffic (có điểm)';
  assert.deepEqual(C.specOf(N),{kind:'license',group:'documents',sides:[],points:true});
  assert.equal(C.specOf('Giấy phép lái xe (2 mặt)').points,false,'hồ sơ cũ giữ yêu cầu 2 mặt');
  const p=C.normPhoto({kind:'license',src:'app',fields:{no:'790123456789',pts:'10/12 điểm',st:'Còn hiệu lực'}});
  assert.equal(p.app,1);assert.equal(p.f.pts,10);assert.equal(p.f.st,'Còn hiệu lực');
  assert.equal(C.normPhoto({kind:'license',fields:{pts:'nhiều'}}).f,undefined,'điểm không phải số thì bỏ');
  assert.equal(C.normPhoto({kind:'idcard',fields:{st:'x'}}).f,undefined,'tình trạng chỉ cho GPLX');
  const ev=(res,urls)=>C.evaluate({items:[{name:N,urls}],res:u=>res[u],ref:{gplxSo:'790123456789'}});
  /* chỉ có thẻ 2 mặt: thiếu màn hình điểm */
  let e=ev({a:{k:'license',s:'front',q:'ok'},b:{k:'license',s:'back',q:'ok'}},['a','b']);
  assert.equal(e.items[0].status,'missing');assert.match(e.items[0].ask,/VNeID hoặc VNeTraffic.*số điểm còn lại/);
  /* màn hình app nhưng không thấy điểm */
  e=ev({a:{k:'license',q:'ok',app:1,f:{no:'790123456789'}}},['a']);
  assert.equal(e.items[0].status,'missing');assert.match(e.items[0].notes[0],/chưa thấy rõ số điểm/);
  /* đủ: màn hình có điểm */
  e=ev({a:{k:'license',q:'ok',app:1,f:{no:'790123456789',pts:9}}},['a']);
  assert.equal(e.items[0].status,'ok');assert.ok(e.alerts.some(a=>a.level==='info'&&/9\/12 điểm/.test(a.text)));
  /* hết điểm, bị thu hồi, lệch số GPLX */
  e=ev({a:{k:'license',q:'ok',app:1,f:{no:'111111111111',pts:0,st:'Bị thu hồi'}}},['a']);
  assert.ok(e.alerts.some(a=>a.level==='bad'&&/0\/12 điểm/.test(a.text)));
  assert.ok(e.alerts.some(a=>a.level==='bad'&&/Bị thu hồi/.test(a.text)));
  assert.ok(e.mismatches.some(m=>m.label==='Số GPLX'));
  /* chưa có ảnh: tin nhắc garage nói rõ cần màn hình điểm */
  const msg=C.reminder({garage:'G',plate:'48C08607'},C.evaluate({items:[{name:N,urls:[]}],res:()=>undefined}));
  assert.match(msg,/chụp màn hình GPLX trên ứng dụng VNeID hoặc VNeTraffic/);
  assert.match(C.PROMPT,/VNeID hoặc VNeTraffic/);assert.match(C.PROMPT,/pts \(/);
  /* mẫu hạng mục mới trong app */
  const html=fs.readFileSync('mobile.html','utf8');
  assert.ok(html.includes("const TPL={full:['Đăng ký xe (2 mặt)','Giấy phép lái xe trên VNeID/VNeTraffic (có điểm)',"));
});
