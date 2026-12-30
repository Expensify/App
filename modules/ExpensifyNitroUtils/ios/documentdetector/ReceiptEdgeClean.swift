import Foundation

enum ReceiptEdgeClean {
    private static let characterShare = 0.027
    private static let greyLevel = 252
    private static let blackLevel = 110
    private static let joinShare = 0.06
    private static let borderShare = 1.0
    private static let reachShare = 2.0

    private static let minEdgeLengthShare = 0.5
    private static let maxEdgeThicknessShare = 0.2
    private static let lightEdgeLevel = 180
    private static let parallelRatio = 1.5

    private static let edgeLineReachShare = 0.5
    private static let minEdgeLineLengthShare = 3.0

    private static let minTextHeightShare = 0.2
    private static let maxTextHeightShare = 1.5
    private static let minTextFill = 0.1
    private static let maxTextFill = 0.6

    private static let maxTextTallRatio = 3.0

    private static let minSideTextWidthShare = 0.5

    private static let inkShare = 0.002
    private static let printMargin = 45

    private static let minShortSide = 1200

    static let maxIntrusionReachShare = 0.15
    static let minIntrusionChars = 2.0
    static let intrusionStructuredTransitions = 1.5
    static let minIntrusionFill = 0.6
    static let maxIntrusionRunsPerLine = 1.3

    private struct Mark {
        var count = 0
        var minX = 0
        var maxX = 0
        var minY = 0
        var maxY = 0
        var darkest = 255
        var greyCount = 0
    }

    private final class Labeller {
        let width: Int
        let height: Int
        let grey: UnsafePointer<UInt8>
        let label: UnsafeMutablePointer<Int32>
        let members: UnsafeMutablePointer<Int32>
        private var nextLabel: Int32 = 0

        init(width: Int, height: Int, grey: UnsafePointer<UInt8>) {
            self.width = width
            self.height = height
            self.grey = grey
            let count = width * height
            label = .allocate(capacity: count)
            label.initialize(repeating: 0, count: count)
            members = .allocate(capacity: count)
        }

        deinit {
            label.deallocate()
            members.deallocate()
        }

        func follow(_ mask: UnsafePointer<UInt8>, seed: Int, greyLevel: Int) -> Mark? {
            if mask[seed] == 0 || label[seed] != 0 {
                return nil
            }
            nextLabel += 1
            var mark = Mark()
            var next = 0
            members[mark.count] = Int32(seed)
            mark.count += 1
            label[seed] = nextLabel
            mark.minX = seed % width
            mark.maxX = mark.minX
            mark.minY = seed / width
            mark.maxY = mark.minY
            while next < mark.count {
                let index = Int(members[next])
                next += 1
                let px = index % width
                let py = index / width
                if px < mark.minX { mark.minX = px }
                if px > mark.maxX { mark.maxX = px }
                if py < mark.minY { mark.minY = py }
                if py > mark.maxY { mark.maxY = py }
                let value = Int(grey[index])
                if value < mark.darkest { mark.darkest = value }
                if value < greyLevel { mark.greyCount += 1 }
                for ny in max(0, py - 1)...min(height - 1, py + 1) {
                    for nx in max(0, px - 1)...min(width - 1, px + 1) {
                        let neighbor = ny * width + nx
                        if mask[neighbor] != 0 && label[neighbor] == 0 {
                            label[neighbor] = nextLabel
                            members[mark.count] = Int32(neighbor)
                            mark.count += 1
                        }
                    }
                }
            }
            return mark
        }
    }

