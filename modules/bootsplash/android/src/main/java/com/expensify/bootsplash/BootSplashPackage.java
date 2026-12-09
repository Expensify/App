package com.expensify.bootsplash;

import androidx.annotation.NonNull;
import androidx.annotation.Nullable;
import com.facebook.react.BaseReactPackage;
import com.facebook.react.bridge.NativeModule;
import com.facebook.react.bridge.ReactApplicationContext;
import com.facebook.react.module.model.ReactModuleInfo;
import com.facebook.react.module.model.ReactModuleInfoProvider;
import java.util.Collections;

public class BootSplashPackage extends BaseReactPackage {

  @Nullable
  @Override
  public NativeModule getModule(@NonNull String name, @NonNull ReactApplicationContext reactContext) {
    return NativeBootSplashSpec.NAME.equals(name) ? new BootSplashModule(reactContext) : null;
  }

  @NonNull
  @Override
  public ReactModuleInfoProvider getReactModuleInfoProvider() {
    final boolean canOverrideExistingModule = false;
    final boolean needsEagerInit = false;
    final boolean isCxxModule = false;
    final boolean isTurboModule = true;

    return () -> Collections.singletonMap(
      NativeBootSplashSpec.NAME,
      new ReactModuleInfo(
        NativeBootSplashSpec.NAME,
        NativeBootSplashSpec.NAME,
        canOverrideExistingModule,
        needsEagerInit,
        isCxxModule,
        isTurboModule
      )
    );
  }
}
