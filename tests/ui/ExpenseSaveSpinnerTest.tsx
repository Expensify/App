import {act, fireEvent, render, screen, waitFor, within} from '@testing-library/react-native';

import ActivityIndicator from '@components/ActivityIndicator';
import ComposeProviders from '@components/ComposeProviders';
import {CurrencyListContextProvider} from '@components/CurrencyListContextProvider';
import {CurrentUserPersonalDetailsProvider} from '@components/CurrentUserPersonalDetailsProvider';
import {LocaleContextProvider} from '@components/LocaleContextProvider';
import {ModalActions} from '@components/Modal/Global/ModalContext';
import OnyxListItemProvider from '@components/OnyxListItemProvider';
import PersonalDetailsByLoginProvider from '@components/PersonalDetailsByLoginProvider';

import {setMoneyRequestDistance, setMoneyRequestTimeCount} from '@libs/actions/IOU/MoneyRequest';
import type * as MoneyRequest from '@libs/actions/IOU/MoneyRequest';
import {updateMoneyRequestAttendees, updateMoneyRequestDistance} from '@libs/actions/IOU/UpdateMoneyRequest';
import type * as UpdateMoneyRequest from '@libs/actions/IOU/UpdateMoneyRequest';
import {WRITE_COMMANDS} from '@libs/API/types';
import KeyboardShortcut from '@libs/KeyboardShortcut';
import Log from '@libs/Log';
import Navigation from '@libs/Navigation/Navigation';
import navigationRef from '@libs/Navigation/navigationRef';
import createPlatformStackNavigator from '@libs/Navigation/PlatformStackNavigation/createPlatformStackNavigator';

import DynamicIOURequestStepAttendees from '@pages/iou/request/step/DynamicIOURequestStepAttendees';
import DynamicIOURequestStepDistance from '@pages/iou/request/step/DynamicIOURequestStepDistance';
import DynamicIOURequestStepDistanceManual from '@pages/iou/request/step/DynamicIOURequestStepDistanceManual';
import IOURequestStepDistanceMap from '@pages/iou/request/step/IOURequestStepDistanceMap';
import IOURequestStepDistanceOdometer from '@pages/iou/request/step/IOURequestStepDistanceOdometer';
import IOURequestStepHours from '@pages/iou/request/step/IOURequestStepHours';

import CONST from '@src/CONST';
import NAVIGATORS from '@src/NAVIGATORS';
import ONYXKEYS from '@src/ONYXKEYS';
import SCREENS from '@src/SCREENS';
import type {Policy, Report, Transaction} from '@src/types/onyx';

import type * as ReactNavigation from '@react-navigation/native';

import {NavigationContainer, StackActions} from '@react-navigation/native';
import React from 'react';
import {View} from 'react-native';
import Onyx from 'react-native-onyx';

import createMock from '../utils/createMock';
import getOnyxValue from '../utils/getOnyxValue';
import * as TestHelper from '../utils/TestHelper';
import waitForBatchedUpdatesWithAct from '../utils/waitForBatchedUpdatesWithAct';

// The tab the distance page shows, because the real tabs need a native pager
let mockDistanceTab = '';

const mockShowConfirmModal = jest.fn();
jest.mock('@hooks/useConfirmModal', () => ({__esModule: true, default: () => ({showConfirmModal: mockShowConfirmModal})}));
// The shared mock switches off the question about unsaved changes, which could hold back a user who leaves right after Save
jest.mock('@react-navigation/native', () => jest.requireActual<typeof ReactNavigation>('@react-navigation/native'));
jest.mock('@libs/Navigation/OnyxTabNavigator', () => ({
    __esModule: true,
    default: ({children}: {children: React.ReactNode}) => children,
    TopTab: {Screen: ({name, children}: {name: string; children: () => React.ReactNode}) => (name === mockDistanceTab ? children() : null)},
    TabScreenWithFocusTrapWrapper: ({children}: {children: React.ReactNode}) => children,
}));
jest.mock('@components/DistanceRequest/DistanceRequestFooter', () => () => null);
jest.mock('@hooks/useShowNotFoundPageInIOUStep', () => () => false);
// The App builds this path from the open screens, so it changes when another screen covers the page
let mockBackPath = '';
jest.mock('@hooks/useDynamicBackPath', () => () => mockBackPath);
jest.mock('@hooks/useScreenWrapperTransitionStatus', () => () => ({didScreenTransitionEnd: true}));
jest.mock('@libs/actions/MapboxToken', () => ({init: jest.fn(), stop: jest.fn()}));
jest.mock('@libs/actions/IOU/MoneyRequest', () => {
    const actual = jest.requireActual<typeof MoneyRequest>('@libs/actions/IOU/MoneyRequest');
    return {...actual, setMoneyRequestDistance: jest.fn(actual.setMoneyRequestDistance), setMoneyRequestTimeCount: jest.fn(actual.setMoneyRequestTimeCount)};
});
jest.mock('@libs/actions/IOU/UpdateMoneyRequest', () => ({
    ...jest.requireActual<typeof UpdateMoneyRequest>('@libs/actions/IOU/UpdateMoneyRequest'),
    updateMoneyRequestAttendees: jest.fn(),
    updateMoneyRequestDistance: jest.fn(),
}));

const ACCOUNT_ID = 1;
const ACCOUNT_LOGIN = 'test@user.com';
const COLLEAGUE_ACCOUNT_ID = 2;
const COLLEAGUE_LOGIN = 'bob@user.com';
const COLLEAGUE_NAME = 'Bob Colleague';
const TRANSACTION_ID = 'transaction-1';
const REPORT_ID = 'report-1';
const POLICY_ID = 'policy-1';
const CUSTOM_UNIT_ID = 'unit-1';
const ROUTE_ERROR = 'No route between these addresses';
const NEXT_STEP = 'NextStep';
// The three distance pages of a new expense share one screen in the app, so the map gets its own here
const NEW_MAP_DISTANCE = 'NewMapDistance';
const TRANSACTION_KEY = `${ONYXKEYS.COLLECTION.TRANSACTION}${TRANSACTION_ID}` as const;
const TRANSACTION_DRAFT_KEY = `${ONYXKEYS.COLLECTION.TRANSACTION_DRAFT}${TRANSACTION_ID}` as const;

