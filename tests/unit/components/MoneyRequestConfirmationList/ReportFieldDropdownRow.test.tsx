import {render, waitFor} from '@testing-library/react-native';

import type DropdownField from '@components/DropdownField';
import ConfirmationFieldsProvider from '@components/MoneyRequestConfirmationFields/Provider';
import ExpenseFormLayoutContext, {dropdownRowsExpenseFormLayout} from '@components/MoneyRequestConfirmationList/sections/ExpenseFormLayoutContext';
import ReportField from '@components/MoneyRequestConfirmationList/sections/ReportField';
import OnyxListItemProvider from '@components/OnyxListItemProvider';

import Navigation from '@libs/Navigation/Navigation';
import {canAddTransaction} from '@libs/ReportUtils';

import initOnyxDerivedValues from '@userActions/OnyxDerived';

import CONST from '@src/CONST';
import type {IOUAction} from '@src/CONST';
import ONYXKEYS from '@src/ONYXKEYS';
import type {Report} from '@src/types/onyx';

import type {ComponentProps} from 'react';

import React from 'react';
import Onyx from 'react-native-onyx';

import waitForBatchedUpdates from '../../../utils/waitForBatchedUpdates';

jest.mock('@hooks/useLocalize', () => () => ({translate: (key: string) => key, localeCompare: (a: string, b: string) => a.localeCompare(b)}));
jest.mock('@libs/Navigation/Navigation', () => ({navigate: jest.fn(), navigationRef: {getCurrentRoute: jest.fn(() => undefined)}}));
jest.mock('@hooks/useReportAttributes', () => ({useReportName: () => undefined}));

// The reports the user could move the expense to. The row only offers a choice when there is one.
let mockOutstandingReports: Report[] = [];
jest.mock('@hooks/useOutstandingReports', () => () => mockOutstandingReports);

// Records what the row decided and renders its list straight away, so each test can read both without pressing anything.
let mockShouldOpenInDropdown: boolean | undefined;
let mockIsInteractive: boolean | undefined;
let mockReportName: string | undefined;
type DropdownFieldMockProps = Pick<ComponentProps<typeof DropdownField>, 'shouldOpenInDropdown' | 'renderDropdown' | 'isInteractive' | 'value'>;
jest.mock('@components/DropdownField', () => {
    return ({shouldOpenInDropdown, renderDropdown, isInteractive, value}: DropdownFieldMockProps) => {
        const {MODAL} = jest.requireActual<{default: typeof CONST}>('@src/CONST').default;
        mockShouldOpenInDropdown = shouldOpenInDropdown;
        mockIsInteractive = isInteractive;
        mockReportName = value;
        return renderDropdown({
            isVisible: true,
            onClose: () => {},
            anchorPosition: {horizontal: 0, vertical: 0},
            anchorAlignment: {horizontal: MODAL.ANCHOR_ORIGIN_HORIZONTAL.LEFT, vertical: MODAL.ANCHOR_ORIGIN_VERTICAL.TOP},
            shouldMeasureAnchorPositionFromTop: true,
            shouldSwitchPositionIfOverflow: false,
            popoverWidth: 300,
            popoverHeight: 300,
        });
    };
});

let mockDropdownTransactionID: string | undefined;
jest.mock('@components/MoneyRequestConfirmationList/sections/ReportFieldDropdown', () => ({transactionID}: {transactionID: string}) => {
    mockDropdownTransactionID = transactionID;
    return null;
});

const TRANSACTION_ID = '1';
const CHAT_REPORT_ID = 'chat1';
const POLICY_ID = 'policy1';
const ACCOUNT_ID = 1;

const outstandingReport: Report = {
    reportID: 'report1',
    reportName: 'Expense Report',
    policyID: POLICY_ID,
    type: CONST.REPORT.TYPE.EXPENSE,
    chatReportID: CHAT_REPORT_ID,
    ownerAccountID: ACCOUNT_ID,
    stateNum: CONST.REPORT.STATE_NUM.OPEN,
    statusNum: CONST.REPORT.STATUS_NUM.OPEN,
    created: '2026-01-01 00:00:00',
};
const otherOutstandingReport: Report = {...outstandingReport, reportID: 'report2', reportName: 'Other Expense Report', created: '2026-01-02 00:00:00'};

type RenderParams = {
    action?: IOUAction;
    isPerDiemRequest?: boolean;
    reportID?: string;
};

