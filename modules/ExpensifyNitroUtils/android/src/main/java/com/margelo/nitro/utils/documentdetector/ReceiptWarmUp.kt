package com.margelo.nitro.utils

import android.graphics.Bitmap
import android.os.Process
import android.os.SystemClock
import android.util.Log
import java.util.concurrent.atomic.AtomicBoolean
import kotlin.random.Random

object ReceiptWarmUp {
    private const val TAG = "ReceiptWarmUp"

    const val WIDTH = 640
    const val HEIGHT = 1000

    private const val TABLE_BAND = 70
    private const val LINE_HEIGHT = 28
    private const val MARGIN = 100

    private val hasStarted = AtomicBoolean(false)

    fun start(onFinished: () -> Unit) {
        if (!hasStarted.compareAndSet(false, true)) {
            return
        }
        Thread({
            Process.setThreadPriority(Process.THREAD_PRIORITY_BACKGROUND)
            try {
                run()
            } catch (error: Throwable) {
                Log.w(TAG, "failed: ${error.message}")
            } finally {
                onFinished()
            }
        }, TAG).start()
    }

    private fun run() {
        val startedAt = SystemClock.elapsedRealtime()
        val crop = makeReceipt()
        val lit = ReceiptCleanUp.lightAndClearTable(crop) ?: throw IllegalStateException("the lighting failed, see the log")
        ReceiptTones.enhance(lit).recycle()
        lit.recycle()
        ReceiptText.find(crop)
        crop.recycle()
        Log.i(TAG, "warmed up the enhancement in ${SystemClock.elapsedRealtime() - startedAt}ms")
    }

    private fun makeReceipt(): Bitmap {
        val random = Random(1)
        val pixels = IntArray(WIDTH * HEIGHT)
        for (y in 0 until HEIGHT) {
            for (x in 0 until WIDTH) {
                val isTable = y < TABLE_BAND || x >= WIDTH - TABLE_BAND
                val noise = random.nextInt(-6, 7)
                pixels[y * WIDTH + x] = if (isTable) {
                    val grain = if ((x + 2 * y) % 23 < 4) -25 else 0
                    rgb(170 + grain + noise, 118 + grain + noise, 70 + grain + noise)
                } else {
                    val shadow = if (x < WIDTH / 3) (WIDTH / 3 - x) / 6 else 0
                    val isPrint = y > MARGIN && (y / LINE_HEIGHT) % 2 == 0 && (y % LINE_HEIGHT) in 4..20 &&
                        x in MARGIN until WIDTH - MARGIN && (x / 9) % 3 != 2 && random.nextInt(10) < 6
                    if (isPrint) rgb(40 + noise, 42 + noise, 50 + noise) else rgb(200 - shadow + noise, 205 - shadow + noise, 215 - shadow + noise)
                }
            }
        }
        val bitmap = Bitmap.createBitmap(WIDTH, HEIGHT, Bitmap.Config.ARGB_8888)
        bitmap.setPixels(pixels, 0, WIDTH, 0, 0, WIDTH, HEIGHT)
        return bitmap
    }

    private fun rgb(red: Int, green: Int, blue: Int): Int =
        (0xFF shl 24) or (red.coerceIn(0, 255) shl 16) or (green.coerceIn(0, 255) shl 8) or blue.coerceIn(0, 255)
}
