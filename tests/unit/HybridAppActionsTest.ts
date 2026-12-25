import type * as HybridAppActions from '@libs/actions/HybridApp';
import Navigation from '@libs/Navigation/Navigation';

import {setIsGPSInProgressModalOpen} from '@userActions/isGPSInProgressModalOpen';

import ONYXKEYS from '@src/ONYXKEYS';

import type * as HybridAppPackage from '@expensify/react-native-hybrid-app';

import Onyx from 'react-native-onyx';

import waitForBatchedUpdatesWithAct from '../utils/waitForBatchedUpdatesWithAct';

jest.mock('@libs/Navigation/Navigation', () => ({
    clearPreloadedRoutes: jest.fn(),
}));

jest.mock('@userActions/isGPSInProgressModalOpen', () => ({
    setIsGPSInProgressModalOpen: jest.fn(),
}));

Onyx.init({keys: ONYXKEYS});

describe('HybridApp actions', () => {
    const {default: HybridAppModule} = jest.requireActual<typeof HybridAppPackage>('@expensify/react-native-hybrid-app');
    const {closeReactNativeApp, getHybridAppSettings} = jest.requireActual<typeof HybridAppActions>('@libs/actions/HybridApp');
    let closeNativeAppSpy: jest.SpiedFunction<typeof HybridAppModule.closeReactNativeApp>;

    beforeEach(async () => {
        jest.clearAllMocks();
        closeNativeAppSpy = jest.spyOn(HybridAppModule, 'closeReactNativeApp').mockImplementation(() => {});
        await Onyx.clear();
        await waitForBatchedUpdatesWithAct();
    });

    afterEach(() => {
        jest.restoreAllMocks();
    });

    it('blocks shouldSetNVP exits when the user is locked to NewApp', async () => {
        await Onyx.set(ONYXKEYS.NVP_TRY_NEW_DOT, {
            isLockedToNewApp: true,
        });
        await waitForBatchedUpdatesWithAct();

        closeReactNativeApp({shouldSetNVP: true, isTrackingGPS: false});

        expect(closeNativeAppSpy).not.toHaveBeenCalled();
        expect(Navigation.clearPreloadedRoutes).not.toHaveBeenCalled();
    });

    it('blocks the GPS OldApp handoff modal when the user is locked to NewApp', async () => {
        await Onyx.set(ONYXKEYS.NVP_TRY_NEW_DOT, {
            isLockedToNewApp: true,
        });
        await waitForBatchedUpdatesWithAct();

        closeReactNativeApp({shouldSetNVP: true, isTrackingGPS: true});

        expect(setIsGPSInProgressModalOpen).not.toHaveBeenCalled();
        expect(closeNativeAppSpy).not.toHaveBeenCalled();
    });

    it('opens the GPS OldApp handoff modal while tryNewDot is loading', async () => {
        await Onyx.set(ONYXKEYS.IS_LOADING_APP, true);
        await waitForBatchedUpdatesWithAct();

        closeReactNativeApp({shouldSetNVP: true, isTrackingGPS: true});

        expect(setIsGPSInProgressModalOpen).toHaveBeenCalledWith(true);
        expect(closeNativeAppSpy).not.toHaveBeenCalled();
    });

    it('opens the GPS OldApp handoff modal once switching to OldApp is allowed', async () => {
        await Onyx.set(ONYXKEYS.IS_LOADING_APP, false);
        await waitForBatchedUpdatesWithAct();

        closeReactNativeApp({shouldSetNVP: true, isTrackingGPS: true});

        expect(setIsGPSInProgressModalOpen).toHaveBeenCalledWith(true);
        expect(closeNativeAppSpy).not.toHaveBeenCalled();
    });

    it('allows shouldSetNVP exits once tryNewDot resolves without a mobile lock', async () => {
        await Onyx.set(ONYXKEYS.IS_LOADING_APP, false);
        await waitForBatchedUpdatesWithAct();

        closeReactNativeApp({shouldSetNVP: true, isTrackingGPS: false});

        expect(Navigation.clearPreloadedRoutes).toHaveBeenCalled();
        expect(closeNativeAppSpy).toHaveBeenCalledWith({shouldSetNVP: true});
    });

    it('allows the GPS modal confirmation to switch after tryNewDot loading blocked the original action', async () => {
        await Onyx.set(ONYXKEYS.IS_LOADING_APP, true);
        await waitForBatchedUpdatesWithAct();

        closeReactNativeApp({shouldSetNVP: true, isTrackingGPS: false, shouldIgnoreTryNewDotLoading: true});

        expect(Navigation.clearPreloadedRoutes).toHaveBeenCalled();
        expect(closeNativeAppSpy).toHaveBeenCalledWith({shouldSetNVP: true});
    });

    it('keeps the GPS modal confirmation blocked when the user is locked to NewApp', async () => {
        await Onyx.set(ONYXKEYS.NVP_TRY_NEW_DOT, {
            isLockedToNewApp: true,
        });
        await waitForBatchedUpdatesWithAct();

        closeReactNativeApp({shouldSetNVP: true, isTrackingGPS: false, shouldIgnoreTryNewDotLoading: true});

        expect(Navigation.clearPreloadedRoutes).not.toHaveBeenCalled();
        expect(closeNativeAppSpy).not.toHaveBeenCalled();
    });

    it('blocks shouldSetNVP false exits when the user is locked to NewApp', async () => {
        await Onyx.set(ONYXKEYS.NVP_TRY_NEW_DOT, {
            isLockedToNewApp: true,
        });
        await waitForBatchedUpdatesWithAct();

        closeReactNativeApp({shouldSetNVP: false, isTrackingGPS: false});

        expect(Navigation.clearPreloadedRoutes).not.toHaveBeenCalled();
        expect(closeNativeAppSpy).not.toHaveBeenCalled();
    });

    it('allows exits after importing state without an NVP while app loading stays false', async () => {
        // Given a resolved account before Import Onyx state preserves its session and loading flag
        await Onyx.multiSet({
            [ONYXKEYS.IS_LOADING_APP]: false,
            [ONYXKEYS.SESSION]: {accountID: 1, authToken: 'auth-token'},
            [ONYXKEYS.NVP_TRY_NEW_DOT]: {classicRedirect: {dismissed: true}},
        });
        await waitForBatchedUpdatesWithAct();

        // When import clears the NVP without another app-loading update
        await Onyx.clear([ONYXKEYS.IS_LOADING_APP, ONYXKEYS.SESSION]);
        await waitForBatchedUpdatesWithAct();

        // Then the visible Classic row can exit instead of silently returning forever
        closeReactNativeApp({shouldSetNVP: true, isTrackingGPS: false});
        expect(Navigation.clearPreloadedRoutes).toHaveBeenCalled();
        expect(closeNativeAppSpy).toHaveBeenCalledWith({shouldSetNVP: true});
    });

    it('blocks exits during a cache reset until the next app load finishes', async () => {
        // Given a resolved account before Reset and Refresh starts a new app load
        await Onyx.multiSet({
            [ONYXKEYS.IS_LOADING_APP]: false,
            [ONYXKEYS.NVP_TRY_NEW_DOT]: {
                classicRedirect: {
                    dismissed: true,
                },
            },
        });
        await waitForBatchedUpdatesWithAct();

        closeReactNativeApp({shouldSetNVP: true, isTrackingGPS: false});
        expect(closeNativeAppSpy).toHaveBeenCalledWith({shouldSetNVP: true});

        jest.clearAllMocks();

        // When reset seeds loading before clearing the NVP, as the production reset does
        await Onyx.set(ONYXKEYS.IS_LOADING_APP, true);
        await waitForBatchedUpdatesWithAct();
        await Onyx.clear([ONYXKEYS.IS_LOADING_APP]);
        await waitForBatchedUpdatesWithAct();

        // Then exits stay blocked until OpenApp completes, including when it returns no NVP
        closeReactNativeApp({shouldSetNVP: true, isTrackingGPS: false});
        expect(closeNativeAppSpy).not.toHaveBeenCalled();

        await Onyx.set(ONYXKEYS.IS_LOADING_APP, false);
        await waitForBatchedUpdatesWithAct();

        closeReactNativeApp({shouldSetNVP: true, isTrackingGPS: false});
        expect(closeNativeAppSpy).toHaveBeenCalledWith({shouldSetNVP: true});
    });

    it('re-blocks shouldSetNVP exits after a session switch until the new tryNewDot state resolves', async () => {
        // Given a resolved account that can exit before switching sessions
        await Onyx.multiSet({
            [ONYXKEYS.IS_LOADING_APP]: false,
            [ONYXKEYS.SESSION]: {
                accountID: 1,
                authToken: 'old-auth-token',
            },
            [ONYXKEYS.NVP_TRY_NEW_DOT]: {
                classicRedirect: {
                    dismissed: true,
                },
            },
        });
        await waitForBatchedUpdatesWithAct();

        closeReactNativeApp({shouldSetNVP: true, isTrackingGPS: false});
        expect(closeNativeAppSpy).toHaveBeenCalledWith({shouldSetNVP: true});

        jest.clearAllMocks();

        // When the account changes before its NVP subscription has delivered fresh state
        await Onyx.set(ONYXKEYS.SESSION, {
            accountID: 2,
            authToken: 'new-auth-token',
        });
        await waitForBatchedUpdatesWithAct();

        closeReactNativeApp({shouldSetNVP: true, isTrackingGPS: false});
        expect(closeNativeAppSpy).not.toHaveBeenCalled();

        // Then exits stay blocked until the replacement account's eligibility arrives
        await Onyx.set(ONYXKEYS.NVP_TRY_NEW_DOT, {
            classicRedirect: {
                dismissed: false,
            },
        });
        await waitForBatchedUpdatesWithAct();

        closeReactNativeApp({shouldSetNVP: true, isTrackingGPS: false});
        expect(closeNativeAppSpy).toHaveBeenCalledWith({shouldSetNVP: true});
    });

    it('allows an account restored after clearing to finish loading without another NVP update', async () => {
        // Given an initialized account whose session survives the clear during restoration
        await Onyx.multiSet({
            [ONYXKEYS.IS_LOADING_APP]: false,
            [ONYXKEYS.SESSION]: {accountID: 1, authToken: 'old-auth-token'},
            [ONYXKEYS.NVP_TRY_NEW_DOT]: {isLockedToNewApp: true},
        });
        await waitForBatchedUpdatesWithAct();
        await Onyx.set(ONYXKEYS.IS_LOADING_APP, true);
        await waitForBatchedUpdatesWithAct();
        await Onyx.clear([ONYXKEYS.SESSION, ONYXKEYS.IS_LOADING_APP]);
        await waitForBatchedUpdatesWithAct();

        // When restoration changes accounts after the cleared NVP callback has already run
        await Onyx.set(ONYXKEYS.SESSION, {accountID: 2, authToken: 'restored-auth-token'});
        await waitForBatchedUpdatesWithAct();
        closeReactNativeApp({shouldSetNVP: true, isTrackingGPS: false});
        expect(closeNativeAppSpy).not.toHaveBeenCalled();
        await Onyx.set(ONYXKEYS.IS_LOADING_APP, false);
        await waitForBatchedUpdatesWithAct();

        // Then a completed OpenApp with no optional NVP resolves eligibility instead of blocking forever
        closeReactNativeApp({shouldSetNVP: true, isTrackingGPS: false});
        expect(closeNativeAppSpy).toHaveBeenCalledWith({shouldSetNVP: true});
    });

    it('allows shouldSetNVP exits when NVP_TRY_NEW_DOT arrives before SESSION on initial app start', async () => {
        await Onyx.set(ONYXKEYS.IS_LOADING_APP, false);
        await waitForBatchedUpdatesWithAct();

        // Simulate mobile ordering: NVP fires before SESSION
        await Onyx.set(ONYXKEYS.NVP_TRY_NEW_DOT, {
            classicRedirect: {
                dismissed: false,
            },
        });
        await waitForBatchedUpdatesWithAct();

        // SESSION fires after NVP — this is the initial undefined → accountID transition
        await Onyx.set(ONYXKEYS.SESSION, {
            accountID: 1,
            authToken: 'auth-token',
        });
        await waitForBatchedUpdatesWithAct();

        // closeReactNativeApp should still work because the initial session load
        // must not blank the already-populated currentTryNewDot
        closeReactNativeApp({shouldSetNVP: true, isTrackingGPS: false});
        expect(closeNativeAppSpy).toHaveBeenCalledWith({shouldSetNVP: true});
    });

    it('preserves shouldSetNVP exits when the auth token rotates for the same session', async () => {
        await Onyx.multiSet({
            [ONYXKEYS.IS_LOADING_APP]: false,
            [ONYXKEYS.SESSION]: {
                accountID: 1,
                authToken: 'old-auth-token',
            },
            [ONYXKEYS.NVP_TRY_NEW_DOT]: {
                classicRedirect: {
                    dismissed: true,
                },
            },
        });
        await waitForBatchedUpdatesWithAct();

        closeReactNativeApp({shouldSetNVP: true, isTrackingGPS: false});
        expect(closeNativeAppSpy).toHaveBeenCalledWith({shouldSetNVP: true});

        jest.clearAllMocks();

        await Onyx.merge(ONYXKEYS.SESSION, {
            authToken: 'rotated-auth-token',
        });
        await waitForBatchedUpdatesWithAct();

        closeReactNativeApp({shouldSetNVP: true, isTrackingGPS: false});
        expect(closeNativeAppSpy).toHaveBeenCalledWith({shouldSetNVP: true});
    });

    it('preserves shouldSetNVP false exits for existing non-force-mobile flows', () => {
        closeReactNativeApp({shouldSetNVP: false, isTrackingGPS: false});

        expect(Navigation.clearPreloadedRoutes).toHaveBeenCalled();
        expect(closeNativeAppSpy).toHaveBeenCalledWith({shouldSetNVP: false});
    });

    it('treats settings that are not a JSON object as missing', async () => {
        // Given OldDot hands over settings text that parses to an array instead of an object
        jest.spyOn(HybridAppModule, 'getHybridAppSettings').mockResolvedValue('[]');

        // When NewDot reads the settings
        const settings = await getHybridAppSettings();

        // Then it gets null, so HybridAppHandler takes its missing-settings path instead of reading fields of an array
        expect(settings).toBeNull();
    });
});
