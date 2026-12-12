import Foundation

enum ReceiptSmudge {
    static let outcomeApplied = "applied"
    static let outcomeSkippedFaded = "skippedFaded"
    static let outcomeSkippedNoMap = "skippedNoMap"

    private static let softWhite = 215

    private static let fadedRowShare = 0.25

    private static let maxFadedInRows = 0.07

    private static let rowHalfChars = 0.5

    private static let lineBandHalfChars = 0.7

    private static let rowGapPitches = 1.5

    private static let featherChars = 0.3

    private static let lossWindowWidthChars = 2.0
    private static let lossWindowHeightChars = 1.0
    private static let minWindowInk = 1
    private static let lossWindowRunsPerChar = 1.5
    private static let maxWindowInkLoss = 0.35

    struct Result {
        let image: ReceiptBitmap?
        let outcome: String
    }

    static func fade(_ toned: ReceiptBitmap, text: TextMap) -> Result {
        let startedAt = CFAbsoluteTimeGetCurrent()
        let width = toned.width
        let height = toned.height
        let count = width * height
        let ch = text.characterHeight
        guard ch > 0, count > 0, !text.lines.isEmpty else {
            return Result(image: nil, outcome: outcomeSkippedNoMap)
        }
        var grey = [UInt8](repeating: 0, count: count)
        toned.pixels.withUnsafeBufferPointer { pixelBuffer in
            grey.withUnsafeMutableBufferPointer { greyBuffer in
                let src = pixelBuffer.baseAddress!
                let out = greyBuffer.baseAddress!
                for index in 0..<count {
                    let offset = index * 4
                    out[index] = UInt8(ReceiptBitmap.luma(red: src[offset], green: src[offset + 1], blue: src[offset + 2]))
                }
            }
        }
        let blackLevel = ReceiptProtect.blackLevel
        let paperLevel = ReceiptProtect.paperLevel

        let rows = rowMask(text, width: width, height: height)
        let fadedShare = faintShareOutsideWords(grey, rows: rows, width: width, height: height, text: text)
        if fadedShare > fadedRowShare {
            NSLog("%@", String(format: "ReceiptSmudge skippedFaded: faded share %.3f, %dx%d in %dms", fadedShare, width, height, ReceiptClock.ms(since: startedAt)))
            return Result(image: nil, outcome: outcomeSkippedFaded)
        }

        var protect = ReceiptProtect.build(grey, width: width, height: height, text: text, options: .smudge)
        fillRows(&protect, text, width: width, height: height, halfChars: lineBandHalfChars, isPredicted: false)
        let weight = featherWeight(protect, width: width, height: height, radius: max(1, Int((featherChars * ch).rounded())))
        var pixels = toned.pixels
        var faintInRows = 0
        var liftedInRows = 0
        pixels.withUnsafeMutableBufferPointer { pixelBuffer in
            let out = pixelBuffer.baseAddress!
            for i in 0..<count where protect[i] == 0 {
                let white = softWhite * 1024 + (255 - softWhite) * Int(weight[i])
                let offset = i * 4
                for channel in 0..<3 {
                    out[offset + channel] = UInt8(min(255, Int(out[offset + channel]) * 255 * 1024 / white))
                }
            }
            for i in 0..<count where rows[i] != 0 {
                let value = Int(grey[i])
                guard value >= blackLevel && value < paperLevel else {
                    continue
                }
                faintInRows += 1
                let offset = i * 4
                if ReceiptBitmap.luma(red: out[offset], green: out[offset + 1], blue: out[offset + 2]) >= paperLevel {
                    liftedInRows += 1
                }
            }
        }
        let liftedShare = faintInRows > 0 ? Double(liftedInRows) / Double(faintInRows) : 0
        let windowInkLoss = worstWindowInkLoss(grey, faded: pixels, rows: rows, width: width, height: height, ch: ch)
        let outcome = liftedShare > maxFadedInRows || windowInkLoss > maxWindowInkLoss ? outcomeSkippedFaded : outcomeApplied
        NSLog("%@", String(format: "ReceiptSmudge %@: faded share %.3f, lifted in rows %.3f, window ink loss %.3f, %dx%d in %dms", outcome, fadedShare, liftedShare, windowInkLoss, width, height, ReceiptClock.ms(since: startedAt)))
        guard outcome == outcomeApplied else {
            return Result(image: nil, outcome: outcome)
        }
        return Result(image: ReceiptBitmap(width: width, height: height, colorSpace: toned.colorSpace, pixels: pixels), outcome: outcome)
    }

