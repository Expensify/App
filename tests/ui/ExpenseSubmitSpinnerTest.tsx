import {act, fireEvent, render, screen, waitFor, within} from '@testing-library/react-native';

import ActivityIndicator from '@components/ActivityIndicator';
import ComposeProviders from '@components/ComposeProviders';
import {CurrencyListContextProvider} from '@components/CurrencyListContextProvider';
import {CurrentUserPersonalDetailsProvider} from '@components/CurrentUserPersonalDetailsProvider';
import HTMLEngineProvider from '@components/HTMLEngineProvider';
import {LocaleContextProvider} from '@components/LocaleContextProvider';
import OnyxListItemProvider from '@components/OnyxListItemProvider';

import useDiscardChangesConfirmation from '@hooks/useDiscardChangesConfirmation/index.web';

import type * as SendInvoice from '@libs/actions/IOU/SendInvoice';
import {sendInvoice} from '@libs/actions/IOU/SendInvoice';
import {completeSplitBill, splitBill} from '@libs/actions/IOU/Split';
import type * as Split from '@libs/actions/IOU/Split';
import type * as TrackExpense from '@libs/actions/IOU/TrackExpense';
import {planRequestMoney, planTrackExpense} from '@libs/actions/IOU/TrackExpense';
import {WRITE_COMMANDS} from '@libs/API/types';
import getIsNarrowLayout from '@libs/getIsNarrowLayout';
import KeyboardShortcut from '@libs/KeyboardShortcut';
import Log from '@libs/Log';
import createRootStackNavigator from '@libs/Navigation/AppNavigator/createRootStackNavigator';
import Navigation from '@libs/Navigation/Navigation';
import navigationRef from '@libs/Navigation/navigationRef';
import createPlatformStackNavigator from '@libs/Navigation/PlatformStackNavigation/createPlatformStackNavigator';
import type {PlatformStackScreenProps} from '@libs/Navigation/PlatformStackNavigation/types';
import type {MoneyRequestNavigatorParamList, RightModalNavigatorParamList, SplitDetailsNavigatorParamList, TabNavigatorParamList} from '@libs/Navigation/types';
import type * as SubmitFollowUpAction from '@libs/telemetry/submitFollowUpAction';
import {startTracking} from '@libs/telemetry/submitFollowUpAction';

import DynamicSplitExpensePage from '@pages/iou/DynamicSplitExpensePage';
import DynamicIOURequestStepDistanceManual from '@pages/iou/request/step/DynamicIOURequestStepDistanceManual';
import IOURequestStepConfirmation from '@pages/iou/request/step/IOURequestStepConfirmation';
import IOURequestStepDistanceMap from '@pages/iou/request/step/IOURequestStepDistanceMap';
import IOURequestStepDistanceOdometer from '@pages/iou/request/step/IOURequestStepDistanceOdometer';
import updateSplitTransactionsFromSplitExpensesFlow from '@pages/iou/updateSplitTransactionsFromSplitExpensesFlow';

import type {IOUType} from '@src/CONST';
import CONST from '@src/CONST';
import NAVIGATORS from '@src/NAVIGATORS';
import ONYXKEYS from '@src/ONYXKEYS';
import SCREENS from '@src/SCREENS';
import type {Policy, Report, ReportAction, Transaction} from '@src/types/onyx';

import {createBottomTabNavigator} from '@react-navigation/bottom-tabs';
import {NavigationContainer, StackActions} from '@react-navigation/native';
import React from 'react';
import Onyx from 'react-native-onyx';
import {check, RESULTS} from 'react-native-permissions';

import createRandomPolicy from '../utils/collections/policies';
import createMock from '../utils/createMock';
import getOnyxValue from '../utils/getOnyxValue';
import * as TestHelper from '../utils/TestHelper';
import waitForBatchedUpdatesWithAct from '../utils/waitForBatchedUpdatesWithAct';

jest.mock('@src/hooks/useResponsiveLayout');
jest.mock('@libs/getIsNarrowLayout', () => jest.fn(() => false));
jest.mock('@rnmapbox/maps', () => ({default: jest.fn(), MarkerView: jest.fn(), setAccessToken: jest.fn()}));
jest.mock('@components/ProductTrainingContext', () => ({useProductTrainingContext: () => [false]}));

// The swipeable tabs of the split expense page can't load in Jest, so only its first tab is rendered
// The tab the split page shows, because the real tabs need a native pager
let mockSplitTab = 'amount';
jest.mock('@libs/Navigation/OnyxTabNavigator', () => {
    const renderChildren = ({children}: {children: React.ReactNode}) => children;
    return {
        __esModule: true,
        default: renderChildren,
        TopTab: {Screen: ({name, children}: {name: string; children: () => React.ReactNode}) => (name === mockSplitTab ? children() : null)},
        TabScreenWithFocusTrapWrapper: renderChildren,
    };
});

jest.mock('@components/DistanceRequest/DistanceRequestFooter', () => () => null);
jest.mock('@libs/actions/MapboxToken', () => ({init: jest.fn(), stop: jest.fn()}));

// The updates below really run. They are only wrapped so that a test can see when they start, or make one throw.
jest.mock('@libs/actions/IOU/TrackExpense', () => {
    const actual = jest.requireActual<typeof TrackExpense>('@libs/actions/IOU/TrackExpense');
    return {...actual, planRequestMoney: jest.fn(actual.planRequestMoney), planTrackExpense: jest.fn(actual.planTrackExpense)};
});
jest.mock('@libs/actions/IOU/Split', () => {
    const actual = jest.requireActual<typeof Split>('@libs/actions/IOU/Split');
    return {...actual, splitBill: jest.fn(actual.splitBill), completeSplitBill: jest.fn(actual.completeSplitBill)};
});
jest.mock('@libs/actions/IOU/SendInvoice', () => {
    const actual = jest.requireActual<typeof SendInvoice>('@libs/actions/IOU/SendInvoice');
    return {...actual, sendInvoice: jest.fn(actual.sendInvoice)};
});
jest.mock('@libs/telemetry/submitFollowUpAction', () => {
    const actual = jest.requireActual<typeof SubmitFollowUpAction>('@libs/telemetry/submitFollowUpAction');
    return {...actual, startTracking: jest.fn(actual.startTracking)};
});
jest.mock('@pages/iou/updateSplitTransactionsFromSplitExpensesFlow', () => {
    const actual = jest.requireActual<{default: typeof updateSplitTransactionsFromSplitExpensesFlow}>('@pages/iou/updateSplitTransactionsFromSplitExpensesFlow');
    return {__esModule: true, default: jest.fn(actual.default)};
});

TestHelper.setupGlobalFetchMock();

const ACCOUNT_ID = 1;
const EMAIL = 'member@test.com';
const FRIEND_ACCOUNT_ID = 2;
const FRIEND_EMAIL = 'friend@test.com';
const POLICY_ID = 'policy995';
const WORKSPACE_CHAT_ID = '995100';
const SELF_DM_ID = '995200';
const INVOICE_CHAT_ID = '995300';
const GROUP_CHAT_ID = '995400';
const DRAFT_ID = CONST.IOU.OPTIMISTIC_TRANSACTION_ID;
const SCAN_ID = '995500';
const SPLIT_ACTION_ID = '995600';
const EXPENSE_ID = '995700';

const RootStack = createRootStackNavigator();
const Tab = createBottomTabNavigator<TabNavigatorParamList>();
const PanelStack = createPlatformStackNavigator<RightModalNavigatorParamList>();
const MoneyRequestStack = createPlatformStackNavigator<MoneyRequestNavigatorParamList>();
const ReportStack = createPlatformStackNavigator<Record<string, {reportID: string}>>();
const SplitDetailsStack = createPlatformStackNavigator<SplitDetailsNavigatorParamList>();

/** Whether the user typed something in the first step of the create flow, which asks before it is closed with unsaved input */
let hasInputInFirstStep = false;

function FirstStep() {
    useDiscardChangesConfirmation({getHasUnsavedChanges: () => hasInputInFirstStep});
    return null;
}

function EmptyScreen() {
    return null;
}

/** The Inbox with its stack of chats, for the tests that check which chat is open behind the panel */
function InboxWithChats() {
    return (
        <ReportStack.Navigator>
            <ReportStack.Screen
                name={SCREENS.REPORT}
                component={EmptyScreen}
            />
        </ReportStack.Navigator>
    );
}

let hasChatsInInbox = false;

function Tabs() {
    return (
        <Tab.Navigator screenOptions={{headerShown: false}}>
            <Tab.Screen
                name={NAVIGATORS.REPORTS_SPLIT_NAVIGATOR}
                component={hasChatsInInbox ? InboxWithChats : EmptyScreen}
            />
            <Tab.Screen
                name={NAVIGATORS.SEARCH_FULLSCREEN_NAVIGATOR}
                component={EmptyScreen}
            />
        </Tab.Navigator>
    );
}

