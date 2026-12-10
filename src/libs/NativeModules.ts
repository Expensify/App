/**
 * Typed access to the native modules that the app's own native code registers.
 * React Native types every native module as `any`, so their shapes are declared here.
 */
import {NativeModules as ReactNativeModules} from 'react-native';

import type {BootSplashModule} from './BootSplash/types';
import type {EnvironmentCheckerModule} from './Environment/betaChecker/types';
import type {NavBarButtonStyle, NavigationBarType} from './NavBarManager/types';
import type {ShortcutManagerModule} from './ShortcutManager';

type AppStateTrackerModule = {
    getWasAppRelaunchedFromIcon: () => Promise<boolean>;
    // Missing on binaries built before this method was added.
    reportFullyDrawn?: () => void;
};

type RNTextInputResetModule = {
    resetKeyboardInput: (nativeId: string) => void;
};

type RNNavBarManagerModule = {
    setButtonStyle: (style: NavBarButtonStyle) => void;
    getType: () => NavigationBarType;
};

type GpsTripServiceModule = {
    startService: (title: string, body: string, deepLink: string) => void;
    stopService: () => void;
};

type TestToolsBridge = {
    /**
     * "Soft" kills the app so that it can still run in the background
     */
    softKillApp: () => void;
};

type PushNotificationBridge = {
    /** Signal to native code that we're done processing a push notification. */
    finishBackgroundProcessing: () => void;
};

type AppNativeModules = {
    AppStateTracker: AppStateTrackerModule;
    BootSplash: BootSplashModule;
    RNTextInputReset: RNTextInputResetModule;
    RNNavBarManager: RNNavBarManagerModule;
    GpsTripServiceModule: GpsTripServiceModule;
    EnvironmentChecker: EnvironmentCheckerModule;
    ShortcutManager: ShortcutManagerModule;
    TestToolsBridge: TestToolsBridge;
    PushNotificationBridge?: PushNotificationBridge;
};

// eslint-disable-next-line @typescript-eslint/no-unsafe-type-assertion -- React Native types every native module as `any`
const NativeModules = ReactNativeModules as AppNativeModules;

export default NativeModules;
