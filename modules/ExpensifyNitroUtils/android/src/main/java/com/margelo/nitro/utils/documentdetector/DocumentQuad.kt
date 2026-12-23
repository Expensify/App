package com.margelo.nitro.utils

import com.margelo.nitro.utils.DocumentModel.Companion.HEATMAP_SIZE
import com.margelo.nitro.utils.DocumentModel.Companion.HEATMAP_STRIDE
import com.margelo.nitro.utils.DocumentModel.Pass
import com.margelo.nitro.utils.DocumentModel.Region
import kotlin.math.abs
import kotlin.math.atan2
import kotlin.math.hypot
import kotlin.math.max
import kotlin.math.min

internal object DocumentQuad {
    internal class Rectangle(val corners: Array<DoubleArray>, val rebuiltCorner: Int, val confidence: Double)

    internal class PaperPatches(val largestRegion: Region?, val largestCount: Int, val secondCount: Int)

    fun findPaperPatches(pass: Pass, width: Int, height: Int): PaperPatches {
        var isPaper = BooleanArray(HEATMAP_SIZE * HEATMAP_SIZE) { pass.mask[it] > 0 }
        repeat(SHEET_SPLIT_CELLS) { isPaper = erodePaper(isPaper) }
        val isSeen = BooleanArray(HEATMAP_SIZE * HEATMAP_SIZE)
        val queue = IntArray(HEATMAP_SIZE * HEATMAP_SIZE)
        var bestCount = 0
        var secondCount = 0
        var bestBox = IntArray(4)
        for (start in 0 until HEATMAP_SIZE * HEATMAP_SIZE) {
            if (isSeen[start] || !isPaper[start]) {
                continue
            }
            var head = 0
            var tail = 0
            queue[tail++] = start
            isSeen[start] = true
            val box = intArrayOf(HEATMAP_SIZE, HEATMAP_SIZE, -1, -1)
            while (head < tail) {
                val cell = queue[head++]
                val x = cell % HEATMAP_SIZE
                val y = cell / HEATMAP_SIZE
                box[0] = min(box[0], x)
                box[1] = min(box[1], y)
                box[2] = max(box[2], x)
                box[3] = max(box[3], y)
                for (neighbor in intArrayOf(cell - 1, cell + 1, cell - HEATMAP_SIZE, cell + HEATMAP_SIZE)) {
                    val isAdjacent = neighbor / HEATMAP_SIZE == y || abs(neighbor - cell) == HEATMAP_SIZE
                    if (neighbor < 0 || neighbor >= isSeen.size || !isAdjacent || isSeen[neighbor] || !isPaper[neighbor]) {
                        continue
                    }
                    isSeen[neighbor] = true
                    queue[tail++] = neighbor
                }
            }
            if (tail > bestCount) {
                secondCount = bestCount
                bestCount = tail
                bestBox = box
            } else if (tail > secondCount) {
                secondCount = tail
            }
        }
        if (bestCount < MIN_PATCH_SHARE * HEATMAP_SIZE * HEATMAP_SIZE) {
            return PaperPatches(null, bestCount, secondCount)
        }
        bestBox = intArrayOf(
            max(0, bestBox[0] - SHEET_SPLIT_CELLS),
            max(0, bestBox[1] - SHEET_SPLIT_CELLS),
            min(HEATMAP_SIZE - 1, bestBox[2] + SHEET_SPLIT_CELLS),
            min(HEATMAP_SIZE - 1, bestBox[3] + SHEET_SPLIT_CELLS),
        )
        val toUprightX = { cell: Int -> pass.region.x + (cell * HEATMAP_STRIDE - pass.offsetX) / pass.scale }
        val toUprightY = { cell: Int -> pass.region.y + (cell * HEATMAP_STRIDE - pass.offsetY) / pass.scale }
        val left = toUprightX(bestBox[0])
        val top = toUprightY(bestBox[1])
        val right = toUprightX(bestBox[2] + 1)
        val bottom = toUprightY(bestBox[3] + 1)
        val marginX = (right - left) * PATCH_MARGIN
        val marginY = (bottom - top) * PATCH_MARGIN
        val x = (left - marginX).coerceAtLeast(0.0)
        val y = (top - marginY).coerceAtLeast(0.0)
        val regionWidth = (right + marginX).coerceAtMost(width.toDouble()) - x
        val regionHeight = (bottom + marginY).coerceAtMost(height.toDouble()) - y
        if (regionWidth * regionHeight >= MAX_PATCH_REGION_SHARE * width * height) {
            return PaperPatches(null, bestCount, secondCount)
        }
        return PaperPatches(Region(x, y, regionWidth, regionHeight), bestCount, secondCount)
    }

    private fun erodePaper(isPaper: BooleanArray): BooleanArray =
        BooleanArray(isPaper.size) { cell ->
            val x = cell % HEATMAP_SIZE
            val y = cell / HEATMAP_SIZE
            isPaper[cell] &&
                (x == 0 || isPaper[cell - 1]) &&
                (x == HEATMAP_SIZE - 1 || isPaper[cell + 1]) &&
                (y == 0 || isPaper[cell - HEATMAP_SIZE]) &&
                (y == HEATMAP_SIZE - 1 || isPaper[cell + HEATMAP_SIZE])
        }

