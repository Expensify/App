import CoreGraphics
import Foundation

enum DocumentOutline {
    private static let outlinePointsPerSide = 24

    // Wider than Android's 0.15: Vision's quad keeps to the flat part of a crumpled receipt, and a folded strip reached
    // ~20% of the width past it.
    private static let bendBand = 0.3

    // The full band reached fold highlights past the paper and drew spikes.
    private static let outwardSearchShare = 0.5

    private static let lumaSearchCells = 1.5

    private static let edgeProbe = 2.0

    private static let minEdgeContrast = 6.0

    private static let outermostEdgeShare = 0.5

    private static let frameMargin = 0.02

    private static let minEdgeHitShare = 0.7

    private static let sideSnapPoints = 13

    private static let sideSnapInset = 0.15

    private static let minSideSnapHits = 5

    private static let minSideFitSpan = 0.2

    private static let maxInlierShortfall = 2

    private static let maxInwardBend = 0.025

    private static let sideFitCells = 1.5

    private static let tipSearchShare = 0.15

    private static let minTipContrast = 30.0

    private static let tipBackingPixels = 8.0

    private static let tipMaskCells = 2.0

    // Halfway between background and paper brightness let a pale streak in a light wooden table pass, and a corner jumped
    // onto it.
    private static let tipPaperShare = 0.75

    // On a still a snapped corner may move this share of the receipt's shorter side from Vision's corner. Further than
    // that, the side caught a crease or a line in the table, not the paper's edge.
    private static let maxStillSnapShift = 0.04

    // A corner on a firm side may move this much further: the side's straight fit holds at least minFirmSideHits of the
    // sideSnapPoints samples, each of which passed the paper-edge check. On a crumpled receipt Vision's quad keeps to the
    // flat middle, well inside the paper's long sides, and at a folded-over corner the firm sides can meet over a quarter
    // of the shorter side from Vision's corner; a lower limit kept the corners on Vision's quad and the crop cut the long
    // sides. Each side's own move is already held to bendBand, so a firm corner may move as far, the same rule as Android.
    // The value differs from Android because each platform's band follows how far its own detector's corners fall inside
    // the paper.
    private static let maxFirmStillSnapShift = bendBand

    private static let minFirmSideHits = 7

    // On a still, Vision can report a dark rectangle such as a keyboard as a document with full confidence. A receipt is
    // brighter than what it lies on, or bright on its own when it lies on a white table, so the crop is kept only then.
    private static let minPaperInsideContrast = 30.0
    private static let paperBrightLuma = 150.0
    private static let paperSampleInset = 0.15
    private static let paperRingOffset = 0.08
    private static let minRingSamples = 8

