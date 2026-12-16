import Foundation

enum ReceiptTable {
    private static let minColorDistance: Float = 14

    private static let closeShare = 1.0

    private static let maxDarkShare: Float = 0.65
    private static let minDarkColorDistance: Float = 6
    private static let maxSpreadShare: Float = 0.08
    private static let smoothShare = 0.5

    private static let maxShadowShare: Float = 0.85
    private static let shadowSmoothShare = 0.25
    private static let shadowReachShare = 1.0

    private static let ringPrintShare: Float = 0.6

    private static let corePrintShare: Float = 0.45

    private static let maxTablePrintShare = 0.02

    private static let maxReachShare = 2.0

    private static let minBlendShare: Float = 0.02

    private static let paintedShare: Float = 0.5

    private static let paperSampleStride = 7

    private static let characterShare = 0.027
    private static let noiseShare = 0.15
    private static let growShare = 0.3
    private static let minRegionShare = 0.5
    private static let workingShortSide = 240.0

    private static let linear: [Float] = (0..<256).map { value in
        let c = Float(value) / 255
        return c <= 0.04045 ? c / 12.92 : Float(pow(Double((c + 0.055) / 1.055), 2.4))
    }

    private static let curveSteps = 4096
    private static let curveRange: Float = 1.25
    private static let curve: [Float] = (0..<(curveSteps + 2)).map { step in
        let value = Float(step) * curveRange / Float(curveSteps)
        return value > 0.008856 ? Float(cbrt(Double(value))) : 7.787 * value + 16 / 116
    }

    private static func labCurve(_ value: Float) -> Float {
        let position = min(Float(curveSteps), max(0, value * (Float(curveSteps) / curveRange)))
        let step = Int(position)
        return curve[step] + (curve[step + 1] - curve[step]) * (position - Float(step))
    }

