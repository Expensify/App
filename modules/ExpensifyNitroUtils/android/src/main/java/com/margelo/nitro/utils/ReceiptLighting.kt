package com.margelo.nitro.utils

import android.graphics.Bitmap
import android.os.SystemClock
import android.util.Log
import java.util.concurrent.Callable
import java.util.concurrent.Executors
import kotlin.math.abs
import kotlin.math.ceil
import kotlin.math.max
import kotlin.math.min
import kotlin.math.roundToInt

object ReceiptLighting {
    private const val TAG = "ReceiptLighting"

    private const val CELL_SHARE = 1.0 / 40
    private const val MIN_CELL_SIZE = 12

    private const val BLOCKS_PER_CELL_SIDE = 3

    private const val SMOOTHING_PASSES = 1

    const val LIT_PAPER_PERCENTILE = 0.9

    const val CLIPPED_LEVEL = 250f

    const val MIN_LIT_PAPER = 1f

    private const val MAX_GAIN = 2.5f

    private const val UNCHANGED_SHARE = 0.04f

    private const val PAPER_CHROMA = 40
    private const val TABLE_CHROMA = 70

    private const val BLOWN_OUT_LEVEL = 250
    private const val BLOWN_OUT_FADE = 10

    private const val LUMA_RED = 77
    private const val LUMA_GREEN = 150
    private const val LUMA_BLUE = 29

    private const val GAIN_ONE = 256
    private const val GAIN_SHIFT = 8

    private val THREAD_COUNT = min(4, Runtime.getRuntime().availableProcessors())
    private val workers by lazy { Executors.newFixedThreadPool(THREAD_COUNT) }

    private const val TABLE_SHARE = 0.55f
    private const val PAPER_SHARE = 0.8f

    private const val REFERENCE_DEPTH = 2
    private const val TABLE_RUN_LEVEL = 0.5f
    private const val MAX_TABLE_GAP = 6

    private const val LOCAL_PAPER_RADIUS_SHARE = 0.004
    private const val MIN_LOCAL_PAPER_RADIUS = 2
    private const val LOCAL_PAPER_SHRINK = 2

    private const val SMOOTHING_RANGE = 0.15f

    private const val MIN_TINT = 0.8f
    private const val MAX_TINT = 1.25f
    private const val CHANNELS = 3

    private const val MAX_CHANNEL = 255

