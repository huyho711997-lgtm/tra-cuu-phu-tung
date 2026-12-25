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
        sleep(1); let lab = app.staticTexts["lab"]; var note = ""
        if s.hasPrefix("pick") {
            if s.contains("type") { ta.tap(); _ = app.keyboards.firstMatch.waitForExistence(timeout: 8); sleep(1) }
            app.buttons["ANH"].tap(); sleep(6)
            if !s.contains("nosearch") {
                let sf = app.searchFields.firstMatch
                if sf.waitForExistence(timeout: 6) { sf.tap() } else { let b = app.buttons.matching(NSPredicate(format: "label CONTAINS[c] 'search'")).firstMatch; if b.exists { b.tap() } else { note += " KHÔNG THẤY Ô TÌM"; print("KQ " + app.buttons.allElementsBoundByIndex.map { $0.label }.joined(separator: "|").prefix(300)) } }
                sleep(2); note += " phímpicker=\(app.keyboards.firstMatch.exists)"; shot("\(s)-\(c)-0")
            }
            if s.contains("swipe") { let w = app.windows.firstMatch; w.coordinate(withNormalizedOffset: CGVector(dx: 0.5, dy: 0.09)).press(forDuration: 0.1, thenDragTo: w.coordinate(withNormalizedOffset: CGVector(dx: 0.5, dy: 0.95))); sleep(2) }
            for l in ["Cancel", "Close", "close", "Done"] where !s.contains("swipe") { let b = app.navigationBars.buttons[l].firstMatch; if b.exists && b.isHittable { b.tap(); note += " bấm \(l)"; sleep(2); if app.buttons["ANH"].isHittable { break } } }
            if !app.buttons["ANH"].isHittable { note += " PICKER CÒN MỞ"; for l in ["Cancel", "Close", "close"] { let b = app.buttons[l].firstMatch; if b.exists { b.tap(); sleep(2) } } }
            if s.contains("type"), app.keyboards.firstMatch.exists { note += " phím web còn" }
        } else {
            ta.tap(); _ = app.keyboards.firstMatch.waitForExistence(timeout: 8); sleep(1)
            XCUIDevice.shared.press(.home); sleep(4); app.activate(); sleep(3)
            if s == "bg-keep" { note += " phím còn=\(app.keyboards.firstMatch.exists)"; app.webViews.buttons["DONG"].firstMatch.tap() }
        }
        sleep(4); let m2 = lab.label, a = bars(); shot("\(s)-\(c)-1")
        app.swipeUp(); app.swipeUp(); sleep(2); let m3 = lab.label, d = bars(); shot("\(s)-\(c)-2")
        let bad = a.0 < 95 || d.0 < 95
        print("KQ \(s)/\(c) \(bad ? "KẸT" : "tốt") menu/che: đóng=\(a) cuộn=\(d)\(note)")
        print("KQ    đóng \(m2)\nKQ    cuộn \(m3.prefix(130))"); app.terminate(); return bad
    }
    func shot(_ n: String) { try? XCUIScreen.main.screenshot().pngRepresentation.write(to: URL(fileURLWithPath: "/tmp/kbout/\(n).png")) }
    func testAll() {
        print("KQ iOS \(UIDevice.current.systemVersion)")
        var bad: [String] = []
        for s in ["pick-search", "pick-search-swipe", "pick-type-nosearch", "pick-type-search", "bg-keep", "bg-blur", "bg-remove", "fg-remove"] { if one(s, "none") { bad.append(s) } }
        for s in bad.prefix(3) { for c in ["nudge", "meta", "frame", "refocus"] { _ = one(s, c) } }
    }
}
