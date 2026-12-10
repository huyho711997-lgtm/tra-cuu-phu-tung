// TASCO: vá @capgo/camera-preview để quay video đóng dấu ngay lúc quay (xem swift/TascoStampRecorder.swift).
// Chạy trong `npm run sync` (qua patch-plugins.mjs), an toàn khi chạy nhiều lần. Thiếu đoạn cần vá thì bỏ qua và app quay như cũ.
import { readFile, writeFile, copyFile } from 'node:fs/promises';
import { existsSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import path from 'node:path';

const here = path.dirname(fileURLToPath(import.meta.url));
const dir = process.env.STAMP_PLUGIN_DIR || path.resolve(here, '..', 'node_modules/@capgo/camera-preview/ios/Sources/CapgoCameraPreviewPlugin');
const MARK = 'TASCO: quay có đóng dấu';

/** Thay đúng một đoạn; trả null nếu không thấy đoạn cũ (plugin đã đổi). */
function swap(src, oldText, newText) {
  const i = src.indexOf(oldText);
  if (i < 0 || src.indexOf(oldText, i + 1) >= 0) return null;
  return src.slice(0, i) + newText + src.slice(i + oldText.length);
}

export async function patchStamp() {
  const ctl = path.join(dir, 'CameraController.swift');
  const plg = path.join(dir, 'Plugin.swift');
  if (!existsSync(ctl) || !existsSync(plg)) { console.warn('patch-stamp: không thấy plugin camera, bỏ qua.'); return; }
  let c = await readFile(ctl, 'utf8');
  let p = await readFile(plg, 'utf8');
  if (c.includes(MARK) && p.includes(MARK)) { console.log('patch-stamp: đã vá từ trước.'); return; }

  const steps = [];
  const edit = (name, which, oldText, newText) => steps.push({ name, which, oldText, newText });

  edit('thuộc tính', 'c', '    var videoFileURL: URL?\n',
`    var videoFileURL: URL?
    // ${MARK}: ảnh dấu (PNG dọc/ngang), bộ ghi và cờ "tệp vừa quay đã có dấu"
    var tascoStampPortrait: Data?
    var tascoStampLandscape: Data?
    var tascoRecorder: TascoStampRecorder?
    var tascoRecording = false
    var tascoLastStamped = false
`);

  edit('bắt đầu quay', 'c', '        // Start recording video\n        fileVideoOutput.startRecording(to: fileUrl, recordingDelegate: self)\n',
`        // ${MARK}: có ảnh dấu và ghép được bộ ghi thì quay bằng AVAssetWriter, nếu không quay như cũ.
        self.tascoLastStamped = false
        if (self.tascoStampPortrait != nil || self.tascoStampLandscape != nil),
           self.tascoBeginStamped(to: fileUrl, maxDuration: maxDuration, mirror: mirrorFrontCamera && self.currentCameraPosition == .front) {
            self.videoFileURL = fileUrl
            return
        }

        // Start recording video
        fileVideoOutput.startRecording(to: fileUrl, recordingDelegate: self)
`);

  edit('dừng quay', 'c', '    func stopRecording(completion: @escaping (URL?, String?, Error?) -> Void) {\n',
`    // ${MARK}
    // Gắn sẵn bộ ghi (chờ, bỏ khung hình) lúc xem trước video: bấm quay chỉ cần "arm", không cấu hình lại phiên nên hình không bị đen.
    func tascoPrearm() {
        guard let session = self.captureSession, self.tascoRecorder == nil || !(self.tascoRecorder!.isAttached && session.outputs.contains(where: { $0 === self.tascoRecorder!.videoOutput })) else { return }
        let recorder = TascoStampRecorder(url: URL(fileURLWithPath: NSTemporaryDirectory()).appendingPathComponent("tasco_idle.mp4"),
                                          portrait: nil, landscape: nil, bitrate: 4_000_000, maxSeconds: 0, wantsAudio: self.audioInput != nil)
        var attached = false
        self.configureCaptureSession {
            attached = recorder.attach(to: session, orientation: self.getPhysicalOrientation(), mirror: false)
        }
        self.tascoRecorder = attached ? recorder : nil
    }

    private func tascoBeginStamped(to url: URL, maxDuration: Float?, mirror: Bool) -> Bool {
        guard let session = self.captureSession else { return false }
        if self.tascoRecorder == nil || !(self.tascoRecorder!.isAttached && session.outputs.contains(where: { $0 === self.tascoRecorder!.videoOutput })) {
            self.tascoPrearm()   // chưa gắn sẵn (bản web cũ): gắn bây giờ như trước
        }
        guard let recorder = self.tascoRecorder else { return false }
        recorder.onLimit = { [weak self] in
            DispatchQueue.main.async { self?.tascoStopStamped(reason: "maxDuration") }
        }
        recorder.arm(url: url, portrait: self.tascoStampPortrait, landscape: self.tascoStampLandscape,
                     bitrate: self.videoBitrate ?? 4_000_000, maxSeconds: Double(maxDuration ?? 0),
                     orientation: self.getPhysicalOrientation(), mirror: mirror)
        self.tascoRecording = true
        return true
    }

    private func tascoStopStamped(reason: String) {
        guard self.tascoRecording, let recorder = self.tascoRecorder else { return }
        self.tascoRecording = false
        recorder.stop { [weak self] url, error in
            recorder.disarm()
            DispatchQueue.main.async {
                guard let self = self else { return }
                let recordingSessionId = self.recordingIdQueue.sync {
                    self.recordingIdByOutputFileURL.removeValue(forKey: recorder.url) ?? 0
                }
                self.applicationAudioSessionRestoreCoordinator.finishRecordingAsync(recordingId: recordingSessionId)
                let completion = self.stopRecordingCompletion
                self.stopRecordingCompletion = nil
                guard let url = url else {
                    print("Error recording stamped movie: \\(error?.localizedDescription ?? "unknown")")
                    completion?(nil, nil, error ?? CameraControllerError.unknown)
                    return
                }
                self.tascoLastStamped = true
                completion?(url, reason, nil)
                self.recordingFinishedCallback?(url, reason)
            }
        }
    }

    func stopRecording(completion: @escaping (URL?, String?, Error?) -> Void) {
        // ${MARK}
        if self.tascoRecording {
            guard self.stopRecordingCompletion == nil else {
                completion(nil, nil, CameraControllerError.invalidOperation)
                return
            }
            self.stopRecordingCompletion = completion
            self.tascoStopStamped(reason: "manual")
            return
        }
`);

  edit('nhận ảnh dấu', 'p', '        self.cameraController.recordingFinishedCallback = { [weak self] fileURL, reason in\n',
`        // ${MARK}: ảnh dấu dựng sẵn từ web (base64 PNG)
        self.cameraController.tascoStampPortrait = call.getString("stampPortrait").flatMap { Data(base64Encoded: $0) }
        self.cameraController.tascoStampLandscape = call.getString("stampLandscape").flatMap { Data(base64Encoded: $0) }
        self.cameraController.tascoLastStamped = false
        self.cameraController.recordingFinishedCallback = { [weak self] fileURL, reason in
`);

  edit('sự kiện xong', 'p', 'self?.notifyListeners("recordingFinished", data: ["videoFilePath": fileURL.absoluteString, "reason": reason])',
    'self?.notifyListeners("recordingFinished", data: ["videoFilePath": fileURL.absoluteString, "reason": reason, "stamped": self?.cameraController.tascoLastStamped ?? false])');

  edit('trả về khi dừng', 'p', '            call.resolve(["videoFilePath": fileURL.absoluteString, "reason": reason])\n',
    '            call.resolve(["videoFilePath": fileURL.absoluteString, "reason": reason, "stamped": self.cameraController.tascoLastStamped])\n');

  edit('khai báo hàm', 'p', '        CAPPluginMethod(name: "startRecordVideo", returnType: CAPPluginReturnPromise),\n',
    '        CAPPluginMethod(name: "startRecordVideo", returnType: CAPPluginReturnPromise),\n        CAPPluginMethod(name: "tascoStampSupported", returnType: CAPPluginReturnPromise),\n        CAPPluginMethod(name: "tascoPrearm", returnType: CAPPluginReturnPromise),\n        CAPPluginMethod(name: "tascoReadChunk", returnType: CAPPluginReturnPromise),\n        CAPPluginMethod(name: "tascoRemoveVideo", returnType: CAPPluginReturnPromise),\n');

  edit('hàm báo hỗ trợ', 'p', '    @objc func startRecordVideo(_ call: CAPPluginCall) {\n',
`    // ${MARK}: web hỏi bản app này đã biết đóng dấu lúc quay chưa
    @objc func tascoStampSupported(_ call: CAPPluginCall) {
        call.resolve(["supported": true])
    }

    // ${MARK}: web gọi sau khi mở xem trước video để gắn sẵn bộ ghi (tránh hình đen lúc bấm quay)
    @objc func tascoPrearm(_ call: CAPPluginCall) {
        DispatchQueue.global(qos: .userInitiated).async {
            self.cameraController.tascoPrearm()
            call.resolve()
        }
    }

    // ${MARK}: đọc tệp video vừa quay từng khúc (base64). Trang web chạy từ https nên fetch() tới tệp trong máy bị chặn (khác nguồn).
    // Chỉ đọc tệp video do camera tạo (cpcp_video_*) trong thư mục Documents của app. Nhận "name" (tên tệp) hoặc "path" (file://).
    private func tascoVideoURL(_ call: CAPPluginCall) -> URL? {
        guard let documents = FileManager.default.urls(for: .documentDirectory, in: .userDomainMask).first else { return nil }
        var candidate: URL?
        if let name = call.getString("name") {
            candidate = documents.appendingPathComponent((name as NSString).lastPathComponent)
        } else if let path = call.getString("path"), let url = URL(string: path), url.isFileURL {
            candidate = url
        }
        guard let url = candidate?.standardizedFileURL,
              url.path.hasPrefix(documents.standardizedFileURL.path),
              url.lastPathComponent.hasPrefix("cpcp_video_") else { return nil }
        return url
    }

    @objc func tascoReadChunk(_ call: CAPPluginCall) {
        guard let url = self.tascoVideoURL(call) else {
            call.reject("Đường dẫn tệp không hợp lệ")
            return
        }
        let offset = max(0, call.getInt("offset") ?? 0)
        let length = min(max(1, call.getInt("length") ?? 4_194_304), 8_388_608)
        DispatchQueue.global(qos: .userInitiated).async {
            do {
                let handle = try FileHandle(forReadingFrom: url)
                defer { try? handle.close() }
                let size = (try FileManager.default.attributesOfItem(atPath: url.path)[.size] as? NSNumber)?.intValue ?? 0
                try handle.seek(toOffset: UInt64(offset))
                let data = try handle.read(upToCount: length) ?? Data()
                call.resolve(["data": data.base64EncodedString(), "size": size, "read": data.count])
            } catch {
                call.reject(error.localizedDescription)
            }
        }
    }

    @objc func tascoRemoveVideo(_ call: CAPPluginCall) {
        guard let url = self.tascoVideoURL(call) else {
            call.reject("Đường dẫn tệp không hợp lệ")
            return
        }
        try? FileManager.default.removeItem(at: url)
        call.resolve()
    }

    @objc func startRecordVideo(_ call: CAPPluginCall) {
`);

  for (const s of steps) {
    const cur = s.which === 'c' ? c : p;
    const next = swap(cur, s.oldText, s.newText);
    if (next === null) { console.warn(`patch-stamp: không thấy/trùng đoạn "${s.name}" (plugin đã đổi?), bỏ qua toàn bộ để tránh vá dở.`); return; }
    if (s.which === 'c') c = next; else p = next;
  }
  await copyFile(path.join(here, 'swift', 'TascoStampRecorder.swift'), path.join(dir, 'TascoStampRecorder.swift'));
  await writeFile(ctl, c);
  await writeFile(plg, p);
  console.log('patch-stamp: đã vá quay video đóng dấu lúc quay.');
}