    fun even(source: Bitmap): Bitmap {
        val startedAt = SystemClock.elapsedRealtime()
        val width = source.width
        val height = source.height
        val pixels = ReceiptWarp.readPixels(source)

        val luma = IntArray(pixels.size)
        forEachRowBand(height) { firstRow, endRow ->
            for (index in firstRow * width until endRow * width) {
                val pixel = pixels[index]
                luma[index] = ((pixel shr 16 and 0xFF) * LUMA_RED + (pixel shr 8 and 0xFF) * LUMA_GREEN + (pixel and 0xFF) * LUMA_BLUE) shr GAIN_SHIFT
            }
            0
        }

        val cellSize = max(MIN_CELL_SIZE, (min(width, height) * CELL_SHARE).roundToInt())
        val gridWidth = ceil(width.toDouble() / cellSize).toInt()
        val gridHeight = ceil(height.toDouble() / cellSize).toInt()
        val brightestColor = FloatArray(gridWidth * gridHeight * CHANNELS)
        val brightestBlocks = estimatePaper(luma, pixels, brightestColor, width, height, cellSize, gridWidth, gridHeight)
        val paperColor = FloatArray(brightestColor.size)
        val paper = smoothPaper(brightestBlocks, brightestColor, paperColor, gridWidth, gridHeight)
        val litPaper = getLitPaper(paper, gridWidth, gridHeight)
        if (litPaper < MIN_LIT_PAPER) {
            throw IllegalStateException("evenLighting found no lit paper")
        }
        val paperConfidence = getPaperConfidence(brightestBlocks, litPaper, gridWidth, gridHeight)
        val cellGain = getCellGains(paper, paperConfidence, litPaper)
        val gain = spreadGains(cellGain, paperConfidence, gridWidth, gridHeight)
        val glare = getCellGlare(paper, paperConfidence, litPaper)
        val tint = getCellTints(paper, paperColor, cellGain, paperConfidence, litPaper, gridWidth, gridHeight)
        val maxGain = gain.maxOrNull() ?: 1f
        val maxGlare = glare.maxOrNull() ?: 0f
        // No pixel is lifted above the lit paper's brightness. The gain is spread over the neighboring cells, so beside a
        // shadow's hard edge the lit side gets the shadow's gain, and without this cap it would turn white. The cap is set by
        // the paper level nearby (see getLocalPaper), which fills in strokes, so print is lifted as much as its own paper.
        val ceiling = litPaper.roundToInt()

        val changedCount = if (maxGain <= 1f && maxGlare <= 0f) {
            0
        } else {
            val localPaper = getLocalPaper(luma, width, height, max(MIN_LOCAL_PAPER_RADIUS, (min(width, height) * LOCAL_PAPER_RADIUS_SHARE).roundToInt()))
            val fixedGain = IntArray(gain.size) { (gain[it] * GAIN_ONE).roundToInt() }
            val fixedGlare = IntArray(glare.size) { (glare[it] * GAIN_ONE).roundToInt() }
            val fixedTint = IntArray(tint.size) { (tint[it] * GAIN_ONE).roundToInt() }
            val leftCell = IntArray(width)
            val rightShare = IntArray(width)
            for (x in 0 until width) {
                val gridX = ((x + 0.5f) / cellSize - 0.5f).coerceIn(0f, (gridWidth - 1).toFloat())
                leftCell[x] = min(gridX.toInt(), gridWidth - 2).coerceAtLeast(0)
                rightShare[x] = ((gridX - leftCell[x]) * GAIN_ONE).roundToInt().coerceIn(0, GAIN_ONE)
            }
            forEachRowBand(height) { firstRow, endRow ->
                val rowGain = IntArray(gridWidth + 1)
                val rowGlare = IntArray(gridWidth + 1)
                val rowTint = IntArray((gridWidth + 1) * CHANNELS)
                val pixelTint = IntArray(CHANNELS)
                var count = 0
                for (y in firstRow until endRow) {
                    val gridY = ((y + 0.5f) / cellSize - 0.5f).coerceIn(0f, (gridHeight - 1).toFloat())
                    val topRow = gridY.toInt() * gridWidth
                    val bottomRow = min(gridY.toInt() + 1, gridHeight - 1) * gridWidth
                    val bottomShare = ((gridY - gridY.toInt()) * GAIN_ONE).roundToInt()
                    var isRowChanged = false
                    for (cellX in 0 until gridWidth) {
                        val top = fixedGain[topRow + cellX]
                        rowGain[cellX] = top + (((fixedGain[bottomRow + cellX] - top) * bottomShare) shr GAIN_SHIFT)
                        val topGlare = fixedGlare[topRow + cellX]
                        rowGlare[cellX] = topGlare + (((fixedGlare[bottomRow + cellX] - topGlare) * bottomShare) shr GAIN_SHIFT)
                        for (channel in 0 until CHANNELS) {
                            val topTint = fixedTint[(topRow + cellX) * CHANNELS + channel]
                            rowTint[cellX * CHANNELS + channel] = topTint + (((fixedTint[(bottomRow + cellX) * CHANNELS + channel] - topTint) * bottomShare) shr GAIN_SHIFT)
                        }
                        isRowChanged = isRowChanged || rowGain[cellX] > GAIN_ONE || rowGlare[cellX] > 0
                    }
                    // One extra column copies the last cell, so blending towards the right neighbor also works at the right edge.
                    rowGain[gridWidth] = rowGain[gridWidth - 1]
                    rowGlare[gridWidth] = rowGlare[gridWidth - 1]
                    for (channel in 0 until CHANNELS) {
                        rowTint[gridWidth * CHANNELS + channel] = rowTint[(gridWidth - 1) * CHANNELS + channel]
                    }
                    if (!isRowChanged) {
                        continue
                    }
                    val rowStart = y * width
                    for (x in 0 until width) {
                        val left = rowGain[leftCell[x]]
                        val pixelGain = left + (((rowGain[leftCell[x] + 1] - left) * rightShare[x]) shr GAIN_SHIFT)
                        val leftGlare = rowGlare[leftCell[x]]
                        val pixelGlare = leftGlare + (((rowGlare[leftCell[x] + 1] - leftGlare) * rightShare[x]) shr GAIN_SHIFT)
                        if (pixelGain <= GAIN_ONE && pixelGlare <= 0) {
                            continue
                        }
                        val index = rowStart + x
                        val pixel = pixels[index]
                        val red = pixel shr 16 and 0xFF
                        val green = pixel shr 8 and 0xFF
                        val blue = pixel and 0xFF
                        val chroma = max(red, max(green, blue)) - min(red, min(green, blue))
                        // Strongly colored pixels are the table showing through the paper's edge, such as wood, so they keep their value.
                        if (chroma >= TABLE_CHROMA) {
                            continue
                        }
                        val paperShare = if (chroma <= PAPER_CHROMA) GAIN_ONE else (TABLE_CHROMA - chroma) * GAIN_ONE / (TABLE_CHROMA - PAPER_CHROMA)
                        val brightest = max(red, max(green, blue))
                        // Nothing is left under a blown-out pixel, so glare is taken off less the closer a pixel is to blown out.
                        val visibleShare = ((BLOWN_OUT_LEVEL - brightest) * GAIN_ONE / BLOWN_OUT_FADE).coerceIn(0, GAIN_ONE)
                        val dimming = (((pixelGlare * paperShare) shr GAIN_SHIFT) * visibleShare) shr (2 * GAIN_SHIFT)
                        val pixelLuma = luma[index]
                        val pixelPaper = localPaper.values[(y / LOCAL_PAPER_SHRINK) * localPaper.width + x / LOCAL_PAPER_SHRINK]
                        val cappedGain = if (pixelPaper >= ceiling) GAIN_ONE else if (pixelPaper == 0) pixelGain else min(pixelGain, ceiling * GAIN_ONE / pixelPaper)
                        val addedLight = (pixelLuma * ((max(GAIN_ONE, cappedGain) - GAIN_ONE) * paperShare shr GAIN_SHIFT)) shr GAIN_SHIFT
                        val leftTint = leftCell[x] * CHANNELS
                        for (channel in 0 until CHANNELS) {
                            val left = rowTint[leftTint + channel]
                            val cellTint = left + (((rowTint[leftTint + CHANNELS + channel] - left) * rightShare[x]) shr GAIN_SHIFT)
                            pixelTint[channel] = GAIN_ONE + (((cellTint - GAIN_ONE) * paperShare) shr GAIN_SHIFT)
                        }
                        count++
                        pixels[index] = (pixel and -0x1000000) or
                            (max(0, lift(red + addedLight, pixelTint[0]) - dimming) shl 16) or
                            (max(0, lift(green + addedLight, pixelTint[1]) - dimming) shl 8) or
                            max(0, lift(blue + addedLight, pixelTint[2]) - dimming)
                    }
                }
                count
            }
        }
        val output = Bitmap.createBitmap(width, height, Bitmap.Config.ARGB_8888)
        output.setPixels(pixels, 0, width, 0, 0, width, height)
        Log.i(TAG, "evened ${width}x$height, changed ${changedCount * 100L / pixels.size}% of pixels, max gain $maxGain, max glare $maxGlare in ${SystemClock.elapsedRealtime() - startedAt}ms")
        return output
    }

