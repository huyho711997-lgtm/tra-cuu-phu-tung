// TASCO b239: tải ảnh hồ sơ TPAX lên Google Drive bằng phiên tải nền của iOS (background URLSession).
// Tiến trình tải do iOS giữ, không phải trang web: thoát app, khóa máy hay app bị iOS dọn khỏi bộ nhớ thì ảnh vẫn tải tiếp.
// Web nén ảnh và xin phiên tải (đã đăng nhập), rồi giao tệp + địa chỉ phiên + "phiếu" cho lớp này.
// Tải xong một tệp thì gửi phiếu cho máy chủ để ghi ảnh vào hồ sơ; phiếu do máy chủ ký nên không cần phiên đăng nhập còn hạn.
// Lớp này không phụ thuộc Capacitor để kiểm thử riêng được (native/tests/bg-upload).
import Foundation
import UIKit

final class TascoBgUploader: NSObject, URLSessionDataDelegate {
    /// st: up (đang tải) | sent (đã lên Drive, chờ ghi vào hồ sơ) | ok | err. code "session": phiên tải hết hiệu lực, web cần xin phiên mới.
    struct Item: Codable {
        var id: String, job: String, uid: String, so: String, cat: String, name: String, mime: String
        var size: Int64, url: String, ticket: String
        var st = "up", fileId: String?, msg: String?, code: String?
        var tries = 0, at = Date().timeIntervalSince1970
    }
    enum Fail: LocalizedError {
        case text(String)
        var errorDescription: String? { if case .text(let t) = self { return t }; return nil }
    }

    static let shared = TascoBgUploader()
    static let maxTries = 8

    /// Chỉ gửi tệp tới Google và phiếu tới máy chủ của app. Hai giá trị này chỉ đổi trong app kiểm thử.
    var allowUpload: (URL) -> Bool = { $0.scheme == "https" && ($0.host == "googleapis.com" || $0.host?.hasSuffix(".googleapis.com") == true) }
    var commitURL = URL(string: "https://yxwmcpoklxpzlikxojez.supabase.co/functions/v1/tasco-drive")!
    var retryBase: TimeInterval = 5

    /// Mọi trạng thái chỉ được đọc/ghi trên hàng đợi này; delegate của phiên tải cũng chạy trên đó.
    private let q = DispatchQueue(label: "vn.tasco.bgupload")
    private var items: [String: Item] = [:]
    private var sent: [String: Int64] = [:]
    private var bodies: [Int: Data] = [:]
    private var mine = Set<String>()        // tệp có việc tải tạo trong lần chạy này
    private var started = false
    private var committing = false
    private var wakeDone: (() -> Void)?
    private var holdTask = UIBackgroundTaskIdentifier.invalid

    private lazy var session: URLSession = {
        let c = URLSessionConfiguration.background(withIdentifier: Self.identifier)
        c.isDiscretionary = false
        c.sessionSendsLaunchEvents = true
        c.allowsCellularAccess = true
        c.httpMaximumConnectionsPerHost = 6
        c.timeoutIntervalForRequest = 180
        c.timeoutIntervalForResource = 3 * 86400
        let ops = OperationQueue()
        ops.maxConcurrentOperationCount = 1
        ops.underlyingQueue = q
        return URLSession(configuration: c, delegate: self, delegateQueue: ops)
    }()
    private let plain: URLSession = {
        let c = URLSessionConfiguration.ephemeral
        c.timeoutIntervalForRequest = 25
        return URLSession(configuration: c)
    }()
    static var identifier: String { (Bundle.main.bundleIdentifier ?? "vn.tascodlk") + ".tpax-up" }

    private lazy var dir: URL = {
        var u = FileManager.default.urls(for: .applicationSupportDirectory, in: .userDomainMask)[0].appendingPathComponent("tasco-up", isDirectory: true)
        // Đọc được cả khi máy đang khóa (từ sau lần mở khóa đầu tiên), nếu không iOS không gửi được tệp lúc tắt màn hình
        try? FileManager.default.createDirectory(at: u, withIntermediateDirectories: true, attributes: [.protectionKey: FileProtectionType.completeUntilFirstUserAuthentication])
        var v = URLResourceValues(); v.isExcludedFromBackup = true
        try? u.setResourceValues(v)
        return u
    }()
    private var book: URL { dir.appendingPathComponent("danh-sach.json") }
    private func file(_ id: String) -> URL { dir.appendingPathComponent(id + ".bin") }
    private static func validId(_ id: String) -> Bool { id.range(of: "^[A-Za-z0-9-]{8,64}$", options: .regularExpression) != nil }

