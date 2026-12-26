import {act, render} from '@testing-library/react-native';

import ConfirmationFieldsProvider from '@components/MoneyRequestConfirmationFields/Provider';
import type {ProviderProps} from '@components/MoneyRequestConfirmationFields/Provider';
import ReportFieldDropdown from '@components/MoneyRequestConfirmationList/sections/ReportFieldDropdown';
import OnyxListItemProvider from '@components/OnyxListItemProvider';
import type {ReportPickerModalProps} from '@components/ReportPicker/ReportPickerModal';

import {changeTransactionsReport, setTransactionReport} from '@libs/actions/Transaction';
import createDynamicRoute from '@libs/Navigation/helpers/dynamicRoutesUtils/createDynamicRoute';
import Navigation from '@libs/Navigation/Navigation';
import TransitionTracker from '@libs/Navigation/TransitionTracker';

import CONST from '@src/CONST';
import type {IOUAction} from '@src/CONST';
import ONYXKEYS from '@src/ONYXKEYS';
import ROUTES, {DYNAMIC_ROUTES} from '@src/ROUTES';
import type {Policy, Report} from '@src/types/onyx';

import React from 'react';
import Onyx from 'react-native-onyx';

import createRandomPolicy from '../../../utils/collections/policies';
import getOnyxValue from '../../../utils/getOnyxValue';
import waitForBatchedUpdates from '../../../utils/waitForBatchedUpdates';

// Only the write matters here, so the action is stubbed to record what it is asked to save.
jest.mock('@libs/actions/Transaction', () => ({
    ...jest.requireActual<Record<string, unknown>>('@libs/actions/Transaction'),
    setTransactionReport: jest.fn(),
    changeTransactionsReport: jest.fn(),
}));

jest.mock('@hooks/useCurrencyList', () => ({useCurrencyListActions: jest.fn(() => ({getCurrencyDecimals: jest.fn(() => 2), getCurrencySymbol: jest.fn(() => '$')}))}));
jest.mock('@hooks/useConfirmModal', () => () => ({showConfirmModal: jest.fn()}));

const mockIsBetaEnabled = jest.fn<boolean, [string]>(() => false);
jest.mock('@hooks/usePermissions', () => {
    const actualUsePermissions = jest.requireActual<{default: () => Record<string, unknown>}>('@hooks/usePermissions').default;
    return () => ({...actualUsePermissions(), isBetaEnabled: mockIsBetaEnabled});
});

// Where a new report may go, and whether the workspace is behind on billing. Each test sets the case it needs rather than
// building the policies and billing state the real hooks read.
let mockPolicyForMovingExpenses: Policy | undefined;
let mockShouldSelectPolicy = false;
// The workspace each caller says the expense has to stay on, which decides where a new report is made.
let mockExpensePolicyIDs: Array<string | undefined> = [];
jest.mock('@hooks/usePolicyForMovingExpenses', () => (isPerDiemRequest?: boolean, isTimeRequest?: boolean, expensePolicyID?: string) => {
    mockExpensePolicyIDs.push(expensePolicyID);
    return {
        policyForMovingExpensesID: mockPolicyForMovingExpenses?.id,
        policyForMovingExpenses: mockPolicyForMovingExpenses,
        shouldSelectPolicy: mockShouldSelectPolicy,
        shouldNavigateToUpgradePath: false,
    };
});
let mockIsCreateReportRestricted = false;
jest.mock('@pages/iou/request/step/IOURequestStepReport/hooks/useCreateReportRestrictionCheck', () => () => () => mockIsCreateReportRestricted);

// The list itself is covered by the ReportPickerModal and full-page tests; here only what the dropdown hands it, and what it does with a pick, matter.
let mockModalProps: ReportPickerModalProps | undefined;
jest.mock('@components/ReportPicker/ReportPickerModal', () => (props: ReportPickerModalProps) => {
    mockModalProps = props;
    return null;
});

const TRANSACTION_ID = '1';
const POLICY_ID = 'policy1';
const CHAT_REPORT_ID = 'chat1';
const CURRENT_REPORT_ID = 'report1';
const OTHER_REPORT_ID = 'report2';

const chatReport: Report = {reportID: CHAT_REPORT_ID, policyID: POLICY_ID, chatType: CONST.REPORT.CHAT_TYPE.POLICY_EXPENSE_CHAT, iouReportID: CURRENT_REPORT_ID};
// An open report, so a new expense can join it on its own.
const currentReport: Report = {
    reportID: CURRENT_REPORT_ID,
    policyID: POLICY_ID,
    chatReportID: CHAT_REPORT_ID,
    type: CONST.REPORT.TYPE.EXPENSE,
    ownerAccountID: 1,
    managerID: 1,
    stateNum: CONST.REPORT.STATE_NUM.OPEN,
    statusNum: CONST.REPORT.STATUS_NUM.OPEN,
};
const otherReport: Report = {reportID: OTHER_REPORT_ID, policyID: POLICY_ID, chatReportID: CHAT_REPORT_ID, type: CONST.REPORT.TYPE.EXPENSE};
const CURRENT_USER_ACCOUNT_ID = 5;
const SELF_DM_REPORT_ID = 'selfDM1';
const selfDMReport: Report = {reportID: SELF_DM_REPORT_ID, chatType: CONST.REPORT.CHAT_TYPE.SELF_DM, type: CONST.REPORT.TYPE.CHAT, ownerAccountID: CURRENT_USER_ACCOUNT_ID};

// The screen that owns the form's route switches its expense type, which a field inside a tab can't reach with `useRoute`.
const mockIOUTypeChange = jest.fn();

