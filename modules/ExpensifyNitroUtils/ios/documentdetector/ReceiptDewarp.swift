import Foundation
import UIKit

struct Dewarped {
    let image: ReceiptBitmap
    let text: TextMap?
    let rowSource: String
}

enum ReceiptDewarp {
    static let rowSourceText = "text"
    static let rowSourceGlyph = "glyph"

    private static let minTextBendLines = 0.12

    private static let textRowPadChars = 0.3

    private static let movedTextSteps = 3

    private static let analysisLongSide = 1400.0
    private static let thresholdOffset: Int32 = 12
    private static let boxHeightFactor = 1.35
    private static let pieceGlyphs = 8
    private static let dotPiece = 10
    private static let minDots = 12
    private static let maxSlope = 0.25
    private static let acrossShare = 0.12
    private static let downLines = 3.5
    private static let prior = 0.3

    private static let minFieldStepPx = 4
    private static let gaussianReachSigmas = 4.0

    private static let thresholdBlocksPerSide = 40
    private static let minThresholdBlockPx = 15
    private static let maxShiftLines = 1.0

    private static let gateP95Lines = 0.3
    private static let minAgreement = 0.5
    private static let minAlignmentGain = 0.0

    private static let minAlignmentGainWithoutText = 0.05
    private static let consensusTolerance = 0.08
    private static let alignmentStrips = 6
    private static let gateKeptShare = 0.85
    private static let minWords = 8

    private static let fieldSampleStep = 37

    private static let alignmentMarginShare = 0.05
    private static let alignmentBlurRows = 6
    private static let alignmentBlurSpread = 8.0

    private static let candidateMinHeight = 6
    private static let candidateMaxHeightDivisor = 15
    private static let candidateMinArea = 12
    private static let candidateMinFill = 0.15
    private static let candidateMaxAspect = 3
    private static let minCharacterCandidates = 20
    private static let defaultCharacterHeight = 30.0

    private static let edgeMarginShare = 0.02

    private static let glyphMinHeightShare = 0.35
    private static let glyphMaxHeightShare = 2.2
    private static let glyphMaxWidthShare = 4.0
    private static let glyphMinAreaShare = 0.04
    private static let glyphMinFill = 0.2
    private static let glyphMaxAspect = 1.5

    private static let minWordHeight = 4.0
    private static let defaultLineHeight = 20.0

    private static let neighborBackShare = 0.3
    private static let neighborReachShare = 1.0
    private static let minNeighborHeightRatio = 0.75
    private static let maxNeighborHeightRatio = 1.33
    private static let minNeighborOverlapShare = 0.6

    private static let maxChainGlyphs = 10000
    private static let maxChainDots = 2000

    private static let minPieceGlyphs = 3
    private static let minConsensusShare = 0.6

    private static let dotMinHeightShare = 0.06
    private static let dotMaxHeightShare = 0.4
    private static let dotMaxWidthShare = 0.8
    private static let dotMinAspect = 0.5
    private static let dotMinGapShare = 0.1
    private static let dotMaxGapShare = 1.0
    private static let dotMaxDriftShare = 0.25

    private static let dotGapTolerance = 0.35
    private static let minEvenGapShare = 0.8
    private static let minDotPiece = 6
    private static let dotMaxSpreadShare = 0.08

    private static let minWordLengthShare = 1.5

    private static let minLongSide = 1600

    private struct Word {
        let x: Double
        let y: Double
        let slope: Double
        let weight: Double
        let height: Double
    }

    private struct Detection {
        let words: [Word]
        let lineHeight: Double

        var isOnText = false
    }

    private struct Shift {
        let values: [Float]
        let width: Int
        let height: Int

        func at(_ x: Double, _ y: Double) -> Double {
            let cx = min(Double(width - 1), max(0, x))
            let cy = min(Double(height - 1), max(0, y))
            let x0 = Int(cx)
            let y0 = Int(cy)
            let x1 = min(x0 + 1, width - 1)
            let y1 = min(y0 + 1, height - 1)
            let fx = cx - Double(x0)
            let fy = cy - Double(y0)
            let top = Double(values[y0 * width + x0]) * (1 - fx) + Double(values[y0 * width + x1]) * fx
            let bottom = Double(values[y1 * width + x0]) * (1 - fx) + Double(values[y1 * width + x1]) * fx
            return top * (1 - fy) + bottom * fy
        }
    }

