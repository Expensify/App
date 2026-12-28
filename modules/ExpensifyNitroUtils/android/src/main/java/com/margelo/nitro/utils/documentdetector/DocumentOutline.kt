package com.margelo.nitro.utils

import com.margelo.nitro.utils.DocumentModel.Companion.HEATMAP_SIZE
import com.margelo.nitro.utils.DocumentModel.Companion.HEATMAP_STRIDE
import com.margelo.nitro.utils.DocumentModel.LumaReader
import com.margelo.nitro.utils.DocumentModel.Pass
import com.margelo.nitro.utils.DocumentQuad.MIN_EDGE_CONTRAST
import com.margelo.nitro.utils.DocumentQuad.intersect
import com.margelo.nitro.utils.DocumentQuad.isClockwiseConvex
import kotlin.math.abs
import kotlin.math.ceil
import kotlin.math.floor
import kotlin.math.hypot
import kotlin.math.max
import kotlin.math.min

internal object DocumentOutline {
    fun fitSidesPastFingers(corners: Array<DoubleArray>, pass: Pass, readLuma: LumaReader, isStill: Boolean = false): Array<DoubleArray>? {
        val shorterSide = (0 until 4).minOf { side -> hypot(corners[(side + 1) % 4][0] - corners[side][0], corners[(side + 1) % 4][1] - corners[side][1]) }
        if (shorterSide <= 0) {
            return null
        }
        val band = BEND_BAND * shorterSide
        val searchBand = if (isStill) STILL_SIDE_SEARCH_BAND * shorterSide else band
        val isFirmSide = BooleanArray(4)
        val step = HEATMAP_STRIDE / pass.scale / 2
        val maskCell = 2 * step
        val lumaSearch = LUMA_SEARCH_CELLS * maskCell
        val centreX = corners.sumOf { it[0] } / 4
        val centreY = corners.sumOf { it[1] } / 4
        val starts = Array(4) { corners[it].copyOf() }
        val directions = Array(4) { DoubleArray(2) }
        for (side in 0 until 4) {
            val a = corners[side]
            val b = corners[(side + 1) % 4]
            val length = hypot(b[0] - a[0], b[1] - a[1])
            var normalX = (b[1] - a[1]) / length
            var normalY = -(b[0] - a[0]) / length
            if (normalX * ((a[0] + b[0]) / 2 - centreX) + normalY * ((a[1] + b[1]) / 2 - centreY) < 0) {
                normalX = -normalX
                normalY = -normalY
            }
            val samplesT = ArrayList<Double>()
            val samplesOffset = ArrayList<Double>()
            for (sample in 0 until SIDE_FIT_SAMPLES) {
                val t = SIDE_FIT_INSET + (1 - 2 * SIDE_FIT_INSET) * sample / (SIDE_FIT_SAMPLES - 1)
                val x = a[0] + (b[0] - a[0]) * t
                val y = a[1] + (b[1] - a[1]) * t
                val found = findMaskBorder(x, y, normalX, normalY, searchBand, step, pass, isClippedToMask = isStill) ?: continue
                val edge = findLumaEdge(x, y, normalX, normalY, found - lumaSearch, found + lumaSearch, readLuma) ?: continue
                samplesT.add(t)
                samplesOffset.add(edge.coerceIn(-searchBand, searchBand))
            }
            val outermostFit = fitOutermostLine(samplesT, samplesOffset, SIDE_FIT_TOLERANCE_CELLS * maskCell)
            val mostInliersFit = if (isStill && (outermostFit == null || outermostFit[2] < MIN_FIRM_SIDE_SAMPLES)) {
                fitOutermostLine(samplesT, samplesOffset, SIDE_FIT_TOLERANCE_CELLS * maskCell, isMostInliers = true)?.takeIf { it[2] >= MIN_FIRM_SIDE_SAMPLES }
            } else {
                null
            }
            val fit = mostInliersFit ?: outermostFit
            isFirmSide[side] = fit != null && fit[2] >= MIN_FIRM_SIDE_SAMPLES
            val startOffset = fit?.get(0) ?: 0.0
            val endOffset = fit?.get(1) ?: 0.0
            val start = doubleArrayOf(a[0] + normalX * startOffset, a[1] + normalY * startOffset)
            val end = doubleArrayOf(b[0] + normalX * endOffset, b[1] + normalY * endOffset)
            starts[side] = start
            val length2 = hypot(end[0] - start[0], end[1] - start[1])
            directions[side] = doubleArrayOf((end[0] - start[0]) / length2, (end[1] - start[1]) / length2)
        }
        val fitted = Array(4) { corner ->
            val previous = (corner + 3) % 4
            val meeting = intersect(starts[previous], directions[previous], starts[corner], directions[corner]) ?: return null
            val isFirmCorner = isStill && (isFirmSide[previous] || isFirmSide[corner])
            val maxShift = if (isFirmCorner) FIRM_STILL_CORNER_SHIFT * shorterSide else 2 * band
            if (hypot(meeting[0] - corners[corner][0], meeting[1] - corners[corner][1]) > maxShift) {
                return null
            }
            meeting
        }
        return if (isClockwiseConvex(fitted)) fitted else null
    }

