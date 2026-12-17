package com.margelo.nitro.utils

import ai.onnxruntime.OnnxTensor
import ai.onnxruntime.OrtEnvironment
import ai.onnxruntime.OrtSession
import android.graphics.Bitmap
import android.os.SystemClock
import android.util.Log
import com.margelo.nitro.NitroModules
import java.nio.ByteBuffer
import java.nio.ByteOrder
import kotlin.math.abs
import kotlin.math.floor
import kotlin.math.hypot
import kotlin.math.max
import kotlin.math.min
import kotlin.math.roundToInt
import kotlin.math.sqrt

class TextWord(val corners: DoubleArray) {
    val height: Double
        get() = (hypot(corners[6] - corners[0], corners[7] - corners[1]) + hypot(corners[4] - corners[2], corners[5] - corners[3])) / 2

    val centerX: Double
        get() = (corners[0] + corners[2] + corners[4] + corners[6]) / 4

    val centerY: Double
        get() = (corners[1] + corners[3] + corners[5] + corners[7]) / 4
}

class TextLine(val words: List<TextWord>)

class TextMap(val width: Int, val height: Int, val lines: List<TextLine>, val durationMs: Long) {
    val characterHeight: Double = ReceiptMorph.median(lines.flatMap { line -> line.words.map { it.height } })

    val linePitch: Double = findLinePitch()

    fun scaled(toWidth: Int, toHeight: Int): TextMap {
        val scaleX = toWidth.toDouble() / width
        val scaleY = toHeight.toDouble() / height
        val moved = lines.map { line ->
            TextLine(line.words.map { word -> TextWord(DoubleArray(8) { index -> word.corners[index] * if (index % 2 == 0) scaleX else scaleY }) })
        }
        return TextMap(toWidth, toHeight, moved, durationMs)
    }

    fun shifted(shiftAt: (x: Double, y: Double) -> Double): TextMap {
        val moved = lines.map { line ->
            TextLine(
                line.words.map { word ->
                    val corners = word.corners.copyOf()
                    for (corner in 0 until 4) {
                        corners[corner * 2 + 1] += shiftAt(corners[corner * 2], corners[corner * 2 + 1])
                    }
                    TextWord(corners)
                },
            )
        }
        return TextMap(width, height, moved, durationMs)
    }

    private fun findLinePitch(): Double {
        val spans = lines.filter { it.words.isNotEmpty() }.map { line ->
            val xs = line.words.flatMap { listOf(it.corners[0], it.corners[2], it.corners[4], it.corners[6]) }
            Triple(xs.min(), xs.max(), line.words.sumOf { it.centerY } / line.words.size)
        }
        val gaps = ArrayList<Double>()
        for ((upperLeft, upperRight, upperY) in spans) {
            var nearest = Double.POSITIVE_INFINITY
            for ((lowerLeft, lowerRight, lowerY) in spans) {
                val gap = lowerY - upperY
                if (gap > 0.5 * characterHeight && min(upperRight, lowerRight) - max(upperLeft, lowerLeft) > 0 && gap < nearest) {
                    nearest = gap
                }
            }
            if (nearest.isFinite()) {
                gaps.add(nearest)
            }
        }
        return ReceiptMorph.median(gaps)
    }
}

object ReceiptText {
    private const val TAG = "ReceiptText"

    const val MIN_TEXT_LINES = 8

    private const val MODEL_ASSET_PATH = "textdet/ch_PP-OCRv4_det_infer.onnx"
    private const val INPUT_NAME = "x"
    private const val INFERENCE_THREADS = 4

    // The model's input: the long side scaled to MODEL_SIDE, both sides rounded to a multiple of MODEL_STRIDE, channels in
    // BGR order, each (value / 255 - MEAN) / STD with MEAN and STD in that same BGR order (as RapidOCR feeds it).
    private const val MODEL_SIDE = 960.0
    private const val MODEL_STRIDE = 32
    private val MEAN = floatArrayOf(0.485f, 0.456f, 0.406f)
    private val STD = floatArrayOf(0.229f, 0.224f, 0.225f)

