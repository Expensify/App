import CoreVideo
import Foundation
import Vision

enum DocumentMask {
    static let maskBorderValue = 0.5

    private static let minQuadSideShare = 0.1

    private static let minMaskQuadArea = 0.02

    private static let minMaskQuadFill = 0.85

    private static let maxHullPoints = 48

    private static let secondSheetShare = 0.2
    private static let outlineMargin = 0.15
    private static let minSheetCellShare = 0.05

    private static let sheetSplitCells = 2

    private static let sheetRegionMargin = 0.15

    static func readDocument(_ document: VNRectangleObservation?, in buffer: CVPixelBuffer, isStill: Bool = false) -> DetectedDocument? {
        guard let document else {
            return nil
        }

        // Vision's normalized origin is bottom-left; flip y so corners match the buffer's top-left origin.
        let visionCorners = [document.topLeft, document.topRight, document.bottomRight, document.bottomLeft].map {
            CGPoint(x: $0.x, y: 1 - $0.y)
        }
        let frameWidth = Double(CVPixelBufferGetWidth(buffer))
        let frameHeight = Double(CVPixelBufferGetHeight(buffer))
        // On a still the crop is kept for good, so it trusts only Vision's own quad. When that collapses, as with a receipt
        // turned 40 degrees or more, the corners read from the mask can include whatever else is on the table, like a book.
        let isVisionUsable = isUsableQuad(visionCorners.map { CGPoint(x: Double($0.x) * frameWidth, y: Double($0.y) * frameHeight) })
        if isStill, !isVisionUsable {
            return nil
        }
        let refined = document.globalSegmentationMask.flatMap { maskObservation in
            MaskReader.read(maskObservation.pixelBuffer) { mask -> (corners: [CGPoint], confidence: Double, outline: [CGPoint]?)? in
                guard let found = findCorners(visionCorners: visionCorners, confidence: Double(document.confidence), mask: mask, frameWidth: frameWidth, frameHeight: frameHeight) else {
                    return nil
                }
                return LumaReader.read(buffer) { luma in
                    let snapped = DocumentOutline.snapCorners(corners: found.corners, mask: mask, luma: luma, frameWidth: frameWidth, frameHeight: frameHeight, isStill: isStill)
                    return (snapped, found.confidence, DocumentOutline.bendOutline(corners: snapped, mask: mask, luma: luma, frameWidth: frameWidth, frameHeight: frameHeight))
                } ?? (found.corners, found.confidence, nil)
            }
        }
        guard let refined else {
            return isVisionUsable
                ? DetectedDocument(corners: visionCorners.map { DocumentCorner(x: Double($0.x), y: Double($0.y)) }, confidence: Double(document.confidence), outline: nil)
                : nil
        }
        return DetectedDocument(
            corners: refined.corners.map { DocumentCorner(x: Double($0.x), y: Double($0.y)) },
            confidence: refined.confidence,
            outline: refined.outline?.map { DocumentCorner(x: Double($0.x), y: Double($0.y)) }
        )
    }

    // With the receipt turned, Vision often reports no confidence though its mask covers the whole receipt, and from about
    // 40 degrees its quad collapses two corners into one. A mask that a quad fills, as a receipt does, stands in for the
    // confidence, and its quad for a collapsed one.
    private static func findCorners(visionCorners: [CGPoint], confidence: Double, mask: MaskReader, frameWidth: Double, frameHeight: Double) -> (corners: [CGPoint], confidence: Double)? {
        let isVisionUsable = isUsableQuad(visionCorners.map { CGPoint(x: Double($0.x) * frameWidth, y: Double($0.y) * frameHeight) })
        guard let found = findQuadInMask(mask: mask, frameWidth: frameWidth, frameHeight: frameHeight) else {
            return isVisionUsable ? (visionCorners, confidence) : nil
        }
        let corners = isVisionUsable ? visionCorners : found.corners.map { CGPoint(x: Double($0.x) / frameWidth, y: Double($0.y) / frameHeight) }
        return (corners, max(confidence, found.fill))
    }

    private static func isUsableQuad(_ corners: [CGPoint]) -> Bool {
        let sides = (0..<4).map { DocumentOutline.getDistance(corners[$0], corners[($0 + 1) % 4]) }
        guard let longest = sides.max(), longest > 0, sides.allSatisfy({ $0 >= minQuadSideShare * longest }) else {
            return false
        }
        let turns = (0..<4).map { DocumentOutline.computeTurn(corners[$0], corners[($0 + 1) % 4], corners[($0 + 2) % 4]) }
        return turns.allSatisfy { $0 > 0 } || turns.allSatisfy { $0 < 0 }
    }

