package com.margelo.nitro.utils

import android.graphics.Bitmap
import android.os.SystemClock
import android.util.Log

class ReceiptCleanUpResult(
    val image: Bitmap?,
    val lightingDurationMs: Long,
    val tonesDurationMs: Long,
    val textDurationMs: Long,
    val textLines: Int,
    val dewarpOutcome: String,
    val smudgeOutcome: String,
    val fingerMarks: Int,
)

object ReceiptCleanUp {
    private const val TAG = "DocumentDetector"
    private const val FAILED_STEP_DURATION = -1L

    private const val DEWARP_TEXT = "text"
    private const val DEWARP_GLYPH = "glyph"
    private const val DEWARP_DECLINED = "declined"
    private const val DEWARP_SKIPPED = "skipped"
    private const val DEWARP_FAILED = "failed"
    private const val SMUDGE_SKIPPED_NO_MAP = "skippedNoMap"
    private const val SMUDGE_SKIPPED_NO_TONES = "skippedNoTones"
    private const val SMUDGE_SKIPPED_TIME = "skippedTime"
    private const val SMUDGE_FAILED = "failed"

    inline fun <T> attempt(tag: String, fallback: String, block: () -> T): T? =
        try {
            block()
        } catch (error: Throwable) {
            Log.w(tag, "failed (${error.javaClass.simpleName}), $fallback: ${error.message}")
            null
        }

    fun lightAndClearTable(base: Bitmap): Bitmap? {
        val lit = attempt("ReceiptLighting", "keeping the image before the lighting") { ReceiptLighting.even(base) } ?: return null
        val target = if (lit.isMutable) lit else attempt("ReceiptTable", "keeping the table") { lit.copy(Bitmap.Config.ARGB_8888, true) }?.also { lit.recycle() }
        if (target != null) {
            attempt("ReceiptTable", "keeping the table") { ReceiptTable.paintWhite(base, target) }
        }
        return target ?: lit
    }

    fun run(source: Bitmap, budget: ReceiptBudget): ReceiptCleanUpResult {
        var current = source
        val use = { next: Bitmap ->
            if (current !== source && current !== next) current.recycle()
            current = next
        }
        try {
            val isTextInBudget = budget.fits(ReceiptBudget.TEXT_COST_MS)
            val text = if (isTextInBudget) ReceiptText.find(source) else null
            val textDurationMs = when {
                text != null -> text.durationMs
                isTextInBudget -> FAILED_STEP_DURATION
                else -> 0L
            }
            val usableText = text?.takeIf { it.lines.size >= ReceiptText.MIN_TEXT_LINES }

            var placedText = usableText
            val dewarpStartedAt = SystemClock.elapsedRealtime()
            val dewarpOutcome = if (!budget.fits(ReceiptBudget.DEWARP_COST_MS)) {
                DEWARP_SKIPPED
            } else {
                try {
                    ReceiptDewarp.dewarp(current, usableText)?.let { straightened ->
                        use(straightened.image)
                        placedText = straightened.text
                        if (straightened.rowSource == ReceiptDewarp.ROW_SOURCE_TEXT) DEWARP_TEXT else DEWARP_GLYPH
                    } ?: DEWARP_DECLINED
                } catch (error: Throwable) {
                    Log.w("ReceiptDewarp", "failed (${error.javaClass.simpleName}), keeping the crop: ${error.message}")
                    DEWARP_FAILED
                }
            }
            val dewarpDurationMs = SystemClock.elapsedRealtime() - dewarpStartedAt

            val lightingStartedAt = SystemClock.elapsedRealtime()
            val lit = lightAndClearTable(current)
            val lightingDurationMs = if (lit != null) SystemClock.elapsedRealtime() - lightingStartedAt else FAILED_STEP_DURATION
            var tonesDurationMs = FAILED_STEP_DURATION
            var smudgeOutcome = SMUDGE_SKIPPED_NO_TONES
            var fingerMarks = 0
            if (lit != null) {
                use(lit)
                val shadingText = placedText
                if (shadingText != null) {
                    if (budget.fitsBeforeTones(ReceiptBudget.SHADING_COST_MS)) {
                        attempt("ReceiptShading", "keeping the lit image") { ReceiptShading.flatten(current, shadingText) }?.let(use)
                    } else {
                        Log.i(TAG, "ReceiptShading skipped: ${budget.remainingMs} ms left")
                    }
                }
                val tonesStartedAt = SystemClock.elapsedRealtime()
                attempt("ReceiptTones", "keeping the lit image") { ReceiptTones.enhance(current) }?.let { toned ->
                    tonesDurationMs = SystemClock.elapsedRealtime() - tonesStartedAt
                    use(toned)
                    val movedText = placedText
                    smudgeOutcome = when {
                        movedText == null -> SMUDGE_SKIPPED_NO_MAP
                        !budget.fitsAfterTones(ReceiptBudget.SMUDGE_COST_MS + ReceiptBudget.IMAGE_CONVERSION_COST_MS) -> SMUDGE_SKIPPED_TIME
                        else -> fadeSmudges(current, movedText).let { (faded, outcome) ->
                            use(faded)
                            outcome
                        }
                    }
                    if (movedText != null && budget.fitsAfterTones(ReceiptBudget.FINGER_COST_MS + ReceiptBudget.IMAGE_CONVERSION_COST_MS)) {
                        whitenFingerMarks(current, movedText).let { (whitened, marks) ->
                            use(whitened)
                            fingerMarks = marks
                        }
                    }
                    if (budget.fitsAfterTones(ReceiptBudget.EDGE_CLEAN_COST_MS + ReceiptBudget.IMAGE_CONVERSION_COST_MS)) {
                        attempt("ReceiptEdgeClean", "keeping the toned image") { ReceiptEdgeClean.clean(current, movedText) }?.let(use)
                    } else {
                        Log.i(TAG, "ReceiptEdgeClean skipped, no time left before the deadline")
                    }
                }
            }
            Log.i(
                TAG,
                "cleanUp: text ${textDurationMs}ms lines=${text?.lines?.size ?: 0}, dewarp $dewarpOutcome ${dewarpDurationMs}ms, " +
                    "lighting ${lightingDurationMs}ms, tones ${tonesDurationMs}ms, smudge $smudgeOutcome, fingers $fingerMarks",
            )
            val image = current.takeIf { it !== source }
            return ReceiptCleanUpResult(
                image,
                lightingDurationMs,
                tonesDurationMs,
                textDurationMs,
                text?.lines?.size ?: 0,
                dewarpOutcome,
                smudgeOutcome,
                fingerMarks,
            )
        } catch (error: Throwable) {
            if (current !== source) current.recycle()
            throw error
        }
    }

    private fun fadeSmudges(toned: Bitmap, text: TextMap): Pair<Bitmap, String> {
        val result = attempt("ReceiptSmudge", "keeping the toned image") { ReceiptSmudge.fade(toned, text) } ?: return toned to SMUDGE_FAILED
        return (result.image ?: toned) to result.outcome
    }

    private fun whitenFingerMarks(image: Bitmap, text: TextMap): Pair<Bitmap, Int> {
        val result = attempt("ReceiptEdgeClean", "keeping the image") { ReceiptEdgeClean.whitenIntrusions(image, text) } ?: return image to 0
        return (result.image ?: image) to result.count
    }
}
