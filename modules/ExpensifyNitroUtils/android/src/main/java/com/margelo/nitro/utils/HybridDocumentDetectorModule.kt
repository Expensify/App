package com.margelo.nitro.utils

import android.graphics.Bitmap
import com.margelo.nitro.core.Promise
import com.margelo.nitro.image.HybridImage
import com.margelo.nitro.image.HybridImageSpec
import java.util.concurrent.Executors
import java.util.concurrent.atomic.AtomicLong

/**
 * Finds the receipt in the scan camera's frames on Android. Runs the DocQuadNet-256 model on each YUV frame, follows the
 * receipt from frame to frame, and bends the four-cornered shape onto the paper's real edge for the outline drawn in JS.
 * DocQuadNet-256 is from MakeACopy (https://github.com/egdels/makeacopy), Apache-2.0.
 */
class HybridDocumentDetectorModule : HybridDocumentDetectorModuleSpec() {
    override val memorySize: Long = 0L

    private val releaseExecutor = Executors.newSingleThreadExecutor()
    private val lastOwner = AtomicLong(0)
    private val activeOwners = LinkedHashSet<Long>()

    private var runningUpgrades = 0

    private val model = DocumentModel()
    private val tracker = LiveDocumentTracker(model, ::currentOwner)
    private val stillFinder = StillDocumentFinder(model)

    override fun detect(pixelBuffer: ULong): DetectedDocument? = null

    override fun open(): Double {
        val owner = lastOwner.incrementAndGet()
        synchronized(activeOwners) { activeOwners.add(owner) }
        ReceiptWarmUp.start { releaseExecutor.execute { freeResources() } }
        return owner.toDouble()
    }

    override fun release(owner: Double) {
        val isLastOwner = synchronized(activeOwners) { activeOwners.remove(owner.toLong()) && activeOwners.isEmpty() && runningUpgrades == 0 }
        if (isLastOwner) {
            releaseExecutor.execute { freeResources() }
        }
    }

    private inline fun <T> withModelsHeld(block: () -> T): T {
        synchronized(activeOwners) { runningUpgrades++ }
        try {
            return block()
        } finally {
            val isLastUser = synchronized(activeOwners) {
                runningUpgrades--
                activeOwners.isEmpty() && runningUpgrades == 0
            }
            if (isLastUser) {
                releaseExecutor.execute { freeResources() }
            }
        }
    }

    override fun warpImage(image: HybridImageSpec, quad: Array<DocumentCorner>, maxLongSide: Double): Promise<HybridImageSpec> =
        Promise.async {
            val source = (image as? HybridImage)?.bitmap ?: throw IllegalArgumentException("warpImage needs an Image from react-native-nitro-image")
            HybridImage(ReceiptWarp.warp(source, quad, maxLongSide))
        }

    override fun evenLighting(image: HybridImageSpec): Promise<HybridImageSpec> =
        Promise.async {
            val source = (image as? HybridImage)?.bitmap ?: throw IllegalArgumentException("evenLighting needs an Image from react-native-nitro-image")
            HybridImage(ReceiptCleanUp.lightAndClearTable(source) ?: throw IllegalStateException("evening the lighting failed, see the native log"))
        }

    override fun enhanceTones(image: HybridImageSpec): Promise<HybridImageSpec> =
        Promise.async {
            val source = (image as? HybridImage)?.bitmap ?: throw IllegalArgumentException("enhanceTones needs an Image from react-native-nitro-image")
            HybridImage(ReceiptCleanUp.attempt("ReceiptTones", "keeping the lit image") { ReceiptTones.enhance(source) } ?: throw IllegalStateException("enhancing the tones failed, see the native log"))
        }

    override fun cleanUpReceipt(image: HybridImageSpec, timeBudgetMs: Double): Promise<CleanedReceipt> =
        throw UnsupportedOperationException("cleanUpReceipt is not supported on Android")

    override val isEnhanceAndSaveSupported: Boolean = true

    override fun enhanceAndSaveReceipt(
        image: HybridImageSpec,
        minConfidence: Double,
        maxLongSide: Double,
        path: String,
        quality: Double,
        outline: Array<DocumentCorner>?,
        timeLimitMs: Double,
    ): Promise<SavedReceipt?> {
        val photo = (image as? HybridImage)?.bitmap ?: throw IllegalArgumentException("enhanceAndSaveReceipt needs an Image from react-native-nitro-image")
        return Promise.async { withModelsHeld { ReceiptUpgrade.enhanceAndSave(this@HybridDocumentDetectorModule, photo, minConfidence, maxLongSide, path, quality, outline, timeLimitMs) } }
    }

    override fun detectInImage(image: HybridImageSpec, outline: Array<DocumentCorner>?): Promise<DetectedDocument?> {
        val bitmap = (image as? HybridImage)?.bitmap ?: throw IllegalArgumentException("detectInImage needs an Image from react-native-nitro-image")
        return Promise.async {
            val owner = open()
            try {
                detectStill(bitmap, outline)
            } finally {
                release(owner)
            }
        }
    }

    @Synchronized
    internal fun detectStill(bitmap: Bitmap, outline: Array<DocumentCorner>?): DetectedDocument? = stillFinder.detectStill(bitmap, outline)

    private fun currentOwner(): Long = synchronized(activeOwners) { activeOwners.lastOrNull() ?: NO_OWNER }

    @Synchronized
    private fun freeResources() {
        val isInUse = synchronized(activeOwners) { activeOwners.isNotEmpty() || runningUpgrades > 0 }
        if (isInUse) {
            return
        }
        model.free()
        tracker.free()
    }

    @Synchronized
    override fun detectYuv(frame: YuvFrame): DetectedDocument? = tracker.detectYuv(frame)

    companion object {
        internal const val NO_OWNER = 0L
    }
}