    static func dewarp(_ uiImage: UIImage, source: ReceiptBitmap, text: TextMap?) throws -> Dewarped? {
        let startedAt = CFAbsoluteTimeGetCurrent()
        let width = source.width
        let height = source.height
        guard max(width, height) >= minLongSide else {
            return nil
        }
        let scale = min(1, analysisLongSide / Double(max(width, height)))
        let analysisWidth = max(1, Int((Double(width) * scale).rounded()))
        let analysisHeight = max(1, Int((Double(height) * scale).rounded()))
        let analysisText = text.flatMap { $0.characterHeight > 0 ? $0.scaled(toWidth: analysisWidth, toHeight: analysisHeight) : nil }

        let bendBefore = analysisText.map(lineBend) ?? 0
        if analysisText != nil, bendBefore < minTextBendLines {
            NSLog("%@", "ReceiptDewarp declined: rows text, bend \(format(bendBefore)) lines in \(ReceiptClock.ms(since: startedAt))ms")
            return nil
        }
        let grey = try ReceiptBitmap(uiImage, width: analysisWidth, height: analysisHeight).luma()

        let first = detect(grey, width: analysisWidth, height: analysisHeight, onLinesOf: analysisText)
        let rowText = first.isOnText ? analysisText : nil
        let rowSource = first.isOnText ? rowSourceText : rowSourceGlyph
        guard first.words.count >= minWords else {
            NSLog("%@", "ReceiptDewarp declined: rows \(rowSource), \(first.words.count) row pieces in \(ReceiptClock.ms(since: startedAt))ms")
            return nil
        }
        let firstShift = fit(first, width: analysisWidth, height: analysisHeight)
        let magnitudes = firstShift.values.map { abs($0) }.sorted()
        let p95Lines = ReceiptMorph.percentile(magnitudes, 0.95) / first.lineHeight
        guard p95Lines >= gateP95Lines else {
            NSLog("%@", "ReceiptDewarp declined: rows \(rowSource), p95 shift \(format(p95Lines)) lines, \(first.words.count) pieces in \(ReceiptClock.ms(since: startedAt))ms")
            return nil
        }
        let ordered = first.words.sorted { $0.y * Double(analysisWidth) + $0.x < $1.y * Double(analysisWidth) + $1.x }
        let evenWords = ordered.enumerated().filter { $0.offset % 2 == 0 }.map(\.element)
        let oddWords = ordered.enumerated().filter { $0.offset % 2 == 1 }.map(\.element)
        var halves = [Shift?](repeating: nil, count: 2)
        halves.withUnsafeMutableBufferPointer { buffer in
            let base = buffer.baseAddress!
            DispatchQueue.concurrentPerform(iterations: 2) { half in
                base[half] = fit(Detection(words: half == 0 ? evenWords : oddWords, lineHeight: first.lineHeight), width: analysisWidth, height: analysisHeight)
            }
        }
        let evenShift = halves[0]!
        let oddShift = halves[1]!
        let agreement = fieldCorrelation(evenShift, oddShift)
        guard agreement >= minAgreement else {
            NSLog("%@", "ReceiptDewarp declined: rows \(rowSource), p95 shift \(format(p95Lines)) lines, halves agree \(format(agreement)), \(first.words.count) pieces in \(ReceiptClock.ms(since: startedAt))ms")
            return nil
        }
        let second = detect(remap(grey, width: analysisWidth, height: analysisHeight, shift: firstShift), width: analysisWidth, height: analysisHeight,
                            onLinesOf: rowText.map { moved($0, by: firstShift, scale: 1) }, isFilterForced: true)
        let secondShift = fit(second, width: analysisWidth, height: analysisHeight)
        let limit = maxShiftLines * first.lineHeight
        let total = compose(firstShift, secondShift, limit: limit)
        let straightGrey = remap(grey, width: analysisWidth, height: analysisHeight, shift: total)
        let check = detect(straightGrey, width: analysisWidth, height: analysisHeight, onLinesOf: rowText.map { moved($0, by: total, scale: 1) }, isFilterForced: true)
        let alignBefore = rowAlignment(grey, width: analysisWidth, height: analysisHeight)
        let alignAfter = rowAlignment(straightGrey, width: analysisWidth, height: analysisHeight)
        let alignmentGain = max(alignAfter.neighbors - alignBefore.neighbors, alignAfter.pairs - alignBefore.pairs)
        let bendAfter = analysisText.map { lineBend(moved($0, by: total, scale: 1)) }
        let isAligned = bendAfter.map { alignmentGain >= minAlignmentGain && $0 <= bendBefore } ?? (alignmentGain >= minAlignmentGainWithoutText)
        let isStraighter = Double(check.words.count) >= gateKeptShare * Double(first.words.count) && isAligned
        let bendStats = bendAfter.map { "bend \(format(bendBefore)) -> \(format($0)) lines, " } ?? ""
        let stats = "rows \(rowSource), p95 shift \(format(p95Lines)) lines, halves agree \(format(agreement)), alignment gain \(String(format: "%.3f", alignmentGain)), "
            + "\(bendStats)pieces \(first.words.count) -> \(check.words.count), line \(format(first.lineHeight))px"
        guard isStraighter else {
            NSLog("%@", "ReceiptDewarp declined: \(stats) in \(ReceiptClock.ms(since: startedAt))ms")
            return nil
        }
        let output = resample(source, shift: total, scale: scale)
        NSLog("%@", "ReceiptDewarp straightened \(width)x\(height): \(stats) in \(ReceiptClock.ms(since: startedAt))ms")
        return Dewarped(image: output, text: text.map { moved($0, by: total, scale: scale) }, rowSource: rowSource)
    }

    private static func moved(_ text: TextMap, by shift: Shift, scale: Double) -> TextMap {
        text.shifted { x, y in
            var target = y
            for _ in 0..<movedTextSteps {
                target = y - shift.at(x * scale, target * scale) / scale
            }
            return target - y
        }
    }

