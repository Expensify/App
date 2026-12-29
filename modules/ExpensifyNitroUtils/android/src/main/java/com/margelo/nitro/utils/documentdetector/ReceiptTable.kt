package com.margelo.nitro.utils

import android.graphics.Bitmap
import android.os.SystemClock
import android.util.Log
import kotlin.math.cbrt
import kotlin.math.hypot
import kotlin.math.max
import kotlin.math.min
import kotlin.math.pow
import kotlin.math.roundToInt

object ReceiptTable {
    private const val TAG = "ReceiptTable"

    private const val MIN_COLOR_DISTANCE = 14f

    private const val CLOSE_SHARE = 1.0

    private const val MAX_DARK_SHARE = 0.65f
    private const val MIN_DARK_COLOR_DISTANCE = 6f
    private const val MAX_SPREAD_SHARE = 0.08f
    private const val SMOOTH_SHARE = 0.5

    private const val MAX_REACH_SHARE = 2.0

    private const val MAX_SHADOW_SHARE = 0.85f
    private const val SHADOW_SMOOTH_SHARE = 0.25
    private const val SHADOW_REACH_SHARE = 1.0

    private const val RING_PRINT_SHARE = 0.6f

    private const val CORE_PRINT_SHARE = 0.45f

    private const val MAX_TABLE_PRINT_SHARE = 0.02

    private const val MIN_BLEND_SHARE = 0.02f

    private const val PAINTED_SHARE = 0.5f

    private const val PAPER_SAMPLE_STRIDE = 7

    private const val CHARACTER_SHARE = 0.027
    private const val NOISE_SHARE = 0.15
    private const val GROW_SHARE = 0.3
    private const val MIN_REGION_SHARE = 0.5
    private const val WORKING_SHORT_SIDE = 240.0

    private val linear = FloatArray(256) { value ->
        val c = value / 255f
        if (c <= 0.04045f) c / 12.92f else ((c + 0.055f) / 1.055f).toDouble().pow(2.4).toFloat()
    }

