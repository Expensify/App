import CoreVideo
import Foundation
import NitroImage
import NitroModules
import UIKit
import Vision

/**
 * Finds the receipt in the scan camera's frames on iOS. Runs Vision's document segmentation on each camera buffer, moves
 * the four corners onto the paper, and bends the shape onto the paper's real edge for the outline drawn in JS.
 */
final class HybridDocumentDetectorModule: HybridDocumentDetectorModuleSpec {
    // The size the live camera frames arrive at, which the detection's pixel distances are tuned for.
    private static let stillLongSide = 1920.0

    private let sequenceHandler = VNSequenceRequestHandler()
    private let request = VNDetectDocumentSegmentationRequest()

    public var memorySize: Int { MemoryLayout<HybridDocumentDetectorModule>.size }

    func detect(pixelBuffer: UInt64) throws -> DetectedDocument? {
        guard let rawPointer = UnsafeRawPointer(bitPattern: UInt(pixelBuffer)) else {
            return nil
        }
        // VisionCamera NativeBuffer pointers carry a +1 retain that the JS caller releases, so the buffer is only borrowed here.
        let buffer = Unmanaged<CVPixelBuffer>.fromOpaque(rawPointer).takeUnretainedValue()

        // AVFoundation's device-point conversion expects the raw buffer's (sensor) orientation, which `.up` keeps.
        try sequenceHandler.perform([request], on: buffer, orientation: .up)
        return DocumentMask.readDocument(request.results?.first, in: buffer)
    }

    func detectYuv(frame: YuvFrame) throws -> DetectedDocument? {
        return nil
    }

    private var lastOwner = 0.0

    func open() throws -> Double {
        // Loads Vision's text recognizer before the first capture needs it, as the Android open() warms up its steps.
        ReceiptWarmUp.start()
        lastOwner += 1
        return lastOwner
    }

    func release(owner: Double) throws {}

    func detectInImage(image: (any HybridImageSpec), outline: [DocumentCorner]?) throws -> Promise<DetectedDocument?> {
        guard let uiImage = (image as? NativeImage)?.uiImage else {
            throw RuntimeError.error(withMessage: "detectInImage needs an Image from react-native-nitro-image")
        }
        return Promise.async(.userInitiated) {
            let startedAt = CFAbsoluteTimeGetCurrent()
            guard let buffer = ReceiptStill.makeUprightBuffer(uiImage, longSide: Self.stillLongSide) else {
                return nil
            }
            let frameWidth = Double(CVPixelBufferGetWidth(buffer))
            let frameHeight = Double(CVPixelBufferGetHeight(buffer))
            var found: DetectedDocument?
            var isFromOutline = false
            var isLargestOfSeveral = false
            if let outline, let region = DocumentMask.getOutlineRegion(outline, frameWidth: frameWidth, frameHeight: frameHeight) {
                // The user saw the outline on this receipt. Searching the rest of the photo could crop a different paper, so a
                // miss here keeps the photo as taken.
                found = try DocumentMask.detectInRegion(region, of: buffer)
                isFromOutline = true
            } else {
                let stillRequest = VNDetectDocumentSegmentationRequest()
                try VNImageRequestHandler(cvPixelBuffer: buffer, orientation: .up).perform([stillRequest])
                found = DocumentMask.readDocument(stillRequest.results?.first, in: buffer, isStill: true)
                if found != nil,
                   let observation = stillRequest.results?.first,
                   let region = DocumentMask.findLargestOfSeveralSheets(observation, frameWidth: frameWidth, frameHeight: frameHeight),
                   let sheet = try DocumentMask.detectInRegion(region, of: buffer) {
                    found = sheet
                    isLargestOfSeveral = true
                }
            }
            var isPaperLook = true
            if let current = found {
                isPaperLook = LumaReader.read(buffer) { luma in
                    DocumentOutline.isPaperInside(corners: current.corners, luma: luma, frameWidth: frameWidth, frameHeight: frameHeight)
                } ?? true
                if !isPaperLook {
                    found = nil
                }
            }
            // On a wooden table the outline's edge search catches grain lines running beside the receipt's long sides, and
            // the crop would widen to them. The corners are already moved onto the paper's edge, so the crop uses them alone.
            let document = found.map {
                DetectedDocument(corners: $0.corners, confidence: $0.confidence, outline: nil)
            }
            let durationMs = Int((CFAbsoluteTimeGetCurrent() - startedAt) * 1000)
            NSLog("%@", "DocumentDetector still \(Int(uiImage.size.width))x\(Int(uiImage.size.height)): confidence \(document?.confidence ?? 0), from outline \(isFromOutline), largest of several \(isLargestOfSeveral), paper look \(isPaperLook) in \(durationMs)ms")
            return document
        }
    }