    // Vision's quad keeps to the flat part of a crumpled receipt, so its sides run inside the paper. Each side is moved onto
    // the paper's edge and the corners are taken where those lines meet.
    static func snapCorners(corners: [CGPoint], mask: MaskReader, luma: LumaReader, frameWidth: Double, frameHeight: Double, isStill: Bool = false) -> [CGPoint] {
        let pixelCorners = corners.map { CGPoint(x: Double($0.x) * frameWidth, y: Double($0.y) * frameHeight) }
        let shorterSide = (0..<4).map { getDistance(pixelCorners[$0], pixelCorners[($0 + 1) % 4]) }.min() ?? 0
        guard shorterSide > 0 else {
            return corners
        }
        let band = bendBand * shorterSide
        let step = max(max(frameWidth / Double(mask.width), frameHeight / Double(mask.height)) / 2, 0.5)
        let lumaSearch = lumaSearchCells * 2 * step
        let centreX = pixelCorners.map { Double($0.x) }.reduce(0, +) / 4
        let centreY = pixelCorners.map { Double($0.y) }.reduce(0, +) / 4

        var lines: [(start: CGPoint, end: CGPoint)] = []
        var isFirmSide = [Bool](repeating: false, count: 4)
        for side in 0..<4 {
            let a = pixelCorners[side]
            let b = pixelCorners[(side + 1) % 4]
            let length = getDistance(a, b)
            var normalX = Double(b.y - a.y) / length
            var normalY = -Double(b.x - a.x) / length
            if normalX * (Double(a.x + b.x) / 2 - centreX) + normalY * (Double(a.y + b.y) / 2 - centreY) < 0 {
                normalX = -normalX
                normalY = -normalY
            }
            var samples: [(t: Double, offset: Double)] = []
            for point in 0..<sideSnapPoints {
                let t = sideSnapInset + (1 - 2 * sideSnapInset) * Double(point) / Double(sideSnapPoints - 1)
                let x = Double(a.x) + Double(b.x - a.x) * t
                let y = Double(a.y) + Double(b.y - a.y) * t
                guard let found = findMaskBorder(x: x, y: y, normalX: normalX, normalY: normalY, band: band, step: step, valueAt: { sampleX, sampleY in
                    mask.value(x: sampleX / frameWidth, y: sampleY / frameHeight).map { $0 - DocumentMask.maskBorderValue }
                }) else {
                    continue
                }
                let isPaperEdge = isStill ? makePaperEdgeCheck(x: x, y: y, normalX: normalX, normalY: normalY, limit: band * outwardSearchShare, luma: luma) : nil
                guard let edge = findLumaEdge(x: x, y: y, normalX: normalX, normalY: normalY, from: found - lumaSearch, to: found + lumaSearch, luma: luma, isAccepted: isPaperEdge) else {
                    continue
                }
                samples.append((t, min(max(edge, -band), band)))
            }
            guard let fit = fitStraightPart(samples, tolerance: sideFitCells * 2 * step) else {
                lines.append((a, b))
                continue
            }
            isFirmSide[side] = fit.inliers >= minFirmSideHits
            // On a still a side whose fit is not firm (a torn or crumpled end) stays on Vision's line, so it neither moves
            // the crop nor stops the firm sides from reaching the paper's edge. Android takes the line most samples follow
            // instead: its model's corner can sit where a fold meets the next side, while Vision's quad runs along the paper.
            if isStill, !isFirmSide[side] {
                lines.append((a, b))
                continue
            }
            lines.append((
                CGPoint(x: Double(a.x) + normalX * fit.start, y: Double(a.y) + normalY * fit.start),
                CGPoint(x: Double(b.x) + normalX * fit.end, y: Double(b.y) + normalY * fit.end)
            ))
        }

        let snapped: [CGPoint?] = (0..<4).map { corner in
            let isFirmCorner = isFirmSide[(corner + 3) % 4] || isFirmSide[corner]
            let maxShift = isStill ? (isFirmCorner ? maxFirmStillSnapShift : maxStillSnapShift) * shorterSide : 2 * band
            let original = pixelCorners[corner]
            let previous = lines[(corner + 3) % 4]
            let next = lines[corner]
            guard let meeting = intersectLines(previous.start, previous.end, next.start, next.end), getDistance(meeting, original) <= maxShift else {
                return nil
            }
            return meeting
        }
        // On a still all four corners move together or none does: one corner snapped next to one left in place would tilt
        // the side between them.
        if isStill, snapped.contains(where: { $0 == nil }) {
            return corners
        }
        return (0..<4).map { corner in
            let point = snapped[corner] ?? pixelCorners[corner]
            return CGPoint(x: Double(point.x) / frameWidth, y: Double(point.y) / frameHeight)
        }
    }

