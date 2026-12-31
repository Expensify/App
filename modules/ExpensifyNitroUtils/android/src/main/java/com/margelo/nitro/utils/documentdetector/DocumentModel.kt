package com.margelo.nitro.utils

import ai.onnxruntime.OnnxTensor
import ai.onnxruntime.OrtEnvironment
import ai.onnxruntime.OrtSession
import android.util.Log
import com.margelo.nitro.NitroModules
import java.nio.ByteBuffer
import java.nio.ByteOrder
import java.nio.FloatBuffer
import kotlin.math.exp
import kotlin.math.max
import kotlin.math.min

internal class DocumentModel {
    internal class Region(val x: Double, val y: Double, val width: Double, val height: Double)

    internal class Pass(
        val corners: Array<DoubleArray>,
        val peaks: DoubleArray,
        val mask: FloatArray,
        val region: Region,
        val scale: Double,
        val offsetX: Double,
        val offsetY: Double,
    )

    private var session: OrtSession? = null
    private var sessionOptions: OrtSession.SessionOptions? = null
    private var didFailToLoad = false
    private val input: FloatBuffer =
        ByteBuffer.allocateDirect(INPUT_CHANNELS * INPUT_SIZE * INPUT_SIZE * Float.SIZE_BYTES).order(ByteOrder.nativeOrder()).asFloatBuffer()
    private var heatmaps = FloatArray(4 * HEATMAP_SIZE * HEATMAP_SIZE)
    private val inputValues = FloatArray(INPUT_CHANNELS * INPUT_SIZE * INPUT_SIZE)
    private val columnAxis = IntArray(INPUT_SIZE * AXIS_FIELDS)
    private val rowAxis = IntArray(INPUT_SIZE * AXIS_FIELDS)
    private val mask = FloatArray(HEATMAP_SIZE * HEATMAP_SIZE)

    internal var luma = ByteArray(0)
    internal var integral = IntArray(0)
    internal var chromaU = ByteArray(0)
    internal var chromaV = ByteArray(0)

    fun free() {
        session?.close()
        session = null
        sessionOptions?.close()
        sessionOptions = null
        ReceiptText.release()
        luma = ByteArray(0)
        integral = IntArray(0)
        chromaU = ByteArray(0)
        chromaV = ByteArray(0)
    }

    // A class, not a lambda: a lambda taking and returning numbers boxes every argument and result, thousands per frame.
    internal inner class LumaReader(val width: Int, val height: Int, val rowStride: Int, val rotation: Int, val uprightWidth: Int, val uprightHeight: Int) {
        fun read(x: Double, y: Double): Int = readLumaAt(x, y, width, height, rowStride, rotation, uprightWidth, uprightHeight)
    }

    internal fun readLumaAt(x: Double, y: Double, width: Int, height: Int, rowStride: Int, rotation: Int, uprightWidth: Int, uprightHeight: Int): Int {
        val uprightX = x.toInt().coerceIn(0, uprightWidth - 1)
        val uprightY = y.toInt().coerceIn(0, uprightHeight - 1)
        val column = toBufferColumn(uprightX, uprightY, width, rotation)
        val row = toBufferRow(uprightX, uprightY, height, rotation)
        return luma[row * rowStride + column].toInt() and 0xFF
    }

    internal fun runPass(
        session: OrtSession,
        region: Region,
        uvRowStride: Int,
        uvPixelStride: Int,
        width: Int,
        height: Int,
        rotation: Int,
        uprightWidth: Int,
        uprightHeight: Int,
    ): Pass {
        val scale = min(INPUT_SIZE / region.width, INPUT_SIZE / region.height)
        val offsetX = (INPUT_SIZE - region.width * scale) / 2
        val offsetY = (INPUT_SIZE - region.height * scale) / 2
        fillInput(region, scale, offsetX, offsetY, uvRowStride, uvPixelStride, width, height, rotation, uprightWidth, uprightHeight)

        val env = OrtEnvironment.getEnvironment()
        OnnxTensor.createTensor(env, input, longArrayOf(1, 3, INPUT_SIZE.toLong(), INPUT_SIZE.toLong())).use { tensor ->
            session.run(mapOf(INPUT_NAME to tensor), setOf(CORNERS_OUTPUT_NAME, MASK_OUTPUT_NAME)).use { result ->
                val buffer = (result.get(CORNERS_OUTPUT_NAME).get() as OnnxTensor).floatBuffer
                if (heatmaps.size != buffer.remaining()) {
                    heatmaps = FloatArray(buffer.remaining())
                }
                buffer.get(heatmaps)
                (result.get(MASK_OUTPUT_NAME).get() as OnnxTensor).floatBuffer.get(mask)
            }
        }

        val corners = Array(4) { DoubleArray(2) }
        val peaks = DoubleArray(4)
        for (corner in 0 until 4) {
            val (x64, y64, peak) = refinePeak(corner)
            peaks[corner] = applySigmoid(peak)
            corners[corner][0] = region.x + (x64 * HEATMAP_STRIDE - offsetX) / scale
            corners[corner][1] = region.y + (y64 * HEATMAP_STRIDE - offsetY) / scale
        }
        return Pass(corners, peaks, mask.copyOf(), region, scale, offsetX, offsetY)
    }

