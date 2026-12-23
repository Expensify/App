import {renderHook} from '@testing-library/react-native';

import useRunAppIntent, {APP_INTENT_NAMES} from '@hooks/useRunAppIntent';

import {initGpsDraft} from '@libs/actions/GPSDraftDetails';
import {initMoneyRequest, setMoneyRequestMerchant, startDistanceRequest, startMoneyRequest} from '@libs/actions/IOU/MoneyRequest';
import {signOutAndRedirectToSignIn} from '@libs/actions/Session';
import type * as SessionActions from '@libs/actions/Session';
import {stopGpsTrip} from '@libs/GPSDraftDetailsUtils';
import runAfterClosingTopmostModal from '@libs/Navigation/helpers/runAfterClosingTopmostModal';
import Navigation from '@libs/Navigation/Navigation';

import CONST from '@src/CONST';
import ONYXKEYS from '@src/ONYXKEYS';
import ROUTES from '@src/ROUTES';

import type {AppIntentInvocation} from '@expensify/react-native-app-intents';

import {startLocationUpdatesAsync} from 'expo-location';
import Onyx from 'react-native-onyx';
import {checkLocationAccuracy} from 'react-native-permissions';

import waitForBatchedUpdates from '../utils/waitForBatchedUpdates';

const ACCOUNT_ID = 1;
const EMAIL = 'user@example.com';

jest.mock('expo-location', () => ({
    hasServicesEnabledAsync: jest.fn(() => Promise.resolve(true)),
    getForegroundPermissionsAsync: jest.fn(() => Promise.resolve({granted: true})),
    getBackgroundPermissionsAsync: jest.fn(() => Promise.resolve({granted: true})),
    hasStartedLocationUpdatesAsync: jest.fn(() => Promise.resolve(false)),
    startLocationUpdatesAsync: jest.fn(() => Promise.resolve()),
}));
jest.mock('@pages/iou/request/step/IOURequestStepDistanceGPS/const', () => ({
    BACKGROUND_LOCATION_TRACKING_TASK_NAME: 'background-location-tracking',
    BACKGROUND_LOCATION_TASK_OPTIONS: {},
}));
jest.mock('@pages/iou/request/step/IOURequestStepDistanceGPS/GPSNotifications', () => ({startGpsTripNotification: jest.fn()}));
jest.mock('@libs/actions/GPSDraftDetails', () => ({initGpsDraft: jest.fn()}));
jest.mock('@libs/GPSDraftDetailsUtils', () => ({...jest.requireActual<Record<string, unknown>>('@libs/GPSDraftDetailsUtils'), stopGpsTrip: jest.fn()}));
jest.mock('@libs/actions/IOU/MoneyRequest', () => ({
    clearMoneyRequest: jest.fn(),
    initMoneyRequest: jest.fn(),
    setMoneyRequestMerchant: jest.fn(),
    startDistanceRequest: jest.fn(),
    startMoneyRequest: jest.fn(),
}));
// The real helper runs, and a test can still make it report that the user kept an open form
jest.mock('@libs/Navigation/helpers/runAfterClosingTopmostModal', () => ({
    __esModule: true,
    default: jest.fn(jest.requireActual<{default: typeof runAfterClosingTopmostModal}>('@libs/Navigation/helpers/runAfterClosingTopmostModal').default),
}));
// The real module is loaded only when a test calls it: spreading it here would evaluate its import cycle too early
jest.mock('@libs/actions/Session', () => ({
    isAnonymousUser: (...args: Parameters<typeof SessionActions.isAnonymousUser>) => jest.requireActual<typeof SessionActions>('@libs/actions/Session').isAnonymousUser(...args),
    signOutAndRedirectToSignIn: jest.fn(),
}));
jest.mock('@libs/Navigation/Navigation', () => ({
    navigate: jest.fn(),
    dismissModal: jest.fn(),
    isTopmostRouteModalScreen: jest.fn(() => false),
}));
jest.mock('@hooks/useLocalize', () => () => ({translate: jest.fn()}));

function buildInvocation(name: string, params: Record<string, unknown> = {}): AppIntentInvocation {
    return {id: name, name, params, createdAt: 0};
}

function getGpsRoute(reportID: string) {
    return ROUTES.DISTANCE_REQUEST_CREATE_TAB_GPS.getRoute(CONST.IOU.ACTION.CREATE, CONST.IOU.TYPE.CREATE, CONST.IOU.OPTIMISTIC_TRANSACTION_ID, reportID);
}

async function runAppIntent(invocation: AppIntentInvocation) {
    const {result} = renderHook(() => useRunAppIntent());
    await result.current(invocation);
}

beforeAll(() => {
    Onyx.init({keys: ONYXKEYS});
    return waitForBatchedUpdates();
});

beforeEach(async () => {
    jest.clearAllMocks();
    await Onyx.clear();
    await Onyx.set(ONYXKEYS.SESSION, {email: EMAIL, accountID: ACCOUNT_ID});
    await Onyx.set(ONYXKEYS.CURRENCY_LIST, {
        EUR: {symbol: '€', name: 'Euro', ISO4217: '978'},
        ADP: {symbol: 'ADP', name: 'Andorran Peseta', ISO4217: '020', retired: true},
    });
    await waitForBatchedUpdates();
});