    private static func findQuadInMask(mask: MaskReader, frameWidth: Double, frameHeight: Double) -> (corners: [CGPoint], fill: Double)? {
        let cellWidth = frameWidth / Double(mask.width)
        let cellHeight = frameHeight / Double(mask.height)
        let receipt = findLargestPatch(mask: mask)
        let maskArea = Double(receipt.count) * cellWidth * cellHeight
        var rowEnds: [CGPoint] = []
        for row in 0..<mask.height {
            let y = (Double(row) + 0.5) * cellHeight
            let columns = (0..<mask.width).filter { receipt.contains(row * mask.width + $0) }
            if let first = columns.first, let last = columns.last {
                rowEnds.append(CGPoint(x: Double(first) * cellWidth, y: y))
                rowEnds.append(CGPoint(x: Double(last + 1) * cellWidth, y: y))
            }
        }
        let hull = getConvexHull(rowEnds)
        guard hull.count >= 4, maskArea >= minMaskQuadArea * frameWidth * frameHeight else {
            return nil
        }
        let every = max(1, hull.count / maxHullPoints)
        let points = stride(from: 0, to: hull.count, by: every).map { hull[$0] }
        let count = points.count
        guard count >= 4 else {
            return nil
        }
        var best: (indices: [Int], area: Double)?
        for first in 0..<count {
            for third in (first + 2)..<max(first + 2, count) {
                var bestSecond = (index: first + 1, area: 0.0)
                for second in (first + 1)..<third {
                    let area = abs(DocumentOutline.computeTurn(points[first], points[second], points[third])) / 2
                    if area > bestSecond.area {
                        bestSecond = (second, area)
                    }
                }
                var bestFourth = (index: -1, area: 0.0)
                for offset in 1..<(count - third + first) {
                    let fourth = (third + offset) % count
                    let area = abs(DocumentOutline.computeTurn(points[third], points[fourth], points[first])) / 2
                    if area > bestFourth.area {
                        bestFourth = (fourth, area)
                    }
                }
                let area = bestSecond.area + bestFourth.area
                if bestFourth.index >= 0, area > (best?.area ?? 0) {
                    best = ([first, bestSecond.index, third, bestFourth.index], area)
                }
            }
        }
        guard let best, best.area >= minMaskQuadFill * maskArea else {
            return nil
        }
        var corners = best.indices.map { points[$0] }
        let shoelace = (0..<4).map { Double(corners[$0].x * corners[($0 + 1) % 4].y - corners[($0 + 1) % 4].x * corners[$0].y) }.reduce(0, +)
        if shoelace < 0 {
            corners.reverse()
        }
        let start = corners.indices.min { Double(corners[$0].x + corners[$0].y) < Double(corners[$1].x + corners[$1].y) } ?? 0
        return ((0..<4).map { corners[(start + $0) % 4] }, min(1, best.area / maskArea))
    }

    private static func findLargestPatch(mask: MaskReader) -> Set<Int> {
        return findPaperPatches(mask: mask).largest
    }

    private static func findPaperPatches(mask: MaskReader, erodeCells: Int = 0) -> (largest: Set<Int>, secondCount: Int) {
        var isPaper = [Bool](repeating: false, count: mask.width * mask.height)
        for row in 0..<mask.height {
            for column in 0..<mask.width {
                isPaper[row * mask.width + column] = (mask.value(x: (Double(column) + 0.5) / Double(mask.width), y: (Double(row) + 0.5) / Double(mask.height)) ?? 0) >= maskBorderValue
            }
        }
        for _ in 0..<erodeCells {
            let previous = isPaper
            for cell in previous.indices where previous[cell] {
                let row = cell / mask.width
                let column = cell % mask.width
                let isEdge = (column > 0 && !previous[cell - 1]) || (column < mask.width - 1 && !previous[cell + 1])
                    || (row > 0 && !previous[cell - mask.width]) || (row < mask.height - 1 && !previous[cell + mask.width])
                if isEdge {
                    isPaper[cell] = false
                }
            }
        }
        var isSeen = [Bool](repeating: false, count: isPaper.count)
        var largest: [Int] = []
        var secondCount = 0
        for start in isPaper.indices where isPaper[start] && !isSeen[start] {
            var patch = [start]
            isSeen[start] = true
            var next = 0
            while next < patch.count {
                let cell = patch[next]
                next += 1
                let row = cell / mask.width
                let column = cell % mask.width
                for (neighborRow, neighborColumn) in [(row - 1, column), (row + 1, column), (row, column - 1), (row, column + 1)]
                where neighborRow >= 0 && neighborRow < mask.height && neighborColumn >= 0 && neighborColumn < mask.width {
                    let neighbor = neighborRow * mask.width + neighborColumn
                    if isPaper[neighbor] && !isSeen[neighbor] {
                        isSeen[neighbor] = true
                        patch.append(neighbor)
                    }
                }
            }
            if patch.count > largest.count {
                secondCount = largest.count
                largest = patch
            } else if patch.count > secondCount {
                secondCount = patch.count
            }
        }
        return (Set(largest), secondCount)
    }

