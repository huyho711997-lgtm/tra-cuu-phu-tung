const test=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs');
const vm=require('node:vm');
const source=fs.readFileSync(require.resolve('../tasco-tpax-claims.js'),'utf8');
const take=(a,b)=>source.slice(source.indexOf(a),source.indexOf(b,source.indexOf(a)));
function fixture(enabled){
  const row={so_hs:'TPAX/TEST',bien_xe:'48A30764',gara:'Gara mẫu',pt_hoan_thanh:40,trang_thai:'Đã giám định chi tiết'};
  const el={innerHTML:'',addEventListener(){}};const calls=[];
  const ctx={root:enabled?{TascoRemote:{create:p=>calls.push(['create',p])},tascoGo:v=>calls.push(['go',v])}:{},
    rows:[row],openSo:'',dvTab:'',edSec:0,edBusy:false,
    document:{createElement:()=>el,body:{appendChild(){}},documentElement:{classList:{add(){}}}},
    I:{back:'<svg/>',imgs:'<svg/>',up:'<svg/>',gear:'<svg/>'},RMI:'<svg/>',TI:{},esc:String,gname:()=>'',dmy:()=>'',closeDetail(){},onChange(){},paintFiles(){},loadExtra(){},phLoad(){},
    recBySo:{[row.so_hs]:{data:{}}},tnVals:{},edOver:{},remotePrefill:r=>({bienSo:r.bien_xe,gara:r.gara}),close:()=>calls.push(['close'])};
  vm.createContext(ctx);
  vm.runInContext(take('  function openDetail(so){','  function closeDetail()')+take('  async function remoteNew(){','  /* ---------- Xem tất cả ảnh/tệp'),ctx);
  ctx.openDetail(row.so_hs);
  return {el,ctx,calls};
}
test('nút tạo Giám định từ xa duy nhất trong header; giữ các thao tác khác',()=>{
  const {el}=fixture(true),header=el.innerHTML.match(/<header[\s\S]*?<\/header>/)[0],body=el.innerHTML.split('</header>')[1];
  assert.match(header,/data-rm-new aria-label="Tạo hồ sơ giám định từ xa"/);
  assert.equal((el.innerHTML.match(/data-rm-new/g)||[]).length,1);
  assert.doesNotMatch(body,/data-rm-new|tp-rmnew/);
  for(const attr of ['data-dclose','data-all-open','data-up-open','data-an-settings'])assert.ok(header.includes(attr));
  assert.match(body,/data-dp="duyet"/);
  assert.doesNotMatch(fixture(false).el.innerHTML,/data-rm-new/);
});
test('nút vẫn mở form điền sẵn, không tự lưu',async()=>{
  const {ctx,calls}=fixture(true);
  assert.match(source,/if\(e\.target\.closest\('\[data-rm-new\]'\)\)return remoteNew\(\);/);
  await ctx.remoteNew();
  assert.deepEqual(calls,[['create',{bienSo:'48A30764',gara:'Gara mẫu'}],['close'],['go','remote']]);
});
