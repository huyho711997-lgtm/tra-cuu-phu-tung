const test=require('node:test'),assert=require('node:assert'),fs=require('fs'),path=require('path');
const html=fs.readFileSync(path.join(__dirname,'..','mobile.html'),'utf8');
const cut=(a,b)=>{const i=html.indexOf(a),j=html.indexOf(b,i);assert.ok(i>0&&j>i,a);return html.slice(i,j);};
function load(now){
  const store=new Map(),localStorage={getItem:k=>store.has(k)?store.get(k):null,setItem:(k,v)=>store.set(k,v),removeItem:k=>store.delete(k)};
  const clock={t:now||1000},D={now:()=>clock.t};
  const src=cut("var TRY='tasco_applock_try';",'var DEL=')+cut('var waitTimer=0;','/* Quên mã');
  const api=new Function('localStorage','window','crypto','TextEncoder','btoa','atob','Date','setInterval','clearInterval','var cfg={};function kind(){return "Face ID"}\n'+src+'\nreturn {cfg,makePin,weakPin,checkPin,tries};')(localStorage,{crypto,TextEncoder},crypto,TextEncoder,btoa,atob,D,()=>0,()=>{});
  return {...api,clock};
}
const pad=()=>({disabled:false,msg:'',reset(){},disable(v){this.disabled=v;},say(t){this.msg=t;},bad(t){this.msg=t;}});

test('mật mã lưu dạng băm có muối, không lưu mã gốc',async()=>{
  const m=load(),a=await m.makePin('258013'),b=await m.makePin('258013');
  assert.ok(!JSON.stringify(a).includes('258013'));assert.notStrictEqual(a.hash,b.hash);
});
test('chặn mã dễ đoán',()=>{const m=load();for(const c of ['000000','123456','654321'])assert.ok(m.weakPin(c),c);assert.ok(!m.weakPin('258013'));});
test('sai 5 lần phải chờ, đang chờ thì mã đúng cũng không mở; hết giờ mới mở',async()=>{
  const m=load(),p=pad();m.cfg.method='pin';m.cfg.pin=await m.makePin('258013');
  for(let i=0;i<5;i++)assert.strictEqual(await m.checkPin('111222',p),false);
  assert.strictEqual(m.tries().until-m.clock.t,30000);assert.ok(p.disabled);
  assert.strictEqual(await m.checkPin('258013',p),false);
  m.clock.t+=31000;assert.strictEqual(await m.checkPin('258013',p),true);assert.strictEqual(m.tries().n,0);
});