type DistancePage = typeof IOURequestStepDistanceMap | typeof DynamicIOURequestStepDistanceManual | typeof IOURequestStepDistanceOdometer;
/** The tab of the distance create screen that is open. The App gives each tab the props of the whole screen, so this does too. */
let OpenDistancePage: DistancePage = IOURequestStepDistanceMap;

function DistanceCreate(props: PlatformStackScreenProps<MoneyRequestNavigatorParamList, typeof SCREENS.MONEY_REQUEST.DISTANCE_CREATE>) {
    return <OpenDistancePage {...props} />;
}

function MoneyRequestFlow() {
    return (
        <MoneyRequestStack.Navigator>
            <MoneyRequestStack.Screen
                name={SCREENS.MONEY_REQUEST.CREATE}
                component={FirstStep}
            />
            <MoneyRequestStack.Screen
                name={SCREENS.MONEY_REQUEST.STEP_CONFIRMATION}
                component={IOURequestStepConfirmation}
            />
            <MoneyRequestStack.Screen
                name={SCREENS.MONEY_REQUEST.DYNAMIC_SPLIT_EXPENSE}
                component={DynamicSplitExpensePage}
            />
            <MoneyRequestStack.Screen
                name={SCREENS.MONEY_REQUEST.DISTANCE_CREATE}
                component={DistanceCreate}
            />
        </MoneyRequestStack.Navigator>
    );
}

function SplitDetailsFlow() {
    return (
        <SplitDetailsStack.Navigator>
            <SplitDetailsStack.Screen
                name={SCREENS.SPLIT_DETAILS.DYNAMIC_ROOT}
                // The page gets its report from its wrapper, so it is loaded the way the App's navigator does it
                getComponent={() => require<{default: React.ComponentType}>('@pages/iou/DynamicSplitBillDetailsPage').default}
            />
        </SplitDetailsStack.Navigator>
    );
}

function Panel() {
    return (
        <PanelStack.Navigator>
            <PanelStack.Screen
                name={SCREENS.RIGHT_MODAL.SEARCH_REPORT}
                component={EmptyScreen}
            />
            <PanelStack.Screen
                name={SCREENS.RIGHT_MODAL.SEARCH_MONEY_REQUEST_REPORT}
                component={EmptyScreen}
            />
            <PanelStack.Screen
                name={SCREENS.RIGHT_MODAL.MONEY_REQUEST}
                component={MoneyRequestFlow}
            />
            <PanelStack.Screen
                name={SCREENS.RIGHT_MODAL.SPLIT_DETAILS}
                component={SplitDetailsFlow}
            />
            <PanelStack.Screen
                name={SCREENS.RIGHT_MODAL.SETTINGS}
                component={EmptyScreen}
            />
        </PanelStack.Navigator>
    );
}

const policy: Policy = {
    ...createRandomPolicy(1, CONST.POLICY.TYPE.TEAM),
    id: POLICY_ID,
    role: CONST.POLICY.ROLE.ADMIN,
    pendingAction: undefined,
    outputCurrency: CONST.CURRENCY.USD,
    requiresCategory: false,
    requiresTag: false,
    // Without these the invoice button opens a form for them instead of sending the invoice
    invoice: createMock<Policy['invoice']>({companyName: 'Acme', companyWebsite: 'https://acme.test'}),
};

const workspaceChat = createMock<Report>({
    reportID: WORKSPACE_CHAT_ID,
    policyID: POLICY_ID,
    type: CONST.REPORT.TYPE.CHAT,
    chatType: CONST.REPORT.CHAT_TYPE.POLICY_EXPENSE_CHAT,
    isOwnPolicyExpenseChat: true,
    ownerAccountID: ACCOUNT_ID,
});

const selfDM = createMock<Report>({
    reportID: SELF_DM_ID,
    type: CONST.REPORT.TYPE.CHAT,
    chatType: CONST.REPORT.CHAT_TYPE.SELF_DM,
    ownerAccountID: ACCOUNT_ID,
    stateNum: CONST.REPORT.STATE_NUM.OPEN,
    statusNum: CONST.REPORT.STATUS_NUM.OPEN,
});

const groupChat = createMock<Report>({
    reportID: GROUP_CHAT_ID,
    type: CONST.REPORT.TYPE.CHAT,
    chatType: CONST.REPORT.CHAT_TYPE.GROUP,
    participants: {
        [ACCOUNT_ID]: {notificationPreference: CONST.REPORT.NOTIFICATION_PREFERENCE.ALWAYS},
        [FRIEND_ACCOUNT_ID]: {notificationPreference: CONST.REPORT.NOTIFICATION_PREFERENCE.ALWAYS},
    },
});

const manualDraft = createMock<Transaction>({
    transactionID: DRAFT_ID,
    amount: 1000,
    isAmountSet: true,
    merchant: 'Taxi',
    isMerchantSet: true,
    created: '2026-12-01',
    currency: CONST.CURRENCY.USD,
    comment: {},
    iouRequestType: CONST.IOU.REQUEST_TYPE.MANUAL,
    reimbursable: true,
    billable: false,
    participantsAutoAssigned: true,
});

const scanDraft = createMock<Transaction>({
    ...manualDraft,
    amount: 0,
    isAmountSet: undefined,
    merchant: '(none)',
    isMerchantSet: undefined,
    iouRequestType: CONST.IOU.REQUEST_TYPE.SCAN,
    receipt: {filename: 'receipt.jpg', source: 'path/to/receipt.jpg', type: ''},
});

// A receipt that could not be read, so the person who split it has to type the details in
const failedScan = createMock<Transaction>({
    transactionID: SCAN_ID,
    reportID: CONST.REPORT.SPLIT_REPORT_ID,
    amount: 0,
    merchant: '(none)',
    created: '2026-12-01',
    currency: CONST.CURRENCY.USD,
    comment: {
        splits: [
            {accountID: ACCOUNT_ID, email: EMAIL},
            {accountID: FRIEND_ACCOUNT_ID, email: FRIEND_EMAIL},
        ],
    },
    receipt: {filename: 'receipt.jpg', source: 'path/to/receipt.jpg', state: CONST.IOU.RECEIPT_STATE.SCAN_FAILED},
});

const splitAction = createMock<ReportAction>({
    reportActionID: SPLIT_ACTION_ID,
    actionName: CONST.REPORT.ACTIONS.TYPE.IOU,
    actorAccountID: ACCOUNT_ID,
    created: '2026-12-01 09:00:00.000',
    originalMessage: {type: CONST.IOU.REPORT_ACTION_TYPE.SPLIT, IOUTransactionID: SCAN_ID, participantAccountIDs: [ACCOUNT_ID, FRIEND_ACCOUNT_ID], amount: 0, currency: CONST.CURRENCY.USD},
    message: [{type: CONST.REPORT.MESSAGE.TYPE.COMMENT, html: 'split', text: 'split'}],
});

const trackedExpense = createMock<Transaction>({
    transactionID: EXPENSE_ID,
    reportID: SELF_DM_ID,
    amount: 300,
    merchant: 'Hotel',
    created: '2026-12-01',
    currency: CONST.CURRENCY.USD,
    status: CONST.TRANSACTION.STATUS.POSTED,
    comment: {},
});

// A total in the self DM is negative
const buildSplitDraft = (secondAmount: number) =>
    createMock<Transaction>({
        ...trackedExpense,
        comment: {
            originalTransactionID: EXPENSE_ID,
            splitExpenses: [
                {transactionID: '995701', amount: -100, created: '2026-12-01', merchant: 'Hotel'},
                {transactionID: '995702', amount: secondAmount, created: '2026-12-01', merchant: 'Hotel'},
            ],
        },
    });

const distanceDraft = createMock<Transaction>({
    ...manualDraft,
    comment: {
        type: CONST.TRANSACTION.TYPE.CUSTOM_UNIT,
        customUnit: {name: CONST.CUSTOM_UNITS.NAME_DISTANCE, customUnitRateID: CONST.CUSTOM_UNITS.FAKE_P2P_ID, distanceUnit: CONST.CUSTOM_UNITS.DISTANCE_UNIT_MILES, quantity: 10},
        waypoints: {
            waypoint0: {address: '123 Main St', lat: 40.7128, lng: -74.006, keyForList: 'start_waypoint'},
            waypoint1: {address: '456 Oak Ave', lat: 40.7589, lng: -73.9851, keyForList: 'stop_waypoint'},
        },
        odometerStart: 100,
        odometerEnd: 110,
    },
    routes: {route0: {distance: 16093.44, geometry: {coordinates: [[0, 1]]}}},
});

type Command = Parameters<typeof TestHelper.expectAPICommandToHaveBeenCalled>[0];

type SubmitCase = {
    name: string;

    /** The text on the button that finishes the expense */
    button: string;

    /** The first thing that runs after the wait. The confirmation page closes the panel before it creates the expense, so there it comes before `work`. */
    start: jest.Mock;

    /** The heavy update behind the button */
    work: jest.Mock;

    /** The request that saves the expense */
    command: Command;

    openPage: () => Promise<void>;
};

