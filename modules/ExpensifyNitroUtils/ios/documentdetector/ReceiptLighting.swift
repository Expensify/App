import CoreImage
import Foundation
import NitroModules
import UIKit

enum ReceiptLighting {
    private static let cellShare = 1.0 / 40
    private static let minCellSize = 12
    private static let blocksPerCellSide = 3
    private static let smoothingPasses = 1
    static let litPaperPercentile = 0.9
    static let clippedLevel: Float = 250
    static let minLitPaper: Float = 1
    private static let maxGain: Float = 2.5
    private static let unchangedShare: Float = 0.04
    private static let paperChroma: CGFloat = 40
    private static let tableChroma: CGFloat = 70
    private static let blownOutLevel: CGFloat = 250
    private static let blownOutFade: CGFloat = 10
    private static let tableShare: Float = 0.55
    private static let paperShare: Float = 0.8
    private static let referenceDepth = 2
    private static let tableRunLevel: Float = 0.5
    private static let maxTableGap = 6
    private static let localPaperRadiusShare = 0.004
    private static let minLocalPaperRadius = 2
    private static let smoothingRange: Float = 0.15
    private static let minTint: Float = 0.8
    private static let maxTint: Float = 1.25
    private static let channels = 3
    private static let maxChannel: Float = 255
    private static let rgbaChannels = 4
    private static let lumaWeights = CIVector(x: ReceiptMorph.lumaRed, y: ReceiptMorph.lumaGreen, z: ReceiptMorph.lumaBlue, w: 0)

    // The Android filter works on the stored 8-bit values, so this context skips color management, which would otherwise
    // multiply linear light instead and lift shadows by a different amount.
    private static let context = CIContext(options: [
        .workingColorSpace: NSNull(),
        .outputColorSpace: NSNull(),
        .workingFormat: NSNumber(value: CIFormat.RGBAh.rawValue),
    ])

