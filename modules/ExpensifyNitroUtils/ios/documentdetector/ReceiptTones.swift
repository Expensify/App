import CoreGraphics
import Foundation
import NitroModules
import UIKit

enum ReceiptTones {
    private static let shrink = 2
    private static let marginShare = 0.05
    // Faint print is looked for closer to the edge than the paper level is measured: the crop adds only about 1% padding, so
    // a light header or footer can sit inside the 5% margin, and missing it set the white point above that print.
    private static let strokeMarginShare = 0.02
    private static let paperColorRange = 6
    private static let noiseBelow = 25
    private static let noiseAbove = 10
    private static let strokeRadius = 7
    private static let minStrokeContrast: Float = 6
    private static let strokeNoiseFactor: Float = 3
    private static let strokeSurroundingShare: Float = 0.6
    private static let freshInkShare: Float = 0.55
    private static let fadedInkShare: Float = 0.8
    private static let softWhiteShare: Float = 0.95
    private static let strongWhiteShare: Float = 0.96
    private static let softBlackShare: Float = 0.4
    private static let strongBlackShare: Float = 0.47
    private static let softGamma: Float = 1.1
    private static let strongGamma: Float = 1.2
    private static let localRadiusShare = 0.004
    private static let maxLocalGain: Float = 1.8
    private static let localNotPaperShare: Float = 0.5
    private static let localPaperShare: Float = 0.7
    private static let tableBandShare = 0.01
    private static let coloredTableBandShare = 0.08
    private static let tableSaturation = 0.25
    private static let tableChroma = 35
    private static let tableDarkShare = 0.6
    private static let tableGrowth = 2
    private static let faintestStrokePercentile = 0.99
    private static let faintStrokeMargin: Float = 4
    private static let minRange: Float = 30
    private static let minRangeNoiseFactor: Float = 12
    private static let weightShift = 16
    private static let weightOne = 1 << weightShift
    private static let lumaRed = 0.299
    private static let lumaGreen = 0.587
    private static let lumaBlue = 0.114
    private static let minPaperSamples = 100
    private static let levelCount = 256
    private static let maxChannel = 255
    private static let bytesPerPixel = 4
    private static let bandCount = 4
    private static let lumaWeights = [lumaRed, lumaGreen, lumaBlue].map { Int(($0 * Double(weightOne)).rounded()) }

    private struct Shrunk {
        let red: [Int]
        let green: [Int]
        let blue: [Int]
        let width: Int
        let height: Int
    }

    private struct Levels {
        let weights: [Int]
        let paper: Int
        let noise: Float
        let ink: Int
        let fade: Float
        let gamma: Float
        let white: Float
        let black: Float
        let isHeldBack: Bool
        let localGain: [Float]
        let isTable: [Bool]
    }

