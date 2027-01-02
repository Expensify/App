import {act, fireEvent, render, screen, waitFor} from '@testing-library/react-native';

import ActivityIndicator from '@components/ActivityIndicator';
import ComposeProviders from '@components/ComposeProviders';
import {CurrentUserPersonalDetailsProvider} from '@components/CurrentUserPersonalDetailsProvider';
import {LocaleContextProvider} from '@components/LocaleContextProvider';
import {ModalActions} from '@components/Modal/Global/ModalContext';
import ApprovePrimaryAction from '@components/MoneyReportHeaderPrimaryAction/ApprovePrimaryAction';
import ExportPrimaryAction from '@components/MoneyReportHeaderPrimaryAction/ExportPrimaryAction';
import RemoveHoldPrimaryAction from '@components/MoneyReportHeaderPrimaryAction/RemoveHoldPrimaryAction';
import SubmitPrimaryAction from '@components/MoneyReportHeaderPrimaryAction/SubmitPrimaryAction';
import MoneyRequestHeaderPrimaryAction from '@components/MoneyRequestHeaderPrimaryAction';
import OnyxListItemProvider from '@components/OnyxListItemProvider';
import ApproveActionButton from '@components/ReportActionItem/MoneyRequestReportPreview/ApproveActionButton';
import SubmitActionButton from '@components/ReportActionItem/MoneyRequestReportPreview/SubmitActionButton';
import ApproveActionCell from '@components/Search/SearchList/ListItem/ActionCell/ApproveActionCell';

import type * as Hold from '@libs/actions/IOU/Hold';
import Log from '@libs/Log';
import navigationRef from '@libs/Navigation/navigationRef';
import createPlatformStackNavigator from '@libs/Navigation/PlatformStackNavigation/createPlatformStackNavigator';

import type * as ReportWorkflow from '@userActions/IOU/ReportWorkflow';
import type * as ReportActions from '@userActions/Report';

import CONST from '@src/CONST';
import ONYXKEYS from '@src/ONYXKEYS';
import type {Policy, Report, ReportAction, Transaction, TransactionViolation} from '@src/types/onyx';

import type {OnyxMultiSetInput} from 'react-native-onyx';

import {NavigationContainer, StackActions} from '@react-navigation/native';
import React from 'react';
import {View} from 'react-native';
import Onyx from 'react-native-onyx';

import createRandomPolicy from '../utils/collections/policies';
import createMock from '../utils/createMock';
import * as TestHelper from '../utils/TestHelper';
import waitForBatchedUpdatesWithAct from '../utils/waitForBatchedUpdatesWithAct';

const ACCOUNT_ID = 940001;
const EMAIL = 'member@test.com';
const POLICY_ID = 'policy940';
const REPORT_ID = '940100';
const CHAT_REPORT_ID = '940200';
const THREAD_REPORT_ID = '940300';
const TRANSACTION_ID = '940400';
const IOU_ACTION_ID = '940500';
const HOLD_ACTION_ID = '940600';

const mockSubmitReport = jest.fn();
const mockApproveMoneyRequest = jest.fn();
const mockChangeMoneyRequestHoldStatus = jest.fn();
const mockExportToIntegration = jest.fn();
const mockShowConfirmModal = jest.fn();
const mockShowDelegateNoAccessModal = jest.fn();
let mockIsDelegateAccessRestricted = false;
// The report in the chat gets these from its preview context, and the other buttons read them from Onyx
let mockPreviewTransactions: Transaction[] = [];
let mockPreviewViolations: Record<string, TransactionViolation[]> = {};