const Stack = createPlatformStackNavigator<Record<string, Record<string, string> | undefined>>();

TestHelper.setupGlobalFetchMock();

const policy = createMock<Policy>({
    id: POLICY_ID,
    name: 'Test Workspace',
    role: CONST.POLICY.ROLE.ADMIN,
    type: CONST.POLICY.TYPE.CORPORATE,
    owner: ACCOUNT_LOGIN,
    outputCurrency: CONST.CURRENCY.USD,
    units: {time: {enabled: true, rate: 50}},
    customUnits: {
        [CUSTOM_UNIT_ID]: {
            attributes: {unit: CONST.CUSTOM_UNITS.DISTANCE_UNIT_MILES},
            customUnitID: CUSTOM_UNIT_ID,
            enabled: true,
            name: CONST.CUSTOM_UNITS.NAME_DISTANCE,
            rates: {current: {customUnitRateID: 'current', name: 'Own car', rate: 100, attributes: {}, currency: CONST.CURRENCY.USD, enabled: true, subRates: []}},
        },
    },
});

const report = createMock<Report>({
    reportID: REPORT_ID,
    policyID: POLICY_ID,
    chatType: CONST.REPORT.CHAT_TYPE.POLICY_EXPENSE_CHAT,
    type: CONST.REPORT.TYPE.CHAT,
    ownerAccountID: ACCOUNT_ID,
    isOwnPolicyExpenseChat: true,
});

const cashExpense = createMock<Transaction>({
    transactionID: TRANSACTION_ID,
    reportID: REPORT_ID,
    currency: CONST.CURRENCY.USD,
    amount: -1000,
    created: '2026-12-01',
    merchant: 'Taxi',
    comment: {attendees: [{email: ACCOUNT_LOGIN, displayName: 'Test User', avatarUrl: ''}]},
});

const distanceUnit = {
    name: CONST.CUSTOM_UNITS.NAME_DISTANCE,
    customUnitID: CUSTOM_UNIT_ID,
    customUnitRateID: 'current',
    distanceUnit: CONST.CUSTOM_UNITS.DISTANCE_UNIT_MILES,
    quantity: 10,
};

const manualDistanceExpense = createMock<Transaction>({
    ...cashExpense,
    iouRequestType: CONST.IOU.REQUEST_TYPE.DISTANCE_MANUAL,
    comment: {type: CONST.TRANSACTION.TYPE.CUSTOM_UNIT, customUnit: distanceUnit},
});

const TEN_MILES_IN_METERS = 16093.44;

const mapDistanceExpense = createMock<Transaction>({
    ...cashExpense,
    iouRequestType: CONST.IOU.REQUEST_TYPE.DISTANCE_MAP,
    routes: {
        route0: {distance: TEN_MILES_IN_METERS, geometry: {coordinates: [[0, 1]]}},
        route1: {distance: TEN_MILES_IN_METERS * 2, geometry: {coordinates: [[0, 2]]}},
    },
    comment: {
        type: CONST.TRANSACTION.TYPE.CUSTOM_UNIT,
        waypoints: {
            waypoint0: {address: '123 Main St', lat: 40.7128, lng: -74.006, keyForList: 'start_waypoint'},
            waypoint1: {address: '456 Oak Ave', lat: 40.7589, lng: -73.9851, keyForList: 'stop_waypoint'},
        },
        customUnit: {...distanceUnit, routeDistanceMeters: TEN_MILES_IN_METERS},
    },
});

const odometerExpense = createMock<Transaction>({
    ...cashExpense,
    iouRequestType: CONST.IOU.REQUEST_TYPE.DISTANCE_ODOMETER,
    comment: {type: CONST.TRANSACTION.TYPE.CUSTOM_UNIT, customUnit: distanceUnit, odometerStart: 100, odometerEnd: 110},
});

const timeExpense = createMock<Transaction>({
    ...cashExpense,
    iouRequestType: CONST.IOU.REQUEST_TYPE.TIME,
    comment: {units: {count: 4, rate: 5000}},
});

const PAGES = {
    [SCREENS.MONEY_REQUEST.DYNAMIC_STEP_DISTANCE_MANUAL]: DynamicIOURequestStepDistanceManual,
    [SCREENS.MONEY_REQUEST.DYNAMIC_STEP_DISTANCE]: DynamicIOURequestStepDistance,
    [SCREENS.MONEY_REQUEST.DYNAMIC_STEP_ATTENDEES]: DynamicIOURequestStepAttendees,
    [SCREENS.MONEY_REQUEST.STEP_DISTANCE_ODOMETER]: IOURequestStepDistanceOdometer,
    [SCREENS.MONEY_REQUEST.DISTANCE_CREATE]: IOURequestStepDistanceOdometer,
    [SCREENS.MONEY_REQUEST.STEP_HOURS]: IOURequestStepHours,
    [NEW_MAP_DISTANCE]: IOURequestStepDistanceMap,
};

/** The label of a field is also on the title of some pages, so this picks the element that can be typed in */
const typeIn = (label: RegExp | string, value: string) => {
    const input = screen.getAllByLabelText(label).find((element) => 'value' in element.props);
    if (!input) {
        throw new Error(`No input with the label ${label}`);
    }
    fireEvent.changeText(input, value);
};
const typeDistance = (value: string) => typeIn(/^Distance/, value);
const typeEndReading = (value: string) => typeIn('End reading', value);
const typeHours = (value: string) => typeIn('Hours', value);
const pickOtherRoute = () => act(async () => Onyx.merge(TRANSACTION_KEY, {comment: {selectedRouteKey: 'route1'}}));
const pressAttendee = (name: string) => fireEvent.press(screen.getByText(name));

