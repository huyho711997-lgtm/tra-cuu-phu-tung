import XCTest
final class T: XCTestCase {
    /// Mép dưới của thanh hồng (menu) và mép trên thanh xanh, theo % chiều cao màn hình thật
    func bars() -> (Int, Int) {
        let im = XCUIScreen.main.screenshot().image.cgImage!, w = im.width, h = im.height
        var b = [UInt8](repeating: 0, count: w * h * 4)
        CGContext(data: &b, width: w, height: h, bitsPerComponent: 8, bytesPerRow: w * 4, space: CGColorSpaceCreateDeviceRGB(), bitmapInfo: CGImageAlphaInfo.premultipliedLast.rawValue)!.draw(im, in: CGRect(x: 0, y: 0, width: w, height: h))
        var pink = -1, blue = -1
        for y in 0..<h { let i = (y * w + 30) * 4, r = b[i], g = b[i+1], u = b[i+2]
            if r > 180 && g < 90 && u > 180 { pink = y }; if r < 90 && g < 90 && u > 180 && blue < 0 { blue = y } }
        return (pink < 0 ? -1 : pink * 100 / h, blue < 0 ? -1 : blue * 100 / h)
    }
    func one(_ s: String, _ c: String) -> Bool {
        let app = XCUIApplication(); app.launchEnvironment = ["S": s, "C": c]; app.launch()
        let ta = app.webViews.textViews.firstMatch; guard ta.waitForExistence(timeout: 25) else { print("KQ \(s)/\(c) KHÔNG THẤY Ô"); return false }
        sleep(1); let lab = app.staticTexts["lab"]; let m0 = lab.label
        ta.tap(); let kb = app.keyboards.firstMatch.waitForExistence(timeout: 8); sleep(1); let m1 = lab.label
        app.webViews.buttons["DONG"].firstMatch.tap(); sleep(5); let m2 = lab.label, a = bars(); shot("\(s)-\(c)-1")
        app.swipeUp(); app.swipeUp(); sleep(2); let m3 = lab.label, d = bars(); shot("\(s)-\(c)-2")
        app.swipeDown(); sleep(2); let e = bars()
        let bad = a.0 < 95 || d.0 < 95 || e.0 < 95
        print("KQ \(s)/\(c) phím=\(kb) \(bad ? "KẸT" : "tốt") menu/che: đóng=\(a) cuộnxuống=\(d) cuộnlên=\(e)")
        if c == "none" { print("KQ    đầu   \(m0)\nKQ    gõ    \(m1)\nKQ    đóng  \(m2)\nKQ    cuộn  \(m3)") }
        app.terminate(); return bad
    }
    func shot(_ n: String) { try? XCUIScreen.main.screenshot().pngRepresentation.write(to: URL(fileURLWithPath: "/tmp/kbout/\(n).png")) }
    func testAll() {
        print("KQ iOS \(UIDevice.current.systemVersion)")
        var bad: [String] = []
        for s in ["plain-blur", "plain-remove", "sheet-remove", "sheet-blur", "sheet-later"] { if one(s, "none") { bad.append(s) } }
        for s in bad.prefix(3) { for c in ["nudge", "meta", "frame", "refocus"] { _ = one(s, c) } }
    }
}
