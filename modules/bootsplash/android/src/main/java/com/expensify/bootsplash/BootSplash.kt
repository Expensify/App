package com.expensify.bootsplash

import android.app.Activity
import android.os.Build
import android.view.View
import android.view.ViewTreeObserver
import android.window.SplashScreenView
import androidx.annotation.StyleRes
import com.facebook.common.logging.FLog
import com.facebook.react.bridge.Promise
import com.facebook.react.bridge.UiThreadUtil
import com.facebook.react.common.ReactConstants
import java.util.concurrent.ConcurrentLinkedQueue

/** Native boot splash shared by the standalone and HybridApp builds. */
object BootSplash {
    private const val TAG = "BootSplash"

    private val promiseQueue = ConcurrentLinkedQueue<Promise>()
    private var shouldKeepOnScreen = true
    private var dialog: BootSplashDialog? = null

    @Volatile
    @JvmStatic
    var dialogGeneration = 0
        private set

    /** Shows the splash over the activity until JS (or the host app) hides it. */
    @JvmStatic
    fun init(activity: Activity?, @StyleRes themeResId: Int) {
        if (activity == null) {
            FLog.w(ReactConstants.TAG, "$TAG: Ignored initialization, current activity is null.")
            return
        }

        dropDialogIfOwnerIsGone()
        if (dialog != null) {
            return
        }

        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.S) {
            // This is not called on Android 12 when the activity is started using an intent.
            activity.splashScreen.setOnExitAnimationListener(SplashScreenView::remove)
        }

        shouldKeepOnScreen = true
        keepActivityOffScreenUntilSplashShows(activity)

        UiThreadUtil.runOnUiThread {
            if (dialog != null) {
                return@runOnUiThread
            }

            val newDialog = BootSplashDialog(activity, themeResId)
            newDialog.setOwnerActivity(activity)
            dialog = newDialog
            dialogGeneration++

            showDialog(newDialog) { shouldKeepOnScreen = false }
        }
    }

    /** Hides the splash without the exit animation. */
    @JvmStatic
    fun hide() {
        hideAndResolvePromises(animated = false)
    }

    internal fun hide(promise: Promise) {
        promiseQueue.add(promise)
        hideAndResolvePromises(animated = true)
    }

    /**
     * An old React host can be destroyed after a newer init() already showed a new dialog.
     * Only the host created for the current dialog may dismiss it.
     */
    internal fun onReactHostDestroyed(hostDialogGeneration: Int) {
        if (hostDialogGeneration != dialogGeneration) {
            return
        }

        shouldKeepOnScreen = false
        resolvePromises()
        dialog?.dismissQuietly()
        dialog = null
    }

    /**
     * A dialog dies with its activity. Without this, a splash whose activity was destroyed before it was hidden would
     * block every later init() and keep hide() retrying forever.
     */
    private fun dropDialogIfOwnerIsGone() {
        val currentDialog = dialog ?: return
        val owner = currentDialog.ownerActivity
        if (owner != null && !owner.isFinishing && !owner.isDestroyed) {
            return
        }

        currentDialog.dismissQuietly()
        dialog = null
        shouldKeepOnScreen = false
    }

    private fun keepActivityOffScreenUntilSplashShows(activity: Activity) {
        val contentView = activity.findViewById<View>(android.R.id.content)

        contentView.viewTreeObserver.addOnPreDrawListener(object : ViewTreeObserver.OnPreDrawListener {
            override fun onPreDraw(): Boolean {
                if (shouldKeepOnScreen) {
                    return false
                }

                contentView.viewTreeObserver.removeOnPreDrawListener(this)
                return true
            }
        })
    }

    private fun showDialog(dialog: BootSplashDialog, onShown: () -> Unit) {
        if (dialog.isShowing) {
            onShown()
            return
        }

        dialog.setOnShowListener { onShown() }

        try {
            dialog.show()
        } catch (exception: Exception) {
            onShown()
        }
    }

    private fun dismissDialog(dialog: BootSplashDialog, animated: Boolean, onDismissed: () -> Unit) {
        if (!dialog.isShowing) {
            onDismissed()
            return
        }

        dialog.setOnDismissListener { onDismissed() }

        val dismiss = Runnable {
            try {
                dialog.dismiss()
            } catch (exception: Exception) {
                onDismissed()
            }
        }

        if (animated) {
            dialog.playExitAnimation(dismiss)
        } else {
            dismiss.run()
        }
    }

    private fun resolvePromises() {
        while (true) {
            val promise = promiseQueue.poll() ?: return
            promise.resolve(true)
        }
    }

    private fun hideAndResolvePromises(animated: Boolean) {
        UiThreadUtil.runOnUiThread {
            dropDialogIfOwnerIsGone()
            val currentDialog = dialog
            if (currentDialog == null) {
                resolvePromises()
                return@runOnUiThread
            }

            if (shouldKeepOnScreen) {
                UiThreadUtil.runOnUiThread({ hideAndResolvePromises(animated) }, 100)
                return@runOnUiThread
            }

            dismissDialog(currentDialog, animated) {
                dialog = null
                resolvePromises()
            }
        }
    }

    private fun BootSplashDialog.dismissQuietly() {
        try {
            dismiss()
        } catch (ignored: Exception) {
        }
    }
}