    static func clean(_ source: ReceiptBitmap, text: TextMap?) -> ReceiptBitmap? {
        let width = source.width
        let height = source.height
        guard min(width, height) >= minShortSide else {
            return nil
        }
        let startedAt = CFAbsoluteTimeGetCurrent()
        var pixels = source.pixels
        var grey = [UInt8](repeating: 0, count: width * height)
        pixels.withUnsafeBufferPointer { pixelBuffer in
            grey.withUnsafeMutableBufferPointer { greyBuffer in
                let src = pixelBuffer.baseAddress!
                let out = greyBuffer.baseAddress!
                _ = ReceiptParallel.forEachBand(height) { firstRow, endRow in
                    for index in (firstRow * width)..<(endRow * width) {
                        let offset = index * 4
                        out[index] = UInt8(ReceiptBitmap.luma(red: src[offset], green: src[offset + 1], blue: src[offset + 2]))
                    }
                    return 0
                }
            }
        }
        let ch = Double(min(width, height)) * characterShare
        let joinRadius = max(1, Int((joinShare * ch).rounded()))
        let border = borderShare * ch
        let maxReach = border + reachShare * ch
        var histogram = [Int](repeating: 0, count: 256)
        for value in grey {
            histogram[Int(value)] += 1
        }
        var ink = 0
        var seen = 0
        while ink < 255 && Double(seen + histogram[ink]) < inkShare * Double(grey.count) {
            seen += histogram[ink]
            ink += 1
        }
        let printLevel = max(blackLevel, ink + printMargin)
        var words = [UInt8](repeating: 0, count: width * height)
        if let text {
            ReceiptProtect.fillWords(&words, width: width, height: height, text: text)
        }

        var edgeMarks = 0
        var changed = 0
        grey.withUnsafeBufferPointer { greyBuffer in
            let greyValues = greyBuffer.baseAddress!
            let labeller = Labeller(width: width, height: height, grey: greyValues)
            pixels.withUnsafeMutableBufferPointer { pixelBuffer in
                let output = pixelBuffer.baseAddress!

                let edgeMask = join(grey.map { Int($0) < greyLevel ? 1 : 0 }, width: width, height: height, radius: joinRadius)
                edgeMask.withUnsafeBufferPointer { maskBuffer in
                    let mask = maskBuffer.baseAddress!
                    let band = Int(border)
                    for y in 0..<height {
                        for x in 0..<width {
                            if x > band && x < width - 1 - band && y > band && y < height - 1 - band {
                                continue
                            }
                            guard let mark = labeller.follow(mask, seed: y * width + x, greyLevel: greyLevel) else {
                                continue
                            }
                            let right = Double(width - 1) - border
                            let bottom = Double(height - 1) - border
                            let touchesSide = Double(mark.minX) <= border || Double(mark.maxX) >= right
                            let touchesEnd = Double(mark.minY) <= border || Double(mark.maxY) >= bottom
                            let reach = reachFromBorder(minX: mark.minX, maxX: mark.maxX, minY: mark.minY, maxY: mark.maxY, border: border, width: width, height: height)
                            let markWidth = Double(mark.maxX - mark.minX + 1)
                            let markHeight = Double(mark.maxY - mark.minY + 1)
                            let along = max(markWidth, markHeight)
                            let isThin = Double(mark.greyCount) / along < maxEdgeThicknessShare * ch
                            let isLight = mark.darkest >= lightEdgeLevel
                            let isParallel = (touchesSide && markHeight > parallelRatio * markWidth) || (touchesEnd && markWidth > parallelRatio * markHeight)
                            let isGreyMark = mark.darkest >= printLevel && along > minEdgeLengthShare * ch && (isThin || isLight) && (isParallel || along > ch)
                            let isEdgeLine = reach < border + edgeLineReachShare * ch && along > minEdgeLineLengthShare * ch && isThin && mark.darkest >= printLevel
                            let across = min(markWidth, markHeight)
                            let fill = Double(mark.greyCount) / (markWidth * markHeight)
                            let isTextLike = across >= minTextHeightShare * ch && across <= maxTextHeightShare * ch && fill >= minTextFill && fill <= maxTextFill
                                && markHeight <= maxTextTallRatio * markWidth
                                && (!touchesSide || touchesEnd || markWidth >= minSideTextWidthShare * ch)
                            if reach < maxReach && !isTextLike && (isGreyMark || isEdgeLine) {
                                let whitened = whiten(labeller, mark, grey: greyValues, pixels: output, level: greyLevel, words: words)
                                if whitened > 0 {
                                    edgeMarks += 1
                                    changed += whitened
                                }
                            }
                        }
                    }
                }
            }
        }
        NSLog("%@", "ReceiptEdgeClean whitened \(edgeMarks) edge marks, \(changed) pixels of \(width)x\(height) in \(ReceiptClock.ms(since: startedAt))ms")
        guard edgeMarks > 0 else {
            return nil
        }
        return ReceiptBitmap(width: width, height: height, colorSpace: source.colorSpace, pixels: pixels)
    }

