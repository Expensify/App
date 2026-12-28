import Foundation
import UIKit
import Vision

struct ReceiptCleanUpResult {
    let image: UIImage
    let lightingDurationMs: Int
    let tonesDurationMs: Int
    let textDurationMs: Int
    let textLines: Int
    let dewarpOutcome: String
    let smudgeOutcome: String
    let fingerMarks: Int
}

enum ReceiptCleanUp {
    struct DewarpStep {
        let image: UIImage
        let base: ReceiptBitmap?
        let text: TextMap?
        let outcome: String
    }

    private static let failedStepDurationMs = -1

    private static let dewarpText = "text"
    private static let dewarpGlyph = "glyph"
    private static let dewarpDeclined = "declined"
    private static let dewarpSkipped = "skipped"
    private static let dewarpFailed = "failed"
    private static let smudgeSkippedNoMap = "skippedNoMap"
    private static let smudgeSkippedNoTones = "skippedNoTones"
    private static let smudgeSkippedTime = "skippedTime"
    private static let smudgeFailed = "failed"

    static func run(_ uiImage: UIImage, budget: ReceiptBudget) -> ReceiptCleanUpResult {
        let startedAt = CFAbsoluteTimeGetCurrent()
        let source = readCrop(uiImage)

        var text: TextMap?
        var textDurationMs = 0
        // Nothing bounds a find once it runs, and the first one waits for Vision to load its recognizer (seconds), which
        // would pass the capture's time limit. Until the warm-up has loaded it the map is skipped (0), as with no time left.
        // start() only does something when open() has not already started the warm-up.
        let isTextReady = ReceiptWarmUp.isReady
        if !isTextReady {
            ReceiptWarmUp.start()
        }
        if isTextReady, budget.fits(ReceiptBudget.textCostMs) {
            text = source.flatMap { ReceiptText.find($0) }
            textDurationMs = text?.durationMs ?? failedStepDurationMs
        }
        let usableText = text.flatMap { $0.lines.count >= ReceiptText.minTextLines ? $0 : nil }

        var straightened = DewarpStep(image: uiImage, base: source, text: usableText, outcome: dewarpSkipped)
        let dewarpStartedAt = CFAbsoluteTimeGetCurrent()
        if budget.fits(ReceiptBudget.dewarpCostMs) {
            do {
                straightened = try dewarp(uiImage, source: source, text: usableText)
            } catch {
                NSLog("%@", "ReceiptDewarp could not render the straightened receipt, keeping the crop: \(error)")
                straightened = DewarpStep(image: uiImage, base: source, text: usableText, outcome: dewarpFailed)
            }
        }
        let dewarpDurationMs = ReceiptClock.ms(since: dewarpStartedAt)
        var current = straightened.image
        let placedText = straightened.text
        let dewarpOutcome = straightened.outcome

        let report = { (image: UIImage, lightingDurationMs: Int, tonesDurationMs: Int, smudgeOutcome: String, fingerMarks: Int) -> ReceiptCleanUpResult in
            NSLog(
                "%@",
                "ReceiptEnhance cleanUp: text \(textDurationMs)ms lines=\(text?.lines.count ?? 0), dewarp \(dewarpOutcome) \(dewarpDurationMs)ms, "
                    + "lighting \(lightingDurationMs)ms, tones \(tonesDurationMs)ms, smudge \(smudgeOutcome), fingers \(fingerMarks), "
                    + "total \(ReceiptClock.ms(since: startedAt))ms"
            )
            return ReceiptCleanUpResult(
                image: image,
                lightingDurationMs: lightingDurationMs,
                tonesDurationMs: tonesDurationMs,
                textDurationMs: textDurationMs,
                textLines: text?.lines.count ?? 0,
                dewarpOutcome: dewarpOutcome,
                smudgeOutcome: smudgeOutcome,
                fingerMarks: fingerMarks
            )
        }

        let lightingStartedAt = CFAbsoluteTimeGetCurrent()
        var lit: UIImage
        do {
            lit = try lightAndClearTable(current, base: straightened.base)
        } catch {
            NSLog("%@", "ReceiptLighting failed, keeping the image before the lighting: \(error)")
            return report(current, failedStepDurationMs, failedStepDurationMs, smudgeSkippedNoTones, 0)
        }
        let lightingDurationMs = ReceiptClock.ms(since: lightingStartedAt)
        if let placedText {
            if budget.fitsBeforeTones(ReceiptBudget.shadingCostMs) {
                do {
                    lit = try ReceiptShading.flatten(lit, text: placedText)
                } catch {
                    NSLog("%@", "ReceiptShading failed, keeping the lit image: \(error)")
                }
            } else {
                NSLog("%@", "ReceiptShading skipped: \(budget.remainingMs) ms left")
            }
        }

        let tonesStartedAt = CFAbsoluteTimeGetCurrent()
        let toned: UIImage
        do {
            toned = try ReceiptTones.enhance(lit)
        } catch {
            NSLog("%@", "ReceiptTones failed, keeping the lit image: \(error)")
            return report(lit, lightingDurationMs, failedStepDurationMs, smudgeSkippedNoTones, 0)
        }
        let tonesDurationMs = ReceiptClock.ms(since: tonesStartedAt)
        current = toned

        var smudgeOutcome = smudgeSkippedNoMap
        if let placedText {
            if budget.fitsAfterTones(ReceiptBudget.smudgeCostMs + ReceiptBudget.imageConversionCostMs) {
                (current, smudgeOutcome) = fadeSmudges(current, text: placedText)
            } else {
                smudgeOutcome = smudgeSkippedTime
            }
        }
        var fingerMarks = 0
        if let placedText, budget.fitsAfterTones(ReceiptBudget.fingerCostMs + ReceiptBudget.imageConversionCostMs) {
            (current, fingerMarks) = whitenFingerMarks(current, text: placedText)
        }
        if budget.fitsAfterTones(ReceiptBudget.edgeCleanCostMs + ReceiptBudget.imageConversionCostMs) {
            current = cleanEdges(current, text: placedText)
        } else {
            NSLog("%@", "ReceiptEdgeClean skipped, no time left before the deadline")
        }
        return report(current, lightingDurationMs, tonesDurationMs, smudgeOutcome, fingerMarks)
    }

