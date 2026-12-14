package com.margelo.nitro.utils

import android.graphics.Bitmap
import android.os.SystemClock
import android.util.Log
import kotlin.math.abs
import kotlin.math.max
import kotlin.math.min
import kotlin.math.pow
import kotlin.math.roundToInt
import kotlin.math.sqrt

object ReceiptTones {
    private const val TAG = "ReceiptTones"

    private const val SHRINK = 2

    private const val MARGIN_SHARE = 0.05

    // Faint print is looked for closer to the edge than the paper level is measured: the crop adds only about 1% padding, so
    // a light header or footer can sit inside the 5% margin, and missing it set the white point above that print.
    private const val STROKE_MARGIN_SHARE = 0.02

    private const val PAPER_COLOR_RANGE = 6

    private const val NOISE_BELOW = 25
    private const val NOISE_ABOVE = 10

    private const val STROKE_RADIUS = 7
    private const val MIN_STROKE_CONTRAST = 6f
    private const val STROKE_NOISE_FACTOR = 3f
    private const val STROKE_SURROUNDING_SHARE = 0.6f

    private const val FRESH_INK_SHARE = 0.55f
    private const val FADED_INK_SHARE = 0.8f
    private const val SOFT_WHITE_SHARE = 0.95f
    private const val STRONG_WHITE_SHARE = 0.96f
    private const val SOFT_BLACK_SHARE = 0.4f
    private const val STRONG_BLACK_SHARE = 0.47f
    private const val SOFT_GAMMA = 1.1f
    private const val STRONG_GAMMA = 1.2f

    private const val LOCAL_RADIUS_SHARE = 0.004
    private const val MAX_LOCAL_GAIN = 1.8f
    private const val LOCAL_NOT_PAPER_SHARE = 0.5f
    private const val LOCAL_PAPER_SHARE = 0.7f

    private const val TABLE_BAND_SHARE = 0.01
    private const val COLORED_TABLE_BAND_SHARE = 0.08
    private const val TABLE_SATURATION = 0.25
    private const val TABLE_CHROMA = 35
    private const val TABLE_DARK_SHARE = 0.6
    private const val TABLE_GROWTH = 2

    private const val FAINTEST_STROKE_PERCENTILE = 0.99
    private const val FAINT_STROKE_MARGIN = 4f

    private const val MIN_RANGE = 30f
    private const val MIN_RANGE_NOISE_FACTOR = 12f

    private const val WEIGHT_SHIFT = 16
    private const val WEIGHT_ONE = 1 shl WEIGHT_SHIFT
    private const val LUMA_RED = 0.299
    private const val LUMA_GREEN = 0.587
    private const val LUMA_BLUE = 0.114

    private const val MIN_PAPER_SAMPLES = 100
    private const val LEVEL_COUNT = 256
    private const val MAX_CHANNEL = 255

