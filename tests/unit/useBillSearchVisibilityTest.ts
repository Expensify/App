import {act, renderHook} from '@testing-library/react-native';

import useBillSearchVisibility from '@hooks/useBillSearchVisibility';
import usePermissions from '@hooks/usePermissions';

import notifyBillReportWrites from '@libs/actions/notifyBillReportWrites';
import {buildSearchQueryJSON, getSearchQueryError} from '@libs/SearchQueryUtils';
import {createTypeMenuSections, getSuggestedSearchesVisibility} from '@libs/SearchUIUtils';

import CONST from '@src/CONST';
import ONYXKEYS from '@src/ONYXKEYS';
import type {Policy, Report} from '@src/types/onyx';

import Onyx from 'react-native-onyx';

import createMock from '../utils/createMock';
import waitForBatchedUpdatesWithAct from '../utils/waitForBatchedUpdatesWithAct';

jest.mock('@hooks/usePermissions', () => jest.fn());

const mockUsePermissions = jest.mocked(usePermissions);

const accountID = 123;
const otherAccountID = 456;
const email = 'payer@example.com';
const otherEmail = 'other@example.com';

const policy: Policy = createMock<Policy>({
    id: 'billPolicy',
    name: 'Bills',
    type: CONST.POLICY.TYPE.CORPORATE,
    role: CONST.POLICY.ROLE.ADMIN,
    owner: email,
    ownerAccountID: accountID,
    approver: email,
    reimburser: email,
    reimbursementChoice: CONST.POLICY.REIMBURSEMENT_CHOICES.REIMBURSEMENT_MANUAL,
    approvalMode: CONST.POLICY.APPROVAL_MODE.BASIC,
    outputCurrency: CONST.CURRENCY.USD,
});

const billToApprove: Report = {
    reportID: '100',
    type: CONST.REPORT.TYPE.BILL,
    policyID: policy.id,
    ownerAccountID: accountID,
    managerID: accountID,
    total: -125,
    currency: CONST.CURRENCY.USD,
    stateNum: CONST.REPORT.STATE_NUM.SUBMITTED,
    statusNum: CONST.REPORT.STATUS_NUM.SUBMITTED,
};
const approvedBill: Report = {...billToApprove, reportID: '101', stateNum: CONST.REPORT.STATE_NUM.APPROVED, statusNum: CONST.REPORT.STATUS_NUM.APPROVED};
const expenseReportToApprove: Report = {...billToApprove, reportID: '102', type: CONST.REPORT.TYPE.EXPENSE};

function mockBillPayBeta(isEnabled: boolean) {
    mockUsePermissions.mockReturnValue({
        isBetaEnabled: (beta) => isEnabled && beta === CONST.BETAS.NEW_DOT_BILL_PAY,
        isBetaEnabledOrUnknown: (beta) => isEnabled && beta === CONST.BETAS.NEW_DOT_BILL_PAY,
    });
}

async function setReports(reports: Report[], policyOverride: Policy = policy) {
    const reportCollection: Record<`${typeof ONYXKEYS.COLLECTION.REPORT}${string}`, Report> = {};
    for (const report of reports) {
        reportCollection[`${ONYXKEYS.COLLECTION.REPORT}${report.reportID}`] = report;
    }
    await Onyx.set(ONYXKEYS.SESSION, {accountID, email});
    await Onyx.set(`${ONYXKEYS.COLLECTION.POLICY}${policyOverride.id}`, policyOverride);
    await Onyx.mergeCollection(ONYXKEYS.COLLECTION.REPORT, reportCollection);
    await waitForBatchedUpdatesWithAct();
}

function getTypeMenuSections(hasBills: boolean, policies: Record<string, Policy>, hasBillAwaitingApproval = false, hasStandaloneInvoice = false, hasBillReports?: boolean) {
    return createTypeMenuSections({
        currentUserEmail: email,
        currentUserAccountID: accountID,
        cardFeedsByPolicy: {},
        defaultCardFeed: undefined,
        policies,
        savedSearches: {},
        isOffline: false,
        defaultExpensifyCard: undefined,
        draftTransactionIDs: [],
        isTrackIntentUser: false,
        hasBills,
        hasBillReports,
        hasBillAwaitingApproval,
        hasStandaloneInvoice,
        session: undefined,
    });
}