    // Post-processing as in RapidOCR: print where the probability is above BINARY_THRESHOLD; a region counts when its
    // mean probability reaches MIN_BOX_SCORE, and it grows by its area * UNCLIP_RATIO / perimeter on every side (the
    // model's regions are shrunk text boxes).
    private const val BINARY_THRESHOLD = 0.3f
    private const val MIN_BOX_SCORE = 0.5
    private const val UNCLIP_RATIO = 1.5
    private const val MIN_REGION_PIXELS = 10
    private const val MIN_REGION_SIDE = 3
    private const val MIN_PIECE_HEIGHT = 5.0

    private const val MERGED_LINE_HEIGHTS = 1.8
    private val SPLIT_THRESHOLDS = floatArrayOf(0.5f, 0.7f)

    private const val PIECE_HEIGHTS = 1.0

    private const val LOAD_RETRY_DELAY_MS = 30_000L

    private var session: OrtSession? = null
    private var sessionOptions: OrtSession.SessionOptions? = null
    private var runningFinds = 0
    private var isReleasePending = false

    private var failedLoadAt: Long? = null

    fun find(source: Bitmap): TextMap? {
        val startedAt = SystemClock.elapsedRealtime()
        val session = acquireSession() ?: return null
        return try {
            val scale = MODEL_SIDE / max(source.width, source.height)
            val width = max(MODEL_STRIDE, (source.width * scale / MODEL_STRIDE).roundToInt() * MODEL_STRIDE)
            val height = max(MODEL_STRIDE, (source.height * scale / MODEL_STRIDE).roundToInt() * MODEL_STRIDE)
            val probability = runModel(session, source, width, height)
            val lines = findRegions(probability, width, height).map { TextLine(it.pieces()) }.sortedBy { line -> line.words.sumOf { it.centerY } / line.words.size }
            val map = TextMap(width, height, lines, 0).scaled(source.width, source.height)
            TextMap(map.width, map.height, map.lines, SystemClock.elapsedRealtime() - startedAt)
        } catch (error: Throwable) {
            Log.w(TAG, "failed (${error.javaClass.simpleName}): ${error.message}")
            null
        } finally {
            releaseSession()
        }
    }

    @Synchronized
    fun release() {
        if (runningFinds > 0) {
            isReleasePending = true
        } else {
            close()
        }
    }

    @Synchronized
    private fun acquireSession(): OrtSession? = getSession()?.also { runningFinds++ }

    @Synchronized
    private fun releaseSession() {
        runningFinds--
        if (runningFinds == 0 && isReleasePending) {
            close()
        }
    }

    private fun close() {
        session?.close()
        session = null
        sessionOptions?.close()
        sessionOptions = null
        isReleasePending = false
    }

    private fun runModel(session: OrtSession, source: Bitmap, width: Int, height: Int): FloatArray {
        val scaled = Bitmap.createScaledBitmap(source, width, height, true)
        val pixels = IntArray(width * height)
        try {
            scaled.getPixels(pixels, 0, width, 0, 0, width, height)
        } finally {
            if (scaled !== source) {
                scaled.recycle()
            }
        }
        val plane = width * height
        val input = ByteBuffer.allocateDirect(3 * plane * Float.SIZE_BYTES).order(ByteOrder.nativeOrder()).asFloatBuffer()
        for (channel in 0 until 3) {
            val shift = channel * 8
            val mean = MEAN[channel]
            val std = STD[channel]
            for (index in 0 until plane) {
                input.put(((pixels[index] shr shift and 0xFF) / 255f - mean) / std)
            }
        }
        input.rewind()
        val env = OrtEnvironment.getEnvironment()
        return OnnxTensor.createTensor(env, input, longArrayOf(1, 3, height.toLong(), width.toLong())).use { tensor ->
            session.run(mapOf(INPUT_NAME to tensor)).use { result ->
                val buffer = (result.get(0) as OnnxTensor).floatBuffer
                check(buffer.remaining() == plane) { "unexpected probability map size ${buffer.remaining()}" }
                FloatArray(plane).also { buffer.get(it) }
            }
        }
    }

