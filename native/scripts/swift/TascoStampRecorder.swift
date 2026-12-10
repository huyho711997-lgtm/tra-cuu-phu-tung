import AVFoundation
import CoreImage
import UIKit

/// TASCO: quay video và đóng dấu (ngày giờ, toạ độ, địa chỉ...) lên TỪNG KHUNG HÌNH ngay lúc quay,
/// nên bấm dừng là tệp đã có dấu, không phải xử lý lại như trước.
/// Dấu là ảnh PNG nền trong suốt do web dựng sẵn (vì chữ không đổi suốt đoạn quay), có hai bản dọc/ngang.
final class TascoStampRecorder: NSObject, AVCaptureVideoDataOutputSampleBufferDelegate, AVCaptureAudioDataOutputSampleBufferDelegate {
    private(set) var url: URL
    let videoOutput = AVCaptureVideoDataOutput()
    private(set) var audioOutput: AVCaptureAudioDataOutput?
    /// Gọi (trên luồng nền) khi đã quay đủ thời lượng tối đa.
    var onLimit: (() -> Void)?

    private let queue = DispatchQueue(label: "vn.tasco.stamp.recorder", qos: .userInitiated)
    private let ciContext = CIContext(options: [.cacheIntermediates: false])
    private var stampPortrait: CIImage?
    private var stampLandscape: CIImage?
    private var bitrate: Int = 4_000_000
    private var maxSeconds: Double = 0
    /// Chỉ ghi khi đã arm. Gắn sẵn vào phiên từ lúc xem trước (bỏ khung hình khi chưa quay) để bấm quay KHÔNG phải cấu hình lại camera (cấu hình lại làm hình đen vài giây).
    private var active = false

    private var writer: AVAssetWriter?
    private var videoInput: AVAssetWriterInput?
    private var audioInput: AVAssetWriterInput?
    private var adaptor: AVAssetWriterInputPixelBufferAdaptor?
    private var stamp: CIImage?
    private var firstPTS = CMTime.invalid
    private var finishing = false
    private var limitFired = false
    private var failure: Error?

    init(url: URL, portrait: Data?, landscape: Data?, bitrate: Int, maxSeconds: Double, wantsAudio: Bool) {
        self.url = url
        self.stampPortrait = portrait.flatMap { CIImage(data: $0) }
        self.stampLandscape = landscape.flatMap { CIImage(data: $0) }
        self.bitrate = max(1_000_000, bitrate)
        self.maxSeconds = maxSeconds
        super.init()
        videoOutput.alwaysDiscardsLateVideoFrames = true
        videoOutput.setSampleBufferDelegate(self, queue: queue)
        if wantsAudio {
            let audio = AVCaptureAudioDataOutput()
            audio.setSampleBufferDelegate(self, queue: queue)
            audioOutput = audio
        }
    }

    /// Gắn vào phiên camera (gọi bên trong begin/commitConfiguration). Trả false nếu không gắn được đầu ra hình.
    /// Bắt đầu một đoạn quay trên bộ ghi đã gắn sẵn: chỉ đặt tham số, không đụng tới phiên camera.
    func arm(url: URL, portrait: Data?, landscape: Data?, bitrate: Int, maxSeconds: Double, orientation: AVCaptureVideoOrientation, mirror: Bool) {
        queue.sync {
            self.url = url
            self.stampPortrait = portrait.flatMap { CIImage(data: $0) }
            self.stampLandscape = landscape.flatMap { CIImage(data: $0) }
            self.bitrate = max(1_000_000, bitrate)
            self.maxSeconds = maxSeconds
            self.writer = nil; self.videoInput = nil; self.audioInput = nil; self.adaptor = nil; self.stamp = nil
            self.firstPTS = .invalid; self.finishing = false; self.limitFired = false; self.failure = nil
            if let connection = self.videoOutput.connection(with: .video) {
                if connection.isVideoOrientationSupported { connection.videoOrientation = orientation }
                if connection.isVideoMirroringSupported { connection.automaticallyAdjustsVideoMirroring = false; connection.isVideoMirrored = mirror }
            }
            self.active = true
        }
    }