    private static func reachFromBorder(minX: Int, maxX: Int, minY: Int, maxY: Int, border: Double, width: Int, height: Int) -> Double {
        var reach = Double.greatestFiniteMagnitude
        if Double(minX) <= border { reach = min(reach, Double(maxX + 1)) }
        if Double(minY) <= border { reach = min(reach, Double(maxY + 1)) }
        if Double(maxX) >= Double(width - 1) - border { reach = min(reach, Double(width - minX)) }
        if Double(maxY) >= Double(height - 1) - border { reach = min(reach, Double(height - minY)) }
        return reach
    }

    static func whitenIntrusions(_ source: ReceiptBitmap, text: TextMap) -> (image: ReceiptBitmap?, count: Int) {
        let width = source.width
        let height = source.height
        let count = width * height
        let ch = text.characterHeight
        guard ch > 0, count > 0 else {
            return (nil, 0)
        }
        let startedAt = CFAbsoluteTimeGetCurrent()
        var grey = [UInt8](repeating: 0, count: count)
        source.pixels.withUnsafeBufferPointer { pixelBuffer in
            let src = pixelBuffer.baseAddress!
            for index in 0..<count {
                let offset = index * 4
                grey[index] = UInt8(ReceiptBitmap.luma(red: src[offset], green: src[offset + 1], blue: src[offset + 2]))
            }
        }
        var found = findIntrusionCandidates(grey, width: width, height: height, ch: ch)
        let candidates = found.candidates
        guard !candidates.isEmpty else {
            NSLog("%@", "ReceiptEdgeClean whitened 0 finger marks of \(width)x\(height) in \(ReceiptClock.ms(since: startedAt))ms")
            return (nil, 0)
        }

        let protect = ReceiptProtect.build(grey, width: width, height: height, text: text, options: .fingerMarks(structuredTransitions: intrusionStructuredTransitions))
        var queue = ReceiptProtect.FloodQueue()
        var pixels = source.pixels
        var marks = 0
        var changed = 0
        for seed in candidates {
            var isProtected = false
            flood(&found.joined, from: seed, state: 2, width: width, height: height, queue: &queue) { index in
                if Int(grey[index]) < greyLevel && protect[index] != 0 {
                    isProtected = true
                }
            }
            if isProtected {
                continue
            }
            marks += 1
            flood(&found.joined, from: seed, state: 3, width: width, height: height, queue: &queue) { index in
                let offset = index * 4
                if Int(grey[index]) < greyLevel && !(pixels[offset] == 255 && pixels[offset + 1] == 255 && pixels[offset + 2] == 255) {
                    pixels[offset] = 255
                    pixels[offset + 1] = 255
                    pixels[offset + 2] = 255
                    changed += 1
                }
            }
        }
        NSLog("%@", "ReceiptEdgeClean whitened \(marks) finger marks of \(candidates.count) candidates, \(changed) pixels of \(width)x\(height) in \(ReceiptClock.ms(since: startedAt))ms")
        guard marks > 0 else {
            return (nil, 0)
        }
        return (ReceiptBitmap(width: width, height: height, colorSpace: source.colorSpace, pixels: pixels), marks)
    }