    static func enhance(_ uiImage: UIImage) throws -> UIImage {
        guard let cgImage = uiImage.cgImage, uiImage.imageOrientation == .up else {
            throw RuntimeError.error(withMessage: "enhanceTones needs an upright image with its pixels in memory")
        }
        let startedAt = CFAbsoluteTimeGetCurrent()
        let width = cgImage.width
        let height = cgImage.height
        let colorSpace = cgImage.colorSpace ?? CGColorSpace(name: CGColorSpace.sRGB)!
        var pixels = [UInt8](repeating: 0, count: width * height * bytesPerPixel)
        // Drawn in the image's own color space, so the values are the stored ones, as Android reads them.
        let drawn = pixels.withUnsafeMutableBytes { buffer -> Bool in
            guard let context = CGContext(data: buffer.baseAddress, width: width, height: height, bitsPerComponent: 8, bytesPerRow: width * bytesPerPixel, space: colorSpace, bitmapInfo: CGImageAlphaInfo.noneSkipLast.rawValue) else {
                return false
            }
            context.draw(cgImage, in: CGRect(x: 0, y: 0, width: width, height: height))
            return true
        }
        guard drawn else {
            throw RuntimeError.error(withMessage: "enhanceTones could not read the receipt")
        }

        let levels = try getLevels(shrinkImage(pixels, width: width, height: height))
        let lookup = (0..<levelCount).map { value -> UInt8 in
            let share = min(1, max(0, (Float(value) - levels.black) / (levels.white - levels.black)))
            return UInt8((pow(Double(share), Double(levels.gamma)) * Double(maxChannel)).rounded())
        }
        let gain = levels.localGain
        let gainWidth = width / shrink
        let gainHeight = height / shrink
        var leftColumn = [Int](repeating: 0, count: width)
        var rightColumn = [Int](repeating: 0, count: width)
        var rightShare = [Float](repeating: 0, count: width)
        for x in 0..<width {
            let gainX = min(Float(gainWidth - 1), max(0, (Float(x) + 0.5) / Float(shrink) - 0.5))
            leftColumn[x] = Int(gainX)
            rightColumn[x] = min(leftColumn[x] + 1, gainWidth - 1)
            rightShare[x] = gainX - Float(leftColumn[x])
        }
        let bandHeight = (height + bandCount - 1) / bandCount
        pixels.withUnsafeMutableBufferPointer { buffer in
            let base = buffer.baseAddress!
            DispatchQueue.concurrentPerform(iterations: bandCount) { band in
                for y in (band * bandHeight)..<min(height, (band + 1) * bandHeight) {
                    let gainY = min(Float(gainHeight - 1), max(0, (Float(y) + 0.5) / Float(shrink) - 0.5))
                    let topRow = Int(gainY) * gainWidth
                    let bottomRow = min(Int(gainY) + 1, gainHeight - 1) * gainWidth
                    let bottomShare = gainY - Float(Int(gainY))
                    for x in 0..<width {
                        let share = rightShare[x]
                        let top = gain[topRow + leftColumn[x]] + (gain[topRow + rightColumn[x]] - gain[topRow + leftColumn[x]]) * share
                        let bottom = gain[bottomRow + leftColumn[x]] + (gain[bottomRow + rightColumn[x]] - gain[bottomRow + leftColumn[x]]) * share
                        let pixelGain = top + (bottom - top) * bottomShare
                        let offset = (y * width + x) * bytesPerPixel
                        let grey = toGrey(Int(base[offset]), Int(base[offset + 1]), Int(base[offset + 2]), weights: levels.weights)
                        let isTable = levels.isTable[min(gainHeight - 1, y / shrink) * gainWidth + min(gainWidth - 1, x / shrink)]
                        // The table strip around the crop is made white like the paper, so the receipt shows on a clean background.
                        let value = isTable ? UInt8(maxChannel) : lookup[min(maxChannel, Int((Float(grey) * pixelGain).rounded()))]
                        base[offset] = value
                        base[offset + 1] = value
                        base[offset + 2] = value
                    }
                }
            }
        }
        let output = pixels.withUnsafeMutableBytes { buffer -> CGImage? in
            CGContext(data: buffer.baseAddress, width: width, height: height, bitsPerComponent: 8, bytesPerRow: width * bytesPerPixel, space: colorSpace, bitmapInfo: CGImageAlphaInfo.noneSkipLast.rawValue)?.makeImage()
        }
        guard let output else {
            throw RuntimeError.error(withMessage: "enhanceTones could not render the receipt")
        }
        let durationMs = Int((CFAbsoluteTimeGetCurrent() - startedAt) * 1000)
        NSLog("%@", "ReceiptTones toned \(width)x\(height): paper \(levels.paper), noise \(levels.noise), ink \(levels.ink), fade \(levels.fade), white \(levels.white), black \(levels.black), held back \(levels.isHeldBack) in \(durationMs)ms")
        return UIImage(cgImage: output, scale: 1, orientation: .up)
    }

