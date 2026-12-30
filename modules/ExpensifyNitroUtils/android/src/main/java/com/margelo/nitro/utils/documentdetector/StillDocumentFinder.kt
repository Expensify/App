package com.margelo.nitro.utils

import ai.onnxruntime.OrtSession
import android.graphics.Bitmap
import android.os.SystemClock
import android.util.Log
import com.margelo.nitro.utils.DocumentModel.Companion.BLUE_FROM_U
import com.margelo.nitro.utils.DocumentModel.Companion.CHROMA_OFFSET
import com.margelo.nitro.utils.DocumentModel.Companion.RED_FROM_V
import com.margelo.nitro.utils.DocumentModel.Pass
import com.margelo.nitro.utils.DocumentModel.Region
import com.margelo.nitro.utils.DocumentOutline.bendOutline
import com.margelo.nitro.utils.DocumentOutline.fitSidesPastFingers
import com.margelo.nitro.utils.DocumentQuad.MIN_MASK_IOU
import com.margelo.nitro.utils.DocumentQuad.MIN_REBUILT_MASK_IOU
import com.margelo.nitro.utils.DocumentQuad.PaperPatches
import com.margelo.nitro.utils.DocumentQuad.SECOND_SHEET_SHARE
import com.margelo.nitro.utils.DocumentQuad.computeMaskIou
import com.margelo.nitro.utils.DocumentQuad.computeRectangleShapeError
import com.margelo.nitro.utils.DocumentQuad.findPaperPatches
import com.margelo.nitro.utils.DocumentQuad.getCentreRegion
import com.margelo.nitro.utils.DocumentQuad.getMaxAngleDeviation
import com.margelo.nitro.utils.DocumentQuad.snapToEdges
import com.margelo.nitro.utils.DocumentQuad.toRectangle
import kotlin.math.max
import kotlin.math.min
import kotlin.math.roundToInt

internal class StillDocumentFinder(private val model: DocumentModel) {
    private class StillMatch(val corners: Array<DoubleArray>, val pass: Pass, val confidence: Double, val isSnapped: Boolean)

    fun detectStill(bitmap: Bitmap, outline: Array<DocumentCorner>?): DetectedDocument? {
        val session = model.getSession() ?: return null
        val startedAt = SystemClock.uptimeMillis()
        val (width, height) = loadStill(bitmap)
        model.buildIntegral(width, height, width)

        val outlineRegion = outline?.let { getOutlineRegion(it, width, height) }
        var match: StillMatch? = null
        var source = "outline"
        var patches = PaperPatches(null, 0, 0)
        if (outlineRegion != null) {
            // The user saw the outline on this receipt. Searching the rest of the photo could crop a different paper, so a
            // miss here keeps the photo as taken.
            match = findStillMatch(session, outlineRegion, width, height).first
        } else {
            val fullFrame = Region(0.0, 0.0, width.toDouble(), height.toDouble())
            val (fullFrameMatch, fullFramePass) = findStillMatch(session, fullFrame, width, height)
            source = "full_frame"
            match = fullFrameMatch
            patches = findPaperPatches(fullFramePass, width, height)
            val largestPatchRegion = patches.largestRegion
            if (match != null && largestPatchRegion != null && patches.secondCount >= SECOND_SHEET_SHARE * patches.largestCount) {
                val sheetMatch = findStillMatch(session, largestPatchRegion, width, height).first
                if (sheetMatch != null) {
                    match = sheetMatch
                    source = "largest_of_several"
                }
            }
            if (match == null && largestPatchRegion != null) {
                // Two papers in view pull the corner peaks apart, so the whole-frame look fails. Looking again at just the
                // biggest patch of paper the mask found shows the model one sheet.
                match = findStillMatch(session, largestPatchRegion, width, height).first
                source = "largest_patch"
            }
            if (match == null) {
                match = findStillMatch(session, getCentreRegion(width, height), width, height).first
                source = "centre"
            }
        }
        val durationMs = SystemClock.uptimeMillis() - startedAt
        if (match == null) {
            Log.i(TAG, "still ${bitmap.width}x${bitmap.height}: no receipt, from outline ${outlineRegion != null}, paper patches ${patches.largestCount}/${patches.secondCount}, patch look ${patches.largestRegion != null} in ${durationMs}ms")
            return null
        }

        val readLuma = model.LumaReader(width, height, width, 0, width, height)
        val fitted = fitSidesPastFingers(match.corners, match.pass, readLuma, isStill = true) ?: match.corners
        val outline = bendOutline(fitted, match.pass, width, height, readLuma, match.isSnapped)
        Log.i(TAG, "still ${bitmap.width}x${bitmap.height}: receipt from $source, confidence ${match.confidence}, outline ${outline != null}, paper patches ${patches.largestCount}/${patches.secondCount} in ${durationMs}ms")
        val toShare = { point: DoubleArray -> DocumentCorner(point[0] / width, point[1] / height) }
        return DetectedDocument(fitted.map(toShare).toTypedArray(), match.confidence, outline?.map(toShare)?.toTypedArray())
    }