    // Each cell takes the largest gain around it, weighted by how sure it is to be paper. Blending the gain between cells
    // would leave the shaded side of a shadow's hard edge only partly lifted, a dark band along the edge.
    private fun spreadGains(gain: FloatArray, paperConfidence: FloatArray, gridWidth: Int, gridHeight: Int): FloatArray =
        FloatArray(gain.size) { index ->
            val cellX = index % gridWidth
            val cellY = index / gridWidth
            var largest = 1f
            for (neighborY in max(0, cellY - 1)..min(gridHeight - 1, cellY + 1)) {
                for (neighborX in max(0, cellX - 1)..min(gridWidth - 1, cellX + 1)) {
                    largest = max(largest, gain[neighborY * gridWidth + neighborX])
                }
            }
            max(gain[index], 1f + (largest - 1f) * paperConfidence[index])
        }

    // The paper level under each pixel: the darkest of the brightest values in a square around it. The brightest value fills
    // strokes narrower than the square with their paper, and the darkest of those keeps a shadow's edge where it is, so the
    // shaded paper right beside the edge is capped by its own level.
    // Worked out on an image shrunk by keeping the brightest pixel of each square, so it costs a fraction of the full size.
    private class LocalPaper(val values: IntArray, val width: Int)

    private fun getLocalPaper(luma: IntArray, width: Int, height: Int, radius: Int): LocalPaper {
        val smallWidth = (width + LOCAL_PAPER_SHRINK - 1) / LOCAL_PAPER_SHRINK
        val smallHeight = (height + LOCAL_PAPER_SHRINK - 1) / LOCAL_PAPER_SHRINK
        val small = IntArray(smallWidth * smallHeight)
        forEachRowBand(smallHeight) { firstRow, endRow ->
            for (y in firstRow until endRow) {
                for (x in 0 until smallWidth) {
                    var value = 0
                    for (sourceY in y * LOCAL_PAPER_SHRINK until min(height, (y + 1) * LOCAL_PAPER_SHRINK)) {
                        for (sourceX in x * LOCAL_PAPER_SHRINK until min(width, (x + 1) * LOCAL_PAPER_SHRINK)) {
                            value = max(value, luma[sourceY * width + sourceX])
                        }
                    }
                    small[y * smallWidth + x] = value
                }
            }
            0
        }
        val smallRadius = max(1, radius / LOCAL_PAPER_SHRINK)
        val brightest = filterSquare(small, smallWidth, smallHeight, smallRadius) { a, b -> max(a, b) }
        // The darkest pass reaches one shrunk pixel further: a shrunk pixel that straddles a shadow's edge holds the lit side's
        // value, and without the extra reach the shaded pixels inside it would be capped by the lit paper, a thin dark line.
        return LocalPaper(filterSquare(brightest, smallWidth, smallHeight, smallRadius + 1) { a, b -> min(a, b) }, smallWidth)
    }

