package com.margelo.nitro.utils

import android.graphics.Bitmap
import android.os.SystemClock
import android.util.Log
import kotlin.math.abs
import kotlin.math.exp
import kotlin.math.floor
import kotlin.math.hypot
import kotlin.math.max
import kotlin.math.min
import kotlin.math.roundToInt

class Dewarped(val image: Bitmap, val text: TextMap?, val rowSource: String)

object ReceiptDewarp {
    private const val TAG = "ReceiptDewarp"

    const val ROW_SOURCE_TEXT = "text"
    const val ROW_SOURCE_GLYPH = "glyph"

    private const val MIN_TEXT_BEND_LINES = 0.12

    private const val TEXT_ROW_PAD_CHARS = 0.3

    private const val MOVED_TEXT_STEPS = 3

    private const val ANALYSIS_LONG_SIDE = 1400.0
    private const val THRESHOLD_OFFSET = 12
    private const val BOX_HEIGHT_FACTOR = 1.35
    private const val PIECE_GLYPHS = 8
    private const val DOT_PIECE = 10
    private const val MIN_DOTS = 12
    private const val MAX_SLOPE = 0.25
    private const val ACROSS_SHARE = 0.12
    private const val DOWN_LINES = 3.5
    private const val PRIOR = 0.3

    private const val MIN_FIELD_STEP_PX = 4
    private const val GAUSSIAN_REACH_SIGMAS = 4.0

    private const val THRESHOLD_BLOCKS_PER_SIDE = 40
    private const val MIN_THRESHOLD_BLOCK_PX = 15

    private const val MAX_SHIFT_LINES = 1.0
    private const val GATE_P95_LINES = 0.3

    private const val MIN_ALIGNMENT_GAIN = 0.0

    private const val MIN_ALIGNMENT_GAIN_WITHOUT_TEXT = 0.05
    private const val MIN_AGREEMENT = 0.5
    private const val CONSENSUS_TOLERANCE = 0.08
    private const val ALIGNMENT_STRIPS = 6
    private const val GATE_KEPT_SHARE = 0.85
    private const val MIN_WORDS = 8

    private const val FIELD_SAMPLE_STEP = 37

    private const val ALIGNMENT_MARGIN_SHARE = 0.05
    private const val ALIGNMENT_BLUR_ROWS = 6
    private const val ALIGNMENT_BLUR_SPREAD = 8.0

    private const val CANDIDATE_MIN_HEIGHT_PX = 6
    private const val CANDIDATE_MAX_HEIGHT_DIVISOR = 15
    private const val CANDIDATE_MIN_AREA_PX = 12
    private const val CANDIDATE_MIN_FILL = 0.15
    private const val CANDIDATE_MAX_ASPECT = 3
    private const val MIN_CHARACTER_CANDIDATES = 20
    private const val DEFAULT_CHARACTER_HEIGHT_PX = 30.0

    private const val EDGE_MARGIN_SHARE = 0.02

    private const val GLYPH_MIN_HEIGHT_SHARE = 0.35
    private const val GLYPH_MAX_HEIGHT_SHARE = 2.2
    private const val GLYPH_MAX_WIDTH_SHARE = 4.0
    private const val GLYPH_MIN_AREA_SHARE = 0.04
    private const val GLYPH_MIN_FILL = 0.2
    private const val GLYPH_MAX_ASPECT = 1.5

    private const val MIN_WORD_HEIGHT_PX = 4
    private const val DEFAULT_LINE_HEIGHT_PX = 20.0

    private const val NEIGHBOR_BACK_SHARE = 0.3
    private const val NEIGHBOR_REACH_SHARE = 1.0
    private const val MIN_NEIGHBOR_HEIGHT_RATIO = 0.75
    private const val MAX_NEIGHBOR_HEIGHT_RATIO = 1.33
    private const val MIN_NEIGHBOR_OVERLAP_SHARE = 0.6

    private const val MAX_CHAIN_GLYPHS = 10000
    private const val MAX_CHAIN_DOTS = 2000

    private const val MIN_PIECE_GLYPHS = 3
    private const val MIN_CONSENSUS_SHARE = 0.6

    private const val DOT_MIN_HEIGHT_SHARE = 0.06
    private const val DOT_MAX_HEIGHT_SHARE = 0.4
    private const val DOT_MAX_WIDTH_SHARE = 0.8
    private const val DOT_MIN_ASPECT = 0.5
    private const val DOT_MIN_GAP_SHARE = 0.1
    private const val DOT_MAX_GAP_SHARE = 1.0
    private const val DOT_MAX_DRIFT_SHARE = 0.25

    private const val DOT_GAP_TOLERANCE = 0.35
    private const val MIN_EVEN_GAP_SHARE = 0.8
    private const val MIN_DOT_PIECE = 6
    private const val DOT_MAX_SPREAD_SHARE = 0.08

    private const val MIN_WORD_LENGTH_SHARE = 1.5

    private const val MIN_LONG_SIDE = 1600

    private class Word(val x: Double, val y: Double, val slope: Double, val weight: Double, val height: Double)

    private class Detection(val words: List<Word>, val lineHeight: Double, val isOnText: Boolean = false)