jest.mock('@hooks/useConfirmModal', () => ({__esModule: true, default: () => ({showConfirmModal: mockShowConfirmModal})}));
// Opens the dialog right away, because there is no menu to wait for
jest.mock('@libs/showConfirmModalAfterMoreMenuDismiss', () => ({
    __esModule: true,
    default: (showConfirmModal: (options: unknown) => unknown, options: unknown) => showConfirmModal(options),
}));
jest.mock('@components/DelegateNoAccessModalProvider', () => ({
    useDelegateNoAccessState: () => ({isDelegateAccessRestricted: mockIsDelegateAccessRestricted}),
    useDelegateNoAccessActions: () => ({showDelegateNoAccessModal: mockShowDelegateNoAccessModal}),
}));
jest.mock('@components/PaymentAnimationsContext', () => ({
    usePaymentAnimationsContext: () => ({startSubmittedAnimation: jest.fn(), startApprovedAnimation: jest.fn()}),
}));
jest.mock('@components/MoneyReportHeaderModalsContext', () => ({
    useMoneyReportHeaderModals: () => ({openPDFDownload: jest.fn(() => Promise.resolve()), showOfflineModal: jest.fn()}),
}));
jest.mock('@components/Search/SearchContext', () => ({
    useSearchQueryContext: () => ({}),
    useSearchResultsContext: () => ({currentSearchTransactionsByReportID: new Map()}),
}));
jest.mock('@components/ReportActionItem/MoneyRequestReportPreview/MoneyRequestReportPreviewContext', () => ({
    useReportPreviewData: () => ({iouReportID: '940100', transactions: mockPreviewTransactions}),
    useReportPreviewTransactionViolations: () => ({transactionViolations: mockPreviewViolations}),
    useReportPreviewAnimationState: () => ({isSubmittingAnimationRunning: false}),
    useReportPreviewActionState: () => ({shouldShowPayButton: false, isChatReportArchived: false}),
    useReportPreviewActions: () => ({stopAnimation: jest.fn(), startSubmittedAnimation: jest.fn(), startApprovedAnimation: jest.fn()}),
}));
jest.mock('@react-navigation/native', () => ({
    ...jest.requireActual<Record<string, unknown>>('@react-navigation/native'),
    useRoute: () => ({key: 'report', name: '', params: {}}),
}));
jest.mock('@userActions/IOU/ReportWorkflow', () => ({
    ...jest.requireActual<typeof ReportWorkflow>('@userActions/IOU/ReportWorkflow'),
    submitReport: (...args: unknown[]) => mockSubmitReport(...args) as unknown,
    approveMoneyRequest: (...args: unknown[]) => mockApproveMoneyRequest(...args) as unknown,
}));
jest.mock('@libs/actions/IOU/Hold', () => ({
    ...jest.requireActual<typeof Hold>('@libs/actions/IOU/Hold'),
    changeMoneyRequestHoldStatus: (...args: unknown[]) => mockChangeMoneyRequestHoldStatus(...args) as unknown,
}));
jest.mock('@userActions/Report', () => ({
    ...jest.requireActual<typeof ReportActions>('@userActions/Report'),
    exportToIntegration: (...args: unknown[]) => mockExportToIntegration(...args) as unknown,
}));

TestHelper.setupGlobalFetchMock();

type TestStackParamList = {
    Home: undefined;
    Inbox: undefined;
    Report: undefined;
};

const Stack = createPlatformStackNavigator<TestStackParamList>();

const policy: Policy = {
    ...createRandomPolicy(1, CONST.POLICY.TYPE.TEAM),
    id: POLICY_ID,
    role: CONST.POLICY.ROLE.ADMIN,
    pendingAction: undefined,
    preventSelfApproval: false,
    connections: createMock<Policy['connections']>({[CONST.POLICY.CONNECTIONS.NAME.QBO]: {config: {}, lastSync: {isConnected: true}}}),
};

const report = createMock<Report>({
    reportID: REPORT_ID,
    chatReportID: CHAT_REPORT_ID,
    parentReportID: CHAT_REPORT_ID,
    type: CONST.REPORT.TYPE.EXPENSE,
    policyID: POLICY_ID,
    ownerAccountID: ACCOUNT_ID,
    managerID: ACCOUNT_ID,
    stateNum: CONST.REPORT.STATE_NUM.OPEN,
    statusNum: CONST.REPORT.STATUS_NUM.OPEN,
    total: -1000,
    currency: CONST.CURRENCY.USD,
});