    fun paintWhite(colorSource: Bitmap, target: Bitmap): Float {
        if (colorSource.width != target.width || colorSource.height != target.height || !target.isMutable) {
            return 0f
        }
        val startedAt = SystemClock.elapsedRealtime()
        val width = colorSource.width
        val height = colorSource.height
        val pixels = ReceiptWarp.readPixels(colorSource)
        val scale = max(1, (min(width, height) / WORKING_SHORT_SIDE).roundToInt())
        val smallWidth = width / scale
        val smallHeight = height / scale
        val count = smallWidth * smallHeight
        val lightness = FloatArray(count)
        val greenRed = FloatArray(count)
        val blueYellow = FloatArray(count)
        ReceiptLighting.forEachRowBand(smallHeight) { firstRow, endRow ->
            for (y in firstRow until endRow) {
                for (x in 0 until smallWidth) {
                    var red = 0f
                    var green = 0f
                    var blue = 0f
                    for (dy in 0 until scale) {
                        for (dx in 0 until scale) {
                            val pixel = pixels[(y * scale + dy) * width + x * scale + dx]
                            red += linear[pixel shr 16 and 0xFF]
                            green += linear[pixel shr 8 and 0xFF]
                            blue += linear[pixel and 0xFF]
                        }
                    }
                    val share = 1f / (scale * scale)
                    red *= share
                    green *= share
                    blue *= share
                    val fx = labCurve((0.4124f * red + 0.3576f * green + 0.1805f * blue) / 0.95047f)
                    val fy = labCurve(0.2126f * red + 0.7152f * green + 0.0722f * blue)
                    val fz = labCurve((0.0193f * red + 0.1192f * green + 0.9505f * blue) / 1.08883f)
                    val index = y * smallWidth + x
                    lightness[index] = 116f * fy - 16f
                    greenRed[index] = 500f * (fx - fy)
                    blueYellow[index] = 200f * (fy - fz)
                }
            }
            0
        }

        val centerWidth = smallWidth * 4 / 5 - smallWidth / 5
        val centerHeight = smallHeight * 4 / 5 - smallHeight / 5
        if (centerWidth <= 0 || centerHeight <= 0) {
            return 0f
        }
        val center = IntArray(centerWidth * centerHeight) { (smallHeight / 5 + it / centerWidth) * smallWidth + smallWidth / 5 + it % centerWidth }
        val medianLightness = ReceiptMorph.median(FloatArray(center.size) { lightness[center[it]] })
        var brightCount = 0
        for (index in center) {
            if (lightness[index] >= medianLightness) {
                center[brightCount++] = index
            }
        }
        val paperGreenRed = ReceiptMorph.median(FloatArray(brightCount) { greenRed[center[it]] })
        val paperBlueYellow = ReceiptMorph.median(FloatArray(brightCount) { blueYellow[center[it]] })

        val characterHeight = min(smallWidth, smallHeight) * CHARACTER_SHARE
        val noiseRadius = max(1, (NOISE_SHARE * characterHeight).toInt())
        var distance = IntArray(count) { (hypot(greenRed[it] - paperGreenRed, blueYellow[it] - paperBlueYellow) * 10f).roundToInt() }
        distance = ReceiptMorph.box2D(distance, smallWidth, smallHeight, noiseRadius)
        val threshold = (MIN_COLOR_DISTANCE * 10f).roundToInt()

        val paperLightness = ReceiptMorph.median(FloatArray(brightCount) { lightness[center[it]] })
        val smoothRadius = max(1, (SMOOTH_SHARE * characterHeight).toInt())
        val meanLightness = ReceiptMorph.boxFloat(lightness, smallWidth, smallHeight, smoothRadius)
        val meanSquare = ReceiptMorph.boxFloat(FloatArray(count) { lightness[it] * lightness[it] }, smallWidth, smallHeight, smoothRadius)
        val darkThreshold = (MIN_DARK_COLOR_DISTANCE * 10f).roundToInt()
        val isSmooth = BooleanArray(count) { index ->
            kotlin.math.sqrt(max(0f, meanSquare[index] - meanLightness[index] * meanLightness[index])) < MAX_SPREAD_SHARE * paperLightness
        }
        val isTable = IntArray(count) { index ->
            val isDarkTable = meanLightness[index] < MAX_DARK_SHARE * paperLightness && distance[index] > darkThreshold && isSmooth[index]
            if (distance[index] > threshold || isDarkTable) 1 else 0
        }

        val output = ReceiptWarp.readPixels(target)
        val paperLevel = litPaperLevel(output, width, height)
        val blackLevel = (CORE_PRINT_SHARE * paperLevel).toInt()
        val printCount = IntArray(count)
        for (y in 0 until smallHeight * scale) {
            val smallRow = (y / scale) * smallWidth
            val rowStart = y * width
            for (x in 0 until smallWidth * scale) {
                if (isSmooth[smallRow + x / scale]) continue
                val pixel = output[rowStart + x]
                if (ReceiptMorph.luma(pixel) < blackLevel) {
                    printCount[smallRow + x / scale]++
                }
            }
        }
        var rejectedRegions = 0
        var mask = IntArray(count)
        val minArea = (MIN_REGION_SHARE * characterHeight).let { it * it }
        val label = IntArray(count)
        val stack = IntArray(count)
        val members = IntArray(count)
        var nextLabel = 1
        for (start in 0 until count) {
            if (isTable[start] == 0 || label[start] != 0) {
                continue
            }
            var top = 0
            var size = 0
            var touchesBorder = false
            stack[top++] = start
            label[start] = nextLabel
            while (top > 0) {
                val index = stack[--top]
                members[size++] = index
                val x = index % smallWidth
                val y = index / smallWidth
                if (x == 0 || y == 0 || x == smallWidth - 1 || y == smallHeight - 1) {
                    touchesBorder = true
                }
                for (dy in -1..1) {
                    val ny = y + dy
                    if (ny < 0 || ny >= smallHeight) {
                        continue
                    }
                    for (dx in -1..1) {
                        val nx = x + dx
                        if (nx < 0 || nx >= smallWidth) {
                            continue
                        }
                        val neighbor = ny * smallWidth + nx
                        if (label[neighbor] == 0 && isTable[neighbor] != 0) {
                            label[neighbor] = nextLabel
                            stack[top++] = neighbor
                        }
                    }
                }
            }
            var printInRegion = 0L
            for (i in 0 until size) {
                printInRegion += printCount[members[i]]
            }
            val hasPrint = printInRegion > MAX_TABLE_PRINT_SHARE * size * scale * scale
            if (touchesBorder && size >= minArea && hasPrint) {
                rejectedRegions++
            }
            if (touchesBorder && size >= minArea && !hasPrint) {
                for (i in 0 until size) {
                    mask[members[i]] = 1
                }
            }
            nextLabel++
        }

        val closeRadius = max(1, (CLOSE_SHARE * characterHeight).toInt())
        mask = ReceiptMorph.extreme(mask, smallWidth, smallHeight, closeRadius, isHorizontal = true, isMax = true)
        mask = ReceiptMorph.extreme(mask, smallWidth, smallHeight, closeRadius, isHorizontal = false, isMax = true)
        mask = ReceiptMorph.extreme(mask, smallWidth, smallHeight, closeRadius, isHorizontal = true, isMax = false)
        mask = ReceiptMorph.extreme(mask, smallWidth, smallHeight, closeRadius, isHorizontal = false, isMax = false)
        val closedMask = mask.copyOf()
        run {
            val bandRadius = max(1, (SHADOW_SMOOTH_SHARE * characterHeight).toInt())
            val bandMean = ReceiptMorph.boxFloat(lightness, smallWidth, smallHeight, bandRadius)
            val bandSquare = ReceiptMorph.boxFloat(FloatArray(count) { lightness[it] * lightness[it] }, smallWidth, smallHeight, bandRadius)
            val isShadow = BooleanArray(count) { index ->
                val spread = kotlin.math.sqrt(max(0f, bandSquare[index] - bandMean[index] * bandMean[index]))
                bandMean[index] < MAX_SHADOW_SHARE * paperLightness && spread < MAX_SPREAD_SHARE * paperLightness
            }
            repeat(max(1, (SHADOW_REACH_SHARE * characterHeight).toInt())) {
                val before = mask.copyOf()
                for (y in 0 until smallHeight) {
                    for (x in 0 until smallWidth) {
                        val index = y * smallWidth + x
                        if (before[index] != 0 || !isShadow[index]) continue
                        var hasTableNeighbor = false
                        for (dy in -1..1) {
                            val ny = y + dy
                            if (ny < 0 || ny >= smallHeight) continue
                            for (dx in -1..1) {
                                val nx = x + dx
                                if (nx in 0 until smallWidth && before[ny * smallWidth + nx] != 0) hasTableNeighbor = true
                            }
                        }
                        if (hasTableNeighbor) mask[index] = 1
                    }
                }
            }
        }
        val growRadius = max(1, (GROW_SHARE * characterHeight).toInt())
        mask = ReceiptMorph.extreme(mask, smallWidth, smallHeight, growRadius, isHorizontal = true, isMax = true)
        mask = ReceiptMorph.extreme(mask, smallWidth, smallHeight, growRadius, isHorizontal = false, isMax = true)
        var core = ReceiptMorph.extreme(closedMask, smallWidth, smallHeight, growRadius, isHorizontal = true, isMax = true)
        core = ReceiptMorph.extreme(core, smallWidth, smallHeight, growRadius, isHorizontal = false, isMax = true)
        var weight = ReceiptMorph.boxFloat(FloatArray(count) { mask[it].toFloat() }, smallWidth, smallHeight, 1)
        weight = ReceiptMorph.boxFloat(weight, smallWidth, smallHeight, 1)
        for (index in 0 until count) {
            weight[index] = min(1f, 2f * weight[index])
        }

        val printLevel = (RING_PRINT_SHARE * paperLevel).toInt()
        val leftColumn = IntArray(width)
        val rightColumn = IntArray(width)
        val acrossShare = FloatArray(width)
        for (x in 0 until width) {
            val gx = ((x + 0.5f) / scale - 0.5f).coerceIn(0f, (smallWidth - 1).toFloat())
            leftColumn[x] = gx.toInt()
            rightColumn[x] = min(leftColumn[x] + 1, smallWidth - 1)
            acrossShare[x] = gx - leftColumn[x]
        }
        val smallColumn = IntArray(width) { min(it / scale, smallWidth - 1) }
        val maxReach = (MAX_REACH_SHARE * characterHeight * scale).toInt()
        val painted = ReceiptLighting.forEachRowBand(height) { firstRow, endRow ->
            var paintedInBand = 0
            for (y in firstRow until endRow) {
                val gy = ((y + 0.5f) / scale - 0.5f).coerceIn(0f, (smallHeight - 1).toFloat())
                val top = gy.toInt() * smallWidth
                val bottom = min(gy.toInt() + 1, smallHeight - 1) * smallWidth
                val down = gy - gy.toInt()
                val coreRow = min(y / scale, smallHeight - 1) * smallWidth
                val rowReach = min(y, height - 1 - y)
                for (x in 0 until width) {
                    if (min(rowReach, min(x, width - 1 - x)) > maxReach) continue
                    val upper = weight[top + leftColumn[x]] + (weight[top + rightColumn[x]] - weight[top + leftColumn[x]]) * acrossShare[x]
                    val lower = weight[bottom + leftColumn[x]] + (weight[bottom + rightColumn[x]] - weight[bottom + leftColumn[x]]) * acrossShare[x]
                    val share = upper + (lower - upper) * down
                    if (share < MIN_BLEND_SHARE) continue
                    val index = y * width + x
                    val pixel = output[index]
                    val luma = ReceiptMorph.luma(pixel)
                    val cell = coreRow + smallColumn[x]
                    if (!isSmooth[cell] && luma < (if (core[cell] == 0) printLevel else blackLevel)) continue
                    val red = pixel shr 16 and 0xFF
                    val green = pixel shr 8 and 0xFF
                    val blue = pixel and 0xFF
                    output[index] = (pixel and -0x1000000) or
                        ((red + ((255 - red) * share).roundToInt()).coerceAtMost(255) shl 16) or
                        ((green + ((255 - green) * share).roundToInt()).coerceAtMost(255) shl 8) or
                        (blue + ((255 - blue) * share).roundToInt()).coerceAtMost(255)
                    if (share >= PAINTED_SHARE) paintedInBand++
                }
            }
            paintedInBand
        }
        if (painted > 0) {
            target.setPixels(output, 0, width, 0, 0, width, height)
        }
        val share = painted.toFloat() / (width * height)
        Log.i(TAG, "painted ${(share * 1000).roundToInt() / 10f}% of ${width}x$height white, paper a/b ${paperGreenRed.roundToInt()}/${paperBlueYellow.roundToInt()}, threshold $MIN_COLOR_DISTANCE, close $closeRadius at 1/$scale, $rejectedRegions regions with print kept in ${SystemClock.elapsedRealtime() - startedAt}ms")
        return share
    }

    private const val CURVE_STEPS = 4096
    private const val CURVE_RANGE = 1.25f
    private val curve = FloatArray(CURVE_STEPS + 2) { step ->
        val value = step * CURVE_RANGE / CURVE_STEPS
        if (value > 0.008856f) cbrt(value) else 7.787f * value + 16f / 116f
    }

    private fun labCurve(value: Float): Float {
        val position = (value * (CURVE_STEPS / CURVE_RANGE)).coerceIn(0f, CURVE_STEPS.toFloat())
        val step = position.toInt()
        return curve[step] + (curve[step + 1] - curve[step]) * (position - step)
    }

    private fun litPaperLevel(pixels: IntArray, width: Int, height: Int): Int {
        val values = ArrayList<Int>()
        for (y in height / 5 until height * 4 / 5 step PAPER_SAMPLE_STRIDE) {
            for (x in width / 5 until width * 4 / 5 step PAPER_SAMPLE_STRIDE) {
                val pixel = pixels[y * width + x]
                values.add(ReceiptMorph.luma(pixel))
            }
        }
        if (values.isEmpty()) return 255
        values.sort()
        return values[values.size * 3 / 4]
    }
}