    private class Shift(val values: FloatArray, val width: Int, val height: Int) {
        fun at(x: Double, y: Double): Double {
            val cx = x.coerceIn(0.0, (width - 1).toDouble())
            val cy = y.coerceIn(0.0, (height - 1).toDouble())
            val x0 = cx.toInt(); val y0 = cy.toInt()
            val x1 = min(x0 + 1, width - 1); val y1 = min(y0 + 1, height - 1)
            val fx = cx - x0; val fy = cy - y0
            val top = values[y0 * width + x0] * (1 - fx) + values[y0 * width + x1] * fx
            val bottom = values[y1 * width + x0] * (1 - fx) + values[y1 * width + x1] * fx
            return top * (1 - fy) + bottom * fy
        }
    }

    private val halfExecutor = java.util.concurrent.Executors.newSingleThreadExecutor()

    fun dewarp(source: Bitmap, text: TextMap?): Dewarped? {
        val startedAt = SystemClock.elapsedRealtime()
        val width = source.width
        val height = source.height
        if (max(width, height) < MIN_LONG_SIDE) return null
        val scale = min(1.0, ANALYSIS_LONG_SIDE / max(width, height))
        val analysisWidth = max(1, (width * scale).roundToInt())
        val analysisHeight = max(1, (height * scale).roundToInt())
        val analysisText = text?.takeIf { it.characterHeight > 0 }?.scaled(analysisWidth, analysisHeight)

        val bendBefore = analysisText?.let { lineBend(it) } ?: 0.0
        if (analysisText != null && bendBefore < MIN_TEXT_BEND_LINES) {
            Log.i(TAG, "declined: rows text, bend ${fmt(bendBefore)} lines in ${SystemClock.elapsedRealtime() - startedAt}ms")
            return null
        }
        val readable = ReceiptWarp.toSoftwareBitmap(source)
        val small = if (scale < 1.0) Bitmap.createScaledBitmap(readable, analysisWidth, analysisHeight, true) else readable
        val grey = toGrey(ReceiptWarp.readPixels(small), analysisWidth, analysisHeight)
        if (small !== readable) small.recycle()
        if (readable !== source) readable.recycle()

        val first = detect(grey, analysisWidth, analysisHeight, analysisText)
        val rowText = if (first.isOnText) analysisText else null
        val rowSource = if (first.isOnText) ROW_SOURCE_TEXT else ROW_SOURCE_GLYPH
        if (first.words.size < MIN_WORDS) {
            Log.i(TAG, "declined: rows $rowSource, ${first.words.size} row pieces in ${SystemClock.elapsedRealtime() - startedAt}ms")
            return null
        }
        val firstShift = fit(first, analysisWidth, analysisHeight)
        // A primitive array: boxing the ~1.5M field values into a List<Double> to sort them took over a second.
        val magnitudes = FloatArray(firstShift.values.size) { abs(firstShift.values[it]) }
        magnitudes.sort()
        val p95Lines = ReceiptMorph.percentile(magnitudes, 0.95) / first.lineHeight
        if (p95Lines < GATE_P95_LINES) {
            Log.i(TAG, "declined: rows $rowSource, p95 shift ${fmt(p95Lines)} lines, ${first.words.size} pieces in ${SystemClock.elapsedRealtime() - startedAt}ms")
            return null
        }
        val ordered = first.words.sortedBy { it.y * analysisWidth + it.x }
        val oddFuture = halfExecutor.submit<Shift> { fit(Detection(ordered.filterIndexed { i, _ -> i % 2 == 1 }, first.lineHeight), analysisWidth, analysisHeight) }
        val evenShift = fit(Detection(ordered.filterIndexed { i, _ -> i % 2 == 0 }, first.lineHeight), analysisWidth, analysisHeight)
        val oddShift = oddFuture.get()
        val agreement = fieldCorrelation(evenShift, oddShift)
        if (agreement < MIN_AGREEMENT) {
            Log.i(TAG, "declined: rows $rowSource, p95 shift ${fmt(p95Lines)} lines, halves agree ${fmt(agreement)}, ${first.words.size} pieces in ${SystemClock.elapsedRealtime() - startedAt}ms")
            return null
        }
        val second = detect(remap(grey, analysisWidth, analysisHeight, firstShift), analysisWidth, analysisHeight, rowText?.let { moved(it, firstShift, 1.0) }, isFilterForced = true)
        val secondShift = fit(second, analysisWidth, analysisHeight)
        val limit = MAX_SHIFT_LINES * first.lineHeight
        val total = compose(firstShift, secondShift, limit)
        val straightGrey = remap(grey, analysisWidth, analysisHeight, total)
        val check = detect(straightGrey, analysisWidth, analysisHeight, rowText?.let { moved(it, total, 1.0) }, isFilterForced = true)
        val alignBefore = rowAlignment(grey, analysisWidth, analysisHeight)
        val alignAfter = rowAlignment(straightGrey, analysisWidth, analysisHeight)
        val alignmentGain = max(alignAfter.first - alignBefore.first, alignAfter.second - alignBefore.second)
        val bendAfter = analysisText?.let { lineBend(moved(it, total, 1.0)) }
        val isStraighter = check.words.size >= GATE_KEPT_SHARE * first.words.size &&
            if (bendAfter != null) alignmentGain >= MIN_ALIGNMENT_GAIN && bendAfter <= bendBefore else alignmentGain >= MIN_ALIGNMENT_GAIN_WITHOUT_TEXT
        val bendStats = bendAfter?.let { "bend ${fmt(bendBefore)} -> ${fmt(it)} lines, " } ?: ""
        val stats = "rows $rowSource, p95 shift ${fmt(p95Lines)} lines, halves agree ${fmt(agreement)}, alignment gain ${String.format("%.3f", alignmentGain)}, " +
            "${bendStats}pieces ${first.words.size} -> ${check.words.size}, line ${fmt(first.lineHeight)}px"
        if (!isStraighter) {
            Log.i(TAG, "declined: $stats in ${SystemClock.elapsedRealtime() - startedAt}ms")
            return null
        }
        val output = resample(source, total, scale)
        Log.i(TAG, "straightened ${width}x$height: $stats in ${SystemClock.elapsedRealtime() - startedAt}ms")
        return Dewarped(output, text?.let { moved(it, total, scale) }, rowSource)
    }

