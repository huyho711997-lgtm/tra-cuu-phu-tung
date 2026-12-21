'use strict';
const {randomBytes}=require('node:crypto');
const notice=require('../../../tasco-case-notice.js');
async function record(db,uid,data,ref,clock=Date.now){
 if(!data||data.kind==='demo'||!['received','returned','photos','ocr','tpax_error','tpax_stale','tpax_ok'].includes(data.kind)||!/^[a-f0-9]{32}$/.test(ref||''))return false;
 const at=clock();
 const id=String(at).padStart(13,'0')+'_'+randomBytes(8).toString('hex');
 await db.raw('/caseNoticeInbox/'+encodeURIComponent(uid)+'/items/'+id,{method:'PUT',body:{
   kind:data.kind,plate:notice.isTpax(data.kind)?'':notice.formatPlate(data.plate),garage:notice.isTpax(data.kind)?(data.since||''):notice.garageName(data.garage),ref,at:{'.sv':'timestamp'}
 }});
 return true;
}
module.exports={record};