    private static func findIntrusionCandidates(_ grey: [UInt8], width: Int, height: Int, ch: Double) -> (joined: [UInt8], candidates: [Int]) {
        let joinRadius = max(1, Int((joinShare * ch).rounded()))
        let border = borderShare * ch
        let maxReach = maxIntrusionReachShare * Double(min(width, height))
        let minSide = minIntrusionChars * ch
        var joined = join(grey.map { Int($0) < greyLevel ? 1 : 0 }, width: width, height: height, radius: joinRadius)
        var queue = ReceiptProtect.FloodQueue()
        var lastRowOf = [Int32](repeating: 0, count: height)
        var lastColumnOf = [Int32](repeating: 0, count: width)
        var markNumber: Int32 = 0
        var candidates: [Int] = []
        let band = Int(border)
        for y in 0..<height {
            for x in 0..<width {
                if x > band && x < width - 1 - band && y > band && y < height - 1 - band {
                    continue
                }
                let seed = y * width + x
                guard joined[seed] == 1 else {
                    continue
                }
                markNumber += 1
                var minX = Int.max, maxX = -1, minY = Int.max, maxY = -1
                var members = 0, runs = 0, rows = 0, columnRuns = 0, columns = 0
                flood(&joined, from: seed, state: 1, width: width, height: height, queue: &queue) { index in
                    guard Int(grey[index]) < greyLevel else {
                        return
                    }
                    let px = index % width
                    let py = index / width
                    members += 1
                    minX = min(minX, px)
                    maxX = max(maxX, px)
                    minY = min(minY, py)
                    maxY = max(maxY, py)
                    if px == 0 || Int(grey[index - 1]) >= greyLevel {
                        runs += 1
                    }
                    if lastRowOf[py] != markNumber {
                        lastRowOf[py] = markNumber
                        rows += 1
                    }
                    if py == 0 || Int(grey[index - width]) >= greyLevel {
                        columnRuns += 1
                    }
                    if lastColumnOf[px] != markNumber {
                        lastColumnOf[px] = markNumber
                        columns += 1
                    }
                }
                guard maxX >= 0 else {
                    continue
                }
                let markWidth = Double(maxX - minX + 1)
                let markHeight = Double(maxY - minY + 1)
                let reach = reachFromBorder(minX: minX, maxX: maxX, minY: minY, maxY: maxY, border: border, width: width, height: height)
                let fill = Double(members) / (markWidth * markHeight)
                let transitionsPerChar = 2 * Double(runs) / Double(rows) * ch / markWidth
                let runsPerLine = max(Double(runs) / Double(rows), Double(columnRuns) / Double(columns))
                if reach <= maxReach && markWidth >= minSide && markHeight >= minSide && fill >= minIntrusionFill
                    && transitionsPerChar <= intrusionStructuredTransitions && runsPerLine <= maxIntrusionRunsPerLine {
                    candidates.append(seed)
                }
            }
        }
        return (joined, candidates)
    }

    private static func flood(_ joined: inout [UInt8], from seed: Int, state: UInt8, width: Int, height: Int, queue: inout ReceiptProtect.FloodQueue, visit: (Int) -> Void) {
        let next = state + 1
        joined[seed] = next
        queue.push(seed)
        while queue.size > 0 {
            let index = queue.pop()
            visit(index)
            let px = index % width
            let py = index / width
            for ny in max(0, py - 1)...min(height - 1, py + 1) {
                for nx in max(0, px - 1)...min(width - 1, px + 1) where joined[ny * width + nx] == state {
                    joined[ny * width + nx] = next
                    queue.push(ny * width + nx)
                }
            }
        }
    }

    private static func join(_ mask: [UInt8], width: Int, height: Int, radius: Int) -> [UInt8] {
        let across = ReceiptProtect.dilate(mask, width: width, height: height, radius: radius, isHorizontal: true)
        return ReceiptProtect.dilate(across, width: width, height: height, radius: radius, isHorizontal: false)
    }

    private static func whiten(_ labeller: Labeller, _ mark: Mark, grey: UnsafePointer<UInt8>, pixels: UnsafeMutablePointer<UInt8>, level: Int, words: [UInt8]) -> Int {
        var changed = 0
        for k in 0..<mark.count {
            let index = Int(labeller.members[k])
            let offset = index * 4
            if words[index] == 0 && Int(grey[index]) < level && !(pixels[offset] == 255 && pixels[offset + 1] == 255 && pixels[offset + 2] == 255) {
                pixels[offset] = 255
                pixels[offset + 1] = 255
                pixels[offset + 2] = 255
                changed += 1
            }
        }
        return changed
    }
}
