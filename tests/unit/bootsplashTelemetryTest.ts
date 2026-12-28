import type {BootsplashGateStatus} from '@libs/telemetry/bootsplashTelemetry';
import {startBootsplashMonitor} from '@libs/telemetry/bootsplashTelemetry';

import CONST from '@src/CONST';

import * as Sentry from '@sentry/react-native';

const MONITOR_INTERVAL_MS = 10_000;

const gateStatus: BootsplashGateStatus = {
    splashScreenState: CONST.BOOT_SPLASH_STATE.READY_TO_BE_HIDDEN,
    isOnyxMigrated: true,
    isCheckingPublicRoom: false,
    hasAttemptedToOpenPublicRoom: true,
    isNavigationReady: true,
    preferredLocale: CONST.LOCALES.EN,
    shouldInit: true,
    isAuthenticated: true,
    updateRequired: false,
    lastVisitedPath: undefined,
};

describe('startBootsplashMonitor', () => {
    let warn: jest.SpyInstance;

    beforeEach(() => {
        jest.useFakeTimers();
        warn = jest.spyOn(Sentry.logger, 'warn').mockImplementation(() => {});
    });

    afterEach(() => {
        jest.useRealTimers();
        warn.mockRestore();
    });

    it('keeps warning while the splash is ready to be hidden but still on screen, and stops once it is hidden', () => {
        // Given a HybridApp start that is stuck between asking native to hide the splash and the splash being gone
        const gateStatusRef: {current: BootsplashGateStatus} = {current: gateStatus};
        const stopMonitor = startBootsplashMonitor(gateStatusRef);

        // When two checks pass in that state
        jest.advanceTimersByTime(2 * MONITOR_INTERVAL_MS);

        // Then both warn, because the user still sees the splash and Sentry is the only way we learn about it
        expect(warn).toHaveBeenCalledTimes(2);

        // When the splash is gone
        gateStatusRef.current = {...gateStatus, splashScreenState: CONST.BOOT_SPLASH_STATE.HIDDEN};
        jest.advanceTimersByTime(2 * MONITOR_INTERVAL_MS);

        // Then there are no more warnings, because the startup finished
        expect(warn).toHaveBeenCalledTimes(2);
        stopMonitor();
    });
});
