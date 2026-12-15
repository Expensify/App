import Foundation

enum ReceiptProtect {
    struct Options {
        let darkZone: Bool
        let bigBoxes: Bool
        let structured: Bool
        let faintGlyphs: Bool
        let structuredTransitions: Double

        static let smudge = Options(darkZone: true, bigBoxes: true, structured: true, faintGlyphs: true, structuredTransitions: ReceiptProtect.structuredTransitions)

        static func fingerMarks(structuredTransitions: Double) -> Options {
            Options(darkZone: false, bigBoxes: false, structured: true, faintGlyphs: false, structuredTransitions: structuredTransitions)
        }

        private init(darkZone: Bool, bigBoxes: Bool, structured: Bool, faintGlyphs: Bool, structuredTransitions: Double) {
            self.darkZone = darkZone
            self.bigBoxes = bigBoxes
            self.structured = structured
            self.faintGlyphs = faintGlyphs
            self.structuredTransitions = structuredTransitions
        }
    }

    static let blackLevel = 110
    static let paperLevel = 250

    static let joinChars = 0.06

    static let speckChars = 0.25

    static let wordPadXChars = 0.3
    static let wordPadYChars = 0.2

    static let darkZoneXChars = 1.0
    static let darkZoneYChars = 1.0

    static let bigBoxChars = 8.0

    static let structuredTransitions = 3.0
    static let structuredMinChars = 1.0

    static let ruleHeightChars = 0.5
    static let ruleWidthChars = 3.0

    static let dashHeightChars = 0.5
    static let dashRowChars = 0.5
    static let dashMinCount = 6
    static let dashSpanChars = 5.0

    static let wavyMinChars = 8.0
    static let wavyRatio = 8.0
    static let wavyThicknessChars = 0.7

    static let glyphMinChars = 0.3
    static let glyphMaxChars = 1.5
    static let glyphRunsPerChar = 1.0
    static let glyphPadXChars = 1.0

    static let glyphPaperLevel = 210

    struct Marks {
        var minX: [Int32] = [0]
        var maxX: [Int32] = [0]
        var minY: [Int32] = [0]
        var maxY: [Int32] = [0]
        var count: [Int32] = [0]
        var runs: [Int32] = [0]
        var rows: [Int32] = [0]
        var runY: [Int32] = []
        var runX0: [Int32] = []
        var runX1: [Int32] = []
        var runMark: [Int32] = []
    }