    private fun fitOutermostLine(samplesT: List<Double>, samplesOffset: List<Double>, tolerance: Double, isMostInliers: Boolean = false): DoubleArray? {
        val count = samplesT.size
        if (count < MIN_SIDE_FIT_SAMPLES) {
            return null
        }
        var bestInliers: List<Int>? = null
        var bestMiddle = Double.NEGATIVE_INFINITY
        val candidates = ArrayList<Triple<List<Int>, Int, Double>>()
        for (first in 0 until count) {
            for (second in first + 1 until count) {
                val slope = (samplesOffset[second] - samplesOffset[first]) / (samplesT[second] - samplesT[first])
                val residuals = (0 until count).map { samplesOffset[it] - samplesOffset[first] - slope * (samplesT[it] - samplesT[first]) }
                val inliers = (0 until count).filter { abs(residuals[it]) <= tolerance }
                if (inliers.size < MIN_SIDE_FIT_SAMPLES || samplesT[inliers.last()] - samplesT[inliers.first()] < MIN_SIDE_FIT_SPAN) {
                    continue
                }
                candidates.add(Triple(inliers, residuals.count { it > tolerance }, samplesOffset[first] + slope * (0.5 - samplesT[first])))
            }
        }
        val fewestOutside = candidates.minOfOrNull { it.second } ?: return null
        val fair = if (isMostInliers) candidates else candidates.filter { it.second == fewestOutside }
        val mostInliers = fair.maxOf { it.first.size }
        for (candidate in fair) {
            if (candidate.first.size >= mostInliers - MAX_SIDE_FIT_SHORTFALL && candidate.third > bestMiddle) {
                bestMiddle = candidate.third
                bestInliers = candidate.first
            }
        }
        val inliers = bestInliers ?: return null
        val meanT = inliers.sumOf { samplesT[it] } / inliers.size
        val meanOffset = inliers.sumOf { samplesOffset[it] } / inliers.size
        val spread = inliers.sumOf { (samplesT[it] - meanT) * (samplesT[it] - meanT) }
        val slope = if (spread > 0) inliers.sumOf { (samplesT[it] - meanT) * (samplesOffset[it] - meanOffset) } / spread else 0.0
        val start = meanOffset - slope * meanT
        return doubleArrayOf(start, start + slope, inliers.size.toDouble())
    }