    private fun findRegions(probability: FloatArray, width: Int, height: Int): List<Region> {
        val regions = components(width, IntArray(width * height) { it }, 0, 0, width, height) { probability[it] > BINARY_THRESHOLD }
            .map { Region(it, width) }
            .filter { it.isKept(probability, isScoreChecked = true) }
        val limit = MERGED_LINE_HEIGHTS * ReceiptMorph.median(regions.map { it.thickness })
        return regions.flatMap { split(it, probability, width, height, 0, limit) }
    }

    private fun split(region: Region, probability: FloatArray, width: Int, height: Int, level: Int, limit: Double): List<Region> {
        if (region.thickness <= limit) {
            return listOf(region)
        }
        for (index in level until SPLIT_THRESHOLDS.size) {
            val threshold = SPLIT_THRESHOLDS[index]
            val parts = components(width, region.pixels, region.minX, region.minY, region.maxX + 1, region.maxY + 1) { probability[it] > threshold }
                .map { Region(it, width) }
                .filter { it.isKept(probability, isScoreChecked = false) }
            if (isStacked(parts, limit / MERGED_LINE_HEIGHTS)) {
                return parts.flatMap { split(it, probability, width, height, index + 1, limit) }
            }
        }
        return listOf(region)
    }

    private fun isStacked(parts: List<Region>, lineHeight: Double): Boolean {
        for (first in parts.indices) {
            for (second in first + 1 until parts.size) {
                val a = parts[first]
                val b = parts[second]
                val overlap = min(a.maxX, b.maxX) - max(a.minX, b.minX) + 1
                if (overlap > 0 && abs(a.middle.average() - b.middle.average()) >= lineHeight) {
                    return true
                }
            }
        }
        return false
    }

    private fun components(mapWidth: Int, candidates: IntArray, left: Int, top: Int, right: Int, bottom: Int, isMember: (Int) -> Boolean): List<IntArray> {
        val boxWidth = right - left
        val boxHeight = bottom - top
        val state = ByteArray(boxWidth * boxHeight)
        for (pixel in candidates) {
            if (isMember(pixel)) {
                state[(pixel / mapWidth - top) * boxWidth + pixel % mapWidth - left] = 1
            }
        }
        val queue = IntArray(boxWidth * boxHeight)
        val output = ArrayList<IntArray>()
        for (seed in state.indices) {
            if (state[seed].toInt() != 1) {
                continue
            }
            var head = 0
            var tail = 0
            fun reach(local: Int) {
                if (state[local].toInt() == 1) {
                    state[local] = 2
                    queue[tail++] = local
                }
            }
            reach(seed)
            while (head < tail) {
                val local = queue[head++]
                val x = local % boxWidth
                val y = local / boxWidth
                if (x > 0) reach(local - 1)
                if (x < boxWidth - 1) reach(local + 1)
                if (y > 0) reach(local - boxWidth)
                if (y < boxHeight - 1) reach(local + boxWidth)
            }
            output.add(IntArray(tail) { (queue[it] / boxWidth + top) * mapWidth + queue[it] % boxWidth + left })
        }
        return output
    }

    private class Region(val pixels: IntArray, mapWidth: Int) {
        val minX: Int
        val maxX: Int
        val minY: Int
        val maxY: Int

        val middle: DoubleArray
        val slope: Double
        val cos: Double

        val thickness: Double
        val unclip: Double
        val fullHeight: Double

