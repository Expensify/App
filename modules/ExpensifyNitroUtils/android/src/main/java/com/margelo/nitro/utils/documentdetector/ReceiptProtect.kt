package com.margelo.nitro.utils

import kotlin.math.ceil
import kotlin.math.floor
import kotlin.math.max
import kotlin.math.min
import kotlin.math.roundToInt

object ReceiptProtect {
    class Options private constructor(
        val darkZone: Boolean,
        val bigBoxes: Boolean,
        val structured: Boolean,
        val faintGlyphs: Boolean,
        val structuredTransitions: Double,
    ) {
        companion object {
            val SMUDGE = Options(darkZone = true, bigBoxes = true, structured = true, faintGlyphs = true, structuredTransitions = STRUCTURED_TRANSITIONS)

            fun fingerMarks(structuredTransitions: Double) =
                Options(darkZone = false, bigBoxes = false, structured = true, faintGlyphs = false, structuredTransitions = structuredTransitions)
        }
    }

    const val BLACK_LEVEL = 110
    const val PAPER_LEVEL = 250

    const val JOIN_CHARS = 0.06

    const val SPECK_CHARS = 0.25

    const val WORD_PAD_X_CHARS = 0.3
    const val WORD_PAD_Y_CHARS = 0.2

    const val DARK_ZONE_X_CHARS = 1.0
    const val DARK_ZONE_Y_CHARS = 1.0

    const val BIG_BOX_CHARS = 8.0

    const val STRUCTURED_TRANSITIONS = 3.0
    const val STRUCTURED_MIN_CHARS = 1.0

    const val RULE_HEIGHT_CHARS = 0.5
    const val RULE_WIDTH_CHARS = 3.0

    const val DASH_HEIGHT_CHARS = 0.5
    const val DASH_ROW_CHARS = 0.5
    const val DASH_MIN_COUNT = 6
    const val DASH_SPAN_CHARS = 5.0

    const val WAVY_MIN_CHARS = 8.0
    const val WAVY_RATIO = 8.0
    const val WAVY_THICKNESS_CHARS = 0.7

    const val GLYPH_MIN_CHARS = 0.3
    const val GLYPH_MAX_CHARS = 1.5
    const val GLYPH_RUNS_PER_CHAR = 1.0
    const val GLYPH_PAD_X_CHARS = 1.0

    const val GLYPH_PAPER_LEVEL = 210

    class Marks {
        var size = 1
        var minX = IntArray(64)
        var maxX = IntArray(64)
        var minY = IntArray(64)
        var maxY = IntArray(64)
        var count = IntArray(64)

        var runs = IntArray(64)
        var rows = IntArray(64)

        var runCount = 0
        var runY = IntArray(1024)
        var runX0 = IntArray(1024)
        var runX1 = IntArray(1024)
        var runMark = IntArray(1024)

        fun addRun(y: Int, x0: Int, x1: Int) {
            if (runCount == runY.size) {
                val grown = runCount * 2
                runY = runY.copyOf(grown); runX0 = runX0.copyOf(grown); runX1 = runX1.copyOf(grown); runMark = runMark.copyOf(grown)
            }
            runY[runCount] = y
            runX0[runCount] = x0
            runX1[runCount] = x1
            runCount++
        }

        fun add(x0: Int, x1: Int, y0: Int, y1: Int, members: Int, markRuns: Int, markRows: Int) {
            if (size == count.size) {
                val grown = size * 2
                minX = minX.copyOf(grown); maxX = maxX.copyOf(grown); minY = minY.copyOf(grown); maxY = maxY.copyOf(grown)
                count = count.copyOf(grown); runs = runs.copyOf(grown); rows = rows.copyOf(grown)
            }
            minX[size] = if (members > 0) x0 else 0
            maxX[size] = if (members > 0) x1 else -1
            minY[size] = if (members > 0) y0 else 0
            maxY[size] = if (members > 0) y1 else -1
            count[size] = members
            runs[size] = markRuns
            rows[size] = markRows
            size++
        }
    }