    fun bendOutline(corners: Array<DoubleArray>, pass: Pass, uprightWidth: Int, uprightHeight: Int, readLuma: LumaReader, isSnapped: Boolean): Array<DoubleArray>? {
        val shorterSide = (0 until 4).minOf { side -> hypot(corners[(side + 1) % 4][0] - corners[side][0], corners[(side + 1) % 4][1] - corners[side][1]) }
        val band = BEND_BAND * shorterSide
        val margin = FRAME_MARGIN * min(uprightWidth, uprightHeight)
        if (corners.any { it[0] < margin || it[1] < margin || it[0] > uprightWidth - margin || it[1] > uprightHeight - margin }) {
            return null
        }
        val step = HEATMAP_STRIDE / pass.scale / 2
        val lumaSearch = LUMA_SEARCH_CELLS * 2 * step
        val edgeHits = IntArray(2)
        val centreX = corners.sumOf { it[0] } / 4
        val centreY = corners.sumOf { it[1] } / 4
        val bentCorners = Array(4) { corner ->
            val point = corners[corner]
            // At its tip the paper is only a sliver, too thin for a clear brightness step, so the step search below stops
            // short of it and the corner is drawn rounded.
            findPaperTip(point, corners[(corner + 3) % 4], corners[(corner + 1) % 4], band, readLuma, pass, TIP_MASK_CELLS * 2 * step)?.let { return@Array it }
            val diagonal = hypot(point[0] - centreX, point[1] - centreY)
            val directionX = (point[0] - centreX) / diagonal
            val directionY = (point[1] - centreY) / diagonal
            val found = findMaskBorder(point[0], point[1], directionX, directionY, band, step, pass) ?: 0.0
            val edge = findLumaEdge(point[0], point[1], directionX, directionY, -band, max(found, 0.0) + lumaSearch, readLuma, shouldPreferOutermost = true)
            val offset = (edge ?: if (found < 0) min(0.0, found + 2 * step) else found).coerceIn(-2 * step, 2 * step)
            doubleArrayOf(point[0] + directionX * offset, point[1] + directionY * offset)
        }
        val outline = ArrayList<DoubleArray>(4 * OUTLINE_POINTS_PER_SIDE)
        for (side in 0 until 4) {
            val a = bentCorners[side]
            val b = bentCorners[(side + 1) % 4]
            val length = hypot(b[0] - a[0], b[1] - a[1])
            var normalX = (b[1] - a[1]) / length
            var normalY = -(b[0] - a[0]) / length
            if (normalX * ((a[0] + b[0]) / 2 - centreX) + normalY * ((a[1] + b[1]) / 2 - centreY) < 0) {
                normalX = -normalX
                normalY = -normalY
            }
            val offsets = bendSide(a, b, normalX, normalY, band, step, pass, readLuma, edgeHits, isSnapped) ?: return null
            for (point in 0 until OUTLINE_POINTS_PER_SIDE) {
                val t = point.toDouble() / OUTLINE_POINTS_PER_SIDE
                outline.add(
                    doubleArrayOf(
                        a[0] + (b[0] - a[0]) * t + normalX * offsets[point],
                        a[1] + (b[1] - a[1]) * t + normalY * offsets[point],
                    ),
                )
            }
        }
        if (outline.any { it[0] < 0 || it[1] < 0 || it[0] > uprightWidth || it[1] > uprightHeight } || isSelfIntersecting(outline)) {
            return null
        }
        if (edgeHits[0] < MIN_EDGE_HIT_SHARE * edgeHits[1]) {
            return null
        }
        return outline.toTypedArray()
    }

