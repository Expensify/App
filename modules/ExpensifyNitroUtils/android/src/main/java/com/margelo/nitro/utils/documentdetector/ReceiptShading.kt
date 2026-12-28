package com.margelo.nitro.utils

import android.graphics.Bitmap
import android.os.SystemClock
import android.util.Log
import kotlin.math.PI
import kotlin.math.abs
import kotlin.math.atan
import kotlin.math.atan2
import kotlin.math.max
import kotlin.math.min
import kotlin.math.roundToInt
import kotlin.math.sqrt

object ReceiptShading {
    private const val TAG = "ReceiptShading"

    const val NARROW_RADIUS_CHARS = 0.08

    const val WIDE_RADIUS_CHARS = 0.4

    const val WORD_PAD_CHARS = 0.2

    const val FEATHER_CHARS = 0.15

    const val BLOCK_DARK_SHARE = 0.5f

    const val BLOCK_JOIN_CHARS = 0.5

    const val BLOCK_OPEN_CHARS = 0.7

    const val BLOCK_GROW_CHARS = 0.3

    const val PAPER_PERCENTILE = 0.9

    const val INK_SHARE = 0.55f

    const val SHADING_SHARE = 0.72f

    const val MAX_GAIN = 1.8f

    const val MIN_CHARACTER_PIXELS = 16.0

    const val MAX_SHRINK = 4

    private const val CREASE_NOISE_FLOOR = 6f

    private const val CREASE_MIN_DEPTH = 12f

    private const val CREASE_MAX_DEPTH = 40f

    private const val CREASE_INK_SHARE = 0.45

    private const val CREASE_MIN_COHERENCE = 0.4f

    private const val CREASE_WINDOW_CHARS = 0.5

    private const val CREASE_ROW_ANGLE = 12.0 * PI / 180

    private const val MAX_CREASE_GAIN = 2.5f

    private const val MIN_NARROW_RADIUS = 2
    private const val MIN_WIDE_RADIUS = 3
    private const val LEVEL_COUNT = 256
    private const val OPAQUE = -0x1000000

    fun flatten(lit: Bitmap, text: TextMap): Bitmap {
        val startedAt = SystemClock.elapsedRealtime()
        val width = lit.width
        val height = lit.height
        val characterHeight = text.characterHeight
        val pixels = ReceiptWarp.readPixels(lit)
        val shrink = max(1, min(MAX_SHRINK, (characterHeight / MIN_CHARACTER_PIXELS).toInt()))
        val smallWidth = (width + shrink - 1) / shrink
        val smallHeight = (height + shrink - 1) / shrink
        val smallCharacterHeight = characterHeight / shrink
        val grey = shrinkGrey(pixels, width, height, shrink)

        var wideShare = wordMask(text, smallWidth, smallHeight, shrink)
        val blocks = bigDarkBlocks(grey, smallWidth, smallHeight, smallCharacterHeight)
        for (index in wideShare.indices) {
            if (blocks[index] > 0) wideShare[index] = 1f
        }
        wideShare = ReceiptMorph.boxFloat(wideShare, smallWidth, smallHeight, max(1, (FEATHER_CHARS * smallCharacterHeight).toInt()))

        val narrow = closing(grey, smallWidth, smallHeight, max(MIN_NARROW_RADIUS, (NARROW_RADIUS_CHARS * smallCharacterHeight).roundToInt()))
        val wide = closing(grey, smallWidth, smallHeight, max(MIN_WIDE_RADIUS, (WIDE_RADIUS_CHARS * smallCharacterHeight).roundToInt()))
        val creases = findCreaseLines(wideShare, grey, narrow, smallWidth, smallHeight, smallCharacterHeight, text)
        val estimate = wideShare
        for (index in estimate.indices) {
            estimate[index] = narrow[index] * (1 - wideShare[index]) + wide[index] * wideShare[index]
        }
        val paperLevel = percentile(estimate, PAPER_PERCENTILE, ReceiptLighting.CLIPPED_LEVEL.toInt()).toFloat()
        if (paperLevel <= 0f) throw IllegalStateException("flattenShading found no paper below the clipped level")

        val leftColumn = IntArray(width)
        val rightShare = FloatArray(width)
        for (x in 0 until width) {
            val smallX = ((x + 0.5f) / shrink - 0.5f).coerceIn(0f, (smallWidth - 1).toFloat())
            leftColumn[x] = smallX.toInt()
            rightShare[x] = smallX - leftColumn[x]
        }
        val lifted = ReceiptLighting.forEachRowBand(height) { firstRow, endRow ->
            var bandLifted = 0
            for (y in firstRow until endRow) {
                val smallY = ((y + 0.5f) / shrink - 0.5f).coerceIn(0f, (smallHeight - 1).toFloat())
                val topRow = smallY.toInt() * smallWidth
                val bottomRow = min(smallY.toInt() + 1, smallHeight - 1) * smallWidth
                val bottomShare = smallY - smallY.toInt()
                val creaseRow = min(y / shrink, smallHeight - 1) * smallWidth
                for (x in 0 until width) {
                    val left = leftColumn[x]
                    val right = min(left + 1, smallWidth - 1)
                    val top = estimate[topRow + left] + (estimate[topRow + right] - estimate[topRow + left]) * rightShare[x]
                    val bottom = estimate[bottomRow + left] + (estimate[bottomRow + right] - estimate[bottomRow + left]) * rightShare[x]
                    val value = max(1f, top + (bottom - top) * bottomShare)
                    val share = value / paperLevel
                    val weight = ((share - INK_SHARE) / (SHADING_SHARE - INK_SHARE)).coerceIn(0f, 1f)
                    var gain = if (share < 1f && weight > 0f) 1 + (min(MAX_GAIN, paperLevel / value) - 1) * weight else 1f
                    val index = y * width + x
                    val pixel = pixels[index]
                    if (creases.isCrease[creaseRow + min(x / shrink, smallWidth - 1)]) {
                        gain = max(gain, min(MAX_CREASE_GAIN, paperLevel / max(1, ReceiptMorph.luma(pixel))))
                    }
                    if (gain <= 1f) continue
                    val red = min(255, ((pixel shr 16 and 0xFF) * gain).toInt())
                    val green = min(255, ((pixel shr 8 and 0xFF) * gain).toInt())
                    val blue = min(255, ((pixel and 0xFF) * gain).toInt())
                    pixels[index] = OPAQUE or (red shl 16) or (green shl 8) or blue
                    bandLifted++
                }
            }
            bandLifted
        }
        val result = Bitmap.createBitmap(width, height, Bitmap.Config.ARGB_8888)
        result.setPixels(pixels, 0, width, 0, 0, width, height)
        Log.i(TAG, "flattened ${width}x$height: paper ${paperLevel.toInt()}, lifted ${lifted * 100L / max(1, width * height)}%, crease lines on ${creases.found * 1000L / max(1, smallWidth * smallHeight)} per mille, shrink $shrink in ${SystemClock.elapsedRealtime() - startedAt}ms")
        return result
    }

