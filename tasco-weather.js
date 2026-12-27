/* b370: thời tiết ở dòng lời chào trang chủ, theo vị trí máy (nếu đã cho phép), mặc định Buôn Ma Thuột.
   Nguồn: MET Norway Locationforecast (CC BY 4.0). Điều khoản: gọi thưa, lưu đệm theo Expires, ngoài Bắc Âu giữ ít nhất 3 giờ,
   chỉ tải khi đang mở app. Vùng này không có "xác suất mưa", nên chỉ nói có mưa hay không theo lượng mưa dự báo. */
(function(root){
  'use strict';
  const BMT={name:'Buôn Ma Thuột',lat:12.6667,lon:108.05},GENERIC='Vị trí của bạn';
  const API='https://api.met.no/weatherapi/locationforecast/2.0/compact';
  const KEY='tasco.wx.v2',PREF='tasco.wx.mode',SPOT='tasco.wx.spot';
  const HOUR=3600000,MIN_TTL=3*HOUR,RETRY=5*60000,WET=0.1,LOCATE_TTL=10*60000,SPOT_MAX=2*HOUR;

  /* Tọa độ làm tròn 2 số lẻ (khoảng 1 km) trước khi gửi MET; cũng là khoá lưu đệm */
  const coordKey=p=>p.lat.toFixed(2)+','+p.lon.toFixed(2);
  const wxUrl=p=>{const [lat,lon]=coordKey(p).split(',');return API+'?lat='+lat+'&lon='+lon;};
  /* Chỉ tự theo GPS khi máy ĐÃ cấp quyền và người dùng không chọn xem Buôn Ma Thuột: mở app không bao giờ bật hộp hỏi quyền */
  const pickMode=(pref,permission)=>permission==='granted'&&pref!=='bmt'?'gps':'bmt';
  const placeName=found=>{const f=found?.fields||{};return String(f.ward||f.city||f.district||f.province||'').trim()||GENERIC;};

  const IC={
    sun:'<circle cx="12" cy="12" r="4"/><path d="M12 2v2M12 20v2M4.9 4.9l1.4 1.4M17.7 17.7l1.4 1.4M2 12h2M20 12h2M6.3 17.7l-1.4 1.4M19.1 4.9l-1.4 1.4"/>',
    moon:'<path d="M12 3a6 6 0 0 0 9 9 9 9 0 1 1-9-9z"/>',
    'cloud-sun':'<path d="M12 2v2M4.9 4.9l1.4 1.4M20 12h2M19.1 4.9l-1.4 1.4M15.9 12.6a4 4 0 0 0-5.9-4.1M13 22H7a5 5 0 1 1 4.9-6H13a3 3 0 0 1 0 6z"/>',
    'cloud-moon':'<path d="M13 16a3 3 0 1 1 0 6H7a5 5 0 1 1 4.9-6zM10.1 9A6 6 0 0 1 16 4a4 4 0 0 0 6 6 6 6 0 0 1-3 5.2"/>',
    cloud:'<path d="M17.5 19H9a7 7 0 1 1 6.7-9h1.8a4.5 4.5 0 1 1 0 9z"/>',
    drizzle:'<path d="M4 14.9A7 7 0 1 1 15.7 8h1.8a4.5 4.5 0 0 1 2.5 8.2M8 19v1M8 14v1M16 19v1M16 14v1M12 21v1M12 16v1"/>',
    rain:'<path d="M4 14.9A7 7 0 1 1 15.7 8h1.8a4.5 4.5 0 0 1 2.5 8.2M16 14v6M8 14v6M12 16v6"/>',
    storm:'<path d="M6 16.3A7 7 0 1 1 15.7 8h1.8a4.5 4.5 0 0 1 .5 9M13 12l-3 5h4l-3 5"/>',
    fog:'<path d="M4 14.9A7 7 0 1 1 15.7 8h1.8a4.5 4.5 0 0 1 2.5 8.2M16 17H7M17 21H9"/>'
  };
  function iconName(symbol){
    const s=String(symbol||''),night=s.endsWith('_night');
    if(s.includes('thunder'))return 'storm';
    if(s.startsWith('lightrain'))return 'drizzle';
    if(/rain|sleet|snow/.test(s))return 'rain';
    if(s==='fog')return 'fog';
    if(s.startsWith('partlycloudy')||s.startsWith('fair'))return night?'cloud-moon':'cloud-sun';
    if(s.startsWith('clearsky'))return night?'moon':'sun';
    return 'cloud';
  }
  const icon=symbol=>'<svg class="wx-i" viewBox="0 0 24 24" aria-hidden="true">'+IC[iconName(symbol)]+'</svg>';

  /* Rút gọn JSON của MET còn 30 giờ đầu; bỏ mốc thiếu nhiệt độ hoặc không có dự báo theo giờ */
  function slim(json){
    return (json?.properties?.timeseries||[]).map(x=>{
      const temp=x?.data?.instant?.details?.air_temperature,next=x?.data?.next_1_hours;
      return {t:Date.parse(x?.time),temp,symbol:next?.summary?.symbol_code,mm:Number(next?.details?.precipitation_amount)||0};
    }).filter(h=>Number.isFinite(h.t)&&Number.isFinite(h.temp)&&h.symbol).slice(0,30);
  }
  /* Các giờ từ giờ hiện tại trở đi; rỗng nếu dữ liệu đã quá cũ */
  const upcoming=(hours,now)=>(hours||[]).filter(h=>h.t>now-HOUR);
  const hourLabel=t=>new Date(t).getHours()+'h';
  function rainText(list,now){
    const wet=list.slice(0,6).find(h=>h.mm>=WET);
    return !wet?'Không mưa':wet.t<=now?'Có mưa':'Mưa lúc '+hourLabel(wet.t);
  }
  const keepUntil=(expires,now)=>Math.max(Date.parse(expires)||0,now+MIN_TTL);

  const api={slim,upcoming,rainText,iconName,keepUntil,coordKey,wxUrl,pickMode,placeName};
  if(typeof module==='object'&&module.exports){module.exports=api;return;}

  const doc=root.document;
  const chip=doc.querySelector('[data-weather]');
  if(!chip)return;
  const line=chip.parentElement,greet=line.querySelector('[data-home-greeting]');
  const NAV='<svg viewBox="0 0 24 24" aria-hidden="true"><polygon points="3 11 22 2 13 21 11 13 3 11"/></svg>';
  const LOC='<svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="12" r="7"/><circle cx="12" cy="12" r="2.5"/><path d="M12 2v3M12 19v3M2 12h3M19 12h3"/></svg>';
  const read=k=>{try{return root.localStorage.getItem(k);}catch(_){return null;}};
  const write=(k,v)=>{try{v===null?root.localStorage.removeItem(k):root.localStorage.setItem(k,v);}catch(_){}};
  const json=k=>{try{return JSON.parse(read(k));}catch(_){return null;}};
  const esc=s=>String(s).replace(/[&<>"']/g,c=>'&#'+c.charCodeAt(0)+';');

  const store=json(KEY)||{},pending=new Set(),failed={};
  /* spot = vị trí GPS đang dùng (null = Buôn Ma Thuột). seq tăng mỗi lần người dùng tự chọn, để bỏ kết quả định vị về muộn */
  let spot=null,seq=0,syncing=false,locating=false,allowed=false,problem='',sheet=null;
  write('tasco.wx.v1',null);

  const place=()=>spot||BMT;
  const current=now=>upcoming(store[coordKey(place())]?.hours,now);
  const native=()=>!!root.Capacitor?.isNativePlatform?.();
  const hidden=()=>doc.visibilityState==='hidden';

  /* Hỏi trạng thái quyền mà KHÔNG làm bật hộp xin quyền */
  async function permission(){
    try{
      const geo=native()&&root.Capacitor.Plugins?.Geolocation;
      if(geo){const s=await geo.checkPermissions();return s.location==='granted'||s.coarseLocation==='granted'?'granted':s.location;}
      return (await root.navigator.permissions.query({name:'geolocation'})).state;
    }catch(_){return 'unknown';}
  }
  async function readSpot(){
    if(!root.navigator.geolocation)throw Error('Không hỗ trợ định vị');
    const p=await new Promise((ok,fail)=>root.navigator.geolocation.getCurrentPosition(ok,fail,{enableHighAccuracy:false,timeout:10000,maximumAge:LOCATE_TTL}));
    const lat=p?.coords?.latitude,lon=p?.coords?.longitude;
    if(!Number.isFinite(lat)||!Number.isFinite(lon))throw Error('Tọa độ không hợp lệ');
    const prev=spot||json(SPOT),same=!!prev?.named&&coordKey(prev)===coordKey({lat,lon});
    return {lat,lon,at:Date.now(),name:same?prev.name:GENERIC,named:same};
  }
  function adopt(s){
    spot=s;write(SPOT,JSON.stringify(s));
    if(!s.named)nameSpot(s);
  }
  /* Tên phường/xã lấy bằng bộ tra địa chỉ sẵn có của app; lỗi thì giữ chữ "Vị trí của bạn" */
  async function nameSpot(s){
    try{
      const name=placeName(await root.reverseGeocodeAddress?.(s.lat,s.lon));
      if(spot!==s||name===GENERIC)return;
      s.name=name;s.named=true;write(SPOT,JSON.stringify(s));paint();
    }catch(_){}
  }

  /* Thiếu chỗ thì ẩn phần mưa trước, không cắt lời chào */
  function fit(){
    const rain=chip.querySelector('.wx-rain');if(!rain||!greet)return;
    rain.hidden=false;
    if(greet.scrollWidth>greet.clientWidth+1)rain.hidden=true;
  }
  function paint(){
    const now=Date.now(),list=current(now);
    chip.hidden=!list.length;
    if(list.length){
      const h=list[0],temp=Math.round(h.temp),rain=rainText(list,now);
      chip.innerHTML=icon(h.symbol)+'<b>'+temp+'°</b><span class="wx-rain">· '+rain+'</span>';
      chip.setAttribute('aria-label','Thời tiết '+place().name+': '+temp+' độ, '+rain.toLowerCase()+'. Chạm để xem dự báo theo giờ');
      fit();
    }
    render();
  }
  async function refresh(){
    if(hidden()||!root.fetch)return;
    const where=place(),key=coordKey(where),now=Date.now();
    if(pending.has(key)||store[key]?.until>now||now-(failed[key]||0)<RETRY){paint();return;}
    pending.add(key);paint();
    const ctl=typeof AbortController==='function'?new AbortController():null,timer=ctl&&setTimeout(()=>ctl.abort(),10000);
    try{
      const res=await root.fetch(wxUrl(where),ctl?{signal:ctl.signal}:{});
      if(!res.ok)throw Error('HTTP '+res.status);
      const hours=slim(await res.json());
      if(!hours.length)throw Error('Không có dữ liệu');
      store[key]={hours,until:keepUntil(res.headers.get('expires'),Date.now())};
      /* chỉ giữ 4 nơi mới nhất */
      Object.keys(store).sort((x,y)=>store[y].until-store[x].until).slice(4).forEach(k=>delete store[k]);
      write(KEY,JSON.stringify(store));
    }catch(_){failed[key]=Date.now();/* mất mạng: dùng bản lưu còn hạn giờ, không có thì ẩn */}
    finally{clearTimeout(timer);pending.delete(key);paint();}
  }
  /* Chọn nơi cần xem rồi mới tải dự báo */
  async function sync(){
    if(hidden()||syncing||locating)return;
    syncing=true;const mine=seq;
    try{
      const perm=await permission();
      if(mine!==seq)return;
      const pref=read(PREF);
      if(pickMode(pref,perm)==='gps'){
        const saved=spot||json(SPOT);
        spot=saved&&Date.now()-saved.at<SPOT_MAX?saved:null;
        if(!spot||Date.now()-spot.at>LOCATE_TTL){
          try{const s=await readSpot();if(mine!==seq)return;adopt(s);}catch(_){/* giữ vị trí gần nhất, chưa có thì Buôn Ma Thuột */}
        }else if(!spot.named)nameSpot(spot);
      }else if(pref==='bmt'||perm==='denied'||!allowed||Date.now()-spot?.at>SPOT_MAX)spot=null;
      /* còn lại: trình duyệt không báo trạng thái quyền, giữ vị trí vừa lấy khi bấm nút, không gọi định vị lại */
      await refresh();
    }finally{syncing=false;}
  }
  async function useMine(){
    const mine=++seq;locating=true;problem='';render();
    try{
      const s=await readSpot();
      if(mine!==seq)return;
      locating=false;allowed=true;write(PREF,'gps');adopt(s);
      await refresh();
    }catch(e){
      if(mine!==seq)return;
      locating=false;
      problem=e?.code===1?'Chưa được phép định vị. '+(native()?'Bật trong Cài đặt iPhone.':'Hãy cho phép trong cài đặt trình duyệt.'):'Chưa lấy được vị trí. Vui lòng thử lại.';
      render();
    }
  }
  function useDefault(){
    seq++;locating=false;problem='';spot=null;write(PREF,'bmt');
    refresh();
  }

  function close(){
    if(!sheet)return;
    sheet.remove();sheet=null;problem='';doc.removeEventListener('keydown',onKey);
    chip.focus({preventScroll:true});
  }
  function onKey(e){if(e.key==='Escape')close();}
  function render(){
    if(!sheet)return;
    const box=sheet.firstChild,focused=box.contains(doc.activeElement)&&doc.activeElement.className;
    const now=Date.now(),list=current(now),where=place(),h=list[0];
    box.setAttribute('aria-label','Thời tiết '+where.name);
    box.innerHTML='<i class="wx-grip" aria-hidden="true"></i>'
      +'<header><div class="wx-title"><h3>'+esc(where.name)+'</h3><p class="wx-sub">'+(spot?NAV+'Theo vị trí của bạn':'Vị trí mặc định')+'</p></div><button type="button" class="wx-x" aria-label="Đóng">×</button></header>'
      +(h?'<div class="wx-now">'+icon(h.symbol)+'<b>'+Math.round(h.temp)+'°</b><span>'+rainText(list,now)+'<small>Dự báo trong 6 giờ tới</small></span></div>'
        +'<div class="wx-hours">'+list.slice(0,6).map(x=>'<span>'+hourLabel(x.t)+icon(x.symbol)+'<em>'+Math.round(x.temp)+'°</em><small>'+(x.mm>=WET?x.mm.toLocaleString('vi-VN')+' mm':'&nbsp;')+'</small></span>').join('')+'</div>'
        :'<p class="wx-empty">'+(pending.has(coordKey(where))?'Đang tải dự báo…':'Chưa tải được dự báo. Kiểm tra mạng rồi thử lại.')+'</p>')
      +(spot?'<button type="button" class="wx-loc plain" data-wx="default">Xem Buôn Ma Thuột</button>'
        :'<button type="button" class="wx-loc" data-wx="mine"'+(locating?' disabled':'')+'>'+LOC+(locating?'Đang lấy vị trí…':'Dùng vị trí của tôi')+'</button>')
      +(problem?'<p class="wx-note" role="alert">'+problem+'</p>':'')
      +'<p>Dữ liệu dự báo: <a href="https://api.met.no/" target="_blank" rel="noopener">MET Norway</a> · <a href="https://creativecommons.org/licenses/by/4.0/" target="_blank" rel="noopener">CC BY 4.0</a>, app đã tóm tắt.</p>';
    if(focused)box.querySelector('.'+focused.split(' ')[0])?.focus({preventScroll:true});
  }
  function open(){
    if(sheet||!current(Date.now()).length)return;
    sheet=doc.createElement('div');sheet.className='wx-ov';
    sheet.innerHTML='<section class="wx-sheet" role="dialog" aria-modal="true"></section>';
    sheet.addEventListener('click',e=>{
      if(e.target===sheet||e.target.closest('.wx-x'))return close();
      const act=e.target.closest('[data-wx]')?.dataset.wx;
      if(act==='mine')useMine();else if(act==='default')useDefault();
    });
    doc.body.appendChild(sheet);doc.addEventListener('keydown',onKey);
    render();
    sheet.querySelector('.wx-x').focus({preventScroll:true});
  }

  chip.addEventListener('click',open);
  if(root.ResizeObserver){const ro=new root.ResizeObserver(fit);ro.observe(line);if(greet)ro.observe(greet);}
  doc.addEventListener('visibilitychange',sync);
  root.addEventListener('online',()=>{Object.keys(failed).forEach(k=>delete failed[k]);sync();});
  root.setInterval(sync,LOCATE_TTL);
  sync();
})(typeof window!=='undefined'?window:globalThis);
