package com.expensify.bootsplash

import android.view.View
import com.facebook.react.bridge.LifecycleEventListener
import com.facebook.react.bridge.Promise
import com.facebook.react.bridge.ReactApplicationContext
import com.facebook.react.module.annotations.ReactModule
import com.facebook.react.uimanager.IllegalViewOperationException
import com.facebook.react.uimanager.UIManagerHelper

@ReactModule(name = NativeBootSplashSpec.NAME)
class BootSplashModule(reactContext: ReactApplicationContext) :
    NativeBootSplashSpec(reactContext),
    LifecycleEventListener {
    private val dialogGeneration = BootSplash.dialogGeneration

    init {
        reactContext.addLifecycleEventListener(this)
    }

    override fun onHostResume() {}

    override fun onHostPause() {}

    override fun onHostDestroy() {
        BootSplash.onReactHostDestroyed(dialogGeneration)
    }

    override fun hide(viewTag: Double?, promise: Promise) {
        if (viewTag == null) {
            BootSplash.hide(promise)
            return
        }
        BootSplash.hide(promise) { findView(viewTag.toInt()) }
    }

    private fun findView(tag: Int): View? =
        try {
            UIManagerHelper.getUIManagerForReactTag(reactApplicationContext, tag)?.resolveView(tag)
        } catch (ignored: IllegalViewOperationException) {
            // The view has not been created yet.
            null
        }
}