    // MARK: vòng đời

    /// Gọi ngay khi app chạy (kể cả lúc iOS đánh thức app ngầm): nối lại phiên cũ để nhận kết quả các tệp đã xong.
    func start() {
        q.async {
            guard !self.started else { return }
            self.started = true
            if let d = try? Data(contentsOf: self.book), let l = try? JSONDecoder().decode([Item].self, from: d) {
                for i in l { self.items[i.id] = i }
            }
            self.prune()
            _ = self.session
            self.commit()
            // Kết quả của các tệp xong lúc app tắt được iOS trả về trước; chờ chút rồi mới tìm tệp bị bỏ dở
            self.q.asyncAfter(deadline: .now() + 3) { self.reconcile() }
            NotificationCenter.default.addObserver(forName: UIApplication.didBecomeActiveNotification, object: nil, queue: nil) { [weak self] _ in
                self?.q.async { self?.commit() }
            }
        }
    }

    /// AppDelegate chuyển tiếp handleEventsForBackgroundURLSession vào đây.
    func wake(_ identifier: String, done: @escaping () -> Void) {
        guard identifier == Self.identifier else { done(); return }
        start()
        q.async { self.wakeDone = done; _ = self.session }
    }

    func urlSessionDidFinishEvents(forBackgroundURLSession session: URLSession) {
        commit()
        settleWake()
        q.asyncAfter(deadline: .now() + 22) { self.finishWake() }   // iOS cho khoảng 30 giây
    }
    private func settleWake() { if !committing { finishWake() } }
    private func finishWake() {
        guard let done = wakeDone else { return }
        wakeDone = nil
        DispatchQueue.main.async(execute: done)
    }

    /// Tệp đang ghi "up" mà iOS không còn giữ việc tải (vuốt tắt hẳn app thì iOS hủy hết): tải lại.
    private func reconcile() {
        session.getAllTasks { tasks in
            self.q.async {
                let live = Set(tasks.compactMap { $0.taskDescription })
                for i in self.items.values where i.st == "up" && !live.contains(i.id) && !self.mine.contains(i.id) { self.enqueue(i.id, delay: 0) }
            }
        }
    }

    private func prune() {
        let now = Date().timeIntervalSince1970
        for i in items.values where (i.st == "ok" && now - i.at > 3 * 86400) || now - i.at > 6.5 * 86400 { drop(i.id) }
        for u in (try? FileManager.default.contentsOfDirectory(at: dir, includingPropertiesForKeys: [.contentModificationDateKey])) ?? [] where u.pathExtension == "bin" {
            let id = u.deletingPathExtension().lastPathComponent
            let at = (try? u.resourceValues(forKeys: [.contentModificationDateKey]).contentModificationDate) ?? Date()
            if items[id] == nil && Date().timeIntervalSince(at) > 86400 { try? FileManager.default.removeItem(at: u) }
        }
        save()
    }
    private func save() {
        guard let d = try? JSONEncoder().encode(Array(items.values)) else { return }
        try? d.write(to: book, options: [.atomic, .completeFileProtectionUntilFirstUserAuthentication])
    }
    private func drop(_ id: String) { items[id] = nil; sent[id] = nil; try? FileManager.default.removeItem(at: file(id)) }

    // MARK: web gọi

    /// Ghi tệp theo từng khúc trước khi tải.
    func write(id: String, data: Data, first: Bool, done: @escaping (Error?) -> Void) {
        q.async {
            do {
                guard Self.validId(id), self.items[id] == nil else { throw Fail.text("Mã tệp không hợp lệ") }
                let u = self.file(id)
                if first { try data.write(to: u, options: .completeFileProtectionUntilFirstUserAuthentication) } else {
                    let h = try FileHandle(forWritingTo: u)
                    defer { try? h.close() }
                    try h.seekToEnd()
                    try h.write(contentsOf: data)
                }
                done(nil)
            } catch { done(error) }
        }
    }