    private static func fitStraightPart(_ samples: [(t: Double, offset: Double)], tolerance: Double) -> (start: Double, end: Double, inliers: Int)? {
        guard samples.count >= minSideSnapHits else {
            return nil
        }
        var candidates: [(inliers: [(t: Double, offset: Double)], outside: Int, middle: Double)] = []
        for first in 0..<samples.count {
            for second in (first + 1)..<max(first + 1, samples.count) {
                let slope = (samples[second].offset - samples[first].offset) / (samples[second].t - samples[first].t)
                let residuals = samples.map { $0.offset - samples[first].offset - slope * ($0.t - samples[first].t) }
                let inliers = samples.indices.filter { abs(residuals[$0]) <= tolerance }.map { samples[$0] }
                guard inliers.count >= minSideSnapHits, (inliers.map(\.t).max() ?? 0) - (inliers.map(\.t).min() ?? 0) >= minSideFitSpan else {
                    continue
                }
                candidates.append((inliers, residuals.filter { $0 > tolerance }.count, samples[first].offset + slope * (0.5 - samples[first].t)))
            }
        }
        guard let fewestOutside = candidates.map(\.outside).min() else {
            return nil
        }
        let fair = candidates.filter { $0.outside == fewestOutside }
        let mostInliers = fair.map(\.inliers.count).max() ?? 0
        guard let best = fair.filter({ $0.inliers.count >= mostInliers - maxInlierShortfall }).max(by: { $0.middle < $1.middle })?.inliers else {
            return nil
        }
        let count = Double(best.count)
        let meanT = best.map(\.t).reduce(0, +) / count
        let meanOffset = best.map(\.offset).reduce(0, +) / count
        let spread = best.map { ($0.t - meanT) * ($0.t - meanT) }.reduce(0, +)
        let slope = spread > 0 ? best.map { ($0.t - meanT) * ($0.offset - meanOffset) }.reduce(0, +) / spread : 0
        let start = meanOffset - slope * meanT
        return (start, start + slope, best.count)
    }

    private static func intersectLines(_ a: CGPoint, _ b: CGPoint, _ c: CGPoint, _ d: CGPoint) -> CGPoint? {
        let firstX = Double(b.x - a.x)
        let firstY = Double(b.y - a.y)
        let secondX = Double(d.x - c.x)
        let secondY = Double(d.y - c.y)
        let denominator = firstX * secondY - firstY * secondX
        guard abs(denominator) > 1e-6 * hypot(firstX, firstY) * hypot(secondX, secondY) else {
            return nil
        }
        let share = (Double(c.x - a.x) * secondY - Double(c.y - a.y) * secondX) / denominator
        return CGPoint(x: Double(a.x) + firstX * share, y: Double(a.y) + firstY * share)
    }

