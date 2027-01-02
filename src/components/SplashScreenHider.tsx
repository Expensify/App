import useLocalize from '@hooks/useLocalize';
import useThemeStyles from '@hooks/useThemeStyles';

import Log from '@libs/Log';
import {endSpan, getSpan, startSpan} from '@libs/telemetry/activeSpans';
import {scheduleInitialDatabaseSizeMeasurement} from '@libs/telemetry/databaseSizeTracker';
import reportFullyDrawn from '@libs/telemetry/reportFullyDrawn';

import CONFIG from '@src/CONFIG';
import CONST from '@src/CONST';
import {useSplashScreenActions, useSplashScreenState} from '@src/SplashScreenStateContext';

import type {HostInstance} from 'react-native';

import BootSplash from '@expensify/react-native-bootsplash';
import React, {useEffectEvent, useLayoutEffect, useRef} from 'react';
import {View} from 'react-native';

/**
 * Hides the boot splash. Render it next to the root navigator, so its layout effect runs in the commit that mounts the first screen.
 */
function SplashScreenHider() {
    const styles = useThemeStyles();
    const markerRef = useRef<HostInstance>(null);
    const {preferredLocale} = useLocalize();
    const {splashScreenState} = useSplashScreenState();
    const {setSplashScreenState} = useSplashScreenActions();
    const stateBeforeHide = CONFIG.IS_HYBRID_APP ? CONST.BOOT_SPLASH_STATE.READY_TO_BE_HIDDEN : CONST.BOOT_SPLASH_STATE.VISIBLE;
    const shouldHideSplash = !!preferredLocale && splashScreenState === stateBeforeHide;

    const finishStartup = useEffectEvent(() => {
        setSplashScreenState(CONST.BOOT_SPLASH_STATE.HIDDEN);
        endSpan(CONST.TELEMETRY.SPAN_OD_ND_TRANSITION);
        // End the child first, Sentry drops child spans that are still open when the parent ends
        endSpan(CONST.TELEMETRY.SPAN_APP_STARTUP_FROM_JS_START);
        endSpan(CONST.TELEMETRY.SPAN_APP_STARTUP);
        reportFullyDrawn();
        endSpan(CONST.TELEMETRY.SPAN_BOOTSPLASH.ROOT);
        endSpan(CONST.TELEMETRY.SPAN_BOOTSPLASH.SPLASH_HIDER);
        scheduleInitialDatabaseSizeMeasurement();
    });

    useLayoutEffect(() => {
        if (!shouldHideSplash) {
            return;
        }

        startSpan(CONST.TELEMETRY.SPAN_BOOTSPLASH.SPLASH_HIDER, {
            name: CONST.TELEMETRY.SPAN_BOOTSPLASH.SPLASH_HIDER,
            op: CONST.TELEMETRY.SPAN_BOOTSPLASH.SPLASH_HIDER,
            parentSpan: getSpan(CONST.TELEMETRY.SPAN_BOOTSPLASH.ROOT),
        });

        // This has to run here and not in a scheduled callback. React runs passive effects and nested updates in the same task as this commit,
        // so anything scheduled waits for all of them. Native waits for the marker, because the commit may not be mounted yet.
        Log.info('[BootSplash] hiding splash screen', false);
        BootSplash.hide(markerRef.current).then(() => finishStartup());
    }, [shouldHideSplash]);

    return (
        <View
            ref={markerRef}
            collapsable={false}
            pointerEvents="none"
            style={styles.pAbsolute}
        />
    );
}

export default SplashScreenHider;