    private fun moved(text: TextMap, shift: Shift, scale: Double): TextMap = text.shifted { x, y ->
        var target = y
        repeat(MOVED_TEXT_STEPS) { target = y - shift.at(x * scale, target * scale) / scale }
        target - y
    }

    private fun lineBend(text: TextMap): Double {
        val points = text.lines.filter { it.words.isNotEmpty() }.map { line ->
            val xs = ArrayList<Double>(); val ys = ArrayList<Double>()
            for (word in line.words) {
                val c = word.corners
                xs.add((c[0] + c[6]) / 2); xs.add((c[2] + c[4]) / 2)
                ys.add((c[1] + c[7]) / 2); ys.add((c[3] + c[5]) / 2)
            }
            xs to ys
        }
        if (points.isEmpty() || text.characterHeight <= 0) return 0.0
        val slopes = points.mapNotNull { (xs, ys) ->
            val mx = xs.average(); val my = ys.average()
            var sxx = 0.0; var sxy = 0.0
            for (k in xs.indices) { sxx += (xs[k] - mx) * (xs[k] - mx); sxy += (xs[k] - mx) * (ys[k] - my) }
            if (sxx > 0) sxy / sxx else null
        }
        val tilt = ReceiptMorph.interpolatedMedian(slopes)
        val deviations = points.map { (xs, ys) ->
            var offset = 0.0
            for (k in xs.indices) offset += ys[k] - tilt * xs[k]
            offset /= xs.size
            xs.indices.maxOf { abs(ys[it] - tilt * xs[it] - offset) }
        }
        return ReceiptMorph.percentile(deviations.sorted(), 0.95) / text.characterHeight
    }

    private fun toGrey(pixels: IntArray, width: Int, height: Int): IntArray {
        val grey = IntArray(width * height)
        for (index in grey.indices) {
            val pixel = pixels[index]
            grey[index] = ReceiptMorph.luma(pixel)
        }
        return grey
    }

    private fun fieldCorrelation(a: Shift, b: Shift): Double {
        var sa = 0.0; var sb = 0.0; var n = 0
        for (i in a.values.indices step FIELD_SAMPLE_STEP) { sa += a.values[i]; sb += b.values[i]; n++ }
        val ma = sa / n; val mb = sb / n
        var ab = 0.0; var aa = 0.0; var bb = 0.0
        for (i in a.values.indices step FIELD_SAMPLE_STEP) {
            val da = a.values[i] - ma; val db = b.values[i] - mb
            ab += da * db; aa += da * da; bb += db * db
        }
        return if (aa > 0 && bb > 0) ab / kotlin.math.sqrt(aa * bb) else 0.0
    }

    private fun rowAlignment(grey: IntArray, width: Int, height: Int): Pair<Double, Double> {
        val ink = threshold(grey, width, height)
        val x0 = (ALIGNMENT_MARGIN_SHARE * width).toInt(); val x1 = ((1 - ALIGNMENT_MARGIN_SHARE) * width).toInt()
        val profiles = (0 until ALIGNMENT_STRIPS).map { k ->
            val from = x0 + (x1 - x0) * k / ALIGNMENT_STRIPS; val to = x0 + (x1 - x0) * (k + 1) / ALIGNMENT_STRIPS
            val raw = DoubleArray(height) { y -> var c = 0.0; for (x in from until to) if (ink[y * width + x]) c++; c }
            DoubleArray(height) { y ->
                var sum = 0.0; var weight = 0.0
                for (d in -ALIGNMENT_BLUR_ROWS..ALIGNMENT_BLUR_ROWS) { val yy = y + d; if (yy in 0 until height) { val w = exp(-d * d / ALIGNMENT_BLUR_SPREAD); sum += raw[yy] * w; weight += w } }
                sum / weight
            }
        }
        fun correlation(a: DoubleArray, b: DoubleArray): Double? {
            val ma = a.average(); val mb = b.average()
            var ab = 0.0; var aa = 0.0; var bb = 0.0
            for (y in 0 until height) { ab += (a[y] - ma) * (b[y] - mb); aa += (a[y] - ma) * (a[y] - ma); bb += (b[y] - mb) * (b[y] - mb) }
            return if (aa > 0 && bb > 0) ab / kotlin.math.sqrt(aa * bb) else null
        }
        val neighbors = (0 until ALIGNMENT_STRIPS - 1).mapNotNull { correlation(profiles[it], profiles[it + 1]) }
        val pairs = (0 until ALIGNMENT_STRIPS).flatMap { i -> (i + 1 until ALIGNMENT_STRIPS).mapNotNull { j -> correlation(profiles[i], profiles[j]) } }
        return Pair(if (neighbors.isEmpty()) 0.0 else neighbors.average(), if (pairs.isEmpty()) 0.0 else pairs.average())
    }

