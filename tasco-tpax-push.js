/* b241: hàng đợi đẩy ảnh lên TPAX chạy ngầm.
   Mỗi lần thêm ảnh là một mục: ảnh -> kho tạm (tpax-cache) -> lệnh tpax_jobs (tối đa 6 ảnh/lệnh) -> máy trung gian đưa vào TPAX.
   - Mục được lưu trong máy (IndexedDB) tới khi xong, nên tắt app giữa chừng thì mở lại chạy tiếp, lỗi thì đẩy lại không cần chọn lại ảnh.
   - Mã lệnh do app đặt sẵn và lưu trước khi gửi: gửi lại sau khi mất mạng không sinh lệnh thứ hai. Máy trung gian không tự chạy lại lệnh.
   - Lệnh tạo hạng mục (create) phải xong rồi mới gửi các lô ảnh tiếp theo của hạng mục đó. */
(function(root){'use strict';
  const MAX=6,SLOW=5*60e3,DELAY=[2e3,4e3,8e3,15e3,30e3,60e3];
  const DENY=/row-level|policy|permission|not allowed|unauthorized/i;
  /* Kho trong máy; máy không cho dùng IndexedDB thì giữ trong bộ nhớ */
  function idb(name='tasco-tpax-push'){
    let db=null;
    const open=()=>db||(db=new Promise((r,n)=>{const q=root.indexedDB.open(name,1);q.onupgradeneeded=()=>q.result.createObjectStore('q',{keyPath:'id'});q.onsuccess=()=>r(q.result);q.onerror=()=>n(q.error);q.onblocked=()=>n(Error('blocked'));}).catch(e=>{db=null;throw e;}));
    const run=async(mode,f)=>{const d=await open();return new Promise((r,n)=>{const t=d.transaction('q',mode),q=f(t.objectStore('q'));t.oncomplete=()=>r(q.result);t.onerror=t.onabort=()=>n(t.error);});};
    return {all:()=>run('readonly',s=>s.getAll()),put:v=>run('readwrite',s=>s.put(v)),del:k=>run('readwrite',s=>s.delete(k))};
  }
  const uuid=()=>root.crypto?.randomUUID?.()||'10000000-1000-4000-8000-100000000000'.replace(/[018]/g,c=>(+c^root.crypto.getRandomValues(new Uint8Array(1))[0]&15>>+c/4).toString(16));

  function create({client,store=idb(),on=()=>{},now=()=>Date.now(),every=1500,delay=DELAY}){
    const q=new Map();let uid='',busy=false,again=false,timer=0,polling=false,gen=0;
    const save=e=>store.put({...e}).catch(()=>{}),wait=ms=>new Promise(r=>setTimeout(r,ms));
    const has=e=>q.get(e.id)===e;
    const live=e=>e.batches.some(b=>b.st==='new'||b.st==='sent');
    /* Bước đang chạy, để hiện cho người dùng */
    const stage=e=>e.st==='error'?'error':e.batches.some(b=>b.run)?'relay':e.batches.every(b=>b.st!=='new')?'queue':'send';
    const dir=so=>'up/'+so.replace(/[^A-Za-z0-9_-]/g,'_')+'/';
    const arm=b=>{b.jid=uuid();b.st='new';b.tried=false;b.run=false;b.msg='';b.paths=Array.from({length:b.n},(_,i)=>b.dir+b.jid+'_'+i+'.jpg');b.changes={...b.base,paths:b.paths};};
    /* o: {id,so,bufs:[ArrayBuffer JPEG],changes(paths,đã gửi),...thông tin hiển thị} */
    async function add(o){
      const {bufs,changes,...info}=o,e={...info,uid,bufs,at:now(),st:'run',batches:[]};
      for(let i=0;i<bufs.length;i+=MAX){const b={from:i,n:Math.min(MAX,bufs.length-i),dir:dir(e.so)};b.base=changes([],i);arm(b);e.batches.push(b);}
      q.set(e.id,e);await save(e);kick();return e;
    }
    async function send(e,b){
      const c=client();
      if(b.tried){const r=await c.from('tpax_jobs').select('id').eq('id',b.jid).maybeSingle();if(r.error)throw r.error;if(r.data){b.st='sent';b.at=b.at||now();return;}}
      b.tried=true;await save(e);
      let i=0;const put=async()=>{while(i<b.n){const k=i++,r=await c.storage.from('tpax-cache').upload(b.paths[k],new Blob([e.bufs[b.from+k]],{type:'image/jpeg'}),{contentType:'image/jpeg',upsert:true});if(r.error)throw r.error;}};
      await Promise.all([put(),put(),put()]);
      if(!has(e))return;   // vừa bị bỏ hoặc đăng xuất: chưa có lệnh nào được tạo
      const r=await c.from('tpax_jobs').insert({id:b.jid,kind:e.kind,so_hs:e.so,changes:b.changes});
      if(r.error&&r.error.code!=='23505')throw r.error;
      b.st='sent';b.at=now();
    }
    const nextOf=e=>{const k=e.batches.findIndex(b=>b.st==='new');if(k<0)return null;return e.batches.slice(0,k).some(b=>b.base.create&&b.st!=='done')?null:e.batches[k];};
    /* Gửi lần lượt để các lệnh vào hàng đợi đúng thứ tự */
    async function kick(){
      if(busy){again=true;return;}busy=true;const g=gen;
      try{
        do{again=false;
          for(const e of [...q.values()])for(let b;has(e)&&e.st==='run'&&(b=nextOf(e));){
            on('change',e);
            for(let t=0;;t++){
              try{await send(e,b);if(has(e))await save(e);break;}
              catch(x){
                if(!has(e))break;const m=String(x?.message||x||'');
                if(DENY.test(m)||t>=delay.length){b.st='error';b.msg=DENY.test(m)?'Chỉ tài khoản quản trị mới được đẩy ảnh lên TPAX.':'Chưa gửi được ảnh, mạng không ổn định. Ảnh chưa lên TPAX.';b.local=true;break;}
                await wait(delay[t]);
              }
            }
            if(g!==gen)return;
            if(has(e)&&b.st==='error'){e.batches.forEach(x=>{if(x.st==='new'){x.st='error';x.msg=b.msg;x.local=true;}});await settle(e);}
            if(has(e))on('change',e);
          }
        }while(again);
      }finally{if(g===gen)busy=false;}
      if(again)return kick();
      tick();
    }
    async function settle(e){
      if(live(e)||!has(e))return;
      const bad=e.batches.filter(b=>b.st==='error');
      if(!bad.length){q.delete(e.id);await store.del(e.id).catch(()=>{});on('done',e);return;}
      e.st='error';e.msg=bad[0].msg;e.left=bad.reduce((a,b)=>a+b.n,0);e.sure=bad.every(b=>b.local);await save(e);on('error',e);
    }
    function tick(){if(!timer&&[...q.values()].some(e=>e.batches.some(b=>b.st==='sent')))timer=setTimeout(()=>{timer=0;void poll();},every);}
    async function poll(){
      if(polling)return;const g=gen,l=[...q.values()].flatMap(e=>e.batches.filter(b=>b.st==='sent').map(b=>[e,b]));if(!l.length)return;
      polling=true;
      try{
        const r=await client().from('tpax_jobs').select('id,status,result').in('id',l.map(([,b])=>b.jid));if(r.error)throw r.error;if(g!==gen)return;
        const m=new Map((r.data||[]).map(x=>[x.id,x]));let more=false;
        for(const [e,b] of l){
          if(!has(e)||b.st!=='sent')continue;const x=m.get(b.jid);
          if(!x){if(now()-b.at>60e3){b.st='error';b.msg='Không còn thấy lệnh đẩy ảnh.';}}   // vừa tạo thì có thể chưa đọc thấy
          else if(x.status==='done'){b.st='done';b.run=false;more=true;}
          else if(x.status==='error'||x.status==='conflict'){b.st='error';b.run=false;b.msg=String(x.result||'Máy trung gian báo lỗi.');}
          else if((x.status==='running')!==!!b.run){b.run=x.status==='running';on('change',e);continue;}
          else{if(x.status==='pending'&&!e.slow&&now()-b.at>SLOW){e.slow=true;on('slow',e);}continue;}
          if(b.st==='error'&&b.base.create)e.batches.forEach(y=>{if(y.st==='new'){y.st='error';y.msg=b.msg;y.local=true;}});   // chưa tạo được hạng mục: các lô sau chưa gửi
          if(live(e)){await save(e);on('change',e);}else await settle(e);
        }
        if(more)void kick();
      }catch(_){}finally{polling=false;}
      tick();
    }
    return {add,stage,uid:()=>uid,list:so=>[...q.values()].filter(e=>!so||e.so===so),get:id=>q.get(id),
      /* Đẩy lại đúng các lô chưa xong, bằng lệnh mới */
      retry(id){const e=q.get(id);if(!e||e.st!=='error')return;e.batches.forEach(b=>{if(b.st==='error'){b.local=false;arm(b);}});e.st='run';e.msg='';e.slow=false;void save(e).then(kick);on('change',e);},
      async drop(id){const e=q.get(id);if(!e)return;q.delete(id);await store.del(id).catch(()=>{});on('change',e);},
      async start(u){if(!u||u===uid)return;uid=u;gen++;q.clear();let l=[];try{l=await store.all()||[];}catch(_){}
        if(uid!==u)return;for(const e of l.sort((a,b)=>a.at-b.at))if(e.uid===u&&!q.has(e.id)){if(now()-e.at>14*864e5){void store.del(e.id).catch(()=>{});continue;}q.set(e.id,e);on(e.st==='error'?'error':'change',e);}
        busy=false;void kick();},
      stop(){uid='';gen++;q.clear();busy=false;clearTimeout(timer);timer=0;},
      wake(){clearTimeout(timer);timer=0;void poll();void kick();}};
  }
  const api={create,idb};if(typeof module==='object'&&module.exports)module.exports=api;else root.TascoTpaxPush=api;
})(typeof window==='undefined'?globalThis:window);