    internal fun getSession(): OrtSession? {
        session?.let { return it }
        if (didFailToLoad) {
            return null
        }
        return try {
            val context = NitroModules.applicationContext ?: return null
            val model = context.assets.open(MODEL_ASSET_PATH).use { it.readBytes() }
            val options = OrtSession.SessionOptions()
            try {
                options.setOptimizationLevel(OrtSession.SessionOptions.OptLevel.ALL_OPT)
                options.setIntraOpNumThreads(INFERENCE_THREADS)
                OrtEnvironment.getEnvironment().createSession(model, options).also {
                    session = it
                    sessionOptions = options
                }
            } catch (error: Throwable) {
                options.close()
                throw error
            }
        } catch (error: Throwable) {
            Log.e(TAG, "Could not load the document detection model", error)
            didFailToLoad = true
            null
        }
    }

    internal fun buildIntegral(width: Int, height: Int, rowStride: Int) {
        val integralWidth = width + 1
        val size = integralWidth * (height + 1)
        if (integral.size != size) {
            integral = IntArray(size)
        }
        for (y in 0 until height) {
            var rowSum = 0
            val rowStart = y * rowStride
            val above = y * integralWidth
            val current = (y + 1) * integralWidth
            for (x in 0 until width) {
                val index = rowStart + x
                rowSum += if (index < luma.size) luma[index].toInt() and 0xFF else 0
                integral[current + x + 1] = integral[above + x + 1] + rowSum
            }
        }
    }

    private fun fillInput(
        region: Region,
        scale: Double,
        offsetX: Double,
        offsetY: Double,
        uvRowStride: Int,
        uvPixelStride: Int,
        width: Int,
        height: Int,
        rotation: Int,
        uprightWidth: Int,
        uprightHeight: Int,
    ) {
        val planeSize = INPUT_SIZE * INPUT_SIZE
        val halfBox = 0.5 / scale
        val integralWidth = width + 1
        val isSwapped = rotation == 90 || rotation == 270
        fillAxis(columnAxis, region.x, region.x + region.width, uprightWidth, offsetX, scale, halfBox,
            isFlipped = rotation == 180 || rotation == 90, flipSize = if (rotation == 90) height else width)
        fillAxis(rowAxis, region.y, region.y + region.height, uprightHeight, offsetY, scale, halfBox,
            isFlipped = rotation == 180 || rotation == 270, flipSize = if (rotation == 270) width else height)

        val values = inputValues
        for (row in 0 until INPUT_SIZE) {
            val rowBase = row * AXIS_FIELDS
            val isRowInside = rowAxis[rowBase] != 0
            for (column in 0 until INPUT_SIZE) {
                val index = row * INPUT_SIZE + column
                val columnBase = column * AXIS_FIELDS
                if (!isRowInside || columnAxis[columnBase] == 0) {
                    values[index] = 0f
                    values[planeSize + index] = 0f
                    values[2 * planeSize + index] = 0f
                    continue
                }
                val xBase = if (isSwapped) rowBase else columnBase
                val yBase = if (isSwapped) columnBase else rowBase
                val xAxis = if (isSwapped) rowAxis else columnAxis
                val yAxis = if (isSwapped) columnAxis else rowAxis
                val x0 = xAxis[xBase + 1]
                val x1 = xAxis[xBase + 2] + 1
                val y0 = yAxis[yBase + 1]
                val y1 = yAxis[yBase + 2] + 1
                val sum = integral[y1 * integralWidth + x1] - integral[y0 * integralWidth + x1] - integral[y1 * integralWidth + x0] + integral[y0 * integralWidth + x0]
                val y = (sum / ((x1 - x0) * (y1 - y0))).toDouble()

                val chromaIndex = (yAxis[yBase + 3] / 2) * uvRowStride + (xAxis[xBase + 3] / 2) * uvPixelStride
                val u = (if (chromaIndex < chromaU.size) chromaU[chromaIndex].toInt() and 0xFF else CHROMA_OFFSET) - CHROMA_OFFSET.toDouble()
                val v = (if (chromaIndex < chromaV.size) chromaV[chromaIndex].toInt() and 0xFF else CHROMA_OFFSET) - CHROMA_OFFSET.toDouble()

                values[index] = toUnit(y + RED_FROM_V * v)
                values[planeSize + index] = toUnit(y - GREEN_FROM_U * u - GREEN_FROM_V * v)
                values[2 * planeSize + index] = toUnit(y + BLUE_FROM_U * u)
            }
        }
        input.clear()
        input.put(values)
        input.rewind()
    }