describe('useBillSearchVisibility', () => {
    beforeAll(() => {
        Onyx.init({keys: ONYXKEYS});
    });

    afterEach(async () => {
        await act(async () => {
            await Onyx.clear();
        });
    });

    it('detects bills and bills awaiting the current user approval', async () => {
        // Given a user with the beta, a submitted bill managed by them, an approved bill, and an expense report
        mockBillPayBeta(true);
        await setReports([billToApprove, approvedBill, expenseReportToApprove]);

        // When the hook reads the reports
        const {result} = renderHook(() => useBillSearchVisibility());
        await waitForBatchedUpdatesWithAct();

        // Then it reports both hasBills and hasBillAwaitingApproval
        expect(result.current).toEqual({hasBills: true, hasBillReports: true, hasBillAwaitingApproval: true, hasStandaloneInvoice: false});
    });

    it('reports hasBillAwaitingApproval as false when no submitted bill awaits the user on an approval enabled policy', async () => {
        // Given a user with the beta and bills that are already approved or managed by someone else
        mockBillPayBeta(true);
        const billForOtherApprover: Report = {...billToApprove, reportID: '103', managerID: otherAccountID};
        await setReports([approvedBill, billForOtherApprover]);

        // When the hook reads the reports
        const {result} = renderHook(() => useBillSearchVisibility());
        await waitForBatchedUpdatesWithAct();

        // Then the user has bills, but none awaiting their approval
        expect(result.current).toEqual({hasBills: true, hasBillReports: true, hasBillAwaitingApproval: false, hasStandaloneInvoice: false});

        // When a bill is managed by the user on a policy with approvals turned off
        await setReports([billToApprove], {...policy, approvalMode: CONST.POLICY.APPROVAL_MODE.OPTIONAL});

        // Then hasBillAwaitingApproval stays false because approvals are turned off
        expect(result.current).toEqual({hasBills: true, hasBillReports: true, hasBillAwaitingApproval: false, hasStandaloneInvoice: false});

        // When a bill is managed by the user on an archived policy or a policy pending deletion
        await setReports([billToApprove], {...policy, archivedDate: '2026-01-01'});
        expect(result.current).toEqual({hasBills: true, hasBillReports: true, hasBillAwaitingApproval: false, hasStandaloneInvoice: false});

        await setReports([billToApprove], {...policy, pendingAction: CONST.RED_BRICK_ROAD_PENDING_ACTION.DELETE});

        // Then hasBillAwaitingApproval stays false because archived and deleted policies block approval
        expect(result.current).toEqual({hasBills: true, hasBillReports: true, hasBillAwaitingApproval: false, hasStandaloneInvoice: false});
    });

    it('reports no bills when the user has none', async () => {
        // Given a user with the beta who has only an expense report
        mockBillPayBeta(true);
        await setReports([expenseReportToApprove]);

        // When the hook reads the reports
        const {result} = renderHook(() => useBillSearchVisibility());
        await waitForBatchedUpdatesWithAct();

        // Then the user has no bills, so Spend hides the Bills section
        expect(result.current).toEqual({hasBills: false, hasBillReports: false, hasBillAwaitingApproval: false, hasStandaloneInvoice: false});
    });

    it('detects standalone received invoices and ignores linked or sent invoices', async () => {
        // Given a user with the beta who has received a standalone invoice and has no bill reports
        mockBillPayBeta(true);
        const standaloneInvoice: Report = {
            reportID: '200',
            type: CONST.REPORT.TYPE.INVOICE,
            ownerAccountID: otherAccountID,
            managerID: accountID,
            isBillPayReport: true,
            total: -500,
            currency: CONST.CURRENCY.USD,
            stateNum: CONST.REPORT.STATE_NUM.SUBMITTED,
            statusNum: CONST.REPORT.STATUS_NUM.SUBMITTED,
        };
        await setReports([standaloneInvoice]);

        // When the hook reads the reports
        const {result} = renderHook(() => useBillSearchVisibility());
        await waitForBatchedUpdatesWithAct();

        // Then it reports hasBills and hasStandaloneInvoice without hasBillReports
        expect(result.current).toEqual({hasBills: true, hasBillReports: false, hasBillAwaitingApproval: false, hasStandaloneInvoice: true});

        // When the user has only a linked invoice or a sent invoice
        const linkedInvoice: Report = {...standaloneInvoice, reportID: '201', isBillPayReport: undefined, isHiddenForBillReceiver: true};
        const sentInvoice: Report = {...standaloneInvoice, reportID: '202', ownerAccountID: accountID, managerID: otherAccountID, isBillPayReport: false};
        await act(async () => {
            await Onyx.set(`${ONYXKEYS.COLLECTION.REPORT}${standaloneInvoice.reportID}`, null);
            await Onyx.mergeCollection(ONYXKEYS.COLLECTION.REPORT, {
                [`${ONYXKEYS.COLLECTION.REPORT}${linkedInvoice.reportID}`]: linkedInvoice,
                [`${ONYXKEYS.COLLECTION.REPORT}${sentInvoice.reportID}`]: sentInvoice,
            });
            await waitForBatchedUpdatesWithAct();
        });

        // Then it reports no bills because neither invoice is a standalone received invoice
        expect(result.current).toEqual({hasBills: false, hasBillReports: false, hasBillAwaitingApproval: false, hasStandaloneInvoice: false});
    });

    it('falls back to the invoice room, receiver policy, and report NVP when isBillPayReport is omitted', async () => {
        // Given a user with the beta who is an admin of a business invoice room receiving an invoice without isBillPayReport
        mockBillPayBeta(true);
        const invoiceRoom: Report = {
            reportID: '210',
            type: CONST.REPORT.TYPE.CHAT,
            chatType: CONST.REPORT.CHAT_TYPE.INVOICE,
            invoiceReceiver: {type: CONST.REPORT.INVOICE_RECEIVER_TYPE.BUSINESS, policyID: policy.id},
        };
        const businessInvoice: Report = {
            reportID: '211',
            type: CONST.REPORT.TYPE.INVOICE,
            parentReportID: invoiceRoom.reportID,
            ownerAccountID: otherAccountID,
            managerID: otherAccountID,
            total: -500,
            currency: CONST.CURRENCY.USD,
            stateNum: CONST.REPORT.STATE_NUM.SUBMITTED,
            statusNum: CONST.REPORT.STATUS_NUM.SUBMITTED,
        };
        await setReports([invoiceRoom, businessInvoice]);

        // When the hook reads the reports
        const {result} = renderHook(() => useBillSearchVisibility());
        await waitForBatchedUpdatesWithAct();

        // Then it detects the standalone invoice through the invoice room receiver policy
        expect(result.current).toEqual({hasBills: true, hasBillReports: false, hasBillAwaitingApproval: false, hasStandaloneInvoice: true});

        // When the invoice report NVP links it to a bill
        await act(async () => {
            await Onyx.set(`${ONYXKEYS.COLLECTION.REPORT_NAME_VALUE_PAIRS}${businessInvoice.reportID}`, {billID: '999'});
            await waitForBatchedUpdatesWithAct();
        });

        // Then the linked invoice no longer counts as a standalone invoice
        expect(result.current).toEqual({hasBills: false, hasBillReports: false, hasBillAwaitingApproval: false, hasStandaloneInvoice: false});
    });

    it('reports no bills without the newDotBillPay beta', async () => {
        // Given a user without the beta who has a submitted bill to approve
        mockBillPayBeta(false);
        await setReports([billToApprove]);

        // When the hook reads the reports
        const {result} = renderHook(() => useBillSearchVisibility());
        await waitForBatchedUpdatesWithAct();

        // Then it reports no bills, because bills stay hidden from users without the beta
        expect(result.current).toEqual({hasBills: false, hasBillReports: false, hasBillAwaitingApproval: false, hasStandaloneInvoice: false});
    });

    it('stays idle on report writes while unfocused and computes once watching starts', async () => {
        // Given a user with the beta, an existing bill, and a menu mounted idle while unfocused
        mockBillPayBeta(true);
        await setReports([billToApprove]);
        let renderCount = 0;
        const {result, rerender} = renderHook(
            ({shouldWatch}: {shouldWatch: boolean}) => {
                renderCount++;
                return useBillSearchVisibility(shouldWatch, true);
            },
            {initialProps: {shouldWatch: false}},
        );
        await waitForBatchedUpdatesWithAct();
        const renderCountAfterMount = renderCount;

        // When unrelated report writes arrive while the screen stays unfocused
        await act(async () => {
            await Onyx.merge(`${ONYXKEYS.COLLECTION.REPORT}${expenseReportToApprove.reportID}`, expenseReportToApprove);
            await waitForBatchedUpdatesWithAct();
        });

        // Then the hook stays at no bills and does not re-render for background report writes
        expect(result.current).toEqual({hasBills: false, hasBillReports: false, hasBillAwaitingApproval: false, hasStandaloneInvoice: false});
        expect(renderCount).toBe(renderCountAfterMount);

        // When the screen gains focus and starts watching
        rerender({shouldWatch: true});
        await waitForBatchedUpdatesWithAct();

        // Then it scans the reports in that render pass and returns the live visibility flags
        expect(result.current).toEqual({hasBills: true, hasBillReports: true, hasBillAwaitingApproval: true, hasStandaloneInvoice: false});
    });

    it('keeps the last bill state and stops re-rendering after going unfocused', async () => {
        // Given a user with the beta and a focused hook that already found a bill
        mockBillPayBeta(true);
        await setReports([billToApprove]);
        let renderCount = 0;
        const {result, rerender} = renderHook(
            ({shouldWatch}: {shouldWatch: boolean}) => {
                renderCount++;
                return useBillSearchVisibility(shouldWatch, true);
            },
            {initialProps: {shouldWatch: true}},
        );
        await waitForBatchedUpdatesWithAct();
        expect(result.current).toEqual({hasBills: true, hasBillReports: true, hasBillAwaitingApproval: true, hasStandaloneInvoice: false});

        // When the screen loses focus and reports change in the background
        rerender({shouldWatch: false});
        await waitForBatchedUpdatesWithAct();
        const renderCountWhenIdle = renderCount;
        await act(async () => {
            await Onyx.set(`${ONYXKEYS.COLLECTION.REPORT}${billToApprove.reportID}`, null);
            await Onyx.merge(`${ONYXKEYS.COLLECTION.REPORT}${expenseReportToApprove.reportID}`, expenseReportToApprove);
            await waitForBatchedUpdatesWithAct();
        });

        // Then the hook keeps the last value and ignores background report writes
        expect(result.current).toEqual({hasBills: true, hasBillReports: true, hasBillAwaitingApproval: true, hasStandaloneInvoice: false});
        expect(renderCount).toBe(renderCountWhenIdle);
    });

    it('computes once on an unfocused mount, freezes, and refreshes when watching starts by default', async () => {
        // Given a user with the beta, an existing bill, and a menu mounted unfocused without opting into staying idle from mount
        mockBillPayBeta(true);
        await setReports([billToApprove]);
        let renderCount = 0;
        const {result, rerender} = renderHook(
            ({shouldWatch}: {shouldWatch: boolean}) => {
                renderCount++;
                return useBillSearchVisibility(shouldWatch);
            },
            {initialProps: {shouldWatch: false}},
        );
        await waitForBatchedUpdatesWithAct();

        // Then the initial unfocused mount computes the current bill visibility once
        expect(result.current).toEqual({hasBills: true, hasBillReports: true, hasBillAwaitingApproval: true, hasStandaloneInvoice: false});

        // When the bill is removed while the screen stays unfocused
        const renderCountWhenFrozen = renderCount;
        await act(async () => {
            await Onyx.set(`${ONYXKEYS.COLLECTION.REPORT}${billToApprove.reportID}`, null);
            await waitForBatchedUpdatesWithAct();
        });

        // Then the hook keeps the frozen value and ignores background report writes
        expect(result.current).toEqual({hasBills: true, hasBillReports: true, hasBillAwaitingApproval: true, hasStandaloneInvoice: false});
        expect(renderCount).toBe(renderCountWhenFrozen);

        // When the screen gains focus and starts watching
        rerender({shouldWatch: true});
        await waitForBatchedUpdatesWithAct();

        // Then it scans the reports again and reflects the removed bill
        expect(result.current).toEqual({hasBills: false, hasBillReports: false, hasBillAwaitingApproval: false, hasStandaloneInvoice: false});
    });

    it('updates a frozen unfocused hook once when a bill write signal arrives and stays frozen for unrelated writes', async () => {
        // Given a beta user with no bills whose menu mounted unfocused and froze at NO_BILLS
        mockBillPayBeta(true);
        await setReports([expenseReportToApprove]);
        let renderCount = 0;
        const {result} = renderHook(() => {
            renderCount++;
            return useBillSearchVisibility(false);
        });
        await waitForBatchedUpdatesWithAct();
        expect(result.current).toEqual({hasBills: false, hasBillReports: false, hasBillAwaitingApproval: false, hasStandaloneInvoice: false});
        const renderCountWhenFrozen = renderCount;

        // When unrelated report updates arrive without a bill write signal
        await act(async () => {
            await Onyx.merge(`${ONYXKEYS.COLLECTION.REPORT}unrelated`, {...expenseReportToApprove, reportID: 'unrelated'});
            notifyBillReportWrites([{key: `${ONYXKEYS.COLLECTION.REPORT}unrelated`, value: {type: CONST.REPORT.TYPE.EXPENSE}}]);
            await waitForBatchedUpdatesWithAct();
        });

        // Then the frozen hook does not re-render or scan reports
        expect(renderCount).toBe(renderCountWhenFrozen);
        expect(result.current.hasBills).toBe(false);

        // When the first bill arrives and notifyBillReportWrites signals the bill report write
        await act(async () => {
            await Onyx.set(`${ONYXKEYS.COLLECTION.REPORT}${billToApprove.reportID}`, billToApprove);
            notifyBillReportWrites([{key: `${ONYXKEYS.COLLECTION.REPORT}${billToApprove.reportID}`, value: billToApprove}]);
            await waitForBatchedUpdatesWithAct();
        });

        // Then the hook scans once, exposes the new bill, and freezes again for subsequent unrelated report writes
        expect(result.current).toEqual({hasBills: true, hasBillReports: true, hasBillAwaitingApproval: true, hasStandaloneInvoice: false});
        const renderCountAfterFirstBill = renderCount;
        await act(async () => {
            await Onyx.merge(`${ONYXKEYS.COLLECTION.REPORT}unrelated2`, {...expenseReportToApprove, reportID: 'unrelated2'});
            await waitForBatchedUpdatesWithAct();
        });
        expect(renderCount).toBe(renderCountAfterFirstBill);
    });

    it('keeps an idle unfocused hook idle even when a bill write signal arrives', async () => {
        // Given a beta user with a hook configured to stay idle while unfocused
        mockBillPayBeta(true);
        await setReports([]);
        let renderCount = 0;
        const {result} = renderHook(() => {
            renderCount++;
            return useBillSearchVisibility(false, true);
        });
        await waitForBatchedUpdatesWithAct();
        const renderCountWhenIdle = renderCount;

        // When a bill report and its write signal arrive while unfocused
        await act(async () => {
            await Onyx.set(`${ONYXKEYS.COLLECTION.REPORT}${billToApprove.reportID}`, billToApprove);
            notifyBillReportWrites([{key: `${ONYXKEYS.COLLECTION.REPORT}${billToApprove.reportID}`, value: billToApprove}]);
            await waitForBatchedUpdatesWithAct();
        });

        // Then the idle hook does not re-render and keeps returning NO_BILLS
        expect(renderCount).toBe(renderCountWhenIdle);
        expect(result.current).toEqual({hasBills: false, hasBillReports: false, hasBillAwaitingApproval: false, hasStandaloneInvoice: false});
    });

    it('shows Bills off Search when a newly received invoice arrives via Pusher with isBillPayReport set to false by the sender', async () => {
        // Given a recipient with the beta and no bills whose FlatNav watcher mounted off Search and froze
        mockBillPayBeta(true);
        await setReports([]);
        const {result} = renderHook(() => useBillSearchVisibility(false));
        await waitForBatchedUpdatesWithAct();
        expect(result.current).toEqual({hasBills: false, hasBillReports: false, hasBillAwaitingApproval: false, hasStandaloneInvoice: false});

        // When SendInvoice pushes the invoice room and invoice report structured for the sender with isBillPayReport false
        const invoiceRoom: Report = {
            reportID: '230',
            type: CONST.REPORT.TYPE.CHAT,
            chatType: CONST.REPORT.CHAT_TYPE.INVOICE,
            invoiceReceiver: {type: CONST.REPORT.INVOICE_RECEIVER_TYPE.INDIVIDUAL, accountID},
        };
        const receivedInvoice: Report = {
            reportID: '231',
            type: CONST.REPORT.TYPE.INVOICE,
            chatReportID: invoiceRoom.reportID,
            parentReportID: invoiceRoom.reportID,
            ownerAccountID: otherAccountID,
            managerID: accountID,
            isBillPayReport: false,
            isHiddenForBillReceiver: false,
            total: -500,
            currency: CONST.CURRENCY.USD,
            stateNum: CONST.REPORT.STATE_NUM.SUBMITTED,
            statusNum: CONST.REPORT.STATUS_NUM.SUBMITTED,
        };
        await act(async () => {
            await Onyx.mergeCollection(ONYXKEYS.COLLECTION.REPORT, {
                [`${ONYXKEYS.COLLECTION.REPORT}${invoiceRoom.reportID}`]: invoiceRoom,
                [`${ONYXKEYS.COLLECTION.REPORT}${receivedInvoice.reportID}`]: receivedInvoice,
            });
            notifyBillReportWrites([
                {key: `${ONYXKEYS.COLLECTION.REPORT}${invoiceRoom.reportID}`, value: invoiceRoom},
                {key: `${ONYXKEYS.COLLECTION.REPORT}${receivedInvoice.reportID}`, value: receivedInvoice},
            ]);
            await waitForBatchedUpdatesWithAct();
        });

        // Then Bills becomes visible without opening the invoice room
        expect(result.current).toEqual({hasBills: true, hasBillReports: false, hasBillAwaitingApproval: false, hasStandaloneInvoice: true});

        // When the invoice is linked to a bill or replaced by a sent invoice with isBillPayReport false
        const sentRoom: Report = {
            ...invoiceRoom,
            reportID: '232',
            invoiceReceiver: {type: CONST.REPORT.INVOICE_RECEIVER_TYPE.INDIVIDUAL, accountID: otherAccountID},
        };
        const sentInvoice: Report = {
            ...receivedInvoice,
            reportID: '233',
            chatReportID: sentRoom.reportID,
            parentReportID: sentRoom.reportID,
            ownerAccountID: accountID,
            managerID: otherAccountID,
            isBillPayReport: false,
        };
        await act(async () => {
            await Onyx.set(`${ONYXKEYS.COLLECTION.REPORT_NAME_VALUE_PAIRS}${receivedInvoice.reportID}`, {billID: '999'});
            await Onyx.mergeCollection(ONYXKEYS.COLLECTION.REPORT, {
                [`${ONYXKEYS.COLLECTION.REPORT}${sentRoom.reportID}`]: sentRoom,
                [`${ONYXKEYS.COLLECTION.REPORT}${sentInvoice.reportID}`]: sentInvoice,
            });
            notifyBillReportWrites([{key: `${ONYXKEYS.COLLECTION.REPORT}${sentInvoice.reportID}`, value: sentInvoice}]);
            await waitForBatchedUpdatesWithAct();
        });

        // Then Bills stays hidden because neither the linked invoice nor the sent invoice is a standalone received invoice
        expect(result.current).toEqual({hasBills: false, hasBillReports: false, hasBillAwaitingApproval: false, hasStandaloneInvoice: false});
    });
});