    private class CreaseLines(val isCrease: BooleanArray, val found: Int)

    private fun findCreaseLines(outside: FloatArray, grey: IntArray, narrow: IntArray, width: Int, height: Int, characterHeight: Double, text: TextMap): CreaseLines {
        val count = width * height
        val ink = IntArray(count)
        val depth = FloatArray(count)
        for (index in 0 until count) {
            if (grey[index] < CREASE_INK_SHARE * narrow[index]) {
                ink[index] = 1
                depth[index] = CREASE_MAX_DEPTH
            } else {
                depth[index] = ((narrow[index] - grey[index]).toFloat() - CREASE_NOISE_FLOOR).coerceIn(0f, CREASE_MAX_DEPTH)
            }
        }
        val nearInk = square(ink, width, height, 1, true)
        var jxx = FloatArray(count)
        var jyy = FloatArray(count)
        var jxy = FloatArray(count)
        for (y in 1 until height - 1) {
            for (x in 1 until width - 1) {
                val index = y * width + x
                val gx = (depth[index + 1] - depth[index - 1]) / 2
                val gy = (depth[index + width] - depth[index - width]) / 2
                jxx[index] = gx * gx
                jyy[index] = gy * gy
                jxy[index] = gx * gy
            }
        }
        val window = max(1, (CREASE_WINDOW_CHARS * characterHeight).toInt())
        jxx = ReceiptMorph.boxFloat(jxx, width, height, window)
        jyy = ReceiptMorph.boxFloat(jyy, width, height, window)
        jxy = ReceiptMorph.boxFloat(jxy, width, height, window)
        val slopes = ArrayList<Double>()
        for (line in text.lines) {
            for (word in line.words) {
                val corners = word.corners
                val run = (corners[2] - corners[0]) + (corners[4] - corners[6])
                if (run > 0) slopes.add(((corners[3] - corners[1]) + (corners[5] - corners[7])) / run)
            }
        }
        val textAngle = atan(ReceiptMorph.median(slopes))
        val gate = max(1f, CREASE_MIN_DEPTH - CREASE_NOISE_FLOOR)
        val isCrease = BooleanArray(count)
        var found = 0
        for (index in 0 until count) {
            if (nearInk[index] != 0 || outside[index] >= 0.01f || depth[index] < gate) continue
            val sum = jxx[index] + jyy[index]
            if (sum <= 1e-3f) continue
            val difference = jxx[index] - jyy[index]
            if (sqrt(difference * difference + 4 * jxy[index] * jxy[index]) / sum < CREASE_MIN_COHERENCE) continue
            val lineAngle = 0.5 * atan2(2 * jxy[index], difference) + PI / 2
            var offRows = abs(lineAngle - textAngle) % PI
            if (offRows > PI / 2) offRows = PI - offRows
            if (offRows <= CREASE_ROW_ANGLE) continue
            isCrease[index] = true
            found++
        }
        return CreaseLines(isCrease, found)
    }

