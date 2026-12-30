/* eslint-disable @typescript-eslint/no-unsafe-assignment */
/* eslint-disable @typescript-eslint/no-unsafe-member-access */
/* eslint-disable @typescript-eslint/no-unsafe-call */
/* eslint-disable @typescript-eslint/no-unsafe-return */
/* eslint-disable @typescript-eslint/no-non-null-assertion */
import {act, fireEvent, render, screen} from '@testing-library/react-native';

import {CurrentUserPersonalDetailsProvider} from '@components/CurrentUserPersonalDetailsProvider';
import OnyxListItemProvider from '@components/OnyxListItemProvider';

import DistanceRequestUtils from '@libs/DistanceRequestUtils';
import createDynamicRoute from '@libs/Navigation/helpers/dynamicRoutesUtils/createDynamicRoute';
import {roundToTwoDecimalPlaces} from '@libs/NumberUtils';

import DynamicIOURequestStepDistance from '@pages/iou/request/step/DynamicIOURequestStepDistance';

import CONST from '@src/CONST';
import ONYXKEYS from '@src/ONYXKEYS';
import type {Route} from '@src/ROUTES';
import ROUTES, {DYNAMIC_ROUTES} from '@src/ROUTES';
import SCREENS from '@src/SCREENS';
import type {Report, Transaction} from '@src/types/onyx';

import React from 'react';
import Onyx from 'react-native-onyx';

import type * as IOU from '../../src/libs/actions/IOU';

import createRandomTransaction from '../utils/collections/transaction';
import createMock from '../utils/createMock';
import {signInWithTestUser} from '../utils/TestHelper';
import waitForBatchedUpdates from '../utils/waitForBatchedUpdates';
import waitForBatchedUpdatesWithAct from '../utils/waitForBatchedUpdatesWithAct';

jest.mock('@rnmapbox/maps', () => ({
    default: jest.fn(),
    MarkerView: jest.fn(),
    setAccessToken: jest.fn(),
}));

jest.mock('@components/LocaleContext', () => {
    const React2 = require('react');

    const defaultContextValue = {
        translate: (path: string) => path,
        numberFormat: (number: number) => String(number),
        getLocalDateFromDatetime: () => new Date(),
        datetimeToRelative: () => '',
        datetimeToCalendarTime: () => '',
        formatPhoneNumber: (phone: string) => phone,
        toLocaleDigit: (digit: string) => digit,
        toLocaleOrdinal: (number: number) => String(number),
        fromLocaleDigit: (localeDigit: string) => localeDigit,
        localeCompare: (a: string, b: string) => a.localeCompare(b),
        formatTravelDate: () => '',
        preferredLocale: 'en',
    };

    const LocaleContext = React2.createContext(defaultContextValue);

    return {
        __esModule: true,
        default: LocaleContext,
    };
});

jest.mock('@libs/actions/IOU', () => {
    const actual = jest.requireActual<typeof IOU>('@libs/actions/IOU');
    return {
        ...actual,
        requestMoney: jest.fn(() => ({iouReport: undefined})),
        trackExpense: jest.fn(),
    };
});

jest.mock('@libs/actions/IOU/UpdateMoneyRequest', () => ({
    updateMoneyRequestDistance: jest.fn(),
}));

jest.mock('@libs/actions/IOU/MoneyRequest', () => ({
    handleMoneyRequestStepDistanceNavigation: jest.fn(),
    getMoneyRequestParticipantsFromReport: jest.fn(() => []),
    getMoneyRequestParticipantOptions: jest.fn(() => []),
    setMoneyRequestDistance: jest.fn(),
    clearMoneyRequestDistance: jest.fn(),
    clearReusedRoute: jest.fn(),
}));

jest.mock('@libs/actions/MapboxToken', () => ({
    init: jest.fn(),
    stop: jest.fn(),
}));

jest.mock('@libs/actions/Transaction', () => ({
    openDraftDistanceExpense: jest.fn(),
    removeWaypoint: jest.fn(() => Promise.resolve()),
    updateWaypoints: jest.fn(() => Promise.resolve()),
    getRoute: jest.fn(),
}));

jest.mock('@libs/actions/TransactionEdit', () => ({
    createBackupTransaction: jest.fn(),
    removeBackupTransaction: jest.fn(),
    restoreOriginalTransactionFromBackup: jest.fn(),
}));

jest.mock('@components/ProductTrainingContext', () => ({
    useProductTrainingContext: () => [false],
}));

jest.mock('@libs/Navigation/OnyxTabNavigator', () => {
    const React2 = require('react');
    const OnyxTabNavigator = ({children}: {children: React.ReactNode}) => React2.createElement(React2.Fragment, null, children);
    const TopTab = {
        Screen: ({children}: {children: () => React.ReactNode}) => React2.createElement(React2.Fragment, null, typeof children === 'function' ? children() : children),
    };
    const TabScreenWithFocusTrapWrapper = ({children}: {children: React.ReactNode}) => React2.createElement(React2.Fragment, null, children);
    return {
        __esModule: true,
        default: OnyxTabNavigator,
        TopTab,
        TabScreenWithFocusTrapWrapper,
    };
});
jest.mock('@hooks/useShowNotFoundPageInIOUStep', () => () => false);
jest.mock('@src/hooks/useResponsiveLayout');
jest.mock('@hooks/useEnvironment', () => () => ({environment: 'development', environmentURL: '', isProduction: false, isDevelopment: true}));

jest.mock('@libs/Navigation/navigationRef', () => ({
    getCurrentRoute: jest.fn(() => ({
        name: 'Dynamic_Money_Request_Step_Distance',
        params: {},
    })),
    getState: jest.fn(() => ({})),
    isReady: jest.fn(() => false),
    addListener: jest.fn(() => jest.fn()),
}));

jest.mock('@hooks/useDynamicBackPath', () => ({
    __esModule: true,
    default: () => 'r/1',
}));

jest.mock('@libs/Navigation/Navigation', () => {
    const mockRef = {
        getCurrentRoute: jest.fn(() => ({
            name: 'Money_Request_Step_Distance',
            params: {},
        })),
        getState: jest.fn(() => ({})),
    };
    return {
        navigate: jest.fn(),
        goBack: jest.fn(),
        closeRHPFlow: jest.fn(),
        dismissModalWithReport: jest.fn(),
        navigationRef: mockRef,
        setNavigationActionToMicrotaskQueue: jest.fn((callback: () => void) => callback()),
        getReportRouteByID: jest.fn(() => undefined),
        removeScreenByKey: jest.fn(),
        getActiveRouteWithoutParams: jest.fn(() => ''),
        isNavigationReady: jest.fn(() => Promise.resolve()),
        getActiveRoute: jest.fn(() => ''),
    };
});

jest.mock('@react-navigation/native', () => {
    const mockRef = {
        getCurrentRoute: jest.fn(() => ({
            name: 'Money_Request_Step_Distance',
            params: {},
        })),
        getState: jest.fn(() => ({})),
    };
    return {
        ...jest.requireActual<Record<string, unknown>>('@react-navigation/native'),
        createNavigationContainerRef: jest.fn(() => mockRef),
        useIsFocused: () => true,
        useNavigation: () => ({navigate: jest.fn(), addListener: jest.fn()}),
        useFocusEffect: jest.fn(),
        usePreventRemove: jest.fn(),
        useRoute: jest.fn(() => ({name: 'Money_Request_Step_Distance'})),
    };
});

// Mock DistanceRequestFooter to avoid Mapbox rendering issues
jest.mock('@components/DistanceRequest/DistanceRequestFooter', () => {
    return () => null;
});

jest.mock('@hooks/useScreenWrapperTransitionStatus', () => ({
    __esModule: true,
    default: () => ({didScreenTransitionEnd: true}),
}));

