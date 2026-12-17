package com.margelo.nitro.utils

import android.os.SystemClock
import com.margelo.nitro.utils.DocumentModel.Pass
import com.margelo.nitro.utils.DocumentModel.Region
import com.margelo.nitro.utils.DocumentOutline.bendOutline
import com.margelo.nitro.utils.DocumentOutline.fitSidesPastFingers
import com.margelo.nitro.utils.DocumentQuad.MIN_MASK_IOU
import com.margelo.nitro.utils.DocumentQuad.MIN_REBUILT_MASK_IOU
import com.margelo.nitro.utils.DocumentQuad.NO_REBUILT_CORNER
import com.margelo.nitro.utils.DocumentQuad.SECOND_SHEET_SHARE
import com.margelo.nitro.utils.DocumentQuad.computeMaskIou
import com.margelo.nitro.utils.DocumentQuad.computeRectangleShapeError
import com.margelo.nitro.utils.DocumentQuad.findPaperPatches
import com.margelo.nitro.utils.DocumentQuad.getCentreRegion
import com.margelo.nitro.utils.DocumentQuad.getMaxAngleDeviation
import com.margelo.nitro.utils.DocumentQuad.snapToEdges
import com.margelo.nitro.utils.DocumentQuad.toRectangle
import com.margelo.nitro.utils.HybridDocumentDetectorModule.Companion.NO_OWNER
import java.nio.ByteBuffer
import kotlin.math.abs
import kotlin.math.hypot
import kotlin.math.max
import kotlin.math.min
import kotlin.math.sqrt

internal class LiveDocumentTracker(private val model: DocumentModel, private val currentOwner: () -> Long) {
    private enum class Gate { REJECTED, ACCEPTED, REACQUIRED, JUMPED, UNCONFIRMED }

    private var lastFrameOwner = NO_OWNER

    private var trackedCorners: Array<DoubleArray>? = null
    private var trackedAt = 0L

    private var pendingCorners: Array<DoubleArray>? = null
    private var pendingAt = 0L

    private var failedAcquisitions = 0

    private var isPendingFromFullFrame = false

    fun free() {
        resetTracking()
        lastFrameOwner = NO_OWNER
    }

    private fun resetTracking() {
        trackedCorners = null
        pendingCorners = null
        failedAcquisitions = 0
        isPendingFromFullFrame = false
    }