    // Inlined so the pick is not called through a boxed function for every pixel.
    private inline fun filterSquare(values: IntArray, width: Int, height: Int, radius: Int, crossinline pick: (Int, Int) -> Int): IntArray {
        val across = IntArray(values.size)
        forEachRowBand(height) { firstRow, endRow ->
            val forward = IntArray(width)
            val backward = IntArray(width)
            for (y in firstRow until endRow) {
                filterLine(values, across, y * width, 1, width, radius, forward, backward, pick)
            }
            0
        }
        val result = IntArray(values.size)
        forEachRowBand(width) { firstColumn, endColumn ->
            val forward = IntArray(height)
            val backward = IntArray(height)
            for (x in firstColumn until endColumn) {
                filterLine(across, result, x, width, height, radius, forward, backward, pick)
            }
            0
        }
        return result
    }

    // Picks over a window of 2 * radius + 1 values along a line in three steps per value, whatever the radius: the line is
    // cut into blocks of the window's length, picked forward and backward within each block, and any window then spans
    // the end of one block and the start of the next.
    private inline fun filterLine(
        source: IntArray,
        target: IntArray,
        start: Int,
        stride: Int,
        count: Int,
        radius: Int,
        forward: IntArray,
        backward: IntArray,
        crossinline pick: (Int, Int) -> Int,
    ) {
        val window = 2 * radius + 1
        for (index in 0 until count) {
            val value = source[start + index * stride]
            forward[index] = if (index % window == 0) value else pick(forward[index - 1], value)
        }
        for (index in count - 1 downTo 0) {
            val value = source[start + index * stride]
            backward[index] = if (index == count - 1 || (index + 1) % window == 0) value else pick(backward[index + 1], value)
        }
        for (index in 0 until count) {
            val first = index - radius
            val last = index + radius
            target[start + index * stride] = if (first >= 0 && last < count) {
                pick(backward[first], forward[last])
            } else {
                var value = source[start + index * stride]
                for (near in max(0, first)..min(count - 1, last)) {
                    value = pick(value, source[start + near * stride])
                }
                value
            }
        }
    }

