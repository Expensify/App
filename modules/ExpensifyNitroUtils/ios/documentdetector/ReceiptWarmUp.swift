import CoreGraphics
import Foundation

/// Runs the text map once on a small made-up receipt when the scan camera opens, so the first real capture does not pay
/// for loading Vision's text recognizer. The first recognition can take seconds and later ones well under a second; inside
/// cleanUpReceipt that first call would pass the capture's 1.5 s limit and the scan would keep the plain crop. Same role
/// as the Android `ReceiptWarmUp.kt`, which also ends with the text map.
///
/// Runs on a background queue and never blocks the camera or a capture. A real text map that starts while this one is
/// still running is safe: each `ReceiptText.find` uses its own request, and it waits at most for the same model load.
/// The clean-up builds its text map only once `isReady` is true (this find has returned), so a capture taken before the
/// model has loaded skips the map instead of waiting for the load and losing its lighting to the time limit.
enum ReceiptWarmUp {
    private static let width = 400
    private static let height = 600
    private static let lineHeight = 24
    private static let margin = 40

    private static let lock = NSLock()
    private static var hasStarted = false
    private static var hasFinished = false

    static var isReady: Bool {
        lock.lock()
        defer {
            lock.unlock()
        }
        return hasFinished
    }

    static func start() {
        lock.lock()
        let isFirst = !hasStarted
        hasStarted = true
        lock.unlock()
        guard isFirst else {
            return
        }
        DispatchQueue.global(qos: .utility).async {
            let startedAt = CFAbsoluteTimeGetCurrent()
            _ = ReceiptText.find(makeReceipt())
            lock.lock()
            hasFinished = true
            lock.unlock()
            NSLog("%@", "ReceiptWarmUp warmed up the text map in \(ReceiptClock.ms(since: startedAt))ms")
        }
    }

    private static func makeReceipt() -> ReceiptBitmap {
        var pixels = [UInt8](repeating: 235, count: width * height * ReceiptBitmap.bytesPerPixel)
        for y in margin..<(height - margin) where (y / lineHeight) % 2 == 0 && (y % lineHeight) >= 4 && (y % lineHeight) <= 18 {
            for x in margin..<(width - margin) where (x / 12) % 4 != 3 {
                let offset = (y * width + x) * ReceiptBitmap.bytesPerPixel
                pixels[offset] = 40
                pixels[offset + 1] = 40
                pixels[offset + 2] = 45
            }
        }
        return ReceiptBitmap(width: width, height: height, colorSpace: CGColorSpaceCreateDeviceRGB(), pixels: pixels)
    }
}
