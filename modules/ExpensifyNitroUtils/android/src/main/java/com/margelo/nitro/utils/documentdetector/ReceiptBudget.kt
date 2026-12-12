package com.margelo.nitro.utils

import android.os.SystemClock

class ReceiptBudget(private val deadlineAt: Long) {
    fun fits(costMs: Long): Boolean = SystemClock.elapsedRealtime() + costMs + RESERVE_MS <= deadlineAt

    fun fitsBeforeTones(costMs: Long): Boolean = SystemClock.elapsedRealtime() + costMs + TONES_RESERVE_MS <= deadlineAt

    val remainingMs: Long
        get() = deadlineAt - SystemClock.elapsedRealtime()

    fun fitsAfterTones(costMs: Long): Boolean = SystemClock.elapsedRealtime() + costMs <= deadlineAt

    companion object {
        const val RESERVE_MS = 400L

        const val TONES_RESERVE_MS = 120L

        const val TEXT_COST_MS = 400L
        const val DEWARP_COST_MS = 250L
        const val SMUDGE_COST_MS = 300L
        const val FINGER_COST_MS = 80L
        const val SHADING_COST_MS = 1000L
        const val EDGE_CLEAN_COST_MS = 120L
        const val IMAGE_CONVERSION_COST_MS = 15L

        fun startingNow(timeBudgetMs: Long): ReceiptBudget = ReceiptBudget(SystemClock.elapsedRealtime() + timeBudgetMs)
    }
}
