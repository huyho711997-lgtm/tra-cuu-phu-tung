
const fs=require("fs"),vm=require("vm"),assert=require("assert"),p=require("path").resolve(process.argv[2]||".")+"/";
assert.strictEqual(JSON.parse(fs.readFileSync(p+"manifest.json","utf8")).version,"1.35.108","Chỉ vá extension 1.35.108");
let s=fs.readFileSync(p+"kho-gia-cloud.js","utf8");
function replaceRange(from,to,replacement){assert(from>=0&&to>from);s=s.slice(0,from)+replacement+s.slice(to);}
const base=s.indexOf("async function remotePrereqInTab("),postStart=s.indexOf("  const post=async(path,body)=>{",base),postEnd=s.indexOf("  const read=async()=>{",postStart);
replaceRange(postStart,postEnd,String.raw`  const fail=(code,message)=>Object.assign(Error(message),{remoteCode:code});
  const post=async(path,body)=>{
    const token=document.querySelector('meta[name="csrf-token"]')?.content;
    if(!token)throw fail('auth','Tab TPAX chưa có phiên đăng nhập hợp lệ.');
    let r;
    try{r=await fetch(path,{method:'POST',credentials:'same-origin',cache:'no-store',headers:{'Content-Type':'application/json; charset=utf-8','X-Requested-With':'XMLHttpRequest',RequestVerificationToken:token},body:JSON.stringify(body),signal:AbortSignal.timeout(15000)});}
    catch(_){throw fail('network','TPAX phản hồi quá lâu hoặc mất kết nối.');}
    if(r.status===401||r.status===428||/dang-nhap|PageNotFound|\/home\/logout/i.test(r.url||''))throw fail('auth','Phiên đăng nhập TPAX đã hết hạn. Mở tab TPAX và đăng nhập lại.');
    if(r.status===403)throw fail('permission','TPAX từ chối đọc hồ sơ (HTTP 403). Kiểm tra phiên đăng nhập/quyền.');
    if(!r.ok)throw fail(r.status===429||r.status>=500?'network':'http','TPAX không trả dữ liệu (HTTP '+r.status+').');
    let j;try{j=await r.json();}catch(_){throw fail('auth','TPAX trả trang đăng nhập hoặc dữ liệu không hợp lệ.');}
    if(j.state_info?.status!=='OK')throw fail('rejected','TPAX không xác nhận yêu cầu đọc trực tiếp.');
    return j;
  };
`);
const st=s.indexOf("  let current=await read();",base),en=s.lastIndexOf("\n}",s.indexOf("function remotePrereqOK",st));
replaceRange(st,en,"  try {\n"+s.slice(st,en)+"\n  }catch(e){return {v:0,error_code:e?.remoteCode||'data',message:String(e?.message||'TPAX chưa trả dữ liệu.').slice(0,220)};}");
const from=s.indexOf("  // Writes are never retried in a second tab after invocation.",s.indexOf("async function runRemotePrereq(")),to=s.lastIndexOf("\n}",s.indexOf("async function enforceRemotePrereq",from));
replaceRange(from,to,String.raw`   // Chọn tab đang đăng nhập và trả về đúng hồ sơ, không đoán theo tab đầu.
   const eligible=tabs.filter(tab=>{try{const u=new URL(tab.url||'');return u.origin==='https://claim.tpax.vn'&&!/dang-nhap|PageNotFound|\/home\/logout/i.test(u.pathname);}catch(_){return false;}});
   eligible.sort((a,b)=>Number(b.id===remotePrereqTabId)-Number(a.id===remotePrereqTabId)||Number(!!b.active)-Number(!!a.active));
   if(!eligible.length)throw Error('Chưa có tab TPAX đăng nhập hợp lệ trên máy trung gian. Đăng nhập lại rồi kiểm tra.');
   const failures=[];let selected=null,summary=null;
   const invoke=async(tab,op,value)=>{
     try{const o=await chrome.scripting.executeScript({target:{tabId:tab.id},func:remotePrereqInTab,args:[item,op,value]});return o?.[0]?.result||{v:0,error_code:'tab',message:'Tab TPAX chưa phản hồi.'};}
     catch(_){return {v:0,error_code:'tab',message:'Tab TPAX không thể kiểm tra.'};}
   };
   for(const tab of eligible.slice(0,8)){
     const x=await invoke(tab,mode==='savePerson'?'guard':mode,null);
     if(x?.v===1&&x.id===t.so_id){selected=tab;summary=x;break;}
     failures.push(x||{});
   }
   if(!selected){
     const code=k=>failures.some(x=>x.error_code===k);
     const msg=failures.every(x=>x.error_code==='auth')?'Phiên đăng nhập TPAX đã hết hạn. Đăng nhập lại TPAX trên máy trung gian rồi kiểm tra.':code('network')?'Chưa đọc được TPAX do mạng chậm hoặc máy chủ lỗi. Kiểm tra lại.':code('permission')?'TPAX từ chối đọc hồ sơ. Kiểm tra quyền/phiên đăng nhập.':(failures.find(x=>x.message&&x.error_code!=='auth')?.message||'Chưa kiểm tra được điều kiện phân công trực tiếp từ TPAX.');
     throw Error(msg+' Không đẩy dữ liệu.');
   }
   remotePrereqTabId=selected.id;
   const at=tabs.findIndex(tab=>tab.id===selected.id);if(at>0)tabs.unshift(...tabs.splice(at,1));
   if(mode==='savePerson'){
     const x=await invoke(selected,mode,c.person);
     if(!x||x.v!==1||x.id!==t.so_id)throw Error((x?.message||'Chưa xác nhận kết quả lưu.')+' Kiểm tra trực tiếp trên TPAX trước khi thử lại.');
     return x;
   }
   return summary;`);