type PageCase = {
    name: string;
    screenName: string;
    transaction: Transaction;
    tab?: string;
    /** Makes a change that can be saved */
    change: () => void | Promise<void>;
    /** Makes a change that the page refuses */
    makeInvalid: () => void | Promise<void>;
    getError: () => string;
    action: jest.Mock;
    saved: Record<string, unknown>;
};

const SAVE_CASES: PageCase[] = [
    {
        name: 'Manual distance',
        screenName: SCREENS.MONEY_REQUEST.DYNAMIC_STEP_DISTANCE_MANUAL,
        transaction: manualDistanceExpense,
        change: () => typeDistance('25'),
        makeInvalid: () => typeDistance('0'),
        getError: () => TestHelper.translateLocal('iou.error.invalidDistance'),
        action: jest.mocked(updateMoneyRequestDistance),
        saved: {distance: 25},
    },
    {
        name: 'Distance on the Map tab',
        screenName: SCREENS.MONEY_REQUEST.DYNAMIC_STEP_DISTANCE,
        transaction: mapDistanceExpense,
        tab: CONST.TAB_REQUEST.DISTANCE_MAP,
        change: async () => {
            await act(async () => Onyx.merge(TRANSACTION_KEY, {errorFields: {route: null}}));
            await pickOtherRoute();
        },
        makeInvalid: () => act(async () => Onyx.merge(TRANSACTION_KEY, {errorFields: {route: {error: ROUTE_ERROR}}})),
        getError: () => ROUTE_ERROR,
        action: jest.mocked(updateMoneyRequestDistance),
        saved: {selectedRouteKey: 'route1'},
    },
    {
        name: 'Distance on the Manual tab',
        screenName: SCREENS.MONEY_REQUEST.DYNAMIC_STEP_DISTANCE,
        transaction: mapDistanceExpense,
        tab: CONST.TAB_REQUEST.DISTANCE_MANUAL,
        change: () => typeDistance('25'),
        makeInvalid: () => typeDistance('0'),
        getError: () => TestHelper.translateLocal('iou.error.invalidDistance'),
        action: jest.mocked(updateMoneyRequestDistance),
        saved: {distance: 25},
    },
    {
        name: 'Attendees',
        screenName: SCREENS.MONEY_REQUEST.DYNAMIC_STEP_ATTENDEES,
        transaction: cashExpense,
        change: () => pressAttendee(COLLEAGUE_NAME),
        makeInvalid: () => pressAttendee('Test User'),
        getError: () => TestHelper.translateLocal('iou.error.atLeastOneAttendee'),
        action: jest.mocked(updateMoneyRequestAttendees),
        saved: {attendees: [expect.objectContaining({email: ACCOUNT_LOGIN}), expect.objectContaining({email: COLLEAGUE_LOGIN})]},
    },
    {
        name: 'Odometer',
        screenName: SCREENS.MONEY_REQUEST.STEP_DISTANCE_ODOMETER,
        transaction: odometerExpense,
        change: () => typeEndReading('125'),
        makeInvalid: () => typeEndReading(''),
        getError: () => TestHelper.translateLocal('iou.error.invalidReadings'),
        action: jest.mocked(updateMoneyRequestDistance),
        saved: {distance: 25, odometerEnd: 125},
    },
];

// These two pages close without waiting for the save to finish, so a failed save never leaves the user on the page
const CASES_THAT_STAY_OPEN_ON_FAILURE = SAVE_CASES.filter(({name}) => name !== 'Attendees');

type NextCase = Omit<PageCase, 'tab' | 'change' | 'saved'> & {
    /** Types another value that can be used */
    correct: () => void;
    /** Makes the slow part after Next fail once */
    failNextStep: () => void;
};

const NEXT_CASES: NextCase[] = [
    {
        name: 'Odometer',
        screenName: SCREENS.MONEY_REQUEST.DISTANCE_CREATE,
        transaction: odometerExpense,
        makeInvalid: () => typeEndReading(''),
        correct: () => typeEndReading('125'),
        getError: () => TestHelper.translateLocal('iou.error.invalidReadings'),
        action: jest.mocked(setMoneyRequestDistance),
        // The stored data the next step needs can't be read
        failNextStep: () => jest.spyOn(Onyx, 'multiGet').mockRejectedValueOnce(new Error('read failed')),
    },
    {
        name: 'Hours',
        screenName: SCREENS.MONEY_REQUEST.STEP_HOURS,
        transaction: timeExpense,
        makeInvalid: () => typeHours('0'),
        correct: () => typeHours('5'),
        getError: () => TestHelper.translateLocal('iou.error.quantityGreaterThanZero'),
        action: jest.mocked(setMoneyRequestTimeCount),
        failNextStep: () =>
            jest.mocked(Navigation.navigate).mockImplementationOnce(() => {
                throw new Error('navigation failed');
            }),
    },
];

/** The panel on the right with the expense in it, where every page here opens on top of the expense */
function RightPanel() {
    return (
        <Stack.Navigator initialRouteName="Expense">
            <Stack.Screen
                name="Expense"
                component={View}
            />
            <Stack.Screen
                name={NEXT_STEP}
                component={View}
            />
            {Object.entries(PAGES).map(([name, component]) => (
                <Stack.Screen
                    key={name}
                    name={name}
                    // @ts-expect-error The test navigator doesn't know the route params of the pages.
                    component={component}
                />
            ))}
        </Stack.Navigator>
    );
}

/** Opens a page on top of two screens, so a second close would be visible */
const openPage = async (screenName: string, transaction: Transaction, action: string, tab = '') => {
    mockDistanceTab = tab;
    await act(async () => {
        await Onyx.set(action === CONST.IOU.ACTION.EDIT ? TRANSACTION_KEY : TRANSACTION_DRAFT_KEY, transaction);
    });
    render(
        <ComposeProviders components={[OnyxListItemProvider, PersonalDetailsByLoginProvider, CurrentUserPersonalDetailsProvider, LocaleContextProvider, CurrencyListContextProvider]}>
            <NavigationContainer ref={navigationRef}>
                <Stack.Navigator>
                    <Stack.Screen
                        name="Home"
                        component={View}
                    />
                    <Stack.Screen
                        name={NAVIGATORS.RIGHT_MODAL_NAVIGATOR}
                        component={RightPanel}
                    />
                </Stack.Navigator>
            </NavigationContainer>
        </ComposeProviders>,
    );
    await waitForBatchedUpdatesWithAct();
    act(() => navigationRef.dispatch(StackActions.push(NAVIGATORS.RIGHT_MODAL_NAVIGATOR)));
    act(() => navigationRef.dispatch(StackActions.push(screenName, {action, iouType: CONST.IOU.TYPE.SUBMIT, reportID: REPORT_ID, transactionID: TRANSACTION_ID})));
    await waitForBatchedUpdatesWithAct();
};

