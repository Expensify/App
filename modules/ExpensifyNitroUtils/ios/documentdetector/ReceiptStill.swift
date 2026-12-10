import CoreImage
import CoreVideo
import Foundation
import NitroModules
import UIKit

enum ReceiptStill {
    private static let context = CIContext()

    // A photo's UIImage keeps the sensor's pixels with an orientation flag, while the corners from JS are in the upright
    // image. Both the detection buffer and the warp apply that flag on the way, rather than first drawing a full-size
    // upright copy, which for a 12 MP photo is another 49 MB.
    static func makeUprightBuffer(_ uiImage: UIImage, longSide: Double) -> CVPixelBuffer? {
        let uprightWidth = Double(uiImage.size.width * uiImage.scale)
        let uprightHeight = Double(uiImage.size.height * uiImage.scale)
        guard uprightWidth > 0, uprightHeight > 0 else {
            return nil
        }
        let scale = min(1, longSide / max(uprightWidth, uprightHeight))
        let width = max(2, Int(uprightWidth * scale))
        let height = max(2, Int(uprightHeight * scale))
        var buffer: CVPixelBuffer?
        let attributes = [kCVPixelBufferCGImageCompatibilityKey: true, kCVPixelBufferCGBitmapContextCompatibilityKey: true] as CFDictionary
        guard CVPixelBufferCreate(kCFAllocatorDefault, width, height, kCVPixelFormatType_32BGRA, attributes, &buffer) == kCVReturnSuccess, let buffer else {
            return nil
        }
        CVPixelBufferLockBaseAddress(buffer, [])
        defer {
            CVPixelBufferUnlockBaseAddress(buffer, [])
        }
        // Without its own memory a CGContext allocates some, and detection would then read pixels never drawn.
        guard let baseAddress = CVPixelBufferGetBaseAddress(buffer), let context = CGContext(
            data: baseAddress,
            width: width,
            height: height,
            bitsPerComponent: 8,
            bytesPerRow: CVPixelBufferGetBytesPerRow(buffer),
            space: CGColorSpaceCreateDeviceRGB(),
            bitmapInfo: CGImageAlphaInfo.premultipliedFirst.rawValue | CGBitmapInfo.byteOrder32Little.rawValue
        ) else {
            return nil
        }
        context.interpolationQuality = .high
        // UIKit draws with the origin at the top left and applies the image's orientation.
        context.translateBy(x: 0, y: CGFloat(height))
        context.scaleBy(x: 1, y: -1)
        UIGraphicsPushContext(context)
        uiImage.draw(in: CGRect(x: 0, y: 0, width: width, height: height))
        UIGraphicsPopContext()
        return buffer
    }

    static func copyRegion(of source: CVPixelBuffer, region: CGRect) -> CVPixelBuffer? {
        let width = Int(region.width)
        let height = Int(region.height)
        var buffer: CVPixelBuffer?
        let attributes = [kCVPixelBufferCGImageCompatibilityKey: true, kCVPixelBufferCGBitmapContextCompatibilityKey: true] as CFDictionary
        guard CVPixelBufferCreate(kCFAllocatorDefault, width, height, kCVPixelFormatType_32BGRA, attributes, &buffer) == kCVReturnSuccess, let buffer else {
            return nil
        }
        CVPixelBufferLockBaseAddress(source, .readOnly)
        CVPixelBufferLockBaseAddress(buffer, [])
        defer {
            CVPixelBufferUnlockBaseAddress(buffer, [])
            CVPixelBufferUnlockBaseAddress(source, .readOnly)
        }
        guard let sourceBase = CVPixelBufferGetBaseAddress(source), let targetBase = CVPixelBufferGetBaseAddress(buffer) else {
            return nil
        }
        let sourceRowBytes = CVPixelBufferGetBytesPerRow(source)
        let targetRowBytes = CVPixelBufferGetBytesPerRow(buffer)
        let bytesPerPixel = 4
        for row in 0..<height {
            let from = sourceBase.advanced(by: (Int(region.minY) + row) * sourceRowBytes + Int(region.minX) * bytesPerPixel)
            let to = targetBase.advanced(by: row * targetRowBytes)
            to.copyMemory(from: from, byteCount: width * bytesPerPixel)
        }
        return buffer
    }

