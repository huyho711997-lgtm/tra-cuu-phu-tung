const fs=require('fs'), vm=require('vm'), assert=require('assert'), path=require('path');
const p=path.resolve(process.argv[2]||'.')+'/';
const mp=p+'manifest.json', fp=p+'kho-gia-cloud.js';
assert.strictEqual(JSON.parse(fs.readFileSync(mp,'utf8')).version,'1.35.109','Cần extension 1.35.109');
let code=fs.readFileSync(fp,'utf8');
const anchor='  async function jobTtPhoto(job, tabs, auth) {';
assert(code.includes(anchor));
const selector=String.raw`  // Chỉ kiểm tra khả năng trang, không gọi API hay ghi dữ liệu.
  async function selectTtPhotoTab(tabs) {
    const eligible=tabs.filter(t=>t.id&&/^https:\/\/claim\.tpax\.vn\//i.test(t.url||'')&&!/login|dang-nhap|logout/i.test(t.url||''));
    eligible.sort((a,b)=>Number(/\/CarClaim\/CarInvestigation/i.test(b.url))-Number(/\/CarClaim\/CarInvestigation/i.test(a.url))||Number(!!b.active)-Number(!!a.active));
    for(const tab of eligible.slice(0,12)){
      try{
        const o=await chrome.scripting.executeScript({target:{tabId:tab.id},world:'MAIN',func:()=>{
          return typeof _service!=='undefined'&&!!_service&&typeof _service.classifyCategoriesDamage==='function'&&typeof _service.getDetail==='function'&&typeof CONSTANT_PM!=='undefined';
        }});
        if(o?.[0]?.result===true)return tab;
      }catch(_){}
    }
    throw Error('Chưa tìm được tab Hồ sơ giám định có đầy đủ chức năng lưu hạng mục. Không tải ảnh. Mở hồ sơ giám định trên máy trung gian rồi kiểm tra lại.');
  }
`;
code=code.replace(anchor,selector+anchor);
const start=code.indexOf(anchor), end=code.indexOf('\n  }',start);
assert(end>start);
let f=code.slice(start,end);
const reserve='      const tag = ';
assert(f.includes(reserve));
f=f.replace(reserve,'      const readyTab=await selectTtPhotoTab(tabs);\n'+reserve);
const begin=f.indexOf('      // Chỉ thử tab khác'), loop=f.indexOf('      for (const tab of tabs.slice(0, 3)) {'), after=f.indexOf('      if (!res)',loop);
assert(loop>0&&after>loop);
f=f.slice(0,loop)+String.raw`      // Chỉ gọi thao tác ghi một lần trong tab đã kiểm tra; tuyệt đối không thử lại nếu chưa rõ kết quả.
      const o=await chrome.scripting.executeScript({target:{tabId:readyTab.id},world:'MAIN',func:ttPhotoInTab,args:[item,ch,files]});
      res=o?.[0]?.result;
`+f.slice(after);
code=code.slice(0,start)+f+code.slice(end);
new vm.Script(code);
(async()=>{
 const calls=[];
 const cx={chrome:{scripting:{executeScript:async({target,world})=>{assert.equal(world,'MAIN');calls.push(target.tabId);return [{result:target.tabId===7}];}}}};
 vm.createContext(cx);vm.runInContext(selector,cx);
 const tabs=[{id:1,url:'https://claim.tpax.vn/Home',active:true},{id:2,url:'https://claim.tpax.vn/login'},{id:3,url:'https://claim.tpax.vn/CarClaim/CarInvestigation'},{id:7,url:'https://claim.tpax.vn/CarClaim/CarInvestigation'}];
 assert.equal((await cx.selectTtPhotoTab(tabs)).id,7);assert.deepEqual(calls,[3,7]);
 await assert.rejects(()=>cx.selectTtPhotoTab(tabs.filter(t=>t.id!==7)),/Không tải ảnh/);
 const stamp=new Date().toISOString().replace(/[:.]/g,'-');
 fs.copyFileSync(fp,fp+'.pre-photo-110-'+stamp+'.bak');fs.copyFileSync(mp,mp+'.pre-photo-110-'+stamp+'.bak');
 const manifest=fs.readFileSync(mp,'utf8').replace(/"version"\s*:\s*"1\.35\.109"/,'"version": "1.35.110"');
 fs.writeFileSync(fp,code);fs.writeFileSync(mp,manifest);
 console.log('PASS: ưu tiên trang giám định, bỏ qua tab không có hàm, không lặp thao tác ghi. Installed 1.35.110');
})().catch(e=>{console.error(e.message);process.exitCode=1;});