const ACCOUNT_ID = 1;
const ACCOUNT_LOGIN = 'test@user.com';
const REPORT_ID = 'report-1';
const TRANSACTION_ID = 'txn-1';
const POLICY_ID = 'policy-1';
const PARTICIPANT_ACCOUNT_ID = 2;
type IOURequestStepDistanceProps = React.ComponentProps<typeof DynamicIOURequestStepDistance>;

const mockNavigation = createMock<IOURequestStepDistanceProps['navigation']>({isFocused: () => true});
const createRoute = (action: IOURequestStepDistanceProps['route']['params']['action']): IOURequestStepDistanceProps['route'] =>
    createMock<IOURequestStepDistanceProps['route']>({
        key: 'Money_Request_Step_Distance-test',
        name: SCREENS.MONEY_REQUEST.DYNAMIC_STEP_DISTANCE,
        params: {
            action,
            iouType: CONST.IOU.TYPE.SUBMIT,
            reportID: REPORT_ID,
            transactionID: TRANSACTION_ID,
        },
    });

function createTestReport(): Report {
    return {
        reportID: REPORT_ID,
        chatType: CONST.REPORT.CHAT_TYPE.DOMAIN_ALL,
        ownerAccountID: ACCOUNT_ID,
        stateNum: CONST.REPORT.STATE_NUM.OPEN,
        statusNum: CONST.REPORT.STATUS_NUM.OPEN,
        isPinned: false,
        lastVisibleActionCreated: '',
        lastReadTime: '',
        participants: {
            [ACCOUNT_ID]: {notificationPreference: CONST.REPORT.NOTIFICATION_PREFERENCE.ALWAYS, role: CONST.REPORT.ROLE.MEMBER},
            [PARTICIPANT_ACCOUNT_ID]: {notificationPreference: CONST.REPORT.NOTIFICATION_PREFERENCE.ALWAYS, role: CONST.REPORT.ROLE.MEMBER},
        },
    };
}

function createDistanceTransaction(overrides?: Partial<Transaction>): Transaction {
    const transaction = createRandomTransaction(1);
    return {
        ...transaction,
        transactionID: TRANSACTION_ID,
        reportID: REPORT_ID,
        iouRequestType: CONST.IOU.REQUEST_TYPE.DISTANCE,
        comment: {
            ...transaction.comment,
            waypoints: {
                waypoint0: {address: '123 Main St', lat: 40.7128, lng: -74.006, keyForList: 'start_waypoint'},
                waypoint1: {address: '456 Oak Ave', lat: 40.7589, lng: -73.9851, keyForList: 'stop_waypoint'},
            },
            customUnit: {
                customUnitID: 'test-unit-id',
                customUnitRateID: 'test-rate-id',
                name: 'Distance',
                distanceUnit: CONST.CUSTOM_UNITS.DISTANCE_UNIT_MILES,
                quantity: 100,
            },
            ...overrides?.comment,
        },
        ...overrides,
    };
}

function renderEditMode() {
    return render(
        <OnyxListItemProvider>
            <CurrentUserPersonalDetailsProvider>
                <DynamicIOURequestStepDistance
                    route={createRoute(CONST.IOU.ACTION.EDIT)}
                    navigation={mockNavigation}
                />
            </CurrentUserPersonalDetailsProvider>
        </OnyxListItemProvider>,
    );
}

// The `common.distance` label matches both the header title <Text> and the manual distance <TextInput>, so pick the input.
function getDistanceInput() {
    const input = screen.getAllByLabelText(/common\.distance/).find((element) => 'value' in element.props);
    if (!input) {
        throw new Error('The manual distance input did not render');
    }
    return input;
}

describe('IOURequestStepDistance - draft transactions coverage', () => {
    beforeAll(() => {
        Onyx.init({
            keys: ONYXKEYS,
            evictableKeys: [ONYXKEYS.COLLECTION.REPORT_ACTIONS],
        });
    });

    beforeEach(async () => {
        jest.clearAllMocks();
        await Onyx.clear();
        await waitForBatchedUpdates();
    });

    it('should render and read draftTransactionIDs from Onyx', async () => {
        await signInWithTestUser(ACCOUNT_ID, ACCOUNT_LOGIN);

        const transaction = createDistanceTransaction();
        const report = createTestReport();

        await act(async () => {
            await Onyx.merge(`${ONYXKEYS.COLLECTION.REPORT}${REPORT_ID}`, report);
            await Onyx.merge(`${ONYXKEYS.COLLECTION.TRANSACTION_DRAFT}${TRANSACTION_ID}`, transaction);
        });

        render(
            <OnyxListItemProvider>
                <CurrentUserPersonalDetailsProvider>
                    <DynamicIOURequestStepDistance
                        route={createRoute(CONST.IOU.ACTION.CREATE)}
                        navigation={mockNavigation}
                    />
                </CurrentUserPersonalDetailsProvider>
            </OnyxListItemProvider>,
        );

        await waitForBatchedUpdatesWithAct();

        // Component rendered successfully with draftTransactionIDs loaded from Onyx
        // When isCreatingNewRequest is true, StepScreenWrapper doesn't use ScreenWrapper so testID isn't set
        // Verify component rendered by checking for waypoint content
        expect(screen.getByLabelText(/123 Main St/)).toBeTruthy();
    });

    it('should render with multiple draft transactions in Onyx', async () => {
        await signInWithTestUser(ACCOUNT_ID, ACCOUNT_LOGIN);

        const transaction = createDistanceTransaction();
        const draftTransaction2 = createRandomTransaction(2);
        const report = createTestReport();

        await act(async () => {
            await Onyx.merge(`${ONYXKEYS.COLLECTION.REPORT}${REPORT_ID}`, report);
            await Onyx.merge(`${ONYXKEYS.COLLECTION.TRANSACTION_DRAFT}${TRANSACTION_ID}`, transaction);
            await Onyx.merge(`${ONYXKEYS.COLLECTION.TRANSACTION_DRAFT}${draftTransaction2.transactionID}`, draftTransaction2);
        });

        render(
            <OnyxListItemProvider>
                <CurrentUserPersonalDetailsProvider>
                    <DynamicIOURequestStepDistance
                        route={createRoute(CONST.IOU.ACTION.CREATE)}
                        navigation={mockNavigation}
                    />
                </CurrentUserPersonalDetailsProvider>
            </OnyxListItemProvider>,
        );

        await waitForBatchedUpdatesWithAct();

        // Component rendered with multiple draft transaction IDs available
        expect(screen.getByLabelText(/123 Main St/)).toBeTruthy();
    });
});

