package com.margelo.nitro.utils

import android.graphics.Bitmap
import android.os.SystemClock
import android.util.Log
import java.util.Locale
import kotlin.math.abs
import kotlin.math.ceil
import kotlin.math.floor
import kotlin.math.max
import kotlin.math.min
import kotlin.math.roundToInt

object ReceiptSmudge {
    private const val TAG = "ReceiptSmudge"

    const val APPLIED = "applied"
    const val SKIPPED_FADED = "skippedFaded"
    const val SKIPPED_NO_MAP = "skippedNoMap"

    private const val SOFT_WHITE = 215

    private const val FADED_ROW_SHARE = 0.25

    private const val MAX_FADED_IN_ROWS = 0.07

    private const val ROW_HALF_CHARS = 0.5

    private const val LINE_BAND_HALF_CHARS = 0.7

    private const val ROW_GAP_PITCHES = 1.5

    private const val FEATHER_CHARS = 0.3

    private const val LOSS_WINDOW_WIDTH_CHARS = 2.0
    private const val LOSS_WINDOW_HEIGHT_CHARS = 1.0
    private const val MIN_WINDOW_INK = 1
    private const val LOSS_WINDOW_RUNS_PER_CHAR = 1.5
    private const val MAX_WINDOW_INK_LOSS = 0.35

    private const val OPAQUE = -0x1000000

    class Result(val image: Bitmap?, val outcome: String)

    private class Faded(val pixels: IntArray?, val outcome: String, val fadedShare: Double, val liftedShare: Double, val windowInkLoss: Double)

    fun fade(toned: Bitmap, text: TextMap): Result {
        val startedAt = SystemClock.elapsedRealtime()
        val width = toned.width
        val height = toned.height
        val faded = fadePixels(ReceiptWarp.readPixels(toned), width, height, text)
        val image = faded.pixels?.let { pixels ->
            Bitmap.createBitmap(width, height, Bitmap.Config.ARGB_8888).also { it.setPixels(pixels, 0, width, 0, 0, width, height) }
        }
        Log.i(
            TAG,
            "${faded.outcome}: faded share ${String.format(Locale.US, "%.3f", faded.fadedShare)}, lifted in rows ${String.format(Locale.US, "%.3f", faded.liftedShare)}, " +
                "window ink loss ${String.format(Locale.US, "%.3f", faded.windowInkLoss)}, " +
                "${width}x$height in ${SystemClock.elapsedRealtime() - startedAt}ms",
        )
        return Result(image, faded.outcome)
    }

    private fun fadePixels(pixels: IntArray, width: Int, height: Int, text: TextMap): Faded {
        val count = width * height
        val ch = text.characterHeight
        if (ch <= 0 || count == 0 || text.lines.isEmpty()) return Faded(null, SKIPPED_NO_MAP, 0.0, 0.0, 0.0)
        val grey = ByteArray(count) { ReceiptMorph.luma(pixels[it]).toByte() }
        val blackLevel = ReceiptProtect.BLACK_LEVEL
        val paperLevel = ReceiptProtect.PAPER_LEVEL

        val rows = rowMask(text, width, height)
        val fadedShare = faintShareOutsideWords(grey, rows, width, height, text)
        if (fadedShare > FADED_ROW_SHARE) return Faded(null, SKIPPED_FADED, fadedShare, 0.0, 0.0)

        val protect = ReceiptProtect.build(grey, width, height, text, ReceiptProtect.Options.SMUDGE)
        fillRows(protect, text, width, height, LINE_BAND_HALF_CHARS, isPredicted = false)
        val weight = featherWeight(protect, width, height, max(1, (FEATHER_CHARS * ch).roundToInt()))
        for (i in 0 until count) {
            if (protect[i].toInt() != 0) continue
            val white = SOFT_WHITE * 1024 + (255 - SOFT_WHITE) * weight[i]
            val pixel = pixels[i]
            val red = min(255, (pixel shr 16 and 0xFF) * 255 * 1024 / white)
            val green = min(255, (pixel shr 8 and 0xFF) * 255 * 1024 / white)
            val blue = min(255, (pixel and 0xFF) * 255 * 1024 / white)
            pixels[i] = OPAQUE or (red shl 16) or (green shl 8) or blue
        }
        var faintInRows = 0
        var liftedInRows = 0
        for (i in 0 until count) {
            if (rows[i].toInt() == 0) continue
            val value = grey[i].toInt() and 0xFF
            if (value < blackLevel || value >= paperLevel) continue
            faintInRows++
            if (ReceiptMorph.luma(pixels[i]) >= paperLevel) liftedInRows++
        }
        val liftedShare = if (faintInRows > 0) liftedInRows.toDouble() / faintInRows.toDouble() else 0.0
        val windowInkLoss = worstWindowInkLoss(grey, pixels, rows, width, height, ch)
        return if (liftedShare > MAX_FADED_IN_ROWS || windowInkLoss > MAX_WINDOW_INK_LOSS) {
            Faded(null, SKIPPED_FADED, fadedShare, liftedShare, windowInkLoss)
        } else {
            Faded(pixels, APPLIED, fadedShare, liftedShare, windowInkLoss)
        }
    }