    private static func lineBend(_ text: TextMap) -> Double {
        let points = text.lines.filter { !$0.words.isEmpty }.map { line -> (xs: [Double], ys: [Double]) in
            var xs = [Double]()
            var ys = [Double]()
            for word in line.words {
                let c = word.corners
                xs += [(c[0] + c[6]) / 2, (c[2] + c[4]) / 2]
                ys += [(c[1] + c[7]) / 2, (c[3] + c[5]) / 2]
            }
            return (xs, ys)
        }
        guard !points.isEmpty, text.characterHeight > 0 else {
            return 0
        }
        let slopes = points.compactMap { line -> Double? in
            let mx = line.xs.reduce(0, +) / Double(line.xs.count)
            let my = line.ys.reduce(0, +) / Double(line.ys.count)
            var sxx = 0.0
            var sxy = 0.0
            for k in line.xs.indices {
                sxx += (line.xs[k] - mx) * (line.xs[k] - mx)
                sxy += (line.xs[k] - mx) * (line.ys[k] - my)
            }
            return sxx > 0 ? sxy / sxx : nil
        }
        let tilt = ReceiptMorph.interpolatedMedian(slopes)
        let deviations = points.map { line -> Double in
            let offset = line.xs.indices.reduce(0.0) { $0 + line.ys[$1] - tilt * line.xs[$1] } / Double(line.xs.count)
            return line.xs.indices.map { abs(line.ys[$0] - tilt * line.xs[$0] - offset) }.max() ?? 0
        }
        return ReceiptMorph.percentile(deviations.sorted(), 0.95) / text.characterHeight
    }

    private static func fieldCorrelation(_ a: Shift, _ b: Shift) -> Double {
        var sumA = 0.0
        var sumB = 0.0
        var n = 0
        for i in stride(from: 0, to: a.values.count, by: fieldSampleStep) {
            sumA += Double(a.values[i])
            sumB += Double(b.values[i])
            n += 1
        }
        let meanA = sumA / Double(n)
        let meanB = sumB / Double(n)
        var ab = 0.0
        var aa = 0.0
        var bb = 0.0
        for i in stride(from: 0, to: a.values.count, by: fieldSampleStep) {
            let da = Double(a.values[i]) - meanA
            let db = Double(b.values[i]) - meanB
            ab += da * db
            aa += da * da
            bb += db * db
        }
        return aa > 0 && bb > 0 ? ab / (aa * bb).squareRoot() : 0
    }

    private static func rowAlignment(_ grey: [Int32], width: Int, height: Int) -> (neighbors: Double, pairs: Double) {
        let ink = threshold(grey, width: width, height: height)
        let x0 = Int(alignmentMarginShare * Double(width))
        let x1 = Int((1 - alignmentMarginShare) * Double(width))
        let weights = (-alignmentBlurRows...alignmentBlurRows).map { exp(-Double($0 * $0) / alignmentBlurSpread) }
        let profiles: [[Double]] = (0..<alignmentStrips).map { k in
            let from = x0 + (x1 - x0) * k / alignmentStrips
            let to = x0 + (x1 - x0) * (k + 1) / alignmentStrips
            var raw = [Double](repeating: 0, count: height)
            for y in 0..<height {
                var count = 0
                for x in from..<to where ink[y * width + x] {
                    count += 1
                }
                raw[y] = Double(count)
            }
            return (0..<height).map { y in
                var sum = 0.0
                var weight = 0.0
                for d in -alignmentBlurRows...alignmentBlurRows where y + d >= 0 && y + d < height {
                    sum += raw[y + d] * weights[d + alignmentBlurRows]
                    weight += weights[d + alignmentBlurRows]
                }
                return sum / weight
            }
        }
        func correlation(_ a: [Double], _ b: [Double]) -> Double? {
            let meanA = a.reduce(0, +) / Double(a.count)
            let meanB = b.reduce(0, +) / Double(b.count)
            var ab = 0.0
            var aa = 0.0
            var bb = 0.0
            for y in 0..<height {
                ab += (a[y] - meanA) * (b[y] - meanB)
                aa += (a[y] - meanA) * (a[y] - meanA)
                bb += (b[y] - meanB) * (b[y] - meanB)
            }
            return aa > 0 && bb > 0 ? ab / (aa * bb).squareRoot() : nil
        }
        let neighbors = (0..<(alignmentStrips - 1)).compactMap { correlation(profiles[$0], profiles[$0 + 1]) }
        var pairs = [Double]()
        for i in 0..<alignmentStrips {
            for j in (i + 1)..<alignmentStrips {
                if let value = correlation(profiles[i], profiles[j]) {
                    pairs.append(value)
                }
            }
        }
        let average = { (values: [Double]) in values.isEmpty ? 0 : values.reduce(0, +) / Double(values.count) }
        return (average(neighbors), average(pairs))
    }

    private struct Shapes {
        let count: Int
        let minX: [Int]
        let minY: [Int]
        let maxX: [Int]
        let maxY: [Int]
        let area: [Int]
        let hs: [Int]
        let ws: [Int]
        let characterHeight: Double
        let margin: Double
    }