    fun toRectangle(corners: Array<DoubleArray>, peaks: DoubleArray): Rectangle? {
        if (peaks.all { it >= MIN_CORNER_PEAK } && isClockwiseConvex(corners) && computeRectangleShapeError(corners, MAX_ANGLE_DEVIATION) <= 1.0) {
            return Rectangle(corners, NO_REBUILT_CORNER, peaks.minOrNull() ?: 0.0)
        }
        var best: Rectangle? = null
        var bestError = Double.MAX_VALUE
        for (rebuilt in 0 until 4) {
            val kept = (0 until 4).filter { it != rebuilt }
            if (kept.any { peaks[it] < MIN_CORNER_PEAK }) {
                continue
            }
            val previous = corners[(rebuilt + 3) % 4]
            val next = corners[(rebuilt + 1) % 4]
            val opposite = corners[(rebuilt + 2) % 4]
            // A receipt seen from above is close to a parallelogram, so a missing corner is the sum of its neighbors minus the
            // opposite corner.
            val candidate = Array(4) { if (it == rebuilt) doubleArrayOf(previous[0] + next[0] - opposite[0], previous[1] + next[1] - opposite[1]) else corners[it] }
            if (!isClockwiseConvex(candidate)) {
                continue
            }
            val error = computeRectangleShapeError(candidate, MAX_REBUILT_ANGLE_DEVIATION)
            if (error <= 1.0 && error < bestError) {
                bestError = error
                best = Rectangle(candidate, rebuilt, kept.minOf { peaks[it] })
            }
        }
        return best
    }

    fun getCentreRegion(uprightWidth: Int, uprightHeight: Int) =
        Region(
            uprightWidth * (1 - CENTRE_SHARE) / 2,
            uprightHeight * (1 - CENTRE_SHARE) / 2,
            uprightWidth * CENTRE_SHARE,
            uprightHeight * CENTRE_SHARE,
        )

    fun getMaxAngleDeviation(rebuiltCorner: Int) = if (rebuiltCorner >= 0) MAX_REBUILT_ANGLE_DEVIATION else MAX_ANGLE_DEVIATION

    fun computeRectangleShapeError(corners: Array<DoubleArray>, maxAngleDeviation: Double): Double {
        var worstAngle = 0.0
        for (corner in 0 until 4) {
            val previous = corners[(corner + 3) % 4]
            val current = corners[corner]
            val next = corners[(corner + 1) % 4]
            val ax = previous[0] - current[0]
            val ay = previous[1] - current[1]
            val bx = next[0] - current[0]
            val by = next[1] - current[1]
            val angle = Math.toDegrees(atan2(abs(ax * by - ay * bx), ax * bx + ay * by))
            worstAngle = max(worstAngle, abs(angle - 90))
        }
        val sides = DoubleArray(4) { hypot(corners[(it + 1) % 4][0] - corners[it][0], corners[(it + 1) % 4][1] - corners[it][1]) }
        var worstRatio = 1.0
        for (side in 0 until 2) {
            worstRatio = min(worstRatio, min(sides[side], sides[side + 2]) / max(sides[side], sides[side + 2]))
        }
        return max(worstAngle / maxAngleDeviation, (1 - worstRatio) / (1 - MIN_OPPOSITE_SIDE_RATIO))
    }

    fun snapToEdges(
        model: DocumentModel,
        corners: Array<DoubleArray>,
        width: Int,
        height: Int,
        rowStride: Int,
        rotation: Int,
        uprightWidth: Int,
        uprightHeight: Int,
    ): Pair<Array<DoubleArray>, Int>? {
        val band = SNAP_BAND * min(uprightWidth, uprightHeight)
        val bandSteps = band.toInt()
        val linePoints = Array(4) { corners[it].copyOf() }
        val directions = Array(4) { side ->
            val a = corners[side]
            val b = corners[(side + 1) % 4]
            val length = hypot(b[0] - a[0], b[1] - a[1])
            doubleArrayOf((b[0] - a[0]) / length, (b[1] - a[1]) / length)
        }
        var movedSides = 0
        for (side in 0 until 4) {
            val a = corners[side]
            val b = corners[(side + 1) % 4]
            val normalX = directions[side][1]
            val normalY = -directions[side][0]
            var bestOffset = 0
            var bestScore = 0.0
            for (offset in -bandSteps..bandSteps) {
                var sum = 0.0
                for (sample in 0 until SNAP_SAMPLES) {
                    val t = SNAP_SIDE_START + (1 - 2 * SNAP_SIDE_START) * sample / (SNAP_SAMPLES - 1)
                    val x = a[0] + (b[0] - a[0]) * t + normalX * offset
                    val y = a[1] + (b[1] - a[1]) * t + normalY * offset
                    val outside = model.readLumaAt(x + normalX * SNAP_PROBE, y + normalY * SNAP_PROBE, width, height, rowStride, rotation, uprightWidth, uprightHeight)
                    val inside = model.readLumaAt(x - normalX * SNAP_PROBE, y - normalY * SNAP_PROBE, width, height, rowStride, rotation, uprightWidth, uprightHeight)
                    sum += outside - inside
                }
                val score = abs(sum) / SNAP_SAMPLES
                if (score > bestScore) {
                    bestScore = score
                    bestOffset = offset
                }
            }
            if (bestScore >= MIN_EDGE_CONTRAST && bestOffset != 0) {
                linePoints[side][0] += normalX * bestOffset
                linePoints[side][1] += normalY * bestOffset
                movedSides++
            }
        }
        if (movedSides == 0) {
            return Pair(corners, 0)
        }

        val snapped = Array(4) { corner ->
            val previous = (corner + 3) % 4
            intersect(linePoints[previous], directions[previous], linePoints[corner], directions[corner]) ?: return null
        }
        for (corner in 0 until 4) {
            if (hypot(snapped[corner][0] - corners[corner][0], snapped[corner][1] - corners[corner][1]) > SNAP_MAX_CORNER_SHIFT * band) {
                return null
            }
        }
        return if (isClockwiseConvex(snapped)) Pair(snapped, movedSides) else null
    }

