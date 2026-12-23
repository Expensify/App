package com.margelo.nitro.utils

import kotlin.math.max
import kotlin.math.min

object ReceiptMorph {
    const val LUMA_RED = 0.299
    const val LUMA_GREEN = 0.587
    const val LUMA_BLUE = 0.114

    fun luma(pixel: Int): Int = ((pixel shr 16 and 0xFF) * 77 + (pixel shr 8 and 0xFF) * 150 + (pixel and 0xFF) * 29) shr 8

    fun extreme(source: IntArray, width: Int, height: Int, radius: Int, isHorizontal: Boolean, isMax: Boolean): IntArray {
        val output = IntArray(source.size)
        val lineCount = if (isHorizontal) height else width
        val length = if (isHorizontal) width else height
        val stride = if (isHorizontal) 1 else width
        val window = 2 * radius + 1
        val padded = length + 2 * radius
        ReceiptLighting.forEachRowBand(lineCount) { firstLine, endLine ->
            val values = IntArray(padded)
            val fromLeft = IntArray(padded)
            val fromRight = IntArray(padded)
            for (line in firstLine until endLine) {
                val start = if (isHorizontal) line * width else line
                for (i in 0 until padded) {
                    values[i] = source[start + (i - radius).coerceIn(0, length - 1) * stride]
                }
                for (i in 0 until padded) {
                    fromLeft[i] = if (i % window == 0) values[i] else if (isMax) max(fromLeft[i - 1], values[i]) else min(fromLeft[i - 1], values[i])
                }
                for (i in padded - 1 downTo 0) {
                    fromRight[i] = if (i == padded - 1 || (i + 1) % window == 0) values[i] else if (isMax) max(fromRight[i + 1], values[i]) else min(fromRight[i + 1], values[i])
                }
                for (k in 0 until length) {
                    val a = fromRight[k]
                    val b = fromLeft[k + 2 * radius]
                    output[start + k * stride] = if (isMax) max(a, b) else min(a, b)
                }
            }
            0
        }
        return output
    }

    fun median(values: List<Double>): Double = if (values.isEmpty()) 0.0 else values.sorted()[values.size / 2]

    fun median(values: FloatArray): Float {
        if (values.isEmpty()) return 0f
        values.sort()
        return values[values.size / 2]
    }

    fun percentile(sorted: List<Double>, share: Double): Double {
        if (sorted.isEmpty()) return 0.0
        val position = share * (sorted.size - 1)
        val low = position.toInt(); val high = min(low + 1, sorted.size - 1)
        return sorted[low] + (sorted[high] - sorted[low]) * (position - low)
    }

    fun percentile(sorted: FloatArray, share: Double): Double {
        if (sorted.isEmpty()) return 0.0
        val position = share * (sorted.size - 1)
        val low = position.toInt(); val high = min(low + 1, sorted.size - 1)
        return sorted[low].toDouble() + (sorted[high].toDouble() - sorted[low].toDouble()) * (position - low)
    }

    fun interpolatedMedian(values: List<Double>): Double = percentile(values.sorted(), 0.5)

    fun box2D(source: IntArray, width: Int, height: Int, radius: Int): IntArray {
        val window = 2 * radius + 1
        val across = IntArray(source.size)
        for (y in 0 until height) {
            var sum = 0
            for (i in -radius..radius) {
                sum += source[y * width + i.coerceIn(0, width - 1)]
            }
            for (x in 0 until width) {
                across[y * width + x] = sum / window
                sum += source[y * width + min(width - 1, x + radius + 1)] - source[y * width + max(0, x - radius)]
            }
        }
        val output = IntArray(source.size)
        for (x in 0 until width) {
            var sum = 0
            for (i in -radius..radius) {
                sum += across[i.coerceIn(0, height - 1) * width + x]
            }
            for (y in 0 until height) {
                output[y * width + x] = sum / window
                sum += across[min(height - 1, y + radius + 1) * width + x] - across[max(0, y - radius) * width + x]
            }
        }
        return output
    }

    fun boxFloat(source: FloatArray, width: Int, height: Int, radius: Int): FloatArray {
        val window = (2 * radius + 1).toFloat()
        val across = FloatArray(source.size)
        for (y in 0 until height) {
            var sum = 0f
            for (i in -radius..radius) {
                sum += source[y * width + i.coerceIn(0, width - 1)]
            }
            for (x in 0 until width) {
                across[y * width + x] = sum / window
                sum += source[y * width + min(width - 1, x + radius + 1)] - source[y * width + max(0, x - radius)]
            }
        }
        val output = FloatArray(source.size)
        for (x in 0 until width) {
            var sum = 0f
            for (i in -radius..radius) {
                sum += across[i.coerceIn(0, height - 1) * width + x]
            }
            for (y in 0 until height) {
                output[y * width + x] = sum / window
                sum += across[min(height - 1, y + radius + 1) * width + x] - across[max(0, y - radius) * width + x]
            }
        }
        return output
    }

    fun boxMean(values: IntArray, width: Int, height: Int, radius: Int): FloatArray {
        val across = FloatArray(values.size)
        val sums = LongArray(max(width, height) + 1)
        for (y in 0 until height) {
            for (x in 0 until width) {
                sums[x + 1] = sums[x] + values[y * width + x]
            }
            for (x in 0 until width) {
                val first = max(0, x - radius)
                val end = min(width, x + radius + 1)
                across[y * width + x] = (sums[end] - sums[first]).toFloat() / (end - first)
            }
        }
        val result = FloatArray(values.size)
        val columnSums = DoubleArray(height + 1)
        for (x in 0 until width) {
            for (y in 0 until height) {
                columnSums[y + 1] = columnSums[y] + across[y * width + x]
            }
            for (y in 0 until height) {
                val first = max(0, y - radius)
                val end = min(height, y + radius + 1)
                result[y * width + x] = ((columnSums[end] - columnSums[first]) / (end - first)).toFloat()
            }
        }
        return result
    }
}
