// TASCO: thêm hàm tascoSaveToPhotos vào @capgo/camera-preview để lưu thẳng cả loạt ảnh vào thư viện Ảnh
// (không mở bảng chia sẻ). Chỉ cần quyền "thêm ảnh" (NSPhotoLibraryAddUsageDescription, đã có trong Info.plist).
// Chạy trong `npm run sync` (qua patch-plugins.mjs), an toàn khi chạy nhiều lần; plugin đổi cấu trúc thì bỏ qua.
import { readFile, writeFile } from 'node:fs/promises';
import { existsSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import path from 'node:path';

const here = path.dirname(fileURLToPath(import.meta.url));
const dir = process.env.PHOTOS_PLUGIN_DIR || path.resolve(here, '..', 'node_modules/@capgo/camera-preview/ios/Sources/CapgoCameraPreviewPlugin');
const MARK = 'TASCO: lưu ảnh thẳng vào thư viện';

export async function patchPhotos() {
  const plg = path.join(dir, 'Plugin.swift');
  if (!existsSync(plg)) { console.warn('patch-photos: không thấy plugin camera, bỏ qua.'); return; }
  let p = await readFile(plg, 'utf8');
  if (p.includes(MARK)) { console.log('patch-photos: đã vá từ trước.'); return; }

  const decl = '        CAPPluginMethod(name: "capture", returnType: CAPPluginReturnPromise),\n';
  const anchor = '    @objc func startRecordVideo(_ call: CAPPluginCall) {\n';
  if (p.split(decl).length !== 2 || p.split(anchor).length !== 2) {
    console.warn('patch-photos: không thấy/trùng đoạn cần vá (plugin đã đổi?), bỏ qua.'); return;
  }
  p = p.replace(decl, decl + '        CAPPluginMethod(name: "tascoSaveToPhotos", returnType: CAPPluginReturnPromise),\n');
  p = p.replace(anchor, `    // ${MARK}: nhận {images:[base64 JPEG...]}, ghi cả loạt trong MỘT lần thay đổi thư viện, trả {saved:n}
    @objc func tascoSaveToPhotos(_ call: CAPPluginCall) {
        let list = call.getArray("images", String.self) ?? []
        if list.isEmpty { call.reject("Không có ảnh để lưu"); return }
        let write: () -> Void = {
            var urls: [URL] = []
            for b64 in list {
                guard let data = Data(base64Encoded: b64, options: .ignoreUnknownCharacters), !data.isEmpty else { continue }
                let url = FileManager.default.temporaryDirectory.appendingPathComponent(UUID().uuidString + ".jpg")
                if (try? data.write(to: url)) != nil { urls.append(url) }
            }
            if urls.isEmpty { call.reject("Ảnh không hợp lệ"); return }
            PHPhotoLibrary.shared().performChanges({
                for u in urls { PHAssetChangeRequest.creationRequestForAssetFromImage(atFileURL: u) }
            }, completionHandler: { ok, err in
                for u in urls { try? FileManager.default.removeItem(at: u) }
                if ok { call.resolve(["saved": urls.count]) }
                else { call.reject(err?.localizedDescription ?? "Không lưu được vào thư viện Ảnh") }
            })
        }
        let handle: (PHAuthorizationStatus) -> Void = { status in
            if status == .authorized || status == .limited { write() }
            else { call.reject("Chưa được cấp quyền lưu vào thư viện Ảnh") }
        }
        if #available(iOS 14, *) {
            let cur = PHPhotoLibrary.authorizationStatus(for: .addOnly)
            if cur == .notDetermined { PHPhotoLibrary.requestAuthorization(for: .addOnly, handler: handle) } else { handle(cur) }
        } else {
            let cur = PHPhotoLibrary.authorizationStatus()
            if cur == .notDetermined { PHPhotoLibrary.requestAuthorization(handle) } else { handle(cur) }
        }
    }

` + anchor);
  await writeFile(plg, p);
  console.log('patch-photos: đã thêm tascoSaveToPhotos.');
}
