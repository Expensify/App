import CoreGraphics
import Foundation
import NitroModules
import UIKit

/// The RGBX bytes of an upright receipt image, read as stored (no color management), the way Android's getPixels reads them.
struct ReceiptBitmap {
    static let bytesPerPixel = 4

    let width: Int
    let height: Int
    let colorSpace: CGColorSpace
    var pixels: [UInt8]

    init(width: Int, height: Int, colorSpace: CGColorSpace, pixels: [UInt8]) {
        self.width = width
        self.height = height
        self.colorSpace = colorSpace
        self.pixels = pixels
    }

    init(_ uiImage: UIImage, width targetWidth: Int? = nil, height targetHeight: Int? = nil) throws {
        guard let cgImage = uiImage.cgImage, uiImage.imageOrientation == .up else {
            throw RuntimeError.error(withMessage: "The receipt clean-up needs an upright image with its pixels in memory")
        }
        let width = targetWidth ?? cgImage.width
        let height = targetHeight ?? cgImage.height
        var pixels = [UInt8](repeating: 0, count: width * height * Self.bytesPerPixel)
        var colorSpace = cgImage.colorSpace ?? CGColorSpace(name: CGColorSpace.sRGB)!
        let isScaled = width != cgImage.width || height != cgImage.height
        let draw = { (space: CGColorSpace) -> Bool in
            pixels.withUnsafeMutableBytes { buffer -> Bool in
                guard let context = CGContext(data: buffer.baseAddress, width: width, height: height, bitsPerComponent: 8, bytesPerRow: width * Self.bytesPerPixel, space: space, bitmapInfo: CGImageAlphaInfo.noneSkipLast.rawValue) else {
                    return false
                }
                context.interpolationQuality = isScaled ? .medium : .none
                context.draw(cgImage, in: CGRect(x: 0, y: 0, width: width, height: height))
                return true
            }
        }
        if !draw(colorSpace) {
            colorSpace = CGColorSpace(name: CGColorSpace.sRGB)!
            guard draw(colorSpace) else {
                throw RuntimeError.error(withMessage: "The receipt clean-up could not read the receipt")
            }
        }
        self.init(width: width, height: height, colorSpace: colorSpace, pixels: pixels)
    }

    func makeImage() throws -> UIImage {
        var copy = pixels
        let output = copy.withUnsafeMutableBytes { buffer -> CGImage? in
            CGContext(data: buffer.baseAddress, width: width, height: height, bitsPerComponent: 8, bytesPerRow: width * Self.bytesPerPixel, space: colorSpace, bitmapInfo: CGImageAlphaInfo.noneSkipLast.rawValue)?.makeImage()
        }
        guard let output else {
            throw RuntimeError.error(withMessage: "The receipt clean-up could not render the receipt")
        }
        return UIImage(cgImage: output, scale: 1, orientation: .up)
    }

    @inline(__always)
    static func luma(red: UInt8, green: UInt8, blue: UInt8) -> Int {
        (Int(red) * 77 + Int(green) * 150 + Int(blue) * 29) >> 8
    }

    func luma() -> [Int32] {
        var grey = [Int32](repeating: 0, count: width * height)
        let width = width
        pixels.withUnsafeBufferPointer { source in
            grey.withUnsafeMutableBufferPointer { output in
                let src = source.baseAddress!
                let out = output.baseAddress!
                _ = ReceiptParallel.forEachBand(height) { firstRow, endRow in
                    for index in (firstRow * width)..<(endRow * width) {
                        let offset = index * 4
                        out[index] = Int32(Self.luma(red: src[offset], green: src[offset + 1], blue: src[offset + 2]))
                    }
                    return 0
                }
            }
        }
        return grey
    }
}

enum ReceiptParallel {
    static let bandCount = max(2, min(6, ProcessInfo.processInfo.activeProcessorCount))

    static func forEachBand(_ count: Int, _ work: (_ firstRow: Int, _ endRow: Int) -> Int) -> Int {
        guard count > 0 else {
            return 0
        }
        let bands = min(bandCount, count)
        let bandHeight = (count + bands - 1) / bands
        var results = [Int](repeating: 0, count: bands)
        results.withUnsafeMutableBufferPointer { buffer in
            let base = buffer.baseAddress!
            DispatchQueue.concurrentPerform(iterations: bands) { band in
                let first = band * bandHeight
                let end = min(count, first + bandHeight)
                base[band] = first < end ? work(first, end) : 0
            }
        }
        return results.reduce(0, +)
    }
}

enum ReceiptMorph {
    static let lumaRed = 0.299
    static let lumaGreen = 0.587
    static let lumaBlue = 0.114

    static func extreme(_ source: [Int32], width: Int, height: Int, radius: Int, isHorizontal: Bool, isMax: Bool) -> [Int32] {
        var output = [Int32](repeating: 0, count: source.count)
        let lineCount = isHorizontal ? height : width
        let length = isHorizontal ? width : height
        let stride = isHorizontal ? 1 : width
        let window = 2 * radius + 1
        let padded = length + 2 * radius
        source.withUnsafeBufferPointer { sourceBuffer in
            output.withUnsafeMutableBufferPointer { outputBuffer in
                let src = sourceBuffer.baseAddress!
                let out = outputBuffer.baseAddress!
                _ = ReceiptParallel.forEachBand(lineCount) { firstLine, endLine in
                    var values = [Int32](repeating: 0, count: padded)
                    var fromLeft = [Int32](repeating: 0, count: padded)
                    var fromRight = [Int32](repeating: 0, count: padded)
                    for line in firstLine..<endLine {
                        let start = isHorizontal ? line * width : line
                        for i in 0..<padded {
                            values[i] = src[start + min(length - 1, max(0, i - radius)) * stride]
                        }
                        for i in 0..<padded {
                            fromLeft[i] = i % window == 0 ? values[i] : (isMax ? max(fromLeft[i - 1], values[i]) : min(fromLeft[i - 1], values[i]))
                        }
                        var i = padded - 1
                        while i >= 0 {
                            fromRight[i] = (i == padded - 1 || (i + 1) % window == 0) ? values[i] : (isMax ? max(fromRight[i + 1], values[i]) : min(fromRight[i + 1], values[i]))
                            i -= 1
                        }
                        for k in 0..<length {
                            let a = fromRight[k]
                            let b = fromLeft[k + 2 * radius]
                            out[start + k * stride] = isMax ? max(a, b) : min(a, b)
                        }
                    }
                    return 0
                }
            }
        }
        return output
    }