    fun detectYuv(frame: YuvFrame): DetectedDocument? {
        val owner = frame.owner.toLong()
        if (owner == NO_OWNER || owner != currentOwner()) {
            return null
        }
        if (owner != lastFrameOwner) {
            resetTracking()
            lastFrameOwner = owner
        }
        val session = model.getSession() ?: return null
        val width = frame.width.toInt()
        val height = frame.height.toInt()
        val rotation = ((frame.rotation.toInt() % 360) + 360) % 360
        val uprightWidth = if (rotation == 90 || rotation == 270) height else width
        val uprightHeight = if (rotation == 90 || rotation == 270) width else height

        val startedAt = SystemClock.uptimeMillis()
        copyPlanes(frame)
        model.buildIntegral(width, height, frame.yRowStride.toInt())

        val tracked = trackedCorners?.takeIf { startedAt - trackedAt <= TRACK_MEMORY_MS }
        val isFullFrameSearch = tracked == null && shouldSearchFullFrame()
        val region =
            when {
                tracked != null -> getRegionAround(tracked, uprightWidth, uprightHeight)
                isFullFrameSearch -> Region(0.0, 0.0, uprightWidth.toDouble(), uprightHeight.toDouble())
                else -> getCentreRegion(uprightWidth, uprightHeight)
            }
        val regionPass = model.runPass(session, region, frame.uvRowStride.toInt(), frame.uvPixelStride.toInt(), width, height, rotation, uprightWidth, uprightHeight)
        // With two papers in view the photo is cropped to the bigger one (see detectStill), so the outline has to follow that
        // same sheet. Otherwise the photo gets cropped to a receipt the outline never showed.
        val patches = findPaperPatches(regionPass, uprightWidth, uprightHeight)
        val largestPatchRegion = patches.largestRegion
        var first = regionPass
        if (largestPatchRegion != null && patches.secondCount >= SECOND_SHEET_SHARE * patches.largestCount) {
            val sheetPass = model.runPass(session, largestPatchRegion, frame.uvRowStride.toInt(), frame.uvPixelStride.toInt(), width, height, rotation, uprightWidth, uprightHeight)
            if (isSheetMatch(sheetPass)) {
                first = sheetPass
            }
        }
        var corners = first.corners
        val peaks = first.peaks

        val rectangle = toRectangle(corners, peaks)
        val rebuiltCorner = rectangle?.rebuiltCorner ?: NO_REBUILT_CORNER
        if (rectangle != null) {
            corners = rectangle.corners
        }
        val confidence = rectangle?.confidence ?: 0.0
        val isRectangle = rectangle != null
        val iou = if (isRectangle) computeMaskIou(corners, first) else 0.0

        var isSnapped = false
        if (isRectangle && iou >= MIN_MASK_IOU) {
            val snapped = snapToEdges(model, corners, width, height, frame.yRowStride.toInt(), rotation, uprightWidth, uprightHeight)
            if (snapped != null && computeRectangleShapeError(snapped.first, getMaxAngleDeviation(rebuiltCorner)) <= 1.0) {
                corners = snapped.first
                isSnapped = true
            }
        }
        val finishedAt = SystemClock.uptimeMillis()

        val minIou = if (rebuiltCorner >= 0) MIN_REBUILT_MASK_IOU else MIN_MASK_IOU
        val passesChecks = isRectangle && iou >= minIou
        // A box that jumps away from the followed receipt is only accepted once the next frame finds the same box, so a
        // single false detection never replaces the receipt.
        val gate =
            when {
                !passesChecks -> Gate.REJECTED
                tracked != null && isConsistent(tracked, corners) -> Gate.ACCEPTED
                tracked != null -> if (confirmsPending(corners, finishedAt)) Gate.REACQUIRED else Gate.JUMPED
                else -> if (confirmsPending(corners, finishedAt)) Gate.ACCEPTED else Gate.UNCONFIRMED
            }
        if (tracked == null) {
            failedAcquisitions = if (gate == Gate.ACCEPTED) 0 else failedAcquisitions + 1
            isPendingFromFullFrame = isFullFrameSearch && gate == Gate.UNCONFIRMED
        }
        if (gate != Gate.ACCEPTED && gate != Gate.REACQUIRED) {
            return null
        }
        trackedCorners = Array(4) { corners[it].copyOf() }
        trackedAt = finishedAt
        pendingCorners = null
        isPendingFromFullFrame = false

        val toDocumentCorner = { point: DoubleArray ->
            DocumentCorner(toBufferX(point[0], point[1], width, rotation) / width, toBufferY(point[0], point[1], height, rotation) / height)
        }
        val rowStride = frame.yRowStride.toInt()
        val readLuma = model.LumaReader(width, height, rowStride, rotation, uprightWidth, uprightHeight)
        val fitted = fitSidesPastFingers(corners, first, readLuma) ?: corners
        val outline = bendOutline(fitted, first, uprightWidth, uprightHeight, readLuma, isSnapped)
        return DetectedDocument(fitted.map(toDocumentCorner).toTypedArray(), confidence, outline?.map(toDocumentCorner)?.toTypedArray())
    }

    private fun isSheetMatch(pass: Pass): Boolean {
        val rectangle = toRectangle(pass.corners, pass.peaks) ?: return false
        val minIou = if (rectangle.rebuiltCorner >= 0) MIN_REBUILT_MASK_IOU else MIN_MASK_IOU
        return computeMaskIou(rectangle.corners, pass) >= minIou
    }