    private fun lift(channel: Int, gain: Int): Int = min(MAX_CHANNEL, (channel * gain + GAIN_ONE / 2) shr GAIN_SHIFT)

    fun forEachRowBand(height: Int, work: (firstRow: Int, endRow: Int) -> Int): Int {
        val bandHeight = (height + THREAD_COUNT - 1) / THREAD_COUNT
        val bands = (0 until height step bandHeight).map { firstRow -> Callable { work(firstRow, min(height, firstRow + bandHeight)) } }
        return workers.invokeAll(bands).sumOf { it.get() }
    }

    private fun estimatePaper(
        luma: IntArray,
        pixels: IntArray,
        color: FloatArray,
        width: Int,
        height: Int,
        cellSize: Int,
        gridWidth: Int,
        gridHeight: Int,
    ): FloatArray {
        val blockSize = max(1, cellSize / BLOCKS_PER_CELL_SIDE)
        val paper = FloatArray(gridWidth * gridHeight)
        for (cellY in 0 until gridHeight) {
            for (cellX in 0 until gridWidth) {
                val cell = cellY * gridWidth + cellX
                var brightest = 0f
                var blockY = cellY * cellSize
                while (blockY < min(height, (cellY + 1) * cellSize)) {
                    var blockX = cellX * cellSize
                    while (blockX < min(width, (cellX + 1) * cellSize)) {
                        var sum = 0
                        var redSum = 0
                        var greenSum = 0
                        var blueSum = 0
                        var count = 0
                        for (y in blockY until min(height, blockY + blockSize)) {
                            val rowStart = y * width
                            for (x in blockX until min(width, blockX + blockSize)) {
                                val pixel = pixels[rowStart + x]
                                sum += luma[rowStart + x]
                                redSum += pixel shr 16 and 0xFF
                                greenSum += pixel shr 8 and 0xFF
                                blueSum += pixel and 0xFF
                                count++
                            }
                        }
                        if (count > 0 && sum.toFloat() / count > brightest) {
                            brightest = sum.toFloat() / count
                            color[cell * CHANNELS] = redSum.toFloat() / count
                            color[cell * CHANNELS + 1] = greenSum.toFloat() / count
                            color[cell * CHANNELS + 2] = blueSum.toFloat() / count
                        }
                        blockX += blockSize
                    }
                    blockY += blockSize
                }
                paper[cell] = brightest
            }
        }
        return paper
    }

