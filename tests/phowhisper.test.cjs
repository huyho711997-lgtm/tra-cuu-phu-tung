const test=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),vm=require('node:vm');
const P=require('../tasco-phowhisper.js');
const html=fs.readFileSync('mobile.html','utf8');

test('địa chỉ PhoWhisper: cùng máy Tailscale với Antigravity, cổng 8444; địa chỉ tự đặt phải là https sạch',()=>{
  assert.equal(P.baseFor('https://desktop-c297lue.tail1234.ts.net:8443/v1',''),'https://desktop-c297lue.tail1234.ts.net:8444');
  assert.equal(P.baseFor('http://127.0.0.1:8045',''),'');
  assert.equal(P.baseFor('https://evil.example.com',''),'');
  assert.equal(P.baseFor('','https://may.tail.ts.net:9000/'),'https://may.tail.ts.net:9000');
  assert.equal(P.baseFor('https://a.ts.net','https://u:p@x.ts.net'),'');
  assert.equal(P.baseFor('https://a.ts.net','http://x.ts.net'),'');
});

test('nối câu: viết hoa đầu đoạn và sau dấu chấm, dấu phẩy dính chữ trước, bỏ câu "ma" của Whisper',()=>{
  let s='';
  s=P.join(s,'hồ sơ 47B-235.93, gara báo cản trước 4 triệu 2,');
  s=P.join(s,'đèn pha trái 3 triệu 8.');
  s=P.join(s,'giá này có cao không?');
  assert.equal(s,'Hồ sơ 47B-235.93, gara báo cản trước 4 triệu 2, đèn pha trái 3 triệu 8. Giá này có cao không?');
  assert.equal(P.join('Xin chào',', anh'),'Xin chào, anh');
  assert.equal(P.join('Cản trước','Hãy subscribe cho kênh để ủng hộ'),'Cản trước');
  assert.equal(P.tidy('  đèn   hậu  '),'đèn hậu');
  assert.equal(P.join('',''),'');
});

test('dò máy trung gian: chỉ nhận đúng dịch vụ phowhisper, nhớ kết quả 5 phút khi có và 30 giây khi không',async()=>{
  P.forget();let calls=0,now=1000;
  const f=async url=>{calls++;assert.match(url,/\/health$/);return {ok:true,json:async()=>({ok:true,service:'phowhisper',model:'model'})};};
  assert.equal(await P.ready('https://m.ts.net:8444',{fetch:f,now:()=>now}),true);
  now+=200000;assert.equal(await P.ready('https://m.ts.net:8444',{fetch:f,now:()=>now}),true);assert.equal(calls,1);
  now+=200000;await P.ready('https://m.ts.net:8444',{fetch:f,now:()=>now});assert.equal(calls,2);
  P.forget();calls=0;
  const bad=async()=>{calls++;return {ok:true,json:async()=>({ok:true,service:'doc-converter'})};};
  assert.equal(await P.ready('https://m.ts.net:8444',{fetch:bad,now:()=>now}),false);
  assert.equal(await P.ready('https://m.ts.net:8444',{fetch:bad,now:()=>now+10000}),false);assert.equal(calls,1);
  assert.equal(await P.ready('https://m.ts.net:8444',{fetch:bad,now:()=>now+40000}),false);assert.equal(calls,2);
  const down=async()=>{throw new TypeError('Load failed');};
  assert.equal(await P.ready('https://x.ts.net:8444',{fetch:down,force:true}),false);
  assert.equal(await P.ready('',{fetch:f}),false);P.forget();
});

test('gửi một câu: POST /stt kèm gợi ý từ vựng, lỗi máy chủ báo đúng lời máy chủ',async()=>{
  let seen;
  const f=async(url,o)=>{seen={url,o};return {ok:true,json:async()=>({text:' đèn pha trái ',ms:840})};};
  const r=await P.stt({type:'audio/mp4'},{base:'https://m.ts.net:8444',fetch:f});
  assert.deepEqual(r,{text:'đèn pha trái',ms:840});
  assert.match(seen.url,/^https:\/\/m\.ts\.net:8444\/stt\?prompt=/);
  assert.equal(seen.o.method,'POST');assert.equal(seen.o.headers['Content-Type'],'audio/mp4');
  assert.ok(decodeURIComponent(seen.url.split('prompt=')[1]).includes('cản trước'));
  const e=async()=>({ok:false,status:503,json:async()=>({error:'Mô hình đang nạp, thử lại sau ít giây.'})});
  await assert.rejects(()=>P.stt({},{base:'https://m.ts.net:8444',fetch:e}),/Mô hình đang nạp/);
});

test('cắt câu: nói ≥0,5 giây rồi im 0,9 giây thì cắt; không đo được âm lượng thì cắt theo 6 giây',()=>{
  const c=P.makeCutter();let t=0;c.start(0);
  const step=rms=>{t+=60;return c.step({now:t,rms,elapsed:t});};
  for(let i=0;i<9;i++)step(0.004);            // nửa giây đầu: đo ồn nền
  assert.ok(c.threshold>=0.018&&c.threshold<=0.06);
  let cut=false;for(let i=0;i<12;i++)cut=step(0.2).cut||cut;   // nói 0,72 giây
  assert.equal(cut,false);
  let at=0;for(let i=0;i<20&&!at;i++)if(step(0.003).cut)at=t;
  assert.ok(at>0,'phải cắt khi ngừng nói');
  const b=P.makeCutter();b.start(0);let r,tt=0,cuts=0;
  for(let i=0;i<120;i++){tt+=60;r=b.step({now:tt,rms:0,elapsed:tt,running:false});if(r.cut){cuts++;b.start(tt);}}
  assert.equal(b.blind,true);assert.ok(cuts>=1);assert.equal(r.keep,true);
});