    static func build(_ grey: [UInt8], width: Int, height: Int, text: TextMap, options: Options) -> [UInt8] {
        let count = width * height
        var protect = [UInt8](repeating: 0, count: count)
        let ch = text.characterHeight
        guard ch > 0, count > 0 else {
            return protect
        }
        fillWords(&protect, width: width, height: height, text: text)
        let joinRadius = max(1, Int((joinChars * ch).rounded()))

        if options.darkZone || options.bigBoxes || options.structured {
            let dark = grey.map { Int($0) < blackLevel ? UInt8(1) : 0 }
            let joined = dilate(dilate(dark, width: width, height: height, radius: joinRadius, isHorizontal: true), width: width, height: height, radius: joinRadius, isHorizontal: false)
            let marks = measureMarks(joined, member: dark, width: width, height: height)
            let markCount = marks.count.count
            var isPrint = [UInt8](repeating: 0, count: markCount)
            for k in 1..<max(1, markCount) where marks.count[k] > 0 {
                let markWidth = Double(marks.maxX[k] - marks.minX[k] + 1)
                let markHeight = Double(marks.maxY[k] - marks.minY[k] + 1)
                if markWidth < speckChars * ch && markHeight < speckChars * ch {
                    continue
                }
                isPrint[k] = 1
                let isBig = options.bigBoxes && markWidth > bigBoxChars * ch && markHeight > bigBoxChars * ch
                var isStructured = false
                if options.structured && markWidth >= structuredMinChars * ch && markHeight >= structuredMinChars * ch {
                    let transitionsPerRow = 2 * Double(marks.runs[k]) / Double(marks.rows[k])
                    isStructured = transitionsPerRow * ch / markWidth > options.structuredTransitions
                }
                if isBig || isStructured {
                    fillBox(&protect, width: width, x0: Int(marks.minX[k]), x1: Int(marks.maxX[k]), y0: Int(marks.minY[k]), y1: Int(marks.maxY[k]))
                }
            }
            if options.darkZone {
                var seed = [UInt8](repeating: 0, count: count)
                paintMarks(marks, member: dark, isKept: isPrint, into: &seed, width: width)
                let zoneX = max(1, Int((darkZoneXChars * ch).rounded()))
                let zoneY = max(1, Int((darkZoneYChars * ch).rounded()))
                let zone = dilate(dilate(seed, width: width, height: height, radius: zoneX, isHorizontal: true), width: width, height: height, radius: zoneY, isHorizontal: false)
                for i in 0..<count where zone[i] != 0 {
                    protect[i] = 1
                }
            }
        }
        if options.faintGlyphs {
            protectDarkerFaintGlyphs(grey, protect: &protect, width: width, height: height, ch: ch, joinRadius: joinRadius)
        }

        let faint = grey.map { Int($0) >= blackLevel && Int($0) < paperLevel ? UInt8(1) : 0 }
        let joined = dilate(dilate(faint, width: width, height: height, radius: joinRadius, isHorizontal: true), width: width, height: height, radius: joinRadius, isHorizontal: false)
        let marks = measureMarks(joined, member: faint, width: width, height: height)
        let markCount = marks.count.count
        var isKept = [UInt8](repeating: 0, count: markCount)
        var flat: [(middle: Double, mark: Int)] = []
        for k in 1..<max(1, markCount) where marks.count[k] > 0 {
            let markWidth = Double(marks.maxX[k] - marks.minX[k] + 1)
            let markHeight = Double(marks.maxY[k] - marks.minY[k] + 1)
            if markHeight <= ruleHeightChars * ch && markWidth >= ruleWidthChars * ch {
                isKept[k] = 1
            }
            if markWidth >= wavyMinChars * ch && markWidth > wavyRatio * markHeight && Double(marks.count[k]) / markWidth <= wavyThicknessChars * ch {
                isKept[k] = 1
            }
            if markHeight <= dashHeightChars * ch && markWidth >= markHeight {
                flat.append((Double(marks.minY[k] + marks.maxY[k]) / 2, k))
            }
            if options.faintGlyphs && isGlyph(marks, k, ch: ch) {
                fillGlyphBox(&protect, marks, k, width: width, ch: ch)
            }
        }
        flat.sort { $0.middle < $1.middle }
        let rowReach = dashRowChars * ch
        let span = dashSpanChars * ch
        var first = 0
        var last = 0
        for a in flat.indices {
            while flat[a].middle - flat[first].middle > rowReach {
                first += 1
            }
            if last < a {
                last = a
            }
            while last + 1 < flat.count && flat[last + 1].middle - flat[a].middle <= rowReach {
                last += 1
            }
            guard last - first + 1 >= dashMinCount else {
                continue
            }
            var left = Int32.max
            var right = Int32.min
            for b in first...last {
                left = min(left, marks.minX[flat[b].mark])
                right = max(right, marks.maxX[flat[b].mark])
                if Double(right - left) >= span {
                    isKept[flat[a].mark] = 1
                    break
                }
            }
        }
        paintMarks(marks, member: faint, isKept: isKept, into: &protect, width: width)

        return protect
    }

