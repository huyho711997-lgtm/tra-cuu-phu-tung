/* TASCO DLK service worker.
 * Mục tiêu: cho phép cài như ứng dụng và mở lại được khi mạng yếu, KHÔNG làm app bị "kẹt" bản cũ.
 *  - Trang/asset cùng origin: ưu tiên MẠNG (luôn lấy bản mới nhất), chỉ dùng cache khi mất mạng.
 *  - Thư viện CDN tĩnh (esm.sh, font): lấy từ cache trước, cập nhật ngầm.
 *  - Mọi thứ khác (Supabase, Cloudinary, API, POST...) đi thẳng ra mạng, KHÔNG bao giờ cache.
 * Đổi CACHE_VERSION khi cần buộc làm mới toàn bộ cache.
 */
importScripts('./tasco-case-notice.js?v=case-card-12');
importScripts('./tasco-notice-handoff.js?v=2');
const CACHE_VERSION = 'v551';
const SHELL_CACHE = 'tasco-shell-' + CACHE_VERSION;
const CDN_CACHE = 'tasco-cdn-' + CACHE_VERSION;
const SHELL_URLS = ['./tasco-soan.js?v=496-o-ra-lenh','./tasco-soan.css?v=496-o-ra-lenh','./tasco-tpax-bentg.js?v=423-ben-tham-gia','./tasco-tpax-bentg.css?v=427-muc-do-dd','./tasco-home-board.js?v=415-duyet-gia','./tasco-home-board.css?v=404-banner','./tasco-weather.js?v=370','./tasco-weather.css?v=370','./tasco-nav-autohide.js?v=399','./tasco-nav-autohide.css?v=399','./tasco-session-storage.js?v=180-session','./mobile', './tailwind.css', './tasco-home-highlights.css?v=451-banner-dong', './tasco-home-highlights.js?v=451-banner-dong', './tasco-tet.css?v=481-lop-tren', './tasco-tet.js?v=481-lop-tren', './tasco-case-inbox.css?v=9-chu-nho', './tasco-case-inbox.js?v=11-dong-bo', './tasco-case-notice.js?v=case-card-12', './tasco-tpax-soat.js?v=434-soat-gon', './registration-ocr.js?v=models-ui-20261125', './registration-ocr.css?v=models-ui-20261125', './tasco-remote-check.js?v=9', './tasco-remote-push.js?v=384-dm-gara', './tasco-tpax-review.js?v=453-khau-hao', './tasco-tpax-plan.js?v=454-lam-tron', './tasco-tpax-trinh.js?v=4', './tasco-tpax-dg.js?v=273-pasc-kem-bt', './tasco-tpax-hsbt.js?v=394-thu-huong', './tasco-tpax-sync.js?v=3', './tasco-tpax-report.js?v=493-du-phong', './tasco-tpax-gcn.js?v=463-gcn-nhanh', './tasco-tpax-log.js?v=4', './tasco-tpax-health.js?v=393-nut-canh-bao','./tasco-sys-console.js?v=477-quan-tri','./tasco-sys-console.css?v=477-quan-tri','./tasco-cpgd.js?v=485-tu-ho-so','./tasco-cpgd.css?v=485-tu-ho-so', './tasco-tpax-login.js?v=336-dang-nhap', './tasco-bg-upload.js?v=1', './tasco-tpax-push.js?v=2-pdf', './tasco-tpax-mail.js?v=395-nam-don', './tasco-tpax-gara.js?v=1', './tasco-tpax-items.js?v=4-master', './tasco-tpax-zshare.js?v=401-gui-zalo-gon', './manifest.webmanifest', './icons/icon-192.png?v=tasco-notice', './icons/icon-512.png', './icons/icon-180.png?v=tasco-notice'];
const CDN_HOSTS = new Set([
  'cdn.tailwindcss.com',
  'cdnjs.cloudflare.com',
  'esm.sh',
  'fonts.googleapis.com',
  'fonts.gstatic.com'
]);

