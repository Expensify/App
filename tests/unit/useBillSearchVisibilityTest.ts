import {act, renderHook} from '@testing-library/react-native';

import useBillSearchVisibility from '@hooks/useBillSearchVisibility';
import usePermissions from '@hooks/usePermissions';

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

function getTypeMenuSections(hasBills: boolean, policies: Record<string, Policy>, hasBillAwaitingApproval = false) {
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
        hasBillAwaitingApproval,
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
        expect(result.current).toEqual({hasBills: true, hasBillAwaitingApproval: true});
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
        expect(result.current).toEqual({hasBills: true, hasBillAwaitingApproval: false});

        // When a bill is managed by the user on a policy with approvals turned off
        await setReports([billToApprove], {...policy, approvalMode: CONST.POLICY.APPROVAL_MODE.OPTIONAL});

        // Then hasBillAwaitingApproval stays false because approvals are turned off
        expect(result.current).toEqual({hasBills: true, hasBillAwaitingApproval: false});

        // When a bill is managed by the user on an archived policy or a policy pending deletion
        await setReports([billToApprove], {...policy, archivedDate: '2026-01-01'});
        expect(result.current).toEqual({hasBills: true, hasBillAwaitingApproval: false});

        await setReports([billToApprove], {...policy, pendingAction: CONST.RED_BRICK_ROAD_PENDING_ACTION.DELETE});

        // Then hasBillAwaitingApproval stays false because archived and deleted policies block approval
        expect(result.current).toEqual({hasBills: true, hasBillAwaitingApproval: false});
    });

    it('reports no bills when the user has none', async () => {
        // Given a user with the beta who has only an expense report
        mockBillPayBeta(true);
        await setReports([expenseReportToApprove]);

        // When the hook reads the reports
        const {result} = renderHook(() => useBillSearchVisibility());
        await waitForBatchedUpdatesWithAct();

        // Then the user has no bills, so Spend hides the Bills section
        expect(result.current).toEqual({hasBills: false, hasBillAwaitingApproval: false});
    });

    it('reports no bills without the newDotBillPay beta', async () => {
        // Given a user without the beta who has a submitted bill to approve
        mockBillPayBeta(false);
        await setReports([billToApprove]);

        // When the hook reads the reports
        const {result} = renderHook(() => useBillSearchVisibility());
        await waitForBatchedUpdatesWithAct();

        // Then it reports no bills, because bills stay hidden from users without the beta
        expect(result.current).toEqual({hasBills: false, hasBillAwaitingApproval: false});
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
        expect(result.current).toEqual({hasBills: false, hasBillAwaitingApproval: false});
        expect(renderCount).toBe(renderCountAfterMount);

        // When the screen gains focus and starts watching
        rerender({shouldWatch: true});
        await waitForBatchedUpdatesWithAct();

        // Then it scans the reports in that render pass and returns the live visibility flags
        expect(result.current).toEqual({hasBills: true, hasBillAwaitingApproval: true});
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
        expect(result.current).toEqual({hasBills: true, hasBillAwaitingApproval: true});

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
        expect(result.current).toEqual({hasBills: true, hasBillAwaitingApproval: true});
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
        expect(result.current).toEqual({hasBills: true, hasBillAwaitingApproval: true});

        // When the bill is removed while the screen stays unfocused
        const renderCountWhenFrozen = renderCount;
        await act(async () => {
            await Onyx.set(`${ONYXKEYS.COLLECTION.REPORT}${billToApprove.reportID}`, null);
            await waitForBatchedUpdatesWithAct();
        });

        // Then the hook keeps the frozen value and ignores background report writes
        expect(result.current).toEqual({hasBills: true, hasBillAwaitingApproval: true});
        expect(renderCount).toBe(renderCountWhenFrozen);

        // When the screen gains focus and starts watching
        rerender({shouldWatch: true});
        await waitForBatchedUpdatesWithAct();

        // Then it scans the reports again and reflects the removed bill
        expect(result.current).toEqual({hasBills: false, hasBillAwaitingApproval: false});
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
});