describe('IOURequestStepDistance - submitManualDistance', () => {
    const {updateMoneyRequestDistance} = jest.requireMock<{updateMoneyRequestDistance: jest.Mock}>('@libs/actions/IOU/UpdateMoneyRequest');

    beforeAll(() => {
        Onyx.init({
            keys: ONYXKEYS,
            evictableKeys: [ONYXKEYS.COLLECTION.REPORT_ACTIONS],
        });
    });

    beforeEach(async () => {
        jest.clearAllMocks();
        await Onyx.clear();
        await waitForBatchedUpdates();
    });

    it('should render both Map and Manual tabs when creating a map distance expense', async () => {
        // Given a draft the user started on the Map tab, which is the only kind whose route distance can be overridden
        await signInWithTestUser(ACCOUNT_ID, ACCOUNT_LOGIN);
        const transaction = createDistanceTransaction({iouRequestType: CONST.IOU.REQUEST_TYPE.DISTANCE_MAP});
        const report = createTestReport();

        await act(async () => {
            await Onyx.merge(`${ONYXKEYS.COLLECTION.REPORT}${REPORT_ID}`, report);
            await Onyx.merge(`${ONYXKEYS.COLLECTION.TRANSACTION_DRAFT}${TRANSACTION_ID}`, transaction);
            await Onyx.merge(ONYXKEYS.IS_LOADING_APP, false);
        });

        // When the distance step opens in the create flow
        render(
            <OnyxListItemProvider>
                <CurrentUserPersonalDetailsProvider>
                    <DynamicIOURequestStepDistance
                        route={createRoute(CONST.IOU.ACTION.CREATE)}
                        navigation={mockNavigation}
                    />
                </CurrentUserPersonalDetailsProvider>
            </OnyxListItemProvider>,
        );
        await waitForBatchedUpdatesWithAct();

        // Then the waypoints and the distance field are both there, because the user can now correct the mileage
        // before the expense exists rather than only after creating it
        expect(screen.getByLabelText(/123 Main St/)).toBeTruthy();
        expect(getDistanceInput()).toBeTruthy();
    });

    it('should not render the Manual tab when the draft is not a map distance expense', async () => {
        // Given a draft the user started on the Manual tab, which has no route to override in the first place
        await signInWithTestUser(ACCOUNT_ID, ACCOUNT_LOGIN);

        await act(async () => {
            await Onyx.merge(`${ONYXKEYS.COLLECTION.REPORT}${REPORT_ID}`, createTestReport());
            await Onyx.merge(`${ONYXKEYS.COLLECTION.TRANSACTION_DRAFT}${TRANSACTION_ID}`, createDistanceTransaction({iouRequestType: CONST.IOU.REQUEST_TYPE.DISTANCE_MANUAL}));
            await Onyx.merge(ONYXKEYS.IS_LOADING_APP, false);
        });

        // When the distance step opens
        render(
            <OnyxListItemProvider>
                <CurrentUserPersonalDetailsProvider>
                    <DynamicIOURequestStepDistance
                        route={createRoute(CONST.IOU.ACTION.CREATE)}
                        navigation={mockNavigation}
                    />
                </CurrentUserPersonalDetailsProvider>
            </OnyxListItemProvider>,
        );
        await waitForBatchedUpdatesWithAct();

        // Then only the waypoints render, because a draft that never had a route has nothing to override
        expect(screen.getByLabelText(/123 Main St/)).toBeTruthy();
        expect(screen.queryAllByLabelText(/common\.distance/).some((element) => 'value' in element.props)).toBe(false);
    });

    it('should not render the Manual tab when the destination workspace excludes commutes', async () => {
        // Given a map draft headed for a workspace that deducts a fixed commute from every trip
        await signInWithTestUser(ACCOUNT_ID, ACCOUNT_LOGIN);

        await act(async () => {
            await Onyx.merge(`${ONYXKEYS.COLLECTION.POLICY}${POLICY_ID}`, {
                id: POLICY_ID,
                commuterExclusions: {method: CONST.POLICY.COMMUTER_EXCLUSION_METHOD.FIXED_DISTANCE, fixedDistance: 5, fixedDistanceUnit: CONST.CUSTOM_UNITS.DISTANCE_UNIT_MILES},
            });
            await Onyx.merge(`${ONYXKEYS.COLLECTION.REPORT}${REPORT_ID}`, {...createTestReport(), policyID: POLICY_ID});
            await Onyx.merge(`${ONYXKEYS.COLLECTION.TRANSACTION_DRAFT}${TRANSACTION_ID}`, createDistanceTransaction({iouRequestType: CONST.IOU.REQUEST_TYPE.DISTANCE_MAP}));
            await Onyx.merge(ONYXKEYS.IS_LOADING_APP, false);
        });

        // When the distance step opens
        render(
            <OnyxListItemProvider>
                <CurrentUserPersonalDetailsProvider>
                    <DynamicIOURequestStepDistance
                        route={createRoute(CONST.IOU.ACTION.CREATE)}
                        navigation={mockNavigation}
                    />
                </CurrentUserPersonalDetailsProvider>
            </OnyxListItemProvider>,
        );
        await waitForBatchedUpdatesWithAct();

        // Then the Manual tab is gone, matching the rule the Distance start page already applies: a typed distance
        // cannot honor the commute deduction, so the server would flag the amount as differing from the calculated one
        expect(screen.getByLabelText(/123 Main St/)).toBeTruthy();
        expect(screen.queryAllByLabelText(/common\.distance/).some((element) => 'value' in element.props)).toBe(false);
    });

    it('should not render the Manual tab when the destination workspace requires GPS or map entry', async () => {
        // Given a map draft headed for a workspace that only accepts distances from the map or GPS
        await signInWithTestUser(ACCOUNT_ID, ACCOUNT_LOGIN);

        await act(async () => {
            await Onyx.merge(`${ONYXKEYS.COLLECTION.POLICY}${POLICY_ID}`, {id: POLICY_ID, requireMapOrGPS: true});
            await Onyx.merge(`${ONYXKEYS.COLLECTION.REPORT}${REPORT_ID}`, {...createTestReport(), policyID: POLICY_ID});
            await Onyx.merge(`${ONYXKEYS.COLLECTION.TRANSACTION_DRAFT}${TRANSACTION_ID}`, createDistanceTransaction({iouRequestType: CONST.IOU.REQUEST_TYPE.DISTANCE_MAP}));
            await Onyx.merge(ONYXKEYS.IS_LOADING_APP, false);
        });

        // When the distance step opens
        render(
            <OnyxListItemProvider>
                <CurrentUserPersonalDetailsProvider>
                    <DynamicIOURequestStepDistance
                        route={createRoute(CONST.IOU.ACTION.CREATE)}
                        navigation={mockNavigation}
                    />
                </CurrentUserPersonalDetailsProvider>
            </OnyxListItemProvider>,
        );
        await waitForBatchedUpdatesWithAct();

        // Then the Manual tab is gone, because the start page already hides it for this setting and a typed distance
        // here would get around the rule
        expect(screen.getByLabelText(/123 Main St/)).toBeTruthy();
        expect(screen.queryAllByLabelText(/common\.distance/).some((element) => 'value' in element.props)).toBe(false);
    });

    it('should drop a manually entered distance when saving from the Map tab', async () => {
        // Given a map draft with a route of 100 mi and 29 mi typed earlier on the Manual tab
        const {clearMoneyRequestDistance} = jest.requireMock<{clearMoneyRequestDistance: jest.Mock}>('@libs/actions/IOU/MoneyRequest');
        await signInWithTestUser(ACCOUNT_ID, ACCOUNT_LOGIN);

        await act(async () => {
            await Onyx.merge(`${ONYXKEYS.COLLECTION.REPORT}${REPORT_ID}`, createTestReport());
            await Onyx.merge(`${ONYXKEYS.COLLECTION.TRANSACTION_DRAFT}${TRANSACTION_ID}`, createDistanceTransaction({iouRequestType: CONST.IOU.REQUEST_TYPE.DISTANCE_MAP}));
            await Onyx.merge(`${ONYXKEYS.COLLECTION.TRANSACTION_DRAFT}${TRANSACTION_ID}`, {
                comment: {customUnit: {quantity: 29}},
                routes: {
                    route0: {
                        distance: DistanceRequestUtils.convertToDistanceInMeters(100, CONST.CUSTOM_UNITS.DISTANCE_UNIT_MILES),
                        geometry: {
                            coordinates: [
                                [0, 0],
                                [1, 1],
                            ],
                        },
                    },
                },
            });
            await Onyx.merge(ONYXKEYS.IS_LOADING_APP, false);
        });

        render(
            <OnyxListItemProvider>
                <CurrentUserPersonalDetailsProvider>
                    <DynamicIOURequestStepDistance
                        route={createRoute(CONST.IOU.ACTION.CREATE)}
                        navigation={mockNavigation}
                    />
                </CurrentUserPersonalDetailsProvider>
            </OnyxListItemProvider>,
        );
        await waitForBatchedUpdatesWithAct();

        // When the Map tab is saved
        fireEvent.press(screen.getAllByText('common.save').at(0)!);

        // Then the typed distance is cleared, because saving the Map tab means the expense should use the route
        expect(clearMoneyRequestDistance).toHaveBeenCalledWith(TRANSACTION_ID, true);
    });

    it('should keep the route distance when saving from the Map tab without a manual distance', async () => {
        // Given a map draft whose quantity is the route distance, as it is after picking a route on the map
        const {clearMoneyRequestDistance} = jest.requireMock<{clearMoneyRequestDistance: jest.Mock}>('@libs/actions/IOU/MoneyRequest');
        await signInWithTestUser(ACCOUNT_ID, ACCOUNT_LOGIN);

        await act(async () => {
            await Onyx.merge(`${ONYXKEYS.COLLECTION.REPORT}${REPORT_ID}`, createTestReport());
            await Onyx.merge(`${ONYXKEYS.COLLECTION.TRANSACTION_DRAFT}${TRANSACTION_ID}`, createDistanceTransaction({iouRequestType: CONST.IOU.REQUEST_TYPE.DISTANCE_MAP}));
            await Onyx.merge(`${ONYXKEYS.COLLECTION.TRANSACTION_DRAFT}${TRANSACTION_ID}`, {
                routes: {
                    route0: {
                        distance: DistanceRequestUtils.convertToDistanceInMeters(100, CONST.CUSTOM_UNITS.DISTANCE_UNIT_MILES),
                        geometry: {
                            coordinates: [
                                [0, 0],
                                [1, 1],
                            ],
                        },
                    },
                },
            });
            await Onyx.merge(ONYXKEYS.IS_LOADING_APP, false);
        });

        render(
            <OnyxListItemProvider>
                <CurrentUserPersonalDetailsProvider>
                    <DynamicIOURequestStepDistance
                        route={createRoute(CONST.IOU.ACTION.CREATE)}
                        navigation={mockNavigation}
                    />
                </CurrentUserPersonalDetailsProvider>
            </OnyxListItemProvider>,
        );
        await waitForBatchedUpdatesWithAct();

        // When the Map tab is saved
        fireEvent.press(screen.getAllByText('common.save').at(0)!);

        // Then nothing is cleared, because the quantity already is the route distance
        expect(clearMoneyRequestDistance).not.toHaveBeenCalled();
    });

    it('should keep a reused route distance when saving from the Map tab with no route to fall back to', async () => {
        // Given a route reused offline, so the draft has its saved distance but no fetched route and no route distance
        const {clearMoneyRequestDistance} = jest.requireMock<{clearMoneyRequestDistance: jest.Mock}>('@libs/actions/IOU/MoneyRequest');
        await signInWithTestUser(ACCOUNT_ID, ACCOUNT_LOGIN);

        await act(async () => {
            await Onyx.merge(`${ONYXKEYS.COLLECTION.REPORT}${REPORT_ID}`, createTestReport());
            await Onyx.merge(
                `${ONYXKEYS.COLLECTION.TRANSACTION_DRAFT}${TRANSACTION_ID}`,
                createDistanceTransaction({iouRequestType: CONST.IOU.REQUEST_TYPE.DISTANCE_MAP, isReusedRoute: true}),
            );
            await Onyx.merge(`${ONYXKEYS.COLLECTION.TRANSACTION_DRAFT}${TRANSACTION_ID}`, {comment: {customUnit: {quantity: 41}}});
            await Onyx.merge(ONYXKEYS.IS_LOADING_APP, false);
        });

        render(
            <OnyxListItemProvider>
                <CurrentUserPersonalDetailsProvider>
                    <DynamicIOURequestStepDistance
                        route={createRoute(CONST.IOU.ACTION.CREATE)}
                        navigation={mockNavigation}
                    />
                </CurrentUserPersonalDetailsProvider>
            </OnyxListItemProvider>,
        );
        await waitForBatchedUpdatesWithAct();

        // When the Map tab is saved
        fireEvent.press(screen.getAllByText('common.save').at(0)!);

        // Then the distance is kept, because clearing it would leave the expense with no distance and a zero amount
        expect(clearMoneyRequestDistance).not.toHaveBeenCalled();
    });

    it('should stop treating the draft as a reused route once a distance is typed', async () => {
        // Given a reused route draft, whose seeded quantity is not treated as typed when there is no route data
        const {clearReusedRoute} = jest.requireMock<{clearReusedRoute: jest.Mock}>('@libs/actions/IOU/MoneyRequest');
        await signInWithTestUser(ACCOUNT_ID, ACCOUNT_LOGIN);

        await act(async () => {
            await Onyx.merge(`${ONYXKEYS.COLLECTION.REPORT}${REPORT_ID}`, createTestReport());
            await Onyx.merge(
                `${ONYXKEYS.COLLECTION.TRANSACTION_DRAFT}${TRANSACTION_ID}`,
                createDistanceTransaction({iouRequestType: CONST.IOU.REQUEST_TYPE.DISTANCE_MAP, isReusedRoute: true}),
            );
            await Onyx.merge(ONYXKEYS.IS_LOADING_APP, false);
        });

        render(
            <OnyxListItemProvider>
                <CurrentUserPersonalDetailsProvider>
                    <DynamicIOURequestStepDistance
                        route={createRoute(CONST.IOU.ACTION.CREATE)}
                        navigation={mockNavigation}
                    />
                </CurrentUserPersonalDetailsProvider>
            </OnyxListItemProvider>,
        );
        await waitForBatchedUpdatesWithAct();

        // When a distance is typed on the Manual tab and saved
        fireEvent.changeText(getDistanceInput(), '12');
        fireEvent.press(screen.getAllByText('common.save').at(-1)!);

        // Then the reused route flag is cleared, so the typed value still counts as typed and reaches the server
        expect(clearReusedRoute).toHaveBeenCalledWith(TRANSACTION_ID);
    });

    it('should keep a manually entered distance when returning to confirmation', async () => {
        // Given a map draft opened from the confirmation step, where a backup of the original transaction is held
        const {restoreOriginalTransactionFromBackup, removeBackupTransaction} = jest.requireMock<{
            restoreOriginalTransactionFromBackup: jest.Mock;
            removeBackupTransaction: jest.Mock;
        }>('@libs/actions/TransactionEdit');
        await signInWithTestUser(ACCOUNT_ID, ACCOUNT_LOGIN);

        await act(async () => {
            await Onyx.merge(`${ONYXKEYS.COLLECTION.REPORT}${REPORT_ID}`, createTestReport());
            await Onyx.merge(`${ONYXKEYS.COLLECTION.TRANSACTION_DRAFT}${TRANSACTION_ID}`, createDistanceTransaction({iouRequestType: CONST.IOU.REQUEST_TYPE.DISTANCE_MAP}));
            await Onyx.merge(ONYXKEYS.IS_LOADING_APP, false);
        });

        const {unmount} = render(
            <OnyxListItemProvider>
                <CurrentUserPersonalDetailsProvider>
                    <DynamicIOURequestStepDistance
                        route={createRoute(CONST.IOU.ACTION.CREATE)}
                        navigation={mockNavigation}
                    />
                </CurrentUserPersonalDetailsProvider>
            </OnyxListItemProvider>,
        );
        await waitForBatchedUpdatesWithAct();

        // When a distance is typed, saved, and the step closes
        fireEvent.changeText(getDistanceInput(), '29');
        fireEvent.press(screen.getAllByText('common.save').at(-1)!);
        unmount();

        // Then the backup is discarded rather than restored, because restoring it would put the route distance back
        // over the value the user just typed
        expect(restoreOriginalTransactionFromBackup).not.toHaveBeenCalled();
        expect(removeBackupTransaction).toHaveBeenCalledWith(TRANSACTION_ID);
    });

    it('should show validation error for empty distance input', async () => {
        await signInWithTestUser(ACCOUNT_ID, ACCOUNT_LOGIN);
        const transaction = createDistanceTransaction();
        const report = createTestReport();

        await act(async () => {
            await Onyx.merge(`${ONYXKEYS.COLLECTION.REPORT}${REPORT_ID}`, report);
            await Onyx.merge(`${ONYXKEYS.COLLECTION.TRANSACTION}${TRANSACTION_ID}`, transaction);
            await Onyx.merge(`${ONYXKEYS.COLLECTION.TRANSACTION_DRAFT}${TRANSACTION_ID}`, null);
            await Onyx.merge(ONYXKEYS.IS_LOADING_APP, false);
        });

        renderEditMode();
        await waitForBatchedUpdatesWithAct();

        // The Save button from the manual tab should be visible (mock renders both tabs)
        const saveButtons = screen.getAllByText('common.save');
        expect(saveButtons.length).toBeGreaterThan(0);

        // Press Save without changing the value — the form starts with the current distance
        // so we need to clear it first to test empty validation
        fireEvent.changeText(getDistanceInput(), '');
        expect(getDistanceInput().props.value).toBe('');

        fireEvent.press(saveButtons.at(0)!);

        // updateMoneyRequestDistance should NOT have been called
        expect(updateMoneyRequestDistance).not.toHaveBeenCalled();
    });

    it('should render manual distance input with current distance in edit mode', async () => {
        await signInWithTestUser(ACCOUNT_ID, ACCOUNT_LOGIN);
        const transaction = createDistanceTransaction();
        const report = createTestReport();

        await act(async () => {
            await Onyx.merge(`${ONYXKEYS.COLLECTION.REPORT}${REPORT_ID}`, report);
            await Onyx.merge(`${ONYXKEYS.COLLECTION.TRANSACTION}${TRANSACTION_ID}`, transaction);
            await Onyx.merge(`${ONYXKEYS.COLLECTION.TRANSACTION_DRAFT}${TRANSACTION_ID}`, null);
            await Onyx.merge(ONYXKEYS.IS_LOADING_APP, false);
        });

        renderEditMode();
        await waitForBatchedUpdatesWithAct();

        // The manual distance input should display the current quantity value
        expect(getDistanceInput().props.value).toBe(`${transaction.comment?.customUnit?.quantity}`);

        // Save button should be visible
        const saveButtons = screen.getAllByText('common.save');
        expect(saveButtons.length).toBeGreaterThan(0);
    });

    it('should not call updateMoneyRequestDistance when Save is pressed without valid changes', async () => {
        await signInWithTestUser(ACCOUNT_ID, ACCOUNT_LOGIN);
        const transaction = createDistanceTransaction();
        const report = createTestReport();

        await act(async () => {
            await Onyx.merge(`${ONYXKEYS.COLLECTION.REPORT}${REPORT_ID}`, report);
            await Onyx.merge(`${ONYXKEYS.COLLECTION.TRANSACTION}${TRANSACTION_ID}`, transaction);
            await Onyx.merge(`${ONYXKEYS.COLLECTION.TRANSACTION_DRAFT}${TRANSACTION_ID}`, null);
            await Onyx.merge(ONYXKEYS.IS_LOADING_APP, false);
        });

        renderEditMode();
        await waitForBatchedUpdatesWithAct();

        // Press Save — the distance value has not been changed via the number pad
        const saveButtons = screen.getAllByText('common.save');
        fireEvent.press(saveButtons.at(0)!);

        // updateMoneyRequestDistance should not be called (either validation blocks or no-change early return)
        expect(updateMoneyRequestDistance).not.toHaveBeenCalled();
    });

    it('should render both Map and Manual tabs with correct content in edit mode', async () => {
        await signInWithTestUser(ACCOUNT_ID, ACCOUNT_LOGIN);
        const transaction = createDistanceTransaction();
        const report = createTestReport();

        await act(async () => {
            await Onyx.merge(`${ONYXKEYS.COLLECTION.REPORT}${REPORT_ID}`, report);
            await Onyx.merge(`${ONYXKEYS.COLLECTION.TRANSACTION}${TRANSACTION_ID}`, transaction);
            await Onyx.merge(`${ONYXKEYS.COLLECTION.TRANSACTION_DRAFT}${TRANSACTION_ID}`, null);
            await Onyx.merge(ONYXKEYS.IS_LOADING_APP, false);
        });

        renderEditMode();
        await waitForBatchedUpdatesWithAct();

        // Map tab content: waypoint addresses should be visible
        expect(screen.getByLabelText(/123 Main St/)).toBeTruthy();
        expect(screen.getByLabelText(/456 Oak Ave/)).toBeTruthy();

        // Manual tab content: distance input and Save button should be present
        expect(getDistanceInput()).toBeTruthy();
        const saveButtons = screen.getAllByText('common.save');
        expect(saveButtons.length).toBeGreaterThan(0);
    });
});

