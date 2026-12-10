import Foundation
import NitroModules
import UIKit

enum ReceiptShading {
    static let narrowRadiusChars = 0.08
    static let wideRadiusChars = 0.4
    static let wordPadChars = 0.2
    static let featherChars = 0.15
    static let blockDarkShare: Float = 0.5
    static let blockJoinChars = 0.5
    static let blockOpenChars = 0.7
    static let blockGrowChars = 0.3
    static let paperPercentile = 0.9
    static let inkShare: Float = 0.55
    static let shadingShare: Float = 0.72
    static let maxGain: Float = 1.8
    static let minCharacterPixels = 16.0
    static let maxShrink = 4
    private static let creaseNoiseFloor: Float = 6
    private static let creaseMinDepth: Float = 12
    private static let creaseMaxDepth: Float = 40
    private static let creaseInkShare = 0.45
    private static let creaseMinCoherence: Float = 0.4
    private static let creaseWindowChars = 0.5
    private static let creaseRowAngle = 12.0 * .pi / 180
    private static let maxCreaseGain: Float = 2.5
    private static let minNarrowRadius = 2
    private static let minWideRadius = 3
    private static let levelCount = 256

    static func flatten(_ uiImage: UIImage, text: TextMap) throws -> UIImage {
        let startedAt = CFAbsoluteTimeGetCurrent()
        var bitmap = try ReceiptBitmap(uiImage)
        let width = bitmap.width
        let height = bitmap.height
        let characterHeight = text.characterHeight
        let shrink = max(1, min(maxShrink, Int(characterHeight / minCharacterPixels)))
        let smallWidth = (width + shrink - 1) / shrink
        let smallHeight = (height + shrink - 1) / shrink
        let smallCharacterHeight = characterHeight / Double(shrink)
        let grey = shrinkGrey(bitmap.luma(), width: width, height: height, shrink: shrink)

        var wideShare = wordMask(text, width: smallWidth, height: smallHeight, shrink: shrink)
        let blocks = bigDarkBlocks(grey, width: smallWidth, height: smallHeight, characterHeight: smallCharacterHeight)
        for index in wideShare.indices where blocks[index] > 0 {
            wideShare[index] = 1
        }
        wideShare = ReceiptMorph.boxFloat(wideShare, width: smallWidth, height: smallHeight, radius: max(1, Int(featherChars * smallCharacterHeight)))

        let narrow = closing(grey, width: smallWidth, height: smallHeight, radius: max(minNarrowRadius, Int((narrowRadiusChars * smallCharacterHeight).rounded())))
        let wide = closing(grey, width: smallWidth, height: smallHeight, radius: max(minWideRadius, Int((wideRadiusChars * smallCharacterHeight).rounded())))
        var paper = [Float](repeating: 0, count: smallWidth * smallHeight)
        for index in paper.indices {
            paper[index] = Float(narrow[index]) * (1 - wideShare[index]) + Float(wide[index]) * wideShare[index]
        }
        let paperLevel = Float(percentile(paper, paperPercentile, below: Int(ReceiptLighting.clippedLevel)))
        guard paperLevel > 0 else {
            throw RuntimeError.error(withMessage: "flattenShading found no paper below the clipped level")
        }

        var leftColumn = [Int](repeating: 0, count: width)
        var rightShare = [Float](repeating: 0, count: width)
        for x in 0..<width {
            let smallX = min(Float(smallWidth - 1), max(0, (Float(x) + 0.5) / Float(shrink) - 0.5))
            leftColumn[x] = Int(smallX)
            rightShare[x] = smallX - Float(leftColumn[x])
        }
        let creases = findCreaseLines(outside: wideShare, grey: grey, narrow: narrow, width: smallWidth, height: smallHeight, characterHeight: smallCharacterHeight, text: text)
        var lifted = 0
        bitmap.pixels.withUnsafeMutableBufferPointer { pixels in
            for y in 0..<height {
                let smallY = min(Float(smallHeight - 1), max(0, (Float(y) + 0.5) / Float(shrink) - 0.5))
                let topRow = Int(smallY) * smallWidth
                let bottomRow = min(Int(smallY) + 1, smallHeight - 1) * smallWidth
                let bottomShare = smallY - Float(Int(smallY))
                let creaseRow = min(y / shrink, smallHeight - 1) * smallWidth
                for x in 0..<width {
                    let left = leftColumn[x]
                    let right = min(left + 1, smallWidth - 1)
                    let top = paper[topRow + left] + (paper[topRow + right] - paper[topRow + left]) * rightShare[x]
                    let bottom = paper[bottomRow + left] + (paper[bottomRow + right] - paper[bottomRow + left]) * rightShare[x]
                    let estimate = max(1, top + (bottom - top) * bottomShare)
                    let share = estimate / paperLevel
                    let weight = min(1, max(0, (share - inkShare) / (shadingShare - inkShare)))
                    var gain: Float = share < 1 && weight > 0 ? 1 + (min(maxGain, paperLevel / estimate) - 1) * weight : 1
                    let offset = (y * width + x) * ReceiptBitmap.bytesPerPixel
                    if creases.isCrease[creaseRow + min(x / shrink, smallWidth - 1)] {
                        let luma = Float(ReceiptMorph.lumaRed) * Float(pixels[offset]) + Float(ReceiptMorph.lumaGreen) * Float(pixels[offset + 1]) + Float(ReceiptMorph.lumaBlue) * Float(pixels[offset + 2])
                        gain = max(gain, min(maxCreaseGain, paperLevel / max(1, luma)))
                    }
                    guard gain > 1 else {
                        continue
                    }
                    for channel in 0..<3 {
                        pixels[offset + channel] = UInt8(min(255, Float(pixels[offset + channel]) * gain))
                    }
                    lifted += 1
                }
            }
        }
        NSLog("%@", "ReceiptShading flattened \(width)x\(height): paper \(Int(paperLevel)), lifted \(lifted * 100 / max(1, width * height))%, crease lines on \(creases.found * 1000 / max(1, smallWidth * smallHeight)) per mille, shrink \(shrink) in \(ReceiptClock.ms(since: startedAt))ms")
        return try bitmap.makeImage()
    }

