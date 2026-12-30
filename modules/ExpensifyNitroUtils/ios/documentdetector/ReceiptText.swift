import CoreGraphics
import Foundation
import Vision

struct TextWord {
    let corners: [Double]

    var height: Double {
        (hypot(corners[6] - corners[0], corners[7] - corners[1]) + hypot(corners[4] - corners[2], corners[5] - corners[3])) / 2
    }

    var centerX: Double {
        (corners[0] + corners[2] + corners[4] + corners[6]) / 4
    }

    var centerY: Double {
        (corners[1] + corners[3] + corners[5] + corners[7]) / 4
    }
}

struct TextLine {
    let words: [TextWord]
}

struct TextMap {
    let width: Int
    let height: Int

    let lines: [TextLine]
    let durationMs: Int

    let characterHeight: Double

    let linePitch: Double

    init(width: Int, height: Int, lines: [TextLine], durationMs: Int) {
        self.width = width
        self.height = height
        self.lines = lines
        self.durationMs = durationMs
        characterHeight = ReceiptMorph.median(lines.flatMap { $0.words.map(\.height) })
        linePitch = Self.findLinePitch(lines, characterHeight: characterHeight)
    }

    func scaled(toWidth: Int, toHeight: Int) -> TextMap {
        let scaleX = Double(toWidth) / Double(width)
        let scaleY = Double(toHeight) / Double(height)
        let moved = lines.map { line in
            TextLine(words: line.words.map { word in
                TextWord(corners: word.corners.enumerated().map { index, value in value * (index % 2 == 0 ? scaleX : scaleY) })
            })
        }
        return TextMap(width: toWidth, height: toHeight, lines: moved, durationMs: durationMs)
    }

    func shifted(_ shiftAt: (_ x: Double, _ y: Double) -> Double) -> TextMap {
        let moved = lines.map { line in
            TextLine(words: line.words.map { word in
                var corners = word.corners
                for corner in 0..<4 {
                    corners[corner * 2 + 1] += shiftAt(corners[corner * 2], corners[corner * 2 + 1])
                }
                return TextWord(corners: corners)
            })
        }
        return TextMap(width: width, height: height, lines: moved, durationMs: durationMs)
    }

    private static func findLinePitch(_ lines: [TextLine], characterHeight: Double) -> Double {
        let spans = lines.filter { !$0.words.isEmpty }.map { line -> (left: Double, right: Double, centerY: Double) in
            let xs = line.words.flatMap { [$0.corners[0], $0.corners[2], $0.corners[4], $0.corners[6]] }
            let centerY = line.words.reduce(0) { $0 + $1.centerY } / Double(line.words.count)
            return (xs.min() ?? 0, xs.max() ?? 0, centerY)
        }
        var gaps: [Double] = []
        for upper in spans {
            var nearest = Double.infinity
            for lower in spans {
                let gap = lower.centerY - upper.centerY
                if gap > 0.5 * characterHeight, min(upper.right, lower.right) - max(upper.left, lower.left) > 0, gap < nearest {
                    nearest = gap
                }
            }
            if nearest.isFinite {
                gaps.append(nearest)
            }
        }
        return ReceiptMorph.median(gaps)
    }
}

enum ReceiptText {
    static let analysisLongSide = 1600.0

    static let minTextLines = 8

    // Vision sometimes reads two printed rows as one line (a label with its price on the row below), with every word box
    // spanning both rows; such a line would pull the dewarp's rows together. The words of a line taller than this many
    // character heights are trimmed to their ink rows (split first where a band of paper crosses one) and regrouped
    // into rows. Big print (the total) has ink over its whole height and stays as it is.
    static let tallLineHeights = 1.4

    static let inkRowShare = 0.3

    static let inkGapShare = 0.1

    // A word is trimmed only when its ink rows cover less than this share of its box; the trimmed box keeps this share
    // of the ink height as a margin on each side (Vision's boxes have about that much).
    static let trimInkShare = 0.7
    static let trimMarginShare = 0.15

    static let rowSplitHeights = 0.5