    static func bendOutline(corners: [CGPoint], mask: MaskReader, luma: LumaReader, frameWidth: Double, frameHeight: Double) -> [CGPoint]? {
        let pixelCorners = corners.map { CGPoint(x: Double($0.x) * frameWidth, y: Double($0.y) * frameHeight) }
        let shorterSide = (0..<4).map { getDistance(pixelCorners[$0], pixelCorners[($0 + 1) % 4]) }.min() ?? 0
        guard shorterSide > 0 else {
            return nil
        }
        let margin = frameMargin * min(frameWidth, frameHeight)
        guard pixelCorners.allSatisfy({ Double($0.x) >= margin && Double($0.y) >= margin && Double($0.x) <= frameWidth - margin && Double($0.y) <= frameHeight - margin }) else {
            return nil
        }
        let band = bendBand * shorterSide
        let step = max(max(frameWidth / Double(mask.width), frameHeight / Double(mask.height)) / 2, 0.5)
        let maskCell = 2 * step
        let lumaSearch = lumaSearchCells * maskCell
        var edgeHits = 0
        var edgeLooks = 0
        let centreX = pixelCorners.map { Double($0.x) }.reduce(0, +) / 4
        let centreY = pixelCorners.map { Double($0.y) }.reduce(0, +) / 4

        let bentCorners = pixelCorners.indices.map { index -> CGPoint in
            let corner = pixelCorners[index]
            // At its tip the paper is only a sliver, too thin for a clear brightness step, so the step search below stops
            // short of it and the corner is drawn rounded.
            if let tip = findPaperTip(
                corner: corner,
                previous: pixelCorners[(index + 3) % 4],
                next: pixelCorners[(index + 1) % 4],
                radius: min(band, tipSearchShare * shorterSide),
                luma: luma,
                isNearMask: { tipX, tipY in
                    (mask.value(x: tipX / frameWidth, y: tipY / frameHeight) ?? 0) >= DocumentMask.maskBorderValue
                },
                maskReach: tipMaskCells * maskCell
            ) {
                return tip
            }
            let diagonal = hypot(Double(corner.x) - centreX, Double(corner.y) - centreY)
            let directionX = (Double(corner.x) - centreX) / diagonal
            let directionY = (Double(corner.y) - centreY) / diagonal
            let found = findMaskBorder(x: Double(corner.x), y: Double(corner.y), normalX: directionX, normalY: directionY, band: band, step: step) { sampleX, sampleY in
                mask.value(x: sampleX / frameWidth, y: sampleY / frameHeight).map { $0 - DocumentMask.maskBorderValue }
            } ?? 0
            let reach = max(found, 0) + maskCell
            let edge = findLumaEdge(x: Double(corner.x), y: Double(corner.y), normalX: directionX, normalY: directionY, from: -band, to: reach, luma: luma, shouldPreferOutermost: true)
            let offset = min(max(edge ?? found, -maskCell), reach)
            return CGPoint(x: Double(corner.x) + directionX * offset, y: Double(corner.y) + directionY * offset)
        }
        var outline: [CGPoint] = []
        outline.reserveCapacity(4 * outlinePointsPerSide)
        for side in 0..<4 {
            let a = bentCorners[side]
            let b = bentCorners[(side + 1) % 4]
            let length = getDistance(a, b)
            var normalX = Double(b.y - a.y) / length
            var normalY = -Double(b.x - a.x) / length
            if normalX * (Double(a.x + b.x) / 2 - centreX) + normalY * (Double(a.y + b.y) / 2 - centreY) < 0 {
                normalX = -normalX
                normalY = -normalY
            }
            guard var offsets = bendSide(a: a, b: b, normalX: normalX, normalY: normalY, band: band, step: step, mask: mask, frameWidth: frameWidth, frameHeight: frameHeight) else {
                return nil
            }
            let maskOffsets = offsets
            var isOnPaper = [Bool](repeating: false, count: outlinePointsPerSide)
            for point in 1..<outlinePointsPerSide {
                let t = Double(point) / Double(outlinePointsPerSide)
                let x = Double(a.x) + Double(b.x - a.x) * t
                let y = Double(a.y) + Double(b.y - a.y) * t
                edgeLooks += 1
                // Vision's mask often stops on the flat part of a crumpled receipt, so the search reaches past it. The strongest
                // step wins, not the outermost: on the side the receipt casts its shadow, the outermost lay in the shadow.
                let reach = max(offsets[point] + lumaSearch, band * outwardSearchShare)
                if let edge = findLumaEdge(x: x, y: y, normalX: normalX, normalY: normalY, from: offsets[point] - lumaSearch, to: reach, luma: luma) {
                    offsets[point] = min(max(edge, -band), band)
                    edgeHits += 1
                }
                // Paper the mask stopped short of, like a strip below a fold, is still paper-bright. A shadow is darker, so it
                // can't pull the point onto the table.
                if let paperEdge = findPaperBoundary(x: x, y: y, normalX: normalX, normalY: normalY, limit: band * outwardSearchShare, luma: luma),
                   paperEdge > offsets[point],
                   paperEdge <= maskOffsets[point] + tipMaskCells * maskCell {
                    offsets[point] = paperEdge
                    isOnPaper[point] = true
                }
            }
            // A point far from the median of the five around it caught something that isn't the paper, like a fold's glint
            // past the edge. Points confirmed over paper stay: next to a corner, a curled flap is only a point or two wide.
            let refined = offsets
            for point in 1..<outlinePointsPerSide where !isOnPaper[point] {
                var window: [Double] = []
                for neighbor in (point - 2)...(point + 2) {
                    window.append(neighbor <= 0 || neighbor >= outlinePointsPerSide ? 0 : refined[neighbor])
                }
                let neighborMedian = window.sorted()[2]
                if abs(refined[point] - neighborMedian) > maskCell {
                    offsets[point] = neighborMedian
                }
            }
            let filtered = offsets
            for point in 1..<outlinePointsPerSide {
                let next = point + 1 < outlinePointsPerSide ? filtered[point + 1] : 0
                offsets[point] = max((filtered[point - 1] + 2 * filtered[point] + next) / 4, -maxInwardBend * shorterSide)
            }
            for point in 0..<outlinePointsPerSide {
                let t = Double(point) / Double(outlinePointsPerSide)
                outline.append(CGPoint(
                    x: Double(a.x) + Double(b.x - a.x) * t + normalX * offsets[point],
                    y: Double(a.y) + Double(b.y - a.y) * t + normalY * offsets[point]
                ))
            }
        }
        let isInsideFrame = outline.allSatisfy { $0.x >= 0 && $0.y >= 0 && Double($0.x) <= frameWidth && Double($0.y) <= frameHeight }
        guard isInsideFrame, !isSelfIntersecting(outline) else {
            return nil
        }
        guard Double(edgeHits) >= minEdgeHitShare * Double(edgeLooks) else {
            return nil
        }
        return outline.map { CGPoint(x: Double($0.x) / frameWidth, y: Double($0.y) / frameHeight) }
    }

