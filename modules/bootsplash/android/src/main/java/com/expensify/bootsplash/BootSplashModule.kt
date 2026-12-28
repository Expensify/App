package com.expensify.bootsplash

import com.facebook.react.bridge.LifecycleEventListener
import com.facebook.react.bridge.Promise
import com.facebook.react.bridge.ReactApplicationContext
import com.facebook.react.module.annotations.ReactModule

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

    override fun hide(promise: Promise) {
        BootSplash.hide(promise)
    }
}