    static func even(_ uiImage: UIImage) throws -> UIImage {
        guard let cgImage = uiImage.cgImage, uiImage.imageOrientation == .up else {
            throw RuntimeError.error(withMessage: "evenLighting needs an upright image with its pixels in memory")
        }
        let startedAt = CFAbsoluteTimeGetCurrent()
        let width = cgImage.width
        let height = cgImage.height
        let cellSize = max(minCellSize, Int((Double(min(width, height)) * cellShare).rounded()))
        let gridWidth = (width + cellSize - 1) / cellSize
        let gridHeight = (height + cellSize - 1) / cellSize
        let image = CIImage(cgImage: cgImage)

        let (brightestBlocks, brightestColor) = try estimatePaper(image, width: width, height: height, cellSize: cellSize, gridWidth: gridWidth, gridHeight: gridHeight)
        let (paper, paperColor) = smoothPaper(brightestBlocks, color: brightestColor, gridWidth: gridWidth, gridHeight: gridHeight)
        let litPaper = getLitPaper(paper, gridWidth: gridWidth, gridHeight: gridHeight)
        guard litPaper >= minLitPaper else {
            throw RuntimeError.error(withMessage: "evenLighting found no lit paper")
        }
        let paperConfidence = getPaperConfidence(brightestBlocks, litPaper: litPaper, gridWidth: gridWidth, gridHeight: gridHeight)
        let cellGain = getCellGains(paper, paperConfidence: paperConfidence, litPaper: litPaper)
        let gain = spreadGains(cellGain, paperConfidence: paperConfidence, gridWidth: gridWidth, gridHeight: gridHeight)
        let glare = getCellGlare(paper, paperConfidence: paperConfidence, litPaper: litPaper)
        let tint = getCellTints(paper, color: paperColor, gain: cellGain, paperConfidence: paperConfidence, litPaper: litPaper, gridWidth: gridWidth, gridHeight: gridHeight)
        let gainMap = makeFullSizeMap(gain, cellSize: cellSize, gridWidth: gridWidth, gridHeight: gridHeight, height: height)
        let tintMap = makeFullSizeMap(tint, channelCount: channels, cellSize: cellSize, gridWidth: gridWidth, gridHeight: gridHeight, height: height)
        let glareMap = makeFullSizeMap(glare.map { $0 / maxChannel }, cellSize: cellSize, gridWidth: gridWidth, gridHeight: gridHeight, height: height)
        let luma = image.applyingFilter("CIColorMatrix", parameters: [
            "inputRVector": lumaWeights,
            "inputGVector": lumaWeights,
            "inputBVector": lumaWeights,
            "inputAVector": CIVector(x: 0, y: 0, z: 0, w: 1),
        ])
        // No pixel is lifted above the lit paper's brightness. The gain is spread over the neighboring cells, so beside a
        // shadow's hard edge the lit side gets the shadow's gain, and without this cap it would turn white. The cap is set by
        // the paper level nearby (see localPaper below), which fills in strokes, so print is lifted as much as its own paper.
        let scaledLevel = CGFloat(litPaper.rounded() / maxChannel) / CGFloat(maxGain)
        let scaledCeiling = CIImage(color: CIColor(red: scaledLevel, green: scaledLevel, blue: scaledLevel))
        let unscale = CIVector(x: CGFloat(maxGain), y: 0, z: 0, w: 0)
        let localPaperSide = 2 * max(minLocalPaperRadius, Int((Double(min(width, height)) * localPaperRadiusShare).rounded())) + 1
        // The darkest of the brightest values around each pixel fills strokes narrower than the square with their paper, but
        // keeps a shadow's edge where it is, so the shaded paper right beside the edge is capped by its own level.
        let localPaper = luma
            .clampedToExtent()
            .applyingFilter("CIMorphologyRectangleMaximum", parameters: ["inputWidth": localPaperSide, "inputHeight": localPaperSide])
            .applyingFilter("CIMorphologyRectangleMinimum", parameters: ["inputWidth": localPaperSide, "inputHeight": localPaperSide])
            .cropped(to: image.extent)
        let ceilingGain = localPaper
            .applyingFilter("CIDivideBlendMode", parameters: [kCIInputBackgroundImageKey: scaledCeiling])
            .applyingFilter("CIColorMatrix", parameters: [
                "inputRVector": unscale,
                "inputGVector": CIVector(x: 0, y: CGFloat(maxGain), z: 0, w: 0),
                "inputBVector": CIVector(x: 0, y: 0, z: CGFloat(maxGain), w: 0),
                "inputAVector": CIVector(x: 0, y: 0, z: 0, w: 1),
            ])
            .applyingFilter("CIMaximumCompositing", parameters: [kCIInputBackgroundImageKey: CIImage(color: CIColor(red: 1, green: 1, blue: 1))])
        let cappedGain = gainMap.applyingFilter("CIMinimumCompositing", parameters: [kCIInputBackgroundImageKey: ceilingGain])
        let addedLight = cappedGain
            .applyingFilter("CIColorMatrix", parameters: ["inputBiasVector": CIVector(x: -1, y: -1, z: -1, w: 0)])
            .applyingFilter("CIMultiplyCompositing", parameters: [kCIInputBackgroundImageKey: luma])
        let capped = addedLight
            .applyingFilter("CILinearDodgeBlendMode", parameters: [kCIInputBackgroundImageKey: image])
            .applyingFilter("CIMultiplyCompositing", parameters: [kCIInputBackgroundImageKey: tintMap])
        // Strongly colored pixels are the table showing through the paper's edge, such as wood, so they keep their value.
        let chroma = image.applyingFilter("CIMaximumComponent").applyingFilter("CIDifferenceBlendMode", parameters: [kCIInputBackgroundImageKey: image.applyingFilter("CIMinimumComponent")])
        let slope = CGFloat(maxChannel) / (tableChroma - paperChroma)
        let shareVector = CIVector(x: -slope, y: 0, z: 0, w: 0)
        let paperShare = chroma
            .applyingFilter("CIColorMatrix", parameters: [
                "inputRVector": shareVector,
                "inputGVector": shareVector,
                "inputBVector": shareVector,
                "inputAVector": CIVector(x: 0, y: 0, z: 0, w: 0),
                "inputBiasVector": CIVector(x: tableChroma / (tableChroma - paperChroma), y: tableChroma / (tableChroma - paperChroma), z: tableChroma / (tableChroma - paperChroma), w: 1),
            ])
            .applyingFilter("CIColorClamp")
        let lit = capped.applyingFilter("CIBlendWithMask", parameters: [kCIInputBackgroundImageKey: image, kCIInputMaskImageKey: paperShare])
        // Nothing is left under a blown-out pixel, so glare is taken off less the closer a pixel is to blown out.
        let visibleVector = CIVector(x: -CGFloat(maxChannel) / blownOutFade, y: 0, z: 0, w: 0)
        let visibleBias = blownOutLevel / blownOutFade
        let visibleShare = image
            .applyingFilter("CIMaximumComponent")
            .applyingFilter("CIColorMatrix", parameters: [
                "inputRVector": visibleVector,
                "inputGVector": visibleVector,
                "inputBVector": visibleVector,
                "inputAVector": CIVector(x: 0, y: 0, z: 0, w: 0),
                "inputBiasVector": CIVector(x: visibleBias, y: visibleBias, z: visibleBias, w: 1),
            ])
            .applyingFilter("CIColorClamp")
        let dimShare = visibleShare.applyingFilter("CIMultiplyCompositing", parameters: [kCIInputBackgroundImageKey: paperShare])
        // CISubtractBlendMode gives the background minus the input.
        let dimmed = glareMap.applyingFilter("CISubtractBlendMode", parameters: [kCIInputBackgroundImageKey: lit])
        let evened = dimmed.applyingFilter("CIBlendWithMask", parameters: [kCIInputBackgroundImageKey: lit, kCIInputMaskImageKey: dimShare]).cropped(to: image.extent)
        guard let output = context.createCGImage(evened, from: image.extent, format: .RGBA8, colorSpace: cgImage.colorSpace ?? CGColorSpace(name: CGColorSpace.sRGB)) else {
            throw RuntimeError.error(withMessage: "evenLighting could not render the receipt")
        }
        let durationMs = Int((CFAbsoluteTimeGetCurrent() - startedAt) * 1000)
        NSLog("%@", "ReceiptLighting evened \(width)x\(height), max gain \(gain.max() ?? 1), max glare \(glare.max() ?? 0) in \(durationMs)ms")
        return UIImage(cgImage: output, scale: 1, orientation: .up)
    }