    private static func shrinkImage(_ pixels: [UInt8], width: Int, height: Int) -> Shrunk {
        let smallWidth = width / shrink
        let smallHeight = height / shrink
        var red = [Int](repeating: 0, count: smallWidth * smallHeight)
        var green = red
        var blue = red
        let half = shrink * shrink / 2
        for y in 0..<smallHeight {
            for x in 0..<smallWidth {
                var sumRed = 0
                var sumGreen = 0
                var sumBlue = 0
                for dy in 0..<shrink {
                    for dx in 0..<shrink {
                        let offset = ((y * shrink + dy) * width + x * shrink + dx) * bytesPerPixel
                        sumRed += Int(pixels[offset])
                        sumGreen += Int(pixels[offset + 1])
                        sumBlue += Int(pixels[offset + 2])
                    }
                }
                red[y * smallWidth + x] = (sumRed + half) / (shrink * shrink)
                green[y * smallWidth + x] = (sumGreen + half) / (shrink * shrink)
                blue[y * smallWidth + x] = (sumBlue + half) / (shrink * shrink)
            }
        }
        return Shrunk(red: red, green: green, blue: blue, width: smallWidth, height: smallHeight)
    }

    private static func toGrey(_ red: Int, _ green: Int, _ blue: Int, weights: [Int]) -> Int {
        min(maxChannel, (red * weights[0] + green * weights[1] + blue * weights[2] + weightOne / 2) >> weightShift)
    }

    private static func getPercentile(_ histogram: [Int], count: Int, percentile: Double) -> Int {
        let target = Int(Double(count - 1) * percentile)
        var seen = 0
        for value in histogram.indices {
            seen += histogram[value]
            if seen > target {
                return value
            }
        }
        return histogram.count - 1
    }