    private class Shapes(
        val count: Int, val minX: IntArray, val minY: IntArray, val maxX: IntArray, val maxY: IntArray, val area: IntArray,
        val hs: IntArray, val ws: IntArray, val labels: IntArray, val characterHeight: Double, val margin: Double,
    )

    private fun detect(grey: IntArray, width: Int, height: Int, text: TextMap? = null, isFilterForced: Boolean = false): Detection {
        val shapes = findShapes(grey, width, height)
        val ch = shapes.characterHeight
        val margin = shapes.margin
        val hs = shapes.hs; val ws = shapes.ws; val area = shapes.area
        val minX = shapes.minX; val minY = shapes.minY; val maxX = shapes.maxX; val maxY = shapes.maxY
        val glyphs = (1 until shapes.count).filter {
            val fill = area[it].toDouble() / max(1, hs[it] * ws[it])
            hs[it] > GLYPH_MIN_HEIGHT_SHARE * ch && hs[it] < GLYPH_MAX_HEIGHT_SHARE * ch && ws[it] < GLYPH_MAX_WIDTH_SHARE * ch &&
                area[it] > GLYPH_MIN_AREA_SHARE * ch * ch && fill > GLYPH_MIN_FILL && ws[it] < GLYPH_MAX_ASPECT * hs[it] &&
                minX[it] > margin && minY[it] > margin && maxX[it] + 1 < width - margin && maxY[it] + 1 < height - margin
        }
        val glyphWords = ArrayList<Word>()
        chainGlyphs(glyphs, minX, minY, maxX, maxY, shapes.labels, width, ch, glyphWords)
        val dotWords = ArrayList<Word>()
        chainDots(shapes.count, hs, ws, minX, minY, maxX, maxY, width, ch, margin, dotWords)
        fun rows(words: List<Word>, isOnText: Boolean): Detection {
            val kept = words.filter { it.height >= MIN_WORD_HEIGHT_PX }
            val lineHeight = if (kept.isEmpty()) DEFAULT_LINE_HEIGHT_PX else ReceiptMorph.percentile(kept.map { it.height }.sorted(), 0.5)
            return Detection(kept, lineHeight, isOnText)
        }
        if (text != null) {
            val regions = textRegions(text)
            val onTextGlyphs = glyphWords.filter { word -> regions.any { it.holds(word.x, word.y) } }
            if (isFilterForced || onTextGlyphs.size >= MIN_WORDS) return rows(onTextGlyphs + dotWords, true)
        }
        return rows(glyphWords + dotWords, false)
    }

    private class TextRegion(val corners: DoubleArray, val pad: Double) {
        val minX = minOf(corners[0], corners[2], corners[4], corners[6]) - pad
        val maxX = maxOf(corners[0], corners[2], corners[4], corners[6]) + pad
        val minY = minOf(corners[1], corners[3], corners[5], corners[7]) - pad
        val maxY = maxOf(corners[1], corners[3], corners[5], corners[7]) + pad

        fun holds(x: Double, y: Double): Boolean {
            if (x < minX || x > maxX || y < minY || y > maxY) return false
            var isInside = true
            var sign = 0.0
            var nearest = Double.POSITIVE_INFINITY
            for (k in 0 until 4) {
                val x0 = corners[k * 2]; val y0 = corners[k * 2 + 1]
                val x1 = corners[(k * 2 + 2) % 8]; val y1 = corners[(k * 2 + 3) % 8]
                val cross = (x1 - x0) * (y - y0) - (y1 - y0) * (x - x0)
                if (cross != 0.0) {
                    if (sign != 0.0 && (cross > 0) != (sign > 0)) isInside = false
                    sign = cross
                }
                val length2 = (x1 - x0) * (x1 - x0) + (y1 - y0) * (y1 - y0)
                val t = if (length2 > 0) (((x - x0) * (x1 - x0) + (y - y0) * (y1 - y0)) / length2).coerceIn(0.0, 1.0) else 0.0
                nearest = min(nearest, hypot(x - (x0 + t * (x1 - x0)), y - (y0 + t * (y1 - y0))))
            }
            return isInside || nearest <= pad
        }
    }

    private fun textRegions(text: TextMap): List<TextRegion> {
        val pad = TEXT_ROW_PAD_CHARS * text.characterHeight
        val regions = ArrayList<TextRegion>()
        for (line in text.lines) {
            for ((index, word) in line.words.withIndex()) {
                regions.add(TextRegion(word.corners, pad))
                if (index + 1 < line.words.size) {
                    val a = word.corners
                    val b = line.words[index + 1].corners
                    regions.add(TextRegion(doubleArrayOf(a[2], a[3], b[0], b[1], b[6], b[7], a[4], a[5]), pad))
                }
            }
        }
        return regions
    }