    private fun bendSide(a: DoubleArray, b: DoubleArray, normalX: Double, normalY: Double, band: Double, step: Double, pass: Pass, readLuma: LumaReader, edgeHits: IntArray, isSnapped: Boolean): DoubleArray? {
        val found = arrayOfNulls<Double>(OUTLINE_POINTS_PER_SIDE)
        for (point in 1 until OUTLINE_POINTS_PER_SIDE) {
            val t = point.toDouble() / OUTLINE_POINTS_PER_SIDE
            found[point] = findMaskBorder(a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, normalX, normalY, band, step, pass)
        }
        val foundOffsets = found.filterNotNull().sorted()
        val pointsBetweenCorners = OUTLINE_POINTS_PER_SIDE - 1
        val maskCell = 2 * step
        if (foundOffsets.size * 2 <= pointsBetweenCorners) {
            return DoubleArray(OUTLINE_POINTS_PER_SIDE)
        }
        val median = foundOffsets[foundOffsets.size / 2]
        // A snapped side already sits on the paper's brightness edge, so a push shared by the whole side is the mask's own
        // error and is removed, all but one cell: snapping lands a little inside a curled side.
        val removedShift = if (isSnapped) median - median.coerceIn(-maskCell, maskCell) else 0.0
        val offsets = DoubleArray(OUTLINE_POINTS_PER_SIDE)
        var clamped = 0
        for (point in 1 until OUTLINE_POINTS_PER_SIDE) {
            val offset = (found[point] ?: median) - removedShift
            if (abs(offset) > band) {
                clamped++
            }
            offsets[point] = offset.coerceIn(-band, band)
        }
        if (clamped * 2 > pointsBetweenCorners) {
            return null
        }
        val lumaSearch = LUMA_SEARCH_CELLS * maskCell
        val maskOffsets = offsets.copyOf()
        val isOnPaper = BooleanArray(OUTLINE_POINTS_PER_SIDE)
        for (point in 1 until OUTLINE_POINTS_PER_SIDE) {
            val t = point.toDouble() / OUTLINE_POINTS_PER_SIDE
            val x = a[0] + (b[0] - a[0]) * t
            val y = a[1] + (b[1] - a[1]) * t
            val edge = findLumaEdge(x, y, normalX, normalY, offsets[point] - lumaSearch, offsets[point] + lumaSearch, readLuma)
            edgeHits[1]++
            if (edge != null) {
                offsets[point] = edge.coerceIn(-band, band)
                edgeHits[0]++
            }
            // Paper the mask stopped short of, like a strip below a fold, is still paper-bright. A shadow is darker, so it can't
            // pull the point onto the table. Without that, points next to a corner only move out by a cell: a curled
            // corner's shadow runs along both sides there.
            val paperEdge = findPaperBoundary(x, y, normalX, normalY, band, readLuma)
            if (paperEdge != null && paperEdge > offsets[point] && paperEdge <= maskOffsets[point] + TIP_MASK_CELLS * maskCell) {
                offsets[point] = paperEdge
                isOnPaper[point] = true
            } else if (min(point, OUTLINE_POINTS_PER_SIDE - point) <= CORNER_POINTS) {
                offsets[point] = min(offsets[point], maskCell)
            }
        }
        // A point far from both neighbors caught something that isn't the paper. Points confirmed over paper stay: next to a
        // corner, a curled flap is only a point or two wide.
        val filtered = offsets.copyOf()
        for (point in 1 until OUTLINE_POINTS_PER_SIDE) {
            if (isOnPaper[point]) {
                continue
            }
            val next = if (point + 1 < OUTLINE_POINTS_PER_SIDE) offsets[point + 1] else 0.0
            val median = getMedianOfThree(offsets[point - 1], offsets[point], next)
            if (abs(offsets[point] - median) > maskCell) {
                filtered[point] = median
            }
        }
        val smooth = filtered.copyOf()
        for (point in 1 until OUTLINE_POINTS_PER_SIDE) {
            val next = if (point + 1 < OUTLINE_POINTS_PER_SIDE) filtered[point + 1] else 0.0
            smooth[point] = max((filtered[point - 1] + 2 * filtered[point] + next) / 4, -MAX_INWARD_BEND * band / BEND_BAND)
        }
        return smooth
    }

    // The paper spot reaching furthest along the corner's bisector. A walk along the line from the receipt's centre missed
    // the tip on a long receipt, where that line runs steeply.
    private fun findPaperTip(
        corner: DoubleArray,
        previous: DoubleArray,
        next: DoubleArray,
        radius: Double,
        readLuma: LumaReader,
        pass: Pass,
        maskReach: Double,
    ): DoubleArray? {
        val toPreviousLength = hypot(previous[0] - corner[0], previous[1] - corner[1])
        val toNextLength = hypot(next[0] - corner[0], next[1] - corner[1])
        if (toPreviousLength <= 0 || toNextLength <= 0 || radius < 1) {
            return null
        }
        var outwardX = -((previous[0] - corner[0]) / toPreviousLength + (next[0] - corner[0]) / toNextLength)
        var outwardY = -((previous[1] - corner[1]) / toPreviousLength + (next[1] - corner[1]) / toNextLength)
        val outwardLength = hypot(outwardX, outwardY)
        if (outwardLength < 1e-6) {
            return null
        }
        outwardX /= outwardLength
        outwardY /= outwardLength
        fun read(offsetX: Double, offsetY: Double): Int = readLuma.read(corner[0] + offsetX, corner[1] + offsetY)
        val insideSamples = doubleArrayOf(0.3, 0.45, 0.6, 0.75, 0.9).map { read(-outwardX * radius * it, -outwardY * radius * it) }.sorted()
        val paper = insideSamples[insideSamples.size - 2]
        val outsideSamples = doubleArrayOf(1.6, 1.8, 2.0).map { read(outwardX * radius * it, outwardY * radius * it) }.sorted()
        val background = outsideSamples[1]
        if (paper - background < MIN_TIP_CONTRAST) {
            return null
        }
        val threshold = background + TIP_PAPER_SHARE * (paper - background)
        val steps = ceil(radius).toInt()
        var bestX = 0.0
        var bestY = 0.0
        var bestReach = Double.NEGATIVE_INFINITY
        for (row in -steps..steps) {
            for (column in -steps..steps) {
                val offsetX = column.toDouble()
                val offsetY = row.toDouble()
                if (offsetX * offsetX + offsetY * offsetY > radius * radius) {
                    continue
                }
                val reach = offsetX * outwardX + offsetY * outwardY
                if (reach <= bestReach) {
                    continue
                }
                if (read(offsetX, offsetY) < threshold ||
                    read(offsetX - outwardX * TIP_BACKING_PIXELS / 4, offsetY - outwardY * TIP_BACKING_PIXELS / 4) < threshold ||
                    read(offsetX - outwardX * TIP_BACKING_PIXELS / 2, offsetY - outwardY * TIP_BACKING_PIXELS / 2) < threshold ||
                    read(offsetX - outwardX * TIP_BACKING_PIXELS, offsetY - outwardY * TIP_BACKING_PIXELS) < threshold ||
                    !(getMaskLogitAt(corner[0] + offsetX - outwardX * maskReach, corner[1] + offsetY - outwardY * maskReach, pass) > 0)
                ) {
                    continue
                }
                bestX = offsetX
                bestY = offsetY
                bestReach = reach
            }
        }
        if (bestReach == Double.NEGATIVE_INFINITY) {
            return null
        }
        return doubleArrayOf(corner[0] + bestX, corner[1] + bestY)
    }