describe('IOURequestStepDistance - navigateToWaypointEditPage backTo (GH #90037)', () => {
    const Navigation = jest.requireMock<{navigate: jest.Mock; getActiveRoute: jest.Mock}>('@libs/Navigation/Navigation');

    beforeAll(() => {
        Onyx.init({
            keys: ONYXKEYS,
            evictableKeys: [ONYXKEYS.COLLECTION.REPORT_ACTIONS],
        });
    });

    beforeEach(async () => {
        jest.clearAllMocks();
        Navigation.getActiveRoute.mockReturnValue('');
        await Onyx.clear();
        await waitForBatchedUpdates();
    });

    it('uses the explicit step-distance route as the waypoint base in the edit flow (the tab navigator would otherwise add a tab suffix that breaks goBack)', async () => {
        await signInWithTestUser(ACCOUNT_ID, ACCOUNT_LOGIN);
        const report = createTestReport();

        await act(async () => {
            await Onyx.merge(`${ONYXKEYS.COLLECTION.REPORT}${REPORT_ID}`, report);
            await Onyx.merge(`${ONYXKEYS.COLLECTION.TRANSACTION}${TRANSACTION_ID}`, createDistanceTransaction());
            await Onyx.merge(`${ONYXKEYS.COLLECTION.TRANSACTION_DRAFT}${TRANSACTION_ID}`, null);
            await Onyx.merge(ONYXKEYS.IS_LOADING_APP, false);
        });

        renderEditMode();
        await waitForBatchedUpdatesWithAct();

        const startWaypoint = screen.getByLabelText(/123 Main St/);
        fireEvent.press(startWaypoint, {nativeEvent: {}, type: 'press', target: startWaypoint, currentTarget: startWaypoint});

        expect(Navigation.navigate).toHaveBeenCalledWith(
            createDynamicRoute(
                DYNAMIC_ROUTES.MONEY_REQUEST_STEP_WAYPOINT.getRoute(0),
                createDynamicRoute(DYNAMIC_ROUTES.MONEY_REQUEST_STEP_DISTANCE.getRoute(CONST.IOU.ACTION.EDIT, CONST.IOU.TYPE.SUBMIT, TRANSACTION_ID, REPORT_ID), 'r/1' as Route),
            ),
        );
    });

    it('uses the current active route as the waypoint base in the create flow (no tab navigator, so the production getActiveRoute path is correct)', async () => {
        await signInWithTestUser(ACCOUNT_ID, ACCOUNT_LOGIN);
        const report = createTestReport();
        const activeRoute = ROUTES.MONEY_REQUEST_CREATE_TAB_DISTANCE.getRoute(CONST.IOU.ACTION.CREATE, CONST.IOU.TYPE.SUBMIT, TRANSACTION_ID, REPORT_ID);
        Navigation.getActiveRoute.mockReturnValue(activeRoute);

        await act(async () => {
            await Onyx.merge(`${ONYXKEYS.COLLECTION.REPORT}${REPORT_ID}`, report);
            await Onyx.merge(`${ONYXKEYS.COLLECTION.TRANSACTION_DRAFT}${TRANSACTION_ID}`, createDistanceTransaction());
            await Onyx.merge(ONYXKEYS.IS_LOADING_APP, false);
        });

        render(
            <OnyxListItemProvider>
                <CurrentUserPersonalDetailsProvider>
                    <DynamicIOURequestStepDistance
                        route={createRoute(CONST.IOU.ACTION.CREATE)}
                        navigation={mockNavigation}
                    />
                </CurrentUserPersonalDetailsProvider>
            </OnyxListItemProvider>,
        );
        await waitForBatchedUpdatesWithAct();

        const startWaypoint = screen.getByLabelText(/123 Main St/);
        fireEvent.press(startWaypoint, {nativeEvent: {}, type: 'press', target: startWaypoint, currentTarget: startWaypoint});

        expect(Navigation.navigate).toHaveBeenCalledWith(createDynamicRoute(DYNAMIC_ROUTES.MONEY_REQUEST_STEP_WAYPOINT.getRoute(0), activeRoute));
    });

    it('uses the explicit step-distance route as backTo in the tabbed map-create flow', async () => {
        // Given a map draft in the create flow, where the step is wrapped in the tab navigator
        await signInWithTestUser(ACCOUNT_ID, ACCOUNT_LOGIN);

        await act(async () => {
            await Onyx.merge(`${ONYXKEYS.COLLECTION.REPORT}${REPORT_ID}`, createTestReport());
            await Onyx.merge(`${ONYXKEYS.COLLECTION.TRANSACTION_DRAFT}${TRANSACTION_ID}`, createDistanceTransaction({iouRequestType: CONST.IOU.REQUEST_TYPE.DISTANCE_MAP}));
            await Onyx.merge(ONYXKEYS.IS_LOADING_APP, false);
        });

        render(
            <OnyxListItemProvider>
                <CurrentUserPersonalDetailsProvider>
                    <DynamicIOURequestStepDistance
                        route={createRoute(CONST.IOU.ACTION.CREATE)}
                        navigation={mockNavigation}
                    />
                </CurrentUserPersonalDetailsProvider>
            </OnyxListItemProvider>,
        );
        await waitForBatchedUpdatesWithAct();

        // When a waypoint is pressed
        const startWaypoint = screen.getByLabelText(/123 Main St/);
        fireEvent.press(startWaypoint, {nativeEvent: {}, type: 'press', target: startWaypoint, currentTarget: startWaypoint});

        // Then backTo is built explicitly instead of read from the active route, because the active route carries the
        // tab suffix and goBack would replace the screen instead of popping it
        expect(Navigation.navigate).toHaveBeenCalledWith(
            createDynamicRoute(
                DYNAMIC_ROUTES.MONEY_REQUEST_STEP_WAYPOINT.getRoute(0),
                createDynamicRoute(DYNAMIC_ROUTES.MONEY_REQUEST_STEP_DISTANCE.getRoute(CONST.IOU.ACTION.CREATE, CONST.IOU.TYPE.SUBMIT, TRANSACTION_ID, REPORT_ID), 'r/1' as Route),
            ),
        );
    });
});