    func add(_ item: Item, done: @escaping (Error?) -> Void) {
        q.async {
            do {
                let n = (try FileManager.default.attributesOfItem(atPath: self.file(item.id).path)[.size] as? NSNumber)?.int64Value ?? 0
                guard Self.validId(item.id), self.items[item.id] == nil, n > 0, n == item.size else { throw Fail.text("Tệp giao cho iPhone không đủ dữ liệu") }
                guard let u = URL(string: item.url), self.allowUpload(u) else { throw Fail.text("Địa chỉ tải lên không hợp lệ") }
                self.items[item.id] = item
                self.save()
                self.enqueue(item.id, delay: 0)
                done(nil)
            } catch { done(error) }
        }
    }

    func renew(id: String, url: String, ticket: String, done: @escaping (Error?) -> Void) {
        q.async {
            guard var i = self.items[id], FileManager.default.fileExists(atPath: self.file(id).path) else { done(Fail.text("iPhone không còn giữ tệp này")); return }
            guard let u = URL(string: url), self.allowUpload(u) else { done(Fail.text("Địa chỉ tải lên không hợp lệ")); return }
            i.url = url; i.ticket = ticket; i.st = "up"; i.tries = 0; i.msg = nil; i.code = nil; i.fileId = nil; i.at = Date().timeIntervalSince1970
            self.items[id] = i
            self.save()
            self.enqueue(id, delay: 0)
            done(nil)
        }
    }

    func list(uid: String, done: @escaping ([[String: Any]]) -> Void) {
        q.async {
            done(self.items.values.filter { $0.uid == uid }.sorted { $0.at < $1.at }.map {
                ["id": $0.id, "job": $0.job, "so": $0.so, "cat": $0.cat, "name": $0.name, "mime": $0.mime, "size": $0.size, "st": $0.st,
                 "sent": $0.st == "up" ? min($0.size, self.sent[$0.id] ?? 0) : $0.size, "msg": $0.msg ?? "", "code": $0.code ?? "", "at": $0.at]
            })
        }
    }

    func remove(ids: [String], done: @escaping () -> Void) {
        q.async {
            let gone = Set(ids)
            for id in ids { self.drop(id) }
            self.save()
            self.session.getAllTasks { tasks in
                for t in tasks where t.taskDescription.map(gone.contains) == true { t.cancel() }
                done()
            }
        }
    }

    /// Xin iOS thêm ít thời gian (khoảng 30 giây) nếu người dùng thoát app khi web đang nén và giao dở ảnh.
    func hold(_ on: Bool) {
        DispatchQueue.main.async {
            if self.holdTask != .invalid { UIApplication.shared.endBackgroundTask(self.holdTask); self.holdTask = .invalid }
            guard on else { return }
            self.holdTask = UIApplication.shared.beginBackgroundTask(withName: "tpax-giao-anh") {
                UIApplication.shared.endBackgroundTask(self.holdTask)
                self.holdTask = .invalid
            }
        }
    }

    // MARK: tải lên

    private func enqueue(_ id: String, delay: TimeInterval) {
        guard let i = items[id], let u = URL(string: i.url) else { return }
        guard FileManager.default.fileExists(atPath: file(id).path) else { fail(id, "iPhone không còn giữ tệp này", code: "gone"); return }
        var r = URLRequest(url: u)
        r.httpMethod = "PUT"
        r.setValue(i.mime, forHTTPHeaderField: "Content-Type")
        r.setValue("https://huyho711997-lgtm.github.io", forHTTPHeaderField: "Origin")   // cùng nguồn với lúc web mở phiên
        r.setValue("bytes 0-\(i.size - 1)/\(i.size)", forHTTPHeaderField: "Content-Range")
        let t = session.uploadTask(with: r, fromFile: file(id))
        t.taskDescription = id
        mine.insert(id)
        if delay > 0 { t.earliestBeginDate = Date(timeIntervalSinceNow: delay) }
        sent[id] = 0
        t.resume()
    }
    private func fail(_ id: String, _ msg: String, code: String) {
        guard var i = items[id] else { return }
        i.st = "err"; i.msg = msg; i.code = code
        items[id] = i
        save()
    }