const openPanel = (name: string, params: Record<string, unknown>) =>
    act(() => {
        const isPanelOpen = navigationRef.getRootState().routes.at(-1)?.name === NAVIGATORS.RIGHT_MODAL_NAVIGATOR;
        navigationRef.dispatch(isPanelOpen ? StackActions.push(name, params) : StackActions.push(NAVIGATORS.RIGHT_MODAL_NAVIGATOR, {screen: name, params}));
    });

/** Opens the confirmation the way the App does, on top of the first step of the create flow */
const openConfirmation = async (iouType: IOUType, draft: Transaction) => {
    await act(async () => {
        await Onyx.set(`${ONYXKEYS.COLLECTION.TRANSACTION_DRAFT}${DRAFT_ID}`, draft);
    });
    openPanel(SCREENS.RIGHT_MODAL.MONEY_REQUEST, {screen: SCREENS.MONEY_REQUEST.CREATE});
    act(() =>
        navigationRef.dispatch(StackActions.push(SCREENS.MONEY_REQUEST.STEP_CONFIRMATION, {action: CONST.IOU.ACTION.CREATE, iouType, transactionID: DRAFT_ID, reportID: draft.reportID})),
    );
    await waitForBatchedUpdatesWithAct();
};

const openSplitBill = async (amount = 2000) => {
    await act(async () => {
        await Onyx.set(`${ONYXKEYS.COLLECTION.SPLIT_TRANSACTION_DRAFT}${SCAN_ID}`, {...failedScan, amount, isAmountSet: amount > 0, merchant: 'Dinner', isMerchantSet: true});
    });
    openPanel(SCREENS.RIGHT_MODAL.SPLIT_DETAILS, {screen: SCREENS.SPLIT_DETAILS.DYNAMIC_ROOT, params: {reportID: GROUP_CHAT_ID, reportActionID: SPLIT_ACTION_ID}});
    await waitForBatchedUpdatesWithAct();
};

const openSplitExpense = async (secondAmount = -200) => {
    await act(async () => {
        await Onyx.set(`${ONYXKEYS.COLLECTION.SPLIT_TRANSACTION_DRAFT}${EXPENSE_ID}`, buildSplitDraft(secondAmount));
    });
    openPanel(SCREENS.RIGHT_MODAL.MONEY_REQUEST, {
        screen: SCREENS.MONEY_REQUEST.DYNAMIC_SPLIT_EXPENSE,
        params: {splitReportID: SELF_DM_ID, originalTransactionID: EXPENSE_ID, splitExpenseTransactionID: '995701'},
    });
    await waitForBatchedUpdatesWithAct();
};

/** Opens a distance page from a quick action, which creates the expense without the confirmation */
const openDistanceQuickAction = async (page: DistancePage, iouRequestType: Transaction['iouRequestType']) => {
    OpenDistancePage = page;
    await act(async () => {
        await Onyx.set(`${ONYXKEYS.COLLECTION.TRANSACTION_DRAFT}${DRAFT_ID}`, {...distanceDraft, iouRequestType, reportID: SELF_DM_ID});
        await Onyx.set(`${ONYXKEYS.COLLECTION.SKIP_CONFIRMATION}${DRAFT_ID}`, true);
    });
    openPanel(SCREENS.RIGHT_MODAL.MONEY_REQUEST, {
        screen: SCREENS.MONEY_REQUEST.DISTANCE_CREATE,
        params: {action: CONST.IOU.ACTION.CREATE, iouType: CONST.IOU.TYPE.TRACK, transactionID: DRAFT_ID, reportID: SELF_DM_ID},
    });
    await waitForBatchedUpdatesWithAct();
};

const workspaceDraft: Transaction = {
    ...manualDraft,
    reportID: WORKSPACE_CHAT_ID,
    participants: [{reportID: WORKSPACE_CHAT_ID, policyID: POLICY_ID, isPolicyExpenseChat: true, selected: true}],
};
const selfDMDraft: Transaction = {...manualDraft, reportID: SELF_DM_ID, participants: [{accountID: 0, isSelfDM: true, reportID: SELF_DM_ID, selected: true}]};
const invoiceDraft: Transaction = {
    ...manualDraft,
    reportID: INVOICE_CHAT_ID,
    participants: [
        {accountID: FRIEND_ACCOUNT_ID, login: FRIEND_EMAIL, selected: true},
        {policyID: POLICY_ID, isSender: true},
    ],
};

const CONFIRMATION_CASES: SubmitCase[] = [
    {
        name: 'Create on the confirmation page',
        button: 'Create expense',
        start: jest.mocked(startTracking),
        work: jest.mocked(planRequestMoney),
        command: WRITE_COMMANDS.REQUEST_MONEY,
        openPage: () => openConfirmation(CONST.IOU.TYPE.SUBMIT, workspaceDraft),
    },
    {
        name: 'Create of a tracked expense on the confirmation page',
        button: 'Create expense',
        start: jest.mocked(startTracking),
        work: jest.mocked(planTrackExpense),
        command: WRITE_COMMANDS.TRACK_EXPENSE,
        openPage: () => openConfirmation(CONST.IOU.TYPE.TRACK, selfDMDraft),
    },
    {
        name: 'Split on the confirmation page',
        button: 'Split expense',
        start: jest.mocked(startTracking),
        work: jest.mocked(splitBill),
        command: WRITE_COMMANDS.SPLIT_BILL,
        openPage: () => openConfirmation(CONST.IOU.TYPE.SPLIT, workspaceDraft),
    },
    {
        name: 'Send invoice on the confirmation page',
        button: 'Send $10.00 invoice',
        start: jest.mocked(startTracking),
        work: jest.mocked(sendInvoice),
        command: WRITE_COMMANDS.SEND_INVOICE,
        openPage: () => openConfirmation(CONST.IOU.TYPE.INVOICE, invoiceDraft),
    },
];

/** Started from the Create menu, where the panel closes a few frames after the invoice is sent */
const GLOBAL_CREATE_INVOICE_CASE: SubmitCase = {
    name: 'Send invoice from the Create menu',
    button: 'Send $10.00 invoice',
    start: jest.mocked(startTracking),
    work: jest.mocked(sendInvoice),
    command: WRITE_COMMANDS.SEND_INVOICE,
    openPage: () => openConfirmation(CONST.IOU.TYPE.INVOICE, {...invoiceDraft, isFromGlobalCreate: true}),
};

const SPLIT_BILL_CASE: SubmitCase = {
    name: 'Finishing a split bill',
    button: 'Split expense',
    start: jest.mocked(completeSplitBill),
    work: jest.mocked(completeSplitBill),
    command: WRITE_COMMANDS.COMPLETE_SPLIT_BILL,
    openPage: () => openSplitBill(),
};
const SPLIT_EXPENSE_CASE: SubmitCase = {
    name: 'Save of a split expense',
    button: 'Save',
    start: jest.mocked(updateSplitTransactionsFromSplitExpensesFlow),
    work: jest.mocked(updateSplitTransactionsFromSplitExpensesFlow),
    command: WRITE_COMMANDS.SPLIT_TRANSACTION,
    openPage: () => openSplitExpense(),
};

const DISTANCE_QUICK_ACTION_CASES = [
    {name: 'Map', page: IOURequestStepDistanceMap, iouRequestType: CONST.IOU.REQUEST_TYPE.DISTANCE_MAP},
    {name: 'Manual', page: DynamicIOURequestStepDistanceManual, iouRequestType: CONST.IOU.REQUEST_TYPE.DISTANCE_MANUAL},
    {name: 'Odometer', page: IOURequestStepDistanceOdometer, iouRequestType: CONST.IOU.REQUEST_TYPE.DISTANCE_ODOMETER},
].map(({name, page, iouRequestType}) => ({
    name: `Create on the ${name} page of a distance quick action`,
    button: 'Create expense',
    command: WRITE_COMMANDS.TRACK_EXPENSE,
    openPage: () => openDistanceQuickAction(page, iouRequestType),
}));

const CASES = [...CONFIRMATION_CASES, SPLIT_BILL_CASE, SPLIT_EXPENSE_CASE];

