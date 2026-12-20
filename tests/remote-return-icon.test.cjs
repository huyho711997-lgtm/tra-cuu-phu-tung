const test=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs');
const vm=require('node:vm');
const html=fs.readFileSync(require('node:path').join(__dirname,'../mobile.html'),'utf8');
const remote=html.split('<script id="tascoRemote">')[1].split('</script>')[0];
test('return confirmation uses the existing red warning icon without changing the action button',async()=>{
 let dialog;
 const document={addEventListener(){},body:{appendChild(){}},createElement(){
  const listeners={};
  return dialog={querySelector(){return {addEventListener(){},focus(){}};},addEventListener(name,fn){listeners[name]=fn;},showModal(){},remove(){},close(){listeners.close();}};
 }};
 const context={window:{},document,fetch(){assert.fail('cancel must not send a request');}};
 vm.runInNewContext(remote.replace('return {paint,reset,create};',`return {ask,reopen,bind(){uid='pilot';rows=[{idCa:'CASE_DEMO',bienSo:'51K12345',nguoiTao:{uid:'pilot'}}];}};`),context);
 const m=context.window.TascoRemote;m.bind();
 const p=m.reopen('CASE_DEMO');
 assert.match(dialog.innerHTML,/rb-dlg-ic is-danger/);
 assert.match(dialog.innerHTML,/class="dt-btn is-main">Trả lại/);
 assert.match(html,/\.rb-dlg-ic\.is-danger\{[^}]*color:#e5232f/);
 dialog.close();await p;
 const normal=m.ask({title:'Khác',text:'Mẫu'});
 assert.match(dialog.innerHTML,/class="rb-dlg-ic"/);
 dialog.close();await normal;
 const danger=m.ask({title:'Xoá',text:'Mẫu',danger:true});
 assert.match(dialog.innerHTML,/rb-dlg-ic is-danger/);
 assert.match(dialog.innerHTML,/sc-delete-confirm/);
 dialog.close();await danger;
});