    fun enhance(source: Bitmap): Bitmap {
        val startedAt = SystemClock.elapsedRealtime()
        val width = source.width
        val height = source.height
        val pixels = ReceiptWarp.readPixels(source)

        val small = shrink(pixels, width, height)
        val levels = getLevels(small)
        val lookup = IntArray(LEVEL_COUNT) { value ->
            val share = ((value - levels.black) / (levels.white - levels.black)).coerceIn(0f, 1f)
            (share.toDouble().pow(levels.gamma.toDouble()) * MAX_CHANNEL).roundToInt()
        }
        val gain = levels.localGain
        val gainWidth = small.width
        val gainHeight = small.height
        val leftColumn = IntArray(width)
        val rightColumn = IntArray(width)
        val rightShare = FloatArray(width)
        for (x in 0 until width) {
            val gainX = ((x + 0.5f) / SHRINK - 0.5f).coerceIn(0f, (gainWidth - 1).toFloat())
            leftColumn[x] = gainX.toInt()
            rightColumn[x] = min(leftColumn[x] + 1, gainWidth - 1)
            rightShare[x] = gainX - leftColumn[x]
        }
        ReceiptLighting.forEachRowBand(height) { firstRow, endRow ->
            for (y in firstRow until endRow) {
                val gainY = ((y + 0.5f) / SHRINK - 0.5f).coerceIn(0f, (gainHeight - 1).toFloat())
                val topRow = gainY.toInt() * gainWidth
                val bottomRow = min(gainY.toInt() + 1, gainHeight - 1) * gainWidth
                val bottomShare = gainY - gainY.toInt()
                for (x in 0 until width) {
                    val share = rightShare[x]
                    val top = gain[topRow + leftColumn[x]] + (gain[topRow + rightColumn[x]] - gain[topRow + leftColumn[x]]) * share
                    val bottom = gain[bottomRow + leftColumn[x]] + (gain[bottomRow + rightColumn[x]] - gain[bottomRow + leftColumn[x]]) * share
                    val pixelGain = top + (bottom - top) * bottomShare
                    val index = y * width + x
                    val pixel = pixels[index]
                    val grey = toGrey(pixel shr 16 and 0xFF, pixel shr 8 and 0xFF, pixel and 0xFF, levels.weights)
                    val isTable = levels.isTable[min(gainHeight - 1, y / SHRINK) * gainWidth + min(gainWidth - 1, x / SHRINK)]
                    // The table strip around the crop is made white like the paper, so the receipt shows on a clean background.
                    val value = if (isTable) MAX_CHANNEL else lookup[min(MAX_CHANNEL, (grey * pixelGain).roundToInt())]
                    pixels[index] = (0xFF shl 24) or (value shl 16) or (value shl 8) or value
                }
            }
            0
        }
        val output = Bitmap.createBitmap(width, height, Bitmap.Config.ARGB_8888)
        output.setPixels(pixels, 0, width, 0, 0, width, height)
        Log.i(
            TAG,
            "toned ${width}x$height: paper ${levels.paper}, noise ${"%.1f".format(levels.noise)}, ink ${levels.ink}, fade ${"%.2f".format(levels.fade)}, white ${"%.0f".format(levels.white)}, " +
                "black ${"%.0f".format(levels.black)}, held back ${levels.isHeldBack} in ${SystemClock.elapsedRealtime() - startedAt}ms",
        )
        return output
    }

    private class Shrunk(val red: IntArray, val green: IntArray, val blue: IntArray, val width: Int, val height: Int)

    private class Levels(
        val weights: IntArray,
        val paper: Int,
        val noise: Float,
        val ink: Int,
        val fade: Float,
        val gamma: Float,
        val white: Float,
        val black: Float,
        val isHeldBack: Boolean,
        val localGain: FloatArray,
        val isTable: BooleanArray,
    )

    private fun shrink(pixels: IntArray, width: Int, height: Int): Shrunk {
        val smallWidth = width / SHRINK
        val smallHeight = height / SHRINK
        val red = IntArray(smallWidth * smallHeight)
        val green = IntArray(red.size)
        val blue = IntArray(red.size)
        for (y in 0 until smallHeight) {
            for (x in 0 until smallWidth) {
                var sumRed = 0
                var sumGreen = 0
                var sumBlue = 0
                for (dy in 0 until SHRINK) {
                    for (dx in 0 until SHRINK) {
                        val pixel = pixels[(y * SHRINK + dy) * width + x * SHRINK + dx]
                        sumRed += pixel shr 16 and 0xFF
                        sumGreen += pixel shr 8 and 0xFF
                        sumBlue += pixel and 0xFF
                    }
                }
                val half = SHRINK * SHRINK / 2
                red[y * smallWidth + x] = (sumRed + half) / (SHRINK * SHRINK)
                green[y * smallWidth + x] = (sumGreen + half) / (SHRINK * SHRINK)
                blue[y * smallWidth + x] = (sumBlue + half) / (SHRINK * SHRINK)
            }
        }
        return Shrunk(red, green, blue, smallWidth, smallHeight)
    }

    private fun toGrey(red: Int, green: Int, blue: Int, weights: IntArray): Int =
        min(MAX_CHANNEL, (red * weights[0] + green * weights[1] + blue * weights[2] + WEIGHT_ONE / 2) shr WEIGHT_SHIFT)

    private fun getPercentile(histogram: IntArray, count: Int, percentile: Double): Int {
        val target = ((count - 1) * percentile).toLong()
        var seen = 0L
        for (value in histogram.indices) {
            seen += histogram[value]
            if (seen > target) {
                return value
            }
        }
        return histogram.size - 1
    }