    private static func bendSide(
        a: CGPoint,
        b: CGPoint,
        normalX: Double,
        normalY: Double,
        band: Double,
        step: Double,
        mask: MaskReader,
        frameWidth: Double,
        frameHeight: Double
    ) -> [Double]? {
        let straight = [Double](repeating: 0, count: outlinePointsPerSide)
        var found = [Double?](repeating: nil, count: outlinePointsPerSide)
        for point in 1..<outlinePointsPerSide {
            let t = Double(point) / Double(outlinePointsPerSide)
            let x = Double(a.x) + Double(b.x - a.x) * t
            let y = Double(a.y) + Double(b.y - a.y) * t
            found[point] = findMaskBorder(x: x, y: y, normalX: normalX, normalY: normalY, band: band, step: step) { sampleX, sampleY in
                mask.value(x: sampleX / frameWidth, y: sampleY / frameHeight).map { $0 - DocumentMask.maskBorderValue }
            }
        }
        let foundOffsets = found.compactMap { $0 }.sorted()
        let pointsBetweenCorners = outlinePointsPerSide - 1
        guard foundOffsets.count * 2 > pointsBetweenCorners else {
            return found.map { $0 ?? 0 }
        }
        // Unlike Android, the whole side keeps its push: these sides were already straightened onto the paper's edge, so a
        // push shared by the whole side is the paper, not the mask's own error.
        let median = foundOffsets[foundOffsets.count / 2]
        var offsets = straight
        for point in 1..<outlinePointsPerSide {
            offsets[point] = found[point] ?? median
        }
        return offsets
    }

    private static func findMaskBorder(
        x: Double,
        y: Double,
        normalX: Double,
        normalY: Double,
        band: Double,
        step: Double,
        valueAt: (Double, Double) -> Double?
    ) -> Double? {
        let stepsPerSide = max(1, Int((band / step).rounded(.up)))
        var nearest: Double?
        var previousDistance = 0.0
        var previousValue = 0.0
        for index in 0...(2 * stepsPerSide) {
            let distance = -band + Double(index) * band / Double(stepsPerSide)
            let value = valueAt(x + normalX * distance, y + normalY * distance) ?? -DocumentMask.maskBorderValue
            if index > 0 && previousValue > 0 && value <= 0 {
                let crossing = previousDistance + (distance - previousDistance) * previousValue / (previousValue - value)
                if nearest.map({ abs(crossing) < abs($0) }) ?? true {
                    nearest = crossing
                }
            }
            previousDistance = distance
            previousValue = value
        }
        return nearest
    }

    private static func findLumaEdge(
        x: Double,
        y: Double,
        normalX: Double,
        normalY: Double,
        from: Double,
        to: Double,
        luma: LumaReader,
        shouldPreferOutermost: Bool = false,
        isAccepted: ((Double) -> Bool)? = nil
    ) -> Double? {
        var best: Double?
        var bestContrast = minEdgeContrast
        var outermost: Double?
        var outermostContrast = 0.0
        var distance = from
        while distance <= to {
            let inside = luma.value(x: x + normalX * (distance - edgeProbe), y: y + normalY * (distance - edgeProbe))
            let outside = luma.value(x: x + normalX * (distance + edgeProbe), y: y + normalY * (distance + edgeProbe))
            let contrast = inside - outside
            if let isAccepted, contrast > bestContrast, !isAccepted(distance) {
                distance += 1
                continue
            }
            if contrast > bestContrast {
                bestContrast = contrast
                best = distance
            }
            if contrast >= minEdgeContrast {
                outermost = distance
                outermostContrast = contrast
            }
            distance += 1
        }
        if shouldPreferOutermost, let outermost, outermostContrast >= outermostEdgeShare * bestContrast {
            return outermost
        }
        return best
    }

