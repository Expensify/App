package com.expensify.bootsplash

import android.app.Dialog
import android.content.Context
import android.graphics.Color
import android.graphics.PixelFormat
import android.graphics.drawable.Animatable2
import android.graphics.drawable.AnimatedVectorDrawable
import android.graphics.drawable.ColorDrawable
import android.graphics.drawable.Drawable
import android.os.Build
import android.os.Bundle
import android.util.TypedValue
import android.view.Gravity
import android.view.ViewGroup
import android.view.WindowManager.LayoutParams
import android.widget.FrameLayout
import android.widget.ImageView

class BootSplashDialog(context: Context, themeResId: Int) : Dialog(context, themeResId) {
    private var isExiting = false
    private var usesSamsungOneUI4Background = false

    init {
        setCancelable(false)
        setCanceledOnTouchOutside(false)
    }

    @Deprecated("Deprecated in Java")
    override fun onBackPressed() {
        // Prevent default behavior
    }

    override fun onCreate(savedInstanceState: Bundle?) {
        window?.let { window ->
            window.setLayout(LayoutParams.MATCH_PARENT, LayoutParams.MATCH_PARENT)
            // Lets the exit animation fade to the app underneath. Changing the format later recreates the surface.
            window.setFormat(PixelFormat.TRANSLUCENT)

            val samsungOneUI4Background = TypedValue()
            if (isSamsungOneUI4() && context.theme.resolveAttribute(R.attr.bootSplashSamsungOneUI4Background, samsungOneUI4Background, true)) {
                window.setBackgroundDrawableResource(samsungOneUI4Background.resourceId)
                usesSamsungOneUI4Background = true
            }
        }

        super.onCreate(savedInstanceState)
    }

    /**
     * Fades the splash out while the logo shrinks, then runs onEnd.
     * Animated vector drawables run on the RenderThread, so a busy UI thread cannot drop their frames.
     */
    fun playExitAnimation(onEnd: Runnable) {
        // The running exit calls its own onEnd.
        if (isExiting) {
            return
        }
        isExiting = true

        val window = window
        val background = context.getDrawable(R.drawable.bootsplash_exit_background) as? AnimatedVectorDrawable
        val logo = context.getDrawable(R.drawable.bootsplash_exit_logo) as? AnimatedVectorDrawable

        if (window == null || background == null || logo == null) {
            onEnd.run()
            return
        }

        val backgroundView = ImageView(context).apply {
            scaleType = ImageView.ScaleType.FIT_XY
            setImageDrawable(background)
        }

        // The Samsung OneUI 4 window background draws the logo at half size.
        val logoSize = if (usesSamsungOneUI4Background) logo.intrinsicWidth / 2 else logo.intrinsicWidth
        val logoView = ImageView(context).apply { setImageDrawable(logo) }

        val splash = FrameLayout(context).apply {
            addView(backgroundView, FrameLayout.LayoutParams(ViewGroup.LayoutParams.MATCH_PARENT, ViewGroup.LayoutParams.MATCH_PARENT))
            addView(logoView, FrameLayout.LayoutParams(logoSize, logoSize, Gravity.CENTER))
        }

        (window.decorView as ViewGroup).addView(splash, ViewGroup.LayoutParams.MATCH_PARENT, ViewGroup.LayoutParams.MATCH_PARENT)
        window.setBackgroundDrawable(ColorDrawable(Color.TRANSPARENT))
        window.clearFlags(LayoutParams.FLAG_DIM_BEHIND)

        // The background fade is the longer animation, so its end is the end of the exit.
        background.registerAnimationCallback(object : Animatable2.AnimationCallback() {
            override fun onAnimationEnd(drawable: Drawable?) {
                onEnd.run()
            }
        })
        background.start()
        logo.start()
    }

    private companion object {
        // SEM_PLATFORM_INT grows by 10000 per One UI major version, starting from 90000.
        private const val SEM_PLATFORM_INT_BASE = 90000
        private const val SEM_PLATFORM_INT_PER_MAJOR = 10000
        private const val ONE_UI_4 = 4

        // From https://stackoverflow.com/a/61062773
        fun isSamsungOneUI4(): Boolean =
            try {
                val field = Build.VERSION::class.java.getDeclaredField("SEM_PLATFORM_INT")
                (field.getInt(null) - SEM_PLATFORM_INT_BASE) / SEM_PLATFORM_INT_PER_MAJOR == ONE_UI_4
            } catch (ignored: Exception) {
                false
            }
    }
}