const thread = createMock<Report>({
    reportID: THREAD_REPORT_ID,
    type: CONST.REPORT.TYPE.CHAT,
    parentReportID: REPORT_ID,
    parentReportActionID: IOU_ACTION_ID,
    policyID: POLICY_ID,
});

const heldTransaction = createMock<Transaction>({
    transactionID: TRANSACTION_ID,
    reportID: REPORT_ID,
    amount: -1000,
    currency: CONST.CURRENCY.USD,
    created: '2026-12-01',
    merchant: 'Taxi',
    comment: {hold: HOLD_ACTION_ID},
});

const iouAction = createMock<ReportAction>({
    reportActionID: IOU_ACTION_ID,
    reportID: REPORT_ID,
    actionName: CONST.REPORT.ACTIONS.TYPE.IOU,
    actorAccountID: ACCOUNT_ID,
    created: '2026-12-01 09:00:00.000',
    childReportID: THREAD_REPORT_ID,
    childType: CONST.REPORT.TYPE.CHAT,
    originalMessage: {type: CONST.IOU.REPORT_ACTION_TYPE.CREATE, IOUTransactionID: TRANSACTION_ID, IOUReportID: REPORT_ID, amount: 1000, currency: CONST.CURRENCY.USD},
    message: [{type: CONST.REPORT.MESSAGE.TYPE.COMMENT, html: 'expense', text: 'expense'}],
});

const holdAction = createMock<ReportAction>({
    reportActionID: HOLD_ACTION_ID,
    actionName: CONST.REPORT.ACTIONS.TYPE.HOLD,
    actorAccountID: ACCOUNT_ID,
    created: '2026-12-01 09:05:00.000',
    message: [{type: CONST.REPORT.MESSAGE.TYPE.TEXT, text: 'held'}],
});

const mockOnExportModalOpen = jest.fn();

const submitHeader = () => <SubmitPrimaryAction reportID={REPORT_ID} />;
const approveHeader = () => (
    <ApprovePrimaryAction
        reportID={REPORT_ID}
        chatReportID={CHAT_REPORT_ID}
    />
);
const removeHoldHeader = () => (
    <RemoveHoldPrimaryAction
        reportID={REPORT_ID}
        chatReportID={CHAT_REPORT_ID}
    />
);
const removeHoldExpense = () => <MoneyRequestHeaderPrimaryAction reportID={THREAD_REPORT_ID} />;
const approveSpendRow = () => (
    <ApproveActionCell
        isLoading={false}
        reportID={REPORT_ID}
        policyID={POLICY_ID}
        chatReport={undefined}
    />
);
const exportHeader = () => (
    <ExportPrimaryAction
        reportID={REPORT_ID}
        onExportModalOpen={mockOnExportModalOpen}
    />
);

type SpinnerCase = {name: string; renderButton: () => React.JSX.Element; action: jest.Mock; onyxData?: OnyxMultiSetInput};

const held = {[`${ONYXKEYS.COLLECTION.TRANSACTION}${TRANSACTION_ID}` as const]: heldTransaction};
// The user submits to themselves on a Submit workspace and picked Submit via PDF last time, so the split button starts with it
const submitViaPDF = {
    [`${ONYXKEYS.COLLECTION.POLICY}${POLICY_ID}` as const]: {...policy, type: CONST.POLICY.TYPE.SUBMIT},
    [`${ONYXKEYS.COLLECTION.NVP_PREFERRED_REPORT_SUBMISSION_METHOD}${POLICY_ID}` as const]: CONST.REPORT.SUBMISSION_METHOD.SUBMIT_VIA_PDF,
};