    // The paper spot reaching furthest along the corner's bisector. A walk along the line from the receipt's centre missed
    // the tip on a long receipt, where that line runs steeply.
    private static func findPaperTip(
        corner: CGPoint,
        previous: CGPoint,
        next: CGPoint,
        radius: Double,
        luma: LumaReader,
        isNearMask: (Double, Double) -> Bool,
        maskReach: Double
    ) -> CGPoint? {
        let toPreviousLength = getDistance(corner, previous)
        let toNextLength = getDistance(corner, next)
        guard toPreviousLength > 0, toNextLength > 0, radius >= 1 else {
            return nil
        }
        var outwardX = -(Double(previous.x - corner.x) / toPreviousLength + Double(next.x - corner.x) / toNextLength)
        var outwardY = -(Double(previous.y - corner.y) / toPreviousLength + Double(next.y - corner.y) / toNextLength)
        let outwardLength = hypot(outwardX, outwardY)
        guard outwardLength > 1e-6 else {
            return nil
        }
        outwardX /= outwardLength
        outwardY /= outwardLength
        let x = Double(corner.x)
        let y = Double(corner.y)
        let read = { (offsetX: Double, offsetY: Double) in luma.value(x: x + offsetX, y: y + offsetY) }
        let insideSamples = [0.3, 0.45, 0.6, 0.75, 0.9].map { read(-outwardX * radius * $0, -outwardY * radius * $0) }.sorted()
        let paper = insideSamples[insideSamples.count - 2]
        let outsideSamples = [1.6, 1.8, 2.0].map { read(outwardX * radius * $0, outwardY * radius * $0) }.sorted()
        let background = outsideSamples[1]
        guard paper - background >= minTipContrast else {
            return nil
        }
        let threshold = background + tipPaperShare * (paper - background)
        let steps = Int(radius.rounded(.up))
        var best: (x: Double, y: Double, reach: Double)?
        for row in -steps...steps {
            for column in -steps...steps {
                let offsetX = Double(column)
                let offsetY = Double(row)
                guard offsetX * offsetX + offsetY * offsetY <= radius * radius else {
                    continue
                }
                let reach = offsetX * outwardX + offsetY * outwardY
                if let best, reach <= best.reach {
                    continue
                }
                guard read(offsetX, offsetY) >= threshold,
                      read(offsetX - outwardX * tipBackingPixels / 4, offsetY - outwardY * tipBackingPixels / 4) >= threshold,
                      read(offsetX - outwardX * tipBackingPixels / 2, offsetY - outwardY * tipBackingPixels / 2) >= threshold,
                      read(offsetX - outwardX * tipBackingPixels, offsetY - outwardY * tipBackingPixels) >= threshold,
                      isNearMask(x + offsetX - outwardX * maskReach, y + offsetY - outwardY * maskReach)
                else {
                    continue
                }
                best = (offsetX, offsetY, reach)
            }
        }
        return best.map { CGPoint(x: x + $0.x, y: y + $0.y) }
    }

    // Reads the brightness along a line through the paper's edge, and the level between table and paper on that line, or nil
    // when the two are too alike to tell apart.
    private static func readPaperLevel(x: Double, y: Double, normalX: Double, normalY: Double, limit: Double, luma: LumaReader) -> (read: (Double) -> Double, threshold: Double)? {
        let read = { (distance: Double) in luma.value(x: x + normalX * distance, y: y + normalY * distance) }
        let insideSamples = [0.5, 0.75, 1.0, 1.25, 1.5].map { read(-limit * $0) }.sorted()
        let paper = insideSamples[insideSamples.count - 2]
        let outsideSamples = [1.6, 1.8, 2.0].map { read(limit * $0) }.sorted()
        let background = outsideSamples[1]
        guard paper - background >= minTipContrast else {
            return nil
        }
        return (read, background + tipPaperShare * (paper - background))
    }

