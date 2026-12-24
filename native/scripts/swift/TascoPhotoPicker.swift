// TASCO: mở thẳng thư viện Ảnh (không qua bảng "Thư viện / Chụp ảnh / Chọn tệp" của WKWebView).
// PHPicker chạy ngoài tiến trình app nên không cần xin quyền đọc thư viện; app chỉ nhận đúng ảnh người dùng chọn.
// Ảnh được thu nhỏ ngay khi giải mã (ImageIO), xử lý lần lượt từng ảnh để không dồn bộ nhớ.
import Foundation
import UIKit
import PhotosUI
import ImageIO
import UniformTypeIdentifiers

final class TascoPhotoPicker: NSObject, PHPickerViewControllerDelegate, UIAdaptivePresentationControllerDelegate {
    typealias Photo = [String: String]
    /// Giữ đối tượng sống trong lúc bảng chọn đang mở; mỗi lúc chỉ một bảng.
    private static var active: TascoPhotoPicker?

    private let maxSide: Int
    private var completion: (([Photo], Int) -> Void)?

    private init(maxSide: Int, completion: @escaping ([Photo], Int) -> Void) {
        self.maxSide = maxSide
        self.completion = completion
    }

    /// Gọi trên main thread. Trả false nếu đang có bảng chọn khác. completion(ảnh đọc được, số ảnh lỗi), gọi trên main.
    static func present(from host: UIViewController, limit: Int, maxSide: Int, completion: @escaping ([Photo], Int) -> Void) -> Bool {
        if active != nil { return false }
        var config = PHPickerConfiguration()
        config.filter = .images
        config.selectionLimit = max(1, limit)
        config.preferredAssetRepresentationMode = .current
        if #available(iOS 15, *) { config.selection = .ordered }
        let owner = TascoPhotoPicker(maxSide: maxSide, completion: completion)
        let picker = PHPickerViewController(configuration: config)
        picker.delegate = owner
        active = owner
        host.present(picker, animated: true)
        picker.presentationController?.delegate = owner
        return true
    }

    func picker(_ picker: PHPickerViewController, didFinishPicking results: [PHPickerResult]) {
        picker.dismiss(animated: true)
        load(results.map { $0.itemProvider }, index: 0, photos: [], failed: 0)
    }

    /// Vuốt xuống để đóng: iOS không gọi didFinishPicking.
    func presentationControllerDidDismiss(_ presentationController: UIPresentationController) {
        finish([], 0)
    }

    private func finish(_ photos: [Photo], _ failed: Int) {
        DispatchQueue.main.async {
            guard let done = self.completion else { return }
            self.completion = nil
            TascoPhotoPicker.active = nil
            done(photos, failed)
        }
    }

    private func load(_ items: [NSItemProvider], index: Int, photos: [Photo], failed: Int) {
        guard index < items.count else { finish(photos, failed); return }
        let item = items[index]
        let name = item.suggestedName ?? "anh_\(index + 1)"
        item.loadFileRepresentation(forTypeIdentifier: UTType.image.identifier) { url, _ in
            // Tệp tạm chỉ còn trong lúc hàm này chạy nên phải đọc ngay tại đây.
            let data = autoreleasepool { url.flatMap { TascoPhotoPicker.jpeg(from: $0, maxSide: self.maxSide) } }
            var next = photos
            if let data = data { next.append(["name": name + ".jpg", "data": data.base64EncodedString()]) }
            self.load(items, index: index + 1, photos: next, failed: failed + (data == nil ? 1 : 0))
        }
    }

    private static func jpeg(from url: URL, maxSide: Int) -> Data? {
        guard let source = CGImageSourceCreateWithURL(url as CFURL, nil) else { return nil }
        let options: [CFString: Any] = [
            kCGImageSourceCreateThumbnailFromImageAlways: true,
            kCGImageSourceCreateThumbnailWithTransform: true, // xoay đúng chiều theo EXIF
            kCGImageSourceShouldCacheImmediately: true,
            kCGImageSourceThumbnailMaxPixelSize: maxSide
        ]
        guard let image = CGImageSourceCreateThumbnailAtIndex(source, 0, options as CFDictionary) else { return nil }
        return UIImage(cgImage: image).jpegData(compressionQuality: 0.88)
    }
}