    private static func protectDarkerFaintGlyphs(_ grey: [UInt8], protect: inout [UInt8], width: Int, height: Int, ch: Double, joinRadius: Int) {
        let darkerFaint = grey.map { Int($0) >= blackLevel && Int($0) < glyphPaperLevel ? UInt8(1) : 0 }
        let joined = dilate(dilate(darkerFaint, width: width, height: height, radius: joinRadius, isHorizontal: true), width: width, height: height, radius: joinRadius, isHorizontal: false)
        let marks = measureMarks(joined, member: darkerFaint, width: width, height: height)
        for k in 1..<max(1, marks.count.count) where marks.count[k] > 0 && isGlyph(marks, k, ch: ch) {
            fillGlyphBox(&protect, marks, k, width: width, ch: ch)
        }
    }

    private static func isGlyph(_ marks: Marks, _ k: Int, ch: Double) -> Bool {
        let markWidth = Double(marks.maxX[k] - marks.minX[k] + 1)
        let markHeight = Double(marks.maxY[k] - marks.minY[k] + 1)
        return markHeight >= glyphMinChars * ch && markHeight <= glyphMaxChars * ch && Double(marks.runs[k]) / Double(marks.rows[k]) >= glyphRunsPerChar * markWidth / ch
    }

    private static func fillGlyphBox(_ protect: inout [UInt8], _ marks: Marks, _ k: Int, width: Int, ch: Double) {
        let padX = Int((glyphPadXChars * ch).rounded())
        fillBox(&protect, width: width, x0: max(0, Int(marks.minX[k]) - padX), x1: min(width - 1, Int(marks.maxX[k]) + padX), y0: Int(marks.minY[k]), y1: Int(marks.maxY[k]))
    }

    static func fillWords(_ mask: inout [UInt8], width: Int, height: Int, text: TextMap) {
        let ch = text.characterHeight
        let padX = wordPadXChars * ch
        let padY = wordPadYChars * ch
        for line in text.lines {
            for word in line.words {
                let c = word.corners
                let x0 = Int(max(0, (min(min(c[0], c[2]), min(c[4], c[6])) - padX).rounded(.down)))
                let x1 = Int(min(Double(width - 1), (max(max(c[0], c[2]), max(c[4], c[6])) + padX).rounded(.up)))
                let y0 = Int(max(0, (min(min(c[1], c[3]), min(c[5], c[7])) - padY).rounded(.down)))
                let y1 = Int(min(Double(height - 1), (max(max(c[1], c[3]), max(c[5], c[7])) + padY).rounded(.up)))
                fillBox(&mask, width: width, x0: x0, x1: x1, y0: y0, y1: y1)
            }
        }
    }

    private static func fillBox(_ mask: inout [UInt8], width: Int, x0: Int, x1: Int, y0: Int, y1: Int) {
        guard x0 <= x1, y0 <= y1 else {
            return
        }
        mask.withUnsafeMutableBufferPointer { buffer in
            for y in y0...y1 {
                let row = y * width
                for x in x0...x1 {
                    buffer[row + x] = 1
                }
            }
        }
    }

    struct FloodQueue {
        private var items = [Int32](repeating: 0, count: 4096)
        private var head = 0
        private(set) var size = 0

        mutating func push(_ value: Int) {
            if size == items.count {
                items = (0..<size).map { items[(head + $0) % size] } + [Int32](repeating: 0, count: size)
                head = 0
            }
            items[(head + size) % items.count] = Int32(value)
            size += 1
        }

        mutating func pop() -> Int {
            let value = Int(items[head])
            head = (head + 1) % items.count
            size -= 1
            return value
        }
    }