const SPINNER_CASES: SpinnerCase[] = [
    {name: 'Submit in the report header', renderButton: submitHeader, action: mockSubmitReport},
    {name: 'Submit via PDF in the report header', renderButton: submitHeader, action: mockSubmitReport, onyxData: submitViaPDF},
    {name: 'Submit on the report in the chat', renderButton: () => <SubmitActionButton />, action: mockSubmitReport},
    {name: 'Approve in the report header', renderButton: approveHeader, action: mockApproveMoneyRequest},
    {name: 'Approve on the report in the chat', renderButton: () => <ApproveActionButton />, action: mockApproveMoneyRequest},
    {name: 'Approve on a row in Spend', renderButton: approveSpendRow, action: mockApproveMoneyRequest},
    {name: 'Remove hold in the report header', renderButton: removeHoldHeader, action: mockChangeMoneyRequestHoldStatus, onyxData: held},
    {name: 'Remove hold in the expense header', renderButton: removeHoldExpense, action: mockChangeMoneyRequestHoldStatus, onyxData: held},
    {name: 'Export in the report header', renderButton: exportHeader, action: mockExportToIntegration},
];

/** Opens the button on top of two screens, so a second close would be visible */
const openButton = async (renderButton: () => React.JSX.Element) => {
    render(
        <ComposeProviders components={[OnyxListItemProvider, LocaleContextProvider, CurrentUserPersonalDetailsProvider]}>
            <NavigationContainer ref={navigationRef}>
                <Stack.Navigator>
                    <Stack.Screen
                        name="Home"
                        component={View}
                    />
                    <Stack.Screen
                        name="Inbox"
                        component={View}
                    />
                    <Stack.Screen
                        name="Report"
                        component={renderButton}
                    />
                </Stack.Navigator>
            </NavigationContainer>
        </ComposeProviders>,
    );
    act(() => navigationRef.dispatch(StackActions.push('Inbox')));
    act(() => navigationRef.dispatch(StackActions.push('Report')));
    await waitForBatchedUpdatesWithAct();
};

/** Presses the main part, which comes before the arrow in a split button */
const pressButton = () => fireEvent.press(screen.getAllByRole('button').at(0) ?? screen.root);
/** Holds an update back between the press and its start, which is when the spinner has to show */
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
const isSpinning = () => screen.UNSAFE_queryByType(ActivityIndicator) !== null;

const addDuplicateViolation = async () => {
    const transaction = {...heldTransaction, comment: {}};
    const violations = [{name: CONST.VIOLATIONS.DUPLICATED_TRANSACTION, type: CONST.VIOLATION_TYPES.WARNING, showInReview: true}];
    mockPreviewTransactions = [transaction];
    mockPreviewViolations = {[`${ONYXKEYS.COLLECTION.TRANSACTION_VIOLATIONS}${TRANSACTION_ID}`]: violations};
    await act(async () => {
        await Onyx.set(`${ONYXKEYS.COLLECTION.TRANSACTION}${TRANSACTION_ID}`, transaction);
        await Onyx.set(`${ONYXKEYS.COLLECTION.TRANSACTION_VIOLATIONS}${TRANSACTION_ID}`, violations);
    });
};

/** Holds the violations modal open until the test answers it */
const holdConfirmModal = () => {
    const {promise, resolve} = Promise.withResolvers<{action: string}>();
    mockShowConfirmModal.mockReturnValue(promise);
    return async (action: string) => {
        await act(async () => resolve({action}));
    };
};