test('app: nạp tasco-phowhisper.js và Trợ lý AI có trạng thái nghe PhoWhisper, chữ vào ô chat chứ không tự gửi',()=>{
  assert.match(html,/<script src="tasco-phowhisper\.js\?v=474-danh-thuc"><\/script>/);
  assert.match(html,/const phoP=phoBase\(true\);/);
  assert.match(html,/if\(phoUrl&&window\.TascoPho\)\{phoStart\(stream,ctx0,phoUrl\);return;\}/);
  assert.match(html,/else if\(k==='micstop'\)\{if\(S\.voice&&S\.voice\.phase==='live'\)phoStop\(\);else voiceStop\(\);\}/);
  assert.match(html,/\.ak-rec\.is-live,\.ak-rec\.is-livebusy\{display:block/);
});

function phoCtx(textOut){
  const start=html.indexOf('  /* ---------- b473: PhoWhisper'),end=html.indexOf('  function voiceStop(){',start);
  assert.ok(start>0&&end>start);
  const el=()=>({textContent:'',innerHTML:'',scrollTop:0,scrollHeight:0,classList:{remove(){},add(){},toggle(){}},remove(){},before(){},setAttribute(){},querySelector:()=>el()});
  const nodes={};
  const c={S:{voice:null,draft:'Giá ',uid:'u1',messages:[]},B:{},IC:{check:'✓',x:'x'},VOICE_BARS:4,toasts:[],composerPainted:0,
    esc:s=>String(s),fmtClock:s=>'0:'+String(s).padStart(2,'0'),live:()=>true,agyBase:()=>'https://m.ts.net',
    $:sel=>nodes[sel]||(nodes[sel]=el()),paintVoice(){},updateSend(){},toast(t){c.toasts.push(t);},
    document:{querySelectorAll:()=>[],createElement:()=>el()},
    setInterval:()=>1,clearInterval(){},Date,
    window:{TascoPho:{join:P.join,forget(){},live:o=>({stop:async()=>{o.onText(textOut,{ms:900});return textOut;},cancel(){}})}}};
  c.paintComposer=()=>{c.composerPainted++;};
  vm.createContext(c);
  vm.runInContext(html.slice(start,end)+';this.phoStart=phoStart;this.phoStop=phoStop;this.phoUndo=phoUndo;this.getPho=()=>pho;',c);
  return c;
}
test('app: bấm ✓ thì chữ PhoWhisper nối vào nội dung đang gõ, có Hoàn tác trả lại như cũ',async()=>{
  const c=phoCtx('đèn pha trái bao nhiêu?');
  c.phoStart({getTracks:()=>[]},null,'https://m.ts.net:8444');
  assert.equal(c.S.voice.phase,'live');
  await c.phoStop();
  assert.equal(c.S.voice,null);
  assert.equal(c.S.draft,'Giá đèn pha trái bao nhiêu?');
  assert.ok(c.composerPainted>=1);
  assert.equal(c.S.phoDone.prev,'Giá ');
  c.phoUndo();
  assert.equal(c.S.draft,'Giá ');assert.equal(c.S.phoDone,null);
});
test('app: không nghe được chữ nào thì báo, không đổi nội dung ô chat',async()=>{
  const c=phoCtx('');
  c.phoStart({getTracks:()=>[]},null,'https://m.ts.net:8444');
  await c.phoStop();
  assert.equal(c.S.draft,'Giá ');
  assert.match(c.toasts[0],/Không nghe rõ/);
});

test('dò máy trung gian: bấm micro thì hỏi lại dù lần trước lỗi, nhiều lần gọi cùng lúc chỉ gửi một yêu cầu',async()=>{
  P.forget();let calls=0,up=false;
  const f=async()=>{calls++;await new Promise(r=>setTimeout(r,5));if(!up)throw new TypeError('Load failed');return {ok:true,json:async()=>({ok:true,service:'phowhisper'})};};
  const [a,b]=await Promise.all([P.ready('https://m.ts.net:8444',{fetch:f}),P.ready('https://m.ts.net:8444',{fetch:f})]);
  assert.equal(a,false);assert.equal(b,false);assert.equal(calls,1);
  up=true;
  assert.equal(await P.ready('https://m.ts.net:8444',{fetch:f}),false);assert.equal(calls,1);   // còn nhớ "chưa được" 30 giây
  assert.equal(await P.ready('https://m.ts.net:8444',{fetch:f,retryBad:true}),true);assert.equal(calls,2);
  assert.equal(await P.ready('https://m.ts.net:8444',{fetch:f,retryBad:true}),true);assert.equal(calls,2);   // được rồi thì nhớ 5 phút
  P.forget();
});
test('app: mở Trợ lý AI thì dò sẵn PhoWhisper; không kết nối được thì báo một lần và dùng Gemini',()=>{
  assert.match(html,/paintTop\(\);paintThread\(\);paintComposer\(true\);\n    if\(S\.needEnd&&S\.messages\.length\)scrollToEnd\(\);\n    phoWarm\(\);/);
  assert.match(html,/Chưa kết nối được PhoWhisper trên máy trung gian/);
});
