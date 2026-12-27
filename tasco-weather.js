/* b369: thời tiết Buôn Ma Thuột ở dòng lời chào trang chủ.
   Nguồn: MET Norway Locationforecast (CC BY 4.0). Điều khoản: gọi thưa, lưu đệm theo Expires, ngoài Bắc Âu giữ ít nhất 3 giờ,
   chỉ tải khi đang mở app. Vùng này không có "xác suất mưa", nên chỉ nói có mưa hay không theo lượng mưa dự báo. */
(function(root){
  'use strict';
  const PLACE={name:'Buôn Ma Thuột',lat:12.6667,lon:108.05};
  const URL_WX='https://api.met.no/weatherapi/locationforecast/2.0/compact?lat='+PLACE.lat+'&lon='+PLACE.lon;
  const KEY='tasco.wx.v1',HOUR=3600000,MIN_TTL=3*HOUR,RETRY=5*60000,WET=0.1;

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

  const api={slim,upcoming,rainText,iconName,keepUntil};
  if(typeof module==='object'&&module.exports){module.exports=api;return;}

  const doc=root.document;
  let cache=null,busy=false,failedAt=0,sheet=null;
  try{const c=JSON.parse(root.localStorage.getItem(KEY));if(Array.isArray(c?.hours))cache=c;}catch(_){}

  const chip=doc.querySelector('[data-weather]');
  if(!chip)return;
  const line=chip.parentElement,greet=line.querySelector('[data-home-greeting]');

  /* Thiếu chỗ thì ẩn phần mưa trước, không cắt lời chào */
  function fit(){
    const rain=chip.querySelector('.wx-rain');if(!rain||!greet)return;
    rain.hidden=false;
    if(greet.scrollWidth>greet.clientWidth+1)rain.hidden=true;
  }
  function paint(){
    const now=Date.now(),list=upcoming(cache?.hours,now);
    chip.hidden=!list.length;
    if(!list.length)return;
    const h=list[0],temp=Math.round(h.temp),rain=rainText(list,now);
    chip.innerHTML=icon(h.symbol)+'<b>'+temp+'°</b><span class="wx-rain">· '+rain+'</span>';
    chip.setAttribute('aria-label','Thời tiết '+PLACE.name+': '+temp+' độ, '+rain.toLowerCase()+'. Chạm để xem dự báo theo giờ');
    fit();
  }
  async function refresh(){
    if(doc.visibilityState==='hidden'||!root.fetch)return;
    const now=Date.now();
    if(busy||(cache&&cache.until>now)||now-failedAt<RETRY){paint();return;}
    busy=true;
    const ctl=typeof AbortController==='function'?new AbortController():null,timer=ctl&&setTimeout(()=>ctl.abort(),10000);
    try{
      const res=await root.fetch(URL_WX,ctl?{signal:ctl.signal}:{});
      if(!res.ok)throw Error('HTTP '+res.status);
      const hours=slim(await res.json());
      if(!hours.length)throw Error('Không có dữ liệu');
      cache={hours,until:keepUntil(res.headers.get('expires'),Date.now())};
      try{root.localStorage.setItem(KEY,JSON.stringify(cache));}catch(_){}
    }catch(_){failedAt=Date.now();/* mất mạng: dùng bản lưu còn hạn giờ, không có thì ẩn */}
    finally{clearTimeout(timer);busy=false;paint();}
  }

  function close(){
    if(!sheet)return;
    sheet.remove();sheet=null;doc.removeEventListener('keydown',onKey);
    chip.focus({preventScroll:true});
  }
  function onKey(e){if(e.key==='Escape')close();}
  function open(){
    const now=Date.now(),list=upcoming(cache?.hours,now);
    if(!list.length||sheet)return;
    const h=list[0];
    sheet=doc.createElement('div');sheet.className='wx-ov';
    sheet.innerHTML='<section class="wx-sheet" role="dialog" aria-modal="true" aria-label="Thời tiết '+PLACE.name+'"><i class="wx-grip" aria-hidden="true"></i>'
      +'<header><h3>'+PLACE.name+'</h3><button type="button" class="wx-x" aria-label="Đóng">×</button></header>'
      +'<div class="wx-now">'+icon(h.symbol)+'<b>'+Math.round(h.temp)+'°</b><span>'+rainText(list,now)+'<small>Dự báo trong 6 giờ tới</small></span></div>'
      +'<div class="wx-hours">'+list.slice(0,6).map(x=>'<span>'+hourLabel(x.t)+icon(x.symbol)+'<em>'+Math.round(x.temp)+'°</em><small>'+(x.mm>=WET?x.mm.toLocaleString('vi-VN')+' mm':'&nbsp;')+'</small></span>').join('')+'</div>'
      +'<p>Dữ liệu dự báo: <a href="https://api.met.no/" target="_blank" rel="noopener">MET Norway</a> · <a href="https://creativecommons.org/licenses/by/4.0/" target="_blank" rel="noopener">CC BY 4.0</a>, app đã tóm tắt.</p></section>';
    sheet.addEventListener('click',e=>{if(e.target===sheet||e.target.closest('.wx-x'))close();});
    doc.body.appendChild(sheet);doc.addEventListener('keydown',onKey);
    sheet.querySelector('.wx-x').focus({preventScroll:true});
  }

  chip.addEventListener('click',open);
  if(root.ResizeObserver){const ro=new root.ResizeObserver(fit);ro.observe(line);if(greet)ro.observe(greet);}
  doc.addEventListener('visibilitychange',refresh);
  root.addEventListener('online',()=>{failedAt=0;refresh();});
  root.setInterval(refresh,10*60000);
  refresh();
})(typeof window!=='undefined'?window:globalThis);