describe('IOURequestStepDistance - manual tab follows the recalculated route distance (GH #90082, #90083)', () => {
    // Mirrors `saveWaypoint`/`updateWaypoints`: a waypoint edit clears the route + customUnit.quantity,
    // then the BE pushes back the new geometry.
    const initialRouteMeters = DistanceRequestUtils.convertToDistanceInMeters(100, CONST.CUSTOM_UNITS.DISTANCE_UNIT_MILES);
    const distanceTransactionWithRoute = (): Transaction => ({
        ...createDistanceTransaction(),
        routes: {
            route0: {
                distance: initialRouteMeters,
                geometry: {
                    coordinates: [
                        [0, 0],
                        [1, 1],
                    ],
                },
            },
        },
    });
    const displayedDistance = () => {
        const value = getDistanceInput().props.value;
        if (typeof value !== 'string') {
            throw new Error('Expected distance input value to be a string.');
        }
        return value;
    };
    const distanceUnit = () =>
        String(getDistanceInput().props.accessibilityLabel ?? '').includes(`common.${CONST.CUSTOM_UNITS.DISTANCE_UNIT_KILOMETERS}`)
            ? CONST.CUSTOM_UNITS.DISTANCE_UNIT_KILOMETERS
            : CONST.CUSTOM_UNITS.DISTANCE_UNIT_MILES;
    const expectedDisplayFor = (distanceInDestinationUnit: number) => {
        const meters = DistanceRequestUtils.convertToDistanceInMeters(distanceInDestinationUnit, distanceUnit());
        return roundToTwoDecimalPlaces(DistanceRequestUtils.convertDistanceUnit(meters, distanceUnit())).toString();
    };
    const clearRouteForWaypointEdit = async () => {
        // saveWaypoint: clear the route and customUnit.quantity, change a waypoint address
        await act(async () => {
            await Onyx.merge(`${ONYXKEYS.COLLECTION.TRANSACTION}${TRANSACTION_ID}`, {
                comment: {customUnit: {quantity: null}, waypoints: {waypoint1: {address: '789 New Ave', lat: 41.5, lng: -73.5, keyForList: 'stop_waypoint'}}},
                routes: {route0: {distance: null, geometry: {coordinates: null}}},
            });
        });
        await waitForBatchedUpdatesWithAct();
    };
    const recalculateRoute = async (distanceInDestinationUnit: number) => {
        await clearRouteForWaypointEdit();
        // BE returns the recalculated geometry
        await act(async () => {
            await Onyx.merge(`${ONYXKEYS.COLLECTION.TRANSACTION}${TRANSACTION_ID}`, {
                routes: {
                    route0: {
                        distance: DistanceRequestUtils.convertToDistanceInMeters(distanceInDestinationUnit, distanceUnit()),
                        geometry: {
                            coordinates: [
                                [0, 0],
                                [2, 2],
                            ],
                        },
                    },
                },
            });
        });
        await waitForBatchedUpdatesWithAct();
    };

    beforeAll(() => {
        Onyx.init({
            keys: ONYXKEYS,
            evictableKeys: [ONYXKEYS.COLLECTION.REPORT_ACTIONS],
        });
    });

    beforeEach(async () => {
        jest.clearAllMocks();
        await Onyx.clear();
        await waitForBatchedUpdates();
        await signInWithTestUser(ACCOUNT_ID, ACCOUNT_LOGIN);
        await act(async () => {
            await Onyx.merge(`${ONYXKEYS.COLLECTION.REPORT}${REPORT_ID}`, createTestReport());
            await Onyx.merge(`${ONYXKEYS.COLLECTION.TRANSACTION}${TRANSACTION_ID}`, distanceTransactionWithRoute());
            await Onyx.merge(`${ONYXKEYS.COLLECTION.TRANSACTION_DRAFT}${TRANSACTION_ID}`, null);
            await Onyx.merge(ONYXKEYS.IS_LOADING_APP, false);
        });
    });

    it('updates the manual tab distance when the user edits a waypoint (GH #90082)', async () => {
        renderEditMode();
        await waitForBatchedUpdatesWithAct();

        await recalculateRoute(80);

        expect(displayedDistance()).toBe(expectedDisplayFor(80));
    });

    it('updates the manual tab distance after a waypoint edit even if the user had typed a manual value first (GH #90083)', async () => {
        renderEditMode();
        await waitForBatchedUpdatesWithAct();

        fireEvent.changeText(getDistanceInput(), '777');
        await waitForBatchedUpdatesWithAct();
        expect(displayedDistance()).toBe('777');

        await recalculateRoute(55);

        expect(displayedDistance()).toBe(expectedDisplayFor(55));
    });

    it('keeps the typed manual distance while the recalculated route is still in flight', async () => {
        // Given the manual tab with a distance the user typed
        renderEditMode();
        await waitForBatchedUpdatesWithAct();
        fireEvent.changeText(getDistanceInput(), '777');
        await waitForBatchedUpdatesWithAct();

        // When a waypoint edit clears the route and the distance becomes unavailable until the BE answers
        await clearRouteForWaypointEdit();

        // Then the field keeps the typed value, because the editor resets itself whenever its `value` becomes empty and
        // only the mount-time distance may be passed to it
        expect(displayedDistance()).toBe('777');
    });
});