    private fun worstWindowInkLoss(grey: ByteArray, faded: IntArray, rows: ByteArray, width: Int, height: Int, ch: Double): Double {
        val windowWidth = max(1, (LOSS_WINDOW_WIDTH_CHARS * ch).roundToInt())
        val windowHeight = max(1, (LOSS_WINDOW_HEIGHT_CHARS * ch).roundToInt())
        val step = max(1, windowHeight / 2)
        val minInk = MIN_WINDOW_INK * windowWidth * windowHeight
        val blackLevel = ReceiptProtect.BLACK_LEVEL
        val glyphPaperLevel = ReceiptProtect.GLYPH_PAPER_LEVEL
        val minRuns = LOSS_WINDOW_RUNS_PER_CHAR * windowWidth.toDouble() / ch
        val columnBefore = IntArray(width)
        val columnAfter = IntArray(width)
        val columnRuns = IntArray(width)
        var worst = 0.0
        var top = 0
        while (top < height) {
            val bottom = min(height, top + windowHeight)
            columnBefore.fill(0)
            columnAfter.fill(0)
            columnRuns.fill(0)
            for (y in top until bottom) {
                val row = y * width
                var isLeftFaint = false
                for (x in 0 until width) {
                    val value = grey[row + x].toInt() and 0xFF
                    val isFaint = rows[row + x].toInt() != 0 && value >= blackLevel && value < glyphPaperLevel
                    if (isFaint) {
                        if (!isLeftFaint) columnRuns[x]++
                        columnBefore[x] += glyphPaperLevel - value
                        columnAfter[x] += max(0, glyphPaperLevel - ReceiptMorph.luma(faded[row + x]))
                    }
                    isLeftFaint = isFaint
                }
            }
            var before = 0
            var after = 0
            var runs = 0
            for (x in 0 until width) {
                before += columnBefore[x]
                after += columnAfter[x]
                runs += columnRuns[x]
                if (x >= windowWidth) {
                    before -= columnBefore[x - windowWidth]
                    after -= columnAfter[x - windowWidth]
                    runs -= columnRuns[x - windowWidth]
                }
                if (before > 0 && before >= minInk && runs.toDouble() / windowHeight.toDouble() >= minRuns) {
                    worst = max(worst, (before - after).toDouble() / before.toDouble())
                }
            }
            top += step
        }
        return worst
    }

    private fun faintShareOutsideWords(grey: ByteArray, rows: ByteArray, width: Int, height: Int, text: TextMap): Double {
        val words = ByteArray(width * height)
        ReceiptProtect.fillWords(words, width, height, text)
        var rowPixels = 0
        var rowFaint = 0
        for (i in 0 until width * height) {
            if (rows[i].toInt() == 0 || words[i].toInt() != 0) continue
            rowPixels++
            val value = grey[i].toInt() and 0xFF
            if (value >= ReceiptProtect.BLACK_LEVEL && value < ReceiptProtect.PAPER_LEVEL) rowFaint++
        }
        return if (rowPixels > 0) rowFaint.toDouble() / rowPixels.toDouble() else 0.0
    }