    private fun findShapes(grey: IntArray, width: Int, height: Int): Shapes {
        val ink = threshold(grey, width, height)
        val labels = IntArray(width * height)
        val count = label(ink, labels, width, height)
        val minX = IntArray(count) { Int.MAX_VALUE }; val minY = IntArray(count) { Int.MAX_VALUE }
        val maxX = IntArray(count) { -1 }; val maxY = IntArray(count) { -1 }; val area = IntArray(count)
        for (y in 0 until height) for (x in 0 until width) {
            val l = labels[y * width + x]
            if (l == 0) continue
            if (x < minX[l]) minX[l] = x; if (x > maxX[l]) maxX[l] = x
            if (y < minY[l]) minY[l] = y; if (y > maxY[l]) maxY[l] = y
            area[l]++
        }
        val hs = IntArray(count) { if (maxY[it] < 0) 0 else maxY[it] - minY[it] + 1 }
        val ws = IntArray(count) { if (maxX[it] < 0) 0 else maxX[it] - minX[it] + 1 }

        val candidates = (1 until count).filter {
            val fill = area[it].toDouble() / max(1, hs[it] * ws[it])
            hs[it] > CANDIDATE_MIN_HEIGHT_PX && hs[it] < height / CANDIDATE_MAX_HEIGHT_DIVISOR && ws[it] < height / CANDIDATE_MAX_HEIGHT_DIVISOR &&
                area[it] > CANDIDATE_MIN_AREA_PX && fill > CANDIDATE_MIN_FILL && ws[it] < CANDIDATE_MAX_ASPECT * hs[it]
        }.sortedBy { hs[it] }
        var charHeight = DEFAULT_CHARACTER_HEIGHT_PX
        if (candidates.size > MIN_CHARACTER_CANDIDATES) {
            val totalArea = candidates.sumOf { area[it].toLong() }
            var running = 0L
            for (c in candidates) {
                running += area[c]
                if (running * 2 >= totalArea) { charHeight = hs[c].toDouble(); break }
            }
        }
        return Shapes(count, minX, minY, maxX, maxY, area, hs, ws, labels, charHeight, EDGE_MARGIN_SHARE * min(width, height))
    }

    private fun threshold(grey: IntArray, width: Int, height: Int): BooleanArray {
        val block = max(MIN_THRESHOLD_BLOCK_PX, (min(width, height) / THRESHOLD_BLOCKS_PER_SIDE) or 1)
        val half = block / 2
        val integral = LongArray((width + 1) * (height + 1))
        for (y in 0 until height) {
            var rowSum = 0L
            for (x in 0 until width) {
                rowSum += grey[y * width + x]
                integral[(y + 1) * (width + 1) + x + 1] = integral[y * (width + 1) + x + 1] + rowSum
            }
        }
        val ink = BooleanArray(width * height)
        for (y in 0 until height) {
            val y0 = max(0, y - half); val y1 = min(height, y + half + 1)
            for (x in 0 until width) {
                val x0 = max(0, x - half); val x1 = min(width, x + half + 1)
                val sum = integral[y1 * (width + 1) + x1] - integral[y0 * (width + 1) + x1] - integral[y1 * (width + 1) + x0] + integral[y0 * (width + 1) + x0]
                val mean = sum.toDouble() / ((x1 - x0) * (y1 - y0))
                ink[y * width + x] = grey[y * width + x] < mean - THRESHOLD_OFFSET
            }
        }
        return ink
    }

    private fun label(ink: BooleanArray, labels: IntArray, width: Int, height: Int): Int {
        var parent = IntArray(1024)
        var next = 1
        fun find(a: Int): Int {
            var r = a
            while (parent[r] != r) r = parent[r]
            var c = a
            while (parent[c] != r) { val n = parent[c]; parent[c] = r; c = n }
            return r
        }
        fun union(a: Int, b: Int) {
            val ra = find(a); val rb = find(b)
            if (ra != rb) { if (ra < rb) parent[rb] = ra else parent[ra] = rb }
        }
        for (y in 0 until height) for (x in 0 until width) {
            val i = y * width + x
            if (!ink[i]) continue
            var l = 0
            val neighbors = intArrayOf(
                if (x > 0) labels[i - 1] else 0,
                if (y > 0 && x > 0) labels[i - width - 1] else 0,
                if (y > 0) labels[i - width] else 0,
                if (y > 0 && x < width - 1) labels[i - width + 1] else 0,
            )
            for (n in neighbors) if (n != 0) { if (l == 0) l = n else union(l, n) }
            if (l == 0) {
                if (next >= parent.size) parent = parent.copyOf(parent.size * 2)
                parent[next] = next
                l = next++
            }
            labels[i] = l
        }
        val remap = IntArray(next)
        var count = 1
        for (l in 1 until next) { val r = find(l); if (r == l) remap[l] = count++ }
        for (l in 1 until next) remap[l] = remap[find(l)]
        for (i in labels.indices) if (labels[i] != 0) labels[i] = remap[labels[i]]
        return count
    }