const getDropdown = (
    onClose: jest.Mock,
    isVisible = true,
    iouType: ProviderProps['iouType'] = CONST.IOU.TYPE.SUBMIT,
    action: IOUAction = CONST.IOU.ACTION.CREATE,
    reportID = CHAT_REPORT_ID,
) => (
    <OnyxListItemProvider>
        <ConfirmationFieldsProvider
            transactionID={TRANSACTION_ID}
            reportID={reportID}
            action={action}
            iouType={iouType}
            isPolicyExpenseChat
            onIOUTypeChange={mockIOUTypeChange}
        >
            <ReportFieldDropdown
                isVisible={isVisible}
                onClose={onClose}
                anchorPosition={{horizontal: 0, vertical: 0}}
                anchorAlignment={{horizontal: CONST.MODAL.ANCHOR_ORIGIN_HORIZONTAL.LEFT, vertical: CONST.MODAL.ANCHOR_ORIGIN_VERTICAL.TOP}}
                shouldMeasureAnchorPositionFromTop
                shouldSwitchPositionIfOverflow={false}
                popoverWidth={CONST.POPOVER_DROPDOWN_WIDTH}
                popoverHeight={CONST.POPOVER_DROPDOWN_MAX_HEIGHT}
                transactionID={TRANSACTION_ID}
            />
        </ConfirmationFieldsProvider>
    </OnyxListItemProvider>
);

const renderDropdown = (onClose: jest.Mock, isVisible = true, iouType?: ProviderProps['iouType'], reportID?: string) => render(getDropdown(onClose, isVisible, iouType, undefined, reportID));

const setDraftExpense = async () => {
    await Onyx.set(`${ONYXKEYS.COLLECTION.TRANSACTION_DRAFT}${TRANSACTION_ID}`, {
        transactionID: TRANSACTION_ID,
        reportID: CURRENT_REPORT_ID,
        participants: [{policyID: POLICY_ID, reportID: CHAT_REPORT_ID, isPolicyExpenseChat: true, selected: true}],
    });
    await waitForBatchedUpdates();
};

