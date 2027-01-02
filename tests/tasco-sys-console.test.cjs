const test=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path');
const R=f=>fs.readFileSync(path.join(__dirname,'..',f),'utf8');
test('b477: trang Quản trị hệ thống nối vào app, chỉ admin thấy lối vào',()=>{
  const h=R('mobile.html');
  assert.match(h,/tasco-sys-console\.css\?v=477-quan-tri/);assert.match(h,/tasco-sys-console\.js\?v=477-quan-tri/);
  assert.ok(h.includes('window.TascoSysConsole?.configure({client:()=>supabase})'));
  assert.match(h,/data-admin-only hidden onclick="TascoSysConsole&&TascoSysConsole\.open\(\)"/);
  assert.ok(R('sw.js').includes("tasco-sys-console.js?v=477-quan-tri"));
  assert.ok(R('tasco-sys-console.js').includes("F.isAdmin()"));
});
test('b477: Edge Function kiểm tra admin phía máy chủ, không trả API Secret về app',()=>{
  const f=R('supabase/functions/tasco-admin-console/index.ts');
  assert.ok(f.includes('user_profiles')&&f.includes('!== "admin"'));
  assert.ok(f.includes('api_key_masked')&&f.includes('secret_set'));
  assert.ok(!/api_secret\s*:\s*cfg\.api_secret|json\([^)]*api_secret/.test(f),'không đưa api_secret vào phản hồi');
  assert.ok(f.includes('Thử khoá với Cloudinary trước khi lưu'));
});
test('b477: bảng cấu hình chỉ service_role truy cập, hàm sức khoẻ không mở cho người dùng',()=>{
  const m=R('supabase/migrations/20270102150000_admin_console.sql');
  assert.ok(m.includes('enable row level security')&&m.includes('revoke all on public.tasco_admin_config from anon, authenticated'));
  assert.ok(!/create policy/i.test(m));
  assert.ok(m.includes('revoke all on function public.tasco_admin_health() from public, anon, authenticated')&&m.includes('grant execute on function public.tasco_admin_health() to service_role'));
});
test('b477: hàm hạn mức ưu tiên cấu hình đặt từ app và không dùng cache lệch tài khoản',()=>{
  const f=R('supabase/functions/tasco-cloudinary-usage/index.ts');
  assert.ok(f.includes('tasco_admin_config')&&f.includes('cache.cloud === cloud'));
});
test('b477: tên class không trùng với phần khác của app (tiền tố qt-)',()=>{
  const css=R('tasco-sys-console.css'),js=R('tasco-sys-console.js');
  assert.ok(!/\.sc-|\bsc-/.test(css+js));
  assert.ok(js.includes('qt-card')&&css.includes('.qt-card'));
});
