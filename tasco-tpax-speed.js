/* Đo tốc độ mạng của máy trung gian: gửi lệnh net_speed (extension: net-speed.js), đọc từng bước rồi kết quả.
   Lần đo gần nhất lấy lại từ tpax_jobs, không cần bảng riêng. */
(function(root,make){
  const api=make(root);
  if(typeof module==='object'&&module.exports)module.exports=api;else root.TascoTpaxSpeed=api;
})(typeof self!=='undefined'?self:globalThis,function(root){
  'use strict';
  const CELLS=[['down','↓ Tải xuống','Mbps',1],['up','↑ Tải lên','Mbps',1],['ping','Độ trễ','ms',0]];
  const STEP={ping:[15,'Đang đo độ trễ…'],down:[55,'Đang đo tải xuống…'],up:[88,'Đang đo tải lên…']};
  const esc=s=>String(s??'').replace(/[&<>"]/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;'}[c]));
  const num=(v,d)=>Number.isFinite(v)?v.toFixed(d).replace('.',','):'–';
  function parse(text){try{const o=JSON.parse(text||'');return o&&o.v==='speed1'?o:null;}catch(_){return null;}}
  const grade=d=>d.down>=30&&d.up>=10?'Mạng tốt':d.down>=10&&d.up>=3?'Mạng ổn':'Mạng yếu';
  const fresh=()=>({busy:false,data:null,at:'',err:'',step:''});
  function note(s){
    if(s.busy)return esc(s.step?STEP[s.step][1]:'Đang chờ máy trung gian…');
    if(s.err)return '<span class="is-bad">'+esc(s.err)+'</span>';
    if(!s.data||!s.at)return 'Đo mạng của máy trung gian, tốn khoảng 13 MB';
    const t=new Date(s.at),today=t.toDateString()===new Date().toDateString();
    return '<b class="'+(grade(s.data)==='Mạng yếu'?'is-weak':'')+'">'+grade(s.data)+'</b> · đo lúc '+esc(t.toLocaleTimeString('vi-VN',{hour:'2-digit',minute:'2-digit'})+(today?'':' ngày '+t.toLocaleDateString('vi-VN',{day:'2-digit',month:'2-digit'})));
  }
  const label=s=>s.busy?'Đang đo':s.data||s.err?'Đo lại':'Đo tốc độ';
  const live=(s,k)=>s.busy&&s.step===k;
  function view(s){
    return '<div class="tp-sp" data-sp><div class="tp-sp-g">'+CELLS.map(([k,l,u,d])=>'<div class="tp-sp-m'+(live(s,k)?' is-on':'')+'" data-sp-c="'+k+'"><span>'+l+'</span><b>'+num(s.data?.[k],d)+'</b><em>'+u+'</em></div>').join('')+'</div>'
      +'<div class="tp-sp-bar"'+(s.busy?'':' hidden')+'><i style="width:'+(s.busy?(STEP[s.step]?.[0]||6):0)+'%"></i></div>'
      +'<div class="tp-sp-f"><p role="status">'+note(s)+'</p><button type="button" data-sp-run'+(s.busy?' disabled':'')+'>'+label(s)+'</button></div></div>';
  }
  /* Cập nhật tại chỗ để thanh chạy và số đếm mượt, không vẽ lại cả bảng */
  function patch(el,s){
    if(!el)return;
    CELLS.forEach(([k,,,d])=>{
      const c=el.querySelector('[data-sp-c="'+k+'"]'),b=c.querySelector('b'),to=s.data?.[k];
      c.classList.toggle('is-on',live(s,k));
      if(b.textContent===num(to,d))return;
      if(!Number.isFinite(to)||!root.requestAnimationFrame){b.textContent=num(to,d);return;}
      const t0=performance.now();(function f(t){const p=Math.min(1,Math.max(0,(t-t0)/600));b.textContent=num(to*(1-Math.pow(1-p,3)),d);if(p<1)requestAnimationFrame(f);})(t0);
    });
    const bar=el.querySelector('.tp-sp-bar');bar.hidden=!s.busy;bar.firstChild.style.width=(s.busy?(STEP[s.step]?.[0]||6):0)+'%';
    el.querySelector('p').innerHTML=note(s);
    const btn=el.querySelector('[data-sp-run]');btn.disabled=s.busy;btn.textContent=label(s);
  }
  async function last(client,s){
    try{
      const r=await client.from('tpax_jobs').select('result,done_at').eq('kind','net_speed').eq('status','done').order('created_at',{ascending:false}).limit(1).maybeSingle();
      const d=parse(r.data?.result);if(d&&!s.busy){s.data=d;s.at=r.data.done_at;}
    }catch(_){}
  }
  async function run(client,s,paint,{wait=ms=>new Promise(r=>setTimeout(r,ms)),now=()=>Date.now()}={}){
    if(s.busy)return;
    Object.assign(s,{busy:true,err:'',step:'',data:null,at:''});paint();
    try{
      const ins=await client.from('tpax_jobs').insert({kind:'net_speed',so_hs:'',changes:{}}).select('id').single();
      if(ins.error)throw Error(/row-level|42501|permission/i.test(ins.error.message||'')?'Chỉ tài khoản quản trị mới đo được.':ins.error.message);
      const id=ins.data.id,t0=now();
      for(;;){
        await wait(1200);
        const r=await client.from('tpax_jobs').select('status,result,done_at').eq('id',id).maybeSingle(),j=r.data;
        const d=parse(j?.result);
        if(j?.status==='done'&&d){s.data=d;s.at=j.done_at;return;}
        if(j?.status==='error'||j?.status==='conflict')throw Error(j.result||'Đo không thành công.');
        if(d){s.data=d;s.step=STEP[d.step]?d.step:'';paint();}
        if(j?.status==='pending'&&now()-t0>60000)throw Error('Máy trung gian chưa nhận lệnh. Kiểm tra máy còn bật và có mạng.');
        if(now()-t0>150000)throw Error('Đo quá lâu, chưa có kết quả.');
      }
    }catch(e){s.err=String(e?.message||e);s.data=null;}
    finally{s.busy=false;s.step='';paint();}
  }
  return {fresh,view,patch,last,run,parse,grade};
});