    private fun chainGlyphs(
        glyphs: List<Int>, minX: IntArray, minY: IntArray, maxX: IntArray, maxY: IntArray,
        labels: IntArray, width: Int, ch: Double, words: MutableList<Word>,
    ) {
        val n = glyphs.size
        val l = DoubleArray(n) { minX[glyphs[it]].toDouble() }; val r = DoubleArray(n) { maxX[glyphs[it]] + 1.0 }
        val t = DoubleArray(n) { minY[glyphs[it]].toDouble() }; val b = DoubleArray(n) { maxY[glyphs[it]] + 1.0 }
        val h = DoubleArray(n) { b[it] - t[it] }
        val order = (0 until n).sortedBy { l[it] }.toIntArray()
        val sortedL = DoubleArray(n) { l[order[it]] }
        val right = IntArray(n) { -1 }; val gap = DoubleArray(n) { Double.POSITIVE_INFINITY }
        for (i in 0 until n) {
            var k = lowerBound(sortedL, r[i] - NEIGHBOR_BACK_SHARE * h[i])
            val end = lowerBound(sortedL, r[i] + NEIGHBOR_REACH_SHARE * h[i])
            while (k < end) {
                val j = order[k++]
                if (j == i) continue
                val ratio = h[j] / h[i]
                if (ratio <= MIN_NEIGHBOR_HEIGHT_RATIO || ratio >= MAX_NEIGHBOR_HEIGHT_RATIO) continue
                val overlap = min(b[i], b[j]) - max(t[i], t[j])
                if (overlap < MIN_NEIGHBOR_OVERLAP_SHARE * min(h[i], h[j])) continue
                val g = l[j] - r[i]
                if (g < gap[i]) { gap[i] = g; right[i] = j }
            }
        }
        val left = IntArray(n) { -1 }; val leftGap = DoubleArray(n) { Double.POSITIVE_INFINITY }
        for (i in 0 until n) {
            val j = right[i]
            if (j < 0) continue
            if (gap[i] < leftGap[j]) {
                if (left[j] >= 0) right[left[j]] = -1
                left[j] = i; leftGap[j] = gap[i]
            } else right[i] = -1
        }
        val cx = DoubleArray(n) { (l[it] + r[it]) / 2 }; val cy = DoubleArray(n) { (t[it] + b[it]) / 2 }
        for (start in 0 until n) {
            if (left[start] >= 0 || right[start] < 0) continue
            val chain = ArrayList<Int>()
            var c = start
            while (c >= 0 && chain.size < MAX_CHAIN_GLYPHS) { chain.add(c); c = right[c] }
            var k = 0
            while (k < chain.size) {
                val g = chain.subList(k, min(chain.size, k + PIECE_GLYPHS))
                k += PIECE_GLYPHS
                if (g.size < MIN_PIECE_GLYPHS) continue
                val s = consensusSlope(g, cx, t, b, h) ?: continue
                if (abs(s) > MAX_SLOPE) continue
                val boxHeight = BOX_HEIGHT_FACTOR * ReceiptMorph.interpolatedMedian(g.map { h[it] })
                val xm = g.map { cx[it] }.average()
                val ym = ReceiptMorph.interpolatedMedian(g.map { cy[it] - s * (cx[it] - xm) })
                addWord(words, g.minOf { l[it] }, g.maxOf { r[it] }, xm, ym, s, boxHeight)
            }
        }
    }

    private fun consensusSlope(g: List<Int>, cx: DoubleArray, t: DoubleArray, b: DoubleArray, h: DoubleArray): Double? {
        val tolerance = CONSENSUS_TOLERANCE * ReceiptMorph.interpolatedMedian(g.map { h[it] })
        var bestCount = 0
        var bestResidual = Double.MAX_VALUE
        var bestInliers: List<Int> = emptyList()
        var bestEdge = b
        for (edge in arrayOf(b, t)) {
            for (i in g.indices) {
                for (j in i + 1 until g.size) {
                    val dx = cx[g[j]] - cx[g[i]]
                    if (abs(dx) < 1) continue
                    val slope = (edge[g[j]] - edge[g[i]]) / dx
                    val inliers = g.filter { abs(edge[it] - (edge[g[i]] + slope * (cx[it] - cx[g[i]]))) < tolerance }
                    val residual = inliers.sumOf { abs(edge[it] - (edge[g[i]] + slope * (cx[it] - cx[g[i]]))) }
                    if (inliers.size > bestCount || (inliers.size == bestCount && residual < bestResidual)) {
                        bestCount = inliers.size; bestResidual = residual; bestInliers = inliers; bestEdge = edge
                    }
                }
            }
        }
        if (bestCount < MIN_PIECE_GLYPHS || bestCount < MIN_CONSENSUS_SHARE * g.size) return null
        val xs = bestInliers.map { cx[it] }; val ys = bestInliers.map { bestEdge[it] }
        val mx = xs.average(); val my = ys.average()
        var sxx = 0.0; var sxy = 0.0
        for (k in xs.indices) { sxx += (xs[k] - mx) * (xs[k] - mx); sxy += (xs[k] - mx) * (ys[k] - my) }
        return if (sxx > 0) sxy / sxx else null
    }