    // Vision's quad can span two sheets lying side by side, so the crop is cut to the biggest one.
    // The outline is from a preview frame a moment before the photo, so the region leaves room for the phone moving a little.
    static func getOutlineRegion(_ outline: [DocumentCorner], frameWidth: Double, frameHeight: Double) -> CGRect? {
        guard let minX = outline.map(\.x).min(), let maxX = outline.map(\.x).max(), let minY = outline.map(\.y).min(), let maxY = outline.map(\.y).max(), maxX > minX, maxY > minY else {
            return nil
        }
        let marginX = (maxX - minX) * outlineMargin
        let marginY = (maxY - minY) * outlineMargin
        let left = max(0, minX - marginX) * frameWidth
        let top = max(0, minY - marginY) * frameHeight
        let right = min(1, maxX + marginX) * frameWidth
        let bottom = min(1, maxY + marginY) * frameHeight
        return CGRect(x: left.rounded(.down), y: top.rounded(.down), width: (right - left).rounded(.down), height: (bottom - top).rounded(.down))
    }

    static func detectInRegion(_ region: CGRect, of buffer: CVPixelBuffer) throws -> DetectedDocument? {
        guard let regionBuffer = ReceiptStill.copyRegion(of: buffer, region: region) else {
            return nil
        }
        let request = VNDetectDocumentSegmentationRequest()
        try VNImageRequestHandler(cvPixelBuffer: regionBuffer, orientation: .up).perform([request])
        guard let document = readDocument(request.results?.first, in: regionBuffer, isStill: true) else {
            return nil
        }
        let frameWidth = Double(CVPixelBufferGetWidth(buffer))
        let frameHeight = Double(CVPixelBufferGetHeight(buffer))
        let toFrame = { (corner: DocumentCorner) in
            DocumentCorner(x: (Double(region.minX) + corner.x * Double(region.width)) / frameWidth, y: (Double(region.minY) + corner.y * Double(region.height)) / frameHeight)
        }
        return DetectedDocument(corners: document.corners.map(toFrame), confidence: document.confidence, outline: nil)
    }

    static func findLargestOfSeveralSheets(_ document: VNRectangleObservation, frameWidth: Double, frameHeight: Double) -> CGRect? {
        guard let maskBuffer = document.globalSegmentationMask?.pixelBuffer else {
            return nil
        }
        return MaskReader.read(maskBuffer) { mask -> CGRect? in
            let patches = findPaperPatches(mask: mask, erodeCells: sheetSplitCells)
            let cellCount = Double(mask.width * mask.height)
            guard Double(patches.largest.count) >= minSheetCellShare * cellCount, Double(patches.secondCount) >= secondSheetShare * Double(patches.largest.count) else {
                return nil
            }
            let columns = patches.largest.map { $0 % mask.width }
            let rows = patches.largest.map { $0 / mask.width }
            guard let minColumn = columns.min(), let maxColumn = columns.max(), let minRow = rows.min(), let maxRow = rows.max() else {
                return nil
            }
            let left = Double(max(0, minColumn - sheetSplitCells)) / Double(mask.width) * frameWidth
            let right = Double(min(mask.width, maxColumn + 1 + sheetSplitCells)) / Double(mask.width) * frameWidth
            let top = Double(max(0, minRow - sheetSplitCells)) / Double(mask.height) * frameHeight
            let bottom = Double(min(mask.height, maxRow + 1 + sheetSplitCells)) / Double(mask.height) * frameHeight
            let marginX = (right - left) * sheetRegionMargin
            let marginY = (bottom - top) * sheetRegionMargin
            let region = CGRect(x: left - marginX, y: top - marginY, width: right - left + 2 * marginX, height: bottom - top + 2 * marginY)
                .intersection(CGRect(x: 0, y: 0, width: frameWidth, height: frameHeight))
                .integral
            return region.width >= 2 && region.height >= 2 ? region : nil
        }
    }

    private static func getConvexHull(_ points: [CGPoint]) -> [CGPoint] {
        let sorted = points.sorted { $0.x == $1.x ? $0.y < $1.y : $0.x < $1.x }
        guard sorted.count >= 3 else {
            return sorted
        }
        var lower: [CGPoint] = []
        for point in sorted {
            while lower.count >= 2, DocumentOutline.computeTurn(lower[lower.count - 2], lower[lower.count - 1], point) <= 0 {
                lower.removeLast()
            }
            lower.append(point)
        }
        var upper: [CGPoint] = []
        for point in sorted.reversed() {
            while upper.count >= 2, DocumentOutline.computeTurn(upper[upper.count - 2], upper[upper.count - 1], point) <= 0 {
                upper.removeLast()
            }
            upper.append(point)
        }
        return Array(lower.dropLast() + upper.dropLast())
    }
}