    @discardableResult
    static func paintWhite(_ colorSource: ReceiptBitmap, _ target: inout ReceiptBitmap) -> Float {
        guard colorSource.width == target.width, colorSource.height == target.height else {
            return 0
        }
        let startedAt = CFAbsoluteTimeGetCurrent()
        let width = colorSource.width
        let height = colorSource.height
        let scale = max(1, Int((Double(min(width, height)) / workingShortSide).rounded()))
        let smallWidth = width / scale
        let smallHeight = height / scale
        let count = smallWidth * smallHeight
        guard count > 0 else {
            return 0
        }
        var lightness = [Float](repeating: 0, count: count)
        var greenRed = [Float](repeating: 0, count: count)
        var blueYellow = [Float](repeating: 0, count: count)
        let linear = Self.linear
        colorSource.pixels.withUnsafeBufferPointer { pixelBuffer in
            lightness.withUnsafeMutableBufferPointer { lBuffer in
                greenRed.withUnsafeMutableBufferPointer { aBuffer in
                    blueYellow.withUnsafeMutableBufferPointer { bBuffer in
                        let pixels = pixelBuffer.baseAddress!
                        let lOut = lBuffer.baseAddress!
                        let aOut = aBuffer.baseAddress!
                        let bOut = bBuffer.baseAddress!
                        _ = ReceiptParallel.forEachBand(smallHeight) { firstRow, endRow in
                            let share = 1 / Float(scale * scale)
                            for y in firstRow..<endRow {
                                for x in 0..<smallWidth {
                                    var red: Float = 0
                                    var green: Float = 0
                                    var blue: Float = 0
                                    for dy in 0..<scale {
                                        for dx in 0..<scale {
                                            let offset = ((y * scale + dy) * width + x * scale + dx) * 4
                                            red += linear[Int(pixels[offset])]
                                            green += linear[Int(pixels[offset + 1])]
                                            blue += linear[Int(pixels[offset + 2])]
                                        }
                                    }
                                    red *= share
                                    green *= share
                                    blue *= share
                                    let fx = labCurve((0.4124 * red + 0.3576 * green + 0.1805 * blue) / 0.95047)
                                    let fy = labCurve(0.2126 * red + 0.7152 * green + 0.0722 * blue)
                                    let fz = labCurve((0.0193 * red + 0.1192 * green + 0.9505 * blue) / 1.08883)
                                    let index = y * smallWidth + x
                                    lOut[index] = 116 * fy - 16
                                    aOut[index] = 500 * (fx - fy)
                                    bOut[index] = 200 * (fy - fz)
                                }
                            }
                            return 0
                        }
                    }
                }
            }
        }

        let centerWidth = smallWidth * 4 / 5 - smallWidth / 5
        let centerHeight = smallHeight * 4 / 5 - smallHeight / 5
        guard centerWidth > 0, centerHeight > 0 else {
            return 0
        }
        let center = (0..<(centerWidth * centerHeight)).map { (smallHeight / 5 + $0 / centerWidth) * smallWidth + smallWidth / 5 + $0 % centerWidth }
        let medianLightness = ReceiptMorph.median(center.map { lightness[$0] })
        let bright = center.filter { lightness[$0] >= medianLightness }
        let paperGreenRed = ReceiptMorph.median(bright.map { greenRed[$0] })
        let paperBlueYellow = ReceiptMorph.median(bright.map { blueYellow[$0] })
        let paperLightness = ReceiptMorph.median(bright.map { lightness[$0] })

        let characterHeight = Double(min(smallWidth, smallHeight)) * characterShare
        let noiseRadius = max(1, Int(noiseShare * characterHeight))
        var distance = [Int32](repeating: 0, count: count)
        for index in 0..<count {
            distance[index] = Int32((hypot(greenRed[index] - paperGreenRed, blueYellow[index] - paperBlueYellow) * 10).rounded())
        }
        distance = ReceiptMorph.box2D(distance, width: smallWidth, height: smallHeight, radius: noiseRadius)
        let threshold = Int32((minColorDistance * 10).rounded())

        let smoothRadius = max(1, Int(smoothShare * characterHeight))
        let meanLightness = ReceiptMorph.boxFloat(lightness, width: smallWidth, height: smallHeight, radius: smoothRadius)
        let meanSquare = ReceiptMorph.boxFloat(lightness.map { $0 * $0 }, width: smallWidth, height: smallHeight, radius: smoothRadius)
        let darkThreshold = Int32((minDarkColorDistance * 10).rounded())
        var isTable = [Bool](repeating: false, count: count)
        var isSmooth = [Bool](repeating: false, count: count)
        for index in 0..<count {
            let spread = max(0, meanSquare[index] - meanLightness[index] * meanLightness[index]).squareRoot()
            isSmooth[index] = spread < maxSpreadShare * paperLightness
            let isDarkTable = meanLightness[index] < maxDarkShare * paperLightness && distance[index] > darkThreshold && isSmooth[index]
            isTable[index] = distance[index] > threshold || isDarkTable
        }

        let paperLevel = litPaperLevel(target)
        let blackLevel = Int(corePrintShare * Float(paperLevel))
        var printCount = [Int32](repeating: 0, count: count)
        target.pixels.withUnsafeBufferPointer { buffer in
            let pixels = buffer.baseAddress!
            for y in 0..<(smallHeight * scale) {
                let smallRow = (y / scale) * smallWidth
                let rowStart = y * width
                for x in 0..<(smallWidth * scale) where !isSmooth[smallRow + x / scale] {
                    let offset = (rowStart + x) * 4
                    if ReceiptBitmap.luma(red: pixels[offset], green: pixels[offset + 1], blue: pixels[offset + 2]) < blackLevel {
                        printCount[smallRow + x / scale] += 1
                    }
                }
            }
        }
        var rejectedRegions = 0

        var mask = [Int32](repeating: 0, count: count)
        let minArea = (minRegionShare * characterHeight) * (minRegionShare * characterHeight)
        var label = [Int32](repeating: 0, count: count)
        var stack = [Int](repeating: 0, count: count)
        var members = [Int](repeating: 0, count: count)
        var nextLabel: Int32 = 1
        for start in 0..<count where isTable[start] && label[start] == 0 {
            var top = 0
            var size = 0
            var touchesBorder = false
            stack[top] = start
            top += 1
            label[start] = nextLabel
            while top > 0 {
                top -= 1
                let index = stack[top]
                members[size] = index
                size += 1
                let x = index % smallWidth
                let y = index / smallWidth
                if x == 0 || y == 0 || x == smallWidth - 1 || y == smallHeight - 1 {
                    touchesBorder = true
                }
                for ny in max(0, y - 1)...min(smallHeight - 1, y + 1) {
                    for nx in max(0, x - 1)...min(smallWidth - 1, x + 1) {
                        let neighbor = ny * smallWidth + nx
                        if label[neighbor] == 0 && isTable[neighbor] {
                            label[neighbor] = nextLabel
                            stack[top] = neighbor
                            top += 1
                        }
                    }
                }
            }
            var printInRegion = 0
            for i in 0..<size {
                printInRegion += Int(printCount[members[i]])
            }
            let hasPrint = Double(printInRegion) > maxTablePrintShare * Double(size * scale * scale)
            if touchesBorder && Double(size) >= minArea {
                if hasPrint {
                    rejectedRegions += 1
                } else {
                    for i in 0..<size {
                        mask[members[i]] = 1
                    }
                }
            }
            nextLabel += 1
        }

        let closeRadius = max(1, Int(closeShare * characterHeight))
        mask = ReceiptMorph.extreme(mask, width: smallWidth, height: smallHeight, radius: closeRadius, isHorizontal: true, isMax: true)
        mask = ReceiptMorph.extreme(mask, width: smallWidth, height: smallHeight, radius: closeRadius, isHorizontal: false, isMax: true)
        mask = ReceiptMorph.extreme(mask, width: smallWidth, height: smallHeight, radius: closeRadius, isHorizontal: true, isMax: false)
        mask = ReceiptMorph.extreme(mask, width: smallWidth, height: smallHeight, radius: closeRadius, isHorizontal: false, isMax: false)
        let closedMask = mask
        let bandRadius = max(1, Int(shadowSmoothShare * characterHeight))
        let bandMean = ReceiptMorph.boxFloat(lightness, width: smallWidth, height: smallHeight, radius: bandRadius)
        let bandSquare = ReceiptMorph.boxFloat(lightness.map { $0 * $0 }, width: smallWidth, height: smallHeight, radius: bandRadius)
        var isShadow = [Bool](repeating: false, count: count)
        for index in 0..<count {
            let spread = max(0, bandSquare[index] - bandMean[index] * bandMean[index]).squareRoot()
            isShadow[index] = bandMean[index] < maxShadowShare * paperLightness && spread < maxSpreadShare * paperLightness
        }
        for _ in 0..<max(1, Int(shadowReachShare * characterHeight)) {
            let before = mask
            for y in 0..<smallHeight {
                for x in 0..<smallWidth {
                    let index = y * smallWidth + x
                    if before[index] != 0 || !isShadow[index] {
                        continue
                    }
                    var hasTableNeighbor = false
                    for ny in max(0, y - 1)...min(smallHeight - 1, y + 1) {
                        for nx in max(0, x - 1)...min(smallWidth - 1, x + 1) where before[ny * smallWidth + nx] != 0 {
                            hasTableNeighbor = true
                        }
                    }
                    if hasTableNeighbor {
                        mask[index] = 1
                    }
                }
            }
        }
        let growRadius = max(1, Int(growShare * characterHeight))
        mask = ReceiptMorph.extreme(mask, width: smallWidth, height: smallHeight, radius: growRadius, isHorizontal: true, isMax: true)
        mask = ReceiptMorph.extreme(mask, width: smallWidth, height: smallHeight, radius: growRadius, isHorizontal: false, isMax: true)
        var core = ReceiptMorph.extreme(closedMask, width: smallWidth, height: smallHeight, radius: growRadius, isHorizontal: true, isMax: true)
        core = ReceiptMorph.extreme(core, width: smallWidth, height: smallHeight, radius: growRadius, isHorizontal: false, isMax: true)
        var weight = ReceiptMorph.boxFloat(mask.map { Float($0) }, width: smallWidth, height: smallHeight, radius: 1)
        weight = ReceiptMorph.boxFloat(weight, width: smallWidth, height: smallHeight, radius: 1).map { min(1, 2 * $0) }

        let printLevel = Int(ringPrintShare * Float(paperLevel))
        let maxReach = Int(maxReachShare * characterHeight * Double(scale))
        var leftColumn = [Int](repeating: 0, count: width)
        var rightColumn = [Int](repeating: 0, count: width)
        var acrossShare = [Float](repeating: 0, count: width)
        for x in 0..<width {
            let gx = min(Float(smallWidth - 1), max(0, (Float(x) + 0.5) / Float(scale) - 0.5))
            leftColumn[x] = Int(gx)
            rightColumn[x] = min(leftColumn[x] + 1, smallWidth - 1)
            acrossShare[x] = gx - Float(leftColumn[x])
        }

        let smallColumn = (0..<width).map { min($0 / scale, smallWidth - 1) }
        let painted = target.pixels.withUnsafeMutableBufferPointer { outputBuffer -> Int in
            let output = outputBuffer.baseAddress!
            return ReceiptParallel.forEachBand(height) { firstRow, endRow in
                var paintedInBand = 0
                for y in firstRow..<endRow {
                    let gy = min(Float(smallHeight - 1), max(0, (Float(y) + 0.5) / Float(scale) - 0.5))
                    let top = Int(gy) * smallWidth
                    let bottom = min(Int(gy) + 1, smallHeight - 1) * smallWidth
                    let down = gy - Float(Int(gy))
                    let coreRow = min(y / scale, smallHeight - 1) * smallWidth
                    let rowReach = min(y, height - 1 - y)
                    for x in 0..<width {
                        if min(rowReach, min(x, width - 1 - x)) > maxReach {
                            continue
                        }
                        let upper = weight[top + leftColumn[x]] + (weight[top + rightColumn[x]] - weight[top + leftColumn[x]]) * acrossShare[x]
                        let lower = weight[bottom + leftColumn[x]] + (weight[bottom + rightColumn[x]] - weight[bottom + leftColumn[x]]) * acrossShare[x]
                        let share = upper + (lower - upper) * down
                        if share < minBlendShare {
                            continue
                        }
                        let offset = (y * width + x) * 4
                        let luma = ReceiptBitmap.luma(red: output[offset], green: output[offset + 1], blue: output[offset + 2])
                        let cell = coreRow + smallColumn[x]
                        if !isSmooth[cell] && luma < (core[cell] == 0 ? printLevel : blackLevel) {
                            continue
                        }
                        for channel in 0..<3 {
                            let value = Float(output[offset + channel])
                            output[offset + channel] = UInt8(min(255, (value + (255 - value) * share).rounded()))
                        }
                        if share >= paintedShare {
                            paintedInBand += 1
                        }
                    }
                }
                return paintedInBand
            }
        }
        let share = Float(painted) / Float(width * height)
        NSLog("%@", "ReceiptTable painted \((share * 1000).rounded() / 10)% of \(width)x\(height) white, paper a/b \(Int(paperGreenRed.rounded()))/\(Int(paperBlueYellow.rounded())), threshold \(minColorDistance), close \(closeRadius) at 1/\(scale), \(rejectedRegions) regions with print kept in \(ReceiptClock.ms(since: startedAt))ms")
        return share
    }

    private static func litPaperLevel(_ image: ReceiptBitmap) -> Int {
        var values = [Int]()
        for y in stride(from: image.height / 5, to: image.height * 4 / 5, by: paperSampleStride) {
            for x in stride(from: image.width / 5, to: image.width * 4 / 5, by: paperSampleStride) {
                let offset = (y * image.width + x) * 4
                values.append(ReceiptBitmap.luma(red: image.pixels[offset], green: image.pixels[offset + 1], blue: image.pixels[offset + 2]))
            }
        }
        guard !values.isEmpty else {
            return 255
        }
        values.sort()
        return values[values.count * 3 / 4]
    }
}