    /// Sau khi chốt tệp: về trạng thái chờ (vẫn gắn trong phiên), chuẩn bị cho đoạn quay kế tiếp.
    func disarm() {
        queue.async { self.active = false; self.finishing = false; self.writer = nil; self.videoInput = nil; self.audioInput = nil; self.adaptor = nil; self.stamp = nil }
    }

    var isAttached: Bool { videoOutput.connection(with: .video) != nil }

    func attach(to session: AVCaptureSession, orientation: AVCaptureVideoOrientation, mirror: Bool) -> Bool {
        guard session.canAddOutput(videoOutput) else { return false }
        session.addOutput(videoOutput)
        if let connection = videoOutput.connection(with: .video) {
            if connection.isVideoOrientationSupported { connection.videoOrientation = orientation }
            if connection.isVideoMirroringSupported { connection.automaticallyAdjustsVideoMirroring = false; connection.isVideoMirrored = mirror }
            if connection.isVideoStabilizationSupported { connection.preferredVideoStabilizationMode = .auto }
        }
        if let audio = audioOutput {
            if session.canAddOutput(audio) { session.addOutput(audio) } else { audioOutput = nil }
        }
        return true
    }

    func detach(from session: AVCaptureSession) {
        videoOutput.setSampleBufferDelegate(nil, queue: nil)
        audioOutput?.setSampleBufferDelegate(nil, queue: nil)
        if session.outputs.contains(where: { $0 === videoOutput }) { session.removeOutput(videoOutput) }
        if let audio = audioOutput, session.outputs.contains(where: { $0 === audio }) { session.removeOutput(audio) }
    }

    /// Chốt tệp. completion chạy trên luồng nền: (đường dẫn tệp hoặc nil, lỗi).
    func stop(completion: @escaping (URL?, Error?) -> Void) {
        queue.async {
            self.finishing = true
            guard let writer = self.writer, writer.status == .writing, let videoInput = self.videoInput else {
                let error = self.failure ?? self.writer?.error ?? NSError(domain: "TascoStampRecorder", code: 1, userInfo: [NSLocalizedDescriptionKey: "Chưa nhận được khung hình nào để ghi."])
                self.writer?.cancelWriting()
                completion(nil, error)
                return
            }
            videoInput.markAsFinished()
            self.audioInput?.markAsFinished()
            writer.finishWriting {
                if writer.status == .completed { completion(self.url, nil) }
                else { completion(nil, writer.error ?? NSError(domain: "TascoStampRecorder", code: 2, userInfo: [NSLocalizedDescriptionKey: "Không ghi xong tệp video."])) }
            }
        }
    }

    // MARK: - Nhận khung hình (cả hình lẫn tiếng cùng một hàng đợi nên không cần khoá)

    func captureOutput(_ output: AVCaptureOutput, didOutput sampleBuffer: CMSampleBuffer, from connection: AVCaptureConnection) {
        if !active || finishing { return }
        if output === videoOutput { handleVideo(sampleBuffer) } else { handleAudio(sampleBuffer) }
    }

    private func handleVideo(_ sampleBuffer: CMSampleBuffer) {
        guard let pixelBuffer = CMSampleBufferGetImageBuffer(sampleBuffer) else { return }
        let pts = CMSampleBufferGetPresentationTimeStamp(sampleBuffer)
        if writer == nil {
            if failure != nil { return }
            setupWriter(for: pixelBuffer, startingAt: pts)
        }
        guard let writer = writer, writer.status == .writing, let videoInput = videoInput, let adaptor = adaptor else {
            if let w = writer, w.status == .failed { failure = w.error; finishing = true }
            return
        }
        guard videoInput.isReadyForMoreMediaData, let pool = adaptor.pixelBufferPool else { return }   // máy chậm: bỏ khung này
        var output: CVPixelBuffer?
        guard CVPixelBufferPoolCreatePixelBuffer(nil, pool, &output) == kCVReturnSuccess, let target = output else { return }
        var image = CIImage(cvPixelBuffer: pixelBuffer)
        if let stamp = stamp { image = stamp.composited(over: image) }
        ciContext.render(image, to: target)
        if !adaptor.append(target, withPresentationTime: pts) {
            failure = writer.error
            finishing = true
            return
        }
        if maxSeconds > 0, !limitFired, CMTimeGetSeconds(CMTimeSubtract(pts, firstPTS)) >= maxSeconds {
            limitFired = true
            onLimit?()
        }
    }

