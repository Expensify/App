package com.expensify.bootsplash;

import android.app.Dialog;
import android.content.Context;
import android.graphics.Color;
import android.graphics.PixelFormat;
import android.graphics.drawable.AnimatedVectorDrawable;
import android.graphics.drawable.ColorDrawable;
import android.graphics.drawable.Drawable;
import android.os.Build;
import android.os.Bundle;
import android.util.TypedValue;
import android.view.Gravity;
import android.view.ViewGroup;
import android.view.Window;
import android.view.WindowManager.LayoutParams;
import android.widget.FrameLayout;
import android.widget.ImageView;
import androidx.annotation.NonNull;
import java.lang.reflect.Field;

public class BootSplashDialog extends Dialog {

  private boolean mIsExiting = false;
  private boolean mUsesSamsungOneUI4Background = false;

  public BootSplashDialog(@NonNull Context context, int themeResId) {
    super(context, themeResId);
    setCancelable(false);
    setCanceledOnTouchOutside(false);
  }

  @Override
  public void onBackPressed() {
    // Prevent default behavior
  }

  @Override
  protected void onCreate(Bundle savedInstanceState) {
    final Window window = this.getWindow();

    if (window != null) {
      window.setLayout(LayoutParams.MATCH_PARENT, LayoutParams.MATCH_PARENT);
      // Lets the exit animation fade to the app underneath. Changing the format later recreates the surface.
      window.setFormat(PixelFormat.TRANSLUCENT);

      final TypedValue samsungOneUI4Background = new TypedValue();
      if (isSamsungOneUI4() && getContext().getTheme().resolveAttribute(R.attr.bootSplashSamsungOneUI4Background, samsungOneUI4Background, true)) {
        window.setBackgroundDrawableResource(samsungOneUI4Background.resourceId);
        mUsesSamsungOneUI4Background = true;
      }
    }

    super.onCreate(savedInstanceState);
  }

  /**
   * Fades the splash out while the logo shrinks, then runs onEnd.
   * Animated vector drawables run on the RenderThread, so a busy UI thread cannot drop their frames.
   */
  public void playExitAnimation(@NonNull final Runnable onEnd) {
    // The running exit calls its own onEnd.
    if (mIsExiting) {
      return;
    }
    mIsExiting = true;

    final Window window = getWindow();
    final Context context = getContext();
    final AnimatedVectorDrawable background = (AnimatedVectorDrawable) context.getDrawable(R.drawable.bootsplash_exit_background);
    final AnimatedVectorDrawable logo = (AnimatedVectorDrawable) context.getDrawable(R.drawable.bootsplash_exit_logo);

    if (window == null || background == null || logo == null) {
      onEnd.run();
      return;
    }

    final ImageView backgroundView = new ImageView(context);
    backgroundView.setScaleType(ImageView.ScaleType.FIT_XY);
    backgroundView.setImageDrawable(background);

    // The Samsung OneUI 4 window background draws the logo at half size.
    final int logoSize = mUsesSamsungOneUI4Background ? logo.getIntrinsicWidth() / 2 : logo.getIntrinsicWidth();
    final ImageView logoView = new ImageView(context);
    logoView.setImageDrawable(logo);

    final FrameLayout splash = new FrameLayout(context);
    splash.addView(backgroundView, new FrameLayout.LayoutParams(ViewGroup.LayoutParams.MATCH_PARENT, ViewGroup.LayoutParams.MATCH_PARENT));
    splash.addView(logoView, new FrameLayout.LayoutParams(logoSize, logoSize, Gravity.CENTER));

    ((ViewGroup) window.getDecorView()).addView(splash, ViewGroup.LayoutParams.MATCH_PARENT, ViewGroup.LayoutParams.MATCH_PARENT);
    window.setBackgroundDrawable(new ColorDrawable(Color.TRANSPARENT));
    window.clearFlags(LayoutParams.FLAG_DIM_BEHIND);

    // The background fade is the longer animation, so its end is the end of the exit.
    background.registerAnimationCallback(new AnimatedVectorDrawable.AnimationCallback() {
      @Override
      public void onAnimationEnd(Drawable drawable) {
        onEnd.run();
      }
    });
    background.start();
    logo.start();
  }

  // From https://stackoverflow.com/a/61062773
  private static boolean isSamsungOneUI4() {
    try {
      final Field field = Build.VERSION.class.getDeclaredField("SEM_PLATFORM_INT");
      final int version = (field.getInt(null) - 90000) / 10000;
      return version == 4;
    } catch (Exception ignored) {
      return false;
    }
  }
}