    private static func detect(_ grey: [Int32], width: Int, height: Int, onLinesOf text: TextMap? = nil, isFilterForced: Bool = false) -> Detection {
        let shapes = findShapes(grey, width: width, height: height)
        let ch = shapes.characterHeight
        let margin = shapes.margin
        let (hs, ws, minX, minY, maxX, maxY, area) = (shapes.hs, shapes.ws, shapes.minX, shapes.minY, shapes.maxX, shapes.maxY, shapes.area)
        let glyphs = (1..<max(1, shapes.count)).filter {
            let fill = Double(area[$0]) / Double(max(1, hs[$0] * ws[$0]))
            let h = Double(hs[$0])
            let w = Double(ws[$0])
            return h > glyphMinHeightShare * ch && h < glyphMaxHeightShare * ch && w < glyphMaxWidthShare * ch
                && Double(area[$0]) > glyphMinAreaShare * ch * ch && fill > glyphMinFill && w < glyphMaxAspect * h
                && Double(minX[$0]) > margin && Double(minY[$0]) > margin && Double(maxX[$0] + 1) < Double(width) - margin && Double(maxY[$0] + 1) < Double(height) - margin
        }
        var glyphWords = [Word]()
        chainGlyphs(glyphs, minX: minX, minY: minY, maxX: maxX, maxY: maxY, words: &glyphWords)
        var dotWords = [Word]()
        chainDots(count: shapes.count, hs: hs, ws: ws, minX: minX, minY: minY, maxX: maxX, width: width, ch: ch, margin: margin, words: &dotWords)
        let rows = { (words: [Word], isOnText: Bool) -> Detection in
            let kept = words.filter { $0.height >= minWordHeight }
            let lineHeight = kept.isEmpty ? defaultLineHeight : ReceiptMorph.percentile(kept.map(\.height).sorted(), 0.5)
            return Detection(words: kept, lineHeight: lineHeight, isOnText: isOnText)
        }
        if let text {
            let regions = textRegions(text)
            let onTextGlyphs = glyphWords.filter { word in regions.contains { $0.holds(word.x, word.y) } }
            if isFilterForced || onTextGlyphs.count >= minWords {
                return rows(onTextGlyphs + dotWords, true)
            }
        }
        return rows(glyphWords + dotWords, false)
    }

    private struct TextRegion {
        let corners: [Double]
        let pad: Double
        let minX: Double
        let maxX: Double
        let minY: Double
        let maxY: Double

        init(corners: [Double], pad: Double) {
            self.corners = corners
            self.pad = pad
            let xs = [corners[0], corners[2], corners[4], corners[6]]
            let ys = [corners[1], corners[3], corners[5], corners[7]]
            minX = xs.min()! - pad
            maxX = xs.max()! + pad
            minY = ys.min()! - pad
            maxY = ys.max()! + pad
        }

        func holds(_ x: Double, _ y: Double) -> Bool {
            guard x >= minX, x <= maxX, y >= minY, y <= maxY else {
                return false
            }
            var isInside = true
            var sign = 0.0
            var nearest = Double.infinity
            for k in 0..<4 {
                let (x0, y0) = (corners[k * 2], corners[k * 2 + 1])
                let (x1, y1) = (corners[(k * 2 + 2) % 8], corners[(k * 2 + 3) % 8])
                let cross = (x1 - x0) * (y - y0) - (y1 - y0) * (x - x0)
                if cross != 0 {
                    if sign != 0, (cross > 0) != (sign > 0) {
                        isInside = false
                    }
                    sign = cross
                }
                let length2 = (x1 - x0) * (x1 - x0) + (y1 - y0) * (y1 - y0)
                let t = length2 > 0 ? min(1, max(0, ((x - x0) * (x1 - x0) + (y - y0) * (y1 - y0)) / length2)) : 0
                nearest = min(nearest, hypot(x - (x0 + t * (x1 - x0)), y - (y0 + t * (y1 - y0))))
            }
            return isInside || nearest <= pad
        }
    }

    private static func textRegions(_ text: TextMap) -> [TextRegion] {
        let pad = textRowPadChars * text.characterHeight
        var regions = [TextRegion]()
        for line in text.lines {
            for (index, word) in line.words.enumerated() {
                regions.append(TextRegion(corners: word.corners, pad: pad))
                if index + 1 < line.words.count {
                    let a = word.corners
                    let b = line.words[index + 1].corners
                    regions.append(TextRegion(corners: [a[2], a[3], b[0], b[1], b[6], b[7], a[4], a[5]], pad: pad))
                }
            }
        }
        return regions
    }