    fun build(grey: ByteArray, width: Int, height: Int, text: TextMap, options: Options): ByteArray {
        val count = width * height
        val protect = ByteArray(count)
        val ch = text.characterHeight
        if (ch <= 0 || count == 0) return protect
        fillWords(protect, width, height, text)
        val joinRadius = max(1, (JOIN_CHARS * ch).roundToInt())

        if (options.darkZone || options.bigBoxes || options.structured) protectDarkMarks(grey, protect, width, height, ch, joinRadius, options)
        if (options.faintGlyphs) protectDarkerFaintGlyphs(grey, protect, width, height, ch, joinRadius)

        val faint = ByteArray(count) {
            val value = grey[it].toInt() and 0xFF
            if (value >= BLACK_LEVEL && value < PAPER_LEVEL) 1 else 0
        }
        val joined = dilate(dilate(faint, width, height, joinRadius, isHorizontal = true), width, height, joinRadius, isHorizontal = false)
        val marks = measureMarks(joined, faint, width, height)
        val isKept = ByteArray(marks.size)
        val flatMiddles = ArrayList<Double>()
        val flatMarks = ArrayList<Int>()
        for (k in 1 until marks.size) {
            if (marks.count[k] <= 0) continue
            val markWidth = (marks.maxX[k] - marks.minX[k] + 1).toDouble()
            val markHeight = (marks.maxY[k] - marks.minY[k] + 1).toDouble()
            if (markHeight <= RULE_HEIGHT_CHARS * ch && markWidth >= RULE_WIDTH_CHARS * ch) isKept[k] = 1
            if (markWidth >= WAVY_MIN_CHARS * ch && markWidth > WAVY_RATIO * markHeight && marks.count[k].toDouble() / markWidth <= WAVY_THICKNESS_CHARS * ch) {
                isKept[k] = 1
            }
            if (markHeight <= DASH_HEIGHT_CHARS * ch && markWidth >= markHeight) {
                flatMiddles.add((marks.minY[k] + marks.maxY[k]).toDouble() / 2)
                flatMarks.add(k)
            }
            if (options.faintGlyphs && isGlyph(marks, k, ch)) fillGlyphBox(protect, marks, k, width, ch)
        }
        val order = flatMiddles.indices.sortedBy { flatMiddles[it] }
        val middle = DoubleArray(order.size) { flatMiddles[order[it]] }
        val flat = IntArray(order.size) { flatMarks[order[it]] }
        val rowReach = DASH_ROW_CHARS * ch
        val span = DASH_SPAN_CHARS * ch
        var first = 0
        var last = 0
        for (a in flat.indices) {
            while (middle[a] - middle[first] > rowReach) first++
            if (last < a) last = a
            while (last + 1 < flat.size && middle[last + 1] - middle[a] <= rowReach) last++
            if (last - first + 1 < DASH_MIN_COUNT) continue
            var left = Int.MAX_VALUE
            var right = Int.MIN_VALUE
            for (b in first..last) {
                left = min(left, marks.minX[flat[b]])
                right = max(right, marks.maxX[flat[b]])
                if ((right - left).toDouble() >= span) {
                    isKept[flat[a]] = 1
                    break
                }
            }
        }
        paintMarks(marks, faint, isKept, protect, width)
        return protect
    }

    private fun protectDarkMarks(grey: ByteArray, protect: ByteArray, width: Int, height: Int, ch: Double, joinRadius: Int, options: Options) {
        val count = width * height
        val dark = ByteArray(count) { if ((grey[it].toInt() and 0xFF) < BLACK_LEVEL) 1 else 0 }
        val joined = dilate(dilate(dark, width, height, joinRadius, isHorizontal = true), width, height, joinRadius, isHorizontal = false)
        val marks = measureMarks(joined, dark, width, height)
        val isPrint = ByteArray(marks.size)
        for (k in 1 until marks.size) {
            if (marks.count[k] <= 0) continue
            val markWidth = (marks.maxX[k] - marks.minX[k] + 1).toDouble()
            val markHeight = (marks.maxY[k] - marks.minY[k] + 1).toDouble()
            if (markWidth < SPECK_CHARS * ch && markHeight < SPECK_CHARS * ch) continue
            isPrint[k] = 1
            val isBig = options.bigBoxes && markWidth > BIG_BOX_CHARS * ch && markHeight > BIG_BOX_CHARS * ch
            var isStructured = false
            if (options.structured && markWidth >= STRUCTURED_MIN_CHARS * ch && markHeight >= STRUCTURED_MIN_CHARS * ch) {
                val transitionsPerRow = 2 * marks.runs[k].toDouble() / marks.rows[k].toDouble()
                isStructured = transitionsPerRow * ch / markWidth > options.structuredTransitions
            }
            if (isBig || isStructured) fillBox(protect, width, marks.minX[k], marks.maxX[k], marks.minY[k], marks.maxY[k])
        }
        if (options.darkZone) {
            val seed = ByteArray(count)
            paintMarks(marks, dark, isPrint, seed, width)
            val zoneX = max(1, (DARK_ZONE_X_CHARS * ch).roundToInt())
            val zoneY = max(1, (DARK_ZONE_Y_CHARS * ch).roundToInt())
            val zone = dilate(dilate(seed, width, height, zoneX, isHorizontal = true), width, height, zoneY, isHorizontal = false)
            for (i in 0 until count) {
                if (zone[i].toInt() != 0) protect[i] = 1
            }
        }
    }

