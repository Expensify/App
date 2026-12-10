package com.margelo.nitro.utils

import android.graphics.Bitmap
import android.os.SystemClock
import android.util.Log
import kotlin.math.max
import kotlin.math.min
import kotlin.math.roundToInt

object ReceiptEdgeClean {
    private const val TAG = "ReceiptEdgeClean"

    private const val CHARACTER_SHARE = 0.027
    private const val GREY_LEVEL = 252
    private const val BLACK_LEVEL = 110
    private const val JOIN_SHARE = 0.06
    private const val BORDER_SHARE = 1.0
    private const val REACH_SHARE = 2.0
    private const val WHITE = -0x1

    private const val MIN_EDGE_LENGTH_SHARE = 0.5
    private const val MAX_EDGE_THICKNESS_SHARE = 0.2
    private const val LIGHT_EDGE_LEVEL = 180
    private const val PARALLEL_RATIO = 1.5

    private const val EDGE_LINE_REACH_SHARE = 0.5
    private const val MIN_EDGE_LINE_LENGTH_SHARE = 3.0

    private const val MIN_TEXT_HEIGHT_SHARE = 0.2
    private const val MAX_TEXT_HEIGHT_SHARE = 1.5
    private const val MIN_TEXT_FILL = 0.1
    private const val MAX_TEXT_FILL = 0.6

    private const val MAX_TEXT_TALL_RATIO = 3.0

    private const val MIN_SIDE_TEXT_WIDTH_SHARE = 0.5

    private const val INK_SHARE = 0.002
    private const val PRINT_MARGIN = 45

    private const val MIN_SHORT_SIDE = 1200

    const val MAX_INTRUSION_REACH_SHARE = 0.15
    const val MIN_INTRUSION_CHARS = 2.0
    const val INTRUSION_STRUCTURED_TRANSITIONS = 1.5
    const val MIN_INTRUSION_FILL = 0.6
    const val MAX_INTRUSION_RUNS_PER_LINE = 1.3

    private class Mark {
        var count = 0
        var minX = 0
        var maxX = 0
        var minY = 0
        var maxY = 0
        var darkest = 255
        var greyCount = 0
    }

    private fun ByteArray.level(index: Int): Int = this[index].toInt() and 0xFF

    private class Labeller(val width: Int, val height: Int, val grey: ByteArray) {
        val label = IntArray(width * height)

        val members = IntArray(width * height)
        private var nextLabel = 0

        fun follow(mask: ByteArray, seed: Int, greyLevel: Int): Mark? {
            if (mask[seed].toInt() == 0 || label[seed] != 0) return null
            nextLabel++
            val mark = Mark()
            var next = 0
            members[mark.count++] = seed
            label[seed] = nextLabel
            mark.minX = seed % width; mark.maxX = mark.minX; mark.minY = seed / width; mark.maxY = mark.minY
            while (next < mark.count) {
                val index = members[next++]
                val px = index % width
                val py = index / width
                if (px < mark.minX) mark.minX = px
                if (px > mark.maxX) mark.maxX = px
                if (py < mark.minY) mark.minY = py
                if (py > mark.maxY) mark.maxY = py
                val value = grey.level(index)
                if (value < mark.darkest) mark.darkest = value
                if (value < greyLevel) mark.greyCount++
                for (dy in -1..1) {
                    val ny = py + dy
                    if (ny < 0 || ny >= height) continue
                    for (dx in -1..1) {
                        val nx = px + dx
                        if (nx < 0 || nx >= width) continue
                        val neighbor = ny * width + nx
                        if (mask[neighbor].toInt() != 0 && label[neighbor] == 0) {
                            label[neighbor] = nextLabel
                            members[mark.count++] = neighbor
                        }
                    }
                }
            }
            return mark
        }
    }