    func urlSession(_ session: URLSession, task: URLSessionTask, didSendBodyData bytesSent: Int64, totalBytesSent: Int64, totalBytesExpectedToSend: Int64) {
        if let id = task.taskDescription { sent[id] = totalBytesSent }
    }
    func urlSession(_ session: URLSession, dataTask: URLSessionDataTask, didReceive data: Data) {
        var d = bodies[dataTask.taskIdentifier] ?? Data()
        if d.count < 65536 { d.append(data) }
        bodies[dataTask.taskIdentifier] = d
    }
    func urlSession(_ session: URLSession, task: URLSessionTask, didCompleteWithError error: Error?) {
        let body = bodies.removeValue(forKey: task.taskIdentifier) ?? Data()
        guard let id = task.taskDescription, var i = items[id], i.st == "up" else { return }   // đã hủy hoặc đã xong
        let status = (task.response as? HTTPURLResponse)?.statusCode ?? 0
        if error == nil, status == 200 || status == 201 {
            let j = (try? JSONSerialization.jsonObject(with: body)) as? [String: Any]
            guard let fid = j?["id"] as? String, !fid.isEmpty else { fail(id, "Google chưa xác nhận tệp này", code: "session"); return }
            i.st = "sent"; i.fileId = fid; i.msg = nil
            items[id] = i
            save()
            commit()
            return
        }
        let text = String(data: body.prefix(4000), encoding: .utf8) ?? ""
        let again = error != nil || status == 308 || status == 408 || status == 429 || status >= 500 || (status == 403 && text.range(of: "rateLimitExceeded", options: .caseInsensitive) != nil)
        if again && i.tries < Self.maxTries {
            i.tries += 1
            i.msg = error.map { let e = $0 as NSError; return "\(e.domain) \(e.code)" } ?? "HTTP \(status)"   // lý do lần thử gần nhất
            items[id] = i
            save()
            enqueue(id, delay: (error as NSError?)?.code == NSURLErrorCancelled ? 0 : min(600, retryBase * pow(2, Double(i.tries - 1))))
        } else if again {
            fail(id, error != nil ? "Mạng không ổn định (mã \((error! as NSError).code))" : "Google đang bận (mã \(status))", code: "net")
        } else {
            fail(id, "Google từ chối tệp (mã \(status))", code: "session")
        }
    }

    // MARK: ghi vào hồ sơ

    private func commit() {
        guard !committing else { return }
        let batch = Array(items.values.filter { $0.st == "sent" }.sorted { $0.at < $1.at }.prefix(20))
        guard !batch.isEmpty else { return }
        committing = true
        var bg = UIBackgroundTaskIdentifier.invalid
        let end = { DispatchQueue.main.async { if bg != .invalid { UIApplication.shared.endBackgroundTask(bg); bg = .invalid } } }
        DispatchQueue.main.async { bg = UIApplication.shared.beginBackgroundTask(withName: "tpax-ghi-anh") { end() } }
        var r = URLRequest(url: commitURL)
        r.httpMethod = "POST"
        r.setValue("application/json", forHTTPHeaderField: "Content-Type")
        r.httpBody = try? JSONSerialization.data(withJSONObject: ["action": "commit", "items": batch.map { ["ticket": $0.ticket, "fileId": $0.fileId ?? ""] }])
        plain.dataTask(with: r) { data, resp, _ in
            self.q.async {
                self.committing = false
                let j = data.flatMap { try? JSONSerialization.jsonObject(with: $0) } as? [String: Any]
                let res = (resp as? HTTPURLResponse)?.statusCode == 200 ? j?["results"] as? [[String: Any]] ?? [] : []
                var moved = false
                for (k, b) in batch.enumerated() where k < res.count {
                    guard var i = self.items[b.id], i.st == "sent" else { continue }
                    if res[k]["ok"] as? Bool == true { i.st = "ok"; try? FileManager.default.removeItem(at: self.file(b.id)) }
                    else if res[k]["retry"] as? Bool == true { continue }
                    else { i.st = "err"; i.msg = res[k]["error"] as? String ?? "Chưa ghi được vào hồ sơ"; i.code = "commit" }
                    self.items[b.id] = i
                    moved = true
                }
                if moved { self.save(); self.commit() }
                else if self.items.values.contains(where: { $0.st == "sent" }) { self.q.asyncAfter(deadline: .now() + 15) { self.commit() } }
                if !self.committing { self.finishWake() }
                end()
            }
        }.resume()
    }
}