    func warpImage(image: (any HybridImageSpec), quad: [DocumentCorner], maxLongSide: Double) throws -> Promise<(any HybridImageSpec)> {
        guard let uiImage = (image as? NativeImage)?.uiImage else {
            throw RuntimeError.error(withMessage: "warpImage needs an Image from react-native-nitro-image")
        }
        guard quad.count == 4 else {
            throw RuntimeError.error(withMessage: "warpImage needs 4 corners, got \(quad.count)")
        }
        return Promise.async(.userInitiated) {
            return ReceiptImage(uiImage: try ReceiptStill.warp(uiImage, quad: quad, maxLongSide: maxLongSide))
        }
    }

    func evenLighting(image: (any HybridImageSpec)) throws -> Promise<(any HybridImageSpec)> {
        guard let uiImage = (image as? NativeImage)?.uiImage else {
            throw RuntimeError.error(withMessage: "evenLighting needs an Image from react-native-nitro-image")
        }
        return Promise.async(.userInitiated) {
            return ReceiptImage(uiImage: try ReceiptLighting.even(uiImage))
        }
    }

    func cleanUpReceipt(image: (any HybridImageSpec), timeBudgetMs: Double) throws -> Promise<CleanedReceipt> {
        guard let uiImage = (image as? NativeImage)?.uiImage else {
            throw RuntimeError.error(withMessage: "cleanUpReceipt needs an Image from react-native-nitro-image")
        }
        let budget = ReceiptBudget(timeBudgetMs: timeBudgetMs)
        return Promise.async(.userInitiated) {
            let result = ReceiptCleanUp.run(uiImage, budget: budget)
            return CleanedReceipt(
                image: ReceiptImage(uiImage: result.image),
                lightingDurationMs: Double(result.lightingDurationMs),
                tonesDurationMs: Double(result.tonesDurationMs),
                textDurationMs: Double(result.textDurationMs),
                textLines: Double(result.textLines),
                dewarpOutcome: result.dewarpOutcome,
                smudgeOutcome: result.smudgeOutcome,
                fingerMarks: Double(result.fingerMarks)
            )
        }
    }

    var isEnhanceAndSaveSupported: Bool {
        false
    }

    func enhanceAndSaveReceipt(image: (any HybridImageSpec), minConfidence: Double, maxLongSide: Double, path: String, quality: Double, outline: [DocumentCorner]?, timeLimitMs: Double) throws -> Promise<SavedReceipt?> {
        return Promise.rejected(withError: RuntimeError.error(withMessage: "enhanceAndSaveReceipt is not supported on iOS"))
    }

    func enhanceTones(image: (any HybridImageSpec)) throws -> Promise<(any HybridImageSpec)> {
        guard let uiImage = (image as? NativeImage)?.uiImage else {
            throw RuntimeError.error(withMessage: "enhanceTones needs an Image from react-native-nitro-image")
        }
        return Promise.async(.userInitiated) {
            return ReceiptImage(uiImage: try ReceiptTones.enhance(uiImage))
        }
    }
}