    private static func findShapes(_ grey: [Int32], width: Int, height: Int) -> Shapes {
        let ink = threshold(grey, width: width, height: height)
        var labels = [Int32](repeating: 0, count: width * height)
        let count = label(ink, labels: &labels, width: width, height: height)
        var minX = [Int](repeating: Int.max, count: count)
        var minY = [Int](repeating: Int.max, count: count)
        var maxX = [Int](repeating: -1, count: count)
        var maxY = [Int](repeating: -1, count: count)
        var area = [Int](repeating: 0, count: count)
        labels.withUnsafeBufferPointer { buffer in
            for y in 0..<height {
                for x in 0..<width {
                    let l = Int(buffer[y * width + x])
                    if l == 0 {
                        continue
                    }
                    if x < minX[l] { minX[l] = x }
                    if x > maxX[l] { maxX[l] = x }
                    if y < minY[l] { minY[l] = y }
                    if y > maxY[l] { maxY[l] = y }
                    area[l] += 1
                }
            }
        }
        let hs = (0..<count).map { maxY[$0] < 0 ? 0 : maxY[$0] - minY[$0] + 1 }
        let ws = (0..<count).map { maxX[$0] < 0 ? 0 : maxX[$0] - minX[$0] + 1 }

        let candidates = (1..<max(1, count)).filter {
            let fill = Double(area[$0]) / Double(max(1, hs[$0] * ws[$0]))
            return hs[$0] > candidateMinHeight && hs[$0] < height / candidateMaxHeightDivisor && ws[$0] < height / candidateMaxHeightDivisor
                && area[$0] > candidateMinArea && fill > candidateMinFill && ws[$0] < candidateMaxAspect * hs[$0]
        }.sorted { hs[$0] < hs[$1] }
        var charHeight = defaultCharacterHeight
        if candidates.count > minCharacterCandidates {
            let totalArea = candidates.reduce(0) { $0 + area[$1] }
            var running = 0
            for c in candidates {
                running += area[c]
                if running * 2 >= totalArea {
                    charHeight = Double(hs[c])
                    break
                }
            }
        }
        return Shapes(count: count, minX: minX, minY: minY, maxX: maxX, maxY: maxY, area: area, hs: hs, ws: ws, characterHeight: charHeight,
                      margin: edgeMarginShare * Double(min(width, height)))
    }

    private static func threshold(_ grey: [Int32], width: Int, height: Int) -> [Bool] {
        let block = max(minThresholdBlockPx, (min(width, height) / thresholdBlocksPerSide) | 1)
        let half = block / 2
        let stride = width + 1
        var integral = [Int64](repeating: 0, count: (width + 1) * (height + 1))
        grey.withUnsafeBufferPointer { greyBuffer in
            integral.withUnsafeMutableBufferPointer { integralBuffer in
                for y in 0..<height {
                    var rowSum: Int64 = 0
                    for x in 0..<width {
                        rowSum += Int64(greyBuffer[y * width + x])
                        integralBuffer[(y + 1) * stride + x + 1] = integralBuffer[y * stride + x + 1] + rowSum
                    }
                }
            }
        }
        var ink = [Bool](repeating: false, count: width * height)
        grey.withUnsafeBufferPointer { greyBuffer in
            integral.withUnsafeBufferPointer { integralBuffer in
                ink.withUnsafeMutableBufferPointer { inkBuffer in
                    let greyValues = greyBuffer.baseAddress!
                    let sums = integralBuffer.baseAddress!
                    let out = inkBuffer.baseAddress!
                    _ = ReceiptParallel.forEachBand(height) { firstRow, endRow in
                        for y in firstRow..<endRow {
                            let y0 = max(0, y - half)
                            let y1 = min(height, y + half + 1)
                            for x in 0..<width {
                                let x0 = max(0, x - half)
                                let x1 = min(width, x + half + 1)
                                let sum = sums[y1 * stride + x1] - sums[y0 * stride + x1] - sums[y1 * stride + x0] + sums[y0 * stride + x0]
                                let mean = Double(sum) / Double((x1 - x0) * (y1 - y0))
                                out[y * width + x] = Double(greyValues[y * width + x]) < mean - Double(thresholdOffset)
                            }
                        }
                        return 0
                    }
                }
            }
        }
        return ink
    }

    private static func label(_ ink: [Bool], labels: inout [Int32], width: Int, height: Int) -> Int {
        var parent = [Int32](repeating: 0, count: 1024)
        var next: Int32 = 1
        func find(_ a: Int32) -> Int32 {
            var root = a
            while parent[Int(root)] != root {
                root = parent[Int(root)]
            }
            var c = a
            while parent[Int(c)] != root {
                let n = parent[Int(c)]
                parent[Int(c)] = root
                c = n
            }
            return root
        }
        func union(_ a: Int32, _ b: Int32) {
            let ra = find(a)
            let rb = find(b)
            if ra != rb {
                if ra < rb {
                    parent[Int(rb)] = ra
                } else {
                    parent[Int(ra)] = rb
                }
            }
        }
        for y in 0..<height {
            for x in 0..<width {
                let i = y * width + x
                if !ink[i] {
                    continue
                }
                var l: Int32 = 0
                func merge(_ n: Int32) {
                    if n == 0 {
                        return
                    }
                    if l == 0 {
                        l = n
                    } else {
                        union(l, n)
                    }
                }
                merge(x > 0 ? labels[i - 1] : 0)
                merge(y > 0 && x > 0 ? labels[i - width - 1] : 0)
                merge(y > 0 ? labels[i - width] : 0)
                merge(y > 0 && x < width - 1 ? labels[i - width + 1] : 0)
                if l == 0 {
                    if Int(next) >= parent.count {
                        parent.append(contentsOf: [Int32](repeating: 0, count: parent.count))
                    }
                    parent[Int(next)] = next
                    l = next
                    next += 1
                }
                labels[i] = l
            }
        }
        var remap = [Int32](repeating: 0, count: Int(next))
        var count: Int32 = 1
        if next > 1 {
            for l in 1..<next where find(l) == l {
                remap[Int(l)] = count
                count += 1
            }
            for l in 1..<next {
                remap[Int(l)] = remap[Int(find(l))]
            }
        }
        labels.withUnsafeMutableBufferPointer { buffer in
            for i in 0..<buffer.count where buffer[i] != 0 {
                buffer[i] = remap[Int(buffer[i])]
            }
        }
        return Int(count)
    }