    private fun getLevels(small: Shrunk): Levels {
        val width = small.width
        val height = small.height
        val margin = (min(width, height) * MARGIN_SHARE).toInt()

        val lumaValues = IntArray(width * height)
        for (index in lumaValues.indices) {
            lumaValues[index] = toGrey(small.red[index], small.green[index], small.blue[index], LUMA_WEIGHTS)
        }
        val brightness = IntArray(LEVEL_COUNT)
        var sampleCount = 0
        var clippedCount = 0
        for (y in margin until height - margin) {
            for (x in margin until width - margin) {
                val luma = lumaValues[y * width + x]
                if (luma < ReceiptLighting.CLIPPED_LEVEL) {
                    brightness[luma]++
                    sampleCount++
                } else {
                    clippedCount++
                }
            }
        }
        if (sampleCount < MIN_PAPER_SAMPLES) {
            throw IllegalStateException("enhanceTones found too little paper to measure")
        }
        // Blown-out pixels are left out so a glare spot does not set the paper level. When most of the paper itself is blown
        // out, what is left is mostly print, which would be taken for the paper and mapped to white, so the step gives up.
        if (clippedCount > sampleCount) {
            throw IllegalStateException("enhanceTones found the paper blown out")
        }
        val paper = getPercentile(brightness, sampleCount, ReceiptLighting.LIT_PAPER_PERCENTILE)
        if (paper < ReceiptLighting.MIN_LIT_PAPER) {
            throw IllegalStateException("enhanceTones found no lit paper")
        }

        var redSum = 0L
        var greenSum = 0L
        var blueSum = 0L
        var colorCount = 0
        for (y in margin until height - margin) {
            for (x in margin until width - margin) {
                val index = y * width + x
                if (abs(lumaValues[index] - paper) < PAPER_COLOR_RANGE) {
                    redSum += small.red[index]
                    greenSum += small.green[index]
                    blueSum += small.blue[index]
                    colorCount++
                }
            }
        }
        var noiseSum = 0.0
        var noiseSquares = 0.0
        var noiseCount = 0
        // The window reaches further below the paper than above it, since only the print pulls values down.
        for (value in max(0, paper - NOISE_BELOW + 1)..min(MAX_CHANNEL, paper + NOISE_ABOVE)) {
            noiseSum += value.toDouble() * brightness[value]
            noiseSquares += value.toDouble() * value * brightness[value]
            noiseCount += brightness[value]
        }
        val noiseMean = noiseSum / max(1, noiseCount)
        val noise = sqrt(max(0.0, noiseSquares / max(1, noiseCount) - noiseMean * noiseMean)).toFloat()

        val count = max(1, colorCount).toDouble()
        // Each channel is scaled by the paper color, so the paper comes out neutral grey at its own brightness: the color cast
        // is taken out in the same step that turns the image grey.
        val weights = intArrayOf(
            (LUMA_RED * paper / max(1.0, redSum / count) * WEIGHT_ONE).roundToInt(),
            (LUMA_GREEN * paper / max(1.0, greenSum / count) * WEIGHT_ONE).roundToInt(),
            (LUMA_BLUE * paper / max(1.0, blueSum / count) * WEIGHT_ONE).roundToInt(),
        )

        val rawGrey = IntArray(width * height)
        for (index in rawGrey.indices) {
            rawGrey[index] = toGrey(small.red[index], small.green[index], small.blue[index], weights)
        }
        val localGain = getLocalGain(rawGrey, width, height, paper)
        val grey = IntArray(rawGrey.size)
        for (index in grey.indices) {
            grey[index] = min(MAX_CHANNEL, (rawGrey[index] * localGain[index]).roundToInt())
        }
        val integral = IntArray((width + 1) * (height + 1))
        for (y in 0 until height) {
            var rowSum = 0
            for (x in 0 until width) {
                rowSum += grey[y * width + x]
                integral[(y + 1) * (width + 1) + x + 1] = integral[y * (width + 1) + x + 1] + rowSum
            }
        }
        val strokeContrast = max(MIN_STROKE_CONTRAST, STROKE_NOISE_FACTOR * noise)
        val surroundingLevel = STROKE_SURROUNDING_SHARE * paper
        val strokes = IntArray(LEVEL_COUNT)
        var strokeCount = 0
        val strokeMargin = (min(width, height) * STROKE_MARGIN_SHARE).toInt()
        for (y in strokeMargin until height - strokeMargin) {
            val top = max(0, y - STROKE_RADIUS)
            val bottom = min(height, y + STROKE_RADIUS + 1)
            for (x in strokeMargin until width - strokeMargin) {
                val left = max(0, x - STROKE_RADIUS)
                val right = min(width, x + STROKE_RADIUS + 1)
                val sum = integral[bottom * (width + 1) + right] - integral[top * (width + 1) + right] - integral[bottom * (width + 1) + left] + integral[top * (width + 1) + left]
                val mean = sum.toFloat() / ((right - left) * (bottom - top))
                val value = grey[y * width + x]
                // A stroke is darker than the mean of the square around it by more than the noise explains, and only counts where that
                // square is mostly paper, so a dark logo or banner is not taken for print.
                if (value < mean - strokeContrast && mean > surroundingLevel) {
                    strokes[value]++
                    strokeCount++
                }
            }
        }

        // The typical stroke sets how faded the print is: faded print gets the stronger curve, and the black point moves up
        // to it, so faded print ends up as dark as fresh print.
        val ink = if (strokeCount > 0) getPercentile(strokes, strokeCount, 0.5) else (SOFT_BLACK_SHARE * paper).toInt()
        val fade = ((ink.toFloat() / paper - FRESH_INK_SHARE) / (FADED_INK_SHARE - FRESH_INK_SHARE)).coerceIn(0f, 1f)
        val gamma = mix(SOFT_GAMMA, STRONG_GAMMA, fade)
        var white = mix(SOFT_WHITE_SHARE, STRONG_WHITE_SHARE, fade) * paper
        var black = max(mix(SOFT_BLACK_SHARE, STRONG_BLACK_SHARE, fade) * paper, fade * ink)
        var isHeldBack = false
        if (strokeCount > 0) {
            val faintest = getPercentile(strokes, strokeCount, FAINTEST_STROKE_PERCENTILE)
            if (faintest + FAINT_STROKE_MARGIN > white) {
                white = min(paper - noise, faintest + FAINT_STROKE_MARGIN)
                isHeldBack = true
            }
        }
        val minRange = max(MIN_RANGE, MIN_RANGE_NOISE_FACTOR * noise)
        if (white - black < minRange) {
            black = white - minRange
        }
        val paperColor = doubleArrayOf(redSum / count, greenSum / count, blueSum / count)
        return Levels(weights, paper, noise, ink, fade, gamma, white, black, isHeldBack, localGain, getTableMask(small, lumaValues, paperColor, paper))
    }

