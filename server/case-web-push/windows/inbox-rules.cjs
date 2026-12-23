'use strict';
const assert=require('node:assert/strict');
const {readFileSync}=require('node:fs');
const uidOk=x=>typeof x==='string'&&/^[A-Za-z0-9_-]{1,128}$/.test(x);
const DELETE_OWN='(auth != null && auth.uid === $uid && data.exists() && !newData.exists())';
function withInbox(existing,sender,recipient){
 assert(uidOk(sender)&&uidOk(recipient)&&sender!==recipient,'Distinct verified UIDs required.');
 const result=JSON.parse(JSON.stringify(existing)),rules=result.rules;
 assert(rules&&!Object.hasOwn(rules,'caseNoticeInbox')&&!Object.hasOwn(rules,'.read')&&!Object.hasOwn(rules,'.write'),'Review inherited permissions or an existing inbox before applying.');
 const scope=`auth != null && auth.uid === '${sender}' && $uid === '${recipient}'`;
 assert(rules.caseWebPushWindows?.$uid?.config?.['.write']===scope,'Existing production pilot must match these same verified UIDs.');
 rules.caseNoticeInbox={$uid:{
   '.read':"auth != null && auth.uid === $uid",
   items:{$id:{
     // Bộ gửi chỉ thêm mục mới; chủ tài khoản được xoá mục của chính mình (xoá từng dòng / xoá tất cả trong chuông).
     '.write':scope+' && !data.exists() && newData.exists() && !newData.child(\'read\').exists() || '+DELETE_OWN,
     '.validate':"$id.matches(/^[0-9]{13}_[a-f0-9]{16}$/) && newData.hasChildren(['kind','plate','garage','ref','at'])",
     kind:{'.validate':"newData.val() === 'received' || newData.val() === 'returned' || newData.val() === 'photos' || newData.val() === 'ocr' || newData.val() === 'tpax_error' || newData.val() === 'tpax_stale' || newData.val() === 'tpax_ok' || newData.val() === 'tpax_ai' || newData.val() === 'tpax_pasc'"},
     plate:{'.validate':"newData.isString() && newData.val().length <= 20"},
     garage:{'.validate':"newData.isString() && newData.val().length <= 110"},
     ref:{'.validate':"newData.isString() && newData.val().matches(/^[a-f0-9]{32}$/)"},
     at:{'.validate':"newData.isNumber() && (data.exists() ? newData.val() === data.val() : newData.val() <= now + 5000 && newData.val() >= now - 60000)"},
     read:{'.write':"auth != null && auth.uid === $uid && data.parent().exists() && newData.val() === true",'.validate':"newData.val() === true"},
     '$other':{'.validate':false}
   }}
 }};
 return result;
}
if(require.main===module){
 const [path,sender,recipient]=process.argv.slice(2);
 assert(path,'Supply a reviewed JSON rules file.');
 process.stdout.write(JSON.stringify(withInbox(JSON.parse(readFileSync(path,'utf8')),sender,recipient),null,2)+'\n');
}
module.exports={withInbox,DELETE_OWN};