    static func find(_ source: ReceiptBitmap) -> TextMap? {
        let startedAt = CFAbsoluteTimeGetCurrent()
        let scale = min(1, analysisLongSide / Double(max(source.width, source.height)))
        let width = max(1, Int((Double(source.width) * scale).rounded()))
        let height = max(1, Int((Double(source.height) * scale).rounded()))
        guard let (image, grey) = makeImage(source, width: width, height: height) else {
            return nil
        }
        let request = VNRecognizeTextRequest()
        request.recognitionLevel = .accurate
        request.usesLanguageCorrection = false
        do {
            try VNImageRequestHandler(cgImage: image, options: [:]).perform([request])
        } catch {
            NSLog("%@", "ReceiptText failed (\(type(of: error))): \(error.localizedDescription)")
            return nil
        }
        var lines: [TextLine] = []
        for observation in request.results ?? [] {
            guard let candidate = observation.topCandidates(1).first else {
                continue
            }
            let words = wordRanges(candidate.string).compactMap { range -> TextWord? in
                guard let box = try? candidate.boundingBox(for: range) else {
                    return nil
                }
                // Vision's corners are normalized with the origin at the bottom-left.
                let corners = [box.topLeft, box.topRight, box.bottomRight, box.bottomLeft].flatMap { point in
                    [Double(point.x) * Double(width), (1 - Double(point.y)) * Double(height)]
                }
                return TextWord(corners: corners)
            }
            if !words.isEmpty {
                lines.append(TextLine(words: words.sorted { $0.centerX < $1.centerX }))
            }
        }
        lines = splitMergedLines(lines, grey: grey, width: width, height: height)
        lines.sort { lineCenterY($0) < lineCenterY($1) }
        let map = TextMap(width: width, height: height, lines: lines, durationMs: 0).scaled(toWidth: source.width, toHeight: source.height)
        return TextMap(width: map.width, height: map.height, lines: map.lines, durationMs: ReceiptClock.ms(since: startedAt))
    }

    private static func lineCenterY(_ line: TextLine) -> Double {
        line.words.reduce(0) { $0 + $1.centerY } / Double(line.words.count)
    }

    private static func wordRanges(_ string: String) -> [Range<String.Index>] {
        var ranges: [Range<String.Index>] = []
        var wordStart: String.Index?
        for index in string.indices {
            if string[index].isWhitespace {
                if let start = wordStart {
                    ranges.append(start..<index)
                    wordStart = nil
                }
            } else if wordStart == nil {
                wordStart = index
            }
        }
        if let start = wordStart {
            ranges.append(start..<string.endIndex)
        }
        return ranges
    }

    private static func splitMergedLines(_ lines: [TextLine], grey: [UInt8], width: Int, height: Int) -> [TextLine] {
        let characterHeight = ReceiptMorph.median(lines.flatMap { $0.words.map(\.height) })
        var output: [TextLine] = []
        for line in lines {
            guard ReceiptMorph.median(line.words.map(\.height)) > tallLineHeights * characterHeight else {
                output.append(line)
                continue
            }
            var pieces: [TextWord] = []
            for word in line.words {
                guard let rows = inkRows(word, grey: grey, width: width, height: height) else {
                    pieces.append(word)
                    continue
                }
                if let gap = findInkGap(rows) {
                    pieces.append(trim(cut(word, from: 0, to: Double(gap) / Double(rows.count)), rows: Array(rows[..<gap])))
                    pieces.append(trim(cut(word, from: Double(gap + 1) / Double(rows.count), to: 1), rows: Array(rows[(gap + 1)...])))
                } else {
                    pieces.append(trim(word, rows: rows))
                }
            }
            pieces.sort { $0.centerY < $1.centerY }
            let gapLimit = rowSplitHeights * ReceiptMorph.median(pieces.map(\.height))
            var row: [TextWord] = []
            for piece in pieces {
                if let last = row.last, piece.centerY - last.centerY > gapLimit {
                    output.append(TextLine(words: row.sorted { $0.centerX < $1.centerX }))
                    row = []
                }
                row.append(piece)
            }
            if !row.isEmpty {
                output.append(TextLine(words: row.sorted { $0.centerX < $1.centerX }))
            }
        }
        return output
    }

    private static func cut(_ word: TextWord, from: Double, to: Double) -> TextWord {
        let c = word.corners
        let point = { (top: Int, bottom: Int, share: Double) -> [Double] in
            [c[top] + (c[bottom] - c[top]) * share, c[top + 1] + (c[bottom + 1] - c[top + 1]) * share]
        }
        return TextWord(corners: point(0, 6, from) + point(2, 4, from) + point(2, 4, to) + point(0, 6, to))
    }

