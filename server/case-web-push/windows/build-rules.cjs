'use strict';
const {readFileSync}=require('node:fs');
const assert=require('node:assert/strict');
function withPilot(existing,senderUid,recipientUid){
 assert(/^[A-Za-z0-9_-]{1,128}$/.test(senderUid||'')&&/^[A-Za-z0-9_-]{1,128}$/.test(recipientUid||'')&&senderUid!==recipientUid,'Distinct verified Firebase UIDs required');
 const result=JSON.parse(JSON.stringify(existing));
 const rules=result.rules;
 assert(rules?.cases?.$caseId&&!Object.hasOwn(rules,'caseWebPushWindows'),'Unexpected rules or pilot already configured; inspect existing rules');
 assert(!Object.hasOwn(rules,'.read')&&!Object.hasOwn(rules,'.write'),'Review inherited permissions before applying');
 const stem=JSON.parse(JSON.stringify(require('./rules.fragment.json'))).caseWebPushWindows.$uid;
 const scope=`auth != null && auth.uid === '${senderUid}' && $uid === '${recipientUid}'`;
 // Sender may read and publish its own heartbeat for exactly one recipient.
 // Only the recipient can add, edit or remove that recipient's subscriptions.
 stem.config['.read']=scope;
 stem.config['.write']=scope;
 stem.devices['.read']=scope;
 stem.preferences['.read']=scope;
 rules.caseWebPushWindows={$uid:stem};
 const indexes=rules.cases['.indexOn'];
 rules.cases['.indexOn']=[...new Set([...(Array.isArray(indexes)?indexes:indexes?[indexes]:[]),'nguoiTao/uid'])];
 const lock=readFileSync(require('node:path').join(__dirname,'owner.validation.txt'),'utf8').trim().split(/\r?\n/).at(-1);
 const node=rules.cases.$caseId;
 node['.validate']=Object.hasOwn(node,'.validate')?`(${node['.validate']}) && (${lock})`:lock;
 return result;
}
if(require.main===module){
 const [file,sender,recipient]=process.argv.slice(2);
 assert(file,'Command needs the reviewed input rules JSON.');
 process.stdout.write(JSON.stringify(withPilot(JSON.parse(readFileSync(file,'utf8')),sender,recipient),null,2)+'\n');
}
module.exports={withPilot};
