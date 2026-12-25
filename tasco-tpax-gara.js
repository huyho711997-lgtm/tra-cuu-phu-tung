/* b242: giá sơ bộ gửi gara, dựng từ bản nháp Làm PASC. Ảnh bảng giá (vẽ canvas) hoặc tin nhắn chữ.
   Chỉ đưa thông tin gara cần: tên mục gara báo, giá gara, giá đề xuất, giảm giá. Không đưa giá kho tham khảo, hạng mục ghép TPAX hay mức độ tổn thất.
   Dòng chưa có giá hợp lệ ghi "Đang xem xét" và không cộng vào tổng. Số liệu tính bằng đúng hàm của tab Làm PASC. */
(function(root){'use strict';
  const TYPE={PT:'Phụ tùng',NC:'Nhân công',SON:'Sơn'},clean=v=>String(v??'').replace(/<[^>]*>/g,' ').replace(/\s+/g,' ').trim();
  const pct=v=>String(Math.round(v*100)/100).replace('.',',')+'%',p2=n=>String(n).padStart(2,'0');
  const fold=s=>clean(s).normalize('NFD').replace(/[\u0300-\u036f]/g,'').replace(/đ/gi,'d').toLowerCase();
  /* Tên để so với danh bạ gara: bỏ các chữ chung chung, còn lại phải trùng hẳn */
  const key=s=>fold(s).replace(/[^a-z0-9]+/g,' ').replace(/\b(cong ty|tnhh|cp|co phan|dich vu|ho kinh doanh|hkd|garage|gara|auto|o to|oto|xe)\b/g,' ').replace(/\s+/g,' ').trim();
  function contact(name,list){const k=key(name);if(k.length<3)return null;const hit=(list||[]).filter(g=>g&&g.phone&&key(g.name)===k);return hit.length===1?hit[0]:null;}

  function model({s,rec,R,plate='',now=new Date()}){
    const i=R.info(rec),t={gara:0,proposal:0,cut:0},by={PT:0,NC:0,SON:0};let wait=0;
    const rows=(s?.lines||[]).map((l,k)=>{
      const ok=R.pascDraftTotals({...s,lines:[l]}).missing===0,rate=ok?R.pascRate(s,l):0,after=ok?R.pascAfter(s,l):null;
      if(ok){t.gara+=l.tien;t.proposal+=l.duyet;t.cut+=l.duyet-after;by[l.loai]+=after;}else wait++;
      return {n:k+1,name:clean(l.ten_bg)||clean(l.ten_hm)||'Mục '+(k+1),type:TYPE[l.loai]||'',sl:Number(l.sl)||1,gara:l.tien??null,price:ok?l.duyet:null,rate,after,note:clean(l.ghi_chu),diff:ok&&l.duyet!==l.tien};
    });
    const real=v=>v&&!/^(chua co|khong co|khong ro|khac|-)$/.test(fold(v));
    /* Cả bảng cùng một mức giảm thì chỉ ghi ở dòng tổng */
    const rs=[...new Set(rows.filter(r=>r.price).map(r=>r.rate))],one=rs.length===1&&rs[0]>0?rs[0]:0;rows.forEach(r=>{r.show=!one&&r.price&&r.rate?r.rate:0;});
    return {rows,one,wait,done:rows.length-wait,by,...t,net:t.proposal-t.cut,off:t.cut>0,plate:clean(plate)||i.bien,so:clean(rec?.so_hs),gara_ten:i.gara||clean(s?.gara),car:[i.hang,i.hieu,i.nam].filter(real).join(' '),
      at:p2(now.getDate())+'/'+p2(now.getMonth()+1)+'/'+now.getFullYear(),notes:rows.some(r=>r.note)};
  }
  const FOOT='Giá sơ bộ, chưa phải giá duyệt chính thức.';
  function message(m,R,o={}){
    const f=R.fmt,L=['Chào '+(m.gara_ten||'anh/chị')+',','Tasco gửi giá sơ bộ xe '+(m.plate||m.so)+(m.plate&&m.so?' (hồ sơ '+m.so+')':'')+'.'];
    if(o.lines){
      L.push('');
      for(const r of m.rows)L.push(r.n+'. '+r.name+(r.sl!==1?' (SL '+String(r.sl).replace('.',',')+')':'')+': '+(r.price==null?'đang xem xét':(o.gara&&r.diff?f(r.gara)+' → ':'')+f(r.price)+(r.show?' (giảm '+pct(r.show)+')':''))+(o.note&&r.note?'. '+r.note:''));
    }
    L.push('');
    if(o.gara)L.push('Gara báo: '+f(m.gara)+' đ');
    L.push('Giá đề xuất: '+f(m.proposal)+' đ');
    if(m.off)L.push('Giảm giá'+(m.one?' '+pct(m.one):'')+': -'+f(m.cut)+' đ','Sau giảm: '+f(m.net)+' đ');
    if(m.wait)L.push('Chưa gồm '+m.wait+' mục đang xem xét.');
    L.push('',FOOT+' Gara xem và phản hồi giúp mục nào chưa thống nhất.');
    return L.join('\n');
  }
  const fileName=m=>'Gia-so-bo_'+(fold(m.plate||m.so).replace(/[^a-z0-9]+/g,'').toUpperCase()||'ho-so')+'.png';

  async function fonts(){try{if(root.document?.fonts?.load){await Promise.all(['600','700','800'].map(w=>root.document.fonts.load(w+' 14px "Plus Jakarta Sans"','ĂÂÊÔƠƯĐ áàảãạ ệ ỹ 0123')));await root.document.fonts.ready;}}catch(_){}}
  /* Khổ 600 px, vẽ gấp 2-3 lần để phóng to trên Zalo vẫn rõ */
  function draw(m,R,o={}){
    const f=R.fmt,FONT='"Plus Jakarta Sans","Segoe UI",system-ui,sans-serif',W=600,P=20,F=(w,s)=>w+' '+s+'px '+FONT;
    const cv=root.document.createElement('canvas'),c=cv.getContext('2d'),tw=(t,x)=>{c.font=x;return c.measureText(t).width;};
    const wrap=(t,x,max,lim=9)=>{const out=[];let cur='';for(const w of String(t).split(' ')){const n=cur?cur+' '+w:w;if(cur&&tw(n,x)>max){out.push(cur);cur=w;}else cur=n;}if(cur)out.push(cur);if(out.length>lim){out.length=lim;out[lim-1]+='…';}return out;};
    const NAVY='#183056',INK='#183056',MUT='#5d7787',LINE='#d5e4e9',TEAL='#2f7480',RED='#a83a2c';
    const cols=[...(o.gara?[['gara','Gara báo']]:[]),['price','Đề xuất'],...(m.off?[['after','Sau giảm']]:[])],num=(r,k)=>r[k]==null?(k==='gara'?'—':''):f(r[k]);
    const NF=F(700,13.5),NB=F(800,14),cw=cols.map(([k,l])=>Math.max(tw(l,F(700,11.5)),...m.rows.map(r=>tw(num(r,k),NB)),tw(f({gara:m.gara,price:m.proposal,after:m.net}[k]),NB))+18),SN=34,nameW=W-2*P-SN-cw.reduce((a,b)=>a+b,0)-6;
    const rows=m.rows.map(r=>{const sub=[r.type,r.sl!==1?'SL '+String(r.sl).replace('.',','):'',r.show?'giảm '+pct(r.show):''].filter(Boolean).join(' · '),a=wrap(r.name,NF,nameW,4),n=o.note&&r.note?wrap(r.note,F(500,11.5),nameW,3):[];return {r,a,sub,n,h:18+a.length*18+(sub?16:0)+n.length*15};});
    const garaL=wrap(m.gara_ten||'Gara',F(800,19),W-2*P-24,2),info=[m.car,m.so?'Hồ sơ '+m.so:''].filter(Boolean),head=74+garaL.length*24+info.length*18+18;
    const sums=[...(o.gara?[['Gara báo',f(m.gara)+' đ']]:[]),['Giá đề xuất',f(m.proposal)+' đ'],...(m.off?[['Giảm giá'+(m.one?' '+pct(m.one):''),'− '+f(m.cut)+' đ',RED]]:[])],sumH=16+sums.length*26+8,netH=56,foot=[FOOT+(m.wait?' Tổng chưa gồm '+m.wait+' mục đang xem xét.':''),'Gara xem và phản hồi giúp mục nào chưa thống nhất.'].flatMap(x=>wrap(x,F(600,12),W-2*P-24));
    const TH=36,tabH=TH+rows.reduce((a,x)=>a+x.h,0),H=P+head+16+tabH+16+sumH+netH+16+foot.length*18+P;
    let S=3;S=Math.min(S,Math.sqrt(14e6/(W*H)),8000/H);cv.width=Math.round(W*S);cv.height=Math.round(H*S);c.scale(S,S);c.textBaseline='middle';
    const rr=(x,y,w,h,q)=>{const [a,b,d,e]=Array.isArray(q)?q:[q,q,q,q];c.beginPath();c.moveTo(x+a,y);c.arcTo(x+w,y,x+w,y+h,b);c.arcTo(x+w,y+h,x,y+h,d);c.arcTo(x,y+h,x,y,e);c.arcTo(x,y,x+w,y,a);c.closePath();};
    const txt=(t,x,y,font,col,al='left')=>{c.font=font;c.fillStyle=col;c.textAlign=al;c.fillText(t,x,y);};
    const hero=(x,y,w,h,q)=>{const g=c.createLinearGradient(x,y,x+w,y+h);g.addColorStop(0,'#24507a');g.addColorStop(.5,NAVY);g.addColorStop(1,'#0d1c33');rr(x,y,w,h,q);c.fillStyle=g;c.fill();};
    c.fillStyle='#edf5f7';c.fillRect(0,0,W,H);
    let y=P;hero(P,y,W-2*P,head,20);
    txt('GIÁ SƠ BỘ SỬA CHỮA',P+22,y+28,F(800,12),'#84e0d2');txt(m.at,W-P-22,y+28,F(600,12.5),'#a9cfd8','right');
    {const pl=m.plate||'—',w=tw(pl,F(800,17))+24;rr(P+22,y+42,w,30,9);c.fillStyle='rgba(255,255,255,.14)';c.fill();c.strokeStyle='rgba(255,255,255,.4)';c.lineWidth=1;c.stroke();txt(pl,P+34,y+57.5,F(800,17),'#fff');}
    let hy=y+92;garaL.forEach(l=>{txt(l,P+22,hy,F(800,19),'#fff');hy+=24;});info.forEach(l=>{txt(l,P+22,hy,F(600,12.5),'#a9cfd8');hy+=18;});
    y+=head+16;
    const X=P,bw=W-2*P;rr(X,y,bw,tabH,16);c.fillStyle='#fff';c.fill();c.save();c.clip();
    c.fillStyle='#e3edf2';c.fillRect(X,y,bw,TH);txt('Hạng mục',X+SN+4,y+TH/2,F(700,11.5),MUT);
    const right=[];{let x=X+bw-12;for(let i=cols.length;i--;){right[i]=x;x-=cw[i];}}cols.forEach(([,l],i)=>txt(l,right[i],y+TH/2,F(700,11.5),MUT,'right'));
    let ry=y+TH;rows.forEach(({r,a,sub,n,h},k)=>{
      if(k){c.fillStyle=LINE;c.fillRect(X+14,ry,bw-28,1);}
      let ty=ry+18;txt(String(r.n),X+SN/2+3,ty,F(700,12),MUT,'center');
      if(r.price==null){if(o.gara)txt(num(r,'gara'),right[0],ty,NF,MUT,'right');txt('Đang xem xét',right[cols.length-1],ty,F(700,12.5),'#9a5b00','right');}
      else cols.forEach(([k2],i)=>{const last=i===cols.length-1;txt(num(r,k2),right[i],ty,last?NB:NF,last?INK:k2==='gara'?MUT:INK,'right');});
      a.forEach(l=>{txt(l,X+SN+4,ty,NF,INK);ty+=18;});if(sub){txt(sub,X+SN+4,ty-1,F(600,11.5),TEAL);ty+=16;}n.forEach(l=>{txt(l,X+SN+4,ty-1,F(500,11.5),MUT);ty+=15;});
      ry+=h;});
    c.restore();rr(X+.5,y+.5,bw-1,tabH-1,16);c.strokeStyle='#c7dde3';c.lineWidth=1;c.stroke();y+=tabH+16;
    rr(X,y,bw,sumH+netH,18);c.fillStyle='#fff';c.fill();c.strokeStyle='#c7dde3';c.stroke();
    sums.forEach(([l,v,col],i)=>{const sy=y+16+i*26+11;txt(l,X+20,sy,F(600,13.5),MUT);txt(v,X+bw-20,sy,F(800,15),col||INK,'right');});
    hero(X,y+sumH,bw,netH,[0,0,18,18]);txt((m.off?'Sau giảm':'Tổng cộng')+(m.wait?' (tạm tính)':''),X+20,y+sumH+netH/2,F(700,14),'#cfe3ea');txt(f(m.net)+' đ',X+bw-20,y+sumH+netH/2,F(800,22),'#fff','right');
    y+=sumH+netH+16;foot.forEach((l,i)=>txt(l,W/2,y+9+i*18,F(600,12),MUT,'center'));
    return cv;
  }
  const api={model,message,draw,fonts,contact,key,fileName};if(typeof module==='object'&&module.exports)module.exports=api;else root.TascoTpaxGara=api;
})(typeof window==='undefined'?globalThis:window);