    // The outline is from a preview frame a moment before the photo, so the region leaves room for the phone moving a little.
    private fun getOutlineRegion(outline: Array<DocumentCorner>, width: Int, height: Int): Region? {
        if (outline.isEmpty()) {
            return null
        }
        val left = outline.minOf { it.x } * width
        val right = outline.maxOf { it.x } * width
        val top = outline.minOf { it.y } * height
        val bottom = outline.maxOf { it.y } * height
        if (right <= left || bottom <= top) {
            return null
        }
        val marginX = (right - left) * OUTLINE_MARGIN
        val marginY = (bottom - top) * OUTLINE_MARGIN
        val x = (left - marginX).coerceAtLeast(0.0)
        val y = (top - marginY).coerceAtLeast(0.0)
        return Region(x, y, (right + marginX).coerceAtMost(width.toDouble()) - x, (bottom + marginY).coerceAtMost(height.toDouble()) - y)
    }

    private fun findStillMatch(session: OrtSession, region: Region, width: Int, height: Int): Pair<StillMatch?, Pass> {
        // loadStill stores the color planes at half width with no padding, and already upright.
        val pass = model.runPass(session, region, uvRowStride = width / 2, uvPixelStride = 1, width = width, height = height, rotation = 0, uprightWidth = width, uprightHeight = height)
        val rectangle = toRectangle(pass.corners, pass.peaks) ?: return Pair(null, pass)
        val minIou = if (rectangle.rebuiltCorner >= 0) MIN_REBUILT_MASK_IOU else MIN_MASK_IOU
        if (computeMaskIou(rectangle.corners, pass) < minIou) {
            return Pair(null, pass)
        }
        val snapped = snapToEdges(model, rectangle.corners, width, height, width, 0, width, height)
        if (snapped != null && computeRectangleShapeError(snapped.first, getMaxAngleDeviation(rectangle.rebuiltCorner)) <= 1.0) {
            return Pair(StillMatch(snapped.first, pass, rectangle.confidence, true), pass)
        }
        return Pair(StillMatch(rectangle.corners, pass, rectangle.confidence, false), pass)
    }

    private fun loadStill(bitmap: Bitmap): Pair<Int, Int> {
        val scale = min(1.0, STILL_LONG_SIDE.toDouble() / max(bitmap.width, bitmap.height))
        // Even sizes, so every color sample covers a whole 2 x 2 block.
        val width = max(2, (bitmap.width * scale).toInt() and 1.inv())
        val height = max(2, (bitmap.height * scale).toInt() and 1.inv())
        val readable = ReceiptWarp.toSoftwareBitmap(bitmap)
        val scaled = Bitmap.createScaledBitmap(readable, width, height, true)
        val pixels = IntArray(width * height)
        scaled.getPixels(pixels, 0, width, 0, 0, width, height)
        if (scaled !== readable) {
            scaled.recycle()
        }
        if (readable !== bitmap) {
            readable.recycle()
        }

        if (model.luma.size != width * height) {
            model.luma = ByteArray(width * height)
        }
        val chromaWidth = width / 2
        val chromaSize = chromaWidth * (height / 2)
        if (model.chromaU.size != chromaSize) {
            model.chromaU = ByteArray(chromaSize)
            model.chromaV = ByteArray(chromaSize)
        }
        for (index in pixels.indices) {
            val pixel = pixels[index]
            model.luma[index] = toByte(ReceiptMorph.LUMA_RED * (pixel shr 16 and 0xFF) + ReceiptMorph.LUMA_GREEN * (pixel shr 8 and 0xFF) + ReceiptMorph.LUMA_BLUE * (pixel and 0xFF))
        }
        for (row in 0 until height / 2) {
            for (column in 0 until chromaWidth) {
                var red = 0
                var green = 0
                var blue = 0
                for (corner in 0 until 4) {
                    val pixel = pixels[(2 * row + corner / 2) * width + 2 * column + corner % 2]
                    red += pixel shr 16 and 0xFF
                    green += pixel shr 8 and 0xFF
                    blue += pixel and 0xFF
                }
                val r = red / 4.0
                val g = green / 4.0
                val b = blue / 4.0
                val luminance = ReceiptMorph.LUMA_RED * r + ReceiptMorph.LUMA_GREEN * g + ReceiptMorph.LUMA_BLUE * b
                model.chromaU[row * chromaWidth + column] = toByte((b - luminance) / BLUE_FROM_U + CHROMA_OFFSET)
                model.chromaV[row * chromaWidth + column] = toByte((r - luminance) / RED_FROM_V + CHROMA_OFFSET)
            }
        }
        return Pair(width, height)
    }

    companion object {
        private const val TAG = "DocumentDetector"

        private const val STILL_LONG_SIDE = 640

        private const val OUTLINE_MARGIN = 0.15

        private fun toByte(value: Double): Byte = value.roundToInt().coerceIn(0, 255).toByte()
    }
}