    private static func findCreaseLines(outside: [Float], grey: [Int32], narrow: [Int32], width: Int, height: Int, characterHeight: Double, text: TextMap) -> (isCrease: [Bool], found: Int) {
        let count = width * height
        var ink = [Int32](repeating: 0, count: count)
        var depth = [Float](repeating: 0, count: count)
        for index in 0..<count {
            if Double(grey[index]) < creaseInkShare * Double(narrow[index]) {
                ink[index] = 1
                depth[index] = creaseMaxDepth
            } else {
                depth[index] = min(creaseMaxDepth, max(0, Float(narrow[index] - grey[index]) - creaseNoiseFloor))
            }
        }
        let nearInk = square(ink, width: width, height: height, radius: 1, isMax: true)
        var jxx = [Float](repeating: 0, count: count)
        var jyy = jxx
        var jxy = jxx
        if width > 2, height > 2 {
            for y in 1..<(height - 1) {
                for x in 1..<(width - 1) {
                    let index = y * width + x
                    let gx = (depth[index + 1] - depth[index - 1]) / 2
                    let gy = (depth[index + width] - depth[index - width]) / 2
                    jxx[index] = gx * gx
                    jyy[index] = gy * gy
                    jxy[index] = gx * gy
                }
            }
        }
        let window = max(1, Int(creaseWindowChars * characterHeight))
        jxx = ReceiptMorph.boxFloat(jxx, width: width, height: height, radius: window)
        jyy = ReceiptMorph.boxFloat(jyy, width: width, height: height, radius: window)
        jxy = ReceiptMorph.boxFloat(jxy, width: width, height: height, radius: window)
        var slopes: [Double] = []
        for line in text.lines {
            for word in line.words {
                let corners = word.corners
                let run = (corners[2] - corners[0]) + (corners[4] - corners[6])
                if run > 0 {
                    slopes.append(((corners[3] - corners[1]) + (corners[5] - corners[7])) / run)
                }
            }
        }
        let textAngle = atan(slopes.isEmpty ? 0 : ReceiptMorph.median(slopes))
        let gate = max(1, creaseMinDepth - creaseNoiseFloor)
        var isCrease = [Bool](repeating: false, count: count)
        var found = 0
        for index in 0..<count where nearInk[index] == 0 && outside[index] < 0.01 && depth[index] >= gate {
            let sum = jxx[index] + jyy[index]
            guard sum > 1e-3 else {
                continue
            }
            let spread = (jxx[index] - jyy[index]) * (jxx[index] - jyy[index]) + 4 * jxy[index] * jxy[index]
            guard spread.squareRoot() / sum >= creaseMinCoherence else {
                continue
            }
            let lineAngle = 0.5 * Double(atan2(2 * jxy[index], jxx[index] - jyy[index])) + .pi / 2
            var offRows = abs(lineAngle - textAngle).truncatingRemainder(dividingBy: .pi)
            if offRows > .pi / 2 {
                offRows = .pi - offRows
            }
            guard offRows > creaseRowAngle else {
                continue
            }
            isCrease[index] = true
            found += 1
        }
        return (isCrease, found)
    }