    private static func chainGlyphs(_ glyphs: [Int], minX: [Int], minY: [Int], maxX: [Int], maxY: [Int], words: inout [Word]) {
        let n = glyphs.count
        guard n > 0 else {
            return
        }
        let l = glyphs.map { Double(minX[$0]) }
        let r = glyphs.map { Double(maxX[$0]) + 1 }
        let t = glyphs.map { Double(minY[$0]) }
        let b = glyphs.map { Double(maxY[$0]) + 1 }
        let h = (0..<n).map { b[$0] - t[$0] }
        let order = (0..<n).sorted { l[$0] < l[$1] }
        let sortedL = order.map { l[$0] }
        var right = [Int](repeating: -1, count: n)
        var gap = [Double](repeating: .infinity, count: n)
        for i in 0..<n {
            var k = lowerBound(sortedL, r[i] - neighborBackShare * h[i])
            let end = lowerBound(sortedL, r[i] + neighborReachShare * h[i])
            while k < end {
                let j = order[k]
                k += 1
                if j == i {
                    continue
                }
                let ratio = h[j] / h[i]
                if ratio <= minNeighborHeightRatio || ratio >= maxNeighborHeightRatio {
                    continue
                }
                let overlap = min(b[i], b[j]) - max(t[i], t[j])
                if overlap < minNeighborOverlapShare * min(h[i], h[j]) {
                    continue
                }
                let g = l[j] - r[i]
                if g < gap[i] {
                    gap[i] = g
                    right[i] = j
                }
            }
        }
        var left = [Int](repeating: -1, count: n)
        var leftGap = [Double](repeating: .infinity, count: n)
        for i in 0..<n {
            let j = right[i]
            if j < 0 {
                continue
            }
            if gap[i] < leftGap[j] {
                if left[j] >= 0 {
                    right[left[j]] = -1
                }
                left[j] = i
                leftGap[j] = gap[i]
            } else {
                right[i] = -1
            }
        }
        let cx = (0..<n).map { (l[$0] + r[$0]) / 2 }
        let cy = (0..<n).map { (t[$0] + b[$0]) / 2 }
        for start in 0..<n where left[start] < 0 && right[start] >= 0 {
            var chain = [Int]()
            var c = start
            while c >= 0 && chain.count < maxChainGlyphs {
                chain.append(c)
                c = right[c]
            }
            var k = 0
            while k < chain.count {
                let g = Array(chain[k..<min(chain.count, k + pieceGlyphs)])
                k += pieceGlyphs
                if g.count < minPieceGlyphs {
                    continue
                }
                guard let s = consensusSlope(g, cx: cx, t: t, b: b, h: h), abs(s) <= maxSlope else {
                    continue
                }
                let boxHeight = boxHeightFactor * ReceiptMorph.interpolatedMedian(g.map { h[$0] })
                let xm = g.reduce(0.0) { $0 + cx[$1] } / Double(g.count)
                let ym = ReceiptMorph.interpolatedMedian(g.map { cy[$0] - s * (cx[$0] - xm) })
                addWord(&words, x0: g.map { l[$0] }.min()!, x1: g.map { r[$0] }.max()!, xm: xm, ym: ym, slope: s, boxHeight: boxHeight)
            }
        }
    }

    private static func consensusSlope(_ g: [Int], cx: [Double], t: [Double], b: [Double], h: [Double]) -> Double? {
        let tolerance = consensusTolerance * ReceiptMorph.interpolatedMedian(g.map { h[$0] })
        var bestCount = 0
        var bestResidual = Double.greatestFiniteMagnitude
        var bestInliers = [Int]()
        var bestEdge = b
        for edge in [b, t] {
            for i in 0..<g.count {
                for j in (i + 1)..<max(i + 1, g.count) {
                    let dx = cx[g[j]] - cx[g[i]]
                    if abs(dx) < 1 {
                        continue
                    }
                    let slope = (edge[g[j]] - edge[g[i]]) / dx
                    var inliers = [Int]()
                    var residual = 0.0
                    for m in g {
                        let offset = abs(edge[m] - (edge[g[i]] + slope * (cx[m] - cx[g[i]])))
                        if offset < tolerance {
                            inliers.append(m)
                            residual += offset
                        }
                    }
                    if inliers.count > bestCount || (inliers.count == bestCount && residual < bestResidual) {
                        bestCount = inliers.count
                        bestResidual = residual
                        bestInliers = inliers
                        bestEdge = edge
                    }
                }
            }
        }
        if bestCount < minPieceGlyphs || Double(bestCount) < minConsensusShare * Double(g.count) {
            return nil
        }
        let xs = bestInliers.map { cx[$0] }
        let ys = bestInliers.map { bestEdge[$0] }
        let mx = xs.reduce(0, +) / Double(xs.count)
        let my = ys.reduce(0, +) / Double(ys.count)
        var sxx = 0.0
        var sxy = 0.0
        for k in 0..<xs.count {
            sxx += (xs[k] - mx) * (xs[k] - mx)
            sxy += (xs[k] - mx) * (ys[k] - my)
        }
        return sxx > 0 ? sxy / sxx : nil
    }