    private static func findPaperBoundary(x: Double, y: Double, normalX: Double, normalY: Double, limit: Double, luma: LumaReader) -> Double? {
        guard let level = readPaperLevel(x: x, y: y, normalX: normalX, normalY: normalY, limit: limit, luma: luma) else {
            return nil
        }
        let read = level.read
        let threshold = level.threshold
        var distance = limit
        while distance >= -limit {
            if read(distance) >= threshold, read(distance - tipBackingPixels / 4) >= threshold, read(distance - tipBackingPixels / 2) >= threshold, read(distance - tipBackingPixels) >= threshold {
                return distance
            }
            distance -= 1
        }
        return nil
    }

    // An edge of the paper has paper-bright pixels just inside it and darker ones just outside. Returns nil when paper and
    // table are too alike to tell, and then any edge is accepted.
    private static func makePaperEdgeCheck(x: Double, y: Double, normalX: Double, normalY: Double, limit: Double, luma: LumaReader) -> ((Double) -> Bool)? {
        guard let level = readPaperLevel(x: x, y: y, normalX: normalX, normalY: normalY, limit: limit, luma: luma) else {
            return nil
        }
        let read = level.read
        let threshold = level.threshold
        return { distance in read(distance - tipBackingPixels) >= threshold && read(distance + tipBackingPixels) < threshold }
    }

    static func isPaperInside(corners: [DocumentCorner], luma: LumaReader, frameWidth: Double, frameHeight: Double) -> Bool {
        guard corners.count == 4 else {
            return false
        }
        let point = { (u: Double, v: Double) -> CGPoint in
            let top = (x: corners[0].x + (corners[1].x - corners[0].x) * u, y: corners[0].y + (corners[1].y - corners[0].y) * u)
            let bottom = (x: corners[3].x + (corners[2].x - corners[3].x) * u, y: corners[3].y + (corners[2].y - corners[3].y) * u)
            return CGPoint(x: (top.x + (bottom.x - top.x) * v) * frameWidth, y: (top.y + (bottom.y - top.y) * v) * frameHeight)
        }
        let isInFrame = { (p: CGPoint) in p.x >= 0 && p.y >= 0 && Double(p.x) < frameWidth && Double(p.y) < frameHeight }
        let read = { (p: CGPoint) in luma.value(x: Double(p.x), y: Double(p.y)) }
        let median = { (values: [Double]) -> Double in values.sorted()[values.count / 2] }

        let steps = (0..<7).map { paperSampleInset + (1 - 2 * paperSampleInset) * Double($0) / 6 }
        let inside = steps.flatMap { u in steps.map { v in read(point(u, v)) } }
        let insideLevel = median(inside)
        if insideLevel >= paperBrightLuma {
            return true
        }
        let along = (1...9).map { Double($0) / 10 }
        let ringPoints = along.flatMap { t in
            [point(t, -paperRingOffset), point(t, 1 + paperRingOffset), point(-paperRingOffset, t), point(1 + paperRingOffset, t)]
        }.filter(isInFrame)
        guard ringPoints.count >= minRingSamples else {
            return false
        }
        return insideLevel - median(ringPoints.map(read)) >= minPaperInsideContrast
    }

    static func getDistance(_ a: CGPoint, _ b: CGPoint) -> Double {
        return hypot(Double(b.x - a.x), Double(b.y - a.y))
    }

    private static func isSelfIntersecting(_ points: [CGPoint]) -> Bool {
        let count = points.count
        for first in 0..<count {
            for second in (first + 2)..<max(first + 2, count) {
                if first == 0 && second == count - 1 {
                    continue
                }
                if doSegmentsCross(points[first], points[(first + 1) % count], points[second], points[(second + 1) % count]) {
                    return true
                }
            }
        }
        return false
    }

    private static func doSegmentsCross(_ a: CGPoint, _ b: CGPoint, _ c: CGPoint, _ d: CGPoint) -> Bool {
        return computeTurn(c, d, a) * computeTurn(c, d, b) < 0 && computeTurn(a, b, c) * computeTurn(a, b, d) < 0
    }

    static func computeTurn(_ from: CGPoint, _ to: CGPoint, _ point: CGPoint) -> Double {
        return Double((to.x - from.x) * (point.y - from.y) - (to.y - from.y) * (point.x - from.x))
    }
}