    private fun chainDots(
        count: Int, hs: IntArray, ws: IntArray, minX: IntArray, minY: IntArray, maxX: IntArray, maxY: IntArray,
        width: Int, ch: Double, margin: Double, words: MutableList<Word>,
    ) {
        val marks = (1 until count).filter {
            hs[it] > DOT_MIN_HEIGHT_SHARE * ch && hs[it] < DOT_MAX_HEIGHT_SHARE * ch && ws[it] < DOT_MAX_WIDTH_SHARE * ch && ws[it] > DOT_MIN_ASPECT * hs[it] &&
                minX[it] > margin && maxX[it] + 1 < width - margin
        }.sortedBy { minX[it] + ws[it] / 2.0 }
        val n = marks.size
        val dx = DoubleArray(n) { minX[marks[it]] + ws[marks[it]] / 2.0 }
        val dy = DoubleArray(n) { minY[marks[it]] + hs[marks[it]] / 2.0 }
        val next = IntArray(n) { -1 }
        for (a in 0 until n) {
            var k = lowerBound(dx, dx[a] + DOT_MIN_GAP_SHARE * ch)
            val end = lowerBound(dx, dx[a] + DOT_MAX_GAP_SHARE * ch)
            var best = -1
            while (k < end) {
                if (abs(dy[k] - dy[a]) < DOT_MAX_DRIFT_SHARE * ch && (best < 0 || dx[k] < dx[best])) best = k
                k++
            }
            next[a] = best
        }
        val hasPrevious = BooleanArray(n)
        for (a in 0 until n) if (next[a] >= 0) hasPrevious[next[a]] = true
        for (start in 0 until n) {
            if (hasPrevious[start] || next[start] < 0) continue
            val chain = ArrayList<Int>()
            var c = start
            while (c >= 0 && chain.size < MAX_CHAIN_DOTS) { chain.add(c); c = next[c] }
            if (chain.size < MIN_DOTS) continue
            val gaps = (1 until chain.size).map { dx[chain[it]] - dx[chain[it - 1]] }
            val typicalGap = ReceiptMorph.interpolatedMedian(gaps)
            if (gaps.count { abs(it - typicalGap) < DOT_GAP_TOLERANCE * typicalGap } < MIN_EVEN_GAP_SHARE * gaps.size) continue
            var k = 0
            while (k < chain.size) {
                val g = chain.subList(k, min(chain.size, k + DOT_PIECE))
                k += DOT_PIECE
                if (g.size < MIN_DOT_PIECE) continue
                val s = theilSen(g.map { dx[it] }, g.map { dy[it] }) ?: continue
                if (abs(s) > MAX_SLOPE) continue
                val xm = g.map { dx[it] }.average()
                val ym = ReceiptMorph.interpolatedMedian(g.map { dy[it] - s * (dx[it] - xm) })
                if (ReceiptMorph.interpolatedMedian(g.map { abs(dy[it] - (ym + s * (dx[it] - xm))) }) > DOT_MAX_SPREAD_SHARE * ch) continue
                addWord(words, g.minOf { dx[it] }, g.maxOf { dx[it] }, xm, ym, s, BOX_HEIGHT_FACTOR * ch)
            }
        }
    }

    private fun addWord(words: MutableList<Word>, x0: Double, x1: Double, xm: Double, ym: Double, slope: Double, boxHeight: Double) {
        val length = hypot(x1 - x0, slope * (x1 - x0))
        if (length < MIN_WORD_LENGTH_SHARE * boxHeight || x1 - x0 < 1) return
        val centerX = (x0 + x1) / 2
        words.add(Word(centerX, ym + slope * (centerX - xm), slope, length / boxHeight, boxHeight))
    }

    private fun fit(detection: Detection, width: Int, height: Int): Shift {
        val lh = detection.lineHeight
        val step = max(MIN_FIELD_STEP_PX, (lh / 2).toInt())
        val gridWidth = width / step + 2; val gridHeight = height / step + 2
        val num = DoubleArray(gridWidth * gridHeight); val den = DoubleArray(gridWidth * gridHeight) { PRIOR }
        val sx = ACROSS_SHARE * width; val sy = DOWN_LINES * lh
        val across = DoubleArray(gridWidth)
        for (word in detection.words) {
            for (gx in 0 until gridWidth) {
                val dxs = (gx * step - word.x) / sx
                across[gx] = word.weight * exp(-dxs * dxs / 2)
            }
            val rowFrom = max(0, floor((word.y - GAUSSIAN_REACH_SIGMAS * sy) / step).toInt()); val rowTo = min(gridHeight - 1, ((word.y + GAUSSIAN_REACH_SIGMAS * sy) / step).toInt() + 1)
            for (gy in rowFrom..rowTo) {
                val dy = (gy * step - word.y) / sy
                val down = exp(-dy * dy / 2)
                val row = gy * gridWidth
                for (gx in 0 until gridWidth) {
                    val k = across[gx] * down
                    num[row + gx] += k * word.slope; den[row + gx] += k
                }
            }
        }
        val center = ((width / 2.0) / step).roundToInt().coerceIn(0, gridWidth - 1)
        val grid = DoubleArray(gridWidth * gridHeight)
        val limit = MAX_SHIFT_LINES * lh
        for (gy in 0 until gridHeight) {
            val row = gy * gridWidth
            for (gx in center + 1 until gridWidth) {
                grid[row + gx] = grid[row + gx - 1] + (num[row + gx - 1] / den[row + gx - 1] + num[row + gx] / den[row + gx]) / 2 * step
            }
            for (gx in center - 1 downTo 0) {
                grid[row + gx] = grid[row + gx + 1] - (num[row + gx + 1] / den[row + gx + 1] + num[row + gx] / den[row + gx]) / 2 * step
            }
            for (gx in 0 until gridWidth) grid[row + gx] = grid[row + gx].coerceIn(-limit, limit)
        }
        val values = FloatArray(width * height)
        for (y in 0 until height) {
            val fy = y.toDouble() / step; val y0 = fy.toInt(); val ty = fy - y0
            for (x in 0 until width) {
                val fx = x.toDouble() / step; val x0 = fx.toInt(); val tx = fx - x0
                val a = grid[y0 * gridWidth + x0]; val b = grid[y0 * gridWidth + x0 + 1]
                val c = grid[(y0 + 1) * gridWidth + x0]; val d = grid[(y0 + 1) * gridWidth + x0 + 1]
                values[y * width + x] = ((a * (1 - tx) + b * tx) * (1 - ty) + (c * (1 - tx) + d * tx) * ty).toFloat()
            }
        }
        return Shift(values, width, height)
    }