describe('IOURequestStepDistance - re-saving a waypoint with a manual distance override (GH #90105)', () => {
    const {updateMoneyRequestDistance} = jest.requireMock<{updateMoneyRequestDistance: jest.Mock}>('@libs/actions/IOU/UpdateMoneyRequest');
    const routeMeters = DistanceRequestUtils.convertToDistanceInMeters(100, CONST.CUSTOM_UNITS.DISTANCE_UNIT_MILES);
    // Seed the full distance transaction, then set just the route + the (possibly cleared) manual quantity.
    const seedDistanceTransaction = async (
        key: `${typeof ONYXKEYS.COLLECTION.TRANSACTION}${string}` | `${typeof ONYXKEYS.COLLECTION.TRANSACTION_BACKUP}${string}`,
        quantity: number | null,
    ) => {
        await Onyx.merge(key, createDistanceTransaction());
        await Onyx.merge(key, {
            comment: {customUnit: {quantity}},
            routes: {
                route0: {
                    distance: routeMeters,
                    geometry: {
                        coordinates: [
                            [0, 0],
                            [1, 1],
                        ],
                    },
                },
            },
        });
    };

    beforeAll(() => {
        Onyx.init({keys: ONYXKEYS, evictableKeys: [ONYXKEYS.COLLECTION.REPORT_ACTIONS]});
    });

    beforeEach(async () => {
        jest.clearAllMocks();
        await Onyx.clear();
        await waitForBatchedUpdates();
        await signInWithTestUser(ACCOUNT_ID, ACCOUNT_LOGIN);
        await Onyx.merge(`${ONYXKEYS.COLLECTION.REPORT}${REPORT_ID}`, createTestReport());
        await Onyx.merge(`${ONYXKEYS.COLLECTION.TRANSACTION_DRAFT}${TRANSACTION_ID}`, null);
        await Onyx.merge(ONYXKEYS.IS_LOADING_APP, false);
    });

    it('sends the route selection when a manual override was cleared by saveWaypoint', async () => {
        await act(async () => {
            // Saved state had a manual override (200 mi); current state is post-`saveWaypoint` (quantity cleared, route re-fetched to its real value).
            await seedDistanceTransaction(`${ONYXKEYS.COLLECTION.TRANSACTION_BACKUP}${TRANSACTION_ID}`, 200);
            await seedDistanceTransaction(`${ONYXKEYS.COLLECTION.TRANSACTION}${TRANSACTION_ID}`, null);
        });

        renderEditMode();
        await waitForBatchedUpdatesWithAct();

        // The Map-tab Save button is the first "common.save" → submitWaypoints
        fireEvent.press(screen.getAllByText('common.save').at(0)!);
        await waitForBatchedUpdatesWithAct();

        expect(updateMoneyRequestDistance).toHaveBeenCalledWith(expect.objectContaining({selectedRouteKey: 'route0'}));
        expect(updateMoneyRequestDistance).not.toHaveBeenCalledWith(expect.objectContaining({distance: expect.anything()}));
    });

    it('sends the route selection when the manual override is still in place and no waypoint was touched', async () => {
        await act(async () => {
            // The user never entered the waypoint editor, so the 200 mi override is still on the current transaction.
            await seedDistanceTransaction(`${ONYXKEYS.COLLECTION.TRANSACTION_BACKUP}${TRANSACTION_ID}`, 200);
            await seedDistanceTransaction(`${ONYXKEYS.COLLECTION.TRANSACTION}${TRANSACTION_ID}`, 200);
        });

        renderEditMode();
        await waitForBatchedUpdatesWithAct();

        fireEvent.press(screen.getAllByText('common.save').at(0)!);
        await waitForBatchedUpdatesWithAct();

        expect(updateMoneyRequestDistance).toHaveBeenCalledWith(expect.objectContaining({selectedRouteKey: 'route0'}));
        expect(updateMoneyRequestDistance).not.toHaveBeenCalledWith(expect.objectContaining({distance: expect.anything()}));
    });

    it('does not send an update when the waypoints and distance are unchanged', async () => {
        await act(async () => {
            await seedDistanceTransaction(`${ONYXKEYS.COLLECTION.TRANSACTION_BACKUP}${TRANSACTION_ID}`, 100);
            await seedDistanceTransaction(`${ONYXKEYS.COLLECTION.TRANSACTION}${TRANSACTION_ID}`, 100);
        });

        renderEditMode();
        await waitForBatchedUpdatesWithAct();

        fireEvent.press(screen.getAllByText('common.save').at(0)!);
        await waitForBatchedUpdatesWithAct();

        expect(updateMoneyRequestDistance).not.toHaveBeenCalled();
    });
});

