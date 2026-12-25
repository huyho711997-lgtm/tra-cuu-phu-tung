// App kiểm thử: SEED=n thì giao n ảnh cho bộ tải; không có SEED thì chỉ mở lại như người dùng mở app.
import UIKit

class Delegate: UIResponder, UIApplicationDelegate {
    var window: UIWindow?
    func application(_ app: UIApplication, didFinishLaunchingWithOptions o: [UIApplication.LaunchOptionsKey: Any]?) -> Bool {
        window = UIWindow(frame: UIScreen.main.bounds)
        window?.rootViewController = UIViewController()
        window?.makeKeyAndVisible()
        let up = TascoBgUploader.shared, base = "http://127.0.0.1:8765"
        up.allowUpload = { $0.host == "127.0.0.1" }
        up.commitURL = URL(string: base + "/commit")!
        up.retryBase = 1
        up.start()
        let env = ProcessInfo.processInfo.environment
        let n = Int(env["SEED"] ?? "") ?? 0, tag = env["TAG"] ?? "a"
        let data = Data((0..<300_000).map { UInt8(truncatingIfNeeded: $0 &* 31) })
        for k in 0..<n {
            let id = "\(tag)-\(String(format: "%06d", k))"
            up.write(id: id, data: data.prefix(200_000), first: true) { e in if let e = e { NSLog("GHI LOI %@", e.localizedDescription) } }
            up.write(id: id, data: data.suffix(100_000), first: false) { _ in
                up.add(.init(id: id, job: tag, uid: "u", so: "HS", cat: "ho_so", name: id + ".jpg", mime: "image/jpeg", size: Int64(data.count), url: base + "/u/" + id, ticket: "ve-" + id)) { e in if let e = e { NSLog("GIAO LOI %@", e.localizedDescription) } }
            }
        }
        Timer.scheduledTimer(withTimeInterval: 1, repeats: true) { _ in
            up.list(uid: "u") { l in
                var c: [String: Any] = [:]; for i in l { let s = i["st"] as! String; c[s] = (c[s] as? Int ?? 0) + 1 }
                c["loi"] = Array(Set(l.compactMap { $0["msg"] as? String }.filter { !$0.isEmpty })).sorted()
                var r = URLRequest(url: URL(string: base + "/state")!); r.httpMethod = "POST"; r.httpBody = try? JSONSerialization.data(withJSONObject: c)
                URLSession.shared.dataTask(with: r).resume()
            }
        }
        return true
    }
    func application(_ app: UIApplication, handleEventsForBackgroundURLSession id: String, completionHandler: @escaping () -> Void) {
        URLSession.shared.dataTask(with: URL(string: "http://127.0.0.1:8765/wake")!).resume()
        TascoBgUploader.shared.wake(id, done: completionHandler)
    }
}
UIApplicationMain(CommandLine.argc, CommandLine.unsafeArgv, nil, NSStringFromClass(Delegate.self))