    private fun getTableMask(small: Shrunk, lumaValues: IntArray, paperColor: DoubleArray, paper: Int): BooleanArray {
        val width = small.width
        val height = small.height
        val band = max(1, (min(width, height) * TABLE_BAND_SHARE).toInt())
        val coloredBand = max(band, (min(width, height) * COLORED_TABLE_BAND_SHARE).toInt())
        val darkLevel = (TABLE_DARK_SHARE * paper).toInt()
        val redScale = paper / max(1.0, paperColor[0])
        val greenScale = paper / max(1.0, paperColor[1])
        val blueScale = paper / max(1.0, paperColor[2])
        fun isColored(index: Int): Boolean {
            val red = small.red[index] * redScale
            val green = small.green[index] * greenScale
            val blue = small.blue[index] * blueScale
            val brightest = max(red, max(green, blue))
            val chroma = brightest - min(red, min(green, blue))
            return chroma.toInt() > TABLE_CHROMA || (brightest > 0 && chroma / brightest > TABLE_SATURATION)
        }
        val isTable = BooleanArray(width * height)
        val pending = IntArray(width * height)
        var pendingCount = 0
        fun reach(x: Int, y: Int) {
            // The fill only spreads within the band along the crop edge, so it cannot reach into the receipt. A crop that runs
            // past the paper can leave a wider strip of table, so colored pixels, such as wood even in shadow, are followed
            // further in; dark pixels only in the narrow band, since shaded paper and its print are dark too but not colored.
            if (x < 0 || y < 0 || x >= width || y >= height || (x >= coloredBand && y >= coloredBand && x < width - coloredBand && y < height - coloredBand)) {
                return
            }
            val index = y * width + x
            val isInNarrowBand = x < band || y < band || x >= width - band || y >= height - band
            if (!isTable[index] && (isColored(index) || (isInNarrowBand && lumaValues[index] < darkLevel))) {
                isTable[index] = true
                pending[pendingCount++] = index
            }
        }
        for (x in 0 until width) {
            reach(x, 0)
            reach(x, height - 1)
        }
        for (y in 0 until height) {
            reach(0, y)
            reach(width - 1, y)
        }
        while (pendingCount > 0) {
            val index = pending[--pendingCount]
            val x = index % width
            val y = index / width
            reach(x - 1, y)
            reach(x + 1, y)
            reach(x, y - 1)
            reach(x, y + 1)
        }
        // Where the paper meets the table the pixels are a blend of both, neither dark nor colored enough to be taken for
        // table, and they would stay as a thin dark line around the receipt. The table is grown over them.
        var grownTable = isTable
        repeat(TABLE_GROWTH) {
            val grown = grownTable.copyOf()
            for (y in 0 until height) {
                for (x in 0 until width) {
                    val index = y * width + x
                    if (!grownTable[index]) {
                        grown[index] = (x > 0 && grownTable[index - 1]) || (x < width - 1 && grownTable[index + 1]) ||
                            (y > 0 && grownTable[index - width]) || (y < height - 1 && grownTable[index + width])
                    }
                }
            }
            grownTable = grown
        }
        return grownTable
    }