    private fun rowMask(text: TextMap, width: Int, height: Int, halfChars: Double = ROW_HALF_CHARS, isPredicted: Boolean = true): ByteArray {
        val mask = ByteArray(width * height)
        fillRows(mask, text, width, height, halfChars, isPredicted)
        return mask
    }

    private fun fillRows(mask: ByteArray, text: TextMap, width: Int, height: Int, halfChars: Double, isPredicted: Boolean) {
        val ch = text.characterHeight
        val pitch = text.linePitch
        val slopes = ArrayList<Double>()
        var left = Double.MAX_VALUE
        var right = -Double.MAX_VALUE
        for (line in text.lines) {
            for (word in line.words) {
                val c = word.corners
                val run = (c[2] - c[0]) + (c[4] - c[6])
                if (run > 0) slopes.add(((c[3] - c[1]) + (c[5] - c[7])) / run)
                left = min(left, min(min(c[0], c[2]), min(c[4], c[6])))
                right = max(right, max(max(c[0], c[2]), max(c[4], c[6])))
            }
        }
        if (left > right) return
        val slope = ReceiptMorph.median(slopes)
        val middleX = width.toDouble() / 2
        val centers = ArrayList<Double>()
        for (line in text.lines) {
            if (line.words.isEmpty()) continue
            var sum = 0.0
            for (word in line.words) sum += word.centerY - slope * (word.centerX - middleX)
            centers.add(sum / line.words.size)
        }
        centers.sort()
        val half = halfChars * ch
        val rows = ArrayList<Double>(centers)
        if (isPredicted && pitch > 0) {
            for (k in 1 until centers.size) {
                val gap = centers[k] - centers[k - 1]
                if (gap > ROW_GAP_PITCHES * pitch) {
                    val steps = (gap / pitch).roundToInt()
                    for (step in 1 until steps) rows.add(centers[k - 1] + step * gap / steps)
                }
            }
            val reach = abs(slope) * middleX + half
            var above = centers[0] - pitch
            while (above > -reach) {
                rows.add(above)
                above -= pitch
            }
            var below = centers[centers.size - 1] + pitch
            while (below < height + reach) {
                rows.add(below)
                below += pitch
            }
        }
        val x0 = max(0, floor(left).toInt())
        val x1 = min(width - 1, ceil(right).toInt())
        if (x0 > x1) return
        for (row in rows) {
            for (x in x0..x1) {
                val middle = row + slope * (x.toDouble() - middleX)
                val y0 = max(0, ceil(middle - half).toInt())
                val y1 = min(height - 1, floor(middle + half).toInt())
                for (y in y0..y1) mask[y * width + x] = 1
            }
        }
    }

    private fun featherWeight(protect: ByteArray, width: Int, height: Int, radius: Int): IntArray {
        val values = IntArray(protect.size) { protect[it].toInt() }
        val side = (2 * radius + 1).toLong()
        val full = side * side * side * side
        for ((isHorizontal, isLast) in listOf(true to false, false to false, true to false, false to true)) {
            val lineCount = if (isHorizontal) height else width
            val length = if (isHorizontal) width else height
            val stride = if (isHorizontal) 1 else width
            ReceiptLighting.forEachRowBand(lineCount) { firstLine, endLine ->
                val line = IntArray(length)
                for (lineIndex in firstLine until endLine) {
                    val start = if (isHorizontal) lineIndex * width else lineIndex
                    for (k in 0 until length) line[k] = values[start + k * stride]
                    var sum = 0L
                    for (k in -radius..radius) sum += line[min(length - 1, max(0, k))]
                    for (k in 0 until length) {
                        values[start + k * stride] = if (isLast) min(1024L, 2048L * sum / full).toInt() else sum.toInt()
                        sum += line[min(length - 1, k + radius + 1)].toLong() - line[max(0, k - radius)]
                    }
                }
                0
            }
        }
        return values
    }
}