self.addEventListener('install', event => {
  event.waitUntil((async () => {
    const cache = await caches.open(SHELL_CACHE);
    // addAll thất bại nếu 1 URL lỗi -> thêm từng cái để không chặn việc cài đặt.
    await Promise.all(SHELL_URLS.map(url => cache.add(url).catch(() => {})));
    await self.skipWaiting();
  })());
});

self.addEventListener('activate', event => {
  event.waitUntil((async () => {
    const keep = new Set([SHELL_CACHE, CDN_CACHE]);
    const names = await caches.keys();
    await Promise.all(names.filter(n => n.startsWith('tasco-') && !keep.has(n)).map(n => caches.delete(n)));
    await self.clients.claim();
  })());
});

async function networkFirst(request, fallbackUrl) {
  const cache = await caches.open(SHELL_CACHE);
  try {
    const response = await fetch(request);
    if (response && response.ok) cache.put(request, response.clone());
    return response;
  } catch (error) {
    const cached = (await cache.match(request, { ignoreSearch: true })) || (fallbackUrl && await cache.match(fallbackUrl));
    if (cached) return cached;
    throw error;
  }
}

async function staleWhileRevalidate(request) {
  const cache = await caches.open(CDN_CACHE);
  const cached = await cache.match(request);
  const refresh = fetch(request).then(response => {
    // Chấp nhận response opaque (no-cors) của script/font CDN, nhưng bỏ qua lỗi.
    if (response && (response.ok || response.type === 'opaque')) cache.put(request, response.clone());
    return response;
  }).catch(() => null);
  return cached || (await refresh) || Response.error();
}

self.addEventListener('fetch', event => {
  const { request } = event;
  if (request.method !== 'GET') return;
  const url = new URL(request.url);

  if (url.origin === self.location.origin && /\/vendor\/[^/]+-\d+\.\d+\.\d+(\.min)?\.js$/.test(url.pathname)) {
    // Thư viện đóng gói có số phiên bản trong tên tệp: không bao giờ đổi nội dung -> lấy cache trước, mở app nhanh khi mạng yếu.
    event.respondWith(staleWhileRevalidate(request));
    return;
  }
  if (url.origin === self.location.origin) {
    // Chỉ xử lý trong phạm vi của SW; điều hướng thất bại -> trang mobile đã cache.
    event.respondWith(networkFirst(request, request.mode === 'navigate' ? './mobile' : null));
    return;
  }
  if (CDN_HOSTS.has(url.hostname)) {
    event.respondWith(staleWhileRevalidate(request));
  }
  // Còn lại: không can thiệp (Supabase, Cloudinary, API...).
});