describe('Spend > Bills', () => {
    it('lists Bills, Needs approval and Ready to pay for an approver and payer with bills', () => {
        // Given a user with bills who approves and pays for a policy with approvals and payments turned on
        // When the Spend menu builds its sections
        const billsSection = getTypeMenuSections(true, {[`${ONYXKEYS.COLLECTION.POLICY}${policy.id}`]: policy}).find((section) => section.translationPath === 'workspace.common.bills');

        // Then the Bills section lists all three bill searches
        expect(billsSection?.menuItems.map((item) => item.key)).toEqual([CONST.SEARCH.SEARCH_KEYS.BILLS, CONST.SEARCH.SEARCH_KEYS.BILLS_APPROVE, CONST.SEARCH.SEARCH_KEYS.BILLS_PAY]);
    });

    it('lists Ready to pay for a policy admin who is not the designated reimburser', () => {
        // Given a policy admin with bills on a policy whose designated reimburser is another member
        const policyWithOtherReimburser: Policy = {...policy, reimburser: otherEmail};

        // When the Spend menu builds its sections
        const billsSection = getTypeMenuSections(true, {[`${ONYXKEYS.COLLECTION.POLICY}${policy.id}`]: policyWithOtherReimburser}).find(
            (section) => section.translationPath === 'workspace.common.bills',
        );

        // Then Ready to pay still shows because policy admins can pay bills when payments are turned on
        expect(billsSection?.menuItems.map((item) => item.key)).toEqual([CONST.SEARCH.SEARCH_KEYS.BILLS, CONST.SEARCH.SEARCH_KEYS.BILLS_APPROVE, CONST.SEARCH.SEARCH_KEYS.BILLS_PAY]);
    });

    it('lists Ready to pay without Needs approval for a payments admin who cannot approve bills', () => {
        // Given a payments admin with bills who is neither the policy approver nor the designated reimburser and has no bill awaiting approval
        const paymentsAdminPolicy: Policy = {...policy, role: CONST.POLICY.ROLE.PAYMENTS_ADMIN, approver: otherEmail, reimburser: otherEmail};

        // When the Spend menu builds its sections
        const billsSection = getTypeMenuSections(true, {[`${ONYXKEYS.COLLECTION.POLICY}${policy.id}`]: paymentsAdminPolicy}).find(
            (section) => section.translationPath === 'workspace.common.bills',
        );

        // Then Ready to pay shows because payments admins can pay bills, and Needs approval stays hidden
        expect(billsSection?.menuItems.map((item) => item.key)).toEqual([CONST.SEARCH.SEARCH_KEYS.BILLS, CONST.SEARCH.SEARCH_KEYS.BILLS_PAY]);
    });

    it('lists Needs approval when a bill awaits the user outside the policy approval workflow', () => {
        // Given a user who is not in the policy approval workflow but has a submitted bill awaiting their approval
        const nonApproverPolicy: Policy = {...policy, role: CONST.POLICY.ROLE.USER, approver: otherEmail, reimburser: otherEmail};

        // When the Spend menu builds its sections with hasBillAwaitingApproval set to true
        const billsSection = getTypeMenuSections(true, {[`${ONYXKEYS.COLLECTION.POLICY}${policy.id}`]: nonApproverPolicy}, true).find(
            (section) => section.translationPath === 'workspace.common.bills',
        );

        // Then Needs approval shows so the user can approve the bill assigned to them
        expect(billsSection?.menuItems.map((item) => item.key)).toEqual([CONST.SEARCH.SEARCH_KEYS.BILLS, CONST.SEARCH.SEARCH_KEYS.BILLS_APPROVE]);
    });

    it('leaves out Needs approval when approvals are turned off on the policy', () => {
        // Given a user with bills on a policy whose approval mode is optional
        const policyWithoutApprovals: Policy = {...policy, approvalMode: CONST.POLICY.APPROVAL_MODE.OPTIONAL};

        // When the Spend menu builds its sections
        const billsSection = getTypeMenuSections(true, {[`${ONYXKEYS.COLLECTION.POLICY}${policy.id}`]: policyWithoutApprovals}).find(
            (section) => section.translationPath === 'workspace.common.bills',
        );

        // Then Needs approval is hidden because bills on that policy cannot be approved
        expect(billsSection?.menuItems.map((item) => item.key)).toEqual([CONST.SEARCH.SEARCH_KEYS.BILLS, CONST.SEARCH.SEARCH_KEYS.BILLS_PAY]);
    });

    it('leaves out Ready to pay for a regular member who is not the designated reimburser', () => {
        // Given a regular policy member with bills on a policy whose designated reimburser is another member
        const memberPolicy: Policy = {...policy, role: CONST.POLICY.ROLE.USER, reimburser: otherEmail};

        // When the Spend menu builds its sections
        const billsSection = getTypeMenuSections(true, {[`${ONYXKEYS.COLLECTION.POLICY}${policy.id}`]: memberPolicy}).find((section) => section.translationPath === 'workspace.common.bills');

        // Then Ready to pay is hidden because the member cannot pay bills on that policy
        expect(billsSection?.menuItems.map((item) => item.key)).toEqual([CONST.SEARCH.SEARCH_KEYS.BILLS, CONST.SEARCH.SEARCH_KEYS.BILLS_APPROVE]);
    });

    it('leaves out Ready to pay when the user is only an admin on a personal policy', () => {
        // Given a user with bills whose only policy is a personal policy
        const personalPolicy: Policy = {...policy, id: 'personalPolicy', type: CONST.POLICY.TYPE.PERSONAL, reimbursementChoice: undefined};

        // When the Spend menu builds its sections
        const billsSection = getTypeMenuSections(true, {[`${ONYXKEYS.COLLECTION.POLICY}${personalPolicy.id}`]: personalPolicy}).find(
            (section) => section.translationPath === 'workspace.common.bills',
        );

        // Then Ready to pay is hidden because personal policies are not paid group policies
        expect(billsSection?.menuItems.map((item) => item.key)).toEqual([CONST.SEARCH.SEARCH_KEYS.BILLS]);
    });

    it('leaves out Ready to pay when payments are turned off', () => {
        // Given a user with bills on a policy with payments turned off
        const policyWithoutPayments = {...policy, reimbursementChoice: CONST.POLICY.REIMBURSEMENT_CHOICES.REIMBURSEMENT_NO};

        // When the Spend menu builds its sections
        const billsSection = getTypeMenuSections(true, {[`${ONYXKEYS.COLLECTION.POLICY}${policy.id}`]: policyWithoutPayments}).find(
            (section) => section.translationPath === 'workspace.common.bills',
        );

        // Then the Bills section has no Ready to pay because payments are turned off on the policy
        expect(billsSection?.menuItems.map((item) => item.key)).toEqual([CONST.SEARCH.SEARCH_KEYS.BILLS, CONST.SEARCH.SEARCH_KEYS.BILLS_APPROVE]);
    });

    it('hides the Bills section from a user without bills', () => {
        // Given a payer who has no bills
        // When the Spend menu builds its sections
        const sections = getTypeMenuSections(false, {[`${ONYXKEYS.COLLECTION.POLICY}${policy.id}`]: policy});

        // Then there is no Bills section
        expect(sections.some((section) => section.translationPath === 'workspace.common.bills')).toBe(false);
    });

    it('uses hasBills in getSuggestedSearchesVisibility as the source of truth for bill keys', () => {
        // Given a policy admin who approves and pays bills
        const policies = {[`${ONYXKEYS.COLLECTION.POLICY}${policy.id}`]: policy};

        // When suggested search visibility is computed with and without bills
        const withBills = getSuggestedSearchesVisibility(email, {}, policies, undefined, false, false, undefined, false, false, {hasBills: true, hasBillAwaitingApproval: false}).visibility;
        const withoutBills = getSuggestedSearchesVisibility(email, {}, policies, undefined, false, false, undefined, false, false, {
            hasBills: false,
            hasBillAwaitingApproval: true,
        }).visibility;

        // Then bill keys are visible only when hasBills is true
        expect(withBills[CONST.SEARCH.SEARCH_KEYS.BILLS]).toBe(true);
        expect(withBills[CONST.SEARCH.SEARCH_KEYS.BILLS_APPROVE]).toBe(true);
        expect(withBills[CONST.SEARCH.SEARCH_KEYS.BILLS_PAY]).toBe(true);
        expect(withoutBills[CONST.SEARCH.SEARCH_KEYS.BILLS]).toBe(false);
        expect(withoutBills[CONST.SEARCH.SEARCH_KEYS.BILLS_APPROVE]).toBe(false);
        expect(withoutBills[CONST.SEARCH.SEARCH_KEYS.BILLS_PAY]).toBe(false);
    });

    it('evaluates Bills Needs approval independently when an expense report awaits approval', () => {
        // Given a user with bills, an expense report awaiting their approval, and no bill awaiting approval
        const approverPolicies = {[`${ONYXKEYS.COLLECTION.POLICY}${policy.id}`]: policy};
        const nonApproverPolicies = {
            [`${ONYXKEYS.COLLECTION.POLICY}${policy.id}`]: {...policy, role: CONST.POLICY.ROLE.USER, approver: otherEmail, reimburser: otherEmail},
        };

        // When suggested search visibility runs with hasReportAwaitingApproval set to true
        const approverVisibility = getSuggestedSearchesVisibility(email, {}, approverPolicies, undefined, true, false, undefined, false, false, {
            hasBills: true,
            hasBillAwaitingApproval: false,
        }).visibility;
        const nonApproverVisibility = getSuggestedSearchesVisibility(email, {}, nonApproverPolicies, undefined, true, false, undefined, false, false, {
            hasBills: true,
            hasBillAwaitingApproval: false,
        }).visibility;

        // Then workflow approvers still see Bills Needs approval, and non-approvers only see expense Approve
        expect(approverVisibility[CONST.SEARCH.SEARCH_KEYS.BILLS_APPROVE]).toBe(true);
        expect(nonApproverVisibility[CONST.SEARCH.SEARCH_KEYS.APPROVE]).toBe(true);
        expect(nonApproverVisibility[CONST.SEARCH.SEARCH_KEYS.BILLS_APPROVE]).toBe(false);
    });

    it('produces valid search queries for every Bills menu item and rejects unsupported bill filters', () => {
        // Given a payer and approver with bills so all three Bills menu items show
        const billsSection = getTypeMenuSections(true, {[`${ONYXKEYS.COLLECTION.POLICY}${policy.id}`]: policy}).find((section) => section.translationPath === 'workspace.common.bills');
        const invalidBillQuery = buildSearchQueryJSON('type:bill merchant:Vendor');

        // When the client validates each Bills menu query and a bill query with an expense-only filter
        const menuQueryErrors = billsSection?.menuItems.map((item) => (item.searchQueryJSON ? getSearchQueryError(item.searchQueryJSON) : 'missing'));

        // Then every Bills menu item validates cleanly while unsupported filters still fail client validation
        expect(menuQueryErrors).toEqual([undefined, undefined, undefined]);
        expect(invalidBillQuery ? getSearchQueryError(invalidBillQuery) : undefined).toBe('search.searchResults.unsupportedFilterForType');
    });

    it('lists Bills and Ready to pay without Needs approval for a user who only received a standalone invoice', () => {
        // Given a user with a standalone received invoice and no bill reports, even without paid policy payment permissions
        const policyWithoutPayments: Policy = {...policy, reimbursementChoice: CONST.POLICY.REIMBURSEMENT_CHOICES.REIMBURSEMENT_NO};

        // When the Spend menu builds its sections with only hasStandaloneInvoice set
        const billsSectionWithoutPolicy = getTypeMenuSections(true, {}, false, true, false).find((section) => section.translationPath === 'workspace.common.bills');
        const billsSectionWithPolicy = getTypeMenuSections(true, {[`${ONYXKEYS.COLLECTION.POLICY}${policy.id}`]: policyWithoutPayments}, false, true, false).find(
            (section) => section.translationPath === 'workspace.common.bills',
        );

        // Then Bills and Ready to pay show and Needs approval stays hidden because standalone invoices do not go through bill approval
        expect(billsSectionWithoutPolicy?.menuItems.map((item) => item.key)).toEqual([CONST.SEARCH.SEARCH_KEYS.BILLS, CONST.SEARCH.SEARCH_KEYS.BILLS_PAY]);
        expect(billsSectionWithPolicy?.menuItems.map((item) => item.key)).toEqual([CONST.SEARCH.SEARCH_KEYS.BILLS, CONST.SEARCH.SEARCH_KEYS.BILLS_PAY]);
    });
});