s=s.replace("async function runRemotePrereq(job,tabs,request,auth,mode) {","let remotePrereqTabId=0;\nasync function runRemotePrereq(job,tabs,request,auth,mode) {");
new vm.Script(s);
const a=s.slice(s.indexOf("async function remotePrereqInTab"),s.indexOf("async function enforceRemotePrereq"));
const result={v:1,id:"123",status:true,person:true,garage:true,round:"1"};
const job={so_hs:"TPAX/XCG-01/2026/0001234",changes:{target:{so_hs:"TPAX/XCG-01/2026/0001234",so_id:"123",plate:"TEST",confirmed:true},src:"remote:test",person:{round:"1"}}};
const request=async()=>[{so_hs:job.so_hs,so_id:123,bien_xe:"TEST",in_zone:true,ma_doi_tac:"TASCO"}];
const calls=[];const cx={URL,verifyRemoteTarget:async()=>{},chrome:{scripting:{executeScript:async({target,args})=>{calls.push([target.tabId,args[1]]);return [{result:target.tabId===9?result:{v:0,error_code:"auth",message:"Phiên hết"}}];}}}};
vm.createContext(cx);vm.runInContext(a,cx);
(async()=>{
 const tabs=[{id:1,url:"https://claim.tpax.vn/dang-nhap",active:true},{id:2,url:"https://claim.tpax.vn/a"},{id:3,url:"https://claim.tpax.vn/b"},{id:4,url:"https://claim.tpax.vn/c"},{id:9,url:"https://claim.tpax.vn/d"}];
 const x=await cx.runRemotePrereq(job,tabs,request,{},"check");assert(x.person);assert.strictEqual(tabs[0].id,9);assert(!calls.some(c=>c[0]===1));assert(calls.some(c=>c[0]===9));
 calls.length=0;await cx.runRemotePrereq(job,tabs,request,{},"savePerson");assert.deepStrictEqual(calls.map(c=>c[1]),["guard","savePerson"]);
 calls.length=0;await assert.rejects(cx.runRemotePrereq(job,[{id:1,url:"https://claim.tpax.vn/dang-nhap"}],request,{},"check"),/đăng nhập/);assert.strictEqual(calls.length,0);
 const src=s.slice(s.indexOf("async function remotePrereqInTab"),s.indexOf("function remotePrereqOK"));
 let headers;const c2={document:{querySelector:()=>({content:"synthetic-csrf"})},AbortSignal,fetch:async(path,opts)=>{headers=opts.headers;return {status:428,ok:false,url:"https://claim.tpax.vn/a"};}};
 vm.createContext(c2);vm.runInContext(src,c2);const err=await c2.remotePrereqInTab({},"check");assert.strictEqual(err.error_code,"auth");assert.strictEqual(headers.RequestVerificationToken,"synthetic-csrf");
 const c3={document:{querySelector:()=>({content:"synthetic-csrf"})},AbortSignal,fetch:async()=>({status:200,ok:true,url:"https://claim.tpax.vn/a",json:async()=>({state_info:{status:"OK"},data_info:{ho_so:{so_id:123,so_hs:job.so_hs,ma_trang_thai:"TPAX/TTHS/04",gara:"G"},lan_gd:[{lan_gd:"1",so_id:123,hinh_thuc:"GDCT"}],nguoi_dd:[{lan_gd:"1",tham_gia_gd:"GDCT",dai_dien:"DRIVER",ten:"Test"}]}})})};
 vm.createContext(c3);vm.runInContext(src,c3);const ok=await c3.remotePrereqInTab({so_id:123,so_hs:job.so_hs},"guard");assert(ok.status&&ok.garage&&ok.person);
 console.log("PASS: skip login tab, scan valid tab beyond first 3, reorder, select one write only, 428 surfaced/CSRF header, 3 requirements exact.");
 const m=JSON.parse(fs.readFileSync(p+"manifest.json","utf8"));assert.strictEqual(m.version,"1.35.108");const stamp=new Date().toISOString().replace(/[:.]/g,"-");
 fs.copyFileSync(p+"kho-gia-cloud.js",p+"kho-gia-cloud.js.pre-prereq-109-"+stamp+".bak");fs.copyFileSync(p+"manifest.json",p+"manifest.json.pre-prereq-109-"+stamp+".bak");
 const manifest=fs.readFileSync(p+"manifest.json","utf8").replace(/"version"\s*:\s*"1\.35\.108"/,'"version": "1.35.109"');
 fs.writeFileSync(p+"kho-gia-cloud.js",s);fs.writeFileSync(p+"manifest.json",manifest);console.log("Installed files v"+JSON.parse(manifest).version);
})().catch(e=>{console.error(e.message);process.exitCode=1;});