// When the owner requests detailed lock-screen previews, show only plate and garage.
const CASE_ICON = new URL('./icons/icon-192.png?v=tasco-notice',self.registration.scope).href;
function caseNotice(payload) {
  const notice=self.TascoCaseNotice.render(payload);
  if(!notice)return Promise.resolve();
  return self.registration.showNotification(notice.title,{
    body:notice.body,icon:CASE_ICON,tag:notice.tag,...(notice.tpax||notice.ai||notice.push?{renotify:true}:{}),
    data:notice.pasc?{tascoTpaxPasc:true,ref:notice.pasc}:notice.ai?{tascoTpaxAi:true,job:notice.ai}:notice.push?{tascoTpaxPush:true}:notice.tpax?{tascoTpaxSync:true}:{tascoCaseNotice:true,...(payload?.kind!=='demo'&&self.TascoNoticeHandoff?.ref(payload?.noticeRef)?{ref:payload.noticeRef}:{})}
  });
}
self.addEventListener('message',event=>{
  if(event.data?.type!=='TASCO_CASE_PUSH_DEMO'||!event.source?.url)return;
  const source=new URL(event.source.url),scope=new URL(self.registration.scope);
  if(source.origin!==scope.origin||!source.pathname.startsWith(scope.pathname))return;
  event.waitUntil(new Promise(resolve=>setTimeout(resolve,5000)).then(()=>caseNotice({kind:'demo'})));
});
self.addEventListener('push',event=>{
  let payload;
  try{payload=event.data?.json();}catch(_){return;}
  if(payload&&typeof payload.kind==='string')event.waitUntil(caseNotice(payload));
});
async function focusMobile(url,message){
  const open=(await self.clients.matchAll({type:'window',includeUncontrolled:true})).find(c=>{
    const path=new URL(c.url);
    return path.origin===url.origin&&(path.pathname===url.pathname||path.pathname===url.pathname+'.html');
  });
  if(open){await open.focus();open.postMessage(message);}
  else await self.clients.openWindow(url.href);
}
self.addEventListener('notificationclick',event=>{
  if(event.notification.data?.tascoTpaxPasc===true){
    event.notification.close();
    const ref=self.TascoNoticeHandoff?.ref(event.notification.data.ref);
    if(ref){const url=new URL('./mobile',self.registration.scope);url.searchParams.set('tpax-pasc',ref);event.waitUntil(focusMobile(url,{type:'TASCO_OPEN_TPAX_PASC',ref}));}
    return;
  }
  // AI đọc xong hồ sơ TPAX (thông báo do chính app tạo khi đang ở nền): mở đúng hồ sơ, tab Bổ sung.
  if(event.notification.data?.tascoTpaxAi===true){
    event.notification.close();
    // job: thông báo đẩy từ máy trung gian (đọc nền, không mang số hồ sơ); so: thông báo do chính app tạo.
    const job=String(event.notification.data.job||''),so=String(event.notification.data.so||'');
    const url=new URL('./mobile',self.registration.scope);
    if(/^[0-9]{13}_[a-f0-9]{16}$/.test(job)){url.searchParams.set('tpax-ai-job',job);event.waitUntil(focusMobile(url,{type:'TASCO_OPEN_TPAX_AI',job}));}
    else if(/^[A-Za-z0-9][A-Za-z0-9\/_.-]{2,59}$/.test(so)){url.searchParams.set('tpax-ai',so);event.waitUntil(focusMobile(url,{type:'TASCO_OPEN_TPAX_AI',so}));}
    return;
  }
  // b128: máy trung gian đẩy xong hồ sơ giám định từ xa lên TPAX: mở app ở màn Giám định từ xa.
  if(event.notification.data?.tascoTpaxPush===true){
    event.notification.close();
    event.waitUntil(focusMobile(new URL('./mobile',self.registration.scope),{type:'TASCO_FOCUS'}));
    return;
  }
  // Đồng bộ TPAX lỗi/chạy lại: mở thẳng màn Hồ sơ TPAX (chỉ admin xem được).
  if(event.notification.data?.tascoTpaxSync===true){
    event.notification.close();
    event.waitUntil(focusMobile(new URL('./mobile?tpax-sync=1',self.registration.scope),{type:'TASCO_OPEN_TPAX'}));
    return;
  }
  if(event.notification.data?.tascoCaseNotice!==true)return;
  event.notification.close();
  event.waitUntil((async()=>{
    const url=new URL('./mobile?case-notice=1',self.registration.scope);
    const ref=self.TascoNoticeHandoff?.ref(event.notification.data.ref);
    if(ref)url.searchParams.set('notice-ref',ref);
    const open=(await self.clients.matchAll({type:'window',includeUncontrolled:true})).find(c=>{
      const path=new URL(c.url);
      return path.origin===url.origin&&(path.pathname===url.pathname||path.pathname===url.pathname+'.html');
    });
    if(open){await open.focus();open.postMessage({type:'TASCO_OPEN_CASE_NOTICES',...(ref?{ref}:{})});}
    else await self.clients.openWindow(url.href);
  })());
});