    fun clean(source: Bitmap, text: TextMap?): Bitmap? {
        if (min(source.width, source.height) < MIN_SHORT_SIDE) return null
        val startedAt = SystemClock.elapsedRealtime()
        val width = source.width
        val height = source.height
        val pixels = ReceiptWarp.readPixels(source)
        val grey = ByteArray(pixels.size) { ReceiptMorph.luma(pixels[it]).toByte() }
        val ch = min(width, height) * CHARACTER_SHARE
        val joinRadius = max(1, (JOIN_SHARE * ch).roundToInt())
        val border = BORDER_SHARE * ch
        val maxReach = border + REACH_SHARE * ch
        val labeller = Labeller(width, height, grey)
        val histogram = IntArray(256)
        for (value in grey) histogram[value.toInt() and 0xFF]++
        var ink = 0
        var seen = 0
        while (ink < 255 && seen + histogram[ink] < INK_SHARE * grey.size) { seen += histogram[ink]; ink++ }
        val printLevel = max(BLACK_LEVEL, ink + PRINT_MARGIN)
        val words = ByteArray(pixels.size)
        if (text != null) ReceiptProtect.fillWords(words, width, height, text)

        val edgeMask = join(ByteArray(pixels.size) { if (grey.level(it) < GREY_LEVEL) 1 else 0 }, width, height, joinRadius)
        val bandX = border.toInt()
        val bandY = border.toInt()
        var edgeMarks = 0
        var changed = 0
        for (y in 0 until height) {
            for (x in 0 until width) {
                if (x > bandX && x < width - 1 - bandX && y > bandY && y < height - 1 - bandY) continue
                val mark = labeller.follow(edgeMask, y * width + x, GREY_LEVEL) ?: continue
                val touchesSide = mark.minX <= border || mark.maxX >= width - 1 - border
                val touchesEnd = mark.minY <= border || mark.maxY >= height - 1 - border
                val reach = reachFromBorder(mark.minX, mark.maxX, mark.minY, mark.maxY, border, width, height)
                val markWidth = mark.maxX - mark.minX + 1
                val markHeight = mark.maxY - mark.minY + 1
                val along = max(markWidth, markHeight)
                val isThin = mark.greyCount.toDouble() / along < MAX_EDGE_THICKNESS_SHARE * ch
                val isLight = mark.darkest >= LIGHT_EDGE_LEVEL
                val isParallel = (touchesSide && markHeight > PARALLEL_RATIO * markWidth) || (touchesEnd && markWidth > PARALLEL_RATIO * markHeight)
                val isGreyMark = mark.darkest >= printLevel && along > MIN_EDGE_LENGTH_SHARE * ch && (isThin || isLight) && (isParallel || along > ch)
                val isEdgeLine = reach < border + EDGE_LINE_REACH_SHARE * ch && along > MIN_EDGE_LINE_LENGTH_SHARE * ch && isThin && mark.darkest >= printLevel
                val across = min(markWidth, markHeight)
                val fill = mark.greyCount.toDouble() / (markWidth.toDouble() * markHeight)
                val isTextLike = across >= MIN_TEXT_HEIGHT_SHARE * ch && across <= MAX_TEXT_HEIGHT_SHARE * ch && fill >= MIN_TEXT_FILL && fill <= MAX_TEXT_FILL &&
                    markHeight <= MAX_TEXT_TALL_RATIO * markWidth && (!touchesSide || touchesEnd || markWidth >= MIN_SIDE_TEXT_WIDTH_SHARE * ch)
                if (reach < maxReach && !isTextLike && (isGreyMark || isEdgeLine)) {
                    val whitened = whiten(labeller, mark, grey, pixels, GREY_LEVEL, words)
                    if (whitened > 0) {
                        edgeMarks++
                        changed += whitened
                    }
                }
            }
        }

        if (edgeMarks == 0) return null
        val output = Bitmap.createBitmap(width, height, Bitmap.Config.ARGB_8888)
        output.setPixels(pixels, 0, width, 0, 0, width, height)
        Log.i(TAG, "whitened $edgeMarks edge marks, $changed pixels of ${width}x$height in ${SystemClock.elapsedRealtime() - startedAt}ms")
        return output
    }

    class Intrusions(val image: Bitmap?, val count: Int)

    private fun reachFromBorder(minX: Int, maxX: Int, minY: Int, maxY: Int, border: Double, width: Int, height: Int): Double {
        var reach = Double.MAX_VALUE
        if (minX <= border) reach = min(reach, (maxX + 1).toDouble())
        if (minY <= border) reach = min(reach, (maxY + 1).toDouble())
        if (maxX >= width - 1 - border) reach = min(reach, (width - minX).toDouble())
        if (maxY >= height - 1 - border) reach = min(reach, (height - minY).toDouble())
        return reach
    }

    fun whitenIntrusions(source: Bitmap, text: TextMap): Intrusions {
        val width = source.width
        val height = source.height
        val ch = text.characterHeight
        if (ch <= 0 || width * height == 0) return Intrusions(null, 0)
        val startedAt = SystemClock.elapsedRealtime()
        val grey = ReceiptWarp.readPixels(source).let { pixels -> ByteArray(pixels.size) { ReceiptMorph.luma(pixels[it]).toByte() } }
        val (joined, candidates) = findIntrusionCandidates(grey, width, height, ch)
        if (candidates.isEmpty()) {
            Log.i(TAG, "whitened 0 finger marks of ${width}x$height in ${SystemClock.elapsedRealtime() - startedAt}ms")
            return Intrusions(null, 0)
        }

        val protect = ReceiptProtect.build(
            grey,
            width,
            height,
            text,
            ReceiptProtect.Options.fingerMarks(INTRUSION_STRUCTURED_TRANSITIONS),
        )
        val queue = ReceiptProtect.FloodQueue()
        var pixels: IntArray? = null
        var marks = 0
        var changed = 0
        for (seed in candidates) {
            var isProtected = false
            flood(joined, seed, 2, width, height, queue) { index ->
                if (grey.level(index) < GREY_LEVEL && protect[index].toInt() != 0) isProtected = true
            }
            if (isProtected) continue
            marks++
            val output = pixels ?: ReceiptWarp.readPixels(source).also { pixels = it }
            flood(joined, seed, 3, width, height, queue) { index ->
                if (grey.level(index) < GREY_LEVEL && output[index] != WHITE) {
                    output[index] = WHITE
                    changed++
                }
            }
        }
        Log.i(TAG, "whitened $marks finger marks of ${candidates.size} candidates, $changed pixels of ${width}x$height in ${SystemClock.elapsedRealtime() - startedAt}ms")
        val whitened = pixels ?: return Intrusions(null, 0)
        val output = Bitmap.createBitmap(width, height, Bitmap.Config.ARGB_8888)
        output.setPixels(whitened, 0, width, 0, 0, width, height)
        return Intrusions(output, marks)
    }

