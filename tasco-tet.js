/* b479: Hiệu ứng Tết "Mai vàng" ở Trang chủ.
   - Chỉ chạy trong mùa Tết (9 ngày trước Mùng 1 → 15 ngày sau; riêng 2027 chạy từ 02/01), tự tắt khi hết mùa, năm sau tự bật lại.
   - Cành mai nở ở góc phải vùng lời chào + cánh mai rơi trên canvas nằm SAU các thẻ (không che chữ, nút).
   - Bật/tắt ở Tài khoản › Thiết lập cá nhân › "Hiệu ứng Tết" (dòng chỉ hiện trong mùa Tết), nhớ theo máy.
   - "Giảm chuyển động" của máy: chỉ còn cành mai tĩnh, không cánh rơi. Rời Trang chủ / ẩn app: gỡ hết, không tốn pin.
   - Xem thử ngoài mùa: mobile.html?tet=1 (hoặc localStorage tasco_tet_preview=1). */
(function(root){
  'use strict';
  const KEY='tasco_tet_fx',PREVIEW='tasco_tet_preview';
  /* Mùng 1 Tết âm lịch (tháng, ngày) */
  const TET={2027:[2,6],2028:[1,26],2029:[2,13],2030:[2,3]};
  const BEFORE=9,AFTER=15,DAY=86400000;
  /* b480: năm nào anh muốn bắt đầu sớm hơn 9 ngày trước Mùng 1 thì ghi ngày bắt đầu riêng ở đây (tháng, ngày) */
  const START={2027:[1,2]};
  function season(now){
    now=now||new Date();
    for(const y of [now.getFullYear(),now.getFullYear()+1]){
      const t=TET[y];if(!t)continue;
      const mid=new Date(y,t[0]-1,t[1]);
      const st=START[y],from=st?new Date(y,st[0]-1,st[1]):new Date(mid.getTime()-BEFORE*DAY),to=new Date(mid.getTime()+AFTER*DAY);
      const to2=new Date(to.getFullYear(),to.getMonth(),to.getDate(),23,59,59,999);
      if(now>=from&&now<=to2)return {from,to:to2,tet:mid};
    }
    return null;
  }
  const dm=d=>String(d.getDate()).padStart(2,'0')+'/'+String(d.getMonth()+1).padStart(2,'0');
  function rowText(on,s){return on?'Mai vàng ở Trang chủ'+(s?', đến '+dm(s.to):''):'Đang tắt, Trang chủ như ngày thường';}
  const api={season,rowText,KEY};
  root.TascoTet=api;
  if(root.__tascoTetNoStart||typeof document==='undefined')return;

  const doc=document;
  const store=(k,v)=>{try{if(v===undefined)return localStorage.getItem(k);localStorage.setItem(k,v);}catch(_){return null;}};
  const preview=()=>{try{if(/[?&]tet=1\b/.test(location.search))store(PREVIEW,'1');}catch(_){}return store(PREVIEW)==='1';};
  const current=()=>season()||(preview()?{from:new Date(),to:new Date(Date.now()+AFTER*DAY),tet:new Date()}:null);
  const isOff=()=>store(KEY)==='off';
  const reduced=()=>{try{return matchMedia('(prefers-reduced-motion: reduce)').matches;}catch(_){return false;}};
  const dark=()=>doc.documentElement.classList.contains('dark');
  function flowerSvg(x,y,r,open=1){
    if(open<1) return '<g class="tb-f"><ellipse cx="'+x+'" cy="'+y+'" rx="'+(r*.55)+'" ry="'+(r*.7)+'" fill="#d9a23a"/><ellipse cx="'+(x-.6)+'" cy="'+(y-.8)+'" rx="'+(r*.3)+'" ry="'+(r*.4)+'" fill="#f3cf72"/></g>';
    let p='';for(let i=0;i<5;i++){const a=i*72-90+((x*7)%30);p+='<ellipse cx="'+x+'" cy="'+(y-r*.52)+'" rx="'+(r*.42)+'" ry="'+(r*.56)+'" transform="rotate('+a+' '+x+' '+y+')" fill="url(#tbPetal)"/>';}
    let s='';for(let i=0;i<6;i++){const a=(i*60+15)*Math.PI/180;s+='<line x1="'+x+'" y1="'+y+'" x2="'+(x+Math.cos(a)*r*.42).toFixed(1)+'" y2="'+(y+Math.sin(a)*r*.42).toFixed(1)+'" stroke="#c0741c" stroke-width=".5"/><circle cx="'+(x+Math.cos(a)*r*.44).toFixed(1)+'" cy="'+(y+Math.sin(a)*r*.44).toFixed(1)+'" r=".55" fill="#a85a12"/>';}
    return '<g class="tb-f">'+p+s+'<circle cx="'+x+'" cy="'+y+'" r="'+(r*.2)+'" fill="#c8791f"/></g>';
  }
  function branch(){
    const wood='<path class="tb-wood" stroke-width="3" d="M204 12C172 16 150 27 128 41 108 53 88 61 62 69"/>'+
      '<path class="tb-wood" stroke-width="1.9" d="M152 28C148 42 151 55 159 67"/><path class="tb-wood" stroke-width="1.5" d="M106 54C100 46 93 41 85 38"/>'+
      '<path class="tb-wood" stroke-width="1.3" d="M128 41C131 53 128 65 120 77"/><path class="tb-wood" stroke-width="1" d="M82 63C72 71 62 75 48 77"/>';
    const f=[[63,68,8],[86,39,6],[96,57,8.4],[115,47,6.6],[121,77,7.4],[141,34,8.8],[159,67,7.6],[186,15,7.4],[48,77,4.5,0],[97,45,3.8,0],[133,59,4.1,0],[153,48,4.5,0],[170,20,4.2,0],[107,48,3.7,0]];
    return '<svg class="tet-branch" viewBox="0 0 200 100" aria-hidden="true"><defs><radialGradient id="tbPetal" cx="50%" cy="85%" r="80%"><stop offset="0" stop-color="#fbe08e"/><stop offset=".55" stop-color="#f2c44f"/><stop offset="1" stop-color="#e3a531"/></radialGradient></defs>'+wood+f.map(a=>flowerSvg(a[0],a[1],a[2],a[3]??1)).join('')+'</svg>';
  }
  /* sprite cánh mai vẽ sẵn 1 lần */
  function sprite(kind,size){
    const c=document.createElement('canvas'),d=Math.min(devicePixelRatio||1,2),s=Math.ceil(size*d);c.width=c.height=s;const g=c.getContext('2d');g.scale(d,d);const m=size/2;
    const grad=g.createRadialGradient(m,m*1.2,0,m,m,m);grad.addColorStop(0,'#fde59a');grad.addColorStop(.6,'#f2c44f');grad.addColorStop(1,'#e0a02e');g.fillStyle=grad;
    if(kind==='flower'){for(let i=0;i<5;i++){g.save();g.translate(m,m);g.rotate(i*Math.PI*2/5);g.beginPath();g.ellipse(0,-m*.5,m*.38,m*.5,0,0,Math.PI*2);g.fill();g.restore();}g.fillStyle='#c27a20';g.beginPath();g.arc(m,m,m*.18,0,7);g.fill();}
    else{g.beginPath();g.ellipse(m,m,m*.42,m*.8,0,0,Math.PI*2);g.fill();}
    return c;
  }
  function sky(canvas,count=13){
    const ctx=canvas.getContext('2d');let w=0,h=0,id=0,last=0,stop=false;const d=Math.min(devicePixelRatio||1,2);
    const spr={flower:[sprite('flower',13),sprite('flower',10)],petal:[sprite('petal',8)]};
    const size=()=>{w=innerWidth;h=innerHeight;canvas.width=w*d;canvas.height=h*d;ctx.setTransform(d,0,0,d,0,0);};size();addEventListener('resize',size);
    const spawn=init=>{const flower=Math.random()<.45;return{img:flower?spr.flower[Math.random()<.5?0:1]:spr.petal[0],x:Math.random()*w,y:init?Math.random()*h*.7:-16,v:16+Math.random()*20,sw:Math.random()*6.3,sa:10+Math.random()*16,r:Math.random()*6.3,vr:(Math.random()-.5)*1.6,a:.55+Math.random()*.4,z:.7+Math.random()*.5};};
    const P=Array.from({length:count},()=>spawn(true));
    const tick=t=>{if(stop||!canvas.isConnected)return;id=requestAnimationFrame(tick);if(document.hidden){last=0;return;}
      const dt=Math.min((t-(last||t))/1000,.05);last=t;ctx.clearRect(0,0,w,h);const k=dark()?1:.92;
      for(const p of P){p.y+=p.v*p.z*dt;p.sw+=dt*.8;p.x+=Math.sin(p.sw)*p.sa*dt;p.r+=p.vr*dt;
        const fade=p.y<h*.55?1:Math.max(0,1-(p.y-h*.55)/(h*.2));if(p.y>h*.78)Object.assign(p,spawn(false));
        ctx.globalAlpha=p.a*k*fade;const s=p.img.width/d*p.z;ctx.save();ctx.translate(p.x,p.y);ctx.rotate(p.r);ctx.scale(1,.75+.25*Math.cos(p.sw*1.7));ctx.drawImage(p.img,-s/2,-s/2,s,s);ctx.restore();}
      ctx.globalAlpha=1;};
    id=requestAnimationFrame(tick);
    return{stop(){stop=true;cancelAnimationFrame(id);removeEventListener('resize',size);}};
  }
  let engine=null;
  const ROW_ICON='<svg class="ws-icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><circle cx="12.00" cy="7.40" r="3.3"/><circle cx="16.37" cy="10.58" r="3.3"/><circle cx="14.70" cy="15.72" r="3.3"/><circle cx="9.30" cy="15.72" r="3.3"/><circle cx="7.63" cy="10.58" r="3.3"/><circle class="tet-dot" cx="12" cy="12" r="1.7"/></svg>';
  function decorOn(){
    const gr=doc.querySelector('#homeSection .ws-greeting');if(!gr)return;
    if(!doc.documentElement.classList.contains('tet-on'))doc.documentElement.classList.add('tet-on');
    if(!gr.querySelector('.tet-branch'))gr.insertAdjacentHTML('afterbegin',branch());
    if(!reduced()&&!engine){const app=doc.getElementById('mainApp');if(app){const c=doc.createElement('canvas');c.id='tetSky';c.setAttribute('aria-hidden','true');app.prepend(c);engine=sky(c);}}
  }
  function decorOff(){if(doc.documentElement.classList.contains('tet-on'))doc.documentElement.classList.remove('tet-on');if(engine){engine.stop();engine=null;}doc.querySelectorAll('.tet-branch,#tetSky').forEach(e=>e.remove());}
  function onHome(){
    const h=doc.getElementById('homeSection'),m=doc.getElementById('mainApp');
    if(!h||!m||h.hidden||m.dataset.page!=='home'||doc.hidden)return false;
    /* khoá Face ID / màn phủ / đang khởi động: chưa vẽ để không chạy ngầm */
    if(doc.documentElement.matches('.tasco-locked,.tasco-cover,.tasco-boot-pending'))return false;
    return getComputedStyle(m).display!=='none';
  }
  function sync(){if(current()&&!isOff()&&onHome())decorOn();else decorOff();}
  function paintRow(){
    const row=doc.querySelector('[data-tet-row]');if(!row)return;const on=!isOff();
    row.setAttribute('aria-pressed',String(on));
    row.querySelector('small').textContent=rowText(on,current());
  }
  function toggle(){store(KEY,isOff()?'on':'off');paintRow();sync();}
  /* dòng trong Tài khoản › Thiết lập cá nhân, ngay dưới "Giao diện sáng / tối"; cùng kiểu công tắc với Khoá ứng dụng */
  function settingsRow(){
    if(doc.querySelector('[data-tet-row]'))return paintRow();
    const theme=doc.querySelector('#accountSection .ws-setting-row[data-theme-toggle]');if(!theme)return;
    const row=doc.createElement('button');row.type='button';row.className='ws-setting-row al-row tet-row';row.setAttribute('data-tet-row','');
    row.innerHTML=ROW_ICON+'<span><strong>Hiệu ứng Tết</strong><small></small></span><span class="al-switch" aria-hidden="true"><i></i></span>';
    row.addEventListener('click',toggle);theme.after(row);paintRow();
  }
  function start(){
    if(!current())return;
    settingsRow();sync();
    const mo=new MutationObserver(sync),h=doc.getElementById('homeSection'),m=doc.getElementById('mainApp');
    if(h)mo.observe(h,{attributes:true,attributeFilter:['hidden']});
    if(m)mo.observe(m,{attributes:true,attributeFilter:['data-page','style']});
    mo.observe(doc.documentElement,{attributes:true,attributeFilter:['class']});
    doc.addEventListener('visibilitychange',sync);
  }
  Object.assign(api,{toggle,sync,isOn:()=>!isOff()});
  if(doc.readyState==='loading')doc.addEventListener('DOMContentLoaded',start);else start();
})(typeof window!=='undefined'?window:globalThis);