    private fun protectDarkerFaintGlyphs(grey: ByteArray, protect: ByteArray, width: Int, height: Int, ch: Double, joinRadius: Int) {
        val darkerFaint = ByteArray(width * height) {
            val value = grey[it].toInt() and 0xFF
            if (value >= BLACK_LEVEL && value < GLYPH_PAPER_LEVEL) 1 else 0
        }
        val joined = dilate(dilate(darkerFaint, width, height, joinRadius, isHorizontal = true), width, height, joinRadius, isHorizontal = false)
        val marks = measureMarks(joined, darkerFaint, width, height)
        for (k in 1 until marks.size) {
            if (marks.count[k] > 0 && isGlyph(marks, k, ch)) fillGlyphBox(protect, marks, k, width, ch)
        }
    }

    private fun isGlyph(marks: Marks, k: Int, ch: Double): Boolean {
        val markWidth = (marks.maxX[k] - marks.minX[k] + 1).toDouble()
        val markHeight = (marks.maxY[k] - marks.minY[k] + 1).toDouble()
        return markHeight >= GLYPH_MIN_CHARS * ch && markHeight <= GLYPH_MAX_CHARS * ch && marks.runs[k].toDouble() / marks.rows[k].toDouble() >= GLYPH_RUNS_PER_CHAR * markWidth / ch
    }

    private fun fillGlyphBox(protect: ByteArray, marks: Marks, k: Int, width: Int, ch: Double) {
        val padX = (GLYPH_PAD_X_CHARS * ch).roundToInt()
        fillBox(protect, width, max(0, marks.minX[k] - padX), min(width - 1, marks.maxX[k] + padX), marks.minY[k], marks.maxY[k])
    }

    fun fillWords(mask: ByteArray, width: Int, height: Int, text: TextMap) {
        val ch = text.characterHeight
        val padX = WORD_PAD_X_CHARS * ch
        val padY = WORD_PAD_Y_CHARS * ch
        for (line in text.lines) {
            for (word in line.words) {
                val c = word.corners
                val x0 = max(0.0, floor(min(min(c[0], c[2]), min(c[4], c[6])) - padX)).toInt()
                val x1 = min((width - 1).toDouble(), ceil(max(max(c[0], c[2]), max(c[4], c[6])) + padX)).toInt()
                val y0 = max(0.0, floor(min(min(c[1], c[3]), min(c[5], c[7])) - padY)).toInt()
                val y1 = min((height - 1).toDouble(), ceil(max(max(c[1], c[3]), max(c[5], c[7])) + padY)).toInt()
                fillBox(mask, width, x0, x1, y0, y1)
            }
        }
    }

    private fun fillBox(mask: ByteArray, width: Int, x0: Int, x1: Int, y0: Int, y1: Int) {
        if (x0 > x1 || y0 > y1) return
        for (y in y0..y1) {
            val row = y * width
            for (x in x0..x1) mask[row + x] = 1
        }
    }

    class FloodQueue {
        private var items = IntArray(4096)
        private var head = 0
        var size = 0
            private set

        fun push(value: Int) {
            if (size == items.size) {
                items = IntArray(size * 2).also { grown -> for (k in 0 until size) grown[k] = items[(head + k) % size] }
                head = 0
            }
            items[(head + size) % items.size] = value
            size++
        }

