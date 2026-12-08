package com.expensify.chat.bootsplash;

import android.app.Dialog;
import android.content.Context;
import android.graphics.Color;
import android.graphics.PixelFormat;
import android.graphics.drawable.AnimatedVectorDrawable;
import android.graphics.drawable.ColorDrawable;
import android.graphics.drawable.Drawable;
import android.os.Bundle;
import android.view.Gravity;
import android.view.ViewGroup;
import android.view.Window;
import android.view.WindowManager.LayoutParams;
import android.widget.FrameLayout;
import android.widget.ImageView;
import androidx.annotation.NonNull;
import com.expensify.chat.R;

public class BootSplashDialog extends Dialog {

  private boolean mIsExiting = false;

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

      if (BootSplashModule.isSamsungOneUI4()) {
        window.setBackgroundDrawableResource(R.drawable.bootsplash_samsung_oneui_4);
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
    final int logoSize = BootSplashModule.isSamsungOneUI4() ? logo.getIntrinsicWidth() / 2 : logo.getIntrinsicWidth();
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
}