    private fun shrinkGrey(pixels: IntArray, width: Int, height: Int, shrink: Int): IntArray {
        val smallWidth = (width + shrink - 1) / shrink
        val smallHeight = (height + shrink - 1) / shrink
        val sums = IntArray(smallWidth * smallHeight)
        val counts = IntArray(sums.size)
        for (y in 0 until height) {
            val row = (y / shrink) * smallWidth
            for (x in 0 until width) {
                sums[row + x / shrink] += ReceiptMorph.luma(pixels[y * width + x])
                counts[row + x / shrink]++
            }
        }
        for (index in sums.indices) {
            sums[index] = (sums[index] + counts[index] / 2) / max(1, counts[index])
        }
        return sums
    }

    private fun wordMask(text: TextMap, width: Int, height: Int, shrink: Int): FloatArray {
        val mask = FloatArray(width * height)
        val scale = 1.0 / shrink
        val pad = WORD_PAD_CHARS * text.characterHeight
        for (line in text.lines) {
            for (word in line.words) {
                val corners = word.corners
                val left = max(0, ((minOf(corners[0], corners[2], corners[4], corners[6]) - pad) * scale).toInt())
                val right = min(width - 1, ((maxOf(corners[0], corners[2], corners[4], corners[6]) + pad) * scale).toInt())
                val top = max(0, ((minOf(corners[1], corners[3], corners[5], corners[7]) - pad) * scale).toInt())
                val bottom = min(height - 1, ((maxOf(corners[1], corners[3], corners[5], corners[7]) + pad) * scale).toInt())
                for (y in top..bottom) {
                    for (x in left..right) {
                        mask[y * width + x] = 1f
                    }
                }
            }
        }
        return mask
    }

    private fun bigDarkBlocks(grey: IntArray, width: Int, height: Int, characterHeight: Double): IntArray {
        val darkLevel = BLOCK_DARK_SHARE * percentile(FloatArray(grey.size) { grey[it].toFloat() }, PAPER_PERCENTILE, ReceiptLighting.CLIPPED_LEVEL.toInt())
        val dark = IntArray(grey.size) { if (grey[it] < darkLevel) 1 else 0 }
        val join = max(1, (BLOCK_JOIN_CHARS * characterHeight).toInt())
        val open = max(1, (BLOCK_OPEN_CHARS * characterHeight).toInt())
        val grow = max(1, (BLOCK_GROW_CHARS * characterHeight).toInt())
        val joined = square(square(dark, width, height, join, true), width, height, join, false)
        val thick = square(square(joined, width, height, open, false), width, height, open, true)
        return square(thick, width, height, grow, true)
    }

    private fun closing(grey: IntArray, width: Int, height: Int, radius: Int): IntArray {
        val closed = square(square(grey, width, height, radius, true), width, height, radius, false)
        return ReceiptMorph.box2D(closed, width, height, max(1, radius / 2))
    }

    private fun square(source: IntArray, width: Int, height: Int, radius: Int, isMax: Boolean): IntArray {
        val across = ReceiptMorph.extreme(source, width, height, radius, isHorizontal = true, isMax = isMax)
        return ReceiptMorph.extreme(across, width, height, radius, isHorizontal = false, isMax = isMax)
    }

    private fun percentile(values: FloatArray, share: Double, below: Int = LEVEL_COUNT): Int {
        val counts = IntArray(LEVEL_COUNT)
        var kept = 0L
        for (value in values) {
            val level = value.coerceIn(0f, (LEVEL_COUNT - 1).toFloat()).toInt()
            if (level >= below) continue
            counts[level]++
            kept++
        }
        if (kept == 0L) return 0
        val target = (kept * share).toLong()
        var total = 0L
        for (level in 0 until LEVEL_COUNT) {
            total += counts[level]
            if (total >= target) return level
        }
        return LEVEL_COUNT - 1
    }
}
