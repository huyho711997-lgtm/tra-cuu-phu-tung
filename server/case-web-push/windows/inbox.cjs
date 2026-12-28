'use strict';
const {randomBytes}=require('node:crypto');
const notice=require('../../../tasco-case-notice.js');
async function record(db,uid,data,ref,clock=Date.now){
 if(!data||data.kind==='demo'||!['received','returned','photos','ocr','tpax_error','tpax_stale','tpax_ok','tpax_ai','tpax_pasc'].includes(data.kind)||!/^[a-f0-9]{32}$/.test(ref||''))return false;
 // AI đọc xong hồ sơ TPAX: ô garage chứa số hồ sơ TPAX để chuông mở đúng hồ sơ (lịch sử chỉ chủ tài khoản đọc được).
 const ai=data.kind==='tpax_ai',so=ai&&typeof data.so==='string'&&/^[A-Za-z0-9][A-Za-z0-9/_.-]{2,59}$/.test(data.so)?data.so:'';
 if(ai&&!so)return false;
 const at=clock();
 const id=String(at).padStart(13,'0')+'_'+randomBytes(8).toString('hex');
 await db.raw('/caseNoticeInbox/'+encodeURIComponent(uid)+'/items/'+id,{method:'PUT',body:{
   kind:data.kind,plate:notice.isTpax(data.kind)?'':ai?(data.plate||''):notice.formatPlate(data.plate),garage:ai?so:notice.isTpax(data.kind)?(data.since||''):data.kind==='tpax_pasc'?notice.pascPack({...data,garage:notice.garageName(data.garage)}):notice.garageName(data.garage),ref,at:{'.sv':'timestamp'}
 }});
 return true;
}
module.exports={record};