    private fun findIntrusionCandidates(grey: ByteArray, width: Int, height: Int, ch: Double): Pair<ByteArray, List<Int>> {
        val joinRadius = max(1, (JOIN_SHARE * ch).roundToInt())
        val border = BORDER_SHARE * ch
        val maxReach = MAX_INTRUSION_REACH_SHARE * min(width, height)
        val minSide = MIN_INTRUSION_CHARS * ch
        val joined = join(ByteArray(grey.size) { if (grey.level(it) < GREY_LEVEL) 1 else 0 }, width, height, joinRadius)
        val queue = ReceiptProtect.FloodQueue()
        val lastRowOf = IntArray(height)
        val lastColumnOf = IntArray(width)
        var markNumber = 0
        val candidates = ArrayList<Int>()
        val band = border.toInt()
        for (y in 0 until height) {
            for (x in 0 until width) {
                if (x > band && x < width - 1 - band && y > band && y < height - 1 - band) continue
                val seed = y * width + x
                if (joined[seed].toInt() != 1) continue
                var minX = Int.MAX_VALUE
                var maxX = -1
                var minY = Int.MAX_VALUE
                var maxY = -1
                var members = 0
                var runs = 0
                var rows = 0
                var columnRuns = 0
                var columns = 0
                markNumber++
                flood(joined, seed, 1, width, height, queue) { index ->
                    if (grey.level(index) < GREY_LEVEL) {
                        val px = index % width
                        val py = index / width
                        members++
                        if (px < minX) minX = px
                        if (px > maxX) maxX = px
                        if (py < minY) minY = py
                        if (py > maxY) maxY = py
                        if (px == 0 || grey.level(index - 1) >= GREY_LEVEL) runs++
                        if (lastRowOf[py] != markNumber) {
                            lastRowOf[py] = markNumber
                            rows++
                        }
                        if (py == 0 || grey.level(index - width) >= GREY_LEVEL) columnRuns++
                        if (lastColumnOf[px] != markNumber) {
                            lastColumnOf[px] = markNumber
                            columns++
                        }
                    }
                }
                if (maxX < 0) continue
                val markWidth = (maxX - minX + 1).toDouble()
                val markHeight = (maxY - minY + 1).toDouble()
                val reach = reachFromBorder(minX, maxX, minY, maxY, border, width, height)
                val fill = members / (markWidth * markHeight)
                val transitionsPerChar = 2 * runs.toDouble() / rows.toDouble() * ch / markWidth
                val runsPerLine = max(runs.toDouble() / rows, columnRuns.toDouble() / columns)
                if (reach <= maxReach && markWidth >= minSide && markHeight >= minSide && fill >= MIN_INTRUSION_FILL &&
                    transitionsPerChar <= INTRUSION_STRUCTURED_TRANSITIONS && runsPerLine <= MAX_INTRUSION_RUNS_PER_LINE
                ) {
                    candidates.add(seed)
                }
            }
        }
        return joined to candidates
    }

    private inline fun flood(joined: ByteArray, seed: Int, state: Int, width: Int, height: Int, queue: ReceiptProtect.FloodQueue, visit: (Int) -> Unit) {
        val next = (state + 1).toByte()
        joined[seed] = next
        queue.push(seed)
        while (queue.size > 0) {
            val index = queue.pop()
            visit(index)
            val px = index % width
            val py = index / width
            for (ny in max(0, py - 1)..min(height - 1, py + 1)) {
                for (nx in max(0, px - 1)..min(width - 1, px + 1)) {
                    val neighbor = ny * width + nx
                    if (joined[neighbor].toInt() == state) {
                        joined[neighbor] = next
                        queue.push(neighbor)
                    }
                }
            }
        }
    }

    private fun join(mask: ByteArray, width: Int, height: Int, radius: Int): ByteArray {
        val across = ReceiptProtect.dilate(mask, width, height, radius, isHorizontal = true)
        return ReceiptProtect.dilate(across, width, height, radius, isHorizontal = false)
    }

    private fun whiten(labeller: Labeller, mark: Mark, grey: ByteArray, pixels: IntArray, level: Int, words: ByteArray): Int {
        var changed = 0
        for (k in 0 until mark.count) {
            val index = labeller.members[k]
            if (words[index].toInt() == 0 && grey.level(index) < level && pixels[index] != WHITE) {
                pixels[index] = WHITE
                changed++
            }
        }
        return changed
    }
}
