'use strict';
// Chỉ thêm một giá trị enum vào luật inbox hiện có, không đổi read/write.
const assert=require('node:assert/strict');
const {readFileSync}=require('node:fs');
function withPasc(existing){
 const result=JSON.parse(JSON.stringify(existing));
 const kind=result.rules?.caseNoticeInbox?.$uid?.items?.$id?.kind;
 assert(typeof kind?.['.validate']==='string'&&kind['.validate'].includes("newData.val() === 'tpax_ai'"),'Cần luật inbox production hiện có.');
 if(!kind['.validate'].includes("'tpax_pasc'"))kind['.validate']+=" || newData.val() === 'tpax_pasc'";
 return result;
}
if(require.main===module)process.stdout.write(JSON.stringify(withPasc(JSON.parse(readFileSync(process.argv[2],'utf8'))),null,2)+'\n');
module.exports={withPasc};