    private static func trim(_ word: TextWord, rows: [Double]) -> TextWord {
        guard let fullest = rows.max(), fullest > 0,
              let first = rows.firstIndex(where: { $0 >= inkRowShare * fullest }),
              let last = rows.lastIndex(where: { $0 >= inkRowShare * fullest })
        else {
            return word
        }
        let inkRows = Double(last - first + 1)
        guard inkRows < trimInkShare * Double(rows.count) else {
            return word
        }
        let margin = trimMarginShare * inkRows
        let count = Double(rows.count)
        return cut(word, from: max(0, (Double(first) - margin) / count), to: min(1, (Double(last + 1) + margin) / count))
    }

    private static func inkRows(_ word: TextWord, grey: [UInt8], width: Int, height: Int) -> [Double]? {
        let xs = [word.corners[0], word.corners[2], word.corners[4], word.corners[6]]
        let ys = [word.corners[1], word.corners[3], word.corners[5], word.corners[7]]
        let left = max(0, Int(xs.min()!)), right = min(width - 1, Int(xs.max()!))
        let top = max(0, Int(ys.min()!)), bottom = min(height - 1, Int(ys.max()!))
        guard right - left >= 2, bottom - top >= 4 else {
            return nil
        }
        var histogram = [Int](repeating: 0, count: 256)
        for y in top...bottom {
            for x in left...right {
                histogram[Int(grey[y * width + x])] += 1
            }
        }
        let count = (bottom - top + 1) * (right - left + 1)
        let level = { (share: Double) -> Int in
            var seen = 0
            for value in 0..<256 {
                seen += histogram[value]
                if Double(seen) >= share * Double(count) {
                    return value
                }
            }
            return 255
        }
        let threshold = UInt8((level(0.02) + level(0.9)) / 2)
        var rows = [Double](repeating: 0, count: bottom - top + 1)
        for y in top...bottom {
            var dark = 0
            for x in left...right where grey[y * width + x] < threshold {
                dark += 1
            }
            rows[y - top] = Double(dark)
        }
        return rows.indices.map { index in
            let window = rows[max(0, index - 1)...min(rows.count - 1, index + 1)]
            return window.reduce(0, +) / Double(window.count)
        }
    }

    private static func findInkGap(_ rows: [Double]) -> Int? {
        guard let fullest = rows.max(), fullest > 0 else {
            return nil
        }
        let first = rows.count / 4
        let last = rows.count * 3 / 4
        guard let gap = (first...last).min(by: { rows[$0] < rows[$1] }), rows[gap] <= inkGapShare * fullest,
              rows[..<gap].contains(where: { $0 >= inkRowShare * fullest }), rows[(gap + 1)...].contains(where: { $0 >= inkRowShare * fullest })
        else {
            return nil
        }
        return gap
    }

    private static func makeImage(_ source: ReceiptBitmap, width: Int, height: Int) -> (CGImage, [UInt8])? {
        let bytesPerRow = source.width * ReceiptBitmap.bytesPerPixel
        guard let provider = CGDataProvider(data: Data(source.pixels) as CFData),
              let full = CGImage(width: source.width, height: source.height, bitsPerComponent: 8, bitsPerPixel: 32, bytesPerRow: bytesPerRow, space: source.colorSpace,
                                 bitmapInfo: CGBitmapInfo(rawValue: CGImageAlphaInfo.noneSkipLast.rawValue), provider: provider, decode: nil, shouldInterpolate: true, intent: .defaultIntent)
        else {
            return nil
        }
        var pixels = [UInt8](repeating: 0, count: width * height * ReceiptBitmap.bytesPerPixel)
        let image = pixels.withUnsafeMutableBytes { buffer -> CGImage? in
            guard let context = CGContext(data: buffer.baseAddress, width: width, height: height, bitsPerComponent: 8, bytesPerRow: width * ReceiptBitmap.bytesPerPixel, space: source.colorSpace,
                                          bitmapInfo: CGImageAlphaInfo.noneSkipLast.rawValue)
            else {
                return nil
            }
            context.interpolationQuality = .medium
            context.draw(full, in: CGRect(x: 0, y: 0, width: width, height: height))
            return context.makeImage()
        }
        guard let image else {
            return nil
        }
        var grey = [UInt8](repeating: 0, count: width * height)
        for index in 0..<(width * height) {
            let offset = index * ReceiptBitmap.bytesPerPixel
            grey[index] = UInt8(ReceiptBitmap.luma(red: pixels[offset], green: pixels[offset + 1], blue: pixels[offset + 2]))
        }
        return (image, grey)
    }
}
