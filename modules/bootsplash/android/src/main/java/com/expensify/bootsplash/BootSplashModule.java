package com.expensify.bootsplash;

import androidx.annotation.NonNull;
import com.facebook.react.bridge.LifecycleEventListener;
import com.facebook.react.bridge.Promise;
import com.facebook.react.bridge.ReactApplicationContext;
import com.facebook.react.module.annotations.ReactModule;

@ReactModule(name = NativeBootSplashSpec.NAME)
public class BootSplashModule extends NativeBootSplashSpec implements LifecycleEventListener {

  private final int mDialogGeneration;

  public BootSplashModule(@NonNull ReactApplicationContext reactContext) {
    super(reactContext);
    mDialogGeneration = BootSplash.getDialogGeneration();
    reactContext.addLifecycleEventListener(this);
  }

  @Override
  public void onHostResume() {}

  @Override
  public void onHostPause() {}

  @Override
  public void onHostDestroy() {
    BootSplash.onReactHostDestroyed(mDialogGeneration);
  }

  @Override
  public void hide(@NonNull Promise promise) {
    BootSplash.hide(promise);
  }
}