const renderReportRow = ({action = CONST.IOU.ACTION.CREATE, isPerDiemRequest = false, reportID = CHAT_REPORT_ID}: RenderParams = {}) =>
    render(
        <OnyxListItemProvider>
            <ConfirmationFieldsProvider
                transactionID={TRANSACTION_ID}
                reportID={reportID}
                action={action}
                iouType={CONST.IOU.TYPE.SUBMIT}
                isPolicyExpenseChat
            >
                <ExpenseFormLayoutContext.Provider value={dropdownRowsExpenseFormLayout}>
                    <ReportField
                        selectedParticipants={[{policyID: POLICY_ID, reportID: CHAT_REPORT_ID, ownerAccountID: ACCOUNT_ID, isPolicyExpenseChat: true, selected: true}]}
                        iouType={CONST.IOU.TYPE.SUBMIT}
                        reportID={reportID}
                        reportActionID={undefined}
                        action={action}
                        transactionID={TRANSACTION_ID}
                        isPerDiemRequest={isPerDiemRequest}
                        isPolicyExpenseChat
                    />
                </ExpenseFormLayoutContext.Provider>
            </ConfirmationFieldsProvider>
        </OnyxListItemProvider>,
    );

describe('ReportField', () => {
    beforeAll(() => {
        Onyx.init({keys: ONYXKEYS});
        initOnyxDerivedValues();
    });

    beforeEach(async () => {
        // Two reports the expense could go on, which leaves a choice to make whether or not the list offers a new report.
        mockOutstandingReports = [outstandingReport, otherOutstandingReport];
        mockShouldOpenInDropdown = undefined;
        mockIsInteractive = undefined;
        mockReportName = undefined;
        mockDropdownTransactionID = undefined;
        jest.mocked(Navigation.navigate).mockClear();
        await Onyx.clear();
        await Onyx.multiSet({
            [ONYXKEYS.SESSION]: {accountID: ACCOUNT_ID, email: 'reportfield@example.com'},
            [`${ONYXKEYS.COLLECTION.POLICY}${POLICY_ID}` as const]: {
                id: POLICY_ID,
                type: CONST.POLICY.TYPE.TEAM,
                role: CONST.POLICY.ROLE.ADMIN,
                autoReporting: true,
                autoReportingFrequency: CONST.POLICY.AUTO_REPORTING_FREQUENCIES.INSTANT,
                approvalMode: CONST.POLICY.APPROVAL_MODE.OPTIONAL,
                reimbursementChoice: CONST.POLICY.REIMBURSEMENT_CHOICES.REIMBURSEMENT_NO,
            },
            [`${ONYXKEYS.COLLECTION.REPORT}${CHAT_REPORT_ID}` as const]: {
                reportID: CHAT_REPORT_ID,
                policyID: POLICY_ID,
                chatType: CONST.REPORT.CHAT_TYPE.POLICY_EXPENSE_CHAT,
                iouReportID: outstandingReport.reportID,
            },
        });
        await Onyx.set(`${ONYXKEYS.COLLECTION.REPORT}${outstandingReport.reportID}`, outstandingReport);
        await Onyx.set(`${ONYXKEYS.COLLECTION.REPORT}${otherOutstandingReport.reportID}`, otherOutstandingReport);
        await Onyx.set(`${ONYXKEYS.COLLECTION.TRANSACTION_DRAFT}${TRANSACTION_ID}`, {
            transactionID: TRANSACTION_ID,
            reportID: '',
            participants: [{policyID: POLICY_ID, reportID: CHAT_REPORT_ID, ownerAccountID: ACCOUNT_ID, isPolicyExpenseChat: true, selected: true}],
        });
        await waitForBatchedUpdates();
    });

    it('opens the report list in place while creating an expense', async () => {
        // Given a workspace with two outstanding reports the expense could go on
        // When the expense form renders the report row
        renderReportRow();

        // Then the row opens its list in a container anchored to it, for this expense, rather than pushing the full-page selector
        await waitFor(() => {
            expect(mockShouldOpenInDropdown).toBe(true);
        });
        expect(mockDropdownTransactionID).toBe(TRANSACTION_ID);
    });

    it('opens the list when the workspace has no report open yet', async () => {
        // Given a workspace with no outstanding report, where the expense would go on a new report
        mockOutstandingReports = [];

        // When the form renders the report row
        renderReportRow();

        // Then the row still opens its list, which offers a new report or no report at all
        await waitFor(() => {
            expect(mockShouldOpenInDropdown).toBe(true);
        });
        expect(mockIsInteractive).toBe(true);
    });

    it('opens the list when the workspace has only the report the expense goes on', async () => {
        // Given an expense created in a workspace chat whose only outstanding report is the one it will go on
        mockOutstandingReports = [outstandingReport];

        // When the form renders the report row
        renderReportRow();

        // Then the row still opens its list, which offers a new report next to that one
        await waitFor(() => {
            expect(mockShouldOpenInDropdown).toBe(true);
        });
        expect(mockIsInteractive).toBe(true);
    });

    it('keeps the row locked when editing an expense on the only report it can go on', async () => {
        // Given a saved expense on a report, in a workspace with no other outstanding report. The list can hide its new
        // report option for an edit, which would leave nothing but the report the expense is already on
        mockOutstandingReports = [outstandingReport];
        await Onyx.set(`${ONYXKEYS.COLLECTION.REPORT}${outstandingReport.reportID}`, {
            ...outstandingReport,
            stateNum: CONST.REPORT.STATE_NUM.OPEN,
            statusNum: CONST.REPORT.STATUS_NUM.OPEN,
        });
        // A saved expense is read from the saved collection when it is edited, not from a draft that may be left over
        await Onyx.set(`${ONYXKEYS.COLLECTION.TRANSACTION}${TRANSACTION_ID}`, {transactionID: TRANSACTION_ID, reportID: outstandingReport.reportID});
        await waitForBatchedUpdates();

        // When the form renders the report row to edit it
        renderReportRow({action: CONST.IOU.ACTION.EDIT});

        // Then the row reads as a locked field rather than opening a list with nothing to choose
        await waitFor(() => {
            expect(mockIsInteractive).toBe(false);
        });
    });

    it('keeps the row editable when editing an unreported expense with one report to move it to', async () => {
        // Given a saved expense that is on no report, which always keeps the new report option, and one outstanding report
        mockOutstandingReports = [outstandingReport];
        await Onyx.set(`${ONYXKEYS.COLLECTION.TRANSACTION}${TRANSACTION_ID}`, {transactionID: TRANSACTION_ID, reportID: CONST.REPORT.UNREPORTED_REPORT_ID});
        await waitForBatchedUpdates();

        // When the form renders the report row to edit it
        renderReportRow({action: CONST.IOU.ACTION.EDIT});

        // Then the row can be changed, as that report and a new one are both real choices
        await waitFor(() => {
            expect(mockIsInteractive).toBe(true);
        });
    });

    it('keeps the row locked when the expense is created inside a report', async () => {
        // Given an expense created from inside an expense report, whose destination is already that report
        await Onyx.set(`${ONYXKEYS.COLLECTION.REPORT}${outstandingReport.reportID}`, outstandingReport);
        await waitForBatchedUpdates();

        // When the form renders the report row
        renderReportRow({reportID: outstandingReport.reportID});

        // Then the row reads as a locked field and opens nothing
        await waitFor(() => {
            expect(mockIsInteractive).toBe(false);
        });
        expect(mockShouldOpenInDropdown).toBe(false);
    });

    it('keeps the full-page selector for a per diem expense', async () => {
        // Given a per diem expense, whose report pick can send the user on to the destination step
        // When the form renders the report row
        renderReportRow({isPerDiemRequest: true});

        // Then the row keeps the full-page selector, which handles that navigation
        await waitFor(() => {
            expect(mockShouldOpenInDropdown).toBe(false);
        });
    });

    it('keeps the full-page selector when editing a saved expense', async () => {
        // Given an expense that already exists
        // When the form renders the report row to edit it
        renderReportRow({action: CONST.IOU.ACTION.EDIT});

        // Then the row keeps the full-page selector, as the category and tag rows do for edits
        await waitFor(() => {
            expect(mockShouldOpenInDropdown).toBe(false);
        });
    });

    const addNonReimbursableExpense = async (report: Report) => {
        await Onyx.set(`${ONYXKEYS.COLLECTION.TRANSACTION}expense-${report.reportID}`, {
            transactionID: `expense-${report.reportID}`,
            reportID: report.reportID,
            amount: -100,
            currency: 'USD',
            created: '2026-01-01',
            merchant: 'Merchant',
            reimbursable: false,
        });
        await waitForBatchedUpdates();
    };

    it.each([false, true])('shows New report with only non-reimbursable reports and keeps the list available (global create: %s)', async (isFromGlobalCreate) => {
        // Given two retracted reports which the save path cannot add a new expense to
        await addNonReimbursableExpense(outstandingReport);
        await addNonReimbursableExpense(otherOutstandingReport);
        await Onyx.merge(`${ONYXKEYS.COLLECTION.TRANSACTION_DRAFT}${TRANSACTION_ID}`, {isFromGlobalCreate});
        await waitForBatchedUpdates();
        expect(canAddTransaction(outstandingReport, undefined, undefined)).toBe(false);

        // When creating an expense from either the global button or the workspace chat
        renderReportRow();

        // Then the default agrees with the save path, and the list still opens in place, since it offers a new report and no
        // report at all even with no eligible report to pick
        await waitFor(() => {
            expect(mockReportName).toBe('iou.newReport');
            expect(mockIsInteractive).toBe(true);
            expect(mockShouldOpenInDropdown).toBe(true);
        });
    });

    it.each([false, true])('keeps New report interactive with one eligible alternative (global create: %s)', async (isFromGlobalCreate) => {
        // Given an ineligible chat default and just one eligible report
        await addNonReimbursableExpense(outstandingReport);
        await Onyx.merge(`${ONYXKEYS.COLLECTION.TRANSACTION_DRAFT}${TRANSACTION_ID}`, {isFromGlobalCreate});
        await waitForBatchedUpdates();
        expect(canAddTransaction(otherOutstandingReport, undefined, undefined)).toBe(true);

        // When the confirmation field is rendered
        renderReportRow();

        // Then the ineligible default falls back to New report without blocking the eligible alternative
        await waitFor(() => {
            expect(mockReportName).toBe('iou.newReport');
            expect(mockIsInteractive).toBe(true);
            expect(mockShouldOpenInDropdown).toBe(true);
        });
    });

    it('keeps the row locked for a tracked expense with no workspace to make a report on and no report to pick', async () => {
        // Given someone with no workspace and no report the tracked expense could go on, so the list would have nothing to offer
        mockOutstandingReports = [];
        await Onyx.set(`${ONYXKEYS.COLLECTION.POLICY}${POLICY_ID}`, null);
        await waitForBatchedUpdates();

        // When they submit a tracked expense to their employer, which can't leave it off a report
        renderReportRow({action: CONST.IOU.ACTION.SUBMIT});

        // Then the row stays locked rather than opening an empty list
        await waitFor(() => expect(mockIsInteractive).toBe(false));
    });

    it('opens the list for a tracked expense with no report to pick when a new one can be made on the workspace', async () => {
        // Given a workspace with no report the tracked expense could go on yet
        mockOutstandingReports = [];

        // When the tracked expense is submitted
        renderReportRow({action: CONST.IOU.ACTION.SUBMIT});

        // Then the row opens, since the list offers to make a new report on that workspace
        await waitFor(() => expect(mockIsInteractive).toBe(true));
    });

    it('shows New report while keeping report selection interactive when submitting a tracked expense', async () => {
        // Given open reports that the builder cannot select automatically
        await addNonReimbursableExpense(outstandingReport);
        await addNonReimbursableExpense(otherOutstandingReport);

        // When submitting a tracked expense
        renderReportRow({action: CONST.IOU.ACTION.SUBMIT});

        // Then the default matches the builder while explicit report selection remains available
        await waitFor(() => {
            expect(mockReportName).toBe('iou.newReport');
            expect(mockIsInteractive).toBe(true);
        });
    });

    it('uses the newest open report when the chat has no default', async () => {
        // Given two eligible open reports and a chat without an iouReportID
        await Onyx.merge(`${ONYXKEYS.COLLECTION.REPORT}${CHAT_REPORT_ID}`, {iouReportID: null});
        await waitForBatchedUpdates();

        // When creation falls back to an outstanding report
        renderReportRow();

        // Then the label names the same newest open report the builder will use
        await waitFor(() => {
            expect(mockReportName).toBe(otherOutstandingReport.reportName);
            expect(mockIsInteractive).toBe(true);
        });
    });
});
