package com.margelo.nitro.utils

import kotlin.math.abs
import kotlin.math.acos
import kotlin.math.hypot
import kotlin.math.max
import kotlin.math.min
import kotlin.math.sign

object ReceiptCropQuad {
    private const val CROP_MARGIN_SHARE = 0.01
    private const val MIN_RECEIPT_AREA_SHARE = 0.03
    private const val MAX_CROP_AREA_SHARE = 0.92
    private const val MAX_CORNER_ANGLE_DEVIATION = 45.0
    private const val CORNER_COUNT = 4
    private const val MIN_LINE_DETERMINANT = 1e-9
    private const val CONTAINMENT_TOLERANCE_PX = 0.5

    private class Line(val pointX: Double, val pointY: Double, val directionX: Double, val directionY: Double)

    fun find(detection: DetectedDocument, width: Int, height: Int, minConfidence: Double): Array<DocumentCorner>? {
        if (detection.confidence < minConfidence || detection.corners.size != CORNER_COUNT) {
            return null
        }
        val corners = detection.corners.map { DocumentCorner(it.x * width, it.y * height) }
        val imageArea = width.toDouble() * height
        if (!isPlausibleSheet(corners) || abs(getSignedDoubledArea(corners)) / 2 < MIN_RECEIPT_AREA_SHARE * imageArea) {
            return null
        }

        val sideLengths = corners.indices.map { side ->
            val start = corners[side]
            val end = corners[(side + 1) % CORNER_COUNT]
            hypot(end.x - start.x, end.y - start.y)
        }
        val margin = CROP_MARGIN_SHARE * min((sideLengths[0] + sideLengths[2]) / 2, (sideLengths[3] + sideLengths[1]) / 2)

        val outwardSign = if (getSignedDoubledArea(corners) > 0) 1.0 else -1.0
        val edgePoints = (detection.outline ?: emptyArray()).map { DocumentCorner(it.x * width, it.y * height) }
        val shiftedSides = corners.indices.map { side ->
            val start = corners[side]
            val end = corners[(side + 1) % CORNER_COUNT]
            val length = sideLengths[side]
            val directionX = (end.x - start.x) / length
            val directionY = (end.y - start.y) / length
            val normalX = directionY * outwardSign
            val normalY = -directionX * outwardSign
            var bulge = 0.0
            for (point in edgePoints) {
                bulge = max(bulge, (point.x - start.x) * normalX + (point.y - start.y) * normalY)
            }
            val shift = bulge + margin
            Line(start.x + normalX * shift, start.y + normalY * shift, directionX, directionY)
        }

        val cropCorners = ArrayList<DocumentCorner>(CORNER_COUNT)
        for (corner in 0 until CORNER_COUNT) {
            val incoming = shiftedSides[(corner + CORNER_COUNT - 1) % CORNER_COUNT]
            val outgoing = shiftedSides[corner]
            val point = intersectLines(incoming, outgoing) ?: return null
            cropCorners.add(DocumentCorner(min(width.toDouble(), max(0.0, point.x)), min(height.toDouble(), max(0.0, point.y))))
        }

        if (!(corners + edgePoints).all { isInsideQuad(it, cropCorners) }) {
            return null
        }
        if (abs(getSignedDoubledArea(cropCorners)) / 2 > MAX_CROP_AREA_SHARE * imageArea) {
            return null
        }
        return cropCorners.toTypedArray()
    }

    private fun getSignedDoubledArea(quad: List<DocumentCorner>): Double {
        var doubledArea = 0.0
        for (index in quad.indices) {
            val point = quad[index]
            val next = quad[(index + 1) % quad.size]
            doubledArea += point.x * next.y - next.x * point.y
        }
        return doubledArea
    }

    private fun getCornerAngle(previous: DocumentCorner, corner: DocumentCorner, next: DocumentCorner): Double {
        val toPreviousX = previous.x - corner.x
        val toPreviousY = previous.y - corner.y
        val toNextX = next.x - corner.x
        val toNextY = next.y - corner.y
        val cosine = (toPreviousX * toNextX + toPreviousY * toNextY) / (hypot(toPreviousX, toPreviousY) * hypot(toNextX, toNextY))
        return Math.toDegrees(acos(min(1.0, max(-1.0, cosine))))
    }

    private fun isPlausibleSheet(quad: List<DocumentCorner>): Boolean {
        var turn = 0.0
        for (index in quad.indices) {
            val previous = quad[(index + quad.size - 1) % quad.size]
            val corner = quad[index]
            val next = quad[(index + 1) % quad.size]
            val cross = (corner.x - previous.x) * (next.y - corner.y) - (corner.y - previous.y) * (next.x - corner.x)
            if (cross == 0.0 || (turn != 0.0 && sign(cross) != turn)) {
                return false
            }
            turn = sign(cross)
            if (abs(getCornerAngle(previous, corner, next) - 90) > MAX_CORNER_ANGLE_DEVIATION) {
                return false
            }
        }
        return true
    }

    private fun isInsideQuad(point: DocumentCorner, quad: List<DocumentCorner>): Boolean {
        val insideSign = if (getSignedDoubledArea(quad) > 0) 1.0 else -1.0
        return quad.indices.all { side ->
            val start = quad[side]
            val end = quad[(side + 1) % quad.size]
            val length = hypot(end.x - start.x, end.y - start.y)
            if (length == 0.0) {
                true
            } else {
                val distance = insideSign * ((end.x - start.x) * (point.y - start.y) - (end.y - start.y) * (point.x - start.x)) / length
                distance >= -CONTAINMENT_TOLERANCE_PX
            }
        }
    }

    private fun intersectLines(first: Line, second: Line): DocumentCorner? {
        val determinant = first.directionX * second.directionY - first.directionY * second.directionX
        if (abs(determinant) < MIN_LINE_DETERMINANT) {
            return null
        }
        val along = ((second.pointX - first.pointX) * second.directionY - (second.pointY - first.pointY) * second.directionX) / determinant
        return DocumentCorner(first.pointX + first.directionX * along, first.pointY + first.directionY * along)
    }
}
