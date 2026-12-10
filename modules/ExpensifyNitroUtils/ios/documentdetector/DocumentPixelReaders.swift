import CoreVideo
import Foundation

/**
 * Reads Vision's document mask in place. Its formats aren't documented, so only the one-channel 8-bit and 32-bit float
 * buffers are read; any other format gives no outline and the four straight lines are drawn.
 */
struct MaskReader {
    let width: Int
    let height: Int
    private let base: UnsafeRawPointer
    private let bytesPerRow: Int
    private let isFloat: Bool

    static func read<Result>(_ pixelBuffer: CVPixelBuffer, _ body: (MaskReader) -> Result?) -> Result? {
        let format = CVPixelBufferGetPixelFormatType(pixelBuffer)
        guard format == kCVPixelFormatType_OneComponent8 || format == kCVPixelFormatType_OneComponent32Float else {
            return nil
        }
        CVPixelBufferLockBaseAddress(pixelBuffer, .readOnly)
        defer {
            CVPixelBufferUnlockBaseAddress(pixelBuffer, .readOnly)
        }
        guard let base = CVPixelBufferGetBaseAddress(pixelBuffer) else {
            return nil
        }
        let reader = MaskReader(
            width: CVPixelBufferGetWidth(pixelBuffer),
            height: CVPixelBufferGetHeight(pixelBuffer),
            base: UnsafeRawPointer(base),
            bytesPerRow: CVPixelBufferGetBytesPerRow(pixelBuffer),
            isFloat: format == kCVPixelFormatType_OneComponent32Float
        )
        return body(reader)
    }

    private func pixel(column: Int, row: Int) -> Double {
        let rowStart = base.advanced(by: row * bytesPerRow)
        if isFloat {
            return Double(rowStart.load(fromByteOffset: column * MemoryLayout<Float32>.size, as: Float32.self))
        }
        return Double(rowStart.load(fromByteOffset: column, as: UInt8.self)) / 255
    }

    func value(x: Double, y: Double) -> Double? {
        let maskX = x * Double(width) - 0.5
        let maskY = y * Double(height) - 0.5
        let left = Int(maskX.rounded(.down))
        let top = Int(maskY.rounded(.down))
        guard left >= 0, top >= 0, left + 1 < width, top + 1 < height else {
            return nil
        }
        let shareX = maskX - Double(left)
        let shareY = maskY - Double(top)
        let upper = pixel(column: left, row: top) * (1 - shareX) + pixel(column: left + 1, row: top) * shareX
        let lower = pixel(column: left, row: top + 1) * (1 - shareX) + pixel(column: left + 1, row: top + 1) * shareX
        return upper * (1 - shareY) + lower * shareY
    }
}

struct LumaReader {
    private let width: Int
    private let height: Int
    private let base: UnsafeRawPointer
    private let bytesPerRow: Int
    private let isBGRA: Bool

    static func read<Result>(_ pixelBuffer: CVPixelBuffer, _ body: (LumaReader) -> Result?) -> Result? {
        let format = CVPixelBufferGetPixelFormatType(pixelBuffer)
        let isBiPlanar = format == kCVPixelFormatType_420YpCbCr8BiPlanarFullRange || format == kCVPixelFormatType_420YpCbCr8BiPlanarVideoRange
        let isBGRA = format == kCVPixelFormatType_32BGRA
        guard isBiPlanar || isBGRA else {
            return nil
        }
        CVPixelBufferLockBaseAddress(pixelBuffer, .readOnly)
        defer {
            CVPixelBufferUnlockBaseAddress(pixelBuffer, .readOnly)
        }
        let baseAddress = isBiPlanar ? CVPixelBufferGetBaseAddressOfPlane(pixelBuffer, 0) : CVPixelBufferGetBaseAddress(pixelBuffer)
        guard let baseAddress else {
            return nil
        }
        let reader = LumaReader(
            width: isBiPlanar ? CVPixelBufferGetWidthOfPlane(pixelBuffer, 0) : CVPixelBufferGetWidth(pixelBuffer),
            height: isBiPlanar ? CVPixelBufferGetHeightOfPlane(pixelBuffer, 0) : CVPixelBufferGetHeight(pixelBuffer),
            base: UnsafeRawPointer(baseAddress),
            bytesPerRow: isBiPlanar ? CVPixelBufferGetBytesPerRowOfPlane(pixelBuffer, 0) : CVPixelBufferGetBytesPerRow(pixelBuffer),
            isBGRA: isBGRA
        )
        return body(reader)
    }

    func value(x: Double, y: Double) -> Double {
        let column = min(max(Int(x), 0), width - 1)
        let row = min(max(Int(y), 0), height - 1)
        let rowStart = base.advanced(by: row * bytesPerRow)
        if isBGRA {
            let blue = Double(rowStart.load(fromByteOffset: column * 4, as: UInt8.self))
            let green = Double(rowStart.load(fromByteOffset: column * 4 + 1, as: UInt8.self))
            let red = Double(rowStart.load(fromByteOffset: column * 4 + 2, as: UInt8.self))
            return ReceiptMorph.lumaRed * red + ReceiptMorph.lumaGreen * green + ReceiptMorph.lumaBlue * blue
        }
        return Double(rowStart.load(fromByteOffset: column, as: UInt8.self))
    }
}