type ButtonLabel = 'common.save' | 'common.next' | 'iou.createExpense';
const getButton = (label: ButtonLabel) => screen.getByRole('button', {name: TestHelper.translateLocal(label)});
const pressButton = (label: ButtonLabel) => fireEvent.press(getButton(label));
const isSpinning = (label: ButtonLabel) => within(getButton(label)).UNSAFE_queryByType(ActivityIndicator) !== null;
const getCurrentScreen = () => navigationRef.getCurrentRoute()?.name;

/** Holds the work back between the press and its start, which is when the spinner has to show */
const stopTimers = () => jest.useFakeTimers({doNotFake: ['setImmediate', 'nextTick', 'queueMicrotask']});
const restartTimers = async () => {
    await act(async () => jest.runOnlyPendingTimersAsync());
    jest.useRealTimers();
    await waitForBatchedUpdatesWithAct();
};
/** Lets the stored data the handlers read arrive, without letting any timer run */
const flushPromises = () =>
    act(
        async () =>
            new Promise<void>((resolve) => {
                setImmediate(resolve);
            }),
    );

/** Opens a real screen in place of the next step, so a step that opens too late is visible */
const openNextStepOnNavigate = () =>
    jest.spyOn(Navigation, 'navigate').mockImplementation(() => {
        navigationRef.dispatch(StackActions.push(NEXT_STEP));
    });

