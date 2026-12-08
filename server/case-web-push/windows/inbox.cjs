'use strict';
const {randomBytes}=require('node:crypto');
const notice=require('../../../tasco-case-notice.js');
async function record(db,uid,data,ref,clock=Date.now){
 if(!data||data.kind==='demo'||!['received','returned','photos','ocr'].includes(data.kind)||!/^[a-f0-9]{32}$/.test(ref||''))return false;
 const at=clock();
 const id=String(at).padStart(13,'0')+'_'+randomBytes(8).toString('hex');
 await db.raw('/caseNoticeInbox/'+encodeURIComponent(uid)+'/items/'+id,{method:'PUT',body:{
   kind:data.kind,plate:notice.formatPlate(data.plate),garage:notice.garageName(data.garage),ref,at:{'.sv':'timestamp'}
 }});
 return true;
}
module.exports={record};