    private fun getPaperConfidence(paper: FloatArray, litPaper: Float, gridWidth: Int, gridHeight: Int): FloatArray {
        val tableLevel = TABLE_SHARE * litPaper
        val paperLevel = PAPER_SHARE * litPaper
        val hasReference = gridWidth > 2 * REFERENCE_DEPTH && gridHeight > 2 * REFERENCE_DEPTH
        val darkness = { index: Int ->
            val belowLitPaper = ((paper[index] - tableLevel) / (paperLevel - tableLevel)).coerceIn(0f, 1f)
            if (!hasReference) {
                belowLitPaper
            } else {
                // A shadow that reaches the crop edge darkens the paper further in as much as the edge, while the table stays
                // much darker than that paper, even in the shade. So a cell only counts as table when it is also dark next to
                // the cell two steps further in, and a shaded paper edge is lifted like the rest of the shadow.
                val referenceX = (index % gridWidth).coerceIn(REFERENCE_DEPTH, gridWidth - 1 - REFERENCE_DEPTH)
                val referenceY = (index / gridWidth).coerceIn(REFERENCE_DEPTH, gridHeight - 1 - REFERENCE_DEPTH)
                val share = paper[index] / max(MIN_LIT_PAPER, paper[referenceY * gridWidth + referenceX])
                max(belowLitPaper, ((share - TABLE_SHARE) / (PAPER_SHARE - TABLE_SHARE)).coerceIn(0f, 1f))
            }
        }
        // Dark cells on the grid's edge are the table around the receipt. A cell beside one may hold table too where the
        // paper's edge is crumpled, so it is weighted by its own darkness; cells further in count fully as paper.
        val edge = FloatArray(paper.size) { index -> if (isEdgeCell(index, gridWidth, gridHeight)) darkness(index) else 1f }
        fillShortTableRuns(edge, gridWidth, gridHeight)
        return FloatArray(paper.size) { index ->
            val cellX = index % gridWidth
            val cellY = index / gridWidth
            var touchesTable = false
            for (neighborY in max(0, cellY - 1)..min(gridHeight - 1, cellY + 1)) {
                for (neighborX in max(0, cellX - 1)..min(gridWidth - 1, cellX + 1)) {
                    touchesTable = touchesTable || edge[neighborY * gridWidth + neighborX] < 1f
                }
            }
            if (isEdgeCell(index, gridWidth, gridHeight) || !touchesTable) edge[index] else darkness(index)
        }
    }

    // Where a shadow's tip reaches the crop edge it can be narrower than the reference distance, so a few edge cells there
    // look like table. Table runs along the edge, so a short run of table cells with paper on both sides is paper.
    private fun fillShortTableRuns(confidence: FloatArray, gridWidth: Int, gridHeight: Int) {
        val sides = listOf(
            IntArray(gridWidth) { it },
            IntArray(gridWidth) { (gridHeight - 1) * gridWidth + it },
            IntArray(gridHeight) { it * gridWidth },
            IntArray(gridHeight) { it * gridWidth + gridWidth - 1 },
        )
        for (side in sides) {
            var start = 0
            while (start < side.size) {
                if (confidence[side[start]] >= TABLE_RUN_LEVEL) {
                    start++
                    continue
                }
                var end = start
                while (end + 1 < side.size && confidence[side[end + 1]] < TABLE_RUN_LEVEL) end++
                if (start > 0 && end < side.size - 1 && end - start < MAX_TABLE_GAP) {
                    val fill = min(confidence[side[start - 1]], confidence[side[end + 1]])
                    for (position in start..end) confidence[side[position]] = fill
                }
                start = end + 1
            }
        }
    }

    private fun smoothPaper(brightestBlocks: FloatArray, color: FloatArray, smoothedColor: FloatArray, gridWidth: Int, gridHeight: Int): FloatArray {
        var paper = brightestBlocks
        var paperColor = color
        repeat(SMOOTHING_PASSES) {
            val smoothed = FloatArray(paper.size)
            val smoothedPass = FloatArray(paperColor.size)
            for (cellY in 0 until gridHeight) {
                for (cellX in 0 until gridWidth) {
                    val cell = cellY * gridWidth + cellX
                    val own = paper[cell]
                    var sum = 0f
                    var count = 0
                    for (neighborY in max(0, cellY - 1)..min(gridHeight - 1, cellY + 1)) {
                        for (neighborX in max(0, cellX - 1)..min(gridWidth - 1, cellX + 1)) {
                            val neighborCell = neighborY * gridWidth + neighborX
                            val neighbor = paper[neighborCell]
                            if (abs(neighbor - own) <= SMOOTHING_RANGE * own) {
                                sum += neighbor
                                for (channel in 0 until CHANNELS) {
                                    smoothedPass[cell * CHANNELS + channel] += paperColor[neighborCell * CHANNELS + channel]
                                }
                                count++
                            }
                        }
                    }
                    smoothed[cell] = sum / count
                    for (channel in 0 until CHANNELS) {
                        smoothedPass[cell * CHANNELS + channel] /= count
                    }
                }
            }
            paper = smoothed
            paperColor = smoothedPass
        }
        paperColor.copyInto(smoothedColor)
        return paper
    }