    private static func makeFullSizeMap(_ values: [Float], channelCount: Int = 1, cellSize: Int, gridWidth: Int, gridHeight: Int, height: Int) -> CIImage {
        var pixels = [Float](repeating: 1, count: gridWidth * gridHeight * rgbaChannels)
        for cell in 0..<(gridWidth * gridHeight) {
            for channel in 0..<channels {
                pixels[cell * rgbaChannels + channel] = values[cell * channelCount + (channelCount == 1 ? 0 : channel)]
            }
        }
        let data = pixels.withUnsafeBufferPointer { Data(buffer: $0) }
        return CIImage(bitmapData: data, bytesPerRow: gridWidth * rgbaChannels * MemoryLayout<Float>.size, size: CGSize(width: gridWidth, height: gridHeight), format: .RGBAf, colorSpace: nil)
            .clampedToExtent()
            .samplingLinear()
            .transformed(by: CGAffineTransform(scaleX: CGFloat(cellSize), y: CGFloat(cellSize)))
            // Core Image's origin is the bottom left, so the grid, which is taller than the image, is moved down to line up the tops.
            .transformed(by: CGAffineTransform(translationX: 0, y: CGFloat(height - gridHeight * cellSize)))
    }

    private static func estimatePaper(_ image: CIImage, width: Int, height: Int, cellSize: Int, gridWidth: Int, gridHeight: Int) throws -> (paper: [Float], color: [Float]) {
        let blockSize = max(1, cellSize / blocksPerCellSide)
        let blocksWide = (width + blockSize - 1) / blockSize
        let blocksHigh = (height + blockSize - 1) / blockSize
        let verticalScale = Double(blocksHigh) / Double(height)
        let horizontalScale = Double(blocksWide) / Double(width)
        let shrunk = image.applyingFilter("CILanczosScaleTransform", parameters: [
            kCIInputScaleKey: verticalScale,
            kCIInputAspectRatioKey: horizontalScale / verticalScale,
        ])
        var blocks = [UInt8](repeating: 0, count: blocksWide * blocksHigh * rgbaChannels)
        context.render(shrunk.clampedToExtent(), toBitmap: &blocks, rowBytes: blocksWide * rgbaChannels, bounds: CGRect(x: 0, y: 0, width: blocksWide, height: blocksHigh), format: .RGBA8, colorSpace: nil)

        var paper = [Float](repeating: 0, count: gridWidth * gridHeight)
        var color = [Float](repeating: 0, count: gridWidth * gridHeight * channels)
        for cellY in 0..<gridHeight {
            let firstRow = cellY * cellSize / blockSize
            let lastRow = min(blocksHigh - 1, ((cellY + 1) * cellSize - 1) / blockSize)
            for cellX in 0..<gridWidth {
                let firstColumn = cellX * cellSize / blockSize
                let lastColumn = min(blocksWide - 1, ((cellX + 1) * cellSize - 1) / blockSize)
                var brightest: Float = 0
                for row in firstRow...max(firstRow, lastRow) {
                    for column in firstColumn...max(firstColumn, lastColumn) {
                        let offset = (row * blocksWide + column) * rgbaChannels
                        let luma = Float(blocks[offset]) * Float(lumaWeights.x) + Float(blocks[offset + 1]) * Float(lumaWeights.y) + Float(blocks[offset + 2]) * Float(lumaWeights.z)
                        if luma > brightest {
                            brightest = luma
                            for channel in 0..<channels {
                                color[(cellY * gridWidth + cellX) * channels + channel] = Float(blocks[offset + channel])
                            }
                        }
                    }
                }
                paper[cellY * gridWidth + cellX] = brightest
            }
        }
        return (paper, color)
    }