    static func readCrop(_ uiImage: UIImage) -> ReceiptBitmap? {
        do {
            return try ReceiptBitmap(uiImage)
        } catch {
            NSLog("%@", "ReceiptEnhance could not read the crop, skipping the steps that need its pixels: \(error)")
            return nil
        }
    }

    static func dewarp(_ uiImage: UIImage, source: ReceiptBitmap?, text: TextMap?) throws -> DewarpStep {
        guard let source else {
            return DewarpStep(image: uiImage, base: nil, text: text, outcome: dewarpFailed)
        }
        let dewarped: Dewarped?
        do {
            dewarped = try ReceiptDewarp.dewarp(uiImage, source: source, text: text)
        } catch {
            NSLog("%@", "ReceiptDewarp failed, keeping the crop: \(error)")
            return DewarpStep(image: uiImage, base: source, text: text, outcome: dewarpFailed)
        }
        guard let dewarped else {
            return DewarpStep(image: uiImage, base: source, text: text, outcome: dewarpDeclined)
        }
        return DewarpStep(
            image: try dewarped.image.makeImage(),
            base: dewarped.image,
            text: dewarped.text,
            outcome: dewarped.rowSource == ReceiptDewarp.rowSourceText ? dewarpText : dewarpGlyph
        )
    }

    static func lightAndClearTable(_ uiImage: UIImage, base: ReceiptBitmap?) throws -> UIImage {
        let lit = try ReceiptLighting.even(uiImage)
        guard let base else {
            return lit
        }
        do {
            var target = try ReceiptBitmap(lit)
            if ReceiptTable.paintWhite(base, &target) > 0 {
                return try target.makeImage()
            }
        } catch {
            NSLog("%@", "ReceiptTable failed, keeping the table: \(error)")
        }
        return lit
    }

    static func cleanEdges(_ toned: UIImage, text: TextMap?) -> UIImage {
        do {
            if let cleaned = ReceiptEdgeClean.clean(try ReceiptBitmap(toned), text: text) {
                return try cleaned.makeImage()
            }
        } catch {
            NSLog("%@", "ReceiptEdgeClean failed, keeping the toned image: \(error)")
        }
        return toned
    }

    private static func fadeSmudges(_ toned: UIImage, text: TextMap) -> (UIImage, String) {
        do {
            let result = ReceiptSmudge.fade(try ReceiptBitmap(toned), text: text)
            guard let faded = result.image else {
                return (toned, result.outcome)
            }
            return (try faded.makeImage(), result.outcome)
        } catch {
            NSLog("%@", "ReceiptSmudge failed, keeping the toned image: \(error)")
            return (toned, smudgeFailed)
        }
    }

    private static func whitenFingerMarks(_ image: UIImage, text: TextMap) -> (UIImage, Int) {
        do {
            let result = ReceiptEdgeClean.whitenIntrusions(try ReceiptBitmap(image), text: text)
            guard let whitened = result.image else {
                return (image, 0)
            }
            return (try whitened.makeImage(), result.count)
        } catch {
            NSLog("%@", "ReceiptEdgeClean finger marks failed, keeping the image: \(error)")
            return (image, 0)
        }
    }
}