describe('Report action buttons spinner', () => {
    beforeAll(() => {
        Onyx.init({keys: ONYXKEYS});
    });

    beforeEach(async () => {
        jest.clearAllMocks();
        for (const {action} of SPINNER_CASES) {
            action.mockReset();
        }
        mockIsDelegateAccessRestricted = false;
        mockPreviewTransactions = [];
        mockPreviewViolations = {};
        await act(async () => {
            await Onyx.clear();
            await Onyx.multiSet({
                [ONYXKEYS.SESSION]: {accountID: ACCOUNT_ID, email: EMAIL},
                [ONYXKEYS.PERSONAL_DETAILS_LIST]: {[ACCOUNT_ID]: {accountID: ACCOUNT_ID, login: EMAIL}},
                [`${ONYXKEYS.COLLECTION.POLICY}${POLICY_ID}` as const]: policy,
                [`${ONYXKEYS.COLLECTION.REPORT}${REPORT_ID}` as const]: report,
                [`${ONYXKEYS.COLLECTION.REPORT}${THREAD_REPORT_ID}` as const]: thread,
                [`${ONYXKEYS.COLLECTION.REPORT_ACTIONS}${REPORT_ID}` as const]: {[IOU_ACTION_ID]: iouAction},
                [`${ONYXKEYS.COLLECTION.REPORT_ACTIONS}${THREAD_REPORT_ID}` as const]: {[HOLD_ACTION_ID]: holdAction},
            });
        });
    });

    afterEach(() => {
        jest.useRealTimers();
        jest.restoreAllMocks();
    });

    describe.each(SPINNER_CASES)('$name', ({renderButton, action, onyxData}) => {
        beforeEach(async () => {
            await act(async () => {
                await Onyx.multiSet(onyxData ?? {});
            });
        });

        it('shows the spinner before the update starts, runs it once and clears the spinner', async () => {
            // Given the button on an open report
            await openButton(renderButton);

            // When the user presses it twice, with the timers stopped so that the update can't start yet
            stopTimers();
            pressButton();
            pressButton();
            await flushPromises();

            // Then the spinner is up before the update starts, because nothing can be drawn while a large report is updated
            expect(isSpinning()).toBe(true);
            expect(action).not.toHaveBeenCalled();

            // And the update runs once, because the second press is ignored while the first one waits
            await restartTimers();
            expect(action).toHaveBeenCalledTimes(1);

            // And the spinner clears, because the button can stay on screen after the update
            await waitFor(() => expect(isSpinning()).toBe(false));
        });

        it('clears the spinner when the update throws, so the user can try again', async () => {
            // Given an update that throws the first time
            const alertSpy = jest.spyOn(Log, 'alert').mockImplementation(() => {});
            action.mockImplementationOnce(() => {
                throw new Error('update failed');
            });
            await openButton(renderButton);

            // When the user presses the button
            pressButton();

            // Then the failure is logged and the spinner is gone
            await waitFor(() => expect(alertSpy).toHaveBeenCalledTimes(1));
            await waitFor(() => expect(isSpinning()).toBe(false));

            // And a second press runs the update
            pressButton();
            await waitFor(() => expect(action).toHaveBeenCalledTimes(2));
        });

        it('still runs the update once when the user goes back before it has started, and closes nothing else', async () => {
            // Given the button on an open report
            await openButton(renderButton);

            // When the user presses it and goes back before the update has started, which can happen on a busy device
            stopTimers();
            pressButton();
            await flushPromises();
            expect(action).not.toHaveBeenCalled();
            act(() => navigationRef.goBack());
            await restartTimers();

            // Then the update the user asked for still runs, and the screen they went back to stays open
            expect(action).toHaveBeenCalledTimes(1);
            expect(navigationRef.getCurrentRoute()?.name).toBe('Inbox');
        });
    });

    it.each([
        {name: 'Submit in the report header', renderButton: submitHeader, action: mockSubmitReport},
        {name: 'Submit on the report in the chat', renderButton: () => <SubmitActionButton />, action: mockSubmitReport},
        {name: 'Approve in the report header', renderButton: approveHeader, action: mockApproveMoneyRequest},
        {name: 'Approve on the report in the chat', renderButton: () => <ApproveActionButton />, action: mockApproveMoneyRequest},
    ])('$name keeps the spinner off while it asks about violations and shows it once the user confirms', async ({renderButton, action}) => {
        // Given a report with a possible duplicate, which opens a dialog first
        await addDuplicateViolation();
        const answerConfirmModal = holdConfirmModal();
        await openButton(renderButton);

        // When the user presses the button
        pressButton();
        await waitFor(() => expect(mockShowConfirmModal).toHaveBeenCalledTimes(1));

        // Then no spinner blinks behind the dialog, because nothing is being saved yet
        expect(isSpinning()).toBe(false);

        // When the user confirms, with the timers stopped so that the update can't start yet
        stopTimers();
        await answerConfirmModal(ModalActions.CONFIRM);
        await flushPromises();

        // Then the spinner is up before the update starts
        expect(isSpinning()).toBe(true);
        expect(action).not.toHaveBeenCalled();

        // And the update runs once and the button is ready again
        await restartTimers();
        expect(action).toHaveBeenCalledTimes(1);
        await waitFor(() => expect(isSpinning()).toBe(false));
    });

    it.each([
        {name: 'Submit in the report header', renderButton: submitHeader, action: mockSubmitReport},
        {name: 'Submit on the report in the chat', renderButton: () => <SubmitActionButton />, action: mockSubmitReport},
        {name: 'Approve in the report header', renderButton: approveHeader, action: mockApproveMoneyRequest},
        {name: 'Approve on the report in the chat', renderButton: () => <ApproveActionButton />, action: mockApproveMoneyRequest},
    ])('$name asks again when the user cancelled the question about violations', async ({renderButton, action}) => {
        // Given a report with a possible duplicate, and a user who cancelled the dialog about it
        await addDuplicateViolation();
        const answerConfirmModal = holdConfirmModal();
        await openButton(renderButton);
        pressButton();
        await waitFor(() => expect(mockShowConfirmModal).toHaveBeenCalledTimes(1));
        await answerConfirmModal(ModalActions.CLOSE);
        await waitForBatchedUpdatesWithAct();

        // When the user presses the button again
        const wasSpinning = isSpinning();
        pressButton();

        // Then the dialog opens again and nothing was updated, because cancelling must leave the button ready
        await waitFor(() => expect(mockShowConfirmModal).toHaveBeenCalledTimes(2));
        expect(wasSpinning).toBe(false);
        expect(action).not.toHaveBeenCalled();
    });

    it('Submit via PDF submits for the PDF, and not as a plain Submit', async () => {
        // Given a user who picked Submit via PDF last time
        await act(async () => {
            await Onyx.multiSet(submitViaPDF);
        });
        await openButton(submitHeader);

        // When they press the main part of the split button
        pressButton();

        // Then the report is submitted to themselves with a PDF, because the spinner must not change what the button does
        await waitFor(() => expect(mockSubmitReport).toHaveBeenCalledTimes(1));
        expect(mockSubmitReport).toHaveBeenCalledWith(expect.objectContaining({shouldExportToPDF: true, managerEmail: EMAIL}));
    });

    it.each([
        {name: 'the report header', renderButton: removeHoldHeader},
        {name: 'the expense header', renderButton: removeHoldExpense},
    ])('Remove hold in $name keeps the spinner off for a copilot without access', async ({renderButton}) => {
        // Given a copilot who may not change the expense
        mockIsDelegateAccessRestricted = true;
        await act(async () => {
            await Onyx.set(`${ONYXKEYS.COLLECTION.TRANSACTION}${TRANSACTION_ID}`, heldTransaction);
        });
        await openButton(renderButton);

        // When they press Remove hold
        pressButton();

        // Then the reason shows right away without a spinner, because there is nothing to wait for
        expect(mockShowDelegateNoAccessModal).toHaveBeenCalledTimes(1);
        expect(isSpinning()).toBe(false);
        await waitForBatchedUpdatesWithAct();
        expect(mockChangeMoneyRequestHoldStatus).not.toHaveBeenCalled();
    });

    it('Export keeps the spinner off when the report was exported before', async () => {
        // Given a report that is already in the accounting system
        await act(async () => {
            await Onyx.merge(`${ONYXKEYS.COLLECTION.REPORT}${REPORT_ID}`, {isExportedToIntegration: true});
        });
        await openButton(exportHeader);

        // When the user presses Export
        pressButton();

        // Then the question about exporting again opens right away without a spinner, because nothing is being exported
        expect(mockOnExportModalOpen).toHaveBeenCalledTimes(1);
        expect(isSpinning()).toBe(false);
        await waitForBatchedUpdatesWithAct();
        expect(mockExportToIntegration).not.toHaveBeenCalled();
    });
});