describe('Expense pages spinner', () => {
    beforeAll(() => {
        Onyx.init({keys: ONYXKEYS});
    });

    beforeEach(async () => {
        jest.clearAllMocks();
        for (const {action} of SAVE_CASES) {
            action.mockReset();
        }
        // An unexpected question stays open, so the page doesn't close and the test fails
        mockShowConfirmModal.mockReturnValue(new Promise(() => {}));
        await act(async () => {
            await Onyx.clear();
            await TestHelper.signInWithTestUser(ACCOUNT_ID, ACCOUNT_LOGIN);
            await Onyx.multiSet({
                [ONYXKEYS.IS_LOADING_APP]: false,
                [ONYXKEYS.PERSONAL_DETAILS_LIST]: {
                    [ACCOUNT_ID]: {accountID: ACCOUNT_ID, login: ACCOUNT_LOGIN, displayName: 'Test User'},
                    [COLLEAGUE_ACCOUNT_ID]: {accountID: COLLEAGUE_ACCOUNT_ID, login: COLLEAGUE_LOGIN, displayName: COLLEAGUE_NAME},
                },
                [`${ONYXKEYS.COLLECTION.POLICY}${POLICY_ID}` as const]: policy,
                [`${ONYXKEYS.COLLECTION.REPORT}${REPORT_ID}` as const]: report,
            });
        });
    });

    afterEach(() => {
        jest.useRealTimers();
        jest.restoreAllMocks();
    });

    describe.each(SAVE_CASES)('Save on $name', ({screenName, transaction, tab, change, makeInvalid, getError, action, saved}) => {
        it('shows the spinner before the save starts, saves once and closes only this page', async () => {
            // Given a changed value on an existing expense
            await openPage(screenName, transaction, CONST.IOU.ACTION.EDIT, tab);
            await change();
            await waitForBatchedUpdatesWithAct();

            // When the user presses Save twice, with the timers stopped so that the save can't start yet
            stopTimers();
            pressButton('common.save');
            pressButton('common.save');
            await flushPromises();

            // Then the spinner is up before the save starts, because nothing can be drawn while a large report is updated
            expect(isSpinning('common.save')).toBe(true);
            expect(action).not.toHaveBeenCalled();
            expect(getCurrentScreen()).toBe(screenName);

            // And the change is saved once, because the second press is ignored while the first one waits
            await restartTimers();
            expect(action).toHaveBeenCalledTimes(1);
            expect(action).toHaveBeenCalledWith(expect.objectContaining(saved));

            // And the user is back on the expense
            expect(getCurrentScreen()).toBe('Expense');
        });

        it('still saves when the user goes back before the save has started, and closes nothing else', async () => {
            // Given a changed value on an existing expense
            await openPage(screenName, transaction, CONST.IOU.ACTION.EDIT, tab);
            await change();
            await waitForBatchedUpdatesWithAct();

            // When the user presses Save and goes back before the save has started, which can happen on a busy device
            stopTimers();
            pressButton('common.save');
            await flushPromises();
            expect(action).not.toHaveBeenCalled();
            act(() => navigationRef.goBack());
            expect(getCurrentScreen()).toBe('Expense');
            await restartTimers();

            // Then the change the user confirmed is still saved, and the expense they went back to stays open
            expect(action).toHaveBeenCalledTimes(1);
            expect(action).toHaveBeenCalledWith(expect.objectContaining(saved));
            expect(getCurrentScreen()).toBe('Expense');
        });

        it('shows the error without a spinner when the value is refused, and saves the corrected value', async () => {
            // Given a value that can't be saved
            await openPage(screenName, transaction, CONST.IOU.ACTION.EDIT, tab);
            await makeInvalid();
            await waitForBatchedUpdatesWithAct();

            // When the user presses Save
            pressButton('common.save');

            // Then the error shows without a flash of the spinner, because nothing is being saved
            expect(isSpinning('common.save')).toBe(false);
            expect(screen.getByText(getError())).toBeOnTheScreen();
            await waitForBatchedUpdatesWithAct();
            expect(action).not.toHaveBeenCalled();
            expect(getCurrentScreen()).toBe(screenName);

            // And the corrected value is saved, because a refused press must leave the button ready
            await change();
            await waitForBatchedUpdatesWithAct();
            pressButton('common.save');
            await waitFor(() => expect(action).toHaveBeenCalledTimes(1));
            await waitFor(() => expect(getCurrentScreen()).toBe('Expense'));
        });
    });

    it.each(CASES_THAT_STAY_OPEN_ON_FAILURE)('Save on $name clears the spinner when the save throws, so the user can try again', async ({screenName, transaction, tab, change, action}) => {
        // Given a save that throws the first time, which leaves the page open
        const alertSpy = jest.spyOn(Log, 'alert').mockImplementation(() => {});
        action.mockImplementationOnce(() => {
            throw new Error('save failed');
        });
        await openPage(screenName, transaction, CONST.IOU.ACTION.EDIT, tab);
        await change();
        await waitForBatchedUpdatesWithAct();

        // When the user presses Save
        pressButton('common.save');

        // Then the failure is logged, the spinner is gone and the page is still open
        await waitFor(() => expect(alertSpy).toHaveBeenCalledTimes(1));
        await waitFor(() => expect(isSpinning('common.save')).toBe(false));
        expect(getCurrentScreen()).toBe(screenName);

        // And a second press saves the change and closes the page
        pressButton('common.save');
        await waitFor(() => expect(action).toHaveBeenCalledTimes(2));
        await waitFor(() => expect(getCurrentScreen()).toBe('Expense'));
    });

    it('keeps the new route when the user leaves the Map tab before the save has started', async () => {
        // Given another route picked on the map, which is stored on the expense before it is saved
        await openPage(SCREENS.MONEY_REQUEST.DYNAMIC_STEP_DISTANCE, mapDistanceExpense, CONST.IOU.ACTION.EDIT, CONST.TAB_REQUEST.DISTANCE_MAP);
        await pickOtherRoute();
        await waitForBatchedUpdatesWithAct();

        // When the user presses Save and goes back before the save has started
        stopTimers();
        pressButton('common.save');
        act(() => navigationRef.goBack());
        await restartTimers();

        // Then the new route stays, because leaving the page only restores the old one when nothing was saved
        const savedExpense = await getOnyxValue(TRANSACTION_KEY);
        expect(savedExpense?.comment?.selectedRouteKey).toBe('route1');
        expect(await getOnyxValue(`${ONYXKEYS.COLLECTION.TRANSACTION_BACKUP}${TRANSACTION_ID}`)).toBeUndefined();
    });

    it('Ctrl+Enter on the attendees page shows the spinner on Save and saves once', async () => {
        // Given another attendee picked for an existing expense
        const subscribeSpy = jest.spyOn(KeyboardShortcut, 'subscribe');
        await openPage(SCREENS.MONEY_REQUEST.DYNAMIC_STEP_ATTENDEES, cashExpense, CONST.IOU.ACTION.EDIT);
        pressAttendee(COLLEAGUE_NAME);
        await waitForBatchedUpdatesWithAct();
        const pressCtrlEnter = () =>
            act(() => {
                const {shortcutKey, modifiers} = CONST.KEYBOARD_SHORTCUTS.CTRL_ENTER;
                const latestSubscription = subscribeSpy.mock.calls.findLast(([key, , , keyModifiers]) => key === shortcutKey && keyModifiers === modifiers);
                latestSubscription?.[1]();
            });

        // When the user presses Ctrl+Enter twice, with the timers stopped so that the save can't start yet
        stopTimers();
        pressCtrlEnter();
        pressCtrlEnter();
        await flushPromises();

        // Then Save shows the spinner before the save starts, because the shortcut skips the button and is just as slow
        expect(isSpinning('common.save')).toBe(true);
        expect(updateMoneyRequestAttendees).not.toHaveBeenCalled();

        // And the attendees are saved once and the page closes
        await restartTimers();
        expect(updateMoneyRequestAttendees).toHaveBeenCalledTimes(1);
        expect(getCurrentScreen()).toBe('Expense');
    });

    it('Next on the manual distance of a new expense opens the next step without a spinner', async () => {
        // Given a new expense with a distance
        const navigateSpy = openNextStepOnNavigate();
        await openPage(SCREENS.MONEY_REQUEST.DYNAMIC_STEP_DISTANCE_MANUAL, manualDistanceExpense, CONST.IOU.ACTION.CREATE);

        // When the user presses Next, with the timers stopped so that deferred work can't start
        stopTimers();
        pressButton('common.next');

        // Then no spinner blinks, because only a draft changes and the next step opens right away
        expect(isSpinning('common.next')).toBe(false);
        await flushPromises();
        await flushPromises();
        expect(navigateSpy).toHaveBeenCalledTimes(1);
        expect(getCurrentScreen()).toBe(NEXT_STEP);
        await restartTimers();
    });

    it.each([
        {name: 'Map tab', tab: CONST.TAB_REQUEST.DISTANCE_MAP, change: pickOtherRoute},
        {
            name: 'Manual tab',
            tab: CONST.TAB_REQUEST.DISTANCE_MANUAL,
            change: async () => {
                await pickOtherRoute();
                typeDistance('25');
            },
        },
    ])('$name: a failed save still asks about the change and restores the old route', async ({tab, change}) => {
        // Given another route picked on the map, and a save that throws
        jest.spyOn(Log, 'alert').mockImplementation(() => {});
        jest.mocked(updateMoneyRequestDistance).mockImplementationOnce(() => {
            throw new Error('save failed');
        });
        mockShowConfirmModal.mockResolvedValue({action: ModalActions.CONFIRM});
        await openPage(SCREENS.MONEY_REQUEST.DYNAMIC_STEP_DISTANCE, mapDistanceExpense, CONST.IOU.ACTION.EDIT, tab);
        await change();
        await waitForBatchedUpdatesWithAct();
        pressButton('common.save');
        await waitForBatchedUpdatesWithAct();
        await waitFor(() => expect(isSpinning('common.save')).toBe(false));

        // When the user gives up, goes back and picks Discard
        act(() => navigationRef.goBack());
        await waitForBatchedUpdatesWithAct();
        await waitForBatchedUpdatesWithAct();

        // Then the page asked, and the route that was never saved is not left on the expense
        const expense = await getOnyxValue(TRANSACTION_KEY);
        expect({questions: mockShowConfirmModal.mock.calls.length, route: expense?.comment?.selectedRouteKey}).toEqual({questions: 1, route: undefined});
    });

    it('Odometer: a failed Next still asks about the typed reading', async () => {
        // Given a typed reading, and a next step that fails to open
        jest.spyOn(Log, 'alert').mockImplementation(() => {});
        await openPage(SCREENS.MONEY_REQUEST.DISTANCE_CREATE, odometerExpense, CONST.IOU.ACTION.CREATE);
        typeEndReading('125');
        await waitForBatchedUpdatesWithAct();
        jest.spyOn(Onyx, 'multiGet').mockRejectedValueOnce(new Error('read failed'));
        stopTimers();
        pressButton('common.next');
        await restartTimers();
        await waitFor(() => expect(isSpinning('common.next')).toBe(false));
        typeEndReading('126');
        await waitForBatchedUpdatesWithAct();

        // When the user goes back
        act(() => navigationRef.goBack());
        await waitForBatchedUpdatesWithAct();

        // Then the page asks before it throws the reading away
        expect(mockShowConfirmModal).toHaveBeenCalledTimes(1);
        expect(getCurrentScreen()).toBe(SCREENS.MONEY_REQUEST.DISTANCE_CREATE);
    });

    describe.each(NEXT_CASES)('Next on $name', ({screenName, transaction, makeInvalid, correct, getError, action, failNextStep}) => {
        it('saves the value at once, shows the spinner, opens the next step once and is ready again on return', async () => {
            // Given a new expense with a valid value
            const navigateSpy = openNextStepOnNavigate();
            await openPage(screenName, transaction, CONST.IOU.ACTION.CREATE);

            // When the user presses Next twice, with the timers stopped so that the next step can't open yet
            stopTimers();
            pressButton('common.next');
            pressButton('common.next');
            await flushPromises();

            // Then the value is in the draft and the spinner is up before the slow part, which is opening the next step
            expect(action).toHaveBeenCalled();
            expect(isSpinning('common.next')).toBe(true);
            expect(navigateSpy).not.toHaveBeenCalled();

            // And the next step opens once, because the second press is ignored while the first one waits
            await restartTimers();
            expect(navigateSpy).toHaveBeenCalledTimes(1);
            expect(getCurrentScreen()).toBe(NEXT_STEP);

            // When the user comes back from the next step
            act(() => navigationRef.goBack());
            await waitForBatchedUpdatesWithAct();

            // Then the spinner is gone and Next works again, because this page stays open below the next step
            expect(getCurrentScreen()).toBe(screenName);
            expect(isSpinning('common.next')).toBe(false);
            pressButton('common.next');
            await waitFor(() => expect(getCurrentScreen()).toBe(NEXT_STEP));
        });

        it('closes without a question and opens nothing when the user goes back before the work has started', async () => {
            // Given a new expense with a newly typed value, which the page asks about when the user leaves without pressing Next
            const navigateSpy = openNextStepOnNavigate();
            await openPage(screenName, transaction, CONST.IOU.ACTION.CREATE);
            correct();
            await waitForBatchedUpdatesWithAct();

            // When the user presses Next and goes back before the work has started, which can happen on a busy device
            stopTimers();
            pressButton('common.next');
            await flushPromises();
            act(() => navigationRef.goBack());

            // Then the page closes right away, because the user already confirmed the value with Next
            expect(getCurrentScreen()).toBe('Expense');

            // And no step opens over the screen they went back to
            await restartTimers();
            await waitForBatchedUpdatesWithAct();
            expect(navigateSpy).not.toHaveBeenCalled();
            expect(getCurrentScreen()).toBe('Expense');
        });

        it('clears the spinner when the next step fails to open, so the user can try again', async () => {
            // Given a next step that fails to open the first time
            const alertSpy = jest.spyOn(Log, 'alert').mockImplementation(() => {});
            openNextStepOnNavigate();
            await openPage(screenName, transaction, CONST.IOU.ACTION.CREATE);
            failNextStep();

            // When the user presses Next
            pressButton('common.next');

            // Then the failure is logged, the spinner is gone and the page is still open
            await waitFor(() => expect(alertSpy).toHaveBeenCalledTimes(1));
            await waitFor(() => expect(isSpinning('common.next')).toBe(false));
            expect(getCurrentScreen()).toBe(screenName);

            // And a second press opens the next step
            pressButton('common.next');
            await waitFor(() => expect(getCurrentScreen()).toBe(NEXT_STEP));
        });

        it('shows the error without a spinner when the value is refused, and accepts the corrected value', async () => {
            // Given a value that can't be used
            openNextStepOnNavigate();
            await openPage(screenName, transaction, CONST.IOU.ACTION.CREATE);
            await makeInvalid();
            await waitForBatchedUpdatesWithAct();

            // When the user presses Next, with the timers stopped so that a spinner would stay up
            stopTimers();
            pressButton('common.next');
            await flushPromises();

            // Then the error shows without a spinner, because there is nothing to wait for
            expect(isSpinning('common.next')).toBe(false);
            expect(screen.getByText(getError())).toBeOnTheScreen();
            await restartTimers();
            expect(getCurrentScreen()).toBe(screenName);

            // And the corrected value opens the next step, because a refused press must leave the button ready
            correct();
            await waitForBatchedUpdatesWithAct();
            pressButton('common.next');
            await waitFor(() => expect(getCurrentScreen()).toBe(NEXT_STEP));
        });
    });

    it.each(NEXT_CASES)('$name leaves a replacement draft alone', async ({screenName, transaction, correct}) => {
        // Given an edited draft whose values differ from the original
        openNextStepOnNavigate();
        await openPage(screenName, transaction, CONST.IOU.ACTION.CREATE);
        correct();
        await waitForBatchedUpdatesWithAct();

        // When the shared draft is rebuilt before the deferred work starts
        stopTimers();
        pressButton('common.next');
        await flushPromises();
        await flushPromises();

        await act(async () =>
            Onyx.set(TRANSACTION_DRAFT_KEY, {
                ...cashExpense,
                iouRequestType: CONST.IOU.REQUEST_TYPE.MANUAL,
            }),
        );
        await restartTimers();

        // Then the manual expense keeps its amount and has no time or mileage, because Next saved its values before the draft changed
        const draft = await getOnyxValue(TRANSACTION_DRAFT_KEY);
        expect({
            amount: draft?.amount,
            count: draft?.comment?.units?.count,
            end: draft?.comment?.odometerEnd,
        }).toEqual({
            amount: cashExpense.amount,
            count: undefined,
            end: undefined,
        });
    });

    it.each(NEXT_CASES)('$name does not drop input after Next', async ({screenName, transaction, correct}) => {
        // Given a value that differs from the draft
        openNextStepOnNavigate();
        await openPage(screenName, transaction, CONST.IOU.ACTION.CREATE);
        correct();
        await waitForBatchedUpdatesWithAct();

        // When Back follows Next before deferred work starts
        stopTimers();
        pressButton('common.next');
        await flushPromises();
        act(() => navigationRef.goBack());
        await restartTimers();

        // Then the draft has the value, because Next saves it before the spinner
        const draft = await getOnyxValue(TRANSACTION_DRAFT_KEY);
        expect(screenName === SCREENS.MONEY_REQUEST.DISTANCE_CREATE ? draft?.comment?.odometerEnd : draft?.comment?.units?.count).toBe(
            screenName === SCREENS.MONEY_REQUEST.DISTANCE_CREATE ? 125 : 5,
        );
    });

    it.each(SAVE_CASES)('unchanged $name closes without a spinner', async ({screenName, transaction, tab, action}) => {
        // Given an existing expense with no edits
        await openPage(screenName, transaction, CONST.IOU.ACTION.EDIT, tab);

        // When Save is pressed without changing the value
        stopTimers();
        pressButton('common.save');
        const spinning = getCurrentScreen() === screenName && isSpinning('common.save');
        await restartTimers();

        // Then there is no update and no spinner, because nothing slow runs
        expect(action).not.toHaveBeenCalled();
        expect(spinning).toBe(false);
    });

    it('Attendees: an update of the report between the pick and Save does not lose the pick', async () => {
        // Given another attendee picked, and a new message in the report before the user saves
        await openPage(SCREENS.MONEY_REQUEST.DYNAMIC_STEP_ATTENDEES, cashExpense, CONST.IOU.ACTION.EDIT);
        pressAttendee(COLLEAGUE_NAME);
        await waitForBatchedUpdatesWithAct();
        await act(async () => Onyx.merge(`${ONYXKEYS.COLLECTION.REPORT}${REPORT_ID}`, {lastMessageText: 'new message'}));
        await waitForBatchedUpdatesWithAct();

        // When the user presses Save
        pressButton('common.save');
        await waitFor(() => expect(getCurrentScreen()).toBe('Expense'));

        // Then the attendees are saved, because what counts is the difference from when the page opened
        expect(updateMoneyRequestAttendees).toHaveBeenCalledTimes(1);
    });

    it.each([
        {name: 'Odometer', screenName: SCREENS.MONEY_REQUEST.DISTANCE_CREATE, transaction: odometerExpense},
        {name: 'Manual distance', screenName: SCREENS.MONEY_REQUEST.DYNAMIC_STEP_DISTANCE_MANUAL, transaction: manualDistanceExpense},
        {name: 'Map', screenName: NEW_MAP_DISTANCE, transaction: mapDistanceExpense},
    ])('$name: a new expense that skips the confirmation shows the spinner and is created once, also when the user goes back', async ({screenName, transaction}) => {
        // Given a chat with one person, opened from a quick action that creates the expense without the confirmation
        await act(async () => {
            await Onyx.merge(`${ONYXKEYS.COLLECTION.REPORT}${REPORT_ID}`, {
                chatType: null,
                policyID: CONST.POLICY.ID_FAKE,
                isOwnPolicyExpenseChat: false,
                participants: {
                    [ACCOUNT_ID]: {notificationPreference: CONST.REPORT.NOTIFICATION_PREFERENCE.ALWAYS},
                    [COLLEAGUE_ACCOUNT_ID]: {notificationPreference: CONST.REPORT.NOTIFICATION_PREFERENCE.ALWAYS},
                },
            });
            await Onyx.set(`${ONYXKEYS.COLLECTION.SKIP_CONFIRMATION}${TRANSACTION_ID}`, true);
        });
        await openPage(screenName, transaction, CONST.IOU.ACTION.CREATE);

        // When the user presses the button twice and goes back before the expense is created
        stopTimers();
        pressButton('iou.createExpense');
        pressButton('iou.createExpense');
        await flushPromises();
        expect(isSpinning('iou.createExpense')).toBe(true);
        act(() => navigationRef.goBack());
        // Long enough for the waits on a closing animation, which Jest doesn't run, to reach their time limit
        await act(async () => jest.advanceTimersByTimeAsync(6000));

        // Then it is created once, because this button is the last step and the user already confirmed the expense
        TestHelper.expectAPICommandToHaveBeenCalled(WRITE_COMMANDS.CREATE_DISTANCE_REQUEST, 1);
    });

    it('Distance: switching from Map to Manual tab during the spinner wait does not save twice', async () => {
        // Given a map distance expense opened in edit mode on the Map tab with another route picked
        await openPage(SCREENS.MONEY_REQUEST.DYNAMIC_STEP_DISTANCE, mapDistanceExpense, CONST.IOU.ACTION.EDIT, CONST.TAB_REQUEST.DISTANCE_MAP);
        await pickOtherRoute();
        await waitForBatchedUpdatesWithAct();

        // When the user presses Save on the Map tab, then switches to the Manual tab and presses Save before the first save starts
        stopTimers();
        pressButton('common.save');
        await flushPromises();
        expect(isSpinning('common.save')).toBe(true);
        expect(updateMoneyRequestDistance).not.toHaveBeenCalled();

        mockDistanceTab = CONST.TAB_REQUEST.DISTANCE_MANUAL;
        await act(async () => Onyx.merge(`${ONYXKEYS.COLLECTION.REPORT}${REPORT_ID}`, {lastMessageText: 'switch tab'}));
        typeDistance('25');
        pressButton('common.save');
        await restartTimers();

        // Then only one distance update is sent, because both buttons share one lock
        expect(updateMoneyRequestDistance).toHaveBeenCalledTimes(1);
    });

    it('Distance: a waypoint does not open while the save waits, so no change can follow that the page could not undo', async () => {
        // Given another route picked for an existing map expense
        const navigateSpy = openNextStepOnNavigate();
        await openPage(SCREENS.MONEY_REQUEST.DYNAMIC_STEP_DISTANCE, mapDistanceExpense, CONST.IOU.ACTION.EDIT, CONST.TAB_REQUEST.DISTANCE_MAP);
        await pickOtherRoute();
        await waitForBatchedUpdatesWithAct();

        // When the user presses Save and then a waypoint before the save has started
        stopTimers();
        pressButton('common.save');
        await flushPromises();
        fireEvent.press(screen.getByText('123 Main St'), {nativeEvent: {}});
        await restartTimers();

        // Then the change is saved and the page closes as usual, because it only keeps a copy to go back to until the save
        expect(navigateSpy).not.toHaveBeenCalled();
        expect(updateMoneyRequestDistance).toHaveBeenCalledTimes(1);
        expect(getCurrentScreen()).toBe('Expense');
    });

    it.each(SAVE_CASES)('$name closes when the user comes back to it from a screen that covered it during the save', async ({screenName, transaction, tab, change, action}) => {
        // Given a changed value on an existing expense
        await openPage(screenName, transaction, CONST.IOU.ACTION.EDIT, tab);
        await change();
        await waitForBatchedUpdatesWithAct();

        // When the user presses Save and another screen covers the panel before the save has started
        stopTimers();
        pressButton('common.save');
        await flushPromises();
        act(() => navigationRef.dispatch({...StackActions.push('Home'), target: navigationRef.getRootState().key}));
        await restartTimers();

        // Then the change is saved and that screen stays open
        expect(action).toHaveBeenCalledTimes(1);
        expect(getCurrentScreen()).toBe('Home');

        // When the user goes back to the panel
        act(() => navigationRef.goBack());
        await waitForBatchedUpdatesWithAct();

        // Then the page closes without a question, because it is done and has no copy left to undo later changes with
        expect(getCurrentScreen()).toBe('Expense');
        expect(mockShowConfirmModal).not.toHaveBeenCalled();
    });

    it('Attendees closes on return although the path to go back to changed while it was covered', async () => {
        // Given another attendee picked for an existing expense
        await openPage(SCREENS.MONEY_REQUEST.DYNAMIC_STEP_ATTENDEES, cashExpense, CONST.IOU.ACTION.EDIT);
        pressAttendee(COLLEAGUE_NAME);
        await waitForBatchedUpdatesWithAct();

        // When the keyboard shortcuts cover the page before the save has started, which puts them in the path
        stopTimers();
        pressButton('common.save');
        await flushPromises();
        act(() => navigationRef.dispatch({...StackActions.push('Home'), target: navigationRef.getRootState().key}));
        mockBackPath = `r/${REPORT_ID}/attendees/keyboard-shortcuts`;
        await act(async () => Onyx.merge(`${ONYXKEYS.COLLECTION.REPORT}${REPORT_ID}`, {lastMessageText: 'render again'}));
        await restartTimers();
        act(() => navigationRef.goBack());
        await waitForBatchedUpdatesWithAct();
        mockBackPath = '';

        // Then the page closes, because following that path would open the keyboard shortcuts again
        expect(updateMoneyRequestAttendees).toHaveBeenCalledTimes(1);
        expect(getCurrentScreen()).toBe('Expense');
    });

    it('Manual distance: a finished quick action closes on return without asking about the typed distance', async () => {
        // Given a distance typed on a quick action that creates the expense without the confirmation
        await act(async () => {
            await Onyx.merge(`${ONYXKEYS.COLLECTION.REPORT}${REPORT_ID}`, {chatType: null, policyID: CONST.POLICY.ID_FAKE, isOwnPolicyExpenseChat: false});
            await Onyx.set(`${ONYXKEYS.COLLECTION.SKIP_CONFIRMATION}${TRANSACTION_ID}`, true);
        });
        await openPage(
            SCREENS.MONEY_REQUEST.DYNAMIC_STEP_DISTANCE_MANUAL,
            {...manualDistanceExpense, comment: {type: CONST.TRANSACTION.TYPE.CUSTOM_UNIT, customUnit: {...distanceUnit, quantity: undefined}}},
            CONST.IOU.ACTION.CREATE,
        );
        typeDistance('25');
        await waitForBatchedUpdatesWithAct();

        // When another panel covers the page before the expense is created, and the user comes back afterwards
        stopTimers();
        pressButton('iou.createExpense');
        await flushPromises();
        act(() => navigationRef.dispatch({...StackActions.push(NAVIGATORS.RIGHT_MODAL_NAVIGATOR), target: navigationRef.getRootState().key}));
        await act(async () => jest.advanceTimersByTimeAsync(6000));
        await restartTimers();
        TestHelper.expectAPICommandToHaveBeenCalled(WRITE_COMMANDS.CREATE_DISTANCE_REQUEST, 1);
        act(() => navigationRef.goBack());
        await waitForBatchedUpdatesWithAct();

        // Then the page is gone and nothing was asked, because the distance is already on the expense
        expect(mockShowConfirmModal).not.toHaveBeenCalled();
        expect(getCurrentScreen()).toBe('Expense');
    });
});