    private static func shrinkGrey(_ grey: [Int32], width: Int, height: Int, shrink: Int) -> [Int32] {
        guard shrink > 1 else {
            return grey
        }
        let smallWidth = (width + shrink - 1) / shrink
        let smallHeight = (height + shrink - 1) / shrink
        var sums = [Int32](repeating: 0, count: smallWidth * smallHeight)
        var counts = [Int32](repeating: 0, count: sums.count)
        for y in 0..<height {
            let row = (y / shrink) * smallWidth
            for x in 0..<width {
                sums[row + x / shrink] += grey[y * width + x]
                counts[row + x / shrink] += 1
            }
        }
        for index in sums.indices {
            sums[index] = (sums[index] + counts[index] / 2) / max(1, counts[index])
        }
        return sums
    }

    private static func wordMask(_ text: TextMap, width: Int, height: Int, shrink: Int) -> [Float] {
        var mask = [Float](repeating: 0, count: width * height)
        let scale = 1 / Double(shrink)
        let pad = wordPadChars * text.characterHeight
        for line in text.lines {
            for word in line.words {
                let xs = [word.corners[0], word.corners[2], word.corners[4], word.corners[6]]
                let ys = [word.corners[1], word.corners[3], word.corners[5], word.corners[7]]
                let left = max(0, Int((xs.min()! - pad) * scale))
                let right = min(width - 1, Int((xs.max()! + pad) * scale))
                let top = max(0, Int((ys.min()! - pad) * scale))
                let bottom = min(height - 1, Int((ys.max()! + pad) * scale))
                guard left <= right, top <= bottom else {
                    continue
                }
                for y in top...bottom {
                    for x in left...right {
                        mask[y * width + x] = 1
                    }
                }
            }
        }
        return mask
    }

    private static func bigDarkBlocks(_ grey: [Int32], width: Int, height: Int, characterHeight: Double) -> [Int32] {
        let darkLevel = blockDarkShare * Float(percentile(grey.map { Float($0) }, paperPercentile, below: Int(ReceiptLighting.clippedLevel)))
        let dark = grey.map { Float($0) < darkLevel ? Int32(1) : Int32(0) }
        let join = max(1, Int(blockJoinChars * characterHeight))
        let open = max(1, Int(blockOpenChars * characterHeight))
        let grow = max(1, Int(blockGrowChars * characterHeight))
        let joined = square(square(dark, width: width, height: height, radius: join, isMax: true), width: width, height: height, radius: join, isMax: false)
        let thick = square(square(joined, width: width, height: height, radius: open, isMax: false), width: width, height: height, radius: open, isMax: true)
        return square(thick, width: width, height: height, radius: grow, isMax: true)
    }

    private static func closing(_ grey: [Int32], width: Int, height: Int, radius: Int) -> [Int32] {
        let closed = square(square(grey, width: width, height: height, radius: radius, isMax: true), width: width, height: height, radius: radius, isMax: false)
        return ReceiptMorph.box2D(closed, width: width, height: height, radius: max(1, radius / 2))
    }

    private static func square(_ source: [Int32], width: Int, height: Int, radius: Int, isMax: Bool) -> [Int32] {
        let across = ReceiptMorph.extreme(source, width: width, height: height, radius: radius, isHorizontal: true, isMax: isMax)
        return ReceiptMorph.extreme(across, width: width, height: height, radius: radius, isHorizontal: false, isMax: isMax)
    }

    private static func percentile(_ values: [Float], _ share: Double, below: Int = levelCount) -> Int {
        var counts = [Int](repeating: 0, count: levelCount)
        var kept = 0
        for value in values {
            let level = Int(max(0, min(Float(levelCount - 1), value)))
            guard level < below else {
                continue
            }
            counts[level] += 1
            kept += 1
        }
        guard kept > 0 else {
            return 0
        }
        let target = Int(Double(kept) * share)
        var total = 0
        for level in 0..<levelCount {
            total += counts[level]
            if total >= target {
                return level
            }
        }
        return levelCount - 1
    }
}