    private static func getLevels(_ small: Shrunk) throws -> Levels {
        let width = small.width
        let height = small.height
        let margin = Int(Double(min(width, height)) * marginShare)

        var lumaValues = [Int](repeating: 0, count: width * height)
        for index in lumaValues.indices {
            lumaValues[index] = toGrey(small.red[index], small.green[index], small.blue[index], weights: lumaWeights)
        }
        var brightness = [Int](repeating: 0, count: levelCount)
        var sampleCount = 0
        var clippedCount = 0
        for y in margin..<(height - margin) {
            for x in margin..<(width - margin) {
                let luma = lumaValues[y * width + x]
                if Float(luma) < ReceiptLighting.clippedLevel {
                    brightness[luma] += 1
                    sampleCount += 1
                } else {
                    clippedCount += 1
                }
            }
        }
        guard sampleCount >= minPaperSamples else {
            throw RuntimeError.error(withMessage: "enhanceTones found too little paper to measure")
        }
        // Blown-out pixels are left out so a glare spot does not set the paper level. When most of the paper itself is blown
        // out, what is left is mostly print, which would be taken for the paper and mapped to white, so the step gives up.
        guard clippedCount <= sampleCount else {
            throw RuntimeError.error(withMessage: "enhanceTones found the paper blown out")
        }
        let paper = getPercentile(brightness, count: sampleCount, percentile: ReceiptLighting.litPaperPercentile)
        guard Float(paper) >= ReceiptLighting.minLitPaper else {
            throw RuntimeError.error(withMessage: "enhanceTones found no lit paper")
        }

        var redSum = 0
        var greenSum = 0
        var blueSum = 0
        var colorCount = 0
        for y in margin..<(height - margin) {
            for x in margin..<(width - margin) {
                let index = y * width + x
                if abs(lumaValues[index] - paper) < paperColorRange {
                    redSum += small.red[index]
                    greenSum += small.green[index]
                    blueSum += small.blue[index]
                    colorCount += 1
                }
            }
        }
        var noiseSum = 0.0
        var noiseSquares = 0.0
        var noiseCount = 0
        // The window reaches further below the paper than above it, since only the print pulls values down.
        for value in max(0, paper - noiseBelow + 1)...min(maxChannel, paper + noiseAbove) {
            noiseSum += Double(value) * Double(brightness[value])
            noiseSquares += Double(value) * Double(value) * Double(brightness[value])
            noiseCount += brightness[value]
        }
        let noiseMean = noiseSum / Double(max(1, noiseCount))
        let noise = Float(sqrt(max(0, noiseSquares / Double(max(1, noiseCount)) - noiseMean * noiseMean)))

        let count = Double(max(1, colorCount))
        // Each channel is scaled by the paper color, so the paper comes out neutral grey at its own brightness: the color cast
        // is taken out in the same step that turns the image grey.
        let weights = [
            Int((lumaRed * Double(paper) / max(1, Double(redSum) / count) * Double(weightOne)).rounded()),
            Int((lumaGreen * Double(paper) / max(1, Double(greenSum) / count) * Double(weightOne)).rounded()),
            Int((lumaBlue * Double(paper) / max(1, Double(blueSum) / count) * Double(weightOne)).rounded()),
        ]

        let rawGrey = (0..<(width * height)).map { toGrey(small.red[$0], small.green[$0], small.blue[$0], weights: weights) }
        let localGain = getLocalGain(rawGrey, width: width, height: height, paper: paper)
        let grey = rawGrey.indices.map { min(maxChannel, Int((Float(rawGrey[$0]) * localGain[$0]).rounded())) }
        var integral = [Int](repeating: 0, count: (width + 1) * (height + 1))
        for y in 0..<height {
            var rowSum = 0
            for x in 0..<width {
                rowSum += grey[y * width + x]
                integral[(y + 1) * (width + 1) + x + 1] = integral[y * (width + 1) + x + 1] + rowSum
            }
        }
        let strokeContrast = max(minStrokeContrast, strokeNoiseFactor * noise)
        let surroundingLevel = strokeSurroundingShare * Float(paper)
        var strokes = [Int](repeating: 0, count: levelCount)
        var strokeCount = 0
        let strokeMargin = Int(Double(min(width, height)) * strokeMarginShare)
        for y in strokeMargin..<(height - strokeMargin) {
            let top = max(0, y - strokeRadius)
            let bottom = min(height, y + strokeRadius + 1)
            for x in strokeMargin..<(width - strokeMargin) {
                let left = max(0, x - strokeRadius)
                let right = min(width, x + strokeRadius + 1)
                let sum = integral[bottom * (width + 1) + right] - integral[top * (width + 1) + right] - integral[bottom * (width + 1) + left] + integral[top * (width + 1) + left]
                let mean = Float(sum) / Float((right - left) * (bottom - top))
                let value = grey[y * width + x]
                // A stroke is darker than the mean of the square around it by more than the noise explains, and only counts where that
                // square is mostly paper, so a dark logo or banner is not taken for print.
                if Float(value) < mean - strokeContrast && mean > surroundingLevel {
                    strokes[value] += 1
                    strokeCount += 1
                }
            }
        }

        // The typical stroke sets how faded the print is: faded print gets the stronger curve, and the black point moves up
        // to it, so faded print ends up as dark as fresh print.
        let ink = strokeCount > 0 ? getPercentile(strokes, count: strokeCount, percentile: 0.5) : Int(softBlackShare * Float(paper))
        let fade = min(1, max(0, (Float(ink) / Float(paper) - freshInkShare) / (fadedInkShare - freshInkShare)))
        let gamma = mix(softGamma, strongGamma, fade: fade)
        var white = mix(softWhiteShare, strongWhiteShare, fade: fade) * Float(paper)
        var black = max(mix(softBlackShare, strongBlackShare, fade: fade) * Float(paper), fade * Float(ink))
        var isHeldBack = false
        if strokeCount > 0 {
            let faintest = Float(getPercentile(strokes, count: strokeCount, percentile: faintestStrokePercentile))
            if faintest + faintStrokeMargin > white {
                white = min(Float(paper) - noise, faintest + faintStrokeMargin)
                isHeldBack = true
            }
        }
        let range = max(minRange, minRangeNoiseFactor * noise)
        if white - black < range {
            black = white - range
        }
        return Levels(weights: weights, paper: paper, noise: noise, ink: ink, fade: fade, gamma: gamma, white: white, black: black, isHeldBack: isHeldBack, localGain: localGain, isTable: getTableMask(small, lumaValues: lumaValues, paperColor: [Double(redSum) / count, Double(greenSum) / count, Double(blueSum) / count], paper: paper))
    }