    fun computeMaskIou(corners: Array<DoubleArray>, pass: Pass): Double {
        val cells = Array(4) { corner ->
            doubleArrayOf(
                ((corners[corner][0] - pass.region.x) * pass.scale + pass.offsetX) / HEATMAP_STRIDE,
                ((corners[corner][1] - pass.region.y) * pass.scale + pass.offsetY) / HEATMAP_STRIDE,
            )
        }
        var intersection = 0
        var union = 0
        for (y in 0 until HEATMAP_SIZE) {
            for (x in 0 until HEATMAP_SIZE) {
                val isInMask = pass.mask[y * HEATMAP_SIZE + x] > 0
                val isInQuad = isInsideClockwiseQuad(cells, x + 0.5, y + 0.5)
                if (isInMask && isInQuad) {
                    intersection++
                }
                if (isInMask || isInQuad) {
                    union++
                }
            }
        }
        return if (union == 0) 0.0 else intersection.toDouble() / union
    }

    fun intersect(pointA: DoubleArray, directionA: DoubleArray, pointB: DoubleArray, directionB: DoubleArray): DoubleArray? {
        val denominator = directionA[0] * directionB[1] - directionA[1] * directionB[0]
        if (abs(denominator) < 1e-6) {
            return null
        }
        val t = ((pointB[0] - pointA[0]) * directionB[1] - (pointB[1] - pointA[1]) * directionB[0]) / denominator
        return doubleArrayOf(pointA[0] + directionA[0] * t, pointA[1] + directionA[1] * t)
    }

    private fun isInsideClockwiseQuad(corners: Array<DoubleArray>, x: Double, y: Double): Boolean {
        for (index in 0 until 4) {
            val a = corners[index]
            val b = corners[(index + 1) % 4]
            if ((b[0] - a[0]) * (y - a[1]) - (b[1] - a[1]) * (x - a[0]) < 0) {
                return false
            }
        }
        return true
    }

    fun isClockwiseConvex(corners: Array<DoubleArray>): Boolean {
        for (index in 0 until 4) {
            val a = corners[index]
            val b = corners[(index + 1) % 4]
            val c = corners[(index + 2) % 4]
            val cross = (b[0] - a[0]) * (c[1] - b[1]) - (b[1] - a[1]) * (c[0] - b[0])
            if (cross <= 0) {
                return false
            }
        }
        return true
    }

    internal const val NO_REBUILT_CORNER = -1

    internal const val MIN_MASK_IOU = 0.6

    internal const val MIN_REBUILT_MASK_IOU = 0.75

    private const val CENTRE_SHARE = 0.75

    private const val MIN_CORNER_PEAK = 0.2

    private const val MAX_ANGLE_DEVIATION = 25.0

    private const val MAX_REBUILT_ANGLE_DEVIATION = 10.0

    private const val MIN_OPPOSITE_SIDE_RATIO = 0.7

    private const val SNAP_BAND = 0.03

    private const val SNAP_SAMPLES = 24
    private const val SNAP_SIDE_START = 0.15

    private const val SNAP_PROBE = 3.0

    internal const val MIN_EDGE_CONTRAST = 6.0

    private const val SNAP_MAX_CORNER_SHIFT = 2.0

    private const val MIN_PATCH_SHARE = 0.05

    private const val PATCH_MARGIN = 0.15

    private const val OUTLINE_MARGIN = 0.15

    private const val MAX_PATCH_REGION_SHARE = 0.9

    internal const val SECOND_SHEET_SHARE = 0.2

    private const val SHEET_SPLIT_CELLS = 2
}
