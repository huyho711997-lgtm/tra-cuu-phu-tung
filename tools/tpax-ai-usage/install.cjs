'use strict';
// Cài phần "hạn mức AI" vào bộ gửi trên máy trung gian: chép ai-usage.cjs và chèn MỘT dòng vào run.cjs.
// Không đổi gì khác (bản đang chạy có thể cũ hơn repo nên không chép đè). Chạy lại nhiều lần không sao.
//   node install.cjs [thư mục windows của bộ gửi]
const fs=require('node:fs'),path=require('node:path'),vm=require('node:vm');
const LINE=" try{require('./ai-usage.cjs').watcher({db,base,log}).start();}catch(_){log('Chưa bật được phần hạn mức AI.');}";
function patch(source){
  if(source.includes("require('./ai-usage.cjs')"))return null;
  const lines=source.split('\n'); // bản trên máy có thể trộn CRLF/LF: tách theo \n, giữ nguyên \r
  const hit=lines.map((l,i)=>/^\s*tpaxAi\.watcher\(/.test(l)?i:-1).filter(i=>i>=0);
  if(hit.length!==1)throw Error('run.cjs khác bản dự kiến (thấy '+hit.length+' chỗ tpaxAi.watcher). Chưa sửa gì.');
  lines.splice(hit[0],0,LINE+(lines[hit[0]].endsWith('\r')?'\r':''));
  const out=lines.join('\n');
  new vm.Script('(function(require,module,exports,__dirname){'+out+'\n})',{filename:'run.cjs'});
  return out;
}
function install(dir,module_=path.join(__dirname,'ai-usage.cjs')){
  const run=path.join(dir,'run.cjs'),out=patch(fs.readFileSync(run,'utf8'));
  fs.copyFileSync(module_,path.join(dir,'ai-usage.cjs'));
  if(out===null)return 'Bộ gửi đã có phần hạn mức AI, đã chép bản mới của ai-usage.cjs.';
  const backup=run+'.bak-ai-usage-'+Date.now();
  fs.copyFileSync(run,backup);fs.writeFileSync(run,out);
  return 'Đã cài. Sao lưu run.cjs: '+backup;
}
module.exports={patch,install,LINE};
if(require.main===module){
  try{console.log(install(process.argv[2]||path.join(process.env.LOCALAPPDATA||'','TASCO-WebPush','app','server','case-web-push','windows')));}
  catch(e){console.error(e.message);process.exitCode=1;}
}