    static func measureMarks(_ joined: [UInt8], member: [UInt8], width: Int, height: Int) -> Marks {
        var marks = Marks()
        var parent: [Int32] = []
        func root(_ run: Int) -> Int {
            var current = run
            while Int(parent[current]) != current {
                parent[current] = parent[Int(parent[current])]
                current = Int(parent[current])
            }
            return current
        }
        var aboveFirst = 0
        var aboveEnd = 0
        for y in 0..<height {
            let row = y * width
            let rowFirst = marks.runY.count
            var above = aboveFirst
            var x = 0
            while x < width {
                guard joined[row + x] != 0 else {
                    x += 1
                    continue
                }
                let x0 = x
                while x < width && joined[row + x] != 0 {
                    x += 1
                }
                let run = marks.runY.count
                marks.runY.append(Int32(y))
                marks.runX0.append(Int32(x0))
                marks.runX1.append(Int32(x - 1))
                parent.append(Int32(run))
                while above < aboveEnd && Int(marks.runX1[above]) < x0 - 1 {
                    above += 1
                }
                var touching = above
                while touching < aboveEnd && Int(marks.runX0[touching]) <= x {
                    let first = root(touching)
                    let second = root(run)
                    if first != second {
                        parent[max(first, second)] = Int32(min(first, second))
                    }
                    touching += 1
                }
            }
            aboveFirst = rowFirst
            aboveEnd = marks.runY.count
        }
        marks.runMark = [Int32](repeating: 0, count: marks.runY.count)
        var lastRowOf: [Int32] = [-1]
        for run in 0..<marks.runY.count {
            let first = root(run)
            if first == run {
                marks.minX.append(Int32.max)
                marks.maxX.append(-1)
                marks.minY.append(Int32.max)
                marks.maxY.append(-1)
                marks.count.append(0)
                marks.runs.append(0)
                marks.rows.append(0)
                lastRowOf.append(-1)
                marks.runMark[run] = Int32(marks.count.count - 1)
            } else {
                marks.runMark[run] = marks.runMark[first]
            }
            let mark = Int(marks.runMark[run])
            let y = marks.runY[run]
            let row = Int(y) * width
            for x in Int(marks.runX0[run])...Int(marks.runX1[run]) where member[row + x] != 0 {
                marks.count[mark] += 1
                marks.minX[mark] = min(marks.minX[mark], Int32(x))
                marks.maxX[mark] = max(marks.maxX[mark], Int32(x))
                marks.minY[mark] = min(marks.minY[mark], y)
                marks.maxY[mark] = max(marks.maxY[mark], y)
                if x == 0 || member[row + x - 1] == 0 {
                    marks.runs[mark] += 1
                }
                if lastRowOf[mark] != y {
                    lastRowOf[mark] = y
                    marks.rows[mark] += 1
                }
            }
        }
        for mark in 1..<marks.count.count where marks.count[mark] == 0 {
            marks.minX[mark] = 0
            marks.minY[mark] = 0
        }
        return marks
    }

    static func paintMarks(_ marks: Marks, member: [UInt8], isKept: [UInt8], into target: inout [UInt8], width: Int) {
        for run in 0..<marks.runY.count where isKept[Int(marks.runMark[run])] != 0 {
            let row = Int(marks.runY[run]) * width
            for x in Int(marks.runX0[run])...Int(marks.runX1[run]) where member[row + x] != 0 {
                target[row + x] = 1
            }
        }
    }

    static func dilate(_ source: [UInt8], width: Int, height: Int, radius: Int, isHorizontal: Bool) -> [UInt8] {
        var output = [UInt8](repeating: 0, count: source.count)
        let lineCount = isHorizontal ? height : width
        let length = isHorizontal ? width : height
        let stride = isHorizontal ? 1 : width
        source.withUnsafeBufferPointer { sourceBuffer in
            output.withUnsafeMutableBufferPointer { outputBuffer in
                let src = sourceBuffer.baseAddress!
                let out = outputBuffer.baseAddress!
                _ = ReceiptParallel.forEachBand(lineCount) { firstLine, endLine in
                    var setBefore = [Int32](repeating: 0, count: length + 1)
                    for line in firstLine..<endLine {
                        let start = isHorizontal ? line * width : line
                        for k in 0..<length {
                            setBefore[k + 1] = setBefore[k] + Int32(src[start + k * stride])
                        }
                        for k in 0..<length where setBefore[min(length - 1, k + radius) + 1] - setBefore[max(0, k - radius)] > 0 {
                            out[start + k * stride] = 1
                        }
                    }
                    return 0
                }
            }
        }
        return output
    }
}