    private fun shouldSearchFullFrame(): Boolean {
        if (isPendingFromFullFrame) {
            return true
        }
        // Every other attempt, so the centre search, which keeps nearby papers out of view, still gets its turn.
        return failedAcquisitions >= FULL_FRAME_AFTER_FAILED_ACQUISITIONS && failedAcquisitions % 2 == 0
    }

    private fun confirmsPending(corners: Array<DoubleArray>, finishedAt: Long): Boolean {
        val pending = pendingCorners?.takeIf { finishedAt - pendingAt <= CONFIRM_WINDOW_MS }
        pendingCorners = Array(4) { corners[it].copyOf() }
        pendingAt = finishedAt
        return pending != null && isConsistent(pending, corners)
    }

    private fun isConsistent(previous: Array<DoubleArray>, next: Array<DoubleArray>): Boolean {
        val previousArea = computeQuadArea(previous)
        val nextArea = computeQuadArea(next)
        if (previousArea <= 0 || nextArea <= 0) {
            return false
        }
        val areaRatio = max(previousArea, nextArea) / min(previousArea, nextArea)
        val centreShift = hypot(next.sumOf { it[0] } / 4 - previous.sumOf { it[0] } / 4, next.sumOf { it[1] } / 4 - previous.sumOf { it[1] } / 4)
        return areaRatio <= MAX_AREA_CHANGE && centreShift <= MAX_CENTRE_SHIFT * sqrt(previousArea)
    }

    private fun getRegionAround(corners: Array<DoubleArray>, uprightWidth: Int, uprightHeight: Int): Region {
        val centre = getCentreRegion(uprightWidth, uprightHeight)
        val left = corners.minOf { it[0] }
        val right = corners.maxOf { it[0] }
        val top = corners.minOf { it[1] }
        val bottom = corners.maxOf { it[1] }
        val marginX = (right - left) * TRACK_MARGIN
        val marginY = (bottom - top) * TRACK_MARGIN
        val x = min(centre.x, left - marginX).coerceAtLeast(0.0)
        val y = min(centre.y, top - marginY).coerceAtLeast(0.0)
        val regionRight = max(centre.x + centre.width, right + marginX).coerceAtMost(uprightWidth.toDouble())
        val regionBottom = max(centre.y + centre.height, bottom + marginY).coerceAtMost(uprightHeight.toDouble())
        return Region(x, y, regionRight - x, regionBottom - y)
    }

    private fun copyPlanes(frame: YuvFrame) {
        model.luma = copyInto(frame.y.getBuffer(false), model.luma)
        model.chromaU = copyInto(frame.u.getBuffer(false), model.chromaU)
        model.chromaV = copyInto(frame.v.getBuffer(false), model.chromaV)
    }

    companion object {
        private const val FULL_FRAME_AFTER_FAILED_ACQUISITIONS = 2

        private const val TRACK_MARGIN = 0.5

        private const val TRACK_MEMORY_MS = 1000L

        private const val MAX_AREA_CHANGE = 1.4

        private const val MAX_CENTRE_SHIFT = 0.5

        private const val CONFIRM_WINDOW_MS = 300L

        private fun copyInto(source: ByteBuffer, target: ByteArray): ByteArray {
            val view = source.duplicate()
            view.rewind()
            val array = if (target.size == view.remaining()) target else ByteArray(view.remaining())
            view.get(array)
            return array
        }

        private fun toBufferX(x: Double, y: Double, width: Int, rotation: Int): Double =
            when (rotation) {
                90 -> y
                180 -> width - x
                270 -> width - y
                else -> x
            }

        private fun toBufferY(x: Double, y: Double, height: Int, rotation: Int): Double =
            when (rotation) {
                90 -> height - x
                180 -> height - y
                270 -> x
                else -> y
            }

        private fun computeQuadArea(corners: Array<DoubleArray>): Double {
            var twiceArea = 0.0
            for (index in 0 until 4) {
                val a = corners[index]
                val b = corners[(index + 1) % 4]
                twiceArea += a[0] * b[1] - b[0] * a[1]
            }
            return abs(twiceArea) / 2
        }
    }
}
