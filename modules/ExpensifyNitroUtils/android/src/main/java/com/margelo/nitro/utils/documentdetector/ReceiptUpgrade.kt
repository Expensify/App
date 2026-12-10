package com.margelo.nitro.utils

import android.graphics.Bitmap
import android.os.SystemClock
import android.util.Log
import java.io.FileOutputStream
import java.io.IOException
import kotlin.math.roundToInt

internal object ReceiptUpgrade {
    fun enhanceAndSave(detector: HybridDocumentDetectorModule, photo: Bitmap, minConfidence: Double, maxLongSide: Double, path: String, quality: Double, outline: Array<DocumentCorner>?): SavedReceipt? {
        val startedAt = SystemClock.elapsedRealtime()
        val budget = ReceiptBudget(startedAt + UPGRADE_TIME_BUDGET_MS)
        val detection = ReceiptCleanUp.attempt(TAG, "keeping the photo") {
            val owner = detector.open()
            try {
                detector.detectStill(photo, outline)
            } finally {
                detector.release(owner)
            }
        }
        val detectDurationMs = SystemClock.elapsedRealtime() - startedAt
        val quad = detection?.let { ReceiptCropQuad.find(it, photo.width, photo.height, minConfidence) } ?: return null
        val warpStartedAt = SystemClock.elapsedRealtime()
        val warped = ReceiptCleanUp.attempt(TAG, "keeping the photo") { ReceiptWarp.warp(photo, quad, maxLongSide) } ?: return null
        val warpDurationMs = SystemClock.elapsedRealtime() - warpStartedAt

        var cleaned: Bitmap? = null
        return try {
            val cleanUp = ReceiptCleanUp.run(warped, budget)
            cleaned = cleanUp.image
            val result = cleaned ?: warped
            try {
                FileOutputStream(path).use { stream ->
                    if (!result.compress(Bitmap.CompressFormat.JPEG, quality.roundToInt(), stream)) {
                        throw IOException("could not encode the receipt")
                    }
                }
            } catch (error: OutOfMemoryError) {
                throw IOException("ran out of memory saving the receipt")
            }
            Log.i(TAG, "enhanceAndSaveReceipt: saved ${result.width}x${result.height} in ${SystemClock.elapsedRealtime() - startedAt}ms")
            SavedReceipt(
                result.width.toDouble(),
                result.height.toDouble(),
                detectDurationMs.toDouble(),
                warpDurationMs.toDouble(),
                cleanUp.lightingDurationMs.toDouble(),
                cleanUp.tonesDurationMs.toDouble(),
                cleanUp.textDurationMs.toDouble(),
                cleanUp.textLines.toDouble(),
                cleanUp.dewarpOutcome,
                cleanUp.smudgeOutcome,
                cleanUp.fingerMarks.toDouble(),
            )
        } finally {
            cleaned?.recycle()
            warped.recycle()
        }
    }

    private const val UPGRADE_ENHANCE_TIMEOUT_MS = 20_000L

    private const val UPGRADE_SAVE_MARGIN_MS = 3_000L

    private const val UPGRADE_TIME_BUDGET_MS = UPGRADE_ENHANCE_TIMEOUT_MS - UPGRADE_SAVE_MARGIN_MS

    private const val TAG = "DocumentDetector"
}