        fun pop(): Int {
            val value = items[head]
            head = (head + 1) % items.size
            size--
            return value
        }
    }

    fun measureMarks(joined: ByteArray, member: ByteArray, width: Int, height: Int): Marks {
        val marks = Marks()
        var parent = IntArray(1024)
        fun root(run: Int): Int {
            var current = run
            while (parent[current] != current) {
                parent[current] = parent[parent[current]]
                current = parent[current]
            }
            return current
        }
        var aboveFirst = 0
        var aboveEnd = 0
        for (y in 0 until height) {
            val row = y * width
            val rowFirst = marks.runCount
            var above = aboveFirst
            var x = 0
            while (x < width) {
                if (joined[row + x].toInt() == 0) {
                    x++
                    continue
                }
                val x0 = x
                while (x < width && joined[row + x].toInt() != 0) x++
                val run = marks.runCount
                marks.addRun(y, x0, x - 1)
                if (run == parent.size) parent = parent.copyOf(run * 2)
                parent[run] = run
                while (above < aboveEnd && marks.runX1[above] < x0 - 1) above++
                var touching = above
                while (touching < aboveEnd && marks.runX0[touching] <= x) {
                    val first = root(touching)
                    val second = root(run)
                    if (first != second) parent[max(first, second)] = min(first, second)
                    touching++
                }
            }
            aboveFirst = rowFirst
            aboveEnd = marks.runCount
        }
        var lastRowOf = IntArray(64)
        for (run in 0 until marks.runCount) {
            val first = root(run)
            if (first == run) {
                marks.add(0, -1, 0, -1, 0, 0, 0)
                marks.minX[marks.size - 1] = Int.MAX_VALUE
                marks.minY[marks.size - 1] = Int.MAX_VALUE
                if (marks.size > lastRowOf.size) lastRowOf = lastRowOf.copyOf(lastRowOf.size * 2)
                lastRowOf[marks.size - 1] = -1
                marks.runMark[run] = marks.size - 1
            } else {
                marks.runMark[run] = marks.runMark[first]
            }
            val mark = marks.runMark[run]
            val y = marks.runY[run]
            val row = y * width
            for (x in marks.runX0[run]..marks.runX1[run]) {
                if (member[row + x].toInt() == 0) continue
                marks.count[mark]++
                if (x < marks.minX[mark]) marks.minX[mark] = x
                if (x > marks.maxX[mark]) marks.maxX[mark] = x
                if (y < marks.minY[mark]) marks.minY[mark] = y
                if (y > marks.maxY[mark]) marks.maxY[mark] = y
                if (x == 0 || member[row + x - 1].toInt() == 0) marks.runs[mark]++
                if (lastRowOf[mark] != y) {
                    lastRowOf[mark] = y
                    marks.rows[mark]++
                }
            }
        }
        for (mark in 1 until marks.size) {
            if (marks.count[mark] == 0) {
                marks.minX[mark] = 0
                marks.minY[mark] = 0
            }
        }
        return marks
    }

    fun paintMarks(marks: Marks, member: ByteArray, isKept: ByteArray, target: ByteArray, width: Int) {
        for (run in 0 until marks.runCount) {
            if (isKept[marks.runMark[run]].toInt() == 0) continue
            val row = marks.runY[run] * width
            for (x in marks.runX0[run]..marks.runX1[run]) {
                if (member[row + x].toInt() != 0) target[row + x] = 1
            }
        }
    }

    fun dilate(source: ByteArray, width: Int, height: Int, radius: Int, isHorizontal: Boolean): ByteArray {
        val output = ByteArray(source.size)
        val lineCount = if (isHorizontal) height else width
        val length = if (isHorizontal) width else height
        val stride = if (isHorizontal) 1 else width
        ReceiptLighting.forEachRowBand(lineCount) { firstLine, endLine ->
            val setBefore = IntArray(length + 1)
            for (line in firstLine until endLine) {
                val start = if (isHorizontal) line * width else line
                for (k in 0 until length) setBefore[k + 1] = setBefore[k] + source[start + k * stride]
                for (k in 0 until length) {
                    if (setBefore[min(length - 1, k + radius) + 1] - setBefore[max(0, k - radius)] > 0) output[start + k * stride] = 1
                }
            }
            0
        }
        return output
    }
}