    private static func getPaperConfidence(_ paper: [Float], litPaper: Float, gridWidth: Int, gridHeight: Int) -> [Float] {
        let tableLevel = tableShare * litPaper
        let paperLevel = paperShare * litPaper
        let hasReference = gridWidth > 2 * referenceDepth && gridHeight > 2 * referenceDepth
        let darkness = { (index: Int) -> Float in
            let belowLitPaper = min(max((paper[index] - tableLevel) / (paperLevel - tableLevel), 0), 1)
            guard hasReference else {
                return belowLitPaper
            }
            // A shadow that reaches the crop edge darkens the paper further in as much as the edge, while the table stays
            // much darker than that paper, even in the shade. So a cell only counts as table when it is also dark next to
            // the cell two steps further in, and a shaded paper edge is lifted like the rest of the shadow.
            let referenceX = min(max(index % gridWidth, referenceDepth), gridWidth - 1 - referenceDepth)
            let referenceY = min(max(index / gridWidth, referenceDepth), gridHeight - 1 - referenceDepth)
            let share = paper[index] / max(minLitPaper, paper[referenceY * gridWidth + referenceX])
            return max(belowLitPaper, min(max((share - tableShare) / (paperShare - tableShare), 0), 1))
        }
        // Dark cells on the grid's edge are the table around the receipt. A cell beside one may hold table too where the
        // paper's edge is crumpled, so it is weighted by its own darkness; cells further in count fully as paper.
        var edge = paper.indices.map { isEdgeCell($0, gridWidth: gridWidth, gridHeight: gridHeight) ? darkness($0) : 1 }
        fillShortTableRuns(&edge, gridWidth: gridWidth, gridHeight: gridHeight)
        return paper.indices.map { index in
            let cellX = index % gridWidth
            let cellY = index / gridWidth
            var touchesTable = false
            for neighborY in max(0, cellY - 1)...min(gridHeight - 1, cellY + 1) {
                for neighborX in max(0, cellX - 1)...min(gridWidth - 1, cellX + 1) {
                    touchesTable = touchesTable || edge[neighborY * gridWidth + neighborX] < 1
                }
            }
            return isEdgeCell(index, gridWidth: gridWidth, gridHeight: gridHeight) || !touchesTable ? edge[index] : darkness(index)
        }
    }

