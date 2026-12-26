package com.expensify.bootsplash

import android.app.Activity
import android.os.Build
import android.os.SystemClock
import android.view.Choreographer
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
    private const val HIDE_RETRY_DELAY_MS = 100L
    private const val ATTACH_TIMEOUT_MS = 5000L

    private val promiseQueue = ConcurrentLinkedQueue<Promise>()
    private var shouldKeepOnScreen = true
    private var dialog: BootSplashDialog? = null

    @Volatile
    internal var dialogGeneration = 0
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
    fun hide() {
        hideAndResolvePromises(animated = false)
    }

    /** Hides the splash with the exit animation, once findView returns a view that is on screen or ATTACH_TIMEOUT_MS passes. */
    internal fun hide(promise: Promise, findView: () -> View?) {
        promiseQueue.add(promise)
        val deadline = SystemClock.uptimeMillis() + ATTACH_TIMEOUT_MS
        UiThreadUtil.runOnUiThread { hideOnceAttached(deadline, findView) }
    }

    internal fun hide(promise: Promise) {
        promiseQueue.add(promise)
        hideAndResolvePromises(animated = true)
    }

    /**
     * React Native mounts a commit later than JS makes it, and the time between them depends on how busy the JS thread is.
     * Checking on every frame starts the exit as soon as the view is there, without another call from JS.
     * If the view never appears, the splash is hidden at the deadline, because it would block the app until a restart.
     */
    private fun hideOnceAttached(deadline: Long, findView: () -> View?) {
        // Another hide() call already removed the splash.
        if (dialog == null) {
            resolvePromises()
            return
        }

        val isAttached = findView()?.isAttachedToWindow == true
        if (!isAttached && SystemClock.uptimeMillis() >= deadline) {
            FLog.w(ReactConstants.TAG, "$TAG: The first screen was not attached within $ATTACH_TIMEOUT_MS ms, hiding the splash anyway.")
            hideAndResolvePromises(animated = true)
            return
        }

        Choreographer.getInstance().postFrameCallback {
            // The view was attached before this frame, so the frame that shows it has been drawn.
            if (isAttached) {
                hideAndResolvePromises(animated = true)
            } else {
                hideOnceAttached(deadline, findView)
            }
        }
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

    /** A dialog dies with its activity. Without this, a splash whose activity was destroyed before it was hidden would block every later init(). */
    private fun dropDialogIfOwnerIsGone() {
        val currentDialog = dialog ?: return
        if (!currentDialog.isOwnerGone()) {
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
            promise.resolve(null)
        }
    }

    private fun hideAndResolvePromises(animated: Boolean) {
        UiThreadUtil.runOnUiThread {
            val currentDialog = dialog
            if (currentDialog == null) {
                resolvePromises()
                return@runOnUiThread
            }

            // A destroyed activity is usually recreated, and its init() shows a new splash that this hide has to
            // dismiss. Resolving now would leave JS thinking the splash is gone while the new one stays up.
            if (shouldKeepOnScreen || currentDialog.isOwnerGone()) {
                UiThreadUtil.runOnUiThread({ hideAndResolvePromises(animated) }, HIDE_RETRY_DELAY_MS)
                return@runOnUiThread
            }

            dismissDialog(currentDialog, animated) {
                dialog = null
                resolvePromises()
            }
        }
    }

    private fun BootSplashDialog.isOwnerGone(): Boolean {
        val owner = ownerActivity
        return owner == null || owner.isFinishing || owner.isDestroyed
    }

    private fun BootSplashDialog.dismissQuietly() {
        try {
            dismiss()
        } catch (ignored: Exception) {
        }
    }
}