    private static func worstWindowInkLoss(_ grey: [UInt8], faded: [UInt8], rows: [UInt8], width: Int, height: Int, ch: Double) -> Double {
        let windowWidth = max(1, Int((lossWindowWidthChars * ch).rounded()))
        let windowHeight = max(1, Int((lossWindowHeightChars * ch).rounded()))
        let step = max(1, windowHeight / 2)
        let minInk = minWindowInk * windowWidth * windowHeight
        let blackLevel = ReceiptProtect.blackLevel
        let glyphPaperLevel = ReceiptProtect.glyphPaperLevel
        let minRuns = lossWindowRunsPerChar * Double(windowWidth) / ch
        let columns = UnsafeMutablePointer<Int>.allocate(capacity: 3 * width)
        defer {
            columns.deallocate()
        }
        let columnBefore = columns
        let columnAfter = columns + width
        let columnRuns = columns + 2 * width
        var worst = 0.0
        faded.withUnsafeBufferPointer { fadedBuffer in
            grey.withUnsafeBufferPointer { greyBuffer in
                rows.withUnsafeBufferPointer { rowsBuffer in
                    let out = fadedBuffer.baseAddress!
                    let greyPixels = greyBuffer.baseAddress!
                    let rowPixels = rowsBuffer.baseAddress!
                    var top = 0
                    while top < height {
                        let bottom = min(height, top + windowHeight)
                        columns.initialize(repeating: 0, count: 3 * width)
                        for y in top..<bottom {
                            let row = y * width
                            var isLeftFaint = false
                            for x in 0..<width {
                                let value = Int(greyPixels[row + x])
                                let isFaint = rowPixels[row + x] != 0 && value >= blackLevel && value < glyphPaperLevel
                                if isFaint {
                                    if !isLeftFaint {
                                        columnRuns[x] += 1
                                    }
                                    columnBefore[x] += glyphPaperLevel - value
                                    let offset = (row + x) * 4
                                    columnAfter[x] += max(0, glyphPaperLevel - ReceiptBitmap.luma(red: out[offset], green: out[offset + 1], blue: out[offset + 2]))
                                }
                                isLeftFaint = isFaint
                            }
                        }
                        var before = 0
                        var after = 0
                        var runs = 0
                        for x in 0..<width {
                            before += columnBefore[x]
                            after += columnAfter[x]
                            runs += columnRuns[x]
                            if x >= windowWidth {
                                before -= columnBefore[x - windowWidth]
                                after -= columnAfter[x - windowWidth]
                                runs -= columnRuns[x - windowWidth]
                            }
                            if before > 0 && before >= minInk && Double(runs) / Double(windowHeight) >= minRuns {
                                worst = max(worst, Double(before - after) / Double(before))
                            }
                        }
                        top += step
                    }
                }
            }
        }
        return worst
    }

    private static func faintShareOutsideWords(_ grey: [UInt8], rows: [UInt8], width: Int, height: Int, text: TextMap) -> Double {
        var words = [UInt8](repeating: 0, count: width * height)
        ReceiptProtect.fillWords(&words, width: width, height: height, text: text)
        var rowPixels = 0
        var rowFaint = 0
        for i in 0..<(width * height) where rows[i] != 0 && words[i] == 0 {
            rowPixels += 1
            let value = Int(grey[i])
            if value >= ReceiptProtect.blackLevel && value < ReceiptProtect.paperLevel {
                rowFaint += 1
            }
        }
        return rowPixels > 0 ? Double(rowFaint) / Double(rowPixels) : 0
    }

    private static func rowMask(_ text: TextMap, width: Int, height: Int, halfChars: Double = rowHalfChars, isPredicted: Bool = true) -> [UInt8] {
        var mask = [UInt8](repeating: 0, count: width * height)
        fillRows(&mask, text, width: width, height: height, halfChars: halfChars, isPredicted: isPredicted)
        return mask
    }