    private fun compose(first: Shift, second: Shift, limit: Double): Shift {
        val values = FloatArray(first.values.size)
        for (y in 0 until first.height) for (x in 0 until first.width) {
            val s2 = second.values[y * first.width + x]
            values[y * first.width + x] = (s2 + first.at(x.toDouble(), y + s2.toDouble())).coerceIn(-limit, limit).toFloat()
        }
        return Shift(values, first.width, first.height)
    }

    private fun remap(grey: IntArray, width: Int, height: Int, shift: Shift): IntArray {
        val out = IntArray(grey.size)
        ReceiptLighting.forEachRowBand(height) { firstRow, endRow ->
            for (y in firstRow until endRow) for (x in 0 until width) {
                val sy = (y + shift.values[y * width + x]).coerceIn(0f, (height - 1).toFloat())
                val y0 = sy.toInt(); val y1 = min(y0 + 1, height - 1); val f = sy - y0
                out[y * width + x] = (grey[y0 * width + x] * (1 - f) + grey[y1 * width + x] * f).roundToInt()
            }
            0
        }
        return out
    }

    private fun resample(source: Bitmap, shift: Shift, scale: Double): Bitmap {
        val width = source.width; val height = source.height
        val pixels = ReceiptWarp.readPixels(source)
        val output = Bitmap.createBitmap(width, height, Bitmap.Config.ARGB_8888)
        val fieldWidth = shift.width; val fieldHeight = shift.height
        val leftColumn = IntArray(width); val rightColumn = IntArray(width); val acrossShare = FloatArray(width)
        for (x in 0 until width) {
            val fx = (x * scale).coerceIn(0.0, (fieldWidth - 1).toDouble())
            leftColumn[x] = fx.toInt(); rightColumn[x] = min(leftColumn[x] + 1, fieldWidth - 1); acrossShare[x] = (fx - leftColumn[x]).toFloat()
        }
        val maxRow = (height - 1).toFloat()
        ReceiptLighting.forEachRowBand(height) { firstRow, endRow ->
            val fieldRow = FloatArray(fieldWidth)
            val outRow = IntArray(width)
            for (y in firstRow until endRow) {
                val fy = (y * scale).coerceIn(0.0, (fieldHeight - 1).toDouble())
                val top = fy.toInt() * fieldWidth; val bottom = min(fy.toInt() + 1, fieldHeight - 1) * fieldWidth
                val down = (fy - fy.toInt()).toFloat()
                for (gx in 0 until fieldWidth) fieldRow[gx] = shift.values[top + gx] + (shift.values[bottom + gx] - shift.values[top + gx]) * down
                for (x in 0 until width) {
                    val left = fieldRow[leftColumn[x]]
                    val d = (left + (fieldRow[rightColumn[x]] - left) * acrossShare[x]) / scale.toFloat()
                    val sy = (y + d).coerceIn(0f, maxRow)
                    val y0 = sy.toInt(); val y1 = min(y0 + 1, height - 1)
                    val f = ((sy - y0) * 256).toInt(); val g = 256 - f
                    val p0 = pixels[y0 * width + x]; val p1 = pixels[y1 * width + x]
                    val red = ((p0 shr 16 and 0xFF) * g + (p1 shr 16 and 0xFF) * f + 128) shr 8
                    val green = ((p0 shr 8 and 0xFF) * g + (p1 shr 8 and 0xFF) * f + 128) shr 8
                    val blue = ((p0 and 0xFF) * g + (p1 and 0xFF) * f + 128) shr 8
                    outRow[x] = (0xFF shl 24) or (red shl 16) or (green shl 8) or blue
                }
                synchronized(output) { output.setPixels(outRow, 0, width, 0, y, width, 1) }
            }
            0
        }
        return output
    }

    private fun theilSen(xs: List<Double>, ys: List<Double>): Double? {
        val slopes = ArrayList<Double>()
        for (i in xs.indices) for (j in i + 1 until xs.size) {
            val dx = xs[j] - xs[i]
            if (dx > 0) slopes.add((ys[j] - ys[i]) / dx) else if (dx < 0) slopes.add((ys[i] - ys[j]) / -dx)
        }
        return if (slopes.isEmpty()) null else ReceiptMorph.interpolatedMedian(slopes)
    }

    private fun lowerBound(sorted: DoubleArray, value: Double): Int {
        var lo = 0; var hi = sorted.size
        while (lo < hi) { val mid = (lo + hi) ushr 1; if (sorted[mid] < value) lo = mid + 1 else hi = mid }
        return lo
    }

    private fun fmt(value: Double) = String.format("%.2f", value)
}
