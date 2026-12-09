package com.expensify.bootsplash;

import android.app.Activity;
import android.content.DialogInterface;
import android.os.Build;
import android.view.View;
import android.view.ViewTreeObserver;
import android.window.SplashScreenView;
import androidx.annotation.NonNull;
import androidx.annotation.Nullable;
import androidx.annotation.StyleRes;
import com.facebook.common.logging.FLog;
import com.facebook.react.bridge.Promise;
import com.facebook.react.bridge.UiThreadUtil;
import com.facebook.react.common.ReactConstants;
import java.util.concurrent.ConcurrentLinkedQueue;

/** Native boot splash shared by the standalone and HybridApp builds. */
public final class BootSplash {

  private static final String TAG = "BootSplash";
  private static final ConcurrentLinkedQueue<Promise> sPromiseQueue = new ConcurrentLinkedQueue<>();
  private static boolean sShouldKeepOnScreen = true;
  private static volatile int sDialogGeneration = 0;

  @Nullable
  private static BootSplashDialog sDialog = null;

  private BootSplash() {}

  /** Shows the splash over the activity until JS (or the host app) hides it. */
  public static void init(@Nullable final Activity activity, @StyleRes final int themeResId) {
    if (activity == null) {
      FLog.w(ReactConstants.TAG, TAG + ": Ignored initialization, current activity is null.");
      return;
    }

    dropDialogIfOwnerIsGone();
    if (sDialog != null) {
      return;
    }

    if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.S) {
      // This is not called on Android 12 when the activity is started using an intent.
      activity.getSplashScreen().setOnExitAnimationListener(SplashScreenView::remove);
    }

    sShouldKeepOnScreen = true;
    keepActivityOffScreenUntilSplashShows(activity);

    UiThreadUtil.runOnUiThread(() -> {
      if (sDialog != null) {
        return;
      }

      sDialog = new BootSplashDialog(activity, themeResId);
      sDialog.setOwnerActivity(activity);
      sDialogGeneration++;

      showDialog(sDialog, () -> sShouldKeepOnScreen = false);
    });
  }

  /** Hides the splash without the exit animation. */
  public static void hide() {
    hideAndClearPromiseQueue(false);
  }

  static void hide(@NonNull final Promise promise) {
    sPromiseQueue.add(promise);
    hideAndClearPromiseQueue(true);
  }

  static int getDialogGeneration() {
    return sDialogGeneration;
  }

  /**
   * An old React host can be destroyed after a newer init() already showed a new dialog.
   * Only the host created for the current dialog may dismiss it.
   */
  static void onReactHostDestroyed(final int dialogGeneration) {
    if (dialogGeneration != sDialogGeneration) {
      return;
    }

    sShouldKeepOnScreen = false;
    resolvePromiseQueue();

    if (sDialog != null) {
      try {
        sDialog.dismiss();
      } catch (Exception ignored) {}
      sDialog = null;
    }
  }

  /**
   * A dialog dies with its activity. Without this, a splash whose activity was destroyed before it was hidden would
   * block every later init() and keep hide() retrying forever.
   */
  private static void dropDialogIfOwnerIsGone() {
    if (sDialog == null) {
      return;
    }

    final Activity owner = sDialog.getOwnerActivity();
    if (owner != null && !owner.isFinishing() && !owner.isDestroyed()) {
      return;
    }

    try {
      sDialog.dismiss();
    } catch (Exception ignored) {}
    sDialog = null;
    sShouldKeepOnScreen = false;
  }

  private static void keepActivityOffScreenUntilSplashShows(@NonNull final Activity activity) {
    final View contentView = activity.findViewById(android.R.id.content);

    contentView.getViewTreeObserver().addOnPreDrawListener(new ViewTreeObserver.OnPreDrawListener() {
      @Override
      public boolean onPreDraw() {
        if (sShouldKeepOnScreen) {
          return false;
        }

        contentView.getViewTreeObserver().removeOnPreDrawListener(this);
        return true;
      }
    });
  }

  private static void showDialog(@NonNull final BootSplashDialog dialog, @NonNull final Runnable callback) {
    if (dialog.isShowing()) {
      callback.run();
      return;
    }

    dialog.setOnShowListener((DialogInterface d) -> callback.run());

    try {
      dialog.show();
    } catch (Exception exception) {
      callback.run();
    }
  }

  private static void dismissDialog(
    @NonNull final BootSplashDialog dialog,
    final boolean animated,
    @NonNull final Runnable callback
  ) {
    if (!dialog.isShowing()) {
      callback.run();
      return;
    }

    dialog.setOnDismissListener((DialogInterface d) -> callback.run());

    final Runnable dismiss = () -> {
      try {
        dialog.dismiss();
      } catch (Exception exception) {
        callback.run();
      }
    };

    if (animated) {
      dialog.playExitAnimation(dismiss);
    } else {
      dismiss.run();
    }
  }

  private static void resolvePromiseQueue() {
    Promise promise;
    while ((promise = sPromiseQueue.poll()) != null) {
      promise.resolve(true);
    }
  }

  private static void hideAndClearPromiseQueue(final boolean animated) {
    UiThreadUtil.runOnUiThread(() -> {
      dropDialogIfOwnerIsGone();
      if (sDialog == null) {
        resolvePromiseQueue();
        return;
      }

      if (sShouldKeepOnScreen) {
        UiThreadUtil.runOnUiThread(() -> hideAndClearPromiseQueue(animated), 100);
        return;
      }

      dismissDialog(sDialog, animated, () -> {
        sDialog = null;
        resolvePromiseQueue();
      });
    });
  }
}