    private static func makeUprightCIImage(_ uiImage: UIImage) -> CIImage? {
        guard let cgImage = uiImage.cgImage else {
            return nil
        }
        let oriented = CIImage(cgImage: cgImage).oriented(toPropertyOrientation(uiImage.imageOrientation))
        return oriented.transformed(by: CGAffineTransform(translationX: -oriented.extent.origin.x, y: -oriented.extent.origin.y))
    }

    private static func toPropertyOrientation(_ orientation: UIImage.Orientation) -> CGImagePropertyOrientation {
        switch orientation {
        case .up: return .up
        case .down: return .down
        case .left: return .left
        case .right: return .right
        case .upMirrored: return .upMirrored
        case .downMirrored: return .downMirrored
        case .leftMirrored: return .leftMirrored
        case .rightMirrored: return .rightMirrored
        @unknown default: return .up
        }
    }

    static func warp(_ uiImage: UIImage, quad: [DocumentCorner], maxLongSide: Double) throws -> UIImage {
        guard let upright = makeUprightCIImage(uiImage), upright.extent.width > 0, upright.extent.height > 0 else {
            throw RuntimeError.error(withMessage: "warpImage could not read the image's pixels")
        }
        let startedAt = CFAbsoluteTimeGetCurrent()
        let imageHeight = Double(upright.extent.height)
        let pixelScale = Double(upright.extent.width) / Double(uiImage.size.width)
        // Core Image's origin is the bottom left.
        let points = quad.map { CGPoint(x: $0.x * pixelScale, y: imageHeight - $0.y * pixelScale) }
        let (topLeft, topRight, bottomRight, bottomLeft) = (points[0], points[1], points[2], points[3])

        let width = max(distance(topLeft, topRight), distance(bottomLeft, bottomRight))
        let height = max(distance(topLeft, bottomLeft), distance(topRight, bottomRight))
        let scale = min(1, maxLongSide / max(width, height))
        let outputWidth = max(1, (width * scale).rounded())
        let outputHeight = max(1, (height * scale).rounded())

        let filter = CIFilter(name: "CIPerspectiveCorrection")
        filter?.setValue(upright, forKey: kCIInputImageKey)
        filter?.setValue(CIVector(cgPoint: topLeft), forKey: "inputTopLeft")
        filter?.setValue(CIVector(cgPoint: topRight), forKey: "inputTopRight")
        filter?.setValue(CIVector(cgPoint: bottomRight), forKey: "inputBottomRight")
        filter?.setValue(CIVector(cgPoint: bottomLeft), forKey: "inputBottomLeft")
        guard let corrected = filter?.outputImage, !corrected.extent.isInfinite, corrected.extent.width > 0, corrected.extent.height > 0 else {
            throw RuntimeError.error(withMessage: "The corners do not form a shape a rectangle can be mapped from")
        }
        let extent = corrected.extent
        let fitted = corrected
            .transformed(by: CGAffineTransform(translationX: -extent.origin.x, y: -extent.origin.y))
            .transformed(by: CGAffineTransform(scaleX: outputWidth / extent.width, y: outputHeight / extent.height))
        guard let output = context.createCGImage(fitted, from: CGRect(x: 0, y: 0, width: outputWidth, height: outputHeight)) else {
            throw RuntimeError.error(withMessage: "warpImage could not render the straightened receipt")
        }
        let durationMs = Int((CFAbsoluteTimeGetCurrent() - startedAt) * 1000)
        NSLog("%@", "ReceiptWarp warped \(Int(upright.extent.width))x\(Int(upright.extent.height)) to \(output.width)x\(output.height) in \(durationMs)ms")
        return UIImage(cgImage: output, scale: 1, orientation: .up)
    }

    private static func distance(_ a: CGPoint, _ b: CGPoint) -> Double {
        return hypot(Double(b.x - a.x), Double(b.y - a.y))
    }
}