    private fun getLocalGain(grey: IntArray, width: Int, height: Int, paper: Int): FloatArray {
        val radius = max(1, (min(width, height) * LOCAL_RADIUS_SHARE).roundToInt())
        val brightest = IntArray(grey.size)
        val across = IntArray(grey.size)
        ReceiptLighting.forEachRowBand(height) { firstRow, endRow ->
            for (y in firstRow until endRow) {
                for (x in 0 until width) {
                    var value = 0
                    for (nearX in max(0, x - radius)..min(width - 1, x + radius)) {
                        value = max(value, grey[y * width + nearX])
                    }
                    across[y * width + x] = value
                }
            }
            0
        }
        ReceiptLighting.forEachRowBand(height) { firstRow, endRow ->
            for (y in firstRow until endRow) {
                for (x in 0 until width) {
                    var value = 0
                    for (nearY in max(0, y - radius)..min(height - 1, y + radius)) {
                        value = max(value, across[nearY * width + x])
                    }
                    brightest[y * width + x] = value
                }
            }
            0
        }
        val level = boxBlur(brightest, width, height, radius)
        val gain = FloatArray(grey.size)
        for (index in gain.indices) {
            // Only areas that look like paper are lifted; a dark banner, logo, thumb or table keeps its own level.
            val weight = ((level[index] / paper - LOCAL_NOT_PAPER_SHARE) / (LOCAL_PAPER_SHARE - LOCAL_NOT_PAPER_SHARE)).coerceIn(0f, 1f)
            gain[index] = 1f + (min(MAX_LOCAL_GAIN, max(1f, paper / max(1f, level[index]))) - 1f) * weight
        }
        return gain
    }

    private fun boxBlur(values: IntArray, width: Int, height: Int, radius: Int): FloatArray {
        val across = FloatArray(values.size)
        val sums = LongArray(max(width, height) + 1)
        for (y in 0 until height) {
            for (x in 0 until width) {
                sums[x + 1] = sums[x] + values[y * width + x]
            }
            for (x in 0 until width) {
                val first = max(0, x - radius)
                val end = min(width, x + radius + 1)
                across[y * width + x] = (sums[end] - sums[first]).toFloat() / (end - first)
            }
        }
        val result = FloatArray(values.size)
        val columnSums = DoubleArray(height + 1)
        for (x in 0 until width) {
            for (y in 0 until height) {
                columnSums[y + 1] = columnSums[y] + across[y * width + x]
            }
            for (y in 0 until height) {
                val first = max(0, y - radius)
                val end = min(height, y + radius + 1)
                result[y * width + x] = ((columnSums[end] - columnSums[first]) / (end - first)).toFloat()
            }
        }
        return result
    }

    private fun mix(soft: Float, strong: Float, fade: Float): Float = soft + (strong - soft) * fade

    private val LUMA_WEIGHTS = intArrayOf(
        (LUMA_RED * WEIGHT_ONE).roundToInt(),
        (LUMA_GREEN * WEIGHT_ONE).roundToInt(),
        (LUMA_BLUE * WEIGHT_ONE).roundToInt(),
    )
}
