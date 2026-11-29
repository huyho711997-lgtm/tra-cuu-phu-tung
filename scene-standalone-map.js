/* Sơ đồ hiện trường độc lập: bản đồ (đường phố/vệ tinh) làm nền + vẽ phác xe A/B, hướng di chuyển,
   điểm va chạm, vật cố định, ghi chú. Ảnh bản đồ chỉ được lưu khi các ô nền tải thành công. */
window.TascoSceneMap=(()=>{
  let pending=null;
  function load(){
    if(window.L?.map&&window.L?.maplibreGL&&window.maplibregl)return Promise.resolve(window.L);if(pending)return pending;
    pending=new Promise((resolve,reject)=>{
      const css=document.createElement('link');css.rel='stylesheet';css.href='https://cdnjs.cloudflare.com/ajax/libs/leaflet/1.9.4/leaflet.css';document.head.appendChild(css);
      const js=document.createElement('script');js.src='https://cdnjs.cloudflare.com/ajax/libs/leaflet/1.9.4/leaflet.js';
      /* Plugin xoay bản đồ nạp sau Leaflet; nạp lỗi thì vẫn dùng bản đồ không xoay được. */
      const rot=()=>new Promise(done=>{const r=document.createElement('script');r.src='https://cdn.jsdelivr.net/npm/leaflet-rotate@0.2.8/dist/leaflet-rotate.js';r.onload=r.onerror=()=>done();document.head.appendChild(r);});
      const vector=()=>new Promise(done=>{
        if(window.maplibregl&&window.L?.maplibreGL)return done();
        const c=document.createElement('link');c.rel='stylesheet';c.href='https://cdn.jsdelivr.net/npm/maplibre-gl@5.12.0/dist/maplibre-gl.css';document.head.appendChild(c);
        const g=document.createElement('script');g.src='https://cdn.jsdelivr.net/npm/maplibre-gl@5.12.0/dist/maplibre-gl.js';
        g.onerror=()=>done();g.onload=()=>{const p=document.createElement('script');p.src='https://cdn.jsdelivr.net/npm/@maplibre/maplibre-gl-leaflet@0.0.22/leaflet-maplibre-gl.js';p.onload=p.onerror=()=>done();document.head.appendChild(p);};document.head.appendChild(g);
      });
      js.onload=()=>window.L?.map?rot().then(vector).then(()=>resolve(window.L)):reject(Error('Không tải được bản đồ'));
      js.onerror=()=>reject(Error('Không tải được bản đồ'));
      if(window.L?.map)rot().then(vector).then(()=>resolve(window.L));
      else document.head.appendChild(js);
    });
    pending.catch(()=>pending=null);return pending;
  }
  const esc=s=>String(s==null?'':s).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
  const COLOR={a:'#18345e',b:'#c05d37',hit:'#d62839',fixed:'#5b6b7a',note:'#39808b'};
  const BASES={
    osm:{url:'https://tile.openstreetmap.org/{z}/{x}/{y}.png',max:19,native:19,attr:'© OpenStreetMap contributors'},
    ras:{url:'https://tile.openstreetmap.org/{z}/{x}/{y}.png',max:19,native:19,attr:'© OpenStreetMap contributors'},
    sat:{url:'https://server.arcgisonline.com/ArcGIS/rest/services/World_Imagery/MapServer/tile/{z}/{y}/{x}',max:19,native:19,attr:'Imagery © Esri, Maxar, Earthstar Geographics'}
  };
  const uid=()=>Math.random().toString(36).slice(2,9);
  const uiIcon=path=>'<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">'+path+'</svg>';
  const UI={close:uiIcon('<path d="m6 6 12 12M18 6 6 18"/>'),search:uiIcon('<circle cx="10.5" cy="10.5" r="6.5"/><path d="m16 16 4 4"/>'),pin:uiIcon('<circle cx="12" cy="12" r="7"/><circle cx="12" cy="12" r="2"/><path d="M12 2v3M12 19v3M2 12h3M19 12h3"/>'),car:uiIcon('<path d="m5 12 1.5-4A2 2 0 0 1 8.4 6.7h7.2A2 2 0 0 1 17.5 8l1.5 4"/><rect x="4" y="12" width="16" height="5.5" rx="1.7"/><path d="M7 17.5V19M17 17.5V19M8 14.8h.01M16 14.8h.01"/>'),hit:uiIcon('<path d="m12 2 1.8 6.1L19 5l-3.1 5.2L22 12l-6.1 1.8L19 19l-5.2-3.1L12 22l-1.8-6.1L5 19l3.1-5.2L2 12l6.1-1.8L5 5l5.2 3.1L12 2Z"/>'),path:uiIcon('<path d="M4 19 18 5M11 5h7v7"/><circle cx="5" cy="18" r="1"/>'),fixed:uiIcon('<path d="M4 20h16M7 20V5l5-2 5 2v15M10 8h4M10 12h4"/>'),note:uiIcon('<path d="M5 3h10l4 4v14H5zM15 3v5h4M8 12h8M8 16h6"/>'),undo:uiIcon('<path d="M9 7 4 12l5 5M4 12h9a6 6 0 0 1 6 6"/>'),trash:uiIcon('<path d="M4 7h16M10 4h4M6 7l1 13h10l1-13M10 11v5M14 11v5"/>')};
  /* dữ liệu cũ (A1/A2/A, B1/B2/B theo điểm) → đối tượng mới */
  function migrate(saved){
    const st=Object.assign({center:[12.68,108.05],zoom:6,base:'osm',bearing:0,objs:[],paths:[]},saved||{});
    st.objs=Array.isArray(st.objs)?st.objs.slice():[];st.paths=Array.isArray(st.paths)?st.paths.slice():[];
    const p=saved&&saved.points;
    if(p&&!st.objs.length&&!st.paths.length){
      for(const k of ['a','b']){
        const s=p[k+'Start'],e=p[k+'End'],z=p[k+'Stop'];
        if(s&&e)st.paths.push({k,pts:[s,e]});
        const at=z||e||s;
        if(at){let rot=0;if(s&&e){const dy=e[0]-s[0],dx=(e[1]-s[1])*Math.cos(s[0]*Math.PI/180);rot=(Math.atan2(dx,dy)*180/Math.PI+360)%360;}
          st.objs.push({id:uid(),t:k==='a'?'carA':'carB',ll:at,rot:Math.round(rot),txt:''});}
      }
    }
    delete st.points;return st;
  }
  const carSvg=(c,l)=>'<svg viewBox="0 0 28 52" width="28" height="52"><rect x="2" y="2" width="24" height="48" rx="7" fill="'+c+'" stroke="#fff" stroke-width="2"/><path d="M5 14 L9 8 H19 L23 14 Z" fill="#cfe6f2" opacity=".9"/><rect x="6" y="38" width="16" height="6" rx="2" fill="#cfe6f2" opacity=".7"/><text x="14" y="30" text-anchor="middle" font-family="sans-serif" font-weight="800" font-size="12" fill="#fff">'+l+'</text></svg>';
  // Xe giữ tỷ lệ theo mức phóng khi đặt. Giới hạn để vẫn dễ thao tác.
  const carScale=(zoom,reference)=>Math.max(.25,Math.min(4,Math.pow(2,zoom-reference)));
  function iconOf(L,o,selected,vrot,scale=1){
    const ring=selected?'<i class="scmap-ring"></i>':'';
    if(o.t==='carA'||o.t==='carB'){const k=o.t==='carA'?'a':'b';
      const w=28*scale,h=52*scale;
      return L.divIcon({className:'scmap-obj',html:'<div class="scmap-rot" style="width:'+w+'px;height:'+h+'px;transform:rotate('+(((o.rot||0)+(vrot||0)))+'deg)"><div style="transform:scale('+scale+');transform-origin:top left">'+carSvg(COLOR[k],k.toUpperCase())+'</div></div>'+ring,iconSize:[w,h],iconAnchor:[w/2,h/2]});}
    if(o.t==='hit')return L.divIcon({className:'scmap-obj',html:'<div class="scmap-hit">✸</div>'+ring,iconSize:[34,34],iconAnchor:[17,17]});
    if(o.t==='fixed')return L.divIcon({className:'scmap-obj',html:'<div class="scmap-fixed">'+esc((o.txt||'VC').slice(0,8))+'</div>'+ring,iconSize:[44,26],iconAnchor:[22,13]});
    return L.divIcon({className:'scmap-obj',html:'<div class="scmap-note">'+esc((o.txt||'Ghi chú').slice(0,40))+'</div>'+ring,iconSize:[110,24],iconAnchor:[55,12]});
  }
  async function geocode(q){
    const r=await fetch('https://nominatim.openstreetmap.org/search?format=json&limit=1&countrycodes=vn&accept-language=vi&q='+encodeURIComponent(q));
    if(!r.ok)throw Error('geocode');const a=await r.json();return a&&a[0]?[+a[0].lat,+a[0].lon]:null;
  }
  async function open(saved,onSave,opts){
    opts=opts||{};
    const L=await load(),previous=document.activeElement,overlay=document.createElement('div');overlay.className='scmap-overlay';
    overlay.innerHTML='<div class="scmap-dialog" role="dialog" aria-modal="true" aria-label="Sơ đồ hiện trường">'+
      '<header><div><small>SƠ ĐỒ HIỆN TRƯỜNG</small><strong>Bản đồ và vẽ phác</strong></div><button type="button" data-action="close" aria-label="Đóng">'+UI.close+'</button></header><div class="scmap-content">'+
      '<div class="scmap-search"><input type="search" data-q placeholder="Tìm địa chỉ / đường / xã…" aria-label="Tìm địa chỉ"><button type="button" data-action="find" aria-label="Tìm địa chỉ">'+UI.search+'</button><button type="button" data-action="gps" aria-label="Vị trí hiện tại">'+UI.pin+'</button></div>'+
      '<div class="scmap-seg" role="group" aria-label="Nền bản đồ"><button type="button" data-base="osm">Đường phố</button><button type="button" data-base="ras">Ảnh nhẹ</button><button type="button" data-base="sat">Vệ tinh</button></div>'+
      '<div class="scmap-map" aria-label="Bản đồ hiện trường"></div>'+
      '<div class="scmap-rotbar" hidden><span>Xoay bản đồ</span><input type="range" min="0" max="359" step="1" value="0" data-bearing aria-label="Xoay bản đồ"><button type="button" data-action="north" aria-label="Đưa bản đồ về hướng Bắc">Bắc ↑</button></div>'+
      '<div class="scmap-sel" hidden><b data-seltitle></b><input type="text" data-seltext maxlength="40" placeholder="Nội dung" hidden>'+
        '<label>Xoay <input type="range" min="0" max="359" step="1" data-rot></label><button type="button" data-action="rotl">−15°</button><button type="button" data-action="rotr">+15°</button><button type="button" data-action="del">Xóa</button></div>'+
      '<div class="scmap-help" role="status">Tìm đúng đoạn đường, thêm xe rồi kéo vào vị trí và xoay theo hướng đầu xe.</div>'+
      '<div class="scmap-tool-head"><strong>Thêm vào sơ đồ</strong><span>Chọn để đặt trên bản đồ</span></div>'+
      '<div class="scmap-tools">'+
        '<button type="button" data-add="carA">'+UI.car+'<span>Xe A</span></button><button type="button" data-add="carB">'+UI.car+'<span>Xe B</span></button><button type="button" data-add="hit">'+UI.hit+'<span>Va chạm</span></button>'+
        '<button type="button" data-path="a">'+UI.path+'<span>Hướng xe A</span></button><button type="button" data-path="b">'+UI.path+'<span>Hướng xe B</span></button><button type="button" data-add="fixed">'+UI.fixed+'<span>Vật cố định</span></button></div>'+
      '<div class="scmap-utilities"><button type="button" data-add="note">'+UI.note+'Ghi chú</button><button type="button" data-action="undo">'+UI.undo+'Hoàn tác</button><button type="button" data-action="clear">'+UI.trash+'Xóa hết</button></div>'+
      '<p class="scmap-note">Sơ đồ do người lập mô tả, xe thay đổi theo mức phóng; kích thước và hướng xe cần được kiểm tra lại. Nền bản đồ: © OpenStreetMap contributors / Esri.</p></div>'+
      '<footer class="scmap-actions"><button type="button" data-action="pathdone" hidden>Xong hướng đi</button><button type="button" class="scmap-primary" data-action="save">Lưu sơ đồ</button></footer></div>';
    document.body.appendChild(overlay);
    const oldOverflow=document.body.style.overflow;document.body.style.overflow='hidden';
    let closed=false,pathMode=null,selId=null,failed=0;
    const state=migrate(saved);
    // Sơ đồ cũ chưa có mốc kích thước: lấy đúng mức zoom từng lưu trước khi giới hạn nền.
    const oldZoom=Number.isFinite(Number(state.zoom))?Number(state.zoom):19;
    state.objs.forEach(o=>{if((o.t==='carA'||o.t==='carB')&&!Number.isFinite(o.sizeZoom))o.sizeZoom=oldZoom;});
    let vectorAvailable=!!(L.maplibreGL&&window.maplibregl);
    if(vectorAvailable){
      try{
        const probe=document.createElement('canvas').getContext('webgl');
        vectorAvailable=!!probe;
        probe?.getExtension('WEBGL_lose_context')?.loseContext();
      }catch(_){vectorAvailable=false;}
    }
    state.zoom=Math.min(state.base==='osm'&&vectorAvailable?22:19,oldZoom);if(!BASES[state.base])state.base='osm';
    const $=s=>overlay.querySelector(s);const help=$('.scmap-help');
    const canRot=!!(L.Map.prototype.setBearing);
    const map=L.map($('.scmap-map'),Object.assign({zoomControl:true,doubleClickZoom:false,maxZoom:22,zoomSnap:1,zoomDelta:1,wheelPxPerZoomLevel:90},canRot?{rotate:true,bearing:+state.bearing||0,touchRotate:true,rotateControl:false}:{})).setView(state.center,state.zoom);
    /* Góc đầu hướng Bắc trên màn hình (0 khi chưa xoay): xe/đối tượng quay theo = rot + góc này. */
    const northDeg=()=>{if(!canRot)return 0;const c=map.getCenter(),a=map.latLngToContainerPoint(c),b=map.latLngToContainerPoint([c.lat+0.0005,c.lng]);return Math.atan2(b.x-a.x,-(b.y-a.y))*180/Math.PI;};
    let tiles=null;
    if(canRot){const rb=$('.scmap-rotbar');rb.hidden=false;$('[data-bearing]').value=String(Math.round(((state.bearing||0)%360+360)%360));}
    let vectorFailed=false;
    function setBase(k){
      const target=BASES[k]?k:'osm',useVector=target==='osm'&&vectorAvailable;
      if(tiles)map.removeLayer(tiles);
      state.base=target;failed=0;vectorFailed=false;
      map.setMaxZoom(useVector?22:19);
      if(map.getZoom()>(useVector?22:19))map.setZoom(19,{animate:false});
      if(useVector){
        tiles=L.maplibreGL({style:'https://tiles.openfreemap.org/styles/positron',padding:0.5,interactive:false,
          canvasContextAttributes:{preserveDrawingBuffer:true},
          attribution:'© OpenMapTiles · © OpenStreetMap contributors'}).addTo(map);
        const gl=tiles.getMaplibreMap();
        const activeLayer=tiles;
        gl.on('error',()=>{if(tiles===activeLayer){vectorFailed=true;help.textContent='Bản đồ nét cao chưa tải đủ. Kiểm tra mạng rồi mở lại sơ đồ.';}});
        gl.on('webglcontextlost',()=>{if(tiles===activeLayer){vectorFailed=true;help.textContent='Thiết bị không thể hiển thị bản đồ nét cao. Hãy mở lại sơ đồ.';}});
      }else{
        const b=BASES[target];
        tiles=L.tileLayer(b.url,{maxZoom:b.max,maxNativeZoom:b.native,crossOrigin:'anonymous',attribution:b.attr}).addTo(map);
        tiles.bringToBack();
        tiles.on('loading',()=>{failed=0;});tiles.on('tileerror',()=>failed++);
        if(target==='osm'&&!vectorAvailable)help.textContent='Không tải được bản đồ nét cao. Đang dùng nền đường phố cơ bản.';
      }
      overlay.querySelectorAll('[data-base]').forEach(x=>x.setAttribute('aria-pressed',String(x.dataset.base===state.base)));
    }
    setBase(state.base);
    const layers=L.layerGroup().addTo(map);
    const objOf=id=>state.objs.find(o=>o.id===id);
    function arrowHtml(color,deg){return '<span style="color:'+color+';transform:rotate('+deg+'deg)">➤</span>';}
    function render(){
      layers.clearLayers();
      for(const pa of state.paths){
        const pts=pa.pts;if(!pts||pts.length<1)continue;const c=COLOR[pa.k];
        if(pts.length>1){L.polyline(pts,{color:c,weight:4,dashArray:'8 6'}).addTo(layers);
          const a=map.latLngToContainerPoint(pts[pts.length-2]),b=map.latLngToContainerPoint(pts[pts.length-1]),deg=Math.atan2(b.y-a.y,b.x-a.x)*180/Math.PI;
          L.marker(pts[pts.length-1],{interactive:false,icon:L.divIcon({className:'scmap-arrow',html:arrowHtml(c,deg),iconSize:[24,24],iconAnchor:[12,12]})}).addTo(layers);}
        else L.circleMarker(pts[0],{radius:4,color:c}).addTo(layers);
      }
      for(const o of state.objs){
        const m=L.marker(o.ll,{draggable:true,icon:iconOf(L,o,o.id===selId,northDeg(),carScale(map.getZoom(),o.sizeZoom??map.getZoom())),zIndexOffset:o.id===selId?1000:0}).addTo(layers);
        m.on('click',e=>{L.DomEvent.stopPropagation(e);if(!pathMode)select(o.id);});
        m.on('dragend',()=>{const q=m.getLatLng();o.ll=[q.lat,q.lng];select(o.id);});
      }
    }
    const NAME={carA:'Xe A',carB:'Xe B',hit:'Điểm va chạm',fixed:'Vật cố định',note:'Ghi chú'};
    function select(id){
      selId=id;const o=objOf(id),box=$('.scmap-sel');render();
      if(!o){box.hidden=true;return;}
      box.hidden=false;$('[data-seltitle]').textContent=NAME[o.t];
      const rot=o.t==='carA'||o.t==='carB';
      $('[data-rot]').parentNode.hidden=!rot;$('[data-action="rotl"]').hidden=!rot;$('[data-action="rotr"]').hidden=!rot;
      const tx=$('[data-seltext]');tx.hidden=!(o.t==='fixed'||o.t==='note');tx.value=o.txt||'';tx.placeholder=o.t==='fixed'?'VD: Cột, cây, trụ…':'Nội dung ghi chú';
      $('[data-rot]').value=o.rot||0;
    }
    function add(t){
      const sz=map.getSize(),n=state.objs.length,c=map.containerPointToLatLng([sz.x/2+((n%3)-1)*46,sz.y/2+((Math.floor(n/3)%3)-1)*46]),o={id:uid(),t,ll:[c.lat,c.lng],rot:0,txt:''};
      if(t==='carA'||t==='carB'){const had=state.objs.find(x=>x.t===t);if(had){help.textContent=NAME[t]+' đã có trên sơ đồ — kéo để đổi vị trí.';select(had.id);return;}}
      if(t==='carA'||t==='carB')o.sizeZoom=map.getZoom();
      state.objs.push(o);select(o.id);help.textContent='Đã thêm '+NAME[t]+' ở giữa bản đồ. Kéo tới đúng vị trí'+(t==='carA'||t==='carB'?', xoay đầu xe theo hướng đi.':'.');
    }
    function pathStart(k){
      pathMode=k;let pa=state.paths.find(x=>x.k===k);if(!pa){pa={k,pts:[]};state.paths.push(pa);}
      overlay.querySelectorAll('[data-path]').forEach(b=>b.setAttribute('aria-pressed',String(b.dataset.path===k)));$('[data-action="pathdone"]').hidden=false;
      select(null);help.textContent='Chạm lần lượt các điểm trên bản đồ để vẽ đường đi của xe '+k.toUpperCase()+' (điểm cuối có mũi tên), rồi bấm "Xong hướng đi".';
    }
    function pathEnd(){pathMode=null;overlay.querySelectorAll('[data-path]').forEach(b=>b.setAttribute('aria-pressed','false'));$('[data-action="pathdone"]').hidden=true;state.paths=state.paths.filter(p=>p.pts.length);render();help.textContent='Đã xong hướng đi.';}
    map.on('zoomend',render);
    if(canRot){const sl=$('[data-bearing]');map.on('rotate',()=>{render();if(sl)sl.value=String(Math.round(((map.getBearing()%360)+360)%360));});}
    map.on('click',e=>{
      if(pathMode){const pa=state.paths.find(x=>x.k===pathMode);pa.pts.push([e.latlng.lat,e.latlng.lng]);render();return;}
      select(null);
    });
    /* ---- tìm vị trí ---- */
    const go=(ll,z)=>map.setView(ll,z||18);
    async function find(q){
      q=String(q||'').trim();if(!q)return false;help.textContent='Đang tìm “'+q+'”…';
      try{const ll=await geocode(q);if(ll){go(ll,17);help.textContent='Đã tới vị trí tìm thấy. Kéo bản đồ để chỉnh cho đúng hiện trường.';return true;}}catch(_){}
      help.textContent='Không tìm thấy địa chỉ. Hãy thử từ khóa khác hoặc kéo bản đồ.';return false;
    }
    function gps(btn){
      if(!navigator.geolocation){help.textContent='Thiết bị không hỗ trợ định vị.';return;}
      if(btn)btn.disabled=true;
      navigator.geolocation.getCurrentPosition(p=>{if(btn)btn.disabled=false;go([p.coords.latitude,p.coords.longitude],19);help.textContent='Đã tới vị trí hiện tại. Kéo bản đồ nếu cần chỉnh.';},
        ()=>{if(btn)btn.disabled=false;help.textContent='Không lấy được vị trí. Kiểm tra quyền định vị hoặc tìm theo địa chỉ.';},{enableHighAccuracy:true,timeout:15000});
    }
    function close(){if(closed)return;closed=true;map.remove();overlay.remove();document.body.style.overflow=oldOverflow;if(previous&&previous.isConnected)previous.focus({preventScroll:true});}
    function blockedTile(img){const c=document.createElement('canvas');c.width=c.height=256;const x=c.getContext('2d',{willReadFrequently:true});x.drawImage(img,0,0,256,256);const p=x.getImageData(0,0,256,256).data;const yellow=y=>{const i=(y*256+10)*4;return p[i]>230&&p[i+1]>230&&p[i+2]<30;},black=y=>{const i=(y*256+10)*4;return p[i]<25&&p[i+1]<25&&p[i+2]<25;};return yellow(10)&&black(20)&&black(30)&&yellow(40)&&yellow(80)&&black(120);}
    async function capture(){
      const box=map.getContainer().getBoundingClientRect(),canvas=document.createElement('canvas');
      canvas.width=Math.round(box.width*2);canvas.height=Math.round(box.height*2+84);
      const ctx=canvas.getContext('2d');ctx.scale(2,2);ctx.fillStyle='#eaf1f2';ctx.fillRect(0,0,box.width,box.height+42);
      let count=0;
      ctx.save();ctx.beginPath();ctx.rect(0,0,box.width,box.height);ctx.clip();
      const bearingRad=northDeg()*Math.PI/180;
      if(typeof tiles.getMaplibreMap==='function'){
        const gl=tiles.getMaplibreMap();
        if(!gl.loaded()||vectorFailed)throw Error('Bản đồ nét cao chưa tải đủ. Hãy chờ rồi thử lại.');
        const canvasGL=gl.getCanvas(),container=tiles.getContainer();
        const pos=map.layerPointToContainerPoint(L.DomUtil.getPosition(container));
        const width=container.clientWidth,height=container.clientHeight;
        ctx.save();ctx.translate(pos.x,pos.y);ctx.rotate(bearingRad);
        ctx.drawImage(canvasGL,0,0,width,height);ctx.restore();count++;
      }else{
        for(const t of Object.values(tiles._tiles||{})){
          const img=t.el;if(!t.current||!img||!img.complete||!img.naturalWidth)continue;
          if((state.base==='osm'||state.base==='ras')&&blockedTile(img))throw Error('Nhà cung cấp đang chặn bản đồ. Hãy thử mạng khác.');
          const sc=map.getZoomScale(map.getZoom(),t.coords.z),sz=tiles.getTileSize().x*sc;
          const p=map.layerPointToContainerPoint(tiles._getTilePos(t.coords));
          ctx.save();ctx.translate(p.x,p.y);ctx.rotate(bearingRad);ctx.drawImage(img,0,0,sz+.6,sz+.6);ctx.restore();count++;
        }
      }
      ctx.restore();
      if(!count||failed)throw Error('Chưa tải đủ nền bản đồ. Kiểm tra mạng rồi thử lại.');
      /* hướng đi */
      for(const pa of state.paths){
        if(!pa.pts||pa.pts.length<2)continue;const c=COLOR[pa.k],P=pa.pts.map(x=>map.latLngToContainerPoint(x));
        ctx.strokeStyle='#fff';ctx.lineWidth=7;ctx.lineJoin='round';ctx.beginPath();P.forEach((p,i)=>i?ctx.lineTo(p.x,p.y):ctx.moveTo(p.x,p.y));ctx.stroke();
        ctx.strokeStyle=c;ctx.lineWidth=4;ctx.setLineDash([8,6]);ctx.beginPath();P.forEach((p,i)=>i?ctx.lineTo(p.x,p.y):ctx.moveTo(p.x,p.y));ctx.stroke();ctx.setLineDash([]);
        const a=P[P.length-2],b=P[P.length-1],ang=Math.atan2(b.y-a.y,b.x-a.x);ctx.fillStyle=c;ctx.beginPath();ctx.moveTo(b.x+6*Math.cos(ang),b.y+6*Math.sin(ang));ctx.lineTo(b.x-12*Math.cos(ang-.5),b.y-12*Math.sin(ang-.5));ctx.lineTo(b.x-12*Math.cos(ang+.5),b.y-12*Math.sin(ang+.5));ctx.closePath();ctx.fill();
      }
      /* đối tượng */
      for(const o of state.objs){
        const p=map.latLngToContainerPoint(o.ll);ctx.save();ctx.translate(p.x,p.y);
        if(o.t==='carA'||o.t==='carB'){
          const k=o.t==='carA'?'a':'b';ctx.scale(carScale(map.getZoom(),o.sizeZoom??map.getZoom()),carScale(map.getZoom(),o.sizeZoom??map.getZoom()));ctx.rotate(((o.rot||0)+northDeg())*Math.PI/180);
          ctx.fillStyle=COLOR[k];ctx.strokeStyle='#fff';ctx.lineWidth=2;
          if(ctx.roundRect){ctx.beginPath();ctx.roundRect(-12,-24,24,48,7);ctx.fill();ctx.stroke();}else{ctx.fillRect(-12,-24,24,48);ctx.strokeRect(-12,-24,24,48);}
          ctx.fillStyle='rgba(207,230,242,.9)';ctx.beginPath();ctx.moveTo(-9,-12);ctx.lineTo(-5,-18);ctx.lineTo(5,-18);ctx.lineTo(9,-12);ctx.closePath();ctx.fill();ctx.fillRect(-8,12,16,6);
          ctx.rotate(-((o.rot||0)+northDeg())*Math.PI/180);ctx.fillStyle='#fff';ctx.font='bold 12px sans-serif';ctx.textAlign='center';ctx.fillText(k.toUpperCase(),0,4);
        }else if(o.t==='hit'){
          ctx.fillStyle=COLOR.hit;ctx.font='bold 30px sans-serif';ctx.textAlign='center';ctx.shadowColor='#fff';ctx.shadowBlur=6;ctx.fillText('✸',0,10);
        }else if(o.t==='fixed'){
          const t=(o.txt||'VC').slice(0,8);ctx.fillStyle=COLOR.fixed;ctx.strokeStyle='#fff';ctx.lineWidth=2;ctx.fillRect(-22,-13,44,26);ctx.strokeRect(-22,-13,44,26);ctx.fillStyle='#fff';ctx.font='bold 10px sans-serif';ctx.textAlign='center';ctx.fillText(t,0,4);
        }else{
          const t=(o.txt||'Ghi chú').slice(0,40);ctx.font='bold 10px sans-serif';const w=Math.min(220,ctx.measureText(t).width+14);ctx.fillStyle='#fff';ctx.strokeStyle=COLOR.note;ctx.lineWidth=1.5;ctx.fillRect(-w/2,-11,w,22);ctx.strokeRect(-w/2,-11,w,22);ctx.fillStyle='#173255';ctx.textAlign='center';ctx.fillText(t,0,4);
        }
        ctx.restore();
      }
      ctx.fillStyle='#173255';ctx.textAlign='left';ctx.font='10px sans-serif';
      ctx.fillText('A, B: xe (đầu xe theo hướng mũi nhọn) · ✸ va chạm · nét đứt: hướng di chuyển · không theo tỷ lệ',8,box.height+15);
      ctx.fillText(state.base==='sat'?'Nền: Imagery © Esri, Maxar, Earthstar Geographics':(vectorAvailable&&state.base==='osm')?'Nền: OpenFreeMap © OpenMapTiles · © OpenStreetMap contributors':'Nền bản đồ © OpenStreetMap contributors',8,box.height+30);
      return canvas.toDataURL('image/jpeg',.8);
    }
    /* ---- sự kiện ---- */
    overlay.addEventListener('input',e=>{
      if(e.target.matches('[data-bearing]')){if(canRot)map.setBearing(+e.target.value);return;}
      const o=objOf(selId);if(!o)return;
      if(e.target.matches('[data-rot]')){o.rot=+e.target.value;render();}
      else if(e.target.matches('[data-seltext]')){o.txt=e.target.value;render();}
    });
    overlay.addEventListener('keydown',e=>{if(e.key==='Escape')close();else if(e.key==='Enter'&&e.target.matches('[data-q]')){e.preventDefault();find(e.target.value);}});
    overlay.addEventListener('click',async e=>{
      const b=e.target.closest('button');if(!b)return;
      if(b.dataset.base){setBase(b.dataset.base);return;}
      if(b.dataset.add){if(pathMode)pathEnd();add(b.dataset.add);return;}
      if(b.dataset.path){pathMode===b.dataset.path?pathEnd():pathStart(b.dataset.path);return;}
      const a=b.dataset.action;
      if(a==='close')close();
      else if(a==='north'){if(canRot)map.setBearing(0);}
      else if(a==='find')find($('[data-q]').value);
      else if(a==='gps')gps(b);
      else if(a==='pathdone')pathEnd();
      else if(a==='rotl'||a==='rotr'){const o=objOf(selId);if(o){o.rot=((o.rot||0)+(a==='rotl'?-15:15)+360)%360;select(selId);}}
      else if(a==='del'){state.objs=state.objs.filter(o=>o.id!==selId);select(null);}
      else if(a==='undo'){
        if(pathMode){const pa=state.paths.find(x=>x.k===pathMode);if(pa&&pa.pts.length){pa.pts.pop();render();}return;}
        if(state.objs.length){state.objs.pop();select(null);}else if(state.paths.length){state.paths.pop();render();}
      }
      else if(a==='clear'){state.objs=[];state.paths=[];pathMode=null;overlay.querySelectorAll('[data-path]').forEach(x=>x.setAttribute('aria-pressed','false'));$('[data-action="pathdone"]').hidden=true;select(null);}
      else if(a==='save'){
        if(pathMode)pathEnd();
        if(!state.objs.length&&!state.paths.some(p=>p.pts.length>1)){help.textContent='Hãy thêm ít nhất một xe hoặc vẽ một hướng đi.';return;}
        b.disabled=true;
        try{const c=map.getCenter();const next={center:[c.lat,c.lng],zoom:map.getZoom(),bearing:canRot?map.getBearing():0,base:state.base,objs:state.objs,paths:state.paths,imageDataUrl:await capture(),updatedAt:Date.now()};await onSave(next);close();}
        catch(err){help.textContent=err.message||'Chưa lưu được sơ đồ.';b.disabled=false;}
      }
    });
    render();select(null);
    setTimeout(()=>map.invalidateSize(),100);
    /* vị trí ban đầu: đã lưu → dùng; chưa → tìm theo địa điểm tai nạn, không được thì lấy GPS */
    if(!(saved&&saved.center)){
      const q=String(opts.location||'').trim();if(q)$('[data-q]').value=q;
      (async()=>{let ok=false;if(q)ok=await find(q);if(!ok&&!closed)gps(null);})();
    }
    $('[data-action="close"]').focus({preventScroll:true});
  }
  return {open};
})();