const renderApp = async (
    tab: typeof NAVIGATORS.REPORTS_SPLIT_NAVIGATOR | typeof NAVIGATORS.SEARCH_FULLSCREEN_NAVIGATOR = NAVIGATORS.REPORTS_SPLIT_NAVIGATOR,
    reportsInPanel: string[] = [],
    chatsInInbox: string[] = [],
) => {
    hasChatsInInbox = chatsInInbox.length > 0;
    const openTab = hasChatsInInbox
        ? {name: tab, state: {index: chatsInInbox.length - 1, routes: chatsInInbox.map((reportID) => ({name: SCREENS.REPORT, params: {reportID}}))}}
        : {name: tab};
    const tabs = {name: NAVIGATORS.TAB_NAVIGATOR, state: {routes: [openTab]}};
    const panel = {name: NAVIGATORS.RIGHT_MODAL_NAVIGATOR, state: {index: reportsInPanel.length - 1, routes: reportsInPanel.map((name) => ({name, params: {reportID: WORKSPACE_CHAT_ID}}))}};
    render(
        <ComposeProviders components={[OnyxListItemProvider, HTMLEngineProvider, CurrentUserPersonalDetailsProvider, LocaleContextProvider, CurrencyListContextProvider]}>
            <NavigationContainer
                ref={navigationRef}
                initialState={reportsInPanel.length > 0 ? {index: 1, routes: [tabs, panel]} : {routes: [tabs]}}
            >
                <RootStack.Navigator>
                    <RootStack.Screen
                        name={NAVIGATORS.TAB_NAVIGATOR}
                        component={Tabs}
                    />
                    <RootStack.Screen
                        name={NAVIGATORS.RIGHT_MODAL_NAVIGATOR}
                        component={Panel}
                    />
                    <RootStack.Screen
                        name={SCREENS.MONEY_REQUEST.RECEIPT_PREVIEW}
                        component={EmptyScreen}
                    />
                </RootStack.Navigator>
            </NavigationContainer>
        </ComposeProviders>,
    );
    await waitForBatchedUpdatesWithAct();
};

type OpenRoute = {name: string; state?: {routes: OpenRoute[]}};

/** The names of the open screens, such as the tabs and then each page in the side panel */
const getOpenScreens = (routes: OpenRoute[] = navigationRef.getRootState().routes): unknown[] => routes.map(({name, state}) => (state ? [name, getOpenScreens(state.routes)] : name));

/** Goes back one step at a time until these screens are the open ones */
const goBackTo = (screens: unknown[]) => {
    // More steps than any flow here has, so a page that can't be left fails the test instead of hanging it
    for (let step = 0; step < 10 && JSON.stringify(getOpenScreens()) !== JSON.stringify(screens); step++) {
        act(() => navigationRef.goBack());
    }
    expect(getOpenScreens()).toEqual(screens);
};

const ONLY_TABS = [[NAVIGATORS.TAB_NAVIGATOR, [NAVIGATORS.REPORTS_SPLIT_NAVIGATOR, NAVIGATORS.SEARCH_FULLSCREEN_NAVIGATOR]]];

const pressButton = (text: string) => fireEvent.press(screen.getByText(text));
/** Looks inside buttons only, because a receipt that is still loading has a spinner of its own */
const isSpinning = () => screen.queryAllByRole('button').some((button) => within(button).UNSAFE_queryByType(ActivityIndicator) !== null);
/** Holds an update back between the press and its start, which is when the spinner has to show */
const stopTimers = () => jest.useFakeTimers({doNotFake: ['setImmediate', 'nextTick', 'queueMicrotask']});
/** Lets the stored data the handlers read arrive, without letting any timer run */
const flushPromises = () =>
    act(
        async () =>
            new Promise<void>((resolve) => {
                setImmediate(resolve);
            }),
    );
/** Runs everything a press started. Screens don't animate in Jest, so each wait for an animation ends at its time limit. */
const settle = async () => {
    for (let elapsed = 0; elapsed < CONST.MAX_TRANSITION_DURATION_MS * 6; elapsed += 500) {
        await act(async () => jest.advanceTimersByTimeAsync(500));
    }
    jest.useRealTimers();
    await waitForBatchedUpdatesWithAct();
};

/** Presses Enter, alone or with other keys, by calling what the page on screen registered for it */
const watchShortcuts = () => {
    const subscribeSpy = jest.spyOn(KeyboardShortcut, 'subscribe');
    return (modifiers: string[]) => {
        const callback = subscribeSpy.mock.calls.findLast(
            ([key, , , shortcutModifiers]) => key === CONST.KEYBOARD_SHORTCUTS.ENTER.shortcutKey && [...(shortcutModifiers ?? [])].join() === modifiers.join(),
        )?.[1];
        if (!callback) {
            throw new Error('Nothing listens to this shortcut');
        }
        act(() => callback());
    };
};

