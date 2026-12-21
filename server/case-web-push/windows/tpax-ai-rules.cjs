'use strict';
/* Thêm luật Firebase cho AI đọc hồ sơ TPAX chạy nền (b103) vào bộ luật ĐANG DÙNG.
 * Cách dùng (máy có Node): xuất luật hiện tại từ Firebase Console ra rules.json, rồi
 *   node server/case-web-push/windows/tpax-ai-rules.cjs rules.json <UID bộ gửi> <UID chủ tài khoản> > rules.new.json
 * dán rules.new.json vào Firebase Console. Không tự đổi luật trên máy chủ.
 *  - caseWebPushWindows/<chủ>/tpaxAi/<mã lượt>: chủ tài khoản giao lượt đọc; chỉ bộ gửi đúng cặp UID được đọc lượt,
 *    ghi trạng thái (state) và xoá phiên đăng nhập kèm theo (token). Mọi trường đều bị kiểm tra kiểu và độ dài.
 *  - caseNoticeInbox: cho thêm loại thông báo 'tpax_ai' vào chuông (nếu chuông đã được cài). */
const assert=require('node:assert/strict');
const {readFileSync}=require('node:fs');
const uidOk=x=>typeof x==='string'&&/^[A-Za-z0-9_-]{1,128}$/.test(x);
const str=n=>({'.validate':`newData.isString() && newData.val().length <= ${n}`});
const num={'.validate':'newData.isNumber() && newData.val() >= 0 && newData.val() <= 99'};
const no={'.validate':false};
function tpaxAiNode(scope){
  return {
    '.read':scope,
    $job:{
      '.validate':"$job.matches(/^[0-9]{13}_[a-f0-9]{16}$/) && newData.hasChildren(['so','at','model','files','prompts'])",
      so:{'.validate':'newData.isString() && newData.val().length >= 3 && newData.val().length <= 60'},   // app và máy trung gian kiểm tra định dạng số hồ sơ
      plate:str(20),
      at:{'.validate':'newData.isNumber() && (data.exists() ? newData.val() === data.val() : newData.val() <= now + 5000 && newData.val() >= now - 60000)'},
      model:{'.validate':"newData.isString() && newData.val().matches(/^[A-Za-z0-9][A-Za-z0-9._:@+-]{0,99}$/)"},
      token:{'.write':scope+' && !newData.exists()','.validate':'newData.isString() && newData.val().length <= 4096'},
      dk:{'.validate':'newData.isBoolean()'},
      files:{$i:{'.validate':"$i.matches(/^[0-9]{1,2}$/) && newData.hasChildren(['id','name'])",
        id:{'.validate':"newData.isString() && newData.val().matches(/^[A-Za-z0-9_-]{10,200}$/)"},name:str(200),$other:no}},
      prompts:{ocr:str(8000),cls:str(8000),dk:str(8000),$other:no},
      ctl:{cancel:{'.validate':'newData.isBoolean()'},$other:no},
      state:{'.write':scope,
        st:{'.validate':"newData.isString() && newData.val().matches(/^(run|done|error|cancel)$/)"},
        done:num,total:num,read:num,fail:num,msg:str(300),at:{'.validate':'newData.isNumber()'},
        items:{$i:{'.validate':"$i.matches(/^[0-9]{1,2}$/)",st:str(8),txt:str(200),$other:no}},
        $other:no},
      $other:no
    }
  };
}
function withTpaxAi(existing,sender,recipient){
  assert(uidOk(sender)&&uidOk(recipient)&&sender!==recipient,'Cần 2 UID khác nhau (bộ gửi, chủ tài khoản).');
  const result=JSON.parse(JSON.stringify(existing)),rules=result.rules;
  const scope=`auth != null && auth.uid === '${sender}' && $uid === '${recipient}'`;
  const node=rules?.caseWebPushWindows?.$uid;
  assert(node&&node.config?.['.write']===scope,'Chưa có luật caseWebPushWindows cho đúng cặp UID này (cài bộ gửi trước).');
  node.tpaxAi=tpaxAiNode(scope);
  const kind=rules.caseNoticeInbox?.$uid?.items?.$id?.kind;
  if(kind&&typeof kind['.validate']==='string'&&!kind['.validate'].includes("'tpax_ai'"))kind['.validate']+=" || newData.val() === 'tpax_ai'";
  return result;
}
if(require.main===module){
  const [path,sender,recipient]=process.argv.slice(2);
  assert(path,'Cần đường dẫn tệp luật hiện tại (JSON).');
  process.stdout.write(JSON.stringify(withTpaxAi(JSON.parse(readFileSync(path,'utf8')),sender,recipient),null,2)+'\n');
}
module.exports={withTpaxAi,tpaxAiNode};