    private func handleAudio(_ sampleBuffer: CMSampleBuffer) {
        guard let writer = writer, writer.status == .writing, let audioInput = audioInput, firstPTS.isValid else { return }
        let pts = CMSampleBufferGetPresentationTimeStamp(sampleBuffer)
        if CMTimeCompare(pts, firstPTS) < 0 { return }
        if audioInput.isReadyForMoreMediaData { audioInput.append(sampleBuffer) }
    }

    private func setupWriter(for pixelBuffer: CVPixelBuffer, startingAt pts: CMTime) {
        let width = CVPixelBufferGetWidth(pixelBuffer)
        let height = CVPixelBufferGetHeight(pixelBuffer)
        do {
            try? FileManager.default.removeItem(at: url)
            let writer = try AVAssetWriter(outputURL: url, fileType: .mp4)
            writer.shouldOptimizeForNetworkUse = false
            let videoSettings: [String: Any] = [
                AVVideoCodecKey: AVVideoCodecType.h264,
                AVVideoWidthKey: width,
                AVVideoHeightKey: height,
                AVVideoCompressionPropertiesKey: [
                    AVVideoAverageBitRateKey: bitrate,
                    AVVideoProfileLevelKey: AVVideoProfileLevelH264HighAutoLevel,
                    AVVideoMaxKeyFrameIntervalDurationKey: 2
                ]
            ]
            let vin = AVAssetWriterInput(mediaType: .video, outputSettings: videoSettings)
            vin.expectsMediaDataInRealTime = true
            let adaptor = AVAssetWriterInputPixelBufferAdaptor(assetWriterInput: vin, sourcePixelBufferAttributes: [
                kCVPixelBufferPixelFormatTypeKey as String: kCVPixelFormatType_32BGRA,
                kCVPixelBufferWidthKey as String: width,
                kCVPixelBufferHeightKey as String: height,
                kCVPixelBufferMetalCompatibilityKey as String: true
            ])
            guard writer.canAdd(vin) else { throw NSError(domain: "TascoStampRecorder", code: 3, userInfo: [NSLocalizedDescriptionKey: "Không thêm được luồng hình."]) }
            writer.add(vin)

            if let audio = audioOutput {
                let recommended = audio.recommendedAudioSettingsForAssetWriter(writingTo: .mp4) as? [String: Any]
                let audioSettings: [String: Any] = recommended ?? [
                    AVFormatIDKey: kAudioFormatMPEG4AAC,
                    AVNumberOfChannelsKey: 1,
                    AVSampleRateKey: 44100,
                    AVEncoderBitRateKey: 128_000
                ]
                let ain = AVAssetWriterInput(mediaType: .audio, outputSettings: audioSettings)
                ain.expectsMediaDataInRealTime = true
                if writer.canAdd(ain) { writer.add(ain); audioInput = ain }
            }

            guard writer.startWriting() else { throw writer.error ?? NSError(domain: "TascoStampRecorder", code: 4, userInfo: [NSLocalizedDescriptionKey: "Không mở được tệp để ghi."]) }
            writer.startSession(atSourceTime: pts)
            self.writer = writer
            self.videoInput = vin
            self.adaptor = adaptor
            self.firstPTS = pts

            // Chọn ảnh dấu đúng hướng khung hình rồi co cho vừa kích thước thật.
            if let base = (height >= width ? stampPortrait : stampLandscape) ?? stampPortrait ?? stampLandscape {
                let extent = base.extent
                if extent.width > 0, extent.height > 0 {
                    let scaled = base.transformed(by: CGAffineTransform(scaleX: CGFloat(width) / extent.width, y: CGFloat(height) / extent.height))
                    stamp = scaled.transformed(by: CGAffineTransform(translationX: -scaled.extent.origin.x, y: -scaled.extent.origin.y))
                }
            }
        } catch {
            failure = error
            finishing = true
        }
    }
}