    private fun findPaperBoundary(x: Double, y: Double, normalX: Double, normalY: Double, limit: Double, readLuma: LumaReader): Double? {
        fun read(distance: Double): Int = readLuma.read(x + normalX * distance, y + normalY * distance)
        val insideSamples = doubleArrayOf(0.5, 0.75, 1.0, 1.25, 1.5).map { read(-limit * it) }.sorted()
        val paper = insideSamples[insideSamples.size - 2]
        val outsideSamples = doubleArrayOf(1.6, 1.8, 2.0).map { read(limit * it) }.sorted()
        val background = outsideSamples[1]
        if (paper - background < MIN_TIP_CONTRAST) {
            return null
        }
        val threshold = background + TIP_PAPER_SHARE * (paper - background)
        var distance = limit
        while (distance >= -limit) {
            if (read(distance) >= threshold &&
                read(distance - TIP_BACKING_PIXELS / 4) >= threshold &&
                read(distance - TIP_BACKING_PIXELS / 2) >= threshold &&
                read(distance - TIP_BACKING_PIXELS) >= threshold
            ) {
                return distance
            }
            distance -= 1.0
        }
        return null
    }

    private fun findLumaEdge(x: Double, y: Double, normalX: Double, normalY: Double, from: Double, to: Double, readLuma: LumaReader, shouldPreferOutermost: Boolean = false): Double? {
        var best: Double? = null
        var bestContrast = MIN_EDGE_CONTRAST
        var outermost: Double? = null
        var outermostContrast = 0.0
        var distance = from
        while (distance <= to) {
            val inside = readLuma.read(x + normalX * (distance - EDGE_PROBE), y + normalY * (distance - EDGE_PROBE))
            val outside = readLuma.read(x + normalX * (distance + EDGE_PROBE), y + normalY * (distance + EDGE_PROBE))
            val contrast = (inside - outside).toDouble()
            if (contrast > bestContrast) {
                bestContrast = contrast
                best = distance
            }
            if (contrast >= MIN_EDGE_CONTRAST) {
                outermost = distance
                outermostContrast = contrast
            }
            distance += 1.0
        }
        if (shouldPreferOutermost && outermost != null && outermostContrast >= OUTERMOST_EDGE_SHARE * bestContrast) {
            return outermost
        }
        return best
    }

