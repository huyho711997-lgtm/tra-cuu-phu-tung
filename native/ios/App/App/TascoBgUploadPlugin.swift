// Cầu nối web <-> TascoBgUploader (Capacitor.Plugins.TascoBgUpload). Web dùng qua tasco-bg-upload.js.
import Foundation
import Capacitor

@objc(TascoBgUploadPlugin)
public class TascoBgUploadPlugin: CAPPlugin, CAPBridgedPlugin {
    public let identifier = "TascoBgUploadPlugin"
    public let jsName = "TascoBgUpload"
    public let pluginMethods: [CAPPluginMethod] = [
        CAPPluginMethod(name: "info", returnType: CAPPluginReturnPromise),
        CAPPluginMethod(name: "write", returnType: CAPPluginReturnPromise),
        CAPPluginMethod(name: "add", returnType: CAPPluginReturnPromise),
        CAPPluginMethod(name: "renew", returnType: CAPPluginReturnPromise),
        CAPPluginMethod(name: "list", returnType: CAPPluginReturnPromise),
        CAPPluginMethod(name: "remove", returnType: CAPPluginReturnPromise),
        CAPPluginMethod(name: "hold", returnType: CAPPluginReturnPromise)
    ]
    private let up = TascoBgUploader.shared

    private func answer(_ call: CAPPluginCall) -> (Error?) -> Void {
        return { e in if let e = e { call.reject(e.localizedDescription) } else { call.resolve() } }
    }
    @objc func info(_ call: CAPPluginCall) { call.resolve(["version": 1]) }
    @objc func write(_ call: CAPPluginCall) {
        guard let id = call.getString("id"), let b64 = call.getString("data"), let d = Data(base64Encoded: b64), !d.isEmpty else { call.reject("Dữ liệu ảnh không hợp lệ"); return }
        up.write(id: id, data: d, first: call.getBool("first") ?? false, done: answer(call))
    }
    @objc func add(_ call: CAPPluginCall) {
        func s(_ k: String) -> String { call.getString(k) ?? "" }
        let size = Int64(call.getInt("size") ?? 0)
        guard !s("uid").isEmpty, !s("ticket").isEmpty, !s("so").isEmpty else { call.reject("Thiếu thông tin tệp"); return }
        up.add(TascoBgUploader.Item(id: s("id"), job: s("job"), uid: s("uid"), so: s("so"), cat: s("cat"), name: s("name"), mime: s("mime"), size: size, url: s("url"), ticket: s("ticket")), done: answer(call))
    }
    @objc func renew(_ call: CAPPluginCall) {
        up.renew(id: call.getString("id") ?? "", url: call.getString("url") ?? "", ticket: call.getString("ticket") ?? "", done: answer(call))
    }
    @objc func list(_ call: CAPPluginCall) { up.list(uid: call.getString("uid") ?? "") { call.resolve(["items": $0]) } }
    @objc func remove(_ call: CAPPluginCall) { up.remove(ids: call.getArray("ids", String.self) ?? []) { call.resolve() } }
    @objc func hold(_ call: CAPPluginCall) { up.hold(call.getBool("on") ?? false); call.resolve() }
}

/// Màn hình web của app, đăng ký thêm plugin nằm ngay trong app (không phải gói npm).
class TascoViewController: CAPBridgeViewController {
    override open func capacitorDidLoad() {
        bridge?.registerPluginInstance(TascoBgUploadPlugin())
        // b398: ẩn thanh cuộn của trang (vạch mờ dọc mép màn hình khi cuộn), vẫn cuộn bình thường.
        webView?.scrollView.showsVerticalScrollIndicator = false
        webView?.scrollView.showsHorizontalScrollIndicator = false
    }
}
