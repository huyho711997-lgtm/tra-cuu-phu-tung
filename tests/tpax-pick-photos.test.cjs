// b211: nút thêm ảnh trong Hồ sơ TPAX mở thẳng thư viện ảnh khi app iPhone có hàm native
const test=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),os=require('node:os'),path=require('node:path'),vm=require('node:vm');
const src=fs.readFileSync(require.resolve('../tasco-tpax-claims.js'),'utf8');
const a=src.indexOf('  const PICK_ATTR='),code=src.slice(a,src.indexOf('  function tpToast(',a));
function fx(plugin,others=[]){
  const toast=[];let h;
  class DT{constructor(){this.files=[];this.items={add:f=>this.files.push(f)};}}
  const ctx={root:{Capacitor:plugin&&{isNativePlatform:()=>true,Plugins:{CameraPreview:plugin}}},document:{addEventListener:(t,f,c)=>{assert.equal(c,true);h=f;},querySelectorAll:()=>others},tpToast:t=>toast.push(t),DataTransfer:DT,File,Event,atob,Uint8Array};
  vm.createContext(ctx);vm.runInContext(code,ctx);
  const input=(attr,v,o={})=>({multiple:true,isConnected:true,fired:0,matches:()=>true,hasAttribute:n=>n===attr,getAttribute:()=>v,dispatchEvent(){this.fired++;},...o});
  const click=async i=>{const e={target:i,stop:0,preventDefault(){this.stop++;}};await h(e);return e.stop;};
  return {input,click,toast};
}
test('app có hàm native: chặn menu iOS, đưa ảnh vào đúng ô, đúng giới hạn; bấm hủy thì không làm gì',async()=>{
  const asked=[];let photos=[{name:'IMG_1.jpg',data:btoa('abc')},{name:'IMG_2.jpg',data:btoa('d')}];
  const f=fx({tascoPickPhotos:async o=>{asked.push(o.limit);return {photos,failed:1};}}),i=f.input('data-xeadd','lt');
  assert.equal(await f.click(i),1);assert.equal(i.fired,1);assert.equal(i.files.length,2);assert.equal(i.files[0].size,3);assert.equal(i.files[0].type,'image/jpeg');assert.match(f.toast[0],/1 ảnh/);
  photos=[];const j=f.input('data-ttadd','0');await f.click(j);assert.equal(j.fired,0);assert.deepEqual(asked,[12,24]);
});
test('ô bị vẽ lại trong lúc chọn: ảnh vào ô mới cùng mục',async()=>{
  const nu={getAttribute:()=>'3',fired:0,dispatchEvent(){this.fired++;}},f=fx({tascoPickPhotos:async()=>({photos:[{data:btoa('a')}]})},[nu]),i=f.input('data-ttadd','3',{isConnected:false});
  await f.click(i);assert.equal(nu.fired,1);assert.equal(i.fired,0);
});
test('trình duyệt, app cũ hoặc ô chọn tệp khác: giữ nguyên cách cũ',async()=>{
  for(const p of [null,{}]){const f=fx(p);assert.equal(await f.click(f.input('data-xeadd','lt')),0);}
  const f=fx({tascoPickPhotos:async()=>{throw Error('không gọi');}});assert.equal(await f.click(f.input('data-up','ho_so')),0);
});
test('vá plugin camera: thêm đúng một hàm, chạy lại không vá trùng, chung với hàm lưu ảnh',async()=>{
  const dir=fs.mkdtempSync(path.join(os.tmpdir(),'pick-')),f=path.join(dir,'Plugin.swift');
  fs.writeFileSync(f,'        CAPPluginMethod(name: "capture", returnType: CAPPluginReturnPromise),\n    @objc func startRecordVideo(_ call: CAPPluginCall) {\n');
  process.env.PHOTOS_PLUGIN_DIR=dir;
  const {patchPicker}=await import('../native/scripts/patch-picker.mjs'),{patchPhotos}=await import('../native/scripts/patch-photos.mjs');
  await patchPhotos();await patchPicker();await patchPicker();
  const s=fs.readFileSync(f,'utf8');assert.equal(s.split('func tascoPickPhotos').length,2);assert.equal(s.split('name: "tascoPickPhotos"').length,2);assert.match(s,/func tascoSaveToPhotos/);assert.ok(fs.existsSync(path.join(dir,'TascoPhotoPicker.swift')));
});