describe('useRunAppIntent', () => {
    it('opens a stopped trip that was not saved instead of starting a new one over it', async () => {
        // Given a trip the user stopped but has not saved yet
        await Onyx.set(ONYXKEYS.GPS_DRAFT_DETAILS, {gpsPoints: [[{lat: 1, long: 1}]], distanceInMeters: 0, isTracking: false, reportID: 'stopped'});

        // When Siri is asked to start a trip
        await runAppIntent(buildInvocation(APP_INTENT_NAMES.START_TRIP));

        // Then the stopped trip opens as it is, because starting over would overwrite its points and keep its old trim
        expect(initGpsDraft).not.toHaveBeenCalled();
        expect(startLocationUpdatesAsync).not.toHaveBeenCalled();
        expect(Navigation.navigate).toHaveBeenCalledWith(getGpsRoute('stopped'));
    });

    it('starts tracking right away when every location permission is already granted', async () => {
        // Given no trip and full location access
        // When Siri is asked to start a trip
        await runAppIntent(buildInvocation(APP_INTENT_NAMES.START_TRIP));

        // Then tracking starts for the signed-in account, as the Start button on the GPS screen would start it
        expect(startLocationUpdatesAsync).toHaveBeenCalledTimes(1);
        expect(initGpsDraft).toHaveBeenCalledWith(expect.any(String), expect.any(String), ACCOUNT_ID);
    });

    it('starts no trip when the user keeps the form that was open', async () => {
        // Given a form with unsaved changes that the user chooses to keep
        jest.mocked(runAfterClosingTopmostModal).mockResolvedValueOnce(false);

        // When Siri is asked to start a trip
        await runAppIntent(buildInvocation(APP_INTENT_NAMES.START_TRIP));

        // Then nothing is recorded in the background, since the user stayed on the form instead of opening the trip
        expect(startLocationUpdatesAsync).not.toHaveBeenCalled();
        expect(initGpsDraft).not.toHaveBeenCalled();
        expect(startDistanceRequest).not.toHaveBeenCalled();
    });

    it('only opens the GPS screen when location is approximate', async () => {
        // Given location access without precise location, which the GPS screen asks for before it starts a trip
        jest.mocked(checkLocationAccuracy).mockResolvedValueOnce('reduced');

        // When Siri is asked to start a trip
        await runAppIntent(buildInvocation(APP_INTENT_NAMES.START_TRIP));

        // Then nothing is tracked, and the GPS screen opens so its Start button can ask for precise location
        expect(startLocationUpdatesAsync).not.toHaveBeenCalled();
        expect(initGpsDraft).not.toHaveBeenCalled();
        expect(startDistanceRequest).toHaveBeenCalledTimes(1);
    });

    it('stops a running trip and opens it so the user can save the distance expense', async () => {
        // Given a trip that is recording
        const gpsPoints = [[{lat: 1, long: 1}]];
        await Onyx.set(ONYXKEYS.GPS_DRAFT_DETAILS, {gpsPoints, distanceInMeters: 0, isTracking: true, reportID: 'running'});

        // When Siri is asked to stop the trip
        await runAppIntent(buildInvocation(APP_INTENT_NAMES.STOP_TRIP));

        // Then tracking stops with the recorded points, and the trip opens where the user saves it
        expect(stopGpsTrip).toHaveBeenCalledWith(expect.any(Boolean), gpsPoints);
        expect(Navigation.navigate).toHaveBeenCalledWith(getGpsRoute('running'));
    });

    it('opens a manual expense with the amount, currency and merchant Siri collected', async () => {
        // Given what the user told Siri
        // When the request runs
        await runAppIntent(buildInvocation(APP_INTENT_NAMES.LOG_EXPENSE, {amount: 12.5, currency: 'EUR', merchant: ' Starbucks '}));

        // Then the draft holds the amount in cents and the currency, and the merchant without the stray spaces
        expect(initMoneyRequest).toHaveBeenCalledWith(expect.objectContaining({defaultAmount: 1250, overrideCurrency: 'EUR'}));
        expect(setMoneyRequestMerchant).toHaveBeenCalledWith(CONST.IOU.OPTIMISTIC_TRANSACTION_ID, 'Starbucks', true);
        expect(Navigation.navigate).toHaveBeenCalledTimes(1);
    });

    it.each([
        ['a retired currency, which the iOS currency picker offers first', 'ADP'],
        ['a currency Expensify does not offer', 'XXX'],
    ])('drops %s and keeps the amount', async (_description, currency) => {
        // Given a currency from Siri that Expensify can't use
        // When the request runs
        await runAppIntent(buildInvocation(APP_INTENT_NAMES.LOG_EXPENSE, {amount: 12.5, currency, merchant: 'Starbucks'}));

        // Then the expense keeps the default currency, since the expense would otherwise be saved in a currency the user can't pick
        expect(initMoneyRequest).toHaveBeenCalledWith(expect.objectContaining({defaultAmount: 1250, overrideCurrency: undefined}));
    });

    it('leaves the amount and currency out when no amount was given', async () => {
        // Given a request with a zero amount, which Shortcuts sends when the field was left empty
        // When the request runs
        await runAppIntent(buildInvocation(APP_INTENT_NAMES.LOG_EXPENSE, {amount: 0, currency: 'EUR', merchant: 'Starbucks'}));

        // Then the user types the amount, in the default currency rather than the one that came with the zero
        expect(initMoneyRequest).toHaveBeenCalledWith(expect.objectContaining({defaultAmount: undefined, overrideCurrency: undefined}));
    });

    it('sends an anonymous session to sign in instead of running the request', async () => {
        // Given an anonymous session, which every create button sends to sign in first
        await Onyx.set(ONYXKEYS.SESSION, {authTokenType: CONST.AUTH_TOKEN_TYPES.ANONYMOUS});

        // When Siri is asked to scan a receipt
        await runAppIntent(buildInvocation(APP_INTENT_NAMES.SCAN_RECEIPT));

        // Then the user is asked to sign in, and no expense flow opens
        expect(signOutAndRedirectToSignIn).toHaveBeenCalledTimes(1);
        expect(startMoneyRequest).not.toHaveBeenCalled();
    });
});