    private static func fillRows(_ mask: inout [UInt8], _ text: TextMap, width: Int, height: Int, halfChars: Double, isPredicted: Bool) {
        let ch = text.characterHeight
        let pitch = text.linePitch
        var slopes: [Double] = []
        var left = Double.greatestFiniteMagnitude
        var right = -Double.greatestFiniteMagnitude
        for line in text.lines {
            for word in line.words {
                let c = word.corners
                let run = (c[2] - c[0]) + (c[4] - c[6])
                if run > 0 {
                    slopes.append(((c[3] - c[1]) + (c[5] - c[7])) / run)
                }
                left = min(left, min(min(c[0], c[2]), min(c[4], c[6])))
                right = max(right, max(max(c[0], c[2]), max(c[4], c[6])))
            }
        }
        guard left <= right else {
            return
        }
        let slope = ReceiptMorph.median(slopes)
        let middleX = Double(width) / 2
        var centers: [Double] = []
        for line in text.lines where !line.words.isEmpty {
            var sum = 0.0
            for word in line.words {
                sum += word.centerY - slope * (word.centerX - middleX)
            }
            centers.append(sum / Double(line.words.count))
        }
        centers.sort()
        let half = halfChars * ch
        var rows = centers
        if isPredicted && pitch > 0 {
            for k in 1..<max(1, centers.count) {
                let gap = centers[k] - centers[k - 1]
                if gap > rowGapPitches * pitch {
                    let steps = Int((gap / pitch).rounded())
                    for step in 1..<max(1, steps) {
                        rows.append(centers[k - 1] + Double(step) * gap / Double(steps))
                    }
                }
            }
            let reach = abs(slope) * middleX + half
            var above = centers[0] - pitch
            while above > -reach {
                rows.append(above)
                above -= pitch
            }
            var below = centers[centers.count - 1] + pitch
            while below < Double(height) + reach {
                rows.append(below)
                below += pitch
            }
        }
        let x0 = max(0, Int(left.rounded(.down)))
        let x1 = min(width - 1, Int(right.rounded(.up)))
        guard x0 <= x1 else {
            return
        }
        mask.withUnsafeMutableBufferPointer { buffer in
            for row in rows {
                for x in x0...x1 {
                    let middle = row + slope * (Double(x) - middleX)
                    let y0 = max(0, Int((middle - half).rounded(.up)))
                    let y1 = min(height - 1, Int((middle + half).rounded(.down)))
                    if y0 > y1 {
                        continue
                    }
                    for y in y0...y1 {
                        buffer[y * width + x] = 1
                    }
                }
            }
        }
    }

    private static func featherWeight(_ protect: [UInt8], width: Int, height: Int, radius: Int) -> [Int32] {
        var a = protect.map { Int32($0) }
        let side = Int64(2 * radius + 1)
        let full = side * side * side * side
        a.withUnsafeMutableBufferPointer { buffer in
            let values = buffer.baseAddress!
            for (isHorizontal, isLast) in [(true, false), (false, false), (true, false), (false, true)] {
                let lineCount = isHorizontal ? height : width
                let length = isHorizontal ? width : height
                let stride = isHorizontal ? 1 : width
                _ = ReceiptParallel.forEachBand(lineCount) { firstLine, endLine in
                    var line = [Int32](repeating: 0, count: length)
                    for lineIndex in firstLine..<endLine {
                        let start = isHorizontal ? lineIndex * width : lineIndex
                        for k in 0..<length {
                            line[k] = values[start + k * stride]
                        }
                        var sum: Int64 = 0
                        for k in -radius...radius {
                            sum += Int64(line[min(length - 1, max(0, k))])
                        }
                        for k in 0..<length {
                            values[start + k * stride] = isLast ? Int32(min(1024, 2048 * sum / full)) : Int32(sum)
                            sum += Int64(line[min(length - 1, k + radius + 1)]) - Int64(line[max(0, k - radius)])
                        }
                    }
                    return 0
                }
            }
        }
        return a
    }
}