    private static func getTableMask(_ small: Shrunk, lumaValues: [Int], paperColor: [Double], paper: Int) -> [Bool] {
        let width = small.width
        let height = small.height
        let band = max(1, Int(Double(min(width, height)) * tableBandShare))
        let coloredBand = max(band, Int(Double(min(width, height)) * coloredTableBandShare))
        let darkLevel = Int(tableDarkShare * Double(paper))
        let redScale = Double(paper) / max(1, paperColor[0])
        let greenScale = Double(paper) / max(1, paperColor[1])
        let blueScale = Double(paper) / max(1, paperColor[2])
        func isColored(_ index: Int) -> Bool {
            let red = Double(small.red[index]) * redScale
            let green = Double(small.green[index]) * greenScale
            let blue = Double(small.blue[index]) * blueScale
            let brightest = max(red, max(green, blue))
            let chroma = brightest - min(red, min(green, blue))
            return Int(chroma) > tableChroma || (brightest > 0 && chroma / brightest > tableSaturation)
        }
        var isTable = [Bool](repeating: false, count: width * height)
        var pending = [Int](repeating: 0, count: width * height)
        var pendingCount = 0
        func reach(_ x: Int, _ y: Int) {
            // The fill only spreads within the band along the crop edge, so it cannot reach into the receipt. A crop that runs
            // past the paper can leave a wider strip of table, so colored pixels, such as wood even in shadow, are followed
            // further in; dark pixels only in the narrow band, since shaded paper and its print are dark too but not colored.
            if x < 0 || y < 0 || x >= width || y >= height || (x >= coloredBand && y >= coloredBand && x < width - coloredBand && y < height - coloredBand) {
                return
            }
            let index = y * width + x
            let isInNarrowBand = x < band || y < band || x >= width - band || y >= height - band
            if !isTable[index] && (isColored(index) || (isInNarrowBand && lumaValues[index] < darkLevel)) {
                isTable[index] = true
                pending[pendingCount] = index
                pendingCount += 1
            }
        }
        for x in 0..<width {
            reach(x, 0)
            reach(x, height - 1)
        }
        for y in 0..<height {
            reach(0, y)
            reach(width - 1, y)
        }
        while pendingCount > 0 {
            pendingCount -= 1
            let index = pending[pendingCount]
            let x = index % width
            let y = index / width
            reach(x - 1, y)
            reach(x + 1, y)
            reach(x, y - 1)
            reach(x, y + 1)
        }
        // Where the paper meets the table the pixels are a blend of both, neither dark nor colored enough to be taken for
        // table, and they would stay as a thin dark line around the receipt. The table is grown over them.
        for _ in 0..<tableGrowth {
            var grown = isTable
            for y in 0..<height {
                for x in 0..<width where !isTable[y * width + x] {
                    let index = y * width + x
                    grown[index] = (x > 0 && isTable[index - 1]) || (x < width - 1 && isTable[index + 1]) || (y > 0 && isTable[index - width]) || (y < height - 1 && isTable[index + width])
                }
            }
            isTable = grown
        }
        return isTable
    }

    private static func getLocalGain(_ grey: [Int], width: Int, height: Int, paper: Int) -> [Float] {
        let radius = max(1, Int((Double(min(width, height)) * localRadiusShare).rounded()))
        var across = [Int](repeating: 0, count: grey.count)
        for y in 0..<height {
            for x in 0..<width {
                var value = 0
                for nearX in max(0, x - radius)...min(width - 1, x + radius) {
                    value = max(value, grey[y * width + nearX])
                }
                across[y * width + x] = value
            }
        }
        var brightest = [Int](repeating: 0, count: grey.count)
        for y in 0..<height {
            for x in 0..<width {
                var value = 0
                for nearY in max(0, y - radius)...min(height - 1, y + radius) {
                    value = max(value, across[nearY * width + x])
                }
                brightest[y * width + x] = value
            }
        }
        let level = boxBlur(brightest, width: width, height: height, radius: radius)
        return level.map { value in
            let share = value / Float(paper)
            // Only areas that look like paper are lifted; a dark banner, logo, thumb or table keeps its own level.
            let weight = min(1, max(0, (share - localNotPaperShare) / (localPaperShare - localNotPaperShare)))
            return 1 + (min(maxLocalGain, max(1, Float(paper) / max(1, value))) - 1) * weight
        }
    }

    private static func boxBlur(_ values: [Int], width: Int, height: Int, radius: Int) -> [Float] {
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

    private static func mix(_ soft: Float, _ strong: Float, fade: Float) -> Float {
        soft + (strong - soft) * fade
    }
}
