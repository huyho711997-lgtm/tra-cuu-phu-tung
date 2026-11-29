/* Nhận diện ngày/giờ người dùng gõ tự do và đưa về định dạng của app (dd/mm/yyyy, hh:mm).
 * Ví dụ: 11052026 → 11/05/2026 · 11-5-26 → 11/05/2026 · 1105 → 11/05/<năm nay> · 1030 → 10:30 · 9h5 → 09:05.
 * Không phụ thuộc DOM nên kiểm thử được bằng node (tests/tasco-dt.test.cjs). */
(function(root,factory){
  const api=factory();
  if(typeof module==='object'&&module.exports)module.exports=api;
  else root.TascoDT=api;
})(typeof window!=='undefined'?window:globalThis,function(){
  'use strict';
  const pad=n=>String(n).padStart(2,'0');
  const valid=(y,m,d)=>{if(!(y>=1900&&y<=2100&&m>=1&&m<=12&&d>=1&&d<=31))return false;const t=new Date(y,m-1,d);return t.getFullYear()===y&&t.getMonth()===m-1&&t.getDate()===d;};
  const year2=y=>y<100?2000+y:y;
  /* chữ "ngày/tháng/năm" và mọi ký tự không phải số đều là dấu tách */
  function parseDate(text,ref){
    const now=ref instanceof Date?ref:new Date(),t=String(text==null?'':text).normalize('NFC').trim();
    if(!t)return null;
    const parts=t.split(/\D+/).filter(Boolean);
    let d,m,y;
    if(parts.length>=3){[d,m,y]=parts.slice(0,3).map(Number);if(parts[2].length===3)return null;y=year2(y);}
    else if(parts.length===2){d=+parts[0];m=+parts[1];y=now.getFullYear();}
    else if(parts.length===1){
      const g=parts[0];
      if(g.length===8){d=+g.slice(0,2);m=+g.slice(2,4);y=+g.slice(4);}
      else if(g.length===6){d=+g.slice(0,2);m=+g.slice(2,4);y=year2(+g.slice(4));}
      else if(g.length===4){d=+g.slice(0,2);m=+g.slice(2);y=now.getFullYear();}
      else if(g.length===7){
        const a=[+g.slice(0,1),+g.slice(1,3),+g.slice(3)],b=[+g.slice(0,2),+g.slice(2,3),+g.slice(3)];
        if(valid(a[2],a[1],a[0]))[d,m,y]=a;else if(valid(b[2],b[1],b[0]))[d,m,y]=b;else return null;
      }
      else if(g.length<=2){d=+g;m=now.getMonth()+1;y=now.getFullYear();}
      else return null;
    }else return null;
    return valid(y,m,d)?{y,m,d}:null;
  }
  const fmtDate=p=>p?pad(p.d)+'/'+pad(p.m)+'/'+p.y:'';
  const normDate=(text,ref)=>fmtDate(parseDate(text,ref));
  /* giờ: 1030 · 930 · 10:30 · 10h30 · 10g5 · 10 giờ 30 phút · 9 */
  function parseTime(text){
    const t=String(text==null?'':text).normalize('NFC').trim().toLowerCase();if(!t)return null;
    const pm=/pm|chiều|tối/.test(t),am=/am|sáng/.test(t);
    const parts=t.split(/\D+/).filter(Boolean);let h,mi;
    if(parts.length>=2){h=+parts[0];mi=+parts[1];}
    else if(parts.length===1){const g=parts[0];
      if(g.length<=2){h=+g;mi=0;}else if(g.length===3){h=+g.slice(0,1);mi=+g.slice(1);}else if(g.length===4){h=+g.slice(0,2);mi=+g.slice(2);}else return null;}
    else return null;
    if(pm&&h<12)h+=12;if(am&&h===12)h=0;
    return h>=0&&h<=23&&mi>=0&&mi<=59?{h,m:mi}:null;
  }
  const fmtTime=p=>p?pad(p.h)+':'+pad(p.m):'';
  const normTime=text=>fmtTime(parseTime(text));
  /* Gõ dở: chỉ gom số thành dd/mm/yyyy khi đang gõ toàn số (có dấu tách do người dùng gõ thì giữ nguyên). */
  function liveDate(text){
    const s=String(text==null?'':text);if(!/^[\d/]*$/.test(s))return s;
    const dg=s.replace(/\D/g,'').slice(0,8);let o=dg.slice(0,2);if(dg.length>2)o+='/'+dg.slice(2,4);if(dg.length>4)o+='/'+dg.slice(4);
    return s.endsWith('/')&&dg.length<8&&/^\d{1,2}(\/\d{1,2})?\/$/.test(s)?s:o;
  }
  /* Ô nhập giờ gõ tay cho bảng chọn giờ: html + gắn sự kiện (setHm(h,m) đưa 2 bánh xe tới giờ vừa gõ). */
  const timeTypedHtml='<div class="wk-cal-type"><input type="text" inputmode="numeric" autocomplete="off" maxlength="16" placeholder="Gõ giờ, ví dụ 1030" data-st-in aria-label="Nhập giờ"><button type="button" class="dt-btn is-sm" data-st-set>Đặt giờ</button></div><p class="wk-cal-err" data-st-err role="alert" hidden></p>';
  function bindTime(el,setHm){
    const inp=el.querySelector('[data-st-in]'),err=el.querySelector('[data-st-err]'),btn=el.querySelector('[data-st-set]');if(!inp)return;
    const apply=()=>{
      const p=parseTime(inp.value);
      if(!p){if(err){err.textContent=String(inp.value||'').trim()?'Chưa nhận ra giờ. Ví dụ: 1030, 10h30 hoặc 9.':'Nhập giờ, ví dụ 1030.';err.hidden=false;}inp.setAttribute('aria-invalid','true');return;}
      inp.removeAttribute('aria-invalid');if(err)err.hidden=true;inp.value=fmtTime(p);setHm(p.h,p.m);
    };
    inp.addEventListener('keydown',e=>{if(e.key==='Enter'){e.preventDefault();apply();}});
    inp.addEventListener('input',()=>{inp.removeAttribute('aria-invalid');if(err)err.hidden=true;});
    inp.addEventListener('blur',()=>{const p=inp.value.trim()&&parseTime(inp.value);if(p)inp.value=fmtTime(p);});
    if(btn)btn.addEventListener('click',apply);
  }
  return {parseDate,fmtDate,normDate,parseTime,fmtTime,normTime,liveDate,timeTypedHtml,bindTime};
});