describe('IOURequestStepDistance - editing the waypoints of an expense with an alternate route selected', () => {
    const {updateMoneyRequestDistance} = jest.requireMock<{updateMoneyRequestDistance: jest.Mock}>('@libs/actions/IOU/UpdateMoneyRequest');
    const miles = (value: number) => DistanceRequestUtils.convertToDistanceInMeters(value, CONST.CUSTOM_UNITS.DISTANCE_UNIT_MILES);
    const geometry = (coordinates: Array<[number, number]>) => ({coordinates});
    const inMiles = (meters: number) => roundToTwoDecimalPlaces(DistanceRequestUtils.convertDistanceUnit(meters, CONST.CUSTOM_UNITS.DISTANCE_UNIT_MILES));
    const savedRoutes = {
        route0: {distance: miles(100), geometry: geometry([[0, 0]])},
        route1: {distance: miles(120), geometry: geometry([[0, 1]])},
    };
    // The saved state: original waypoints, the routes they produced, and the given route selected. The BE only echoes
    // the selection as `routeDistanceMeters`, so that is what the saved selection has to be recovered from.
    const seedBackup = async (selectedRouteKey: 'route0' | 'route1' = 'route0', manualQuantity?: number) => {
        const key = `${ONYXKEYS.COLLECTION.TRANSACTION_BACKUP}${TRANSACTION_ID}` as const;
        await Onyx.merge(key, createDistanceTransaction());
        await Onyx.merge(key, {
            comment: {
                customUnit: {
                    // A manual override replaces the displayed quantity; `routeDistanceMeters` still records the route it overrides.
                    quantity: manualQuantity ?? inMiles(savedRoutes[selectedRouteKey].distance),
                    routeDistanceMeters: savedRoutes[selectedRouteKey].distance,
                },
            },
            routes: savedRoutes,
        });
    };
    // The state after editing a waypoint and then reverting it to the original address: same waypoints, the routes
    // re-fetched for them (identical distances), and `customUnit.quantity`/`routeDistanceMeters` cleared for good by
    // `saveWaypoint`. `selectedRouteKey` is the route the user (re-)picked on the re-fetched routes.
    const seedRevertedToOriginal = async (selectedRouteKey: 'route0' | 'route1') => {
        const key = `${ONYXKEYS.COLLECTION.TRANSACTION}${TRANSACTION_ID}` as const;
        await Onyx.merge(key, createDistanceTransaction());
        await Onyx.merge(key, {
            comment: {
                customUnit: {quantity: null, routeDistanceMeters: null},
                ...(selectedRouteKey === 'route0' ? {} : {selectedRouteKey}),
            },
            routes: savedRoutes,
        });
    };
    // The post-edit state: a changed waypoint, the re-fetched routes, and the given route picked on them.
    const seedCurrent = async (selectedRouteKey: 'route0' | 'route1') => {
        const key = `${ONYXKEYS.COLLECTION.TRANSACTION}${TRANSACTION_ID}` as const;
        const routes = {
            route0: {distance: miles(80), geometry: geometry([[1, 0]])},
            route1: {distance: miles(90), geometry: geometry([[1, 1]])},
        };
        await Onyx.merge(key, createDistanceTransaction());
        await Onyx.merge(key, {
            comment: {
                waypoints: {waypoint1: {address: '789 New Ave', lat: 41.5, lng: -73.5, keyForList: 'stop_waypoint'}},
                // `saveWaypoint` clears both, then the route fetch fills the quantity back in from the selected route
                customUnit: {
                    quantity: roundToTwoDecimalPlaces(DistanceRequestUtils.convertDistanceUnit(routes[selectedRouteKey].distance, CONST.CUSTOM_UNITS.DISTANCE_UNIT_MILES)),
                    routeDistanceMeters: null,
                },
                ...(selectedRouteKey === 'route0' ? {} : {selectedRouteKey}),
            },
            routes,
        });
    };

    beforeAll(() => {
        Onyx.init({keys: ONYXKEYS, evictableKeys: [ONYXKEYS.COLLECTION.REPORT_ACTIONS]});
    });

    beforeEach(async () => {
        jest.clearAllMocks();
        await Onyx.clear();
        await waitForBatchedUpdates();
        await signInWithTestUser(ACCOUNT_ID, ACCOUNT_LOGIN);
        await Onyx.merge(`${ONYXKEYS.COLLECTION.REPORT}${REPORT_ID}`, createTestReport());
        await Onyx.merge(`${ONYXKEYS.COLLECTION.TRANSACTION_DRAFT}${TRANSACTION_ID}`, null);
        await Onyx.merge(ONYXKEYS.IS_LOADING_APP, false);
    });

    it('sends the picked route instead of a manual distance override', async () => {
        await act(async () => {
            await seedBackup();
            await seedCurrent('route1');
        });

        renderEditMode();
        await waitForBatchedUpdatesWithAct();

        fireEvent.press(screen.getAllByText('common.save').at(0)!);
        await waitForBatchedUpdatesWithAct();

        // `selectedRouteKey` is what makes `updateMoneyRequestDistance` send `selectedRouteDistance`; a `distance` on top
        // of it would be stored as a manual override of the route distance.
        expect(updateMoneyRequestDistance).toHaveBeenCalledWith(expect.objectContaining({selectedRouteKey: 'route1'}));
        expect(updateMoneyRequestDistance).not.toHaveBeenCalledWith(expect.objectContaining({distance: expect.anything()}));
    });

    it('sends the re-fetched routes and no route selection when the primary route is selected', async () => {
        await act(async () => {
            await seedBackup();
            await seedCurrent('route0');
        });

        renderEditMode();
        await waitForBatchedUpdatesWithAct();

        fireEvent.press(screen.getAllByText('common.save').at(0)!);
        await waitForBatchedUpdatesWithAct();

        expect(updateMoneyRequestDistance).toHaveBeenCalledWith(expect.objectContaining({routes: expect.objectContaining({route0: expect.objectContaining({distance: miles(80)})})}));
        expect(updateMoneyRequestDistance).not.toHaveBeenCalledWith(expect.objectContaining({distance: expect.anything()}));
        expect(updateMoneyRequestDistance).not.toHaveBeenCalledWith(expect.objectContaining({selectedRouteKey: expect.anything()}));
    });

    it('does not send an update when the waypoints are reverted to the original ones and the same alternate route is picked', async () => {
        await act(async () => {
            await seedBackup('route1');
            await seedRevertedToOriginal('route1');
        });

        renderEditMode();
        await waitForBatchedUpdatesWithAct();

        fireEvent.press(screen.getAllByText('common.save').at(0)!);
        await waitForBatchedUpdatesWithAct();

        expect(updateMoneyRequestDistance).not.toHaveBeenCalled();
    });

    it('does not send an update when the waypoints are reverted to the original ones and the primary route stays selected', async () => {
        await act(async () => {
            await seedBackup('route0');
            await seedRevertedToOriginal('route0');
        });

        renderEditMode();
        await waitForBatchedUpdatesWithAct();

        fireEvent.press(screen.getAllByText('common.save').at(0)!);
        await waitForBatchedUpdatesWithAct();

        expect(updateMoneyRequestDistance).not.toHaveBeenCalled();
    });

    it('sends an update when the waypoints are reverted to the original ones but a different route is picked', async () => {
        await act(async () => {
            await seedBackup('route0');
            await seedRevertedToOriginal('route1');
        });

        renderEditMode();
        await waitForBatchedUpdatesWithAct();

        fireEvent.press(screen.getAllByText('common.save').at(0)!);
        await waitForBatchedUpdatesWithAct();

        expect(updateMoneyRequestDistance).toHaveBeenCalledWith(expect.objectContaining({selectedRouteKey: 'route1'}));
    });

    it('drops a manual override onto the selected alternate route rather than the primary one', async () => {
        await act(async () => {
            // 200 mi typed on top of route1 (120 mi), then nothing but the Map-tab Save.
            await seedBackup('route1', 200);
            await seedRevertedToOriginal('route1');
        });

        renderEditMode();
        await waitForBatchedUpdatesWithAct();

        fireEvent.press(screen.getAllByText('common.save').at(0)!);
        await waitForBatchedUpdatesWithAct();

        // Comparing the override against the primary route0 (100 mi) instead would read as "no override" and skip the
        // save, leaving the 200 mi override on an expense the user has switched to a 120 mi route.
        expect(updateMoneyRequestDistance).toHaveBeenCalledWith(expect.objectContaining({selectedRouteKey: 'route1'}));
        expect(updateMoneyRequestDistance).not.toHaveBeenCalledWith(expect.objectContaining({distance: expect.anything()}));
    });

    it('keeps the selected alternate route when a manual distance is saved on a map-based expense', async () => {
        await act(async () => {
            await seedBackup('route1');
            await seedRevertedToOriginal('route1');
        });

        renderEditMode();
        await waitForBatchedUpdatesWithAct();

        fireEvent.changeText(getDistanceInput(), '150');
        // The Manual-tab Save button is the second "common.save" → submitManualDistance
        fireEvent.press(screen.getAllByText('common.save').at(1)!);
        await waitForBatchedUpdatesWithAct();

        // The manual value has to travel with the route selection: without `selectedRouteKey` the BE would fall back
        // to the primary route and silently drop the user's pick.
        expect(updateMoneyRequestDistance).toHaveBeenCalledWith(expect.objectContaining({distance: 150, selectedRouteKey: 'route1'}));
    });
});