    private fun isEdgeCell(index: Int, gridWidth: Int, gridHeight: Int): Boolean {
        val cellX = index % gridWidth
        val cellY = index / gridWidth
        return cellX == 0 || cellY == 0 || cellX == gridWidth - 1 || cellY == gridHeight - 1
    }

    private fun isAwayFromEdge(index: Int, hasInterior: Boolean, gridWidth: Int, gridHeight: Int): Boolean =
        !hasInterior || !isEdgeCell(index, gridWidth, gridHeight)

    private fun getLitPaper(paper: FloatArray, gridWidth: Int, gridHeight: Int): Float {
        val hasInterior = gridWidth > 2 && gridHeight > 2
        val litCandidates = paper.indices
            .filter { isAwayFromEdge(it, hasInterior, gridWidth, gridHeight) && paper[it] < CLIPPED_LEVEL }
            .map { paper[it] }
            .sorted()
        if (litCandidates.isEmpty()) {
            return MAX_CHANNEL.toFloat()
        }
        return litCandidates[min(litCandidates.size - 1, (litCandidates.size * LIT_PAPER_PERCENTILE).toInt())]
    }

    private fun getCellGlare(paper: FloatArray, paperConfidence: FloatArray, litPaper: Float): FloatArray =
        FloatArray(paper.size) { index ->
            // Glare is taken off only above the same unchanged band as the lift, fully from twice its width.
            val dimShare = ((paper[index] / litPaper - 1f - UNCHANGED_SHARE) / UNCHANGED_SHARE).coerceIn(0f, 1f)
            max(0f, paper[index] - litPaper) * dimShare * paperConfidence[index]
        }

    private fun getCellTints(paper: FloatArray, color: FloatArray, gain: FloatArray, paperConfidence: FloatArray, litPaper: Float, gridWidth: Int, gridHeight: Int): FloatArray {
        val hasInterior = gridWidth > 2 && gridHeight > 2
        val litColor = FloatArray(CHANNELS)
        var litCount = 0
        for (index in paper.indices) {
            val isLit = paper[index] >= (1f - UNCHANGED_SHARE) * litPaper && paper[index] < CLIPPED_LEVEL
            if (isLit && isAwayFromEdge(index, hasInterior, gridWidth, gridHeight)) {
                for (channel in 0 until CHANNELS) {
                    litColor[channel] += color[index * CHANNELS + channel] / max(1f, paper[index])
                }
                litCount++
            }
        }
        val tint = FloatArray(paper.size * CHANNELS) { 1f }
        if (litCount == 0) {
            return tint
        }
        for (index in paper.indices) {
            val liftShare = getLiftShare(paper[index], litPaper) * paperConfidence[index]
            val liftedBrightness = max(1f, paper[index] * gain[index])
            for (channel in 0 until CHANNELS) {
                val cellShare = (color[index * CHANNELS + channel] + paper[index] * (gain[index] - 1f)) / liftedBrightness
                val fullTint = ((litColor[channel] / litCount) / max(0.01f, cellShare)).coerceIn(MIN_TINT, MAX_TINT)
                tint[index * CHANNELS + channel] = 1f + (fullTint - 1f) * liftShare
            }
        }
        return tint
    }

    private fun getCellGains(paper: FloatArray, paperConfidence: FloatArray, litPaper: Float): FloatArray =
        FloatArray(paper.size) { index ->
            val fullGain = (litPaper / max(1f, paper[index])).coerceIn(1f, MAX_GAIN)
            1f + (fullGain - 1f) * getLiftShare(paper[index], litPaper) * paperConfidence[index]
        }

    private fun getLiftShare(paper: Float, litPaper: Float): Float = ((1f - UNCHANGED_SHARE - paper / litPaper) / UNCHANGED_SHARE).coerceIn(0f, 1f)
}