    private fun findMaskBorder(x: Double, y: Double, normalX: Double, normalY: Double, band: Double, step: Double, pass: Pass, isClippedToMask: Boolean = false): Double? {
        val stepsPerSide = max(1, ceil(band / step).toInt())
        var nearest: Double? = null
        var previousDistance = 0.0
        var previousValue = 0.0
        for (index in 0..2 * stepsPerSide) {
            val distance = -band + index * band / stepsPerSide
            val value = getMaskLogitAt(x + normalX * distance, y + normalY * distance, pass)
            if (value.isNaN()) {
                if (!isClippedToMask) {
                    return null
                }
                previousValue = 0.0
                continue
            }
            if (index > 0 && previousValue > 0 && value <= 0) {
                val crossing = previousDistance + (distance - previousDistance) * previousValue / (previousValue - value)
                if (nearest == null || abs(crossing) < abs(nearest)) {
                    nearest = crossing
                }
            }
            previousDistance = distance
            previousValue = value
        }
        return nearest
    }

    private fun getMaskLogitAt(x: Double, y: Double, pass: Pass): Double {
        val cellX = ((x - pass.region.x) * pass.scale + pass.offsetX) / HEATMAP_STRIDE - 0.5
        val cellY = ((y - pass.region.y) * pass.scale + pass.offsetY) / HEATMAP_STRIDE - 0.5
        val left = floor(cellX).toInt()
        val top = floor(cellY).toInt()
        if (left < 0 || top < 0 || left + 1 >= HEATMAP_SIZE || top + 1 >= HEATMAP_SIZE) {
            return Double.NaN
        }
        val shareX = cellX - left
        val shareY = cellY - top
        val upperIndex = top * HEATMAP_SIZE + left
        val lowerIndex = upperIndex + HEATMAP_SIZE
        val upper = pass.mask[upperIndex] * (1 - shareX) + pass.mask[upperIndex + 1] * shareX
        val lower = pass.mask[lowerIndex] * (1 - shareX) + pass.mask[lowerIndex + 1] * shareX
        return upper * (1 - shareY) + lower * shareY
    }

    private fun getMedianOfThree(a: Double, b: Double, c: Double): Double = max(min(a, b), min(max(a, b), c))

    private fun isSelfIntersecting(points: List<DoubleArray>): Boolean {
        val count = points.size
        for (first in 0 until count) {
            for (second in first + 2 until count) {
                if (first == 0 && second == count - 1) {
                    continue
                }
                if (doSegmentsCross(points[first], points[(first + 1) % count], points[second], points[(second + 1) % count])) {
                    return true
                }
            }
        }
        return false
    }

    private fun doSegmentsCross(a: DoubleArray, b: DoubleArray, c: DoubleArray, d: DoubleArray): Boolean =
        computeTurn(c, d, a) * computeTurn(c, d, b) < 0 && computeTurn(a, b, c) * computeTurn(a, b, d) < 0

    private fun computeTurn(from: DoubleArray, to: DoubleArray, point: DoubleArray): Double =
        (to[0] - from[0]) * (point[1] - from[1]) - (to[1] - from[1]) * (point[0] - from[0])

    private const val OUTLINE_POINTS_PER_SIDE = 24

    private const val LUMA_SEARCH_CELLS = 1.5

    private const val EDGE_PROBE = 2.0

    private const val FRAME_MARGIN = 0.02

    private const val CORNER_POINTS = 3

    private const val MIN_TIP_CONTRAST = 30

    private const val TIP_BACKING_PIXELS = 8.0

    private const val TIP_MASK_CELLS = 2.0

    private const val MAX_INWARD_BEND = 0.025

    private const val SIDE_FIT_SAMPLES = 13

    private const val SIDE_FIT_INSET = 0.15

    private const val MIN_SIDE_FIT_SAMPLES = 5

    private const val MIN_SIDE_FIT_SPAN = 0.2

    private const val MAX_SIDE_FIT_SHORTFALL = 2

    private const val SIDE_FIT_TOLERANCE_CELLS = 1.5

    // Halfway between background and paper brightness let a pale streak in a light wooden table pass, and a corner
    // jumped onto it.
    private const val TIP_PAPER_SHARE = 0.75

    private const val OUTERMOST_EDGE_SHARE = 0.5

    private const val MIN_EDGE_HIT_SHARE = 0.7

    private const val BEND_BAND = 0.15

    private const val STILL_SIDE_SEARCH_BAND = 0.35

    private const val FIRM_STILL_CORNER_SHIFT = STILL_SIDE_SEARCH_BAND

    private const val MIN_FIRM_SIDE_SAMPLES = 7
}