        init {
            var left = Int.MAX_VALUE
            var right = -1
            var up = Int.MAX_VALUE
            var down = -1
            for (pixel in pixels) {
                val x = pixel % mapWidth
                val y = pixel / mapWidth
                left = min(left, x)
                right = max(right, x)
                up = min(up, y)
                down = max(down, y)
            }
            minX = left
            maxX = right
            minY = up
            maxY = down
            val columns = maxX - minX + 1
            val columnTop = IntArray(columns) { Int.MAX_VALUE }
            val columnBottom = IntArray(columns) { -1 }
            for (pixel in pixels) {
                val column = pixel % mapWidth - minX
                val y = pixel / mapWidth
                columnTop[column] = min(columnTop[column], y)
                columnBottom[column] = max(columnBottom[column], y)
            }
            middle = DoubleArray(columns) { (columnTop[it] + columnBottom[it] + 1) / 2.0 }
            slope = if (columns > 1) {
                val meanX = minX + columns / 2.0
                val meanY = middle.average()
                var covariance = 0.0
                var variance = 0.0
                for (column in 0 until columns) {
                    val dx = minX + column + 0.5 - meanX
                    covariance += dx * (middle[column] - meanY)
                    variance += dx * dx
                }
                covariance / variance
            } else {
                0.0
            }
            cos = 1 / sqrt(1 + slope * slope)
            thickness = ReceiptMorph.median(List(columns) { (columnBottom[it] - columnTop[it] + 1).toDouble() }) * cos
            val length = columns / cos
            unclip = length * thickness * UNCLIP_RATIO / (2 * (length + thickness))
            fullHeight = thickness + 2 * unclip
        }

        fun isKept(probability: FloatArray, isScoreChecked: Boolean): Boolean {
            if (pixels.size < MIN_REGION_PIXELS || min(maxX - minX + 1, maxY - minY + 1) < MIN_REGION_SIDE) {
                return false
            }
            if (isScoreChecked && pixels.sumOf { probability[it].toDouble() } / pixels.size < MIN_BOX_SCORE) {
                return false
            }
            return fullHeight >= MIN_PIECE_HEIGHT
        }

        private fun centreY(x: Double): Double {
            val clamped = min(maxX + 0.5, max(minX + 0.5, x))
            val half = fullHeight / 2
            val first = max(0, floor(clamped - half - minX).toInt())
            val last = min(middle.size - 1, floor(clamped + half - minX).toInt())
            var sum = 0.0
            for (column in first..last) {
                sum += middle[column]
            }
            return sum / (last - first + 1) + slope * (x - clamped)
        }

        fun pieces(): List<TextWord> {
            val reach = unclip * cos
            val start = minX - reach
            val span = maxX + 1 + reach - start
            val count = max(1, (span / (fullHeight * PIECE_HEIGHTS * cos)).roundToInt())
            val half = fullHeight / 2
            return List(count) { piece ->
                val ax = start + span * piece / count
                val bx = start + span * (piece + 1) / count
                val ay = centreY(ax)
                val by = centreY(bx)
                val length = hypot(bx - ax, by - ay)
                val normalX = -(by - ay) / length * half
                val normalY = (bx - ax) / length * half
                TextWord(doubleArrayOf(ax - normalX, ay - normalY, bx - normalX, by - normalY, bx + normalX, by + normalY, ax + normalX, ay + normalY))
            }
        }
    }

    private fun getSession(): OrtSession? {
        session?.let { return it }
        val lastFailure = failedLoadAt
        if (lastFailure != null && SystemClock.elapsedRealtime() - lastFailure < LOAD_RETRY_DELAY_MS) {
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
                    failedLoadAt = null
                }
            } catch (error: Throwable) {
                options.close()
                throw error
            }
        } catch (error: Throwable) {
            Log.e(TAG, "Could not load the text detection model", error)
            failedLoadAt = SystemClock.elapsedRealtime()
            null
        }
    }
}