    private static func smoothPaper(_ brightestBlocks: [Float], color: [Float], gridWidth: Int, gridHeight: Int) -> (paper: [Float], color: [Float]) {
        var paper = brightestBlocks
        var paperColor = color
        for _ in 0..<smoothingPasses {
            var smoothed = paper
            var smoothedColor = [Float](repeating: 0, count: paperColor.count)
            for cellY in 0..<gridHeight {
                for cellX in 0..<gridWidth {
                    let cell = cellY * gridWidth + cellX
                    let own = paper[cell]
                    var sum: Float = 0
                    var count: Float = 0
                    for neighborY in max(0, cellY - 1)...min(gridHeight - 1, cellY + 1) {
                        for neighborX in max(0, cellX - 1)...min(gridWidth - 1, cellX + 1) {
                            let neighborCell = neighborY * gridWidth + neighborX
                            let neighbor = paper[neighborCell]
                            if abs(neighbor - own) <= smoothingRange * own {
                                sum += neighbor
                                for channel in 0..<channels {
                                    smoothedColor[cell * channels + channel] += paperColor[neighborCell * channels + channel]
                                }
                                count += 1
                            }
                        }
                    }
                    smoothed[cell] = sum / count
                    for channel in 0..<channels {
                        smoothedColor[cell * channels + channel] /= count
                    }
                }
            }
            paper = smoothed
            paperColor = smoothedColor
        }
        return (paper, paperColor)
    }

    private static func getCellTints(_ paper: [Float], color: [Float], gain: [Float], paperConfidence: [Float], litPaper: Float, gridWidth: Int, gridHeight: Int) -> [Float] {
        let hasInterior = gridWidth > 2 && gridHeight > 2
        var litColor = [Float](repeating: 0, count: channels)
        var litCount: Float = 0
        for index in paper.indices where paper[index] >= (1 - unchangedShare) * litPaper && paper[index] < clippedLevel && isAwayFromEdge(index, hasInterior: hasInterior, gridWidth: gridWidth, gridHeight: gridHeight) {
            for channel in 0..<channels {
                litColor[channel] += color[index * channels + channel] / max(1, paper[index])
            }
            litCount += 1
        }
        var tint = [Float](repeating: 1, count: paper.count * channels)
        guard litCount > 0 else {
            return tint
        }
        for index in paper.indices {
            let liftShare = getLiftShare(paper[index], litPaper: litPaper) * paperConfidence[index]
            let liftedBrightness = max(1, paper[index] * gain[index])
            for channel in 0..<channels {
                let liftedChannel = color[index * channels + channel] + paper[index] * (gain[index] - 1)
                let cellShare = liftedChannel / liftedBrightness
                let fullTint = min(max((litColor[channel] / litCount) / max(0.01, cellShare), minTint), maxTint)
                tint[index * channels + channel] = 1 + (fullTint - 1) * liftShare
            }
        }
        return tint
    }

