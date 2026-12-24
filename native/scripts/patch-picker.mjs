// TASCO: thêm hàm tascoPickPhotos vào @capgo/camera-preview để mở thẳng thư viện Ảnh (xem swift/TascoPhotoPicker.swift).
// Chạy trong `npm run sync` (qua patch-plugins.mjs), an toàn khi chạy nhiều lần; plugin đổi cấu trúc thì bỏ qua, web tự dùng ô chọn tệp như cũ.
import { readFile, writeFile, copyFile } from 'node:fs/promises';
import { existsSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import path from 'node:path';

const here = path.dirname(fileURLToPath(import.meta.url));
const dir = process.env.PHOTOS_PLUGIN_DIR || path.resolve(here, '..', 'node_modules/@capgo/camera-preview/ios/Sources/CapgoCameraPreviewPlugin');
const MARK = 'TASCO: mở thẳng thư viện ảnh';

export async function patchPicker() {
  const plg = path.join(dir, 'Plugin.swift');
  if (!existsSync(plg)) { console.warn('patch-picker: không thấy plugin camera, bỏ qua.'); return; }
  let p = await readFile(plg, 'utf8');
  if (p.includes(MARK)) { console.log('patch-picker: đã vá từ trước.'); return; }
  const decl = '        CAPPluginMethod(name: "capture", returnType: CAPPluginReturnPromise),\n';
  const anchor = '    @objc func startRecordVideo(_ call: CAPPluginCall) {\n';
  if (p.split(decl).length !== 2 || p.split(anchor).length !== 2) { console.warn('patch-picker: không thấy/trùng đoạn cần vá (plugin đã đổi?), bỏ qua.'); return; }
  p = p.replace(decl, decl + '        CAPPluginMethod(name: "tascoPickPhotos", returnType: CAPPluginReturnPromise),\n');
  p = p.replace(anchor, `    // ${MARK}: nhận {limit, maxSide}, trả {photos:[{name, data: base64 JPEG}], failed:n}; đóng bảng chọn thì photos rỗng
    @objc func tascoPickPhotos(_ call: CAPPluginCall) {
        let limit = min(max(call.getInt("limit") ?? 1, 1), 30)
        let maxSide = min(max(call.getInt("maxSide") ?? 2600, 800), 4000)
        DispatchQueue.main.async {
            guard var host = self.bridge?.viewController else { call.reject("Chưa mở được thư viện ảnh"); return }
            while let top = host.presentedViewController, !top.isBeingDismissed { host = top }
            let shown = TascoPhotoPicker.present(from: host, limit: limit, maxSide: maxSide) { photos, failed in
                call.resolve(["photos": photos, "failed": failed])
            }
            if !shown { call.reject("Thư viện ảnh đang mở") }
        }
    }

` + anchor);
  await copyFile(path.join(here, 'swift', 'TascoPhotoPicker.swift'), path.join(dir, 'TascoPhotoPicker.swift'));
  await writeFile(plg, p);
  console.log('patch-picker: đã thêm tascoPickPhotos.');
}