    private static func chainDots(count: Int, hs: [Int], ws: [Int], minX: [Int], minY: [Int], maxX: [Int], width: Int, ch: Double, margin: Double, words: inout [Word]) {
        let marks = (1..<max(1, count)).filter {
            let h = Double(hs[$0])
            let w = Double(ws[$0])
            return h > dotMinHeightShare * ch && h < dotMaxHeightShare * ch && w < dotMaxWidthShare * ch && w > dotMinAspect * h
                && Double(minX[$0]) > margin && Double(maxX[$0] + 1) < Double(width) - margin
        }.sorted { Double(minX[$0]) + Double(ws[$0]) / 2 < Double(minX[$1]) + Double(ws[$1]) / 2 }
        let n = marks.count
        guard n > 0 else {
            return
        }
        let dx = marks.map { Double(minX[$0]) + Double(ws[$0]) / 2 }
        let dy = marks.map { Double(minY[$0]) + Double(hs[$0]) / 2 }
        var next = [Int](repeating: -1, count: n)
        for a in 0..<n {
            var k = lowerBound(dx, dx[a] + dotMinGapShare * ch)
            let end = lowerBound(dx, dx[a] + dotMaxGapShare * ch)
            var best = -1
            while k < end {
                if abs(dy[k] - dy[a]) < dotMaxDriftShare * ch && (best < 0 || dx[k] < dx[best]) {
                    best = k
                }
                k += 1
            }
            next[a] = best
        }
        var hasPrevious = [Bool](repeating: false, count: n)
        for a in 0..<n where next[a] >= 0 {
            hasPrevious[next[a]] = true
        }
        for start in 0..<n where !hasPrevious[start] && next[start] >= 0 {
            var chain = [Int]()
            var c = start
            while c >= 0 && chain.count < maxChainDots {
                chain.append(c)
                c = next[c]
            }
            if chain.count < minDots {
                continue
            }
            let gaps = (1..<chain.count).map { dx[chain[$0]] - dx[chain[$0 - 1]] }
            let typicalGap = ReceiptMorph.interpolatedMedian(gaps)
            if Double(gaps.filter { abs($0 - typicalGap) < dotGapTolerance * typicalGap }.count) < minEvenGapShare * Double(gaps.count) {
                continue
            }
            var k = 0
            while k < chain.count {
                let g = Array(chain[k..<min(chain.count, k + dotPiece)])
                k += dotPiece
                if g.count < minDotPiece {
                    continue
                }
                guard let s = theilSen(g.map { dx[$0] }, g.map { dy[$0] }), abs(s) <= maxSlope else {
                    continue
                }
                let xm = g.reduce(0.0) { $0 + dx[$1] } / Double(g.count)
                let ym = ReceiptMorph.interpolatedMedian(g.map { dy[$0] - s * (dx[$0] - xm) })
                if ReceiptMorph.interpolatedMedian(g.map { abs(dy[$0] - (ym + s * (dx[$0] - xm))) }) > dotMaxSpreadShare * ch {
                    continue
                }
                addWord(&words, x0: g.map { dx[$0] }.min()!, x1: g.map { dx[$0] }.max()!, xm: xm, ym: ym, slope: s, boxHeight: boxHeightFactor * ch)
            }
        }
    }

    private static func addWord(_ words: inout [Word], x0: Double, x1: Double, xm: Double, ym: Double, slope: Double, boxHeight: Double) {
        let length = hypot(x1 - x0, slope * (x1 - x0))
        if length < minWordLengthShare * boxHeight || x1 - x0 < 1 {
            return
        }
        let centerX = (x0 + x1) / 2
        words.append(Word(x: centerX, y: ym + slope * (centerX - xm), slope: slope, weight: length / boxHeight, height: boxHeight))
    }