    // Where a shadow's tip reaches the crop edge it can be narrower than the reference distance, so a few edge cells there
    // look like table. Table runs along the edge, so a short run of table cells with paper on both sides is paper.
    private static func fillShortTableRuns(_ confidence: inout [Float], gridWidth: Int, gridHeight: Int) {
        let sides: [[Int]] = [
            Array(0..<gridWidth),
            (0..<gridWidth).map { (gridHeight - 1) * gridWidth + $0 },
            (0..<gridHeight).map { $0 * gridWidth },
            (0..<gridHeight).map { $0 * gridWidth + gridWidth - 1 },
        ]
        for side in sides {
            var start = 0
            while start < side.count {
                guard confidence[side[start]] < tableRunLevel else {
                    start += 1
                    continue
                }
                var end = start
                while end + 1 < side.count && confidence[side[end + 1]] < tableRunLevel {
                    end += 1
                }
                if start > 0 && end < side.count - 1 && end - start < maxTableGap {
                    let fill = min(confidence[side[start - 1]], confidence[side[end + 1]])
                    for position in start...end {
                        confidence[side[position]] = fill
                    }
                }
                start = end + 1
            }
        }
    }

    // Each cell takes the largest gain around it, weighted by how sure it is to be paper. Blending the gain between cells
    // would leave the shaded side of a shadow's hard edge only partly lifted, a dark band along the edge.
    private static func spreadGains(_ gain: [Float], paperConfidence: [Float], gridWidth: Int, gridHeight: Int) -> [Float] {
        return gain.indices.map { index in
            let cellX = index % gridWidth
            let cellY = index / gridWidth
            var largest: Float = 1
            for neighborY in max(0, cellY - 1)...min(gridHeight - 1, cellY + 1) {
                for neighborX in max(0, cellX - 1)...min(gridWidth - 1, cellX + 1) {
                    largest = max(largest, gain[neighborY * gridWidth + neighborX])
                }
            }
            return max(gain[index], 1 + (largest - 1) * paperConfidence[index])
        }
    }

    private static func isEdgeCell(_ index: Int, gridWidth: Int, gridHeight: Int) -> Bool {
        let cellX = index % gridWidth
        let cellY = index / gridWidth
        return cellX == 0 || cellY == 0 || cellX == gridWidth - 1 || cellY == gridHeight - 1
    }

    private static func isAwayFromEdge(_ index: Int, hasInterior: Bool, gridWidth: Int, gridHeight: Int) -> Bool {
        return !hasInterior || !isEdgeCell(index, gridWidth: gridWidth, gridHeight: gridHeight)
    }

    private static func getLitPaper(_ paper: [Float], gridWidth: Int, gridHeight: Int) -> Float {
        let hasInterior = gridWidth > 2 && gridHeight > 2
        let litCandidates = paper.indices
            .filter { isAwayFromEdge($0, hasInterior: hasInterior, gridWidth: gridWidth, gridHeight: gridHeight) && paper[$0] < clippedLevel }
            .map { paper[$0] }
            .sorted()
        guard !litCandidates.isEmpty else {
            return maxChannel
        }
        return litCandidates[min(litCandidates.count - 1, Int(Double(litCandidates.count) * litPaperPercentile))]
    }

    private static func getCellGlare(_ paper: [Float], paperConfidence: [Float], litPaper: Float) -> [Float] {
        return paper.indices.map { index in
            // Glare is taken off only above the same unchanged band as the lift, fully from twice its width.
            let dimShare = min(max((paper[index] / litPaper - 1 - unchangedShare) / unchangedShare, 0), 1)
            return max(0, paper[index] - litPaper) * dimShare * paperConfidence[index]
        }
    }

    private static func getCellGains(_ paper: [Float], paperConfidence: [Float], litPaper: Float) -> [Float] {
        return paper.indices.map { index in
            let fullGain = min(max(litPaper / max(1, paper[index]), 1), maxGain)
            return 1 + (fullGain - 1) * getLiftShare(paper[index], litPaper: litPaper) * paperConfidence[index]
        }
    }

    private static func getLiftShare(_ paper: Float, litPaper: Float) -> Float {
        return min(max((1 - unchangedShare - paper / litPaper) / unchangedShare, 0), 1)
    }
}