describe('Creating an expense', () => {
    beforeAll(() => {
        Onyx.init({keys: ONYXKEYS});
    });

    beforeEach(async () => {
        jest.clearAllMocks();
        hasInputInFirstStep = false;
        jest.mocked(getIsNarrowLayout).mockReturnValue(false);
        jest.mocked(check).mockResolvedValue(RESULTS.GRANTED);
        await act(async () => {
            await Onyx.clear();
            await Onyx.multiSet({
                [ONYXKEYS.SESSION]: {accountID: ACCOUNT_ID, email: EMAIL},
                [ONYXKEYS.PERSONAL_DETAILS_LIST]: {
                    [ACCOUNT_ID]: {accountID: ACCOUNT_ID, login: EMAIL},
                    [FRIEND_ACCOUNT_ID]: {accountID: FRIEND_ACCOUNT_ID, login: FRIEND_EMAIL},
                },
                [`${ONYXKEYS.COLLECTION.POLICY}${POLICY_ID}` as const]: policy,
                [`${ONYXKEYS.COLLECTION.REPORT}${WORKSPACE_CHAT_ID}` as const]: workspaceChat,
                [`${ONYXKEYS.COLLECTION.REPORT}${SELF_DM_ID}` as const]: selfDM,
                [`${ONYXKEYS.COLLECTION.REPORT}${GROUP_CHAT_ID}` as const]: groupChat,
                [`${ONYXKEYS.COLLECTION.REPORT_ACTIONS}${GROUP_CHAT_ID}` as const]: {[SPLIT_ACTION_ID]: splitAction},
                [`${ONYXKEYS.COLLECTION.TRANSACTION}${SCAN_ID}` as const]: failedScan,
                [`${ONYXKEYS.COLLECTION.TRANSACTION}${EXPENSE_ID}` as const]: trackedExpense,
            });
        });
    });

    afterEach(() => {
        jest.useRealTimers();
        jest.restoreAllMocks();
    });

    describe.each(CASES)('$name', ({button, start, work, command, openPage}) => {
        it('shows the spinner before the update starts, saves once and closes the panel', async () => {
            // Given the page open on top of the chat
            await renderApp();
            await openPage();
            const screensBeforePress = getOpenScreens();

            // When the user presses the button twice, with the timers stopped so that the update can't start yet
            stopTimers();
            pressButton(button);
            pressButton(button);
            await flushPromises();

            // Then the spinner is up while the page is still there, because nothing new can be drawn once the update starts
            expect(isSpinning()).toBe(true);
            expect(start).not.toHaveBeenCalled();
            expect(getOpenScreens()).toEqual(screensBeforePress);

            // And the expense is saved once, because the second press is ignored while the first one waits
            await settle();
            expect(work).toHaveBeenCalledTimes(1);
            TestHelper.expectAPICommandToHaveBeenCalled(command, 1);

            // And only the panel closes
            expect(getOpenScreens()).toEqual(ONLY_TABS);
        });

        it('shows the spinner and saves once with the Enter key', async () => {
            // Given the page open on top of the chat
            const pressKeys = watchShortcuts();
            await renderApp();
            await openPage();

            // When the user presses Enter, which is how most people finish the form on a computer
            stopTimers();
            pressKeys([]);
            await flushPromises();

            // Then the spinner is up before the update starts, because the update blocks everything that is drawn after it
            expect(isSpinning()).toBe(true);
            expect(start).not.toHaveBeenCalled();

            // And the expense is saved once
            await settle();
            expect(work).toHaveBeenCalledTimes(1);
            TestHelper.expectAPICommandToHaveBeenCalled(command, 1);
        });

        it.each([
            {layout: 'wide', isNarrow: false},
            {layout: 'narrow', isNarrow: true},
        ])('still saves once when the user closes the panel before the update has started on a $layout screen', async ({isNarrow}) => {
            // Given the page open on top of the chat
            jest.mocked(getIsNarrowLayout).mockReturnValue(isNarrow);
            await renderApp();
            await openPage();

            // When the user presses the button and closes the panel right away, which can happen on a busy device
            stopTimers();
            pressButton(button);
            expect(start).not.toHaveBeenCalled();
            act(() => Navigation.dismissModal());
            await flushPromises();
            await settle();

            // Then the expense is still saved once, because the user asked for it and would never know that it is missing
            expect(work).toHaveBeenCalledTimes(1);
            TestHelper.expectAPICommandToHaveBeenCalled(command, 1);

            // And the chat they went back to is still open
            expect(getOpenScreens()).toEqual(ONLY_TABS);
        });

        it('still saves once when the user goes back one step before the update has started', async () => {
            // Given the page open on top of Spend
            await renderApp(NAVIGATORS.SEARCH_FULLSCREEN_NAVIGATOR);
            await openPage();

            // When the user presses the button and goes back right away
            stopTimers();
            pressButton(button);
            expect(start).not.toHaveBeenCalled();
            act(() => navigationRef.goBack());
            await flushPromises();
            await settle();

            // Then the expense is still saved once, because the user confirmed it before leaving
            expect(work).toHaveBeenCalledTimes(1);
            TestHelper.expectAPICommandToHaveBeenCalled(command, 1);

            // And the panel is closed, because an earlier step of a finished expense has nothing left to do, and Spend is still open
            expect(getOpenScreens()).toEqual(ONLY_TABS);
            expect(navigationRef.getCurrentRoute()?.name).toBe(NAVIGATORS.SEARCH_FULLSCREEN_NAVIGATOR);
        });
    });

    // Saving a split expense is left out, because it closes the chat on purpose: the expense shown there is replaced by its splits
    it.each([...CONFIRMATION_CASES, SPLIT_BILL_CASE])(
        '$name saves once and leaves the chat in the panel open when the user goes back to it before the update has started',
        async ({button, start, command, openPage}) => {
            // Given the page open on top of a chat in the side panel, as when the chat is opened from Spend
            await renderApp(NAVIGATORS.SEARCH_FULLSCREEN_NAVIGATOR, [SCREENS.RIGHT_MODAL.SEARCH_REPORT]);
            const screensOfChat = getOpenScreens();
            await openPage();

            // When the user presses the button and goes all the way back to the chat right away
            stopTimers();
            pressButton(button);
            expect(start).not.toHaveBeenCalled();
            goBackTo(screensOfChat);
            await flushPromises();
            await settle();

            // Then the expense is saved once and the chat they went back to is still open
            TestHelper.expectAPICommandToHaveBeenCalled(command, 1);
            expect(getOpenScreens()).toEqual(screensOfChat);
        },
    );

    describe.each(CONFIRMATION_CASES)('$name after the user left', ({button, openPage}) => {
        it('has no spinner on the next expense', async () => {
            // Given a user who left right after the press
            await renderApp();
            await openPage();
            stopTimers();
            pressButton(button);
            act(() => navigationRef.goBack());
            await settle();

            // When they open the page for the next expense
            await openPage();

            // Then the button is ready, because the wait of the last expense must not carry over
            expect(screen.getByText(button)).toBeOnTheScreen();
            expect(isSpinning()).toBe(false);
        });
    });

    describe.each([...CONFIRMATION_CASES, SPLIT_BILL_CASE])('$name with Ctrl+Enter', ({button, start, work, command, openPage}) => {
        it('shows the spinner before the update starts and saves once', async () => {
            // Given the page open on top of the chat
            const pressKeys = watchShortcuts();
            await renderApp();
            await openPage();

            // When the user presses Ctrl+Enter, which confirms without going through the button
            stopTimers();
            pressKeys(['CTRL']);
            await flushPromises();

            // Then the spinner is up before the update starts, the same as with a press
            expect(isSpinning()).toBe(true);
            expect(start).not.toHaveBeenCalled();

            // And the expense is saved once
            await settle();
            expect(work).toHaveBeenCalledTimes(1);
            TestHelper.expectAPICommandToHaveBeenCalled(command, 1);
        });

        it('saves once when it follows a click', async () => {
            // Given the page open on top of the chat
            const pressKeys = watchShortcuts();
            await renderApp();
            await openPage();

            // When the user clicks the button and presses Ctrl+Enter before the update has started
            stopTimers();
            pressButton(button);
            pressKeys(['CTRL']);
            await settle();

            // Then there is one expense, because the shortcut does not see that the button is already loading
            expect(work).toHaveBeenCalledTimes(1);
            TestHelper.expectAPICommandToHaveBeenCalled(command, 1);
        });
    });

    it.each([
        {field: 'amount', missing: {amount: 0, isAmountSet: false}},
        {field: 'merchant', missing: {merchant: '', isMerchantSet: false}},
    ])('Create without the $field shows the error and no spinner, and works once it is filled in', async ({missing}) => {
        // Given a workspace expense with a required field left empty
        await renderApp();
        await openConfirmation(CONST.IOU.TYPE.SUBMIT, {...workspaceDraft, ...missing});

        // When the user presses Create
        pressButton('Create expense');

        // Then the error shows and nothing spins, because there is nothing to wait for
        expect(screen.getByText(TestHelper.translateLocal('common.error.fieldRequired'))).toBeOnTheScreen();
        expect(isSpinning()).toBe(false);
        await waitForBatchedUpdatesWithAct();
        expect(planRequestMoney).not.toHaveBeenCalled();

        // When the user fills the field in and presses Create again
        await act(async () => {
            await Onyx.merge(`${ONYXKEYS.COLLECTION.TRANSACTION_DRAFT}${DRAFT_ID}`, {amount: 1000, isAmountSet: true, merchant: 'Taxi', isMerchantSet: true});
        });
        stopTimers();
        pressButton('Create expense');

        // Then the spinner shows and the expense is saved, because the refused press must not block the next one
        expect(isSpinning()).toBe(true);
        await settle();
        TestHelper.expectAPICommandToHaveBeenCalled(WRITE_COMMANDS.REQUEST_MONEY, 1);
    });

    it('Finishing a split bill without the amount shows the error and no spinner, and works once it is filled in', async () => {
        // Given a split bill whose amount is still missing
        await renderApp();
        await openSplitBill(0);

        // When the user presses the button
        pressButton('Split expense');

        // Then an error shows and nothing spins, because there is nothing to wait for
        expect(screen.getByText(TestHelper.translateLocal('common.error.enterAmount'))).toBeOnTheScreen();
        expect(isSpinning()).toBe(false);
        await waitForBatchedUpdatesWithAct();
        expect(completeSplitBill).not.toHaveBeenCalled();

        // When the user fills the amount in and presses the button again
        await act(async () => {
            await Onyx.merge(`${ONYXKEYS.COLLECTION.SPLIT_TRANSACTION_DRAFT}${SCAN_ID}`, {amount: 2000, isAmountSet: true});
        });
        stopTimers();
        pressButton('Split expense');

        // Then the spinner shows and the split is finished, so the refused press left the button ready
        expect(isSpinning()).toBe(true);
        await settle();
        TestHelper.expectAPICommandToHaveBeenCalled(WRITE_COMMANDS.COMPLETE_SPLIT_BILL, 1);
    });

    it("Save of a split expense shows the error and no spinner when the amounts don't add up, and works once they do", async () => {
        // Given two splits that are 1.00 more than the expense
        await renderApp();
        await openSplitExpense(-300);

        // When the user presses Save
        pressButton('Save');

        // Then the error shows and nothing spins, because there is nothing to wait for
        expect(screen.getByText(/^Total amount is \$1\.00 .* than the original expense\.$/)).toBeOnTheScreen();
        expect(isSpinning()).toBe(false);
        await waitForBatchedUpdatesWithAct();
        expect(updateSplitTransactionsFromSplitExpensesFlow).not.toHaveBeenCalled();

        // When the user corrects the amount and presses Save again
        await act(async () => {
            await Onyx.set(`${ONYXKEYS.COLLECTION.SPLIT_TRANSACTION_DRAFT}${EXPENSE_ID}`, buildSplitDraft(-200));
        });
        stopTimers();
        pressButton('Save');

        // Then the spinner shows and the splits are saved, so the refused press left the button ready
        expect(isSpinning()).toBe(true);
        await settle();
        TestHelper.expectAPICommandToHaveBeenCalled(WRITE_COMMANDS.SPLIT_TRANSACTION, 1);
    });

    it('Save of a split expense clears the spinner when the update throws, so the user can try again', async () => {
        // Given an update that throws the first time
        const alertSpy = jest.spyOn(Log, 'alert').mockImplementation(() => {});
        jest.mocked(updateSplitTransactionsFromSplitExpensesFlow).mockImplementationOnce(() => {
            throw new Error('update failed');
        });
        await renderApp();
        await openSplitExpense();

        // When the user presses Save
        stopTimers();
        pressButton('Save');
        await settle();

        // Then the failure is logged and the button is ready again on the same page, because nothing was created
        expect(alertSpy).toHaveBeenCalledTimes(1);
        expect(isSpinning()).toBe(false);

        // And a second press saves the splits
        stopTimers();
        pressButton('Save');
        await settle();
        TestHelper.expectAPICommandToHaveBeenCalled(WRITE_COMMANDS.SPLIT_TRANSACTION, 1);
    });

    it('Create clears the spinner when closing the panel throws, so the user can try again', async () => {
        // Given a submit that fails before the expense is created
        const alertSpy = jest.spyOn(Log, 'alert').mockImplementation(() => {});
        jest.spyOn(Navigation, 'dismissModal').mockImplementationOnce(() => {
            throw new Error('navigation failed');
        });
        await renderApp(NAVIGATORS.SEARCH_FULLSCREEN_NAVIGATOR);
        await openConfirmation(CONST.IOU.TYPE.SUBMIT, workspaceDraft);

        // When the user presses Create
        stopTimers();
        pressButton('Create expense');
        // Shorter than the 5 seconds after which the spinner clears by itself
        await act(async () => jest.advanceTimersByTimeAsync(1500));

        // Then the failure is logged and the button is ready again on the same page, because nothing was created
        expect(alertSpy).toHaveBeenCalledTimes(1);
        expect(isSpinning()).toBe(false);

        // And a second press creates the expense
        stopTimers();
        pressButton('Create expense');
        await settle();
        TestHelper.expectAPICommandToHaveBeenCalled(WRITE_COMMANDS.REQUEST_MONEY, 1);
    });

    it('Split clears the spinner when the page stays open because the receipt could not be read', async () => {
        // Given a scan to split with a new group, whose receipt file is not there, so there is nothing to send yet
        await renderApp();
        await openConfirmation(CONST.IOU.TYPE.SPLIT, {
            ...scanDraft,
            receipt: undefined,
            reportID: '995900',
            participants: [{accountID: FRIEND_ACCOUNT_ID, login: FRIEND_EMAIL, selected: true}],
        });
        const screensBeforePress = getOpenScreens();

        // When the user presses the button
        stopTimers();
        pressButton('Split expense');
        expect(isSpinning()).toBe(true);
        await settle();

        // Then the page is still open and the spinner is gone, because it would spin forever otherwise
        expect(getOpenScreens()).toEqual(screensBeforePress);
        expect(isSpinning()).toBe(false);
    });

    describe('Create of a scan, which asks for the location first', () => {
        const openScan = () => openConfirmation(CONST.IOU.TYPE.SUBMIT, {...scanDraft, reportID: WORKSPACE_CHAT_ID, participants: workspaceDraft.participants});
        const getSentLocation = () => {
            const body = TestHelper.getFetchMockCalls(WRITE_COMMANDS.REQUEST_MONEY).at(0)?.[1]?.body;
            return body instanceof FormData ? body.get('receiptGpsPoints') : undefined;
        };

        beforeEach(async () => {
            await act(async () => {
                await Onyx.set(ONYXKEYS.USER_LOCATION, {latitude: 40.7128, longitude: -74.006});
            });
        });

        it.each([
            {answer: RESULTS.GRANTED, location: JSON.stringify({lat: 40.7128, long: -74.006})},
            {answer: RESULTS.DENIED, location: null},
        ])('sends the location only when the permission is granted ($answer)', async ({answer, location}) => {
            // Given a scan and a user who answered the location question before
            jest.mocked(check).mockResolvedValue(answer);
            await renderApp();
            await openScan();

            // When the user presses Create
            stopTimers();
            pressButton('Create expense');
            expect(isSpinning()).toBe(true);
            await settle();

            // Then the expense is created once and follows that answer, because a location may not be sent without permission
            TestHelper.expectAPICommandToHaveBeenCalled(WRITE_COMMANDS.REQUEST_MONEY, 1);
            expect(getSentLocation()).toBe(location);
        });

        it('keeps the receipt preview open that the user opened while the permission was read', async () => {
            // Given a scan that waits for the location permission
            const {promise, resolve} = Promise.withResolvers<typeof RESULTS.GRANTED>();
            await renderApp(NAVIGATORS.SEARCH_FULLSCREEN_NAVIGATOR);
            await openScan();
            jest.mocked(check).mockReturnValue(promise);
            stopTimers();
            pressButton('Create expense');
            await flushPromises();

            // When the user opens the receipt before the answer is there
            fireEvent.press(screen.getByLabelText(TestHelper.translateLocal('accessibilityHints.viewAttachment')));
            expect(navigationRef.getCurrentRoute()?.name).toBe(SCREENS.MONEY_REQUEST.RECEIPT_PREVIEW);
            await act(async () => resolve(RESULTS.GRANTED));
            await settle();

            // Then the expense is created and the receipt stays open, and Back leads to Spend because the page under it is done
            TestHelper.expectAPICommandToHaveBeenCalled(WRITE_COMMANDS.REQUEST_MONEY, 1);
            expect(navigationRef.getCurrentRoute()?.name).toBe(SCREENS.MONEY_REQUEST.RECEIPT_PREVIEW);
            act(() => navigationRef.goBack());
            await waitForBatchedUpdatesWithAct();
            expect(getOpenScreens()).toEqual(ONLY_TABS);
        });

        it('keeps the spinner while the permission is read, and creates the expense when the user leaves meanwhile', async () => {
            // Given a device that takes long to read the location permission
            const {promise, resolve} = Promise.withResolvers<typeof RESULTS.GRANTED>();
            await renderApp();
            await openScan();
            jest.mocked(check).mockReturnValue(promise);

            // When the user presses Create
            stopTimers();
            pressButton('Create expense');
            await act(async () => jest.advanceTimersByTimeAsync(100));

            // Then the spinner stays, because the expense is not created yet
            expect(isSpinning()).toBe(true);
            expect(startTracking).not.toHaveBeenCalled();

            // When the user closes the panel before the answer is there
            act(() => Navigation.dismissModal());
            await act(async () => resolve(RESULTS.GRANTED));
            await settle();

            // Then the expense is still created once, with the location, and the chat stays open
            TestHelper.expectAPICommandToHaveBeenCalled(WRITE_COMMANDS.REQUEST_MONEY, 1);
            expect(getSentLocation()).toBe(JSON.stringify({lat: 40.7128, long: -74.006}));
            expect(getOpenScreens()).toEqual(ONLY_TABS);
        });
    });

    const REPORT_FROM_SPEND = {place: 'a report opened from Spend', reportsInPanel: [SCREENS.RIGHT_MODAL.SEARCH_MONEY_REQUEST_REPORT]};
    const REPORT_FROM_REPORT = {place: 'a report opened from another report', reportsInPanel: [SCREENS.RIGHT_MODAL.SEARCH_REPORT, SCREENS.RIGHT_MODAL.SEARCH_REPORT]};
    it.each(
        [...CONFIRMATION_CASES, SPLIT_BILL_CASE].flatMap((testCase) => [
            {...testCase, ...REPORT_FROM_SPEND},
            {...testCase, ...REPORT_FROM_REPORT},
        ]),
    )('$name leaves $place open when the user goes back to it before the update has started', async ({button, command, openPage, reportsInPanel}) => {
        // Given the page open on top of a report in the side panel
        await renderApp(NAVIGATORS.SEARCH_FULLSCREEN_NAVIGATOR, reportsInPanel);
        const screensOfReport = getOpenScreens();
        await openPage();

        // When the user presses the button and goes back to the report before the update has started
        stopTimers();
        pressButton(button);
        goBackTo(screensOfReport);
        await settle();

        // Then the expense is saved once and the report they went back to is still open, because the update only closes its own page
        TestHelper.expectAPICommandToHaveBeenCalled(command, 1);
        expect(getOpenScreens()).toEqual(screensOfReport);
    });

    it('Finishing a split bill clears the spinner when the update throws, so the user can try again', async () => {
        // Given an update that throws the first time
        jest.spyOn(Log, 'alert').mockImplementation(() => {});
        jest.mocked(completeSplitBill).mockImplementationOnce(() => {
            throw new Error('update failed');
        });
        await renderApp();
        await openSplitBill();

        // When the user presses the button
        stopTimers();
        pressButton('Split expense');
        await settle();

        // Then the button is ready again, because the page is still open and nothing was saved
        expect(isSpinning()).toBe(false);
    });

    it('Finishing a split bill does not bring back a split that was deleted before the update has started', async () => {
        // Given a split bill that is ready to finish
        await renderApp();
        await openSplitBill();

        // When the user presses the button and the split is deleted on another device before the update has started
        stopTimers();
        pressButton('Split expense');
        await flushPromises();
        const splitKey = `${ONYXKEYS.COLLECTION.TRANSACTION}${SCAN_ID}` as const;
        await act(async () => Onyx.set(splitKey, null));
        await settle();

        // Then it stays deleted, because the page still holds the old copy and saving that would undo the deletion
        expect(await getOnyxValue(splitKey)).toBeFalsy();
        expect(completeSplitBill).not.toHaveBeenCalled();
    });

    it('starts the scan location check without waiting for a spinner frame', async () => {
        // Given a scanned receipt that requires location permission
        await renderApp();
        await openConfirmation(CONST.IOU.TYPE.SUBMIT, {
            ...scanDraft,
            reportID: WORKSPACE_CHAT_ID,
            participants: workspaceDraft.participants,
        });
        jest.mocked(check).mockClear();

        // When the user confirms before any deferred work can run
        stopTimers();
        pressButton('Create expense');
        await flushPromises();

        // Then the permission lookup has already started, because it leaves time to draw the spinner by itself
        expect(check).toHaveBeenCalled();
    });

    it('Global create leaves a report opened from Spend open when the user goes back to it before the update has started', async () => {
        // Given a global-create confirmation open on top of a report in the side panel over Spend
        await renderApp(NAVIGATORS.SEARCH_FULLSCREEN_NAVIGATOR, [SCREENS.RIGHT_MODAL.SEARCH_MONEY_REQUEST_REPORT]);
        const screensOfReport = getOpenScreens();
        await openConfirmation(CONST.IOU.TYPE.SUBMIT, {...workspaceDraft, isFromGlobalCreate: true});

        // When the user presses Create and goes back to the report before the deferred submit starts
        stopTimers();
        pressButton('Create expense');
        goBackTo(screensOfReport);
        await settle();

        // Then the expense is saved once and the report in the side panel stays open
        TestHelper.expectAPICommandToHaveBeenCalled(WRITE_COMMANDS.REQUEST_MONEY, 1);
        expect(getOpenScreens()).toEqual(screensOfReport);
    });

    it('Save of a split expense does not save twice when the user switches tabs during the spinner wait', async () => {
        // Given the split expense page open on the Amount tab
        await renderApp();
        await openSplitExpense();

        // When the user presses Save on Amount, then switches to Percentage and presses Save before the first save starts
        stopTimers();
        pressButton('Save');
        await flushPromises();
        expect(isSpinning()).toBe(true);
        expect(updateSplitTransactionsFromSplitExpensesFlow).not.toHaveBeenCalled();

        mockSplitTab = CONST.TAB.SPLIT.PERCENTAGE;
        await act(async () => Onyx.merge(`${ONYXKEYS.COLLECTION.REPORT}${SELF_DM_ID}`, {lastMessageText: 'switch tab'}));
        pressButton('Save');
        await settle();

        mockSplitTab = CONST.TAB.SPLIT.AMOUNT;

        // Then the split is saved once, because all tabs share one lock
        expect(updateSplitTransactionsFromSplitExpensesFlow).toHaveBeenCalledTimes(1);
        TestHelper.expectAPICommandToHaveBeenCalled(WRITE_COMMANDS.SPLIT_TRANSACTION, 1);
    });

    // Send invoice is left out. It closes the open panel a frame after its work starts, whichever one that is, and did so before it had a spinner.
    it.each([...DISTANCE_QUICK_ACTION_CASES, ...CONFIRMATION_CASES, SPLIT_BILL_CASE, SPLIT_EXPENSE_CASE].filter(({command}) => command !== WRITE_COMMANDS.SEND_INVOICE))(
        '$name leaves a panel open that the user opened after leaving, and saves once',
        async ({button, command, openPage}) => {
            // Given the page open on top of Spend
            await renderApp(NAVIGATORS.SEARCH_FULLSCREEN_NAVIGATOR);
            await openPage();

            // When the user presses the button, closes the panel and opens another one right away
            stopTimers();
            pressButton(button);
            act(() => Navigation.dismissModal());
            await flushPromises();
            openPanel(SCREENS.RIGHT_MODAL.SETTINGS, {});
            const screensOfOtherPanel = getOpenScreens();
            await settle();

            // Then the expense is saved once and the other panel is still open, because the update may only close its own
            TestHelper.expectAPICommandToHaveBeenCalled(command, 1);
            expect(getOpenScreens()).toEqual(screensOfOtherPanel);
        },
    );

    it.each([...DISTANCE_QUICK_ACTION_CASES, ...CONFIRMATION_CASES, SPLIT_BILL_CASE, SPLIT_EXPENSE_CASE])(
        '$name leaves a panel open that covers the page, and saves once',
        async ({button, command, openPage}) => {
            // Given the page open on top of Spend
            await renderApp(NAVIGATORS.SEARCH_FULLSCREEN_NAVIGATOR);
            await openPage();

            // When the user presses the button and opens the keyboard shortcuts before the update has started
            stopTimers();
            pressButton(button);
            await flushPromises();
            openPanel(SCREENS.RIGHT_MODAL.SETTINGS, {});
            await settle();

            // Then the expense is saved once and the keyboard shortcuts are still open, because the user is reading them
            TestHelper.expectAPICommandToHaveBeenCalled(command, 1);
            expect(navigationRef.getCurrentRoute()?.name).toBe(SCREENS.RIGHT_MODAL.SETTINGS);
        },
    );

    it.each([...DISTANCE_QUICK_ACTION_CASES, ...CONFIRMATION_CASES, SPLIT_BILL_CASE, SPLIT_EXPENSE_CASE])(
        '$name closes when the user comes back to it from another panel',
        async ({button, command, openPage}) => {
            // Given an expense that was saved while the keyboard shortcuts covered its page
            await renderApp(NAVIGATORS.SEARCH_FULLSCREEN_NAVIGATOR);
            await openPage();
            stopTimers();
            pressButton(button);
            await flushPromises();
            openPanel(SCREENS.RIGHT_MODAL.SETTINGS, {});
            await settle();

            // When the user closes the keyboard shortcuts
            act(() => navigationRef.goBack());
            await waitForBatchedUpdatesWithAct();

            // Then the finished page closes too, because it has nothing left to do and on some pages a second press would save the expense again
            expect(getOpenScreens()).toEqual(ONLY_TABS);
            TestHelper.expectAPICommandToHaveBeenCalled(command, 1);
        },
    );

    it('Save of a split expense takes the chat behind another panel back from the expense that is replaced', async () => {
        // Given the split page opened from the chat of the expense, which is open on top of the self DM
        await renderApp(NAVIGATORS.REPORTS_SPLIT_NAVIGATOR, [], [SELF_DM_ID, '995800']);
        await openSplitExpense();
        expect(Navigation.getTopmostReportId()).toBe('995800');

        // When the user presses Save and opens the keyboard shortcuts before the update has started
        stopTimers();
        pressButton('Save');
        await flushPromises();
        openPanel(SCREENS.RIGHT_MODAL.SETTINGS, {});
        await settle();

        // Then the keyboard shortcuts stay open over the self DM, because the chat of the replaced expense only shows "Not found"
        TestHelper.expectAPICommandToHaveBeenCalled(WRITE_COMMANDS.SPLIT_TRANSACTION, 1);
        expect(navigationRef.getCurrentRoute()?.name).toBe(SCREENS.RIGHT_MODAL.SETTINGS);
        expect(Navigation.getTopmostReportId()).toBe(SELF_DM_ID);
    });

    it('Confirming the same draft again after going back creates one expense', async () => {
        // Given a user who presses Create and goes back one step before the spinner is drawn
        await renderApp(NAVIGATORS.SEARCH_FULLSCREEN_NAVIGATOR);
        await openConfirmation(CONST.IOU.TYPE.SUBMIT, workspaceDraft);
        stopTimers();
        pressButton('Create expense');
        act(() => navigationRef.goBack());
        await flushPromises();

        // Then the flow is closed already, as it was when the press did the work itself, so there is no step left to confirm the draft again from
        expect(getOpenScreens()).toEqual(ONLY_TABS);
        await settle();
        TestHelper.expectAPICommandToHaveBeenCalled(WRITE_COMMANDS.REQUEST_MONEY, 1);
    });

    it.each([...CONFIRMATION_CASES, GLOBAL_CREATE_INVOICE_CASE])(
        '$name does not ask about discarding what was just sent when the user goes back to the step they typed it in',
        async ({button, command, openPage}) => {
            // Given a first step that holds the typed amount, with the confirmation on top of it
            await renderApp(NAVIGATORS.SEARCH_FULLSCREEN_NAVIGATOR);
            hasInputInFirstStep = true;
            await openPage();

            // When the user presses the button and goes back before the update has started
            stopTimers();
            pressButton(button);
            act(() => navigationRef.goBack());
            await flushPromises();
            await settle();

            // Then the expense is saved and the flow closes without a question, because Discard couldn't take the expense back anymore
            TestHelper.expectAPICommandToHaveBeenCalled(command, 1);
            expect(getOpenScreens()).toEqual(ONLY_TABS);
        },
    );

    it('protects unsaved input in a new flow immediately after submitting the previous expense', async () => {
        // Given an expense whose confirmation closes after the user goes back
        await renderApp(NAVIGATORS.SEARCH_FULLSCREEN_NAVIGATOR);
        hasInputInFirstStep = true;
        await openConfirmation(CONST.IOU.TYPE.SUBMIT, workspaceDraft);

        stopTimers();
        try {
            pressButton('Create expense');
            act(() => navigationRef.goBack());
            await flushPromises();
            await act(async () => jest.advanceTimersByTimeAsync(2000));

            expect(getOpenScreens()).toEqual(ONLY_TABS);
            TestHelper.expectAPICommandToHaveBeenCalled(WRITE_COMMANDS.REQUEST_MONEY, 1);

            // When the user opens a new flow, enters an amount and tries to leave
            openPanel(SCREENS.RIGHT_MODAL.MONEY_REQUEST, {
                screen: SCREENS.MONEY_REQUEST.CREATE,
            });
            await flushPromises();
            const newFlow = getOpenScreens();
            expect(newFlow).not.toEqual(ONLY_TABS);

            act(() => navigationRef.goBack());
            await flushPromises();

            // Then the new flow must wait for discard confirmation because its input was never submitted
            expect(getOpenScreens()).toEqual(newFlow);
        } finally {
            await settle();
        }
    });

    it('restores discard protection when a covered split is refused because its receipt is missing', async () => {
        // Given a split that cannot be submitted and an earlier step with unsaved input
        await renderApp();
        hasInputInFirstStep = true;
        await openConfirmation(CONST.IOU.TYPE.SPLIT, {
            ...scanDraft,
            receipt: undefined,
            reportID: '995900',
            participants: [{accountID: FRIEND_ACCOUNT_ID, login: FRIEND_EMAIL, selected: true}],
        });

        stopTimers();
        try {
            // When another panel covers the confirmation before the refused submission starts
            pressButton('Split expense');
            await flushPromises();
            openPanel(SCREENS.RIGHT_MODAL.SETTINGS, {});
            await flushPromises();
            await act(async () => jest.advanceTimersByTimeAsync(500));

            expect(splitBill).not.toHaveBeenCalled();
            TestHelper.expectAPICommandToHaveBeenCalled(WRITE_COMMANDS.SPLIT_BILL, 0);

            act(() => navigationRef.goBack());
            await flushPromises();
            expect(navigationRef.getCurrentRoute()?.name).toBe(SCREENS.MONEY_REQUEST.STEP_CONFIRMATION);

            act(() => navigationRef.goBack());
            await flushPromises();
            expect(navigationRef.getCurrentRoute()?.name).toBe(SCREENS.MONEY_REQUEST.CREATE);
            const firstStep = getOpenScreens();

            // Then leaving the first step must still ask because nothing was submitted
            act(() => navigationRef.goBack());
            await flushPromises();
            expect(getOpenScreens()).toEqual(firstStep);
        } finally {
            await settle();
        }
    });

    it('Create keeps the receipt preview open that the user opened right after the press', async () => {
        // Given an expense with an amount and a receipt
        await renderApp(NAVIGATORS.SEARCH_FULLSCREEN_NAVIGATOR);
        await openConfirmation(CONST.IOU.TYPE.SUBMIT, {...workspaceDraft, receipt: scanDraft.receipt});
        stopTimers();
        pressButton('Create expense');
        await flushPromises();

        // When the user opens the receipt before the update has started
        fireEvent.press(screen.getByLabelText(TestHelper.translateLocal('accessibilityHints.viewAttachment')));
        expect(navigationRef.getCurrentRoute()?.name).toBe(SCREENS.MONEY_REQUEST.RECEIPT_PREVIEW);
        await settle();

        // Then the expense is created and the receipt stays open, and Back leads to Spend because the page under it is done
        TestHelper.expectAPICommandToHaveBeenCalled(WRITE_COMMANDS.REQUEST_MONEY, 1);
        expect(navigationRef.getCurrentRoute()?.name).toBe(SCREENS.MONEY_REQUEST.RECEIPT_PREVIEW);
        act(() => navigationRef.goBack());
        await waitForBatchedUpdatesWithAct();
        expect(getOpenScreens()).toEqual(ONLY_TABS);
    });

    it('Save of a split expense does not bring back an expense that was deleted before the update has started', async () => {
        // Given an expense that is about to be split
        await renderApp(NAVIGATORS.SEARCH_FULLSCREEN_NAVIGATOR);
        await openSplitExpense();
        stopTimers();
        pressButton('Save');
        await flushPromises();

        // When the expense is deleted on another device before the update has started
        const expenseKey = `${ONYXKEYS.COLLECTION.TRANSACTION}${EXPENSE_ID}` as const;
        await act(async () => Onyx.set(expenseKey, null));
        await settle();

        // Then it stays deleted and nothing is sent, because there is nothing left to split
        expect(await getOnyxValue(expenseKey)).toBeFalsy();
        TestHelper.expectAPICommandToHaveBeenCalled(WRITE_COMMANDS.SPLIT_TRANSACTION, 0);
    });

    it('Finishing a split bill does not overwrite what another device finished it with', async () => {
        // Given a failed scan that this device is about to finish for $20
        await renderApp();
        await openSplitBill();
        stopTimers();
        pressButton('Split expense');
        await flushPromises();

        // When another device finishes it for $30 before the update has started
        const splitKey = `${ONYXKEYS.COLLECTION.TRANSACTION}${SCAN_ID}` as const;
        await act(async () =>
            Onyx.set(splitKey, {
                ...failedScan,
                amount: 3000,
                merchant: 'Lunch',
                receipt: {...failedScan.receipt, state: CONST.IOU.RECEIPT_STATE.OPEN},
                iouRequestType: CONST.IOU.REQUEST_TYPE.MANUAL,
            }),
        );
        await settle();

        // Then the $30 stay and nothing is sent, because the split no longer waits for its details
        expect((await getOnyxValue(splitKey))?.amount).toBe(3000);
        TestHelper.expectAPICommandToHaveBeenCalled(WRITE_COMMANDS.COMPLETE_SPLIT_BILL, 0);
    });

    it('Split keeps the page when nothing was sent while another panel covered it', async () => {
        // Given a scan to split whose receipt file is not there, so the press can't send anything
        await renderApp();
        await openConfirmation(CONST.IOU.TYPE.SPLIT, {
            ...scanDraft,
            receipt: undefined,
            reportID: '995900',
            participants: [{accountID: FRIEND_ACCOUNT_ID, login: FRIEND_EMAIL, selected: true}],
        });
        const screensBeforePress = getOpenScreens();

        // When the keyboard shortcuts cover the page during the attempt and the user closes them
        stopTimers();
        pressButton('Split expense');
        await flushPromises();
        openPanel(SCREENS.RIGHT_MODAL.SETTINGS, {});
        await settle();
        act(() => navigationRef.goBack());
        await waitForBatchedUpdatesWithAct();

        // Then the page is still there, because the expense was not created and the user can still correct it
        expect(splitBill).not.toHaveBeenCalled();
        expect(getOpenScreens()).toEqual(screensBeforePress);
    });

    it('Save of a split expense keeps the report table open when the user comes back from another panel', async () => {
        // Given the split page open on top of a report table from Spend
        await renderApp(NAVIGATORS.SEARCH_FULLSCREEN_NAVIGATOR, [SCREENS.RIGHT_MODAL.SEARCH_MONEY_REQUEST_REPORT]);
        const screensOfReport = getOpenScreens();
        await openSplitExpense();

        // When the keyboard shortcuts cover the split page before the update has started, and the user closes them later
        stopTimers();
        pressButton('Save');
        await flushPromises();
        openPanel(SCREENS.RIGHT_MODAL.SETTINGS, {});
        await settle();
        act(() => navigationRef.goBack());
        await waitForBatchedUpdatesWithAct();

        // Then only the split page closes, the same as after a normal save, because the table still exists
        TestHelper.expectAPICommandToHaveBeenCalled(WRITE_COMMANDS.SPLIT_TRANSACTION, 1);
        expect(getOpenScreens()).toEqual(screensOfReport);
    });

    it.each(CONFIRMATION_CASES)('$name leaves a panel open that covers it on a narrow screen, where the chat is already placed under it', async ({button, command, openPage}) => {
        // Given the page open long enough for the chat of the expense to be placed under it
        jest.mocked(getIsNarrowLayout).mockReturnValue(true);
        await renderApp();
        await openPage();
        await waitFor(() => expect(Navigation.getIsFullscreenPreInsertedUnderRHP()).toBe(true), {timeout: 5000});

        // When the user presses the button and another panel opens before the update has started
        stopTimers();
        pressButton(button);
        await flushPromises();
        openPanel(SCREENS.RIGHT_MODAL.SETTINGS, {});
        await settle();

        // Then the expense is saved once and the other panel is still open
        TestHelper.expectAPICommandToHaveBeenCalled(command, 1);
        expect(navigationRef.getCurrentRoute()?.name).toBe(SCREENS.RIGHT_MODAL.SETTINGS);

        // And no chat waits under the panel anymore, because the next expense would take it for its own
        expect(Navigation.getIsFullscreenPreInsertedUnderRHP()).toBe(false);
    });

    it.each(DISTANCE_QUICK_ACTION_CASES)('$name leaves the chat in the panel open when the user goes back to it before the update has started', async ({button, command, openPage}) => {
        // Given the page open on top of a chat in the side panel, as when the chat is opened from Spend
        await renderApp(NAVIGATORS.SEARCH_FULLSCREEN_NAVIGATOR, [SCREENS.RIGHT_MODAL.SEARCH_REPORT]);
        const screensOfChat = getOpenScreens();
        await openPage();

        // When the user presses the button and goes back to the chat right away
        stopTimers();
        pressButton(button);
        goBackTo(screensOfChat);
        await settle();

        // Then the expense is created once and the chat they went back to is still open
        TestHelper.expectAPICommandToHaveBeenCalled(command, 1);
        expect(getOpenScreens()).toEqual(screensOfChat);
    });
});