describe('ReportFieldDropdown', () => {
    beforeAll(() => {
        Onyx.init({keys: ONYXKEYS});
    });

    beforeEach(async () => {
        mockModalProps = undefined;
        mockPolicyForMovingExpenses = undefined;
        mockShouldSelectPolicy = false;
        mockIsCreateReportRestricted = false;
        mockIsBetaEnabled.mockReturnValue(false);
        jest.mocked(setTransactionReport).mockClear();
        jest.mocked(changeTransactionsReport).mockClear();
        // Each navigate-away test spies on the navigation and transition tracker; nothing keeps those spies between tests.
        jest.restoreAllMocks();
        await Onyx.clear();
        await Onyx.set(`${ONYXKEYS.COLLECTION.REPORT}${CHAT_REPORT_ID}`, chatReport);
        await Onyx.set(`${ONYXKEYS.COLLECTION.REPORT}${CURRENT_REPORT_ID}`, currentReport);
        await Onyx.set(`${ONYXKEYS.COLLECTION.REPORT}${OTHER_REPORT_ID}`, otherReport);
        await waitForBatchedUpdates();
    });

    it('moves the draft expense to the picked report at once and closes', async () => {
        // Given a draft expense being created in a workspace chat whose open report is `report1`
        await Onyx.set(`${ONYXKEYS.COLLECTION.TRANSACTION_DRAFT}${TRANSACTION_ID}`, {
            transactionID: TRANSACTION_ID,
            reportID: CURRENT_REPORT_ID,
            participants: [{policyID: POLICY_ID, reportID: CHAT_REPORT_ID, isPolicyExpenseChat: true, selected: true}],
        });
        await waitForBatchedUpdates();
        const onClose = jest.fn();

        // When the report row's dropdown opens and the user picks `report2`
        renderDropdown(onClose);
        await waitForBatchedUpdates();
        expect(mockModalProps?.selectedReportID).toBe(CURRENT_REPORT_ID);
        expect(mockModalProps?.transactionIDs).toEqual([TRANSACTION_ID]);
        await act(async () => {
            mockModalProps?.selectReport({value: OTHER_REPORT_ID, keyForList: OTHER_REPORT_ID, policyID: POLICY_ID});
        });

        // Then the draft is moved to `report2` straight away, with no screen transition to wait for, and the container closes
        expect(setTransactionReport).toHaveBeenCalledTimes(1);
        expect(setTransactionReport).toHaveBeenCalledWith(
            TRANSACTION_ID,
            {reportID: OTHER_REPORT_ID, participants: [{selected: true, accountID: 0, isPolicyExpenseChat: true, reportID: CHAT_REPORT_ID, policyID: POLICY_ID}]},
            true,
        );
        expect(onClose).toHaveBeenCalledTimes(1);
    });

    it('moves an expense started from the global create button the same way', async () => {
        // Given a draft expense started from the global create button, which the full page handles through its own path
        await Onyx.set(`${ONYXKEYS.COLLECTION.TRANSACTION_DRAFT}${TRANSACTION_ID}`, {
            transactionID: TRANSACTION_ID,
            reportID: CURRENT_REPORT_ID,
            isFromGlobalCreate: true,
            participants: [{policyID: POLICY_ID, reportID: CHAT_REPORT_ID, isPolicyExpenseChat: true, selected: true}],
        });
        await waitForBatchedUpdates();
        const onClose = jest.fn();

        // When the user picks `report2` in the dropdown
        renderDropdown(onClose);
        await waitForBatchedUpdates();
        act(() => mockModalProps?.selectReport({value: OTHER_REPORT_ID, keyForList: OTHER_REPORT_ID, policyID: POLICY_ID}));

        // Then the draft is moved to `report2` and the container closes, without the page's navigation
        expect(setTransactionReport).toHaveBeenCalledWith(TRANSACTION_ID, expect.objectContaining({reportID: OTHER_REPORT_ID}), true);
        expect(onClose).toHaveBeenCalledTimes(1);
    });

    it('puts the draft expense on the self DM when no report is picked', async () => {
        // Given a draft expense being created in a workspace chat, by a user with a self DM
        await Onyx.set(ONYXKEYS.SESSION, {accountID: CURRENT_USER_ACCOUNT_ID, email: 'user@test.com'});
        await Onyx.set(`${ONYXKEYS.COLLECTION.REPORT}${SELF_DM_REPORT_ID}`, selfDMReport);
        await setDraftExpense();
        mockIOUTypeChange.mockClear();
        const onClose = jest.fn();

        // When the report row's dropdown opens and the user picks None
        renderDropdown(onClose);
        await waitForBatchedUpdates();
        act(() => mockModalProps?.selectNoReport?.());
        await waitForBatchedUpdates();

        // Then the draft goes on no report and to the self DM, where it is saved unreported, the screen owning the form is
        // told it now holds a tracked expense, even when the form is a tab of the start page, and the container closes
        expect(setTransactionReport).toHaveBeenCalledWith(TRANSACTION_ID, {reportID: CONST.REPORT.UNREPORTED_REPORT_ID}, true);
        const draft = await getOnyxValue(`${ONYXKEYS.COLLECTION.TRANSACTION_DRAFT}${TRANSACTION_ID}`);
        expect(draft?.participants).toEqual([expect.objectContaining({reportID: SELF_DM_REPORT_ID, isSelfDM: true})]);
        expect(mockIOUTypeChange).toHaveBeenCalledWith(CONST.IOU.TYPE.TRACK);
        expect(onClose).toHaveBeenCalledTimes(1);
    });

    it('makes the form a regular expense again when a report is picked after no report', async () => {
        // Given a draft expense that None already moved to the self DM, so the form holds a tracked expense
        await Onyx.set(ONYXKEYS.SESSION, {accountID: CURRENT_USER_ACCOUNT_ID, email: 'user@test.com'});
        await Onyx.set(`${ONYXKEYS.COLLECTION.REPORT}${SELF_DM_REPORT_ID}`, selfDMReport);
        await Onyx.set(`${ONYXKEYS.COLLECTION.TRANSACTION_DRAFT}${TRANSACTION_ID}`, {
            transactionID: TRANSACTION_ID,
            reportID: CONST.REPORT.UNREPORTED_REPORT_ID,
            participants: [{reportID: SELF_DM_REPORT_ID, isSelfDM: true, selected: true}],
        });
        await waitForBatchedUpdates();
        mockIOUTypeChange.mockClear();
        jest.mocked(setTransactionReport).mockClear();
        const onClose = jest.fn();

        // When the report row's dropdown opens again and the user picks a workspace report
        renderDropdown(onClose, true, CONST.IOU.TYPE.TRACK);
        await waitForBatchedUpdates();
        await act(async () => {
            mockModalProps?.selectReport({value: OTHER_REPORT_ID, keyForList: OTHER_REPORT_ID, policyID: POLICY_ID});
        });

        // Then the draft goes back on the workspace chat, and the form stops being a tracked expense, which would
        // otherwise be tracked on the workspace chat when confirmed
        expect(setTransactionReport).toHaveBeenCalledWith(
            TRANSACTION_ID,
            {reportID: OTHER_REPORT_ID, participants: [{selected: true, accountID: 0, isPolicyExpenseChat: true, reportID: CHAT_REPORT_ID, policyID: POLICY_ID}]},
            true,
        );
        expect(mockIOUTypeChange).toHaveBeenCalledWith(CONST.IOU.TYPE.CREATE);
        expect(onClose).toHaveBeenCalledTimes(1);
    });

    it('treats an expense started in the self DM as off any report, and makes it a regular expense when a report is picked', async () => {
        // Given a draft expense started in the self DM chat, which keeps that chat's ID instead of the unreported one
        await Onyx.set(ONYXKEYS.SESSION, {accountID: CURRENT_USER_ACCOUNT_ID, email: 'user@test.com'});
        await Onyx.set(`${ONYXKEYS.COLLECTION.REPORT}${SELF_DM_REPORT_ID}`, selfDMReport);
        await Onyx.set(`${ONYXKEYS.COLLECTION.TRANSACTION_DRAFT}${TRANSACTION_ID}`, {
            transactionID: TRANSACTION_ID,
            reportID: SELF_DM_REPORT_ID,
            participants: [{reportID: SELF_DM_REPORT_ID, isSelfDM: true, selected: true}],
        });
        await waitForBatchedUpdates();
        mockIOUTypeChange.mockClear();

        // When the report row's dropdown opens from that chat
        renderDropdown(jest.fn(), true, CONST.IOU.TYPE.TRACK, SELF_DM_REPORT_ID);
        await waitForBatchedUpdates();

        // Then the list marks None rather than the self DM, and lists every workspace's reports, because the self DM's
        // placeholder workspace has none
        expect(mockModalProps?.isUnreported).toBe(true);
        expect(mockModalProps?.selectedReportID).toBeUndefined();
        expect(mockModalProps?.selectedPolicyID).toBeUndefined();

        // When the user picks a workspace report
        await act(async () => {
            mockModalProps?.selectReport({value: OTHER_REPORT_ID, keyForList: OTHER_REPORT_ID, policyID: POLICY_ID});
        });

        // Then the form stops being a tracked expense, which would otherwise be tracked on the workspace chat
        expect(mockIOUTypeChange).toHaveBeenCalledWith(CONST.IOU.TYPE.CREATE);
    });

    it('moves every receipt of a batch to the picked report after no report was picked', async () => {
        // Given two scanned receipts that None moved to the self DM together, since a batch is saved through one path
        // with one recipient, taken from the receipt on screen
        const SECOND_TRANSACTION_ID = '2';
        await Onyx.set(ONYXKEYS.SESSION, {accountID: CURRENT_USER_ACCOUNT_ID, email: 'user@test.com'});
        await Onyx.set(`${ONYXKEYS.COLLECTION.REPORT}${SELF_DM_REPORT_ID}`, selfDMReport);
        for (const transactionID of [TRANSACTION_ID, SECOND_TRANSACTION_ID]) {
            await Onyx.set(`${ONYXKEYS.COLLECTION.TRANSACTION_DRAFT}${transactionID}`, {
                transactionID,
                reportID: CONST.REPORT.UNREPORTED_REPORT_ID,
                participants: [{reportID: SELF_DM_REPORT_ID, isSelfDM: true, selected: true}],
            });
        }
        await waitForBatchedUpdates();
        jest.mocked(setTransactionReport).mockClear();

        // When the user picks a workspace report on the receipt that is shown
        renderDropdown(jest.fn(), true, CONST.IOU.TYPE.TRACK);
        await waitForBatchedUpdates();
        await act(async () => {
            mockModalProps?.selectReport({value: OTHER_REPORT_ID, keyForList: OTHER_REPORT_ID, policyID: POLICY_ID});
        });
        await waitForBatchedUpdates();

        // Then both receipts go on that report with the workspace chat as their recipient, because a receipt left on the
        // self DM would send the whole batch there when it is the one on screen at confirm
        const movedTo = {reportID: OTHER_REPORT_ID, participants: [{selected: true, accountID: 0, isPolicyExpenseChat: true, reportID: CHAT_REPORT_ID, policyID: POLICY_ID}]};
        expect(setTransactionReport).toHaveBeenCalledWith(TRANSACTION_ID, movedTo, true);
        expect(setTransactionReport).toHaveBeenCalledWith(SECOND_TRANSACTION_ID, movedTo, true);
    });

    it('makes the form a regular expense only once the draft is on the picked report', async () => {
        // Given a tracked expense on the self DM, and a draft write that has not finished yet
        await Onyx.set(ONYXKEYS.SESSION, {accountID: CURRENT_USER_ACCOUNT_ID, email: 'user@test.com'});
        await Onyx.set(`${ONYXKEYS.COLLECTION.REPORT}${SELF_DM_REPORT_ID}`, selfDMReport);
        await Onyx.set(`${ONYXKEYS.COLLECTION.TRANSACTION_DRAFT}${TRANSACTION_ID}`, {
            transactionID: TRANSACTION_ID,
            reportID: CONST.REPORT.UNREPORTED_REPORT_ID,
            participants: [{reportID: SELF_DM_REPORT_ID, isSelfDM: true, selected: true}],
        });
        await waitForBatchedUpdates();
        mockIOUTypeChange.mockClear();
        let finishDraftWrite: () => void = () => {};
        jest.mocked(setTransactionReport).mockImplementationOnce(
            () =>
                new Promise<void>((resolve) => {
                    finishDraftWrite = resolve;
                }),
        );

        // When the user picks a workspace report
        renderDropdown(jest.fn(), true, CONST.IOU.TYPE.TRACK);
        await waitForBatchedUpdates();
        await act(async () => {
            mockModalProps?.selectReport({value: OTHER_REPORT_ID, keyForList: OTHER_REPORT_ID, policyID: POLICY_ID});
        });
        await waitForBatchedUpdates();

        // Then the form is still a tracked expense while the draft is on the self DM, because a regular expense there
        // hides the tag rows, and they would be highlighted as new when the draft lands
        expect(setTransactionReport).toHaveBeenCalledWith(TRANSACTION_ID, expect.objectContaining({reportID: OTHER_REPORT_ID}), true);
        expect(mockIOUTypeChange).not.toHaveBeenCalled();

        // When the draft write finishes
        await act(async () => {
            finishDraftWrite();
        });
        await waitForBatchedUpdates();

        // Then the form becomes a regular expense
        expect(mockIOUTypeChange).toHaveBeenCalledWith(CONST.IOU.TYPE.CREATE);
    });

    it('makes the form a regular expense only once the draft is on the picked report from global create too', async () => {
        // Given a tracked expense started from the global create button, which picks a report through its own path, and
        // a draft write that has not finished yet
        await Onyx.set(ONYXKEYS.SESSION, {accountID: CURRENT_USER_ACCOUNT_ID, email: 'user@test.com'});
        await Onyx.set(`${ONYXKEYS.COLLECTION.REPORT}${SELF_DM_REPORT_ID}`, selfDMReport);
        await Onyx.set(`${ONYXKEYS.COLLECTION.TRANSACTION_DRAFT}${TRANSACTION_ID}`, {
            transactionID: TRANSACTION_ID,
            reportID: CONST.REPORT.UNREPORTED_REPORT_ID,
            isFromGlobalCreate: true,
            participants: [{reportID: SELF_DM_REPORT_ID, isSelfDM: true, selected: true}],
        });
        await waitForBatchedUpdates();
        mockIOUTypeChange.mockClear();
        let finishDraftWrite: () => void = () => {};
        jest.mocked(setTransactionReport).mockImplementationOnce(
            () =>
                new Promise<void>((resolve) => {
                    finishDraftWrite = resolve;
                }),
        );

        // When the user picks a workspace report
        renderDropdown(jest.fn(), true, CONST.IOU.TYPE.TRACK);
        await waitForBatchedUpdates();
        await act(async () => {
            mockModalProps?.selectReport({value: OTHER_REPORT_ID, keyForList: OTHER_REPORT_ID, policyID: POLICY_ID});
        });
        await waitForBatchedUpdates();

        // Then the form is still a tracked expense while the draft write is pending, for the same reason as a pick
        // from a chat: a regular expense on the self DM hides the tag rows, and they would come back highlighted
        expect(setTransactionReport).toHaveBeenCalledWith(TRANSACTION_ID, expect.objectContaining({reportID: OTHER_REPORT_ID}), true);
        expect(mockIOUTypeChange).not.toHaveBeenCalled();

        // When the draft write finishes
        await act(async () => {
            finishDraftWrite();
        });
        await waitForBatchedUpdates();

        // Then the form becomes a regular expense
        expect(mockIOUTypeChange).toHaveBeenCalledWith(CONST.IOU.TYPE.CREATE);
    });

    it('still makes the form a regular expense when the draft write fails to reach storage', async () => {
        // Given a tracked expense on the self DM, and a draft write that storage rejects
        await Onyx.set(ONYXKEYS.SESSION, {accountID: CURRENT_USER_ACCOUNT_ID, email: 'user@test.com'});
        await Onyx.set(`${ONYXKEYS.COLLECTION.REPORT}${SELF_DM_REPORT_ID}`, selfDMReport);
        await Onyx.set(`${ONYXKEYS.COLLECTION.TRANSACTION_DRAFT}${TRANSACTION_ID}`, {
            transactionID: TRANSACTION_ID,
            reportID: CONST.REPORT.UNREPORTED_REPORT_ID,
            participants: [{reportID: SELF_DM_REPORT_ID, isSelfDM: true, selected: true}],
        });
        await waitForBatchedUpdates();
        mockIOUTypeChange.mockClear();
        jest.mocked(setTransactionReport).mockImplementationOnce(() => Promise.reject(new Error('Storage is full')));

        // When the user picks a workspace report
        renderDropdown(jest.fn(), true, CONST.IOU.TYPE.TRACK);
        await waitForBatchedUpdates();
        await act(async () => {
            mockModalProps?.selectReport({value: OTHER_REPORT_ID, keyForList: OTHER_REPORT_ID, policyID: POLICY_ID});
        });
        await waitForBatchedUpdates();

        // Then the form becomes a regular expense anyway, because the draft the form shows has already moved to the
        // report, and a tracked expense left there would be tracked on the workspace chat when confirmed
        expect(mockIOUTypeChange).toHaveBeenCalledWith(CONST.IOU.TYPE.CREATE);
    });

    it('makes a new report on the workspace of the chat the expense was started in after no report was picked', async () => {
        // Given a draft expense started in a workspace chat, which None then moved to the self DM, leaving it with no
        // workspace of its own
        await Onyx.set(ONYXKEYS.SESSION, {accountID: CURRENT_USER_ACCOUNT_ID, email: 'user@test.com'});
        await Onyx.set(`${ONYXKEYS.COLLECTION.REPORT}${SELF_DM_REPORT_ID}`, selfDMReport);
        await Onyx.set(`${ONYXKEYS.COLLECTION.TRANSACTION_DRAFT}${TRANSACTION_ID}`, {
            transactionID: TRANSACTION_ID,
            reportID: CONST.REPORT.UNREPORTED_REPORT_ID,
            participants: [{reportID: SELF_DM_REPORT_ID, isSelfDM: true, selected: true}],
        });
        await waitForBatchedUpdates();
        mockExpensePolicyIDs = [];

        // When the report row's dropdown opens again
        renderDropdown(jest.fn(), true, CONST.IOU.TYPE.TRACK);
        await waitForBatchedUpdates();

        // Then a new report is asked for on the chat's workspace, where the listed reports are, instead of being left to
        // the user's default workspace
        expect(mockModalProps?.selectedPolicyID).toBe(POLICY_ID);
        expect(mockExpensePolicyIDs).toContain(POLICY_ID);
        // And the list is given that workspace too, so the new report row names the workspace the report is made on
        expect(mockModalProps?.transactionPolicyID).toBe(POLICY_ID);
    });

    it("gives a distance expense a rate of the picked report's workspace after no report was picked", async () => {
        // Given a distance expense that None moved to the self DM, so it holds a rate the report's workspace doesn't have
        const WORKSPACE_RATE_ID = 'workspaceRate';
        await Onyx.set(ONYXKEYS.SESSION, {accountID: CURRENT_USER_ACCOUNT_ID, email: 'user@test.com'});
        await Onyx.set(`${ONYXKEYS.COLLECTION.REPORT}${SELF_DM_REPORT_ID}`, selfDMReport);
        await Onyx.set(`${ONYXKEYS.COLLECTION.POLICY}${POLICY_ID}`, {
            ...createRandomPolicy(1),
            id: POLICY_ID,
            customUnits: {
                distanceUnit: {
                    customUnitID: 'distanceUnit',
                    name: CONST.CUSTOM_UNITS.NAME_DISTANCE,
                    attributes: {unit: CONST.CUSTOM_UNITS.DISTANCE_UNIT_MILES},
                    rates: {[WORKSPACE_RATE_ID]: {customUnitRateID: WORKSPACE_RATE_ID, name: 'Default', rate: 70, enabled: true, currency: CONST.CURRENCY.USD}},
                },
            },
        });
        await Onyx.set(`${ONYXKEYS.COLLECTION.TRANSACTION_DRAFT}${TRANSACTION_ID}`, {
            transactionID: TRANSACTION_ID,
            reportID: CONST.REPORT.UNREPORTED_REPORT_ID,
            iouRequestType: CONST.IOU.REQUEST_TYPE.DISTANCE,
            participants: [{reportID: SELF_DM_REPORT_ID, isSelfDM: true, selected: true}],
            comment: {type: CONST.TRANSACTION.TYPE.CUSTOM_UNIT, customUnit: {name: CONST.CUSTOM_UNITS.NAME_DISTANCE, customUnitRateID: 'defaultWorkspaceRate'}},
        });
        await waitForBatchedUpdates();

        // When the user picks a report on that workspace
        renderDropdown(jest.fn(), true, CONST.IOU.TYPE.TRACK);
        await waitForBatchedUpdates();
        await act(async () => {
            mockModalProps?.selectReport({value: OTHER_REPORT_ID, keyForList: OTHER_REPORT_ID, policyID: POLICY_ID});
        });
        await waitForBatchedUpdates();

        // Then the expense takes the workspace's rate, rather than leaving the form with a rate error to fix by hand
        const draft = await getOnyxValue(`${ONYXKEYS.COLLECTION.TRANSACTION_DRAFT}${TRANSACTION_ID}`);
        expect(draft?.comment?.customUnit?.customUnitRateID).toBe(WORKSPACE_RATE_ID);
    });

    it('drops a category and tag of the default workspace when a report of another workspace is picked after no report was picked', async () => {
        // Given a draft expense that None moved to the self DM, where the form lists the default workspace's categories
        // and tags, and the user picked one of each
        mockPolicyForMovingExpenses = {...createRandomPolicy(2), id: 'defaultWorkspace'};
        await Onyx.set(ONYXKEYS.SESSION, {accountID: CURRENT_USER_ACCOUNT_ID, email: 'user@test.com'});
        await Onyx.set(`${ONYXKEYS.COLLECTION.REPORT}${SELF_DM_REPORT_ID}`, selfDMReport);
        await Onyx.set(`${ONYXKEYS.COLLECTION.TRANSACTION_DRAFT}${TRANSACTION_ID}`, {
            transactionID: TRANSACTION_ID,
            reportID: CONST.REPORT.UNREPORTED_REPORT_ID,
            participants: [{reportID: SELF_DM_REPORT_ID, isSelfDM: true, selected: true}],
            category: 'Default workspace category',
            tag: 'Default workspace tag',
        });
        await waitForBatchedUpdates();

        // When the user picks a report on another workspace
        renderDropdown(jest.fn(), true, CONST.IOU.TYPE.TRACK);
        await waitForBatchedUpdates();
        await act(async () => {
            mockModalProps?.selectReport({value: OTHER_REPORT_ID, keyForList: OTHER_REPORT_ID, policyID: POLICY_ID});
        });
        await waitForBatchedUpdates();

        // Then the category and tag are dropped, because that workspace does not have them and the expense would be
        // saved there with values nobody can pick
        const draft = await getOnyxValue(`${ONYXKEYS.COLLECTION.TRANSACTION_DRAFT}${TRANSACTION_ID}`);
        expect(draft?.category).toBe('');
        expect(draft?.tag).toBe('');
    });

    it('keeps the category and tag when a report of the default workspace is picked after no report was picked', async () => {
        // Given a draft expense that None moved to the self DM, with a category and tag of the default workspace, which is
        // also the workspace of the report about to be picked
        mockPolicyForMovingExpenses = {...createRandomPolicy(1), id: POLICY_ID};
        await Onyx.set(ONYXKEYS.SESSION, {accountID: CURRENT_USER_ACCOUNT_ID, email: 'user@test.com'});
        await Onyx.set(`${ONYXKEYS.COLLECTION.REPORT}${SELF_DM_REPORT_ID}`, selfDMReport);
        await Onyx.set(`${ONYXKEYS.COLLECTION.TRANSACTION_DRAFT}${TRANSACTION_ID}`, {
            transactionID: TRANSACTION_ID,
            reportID: CONST.REPORT.UNREPORTED_REPORT_ID,
            participants: [{reportID: SELF_DM_REPORT_ID, isSelfDM: true, selected: true}],
            category: 'Default workspace category',
            tag: 'Default workspace tag',
        });
        await waitForBatchedUpdates();

        // When the user picks a report on that workspace
        renderDropdown(jest.fn(), true, CONST.IOU.TYPE.TRACK);
        await waitForBatchedUpdates();
        await act(async () => {
            mockModalProps?.selectReport({value: OTHER_REPORT_ID, keyForList: OTHER_REPORT_ID, policyID: POLICY_ID});
        });
        await waitForBatchedUpdates();

        // Then the category and tag stay, because they exist on the workspace the expense goes to
        const draft = await getOnyxValue(`${ONYXKEYS.COLLECTION.TRANSACTION_DRAFT}${TRANSACTION_ID}`);
        expect(draft?.category).toBe('Default workspace category');
        expect(draft?.tag).toBe('Default workspace tag');
    });

    it('moves only the shown receipt of a batch when a report is picked without no report having been picked', async () => {
        // Given two scanned receipts on a workspace chat, which were never moved to the self DM
        const SECOND_TRANSACTION_ID = '2';
        for (const transactionID of [TRANSACTION_ID, SECOND_TRANSACTION_ID]) {
            await Onyx.set(`${ONYXKEYS.COLLECTION.TRANSACTION_DRAFT}${transactionID}`, {
                transactionID,
                reportID: CURRENT_REPORT_ID,
                participants: [{policyID: POLICY_ID, reportID: CHAT_REPORT_ID, isPolicyExpenseChat: true, selected: true}],
            });
        }
        await waitForBatchedUpdates();
        jest.mocked(setTransactionReport).mockClear();

        // When the user picks another report on the receipt that is shown
        renderDropdown(jest.fn());
        await waitForBatchedUpdates();
        await act(async () => {
            mockModalProps?.selectReport({value: OTHER_REPORT_ID, keyForList: OTHER_REPORT_ID, policyID: POLICY_ID});
        });
        await waitForBatchedUpdates();

        // Then only that receipt moves, as before: the others are still headed to the same workspace chat, so the batch
        // is saved the same way whichever receipt is on screen
        expect(setTransactionReport).toHaveBeenCalledWith(TRANSACTION_ID, expect.objectContaining({reportID: OTHER_REPORT_ID}), true);
        expect(setTransactionReport).not.toHaveBeenCalledWith(SECOND_TRANSACTION_ID, expect.anything(), expect.anything());
    });

    it('keeps a regular expense as it is when another report is picked', async () => {
        // Given a draft expense on a workspace report, which was never moved to the self DM
        await setDraftExpense();
        mockIOUTypeChange.mockClear();

        // When the user picks another report
        renderDropdown(jest.fn());
        await waitForBatchedUpdates();
        await act(async () => {
            mockModalProps?.selectReport({value: OTHER_REPORT_ID, keyForList: OTHER_REPORT_ID, policyID: POLICY_ID});
        });

        // Then the form's expense type is left alone, since only None changes it
        expect(mockIOUTypeChange).not.toHaveBeenCalled();
    });

    it('does not offer no report for a per diem expense, which only exists on a workspace', async () => {
        // Given a per diem draft expense being created in a workspace chat
        await Onyx.set(`${ONYXKEYS.COLLECTION.TRANSACTION_DRAFT}${TRANSACTION_ID}`, {
            transactionID: TRANSACTION_ID,
            reportID: CURRENT_REPORT_ID,
            iouRequestType: CONST.IOU.REQUEST_TYPE.PER_DIEM,
            participants: [{policyID: POLICY_ID, reportID: CHAT_REPORT_ID, isPolicyExpenseChat: true, selected: true}],
        });
        await waitForBatchedUpdates();

        // When the report row's dropdown opens
        renderDropdown(jest.fn());
        await waitForBatchedUpdates();

        // Then the list is not handed the option
        expect(mockModalProps).toBeDefined();
        expect(mockModalProps?.selectNoReport).toBeUndefined();
    });

    it('closes and moves a saved expense off its report when it is removed from it, with no pane to dismiss', async () => {
        // Given a saved expense on a report, with the list open on an expense view outside a right-hand pane, as a deep link opens it
        await Onyx.set(`${ONYXKEYS.COLLECTION.TRANSACTION}${TRANSACTION_ID}`, {transactionID: TRANSACTION_ID, reportID: CURRENT_REPORT_ID});
        await waitForBatchedUpdates();
        const dismissToSuperWideRHP = jest.spyOn(Navigation, 'dismissToSuperWideRHP');
        const onClose = jest.fn();
        render(getDropdown(onClose, true, undefined, CONST.IOU.ACTION.EDIT));
        await waitForBatchedUpdates();

        // When the user removes the expense from its report
        await act(async () => {
            await mockModalProps?.removeFromReport?.();
        });

        // Then the list closes and the expense is moved at once, as with a pick of another report, rather than waiting on a
        // pane that would never dismiss
        expect(onClose).toHaveBeenCalledTimes(1);
        expect(dismissToSuperWideRHP).not.toHaveBeenCalled();
        expect(changeTransactionsReport).toHaveBeenCalledWith(expect.objectContaining({transactionIDs: [TRANSACTION_ID]}));
        expect(jest.mocked(changeTransactionsReport).mock.calls.at(0)?.at(0)).not.toHaveProperty('newReport');
    });

    it('only closes when the current report is picked again', async () => {
        // Given a draft expense already on `report1`
        await Onyx.set(`${ONYXKEYS.COLLECTION.TRANSACTION_DRAFT}${TRANSACTION_ID}`, {
            transactionID: TRANSACTION_ID,
            reportID: CURRENT_REPORT_ID,
            participants: [{policyID: POLICY_ID, reportID: CHAT_REPORT_ID, isPolicyExpenseChat: true, selected: true}],
        });
        await waitForBatchedUpdates();
        const onClose = jest.fn();

        // When `report1` is picked again
        renderDropdown(onClose);
        await waitForBatchedUpdates();
        act(() => mockModalProps?.selectReport({value: CURRENT_REPORT_ID, keyForList: CURRENT_REPORT_ID, policyID: POLICY_ID}));

        // Then nothing is written and the container closes
        expect(setTransactionReport).not.toHaveBeenCalled();
        expect(onClose).toHaveBeenCalledTimes(1);
    });

    it('moves a scan in the ASAP submit beta to the open report the chat points at when the user picks it', async () => {
        // Given the user is in the ASAP submit beta, and a scan is being created in a workspace chat that points at an open report.
        // Saving a scan in this beta starts a new report, so the Report field shows New report even though the chat points at `report1`.
        mockIsBetaEnabled.mockImplementation((beta: string) => beta === CONST.BETAS.ASAP_SUBMIT);
        await Onyx.set(`${ONYXKEYS.COLLECTION.TRANSACTION_DRAFT}${TRANSACTION_ID}`, {
            transactionID: TRANSACTION_ID,
            reportID: CHAT_REPORT_ID,
            iouRequestType: CONST.IOU.REQUEST_TYPE.SCAN,
            participants: [{policyID: POLICY_ID, reportID: CHAT_REPORT_ID, isPolicyExpenseChat: true, selected: true}],
        });
        await waitForBatchedUpdates();
        const onClose = jest.fn();

        // When the report row's dropdown opens and the user picks `report1`
        renderDropdown(onClose);
        await waitForBatchedUpdates();
        await act(async () => {
            mockModalProps?.selectReport({value: CURRENT_REPORT_ID, keyForList: CURRENT_REPORT_ID, policyID: POLICY_ID});
        });

        // Then the list doesn't mark `report1`, matching the field, and picking it moves the draft there, so saving adds the scan to it
        // instead of starting a new report
        expect(mockModalProps?.selectedReportID).not.toBe(CURRENT_REPORT_ID);
        expect(setTransactionReport).toHaveBeenCalledWith(TRANSACTION_ID, expect.objectContaining({reportID: CURRENT_REPORT_ID}), true);
        expect(onClose).toHaveBeenCalledTimes(1);
    });

    it('does not reevaluate unchanged beta permissions when only the draft amount changes', async () => {
        // Given a mounted picker with a stable permissions function, as provided by usePermissions
        await setDraftExpense();
        renderDropdown(jest.fn());
        await waitForBatchedUpdates();
        expect(mockIsBetaEnabled).toHaveBeenCalledWith(CONST.BETAS.ASAP_SUBMIT);
        mockIsBetaEnabled.mockClear();

        // When unrelated draft data makes the picker hook render again
        await act(async () => {
            await Onyx.merge(`${ONYXKEYS.COLLECTION.TRANSACTION_DRAFT}${TRANSACTION_ID}`, {amount: 100});
            await waitForBatchedUpdates();
        });

        // Then the compiler reuses the unchanged beta result instead of evaluating permissions again
        expect(mockIsBetaEnabled).not.toHaveBeenCalled();
    });

    it('mounts the list only while the container is open or still closing', async () => {
        // Given a draft expense and the report row's dropdown, which the row keeps mounted once it has been opened
        await setDraftExpense();
        const onClose = jest.fn();

        // When the dropdown is mounted closed
        const view = renderDropdown(onClose, false);
        await waitForBatchedUpdates();

        // Then the list is not mounted, so its collection subscriptions and reconnect fetches cost the form nothing
        expect(mockModalProps).toBeUndefined();

        // When the row opens the container
        view.rerender(getDropdown(onClose, true));
        await waitForBatchedUpdates();

        // Then the list is mounted and shown
        expect(mockModalProps?.isVisible).toBe(true);

        // When the container closes and finishes its exit animation
        view.rerender(getDropdown(onClose, false));
        await waitForBatchedUpdates();
        expect(mockModalProps?.isVisible).toBe(false);
        const {onModalHide} = mockModalProps ?? {};
        mockModalProps = undefined;
        act(() => onModalHide?.());

        // Then the list is unmounted again, and nothing renders it while it stays closed
        expect(mockModalProps).toBeUndefined();
    });

    it('closes the container before navigating to the restricted-action page for a workspace behind on billing', async () => {
        // Given a draft expense whose new report would go to a workspace that is restricted for billing, and a container that
        // tracks its closing transition, which the test runs through at once
        await setDraftExpense();
        const policy: Policy = {...createRandomPolicy(1), id: POLICY_ID};
        await Onyx.set(`${ONYXKEYS.COLLECTION.POLICY}${POLICY_ID}`, policy);
        mockPolicyForMovingExpenses = policy;
        mockIsCreateReportRestricted = true;
        const navigate = jest.spyOn(Navigation, 'navigate').mockImplementation(() => {});
        const runAfterTransitions = jest.spyOn(TransitionTracker, 'runAfterTransitions').mockImplementation(({callback}) => {
            callback();
            return {cancel: () => {}};
        });
        const onClose = jest.fn();

        // When the user picks New report in the dropdown
        renderDropdown(onClose);
        await waitForBatchedUpdates();
        act(() => mockModalProps?.createReport?.());

        // Then the container closes first, and the restricted-action page is opened only once that close has finished, so the
        // sheet never sits over the new screen
        expect(onClose).toHaveBeenCalledTimes(1);
        expect(runAfterTransitions).toHaveBeenCalledWith(expect.objectContaining({waitForUpcomingTransition: true}));
        expect(navigate).toHaveBeenCalledWith(ROUTES.RESTRICTED_ACTION.getRoute(POLICY_ID));
        expect(onClose.mock.invocationCallOrder.at(0)).toBeLessThan(navigate.mock.invocationCallOrder.at(0) ?? 0);
    });

    it('closes the container before navigating to the workspace selection for a new report', async () => {
        // Given a draft expense by a member of several workspaces, so a new report first needs a workspace picked
        await setDraftExpense();
        mockShouldSelectPolicy = true;
        const navigate = jest.spyOn(Navigation, 'navigate').mockImplementation(() => {});
        const runAfterTransitions = jest.spyOn(TransitionTracker, 'runAfterTransitions').mockImplementation(({callback}) => {
            callback();
            return {cancel: () => {}};
        });
        const onClose = jest.fn();

        // When the user picks New report in the dropdown
        renderDropdown(onClose);
        await waitForBatchedUpdates();
        act(() => mockModalProps?.createReport?.());

        // Then the container closes first and the workspace selection opens once that close has finished
        expect(onClose).toHaveBeenCalledTimes(1);
        expect(runAfterTransitions).toHaveBeenCalledWith(expect.objectContaining({waitForUpcomingTransition: true}));
        expect(navigate).toHaveBeenCalledWith(createDynamicRoute(DYNAMIC_ROUTES.NEW_REPORT_WORKSPACE_SELECTION.getRoute(true)));
        expect(onClose.mock.invocationCallOrder.at(0)).toBeLessThan(navigate.mock.invocationCallOrder.at(0) ?? 0);
    });
});