    static func box(_ source: [Int32], width: Int, height: Int, radius: Int, isHorizontal: Bool) -> [Int32] {
        var output = [Int32](repeating: 0, count: source.count)
        let lineCount = isHorizontal ? height : width
        let length = isHorizontal ? width : height
        let stride = isHorizontal ? 1 : width
        let window = 2 * radius + 1
        source.withUnsafeBufferPointer { sourceBuffer in
            output.withUnsafeMutableBufferPointer { outputBuffer in
                let src = sourceBuffer.baseAddress!
                let out = outputBuffer.baseAddress!
                _ = ReceiptParallel.forEachBand(lineCount) { firstLine, endLine in
                    for line in firstLine..<endLine {
                        let start = isHorizontal ? line * width : line
                        var sum = 0
                        for i in -radius...radius {
                            sum += Int(src[start + min(length - 1, max(0, i)) * stride])
                        }
                        for k in 0..<length {
                            out[start + k * stride] = Int32(sum / window)
                            sum += Int(src[start + min(length - 1, k + radius + 1) * stride]) - Int(src[start + max(0, k - radius) * stride])
                        }
                    }
                    return 0
                }
            }
        }
        return output
    }

    static func box2D(_ source: [Int32], width: Int, height: Int, radius: Int) -> [Int32] {
        box(box(source, width: width, height: height, radius: radius, isHorizontal: true), width: width, height: height, radius: radius, isHorizontal: false)
    }

    static func boxFloat(_ source: [Float], width: Int, height: Int, radius: Int) -> [Float] {
        let window = Float(2 * radius + 1)
        var across = [Float](repeating: 0, count: source.count)
        for y in 0..<height {
            var sum: Float = 0
            for i in -radius...radius {
                sum += source[y * width + min(width - 1, max(0, i))]
            }
            for x in 0..<width {
                across[y * width + x] = sum / window
                sum += source[y * width + min(width - 1, x + radius + 1)] - source[y * width + max(0, x - radius)]
            }
        }
        var output = [Float](repeating: 0, count: source.count)
        for x in 0..<width {
            var sum: Float = 0
            for i in -radius...radius {
                sum += across[min(height - 1, max(0, i)) * width + x]
            }
            for y in 0..<height {
                output[y * width + x] = sum / window
                sum += across[min(height - 1, y + radius + 1) * width + x] - across[max(0, y - radius) * width + x]
            }
        }
        return output
    }

    static func boxMean(_ values: [Int], width: Int, height: Int, radius: Int) -> [Float] {
        var across = [Float](repeating: 0, count: values.count)
        var sums = [Int](repeating: 0, count: max(width, height) + 1)
        for y in 0..<height {
            for x in 0..<width {
                sums[x + 1] = sums[x] + values[y * width + x]
            }
            for x in 0..<width {
                let first = max(0, x - radius)
                let end = min(width, x + radius + 1)
                across[y * width + x] = Float(sums[end] - sums[first]) / Float(end - first)
            }
        }
        var result = [Float](repeating: 0, count: values.count)
        var columnSums = [Double](repeating: 0, count: height + 1)
        for x in 0..<width {
            for y in 0..<height {
                columnSums[y + 1] = columnSums[y] + Double(across[y * width + x])
            }
            for y in 0..<height {
                let first = max(0, y - radius)
                let end = min(height, y + radius + 1)
                result[y * width + x] = Float((columnSums[end] - columnSums[first]) / Double(end - first))
            }
        }
        return result
    }

    static func median(_ values: [Double]) -> Double {
        guard !values.isEmpty else {
            return 0
        }
        return values.sorted()[values.count / 2]
    }

    static func median(_ values: [Float]) -> Float {
        guard !values.isEmpty else {
            return 0
        }
        let sorted = values.sorted()
        return sorted[sorted.count / 2]
    }

    static func percentile(_ sorted: [Double], _ share: Double) -> Double {
        guard !sorted.isEmpty else {
            return 0
        }
        let position = share * Double(sorted.count - 1)
        let low = Int(position)
        let high = min(low + 1, sorted.count - 1)
        return sorted[low] + (sorted[high] - sorted[low]) * (position - Double(low))
    }

    static func percentile(_ sorted: [Float], _ share: Double) -> Double {
        guard !sorted.isEmpty else {
            return 0
        }
        let position = share * Double(sorted.count - 1)
        let low = Int(position)
        let high = min(low + 1, sorted.count - 1)
        return Double(sorted[low]) + (Double(sorted[high]) - Double(sorted[low])) * (position - Double(low))
    }

    static func interpolatedMedian(_ values: [Double]) -> Double {
        percentile(values.sorted(), 0.5)
    }
}

enum ReceiptClock {
    static func ms(since start: CFAbsoluteTime) -> Int {
        Int((CFAbsoluteTimeGetCurrent() - start) * 1000)
    }
}