    private fun fillAxis(
        axis: IntArray,
        regionStart: Double,
        regionEnd: Double,
        uprightSize: Int,
        offset: Double,
        scale: Double,
        halfBox: Double,
        isFlipped: Boolean,
        flipSize: Int,
    ) {
        for (step in 0 until INPUT_SIZE) {
            val base = step * AXIS_FIELDS
            val upright = regionStart + (step + 0.5 - offset) / scale
            if (upright < regionStart || upright >= regionEnd || upright >= uprightSize) {
                axis[base] = 0
                continue
            }
            val low = (upright - halfBox).toInt().coerceIn(0, uprightSize - 1)
            val high = (upright + halfBox).toInt().coerceIn(0, uprightSize - 1)
            val center = upright.toInt().coerceIn(0, uprightSize - 1)
            axis[base] = 1
            axis[base + 1] = if (isFlipped) flipSize - 1 - high else low
            axis[base + 2] = if (isFlipped) flipSize - 1 - low else high
            axis[base + 3] = if (isFlipped) flipSize - 1 - center else center
        }
    }

    private fun refinePeak(corner: Int): Triple<Double, Double, Double> {
        val base = corner * HEATMAP_SIZE * HEATMAP_SIZE
        var bestIndex = 0
        var best = Float.NEGATIVE_INFINITY
        for (index in 0 until HEATMAP_SIZE * HEATMAP_SIZE) {
            val value = heatmaps[base + index]
            if (value > best) {
                best = value
                bestIndex = index
            }
        }
        val bestX = bestIndex % HEATMAP_SIZE
        val bestY = bestIndex / HEATMAP_SIZE

        var sumWeight = 0.0
        var sumX = 0.0
        var sumY = 0.0
        for (y in max(0, bestY - 1)..min(HEATMAP_SIZE - 1, bestY + 1)) {
            for (x in max(0, bestX - 1)..min(HEATMAP_SIZE - 1, bestX + 1)) {
                val weight = exp((heatmaps[base + y * HEATMAP_SIZE + x] - best).toDouble())
                sumWeight += weight
                sumX += weight * (x + 0.5)
                sumY += weight * (y + 0.5)
            }
        }
        return Triple(sumX / sumWeight, sumY / sumWeight, best.toDouble())
    }

    companion object {
        private const val TAG = "DocumentDetector"

        private const val MODEL_ASSET_PATH = "docquad/docquadnet256_trained_opset17.ort"
        private const val INPUT_NAME = "input"
        private const val CORNERS_OUTPUT_NAME = "corner_heatmaps"
        private const val MASK_OUTPUT_NAME = "mask_logits"
        private const val INPUT_SIZE = 256

        private const val INPUT_CHANNELS = 3
        internal const val HEATMAP_SIZE = 64
        internal const val HEATMAP_STRIDE = INPUT_SIZE.toDouble() / HEATMAP_SIZE

        private const val AXIS_FIELDS = 4

        // Full-range BT.601 YUV to RGB, the conversion Android camera frames use.
        internal const val CHROMA_OFFSET = 128
        internal const val RED_FROM_V = 1.402
        private const val GREEN_FROM_U = 0.344136
        private const val GREEN_FROM_V = 0.714136
        internal const val BLUE_FROM_U = 1.772

        private const val INFERENCE_THREADS = 4

        private fun applySigmoid(value: Double) = 1 / (1 + exp(-value))

        private fun toUnit(value: Double) = (value.coerceIn(0.0, 255.0) / 255.0).toFloat()

        private fun toBufferColumn(x: Int, y: Int, width: Int, rotation: Int): Int =
            when (rotation) {
                90 -> y
                180 -> width - 1 - x
                270 -> width - 1 - y
                else -> x
            }

        private fun toBufferRow(x: Int, y: Int, height: Int, rotation: Int): Int =
            when (rotation) {
                90 -> height - 1 - x
                180 -> height - 1 - y
                270 -> x
                else -> y
            }
    }
}