    private static func fit(_ detection: Detection, width: Int, height: Int) -> Shift {
        let lh = detection.lineHeight
        let step = max(minFieldStepPx, Int(lh / 2))
        let gridWidth = width / step + 2
        let gridHeight = height / step + 2
        var num = [Double](repeating: 0, count: gridWidth * gridHeight)
        var den = [Double](repeating: prior, count: gridWidth * gridHeight)
        let sx = acrossShare * Double(width)
        let sy = downLines * lh
        for word in detection.words {
            let rowFrom = max(0, Int(floor((word.y - gaussianReachSigmas * sy) / Double(step))))
            let rowTo = min(gridHeight - 1, Int((word.y + gaussianReachSigmas * sy) / Double(step)) + 1)
            if rowFrom > rowTo {
                continue
            }
            for gy in rowFrom...rowTo {
                let dy = (Double(gy * step) - word.y) / sy
                for gx in 0..<gridWidth {
                    let dxs = (Double(gx * step) - word.x) / sx
                    let k = word.weight * exp(-dxs * dxs / 2 - dy * dy / 2)
                    num[gy * gridWidth + gx] += k * word.slope
                    den[gy * gridWidth + gx] += k
                }
            }
        }
        let center = min(gridWidth - 1, max(0, Int(((Double(width) / 2) / Double(step)).rounded())))
        var grid = [Double](repeating: 0, count: gridWidth * gridHeight)
        let limit = maxShiftLines * lh
        for gy in 0..<gridHeight {
            let row = gy * gridWidth
            if center + 1 < gridWidth {
                for gx in (center + 1)..<gridWidth {
                    grid[row + gx] = grid[row + gx - 1] + (num[row + gx - 1] / den[row + gx - 1] + num[row + gx] / den[row + gx]) / 2 * Double(step)
                }
            }
            var gx = center - 1
            while gx >= 0 {
                grid[row + gx] = grid[row + gx + 1] - (num[row + gx + 1] / den[row + gx + 1] + num[row + gx] / den[row + gx]) / 2 * Double(step)
                gx -= 1
            }
            for gx in 0..<gridWidth {
                grid[row + gx] = min(limit, max(-limit, grid[row + gx]))
            }
        }
        var values = [Float](repeating: 0, count: width * height)
        values.withUnsafeMutableBufferPointer { buffer in
            let out = buffer.baseAddress!
            grid.withUnsafeBufferPointer { gridBuffer in
                let cells = gridBuffer.baseAddress!
                _ = ReceiptParallel.forEachBand(height) { firstRow, endRow in
                    for y in firstRow..<endRow {
                        let fy = Double(y) / Double(step)
                        let y0 = Int(fy)
                        let ty = fy - Double(y0)
                        for x in 0..<width {
                            let fx = Double(x) / Double(step)
                            let x0 = Int(fx)
                            let tx = fx - Double(x0)
                            let a = cells[y0 * gridWidth + x0]
                            let b = cells[y0 * gridWidth + x0 + 1]
                            let c = cells[(y0 + 1) * gridWidth + x0]
                            let d = cells[(y0 + 1) * gridWidth + x0 + 1]
                            out[y * width + x] = Float((a * (1 - tx) + b * tx) * (1 - ty) + (c * (1 - tx) + d * tx) * ty)
                        }
                    }
                    return 0
                }
            }
        }
        return Shift(values: values, width: width, height: height)
    }

    private static func compose(_ first: Shift, _ second: Shift, limit: Double) -> Shift {
        var values = [Float](repeating: 0, count: first.values.count)
        for y in 0..<first.height {
            for x in 0..<first.width {
                let s2 = second.values[y * first.width + x]
                let sum = Double(s2) + first.at(Double(x), Double(y) + Double(s2))
                values[y * first.width + x] = Float(min(limit, max(-limit, sum)))
            }
        }
        return Shift(values: values, width: first.width, height: first.height)
    }

    private static func remap(_ grey: [Int32], width: Int, height: Int, shift: Shift) -> [Int32] {
        var output = [Int32](repeating: 0, count: grey.count)
        for y in 0..<height {
            for x in 0..<width {
                let sy = min(Float(height - 1), max(0, Float(y) + shift.values[y * width + x]))
                let y0 = Int(sy)
                let y1 = min(y0 + 1, height - 1)
                let f = sy - Float(y0)
                output[y * width + x] = Int32((Float(grey[y0 * width + x]) * (1 - f) + Float(grey[y1 * width + x]) * f).rounded())
            }
        }
        return output
    }

    private static func resample(_ source: ReceiptBitmap, shift: Shift, scale: Double) -> ReceiptBitmap {
        let width = source.width
        let height = source.height
        var output = [UInt8](repeating: 255, count: source.pixels.count)
        source.pixels.withUnsafeBufferPointer { sourceBuffer in
            output.withUnsafeMutableBufferPointer { outputBuffer in
                let src = sourceBuffer.baseAddress!
                let out = outputBuffer.baseAddress!
                _ = ReceiptParallel.forEachBand(height) { firstRow, endRow in
                    for y in firstRow..<endRow {
                        for x in 0..<width {
                            let d = shift.at(Double(x) * scale, Double(y) * scale) / scale
                            let sy = min(Double(height - 1), max(0, Double(y) + d))
                            let y0 = Int(sy)
                            let y1 = min(y0 + 1, height - 1)
                            let f = sy - Double(y0)
                            let top = (y0 * width + x) * 4
                            let bottom = (y1 * width + x) * 4
                            let offset = (y * width + x) * 4
                            for channel in 0..<3 {
                                out[offset + channel] = UInt8((Double(src[top + channel]) * (1 - f) + Double(src[bottom + channel]) * f).rounded())
                            }
                        }
                    }
                    return 0
                }
            }
        }
        return ReceiptBitmap(width: width, height: height, colorSpace: source.colorSpace, pixels: output)
    }

    private static func theilSen(_ xs: [Double], _ ys: [Double]) -> Double? {
        var slopes = [Double]()
        for i in 0..<xs.count {
            for j in (i + 1)..<max(i + 1, xs.count) {
                let dx = xs[j] - xs[i]
                if dx > 0 {
                    slopes.append((ys[j] - ys[i]) / dx)
                } else if dx < 0 {
                    slopes.append((ys[i] - ys[j]) / -dx)
                }
            }
        }
        return slopes.isEmpty ? nil : ReceiptMorph.interpolatedMedian(slopes)
    }

    private static func lowerBound(_ sorted: [Double], _ value: Double) -> Int {
        var low = 0
        var high = sorted.count
        while low < high {
            let mid = (low + high) / 2
            if sorted[mid] < value {
                low = mid + 1
            } else {
                high = mid
            }
        }
        return low
    }

    private static func format(_ value: Double) -> String {
        String(format: "%.2f", value)
    }
}
