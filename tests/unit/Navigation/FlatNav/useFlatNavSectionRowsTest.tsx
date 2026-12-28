import {act, renderHook} from '@testing-library/react-native';

import OnyxListItemProvider from '@components/OnyxListItemProvider';

import {apply as applyOnyxUpdates} from '@libs/actions/OnyxUpdates';
import FLAT_NAV from '@libs/Navigation/FlatNav/FLAT_NAV';
import useFlatNavSectionRows from '@libs/Navigation/FlatNav/useFlatNavSectionRows';
import Pusher from '@libs/Pusher';
import PusherUtils from '@libs/PusherUtils';
import type {SearchKey} from '@libs/SearchKeyUtils';

import CONST from '@src/CONST';
import ONYXKEYS from '@src/ONYXKEYS';
import type {OnyxKey} from '@src/ONYXKEYS';
import type {OnyxUpdatesFromServer, Policy, Report, Transaction} from '@src/types/onyx';

import Onyx from 'react-native-onyx';

import createRandomPolicy from '../../../utils/collections/policies';
import {createRandomReport} from '../../../utils/collections/reports';
import createRandomTransaction from '../../../utils/collections/transaction';
import waitForBatchedUpdates from '../../../utils/waitForBatchedUpdates';
import waitForBatchedUpdatesWithAct from '../../../utils/waitForBatchedUpdatesWithAct';

jest.mock('@hooks/useNetwork', () => () => ({isOffline: false}));

const {SEARCH_KEYS} = CONST.SEARCH;
const CURRENT_USER_ACCOUNT_ID = 1;
const CURRENT_USER_EMAIL = 'tester@mail.com';
const OTHER_APPROVER_EMAIL = 'approver@mail.com';
const SUBMITTER_ACCOUNT_ID = 2;
const POLICY_ID = 'policy123';
const AWAITING_REPORT_ID = 'awaiting';
const HELD_REPORT_ID = 'held';

// The workspace has approvals on. Its approver decides whether the workflow alone lists "Needs approval" for the user.
const createPolicy = (approver: string): Policy => ({
    ...createRandomPolicy(1, CONST.POLICY.TYPE.TEAM),
    id: POLICY_ID,
    role: CONST.POLICY.ROLE.USER,
    owner: OTHER_APPROVER_EMAIL,
    approvalMode: CONST.POLICY.APPROVAL_MODE.BASIC,
    approver,
    employeeList: {},
});

// A submitted report whose manager is the current user, which is how a manually assigned approver gets one.
const createReportAwaitingCurrentUser = (): Report => ({
    ...createRandomReport(1),
    reportID: AWAITING_REPORT_ID,
    chatReportID: `chat_${AWAITING_REPORT_ID}`,
    policyID: POLICY_ID,
    type: CONST.REPORT.TYPE.EXPENSE,
    stateNum: CONST.REPORT.STATE_NUM.SUBMITTED,
    statusNum: CONST.REPORT.STATUS_NUM.SUBMITTED,
    ownerAccountID: SUBMITTER_ACCOUNT_ID,
    managerID: CURRENT_USER_ACCOUNT_ID,
});

// A posted transaction, since a scanning or pending one would keep the report out of the approvals.
const createPostedTransaction = (): Transaction => ({
    ...createRandomTransaction(1),
    transactionID: 'transaction1',
    reportID: AWAITING_REPORT_ID,
    status: CONST.TRANSACTION.STATUS.POSTED,
    receipt: {},
    comment: {},
});

async function seed({approver, rememberedReportsSearchKey}: {approver: string; rememberedReportsSearchKey: SearchKey}) {
    await Onyx.set(ONYXKEYS.SESSION, {email: CURRENT_USER_EMAIL, accountID: CURRENT_USER_ACCOUNT_ID});
    // The approval rules are loaded once the app has started, so a later write is a change and not a first load.
    await Onyx.set(ONYXKEYS.DERIVED.RAM_ONLY_APPROVAL_RULES_BY_POLICY_ID, {});
    await Onyx.set(`${ONYXKEYS.COLLECTION.POLICY}${POLICY_ID}`, createPolicy(approver));
    await Onyx.set(`${ONYXKEYS.COLLECTION.REPORT}${AWAITING_REPORT_ID}`, createReportAwaitingCurrentUser());
    await Onyx.set(`${ONYXKEYS.COLLECTION.TRANSACTION}transaction1`, createPostedTransaction());
    await Onyx.set(ONYXKEYS.FLAT_NAV_LAST_SEARCH_KEY_BY_SECTION, {[FLAT_NAV.SECTION.REPORTS]: rememberedReportsSearchKey});
    await waitForBatchedUpdates();
}

// Renders the rows the way a consumer on another tab does, and counts the renders to prove which writes reach them.
async function renderRowsOffSearch() {
    let renderCount = 0;
    const hook = renderHook(() => {
        renderCount++;
        return useFlatNavSectionRows(false);
    });
    await waitForBatchedUpdatesWithAct();
    return {
        getRenderCount: () => renderCount,
        getReportsItemKeys: () => hook.result.current.find((section) => section.id === FLAT_NAV.SECTION.REPORTS)?.items.map((item) => item.key),
        getExpensesItemKeys: () => hook.result.current.find((section) => section.id === FLAT_NAV.SECTION.EXPENSES)?.items.map((item) => item.key),
    };
}

// A held expense on a report the current user submitted, which is what lists Held.
async function seedOwnHeldExpense(rememberedExpensesSearchKey: SearchKey) {
    await Onyx.set(ONYXKEYS.SESSION, {email: CURRENT_USER_EMAIL, accountID: CURRENT_USER_ACCOUNT_ID});
    await Onyx.set(ONYXKEYS.HAS_LOADED_APP, true);
    await Onyx.set(`${ONYXKEYS.COLLECTION.REPORT}${HELD_REPORT_ID}`, {
        ...createRandomReport(2),
        reportID: HELD_REPORT_ID,
        type: CONST.REPORT.TYPE.EXPENSE,
        ownerAccountID: CURRENT_USER_ACCOUNT_ID,
    });
    await Onyx.set(`${ONYXKEYS.COLLECTION.TRANSACTION}heldTransaction`, {
        ...createRandomTransaction(2),
        transactionID: 'heldTransaction',
        reportID: HELD_REPORT_ID,
        comment: {hold: 'holdReportActionID'},
    });
    await Onyx.set(ONYXKEYS.FLAT_NAV_LAST_SEARCH_KEY_BY_SECTION, {[FLAT_NAV.SECTION.EXPENSES]: rememberedExpensesSearchKey});
    await waitForBatchedUpdates();
}

async function writeUnrelatedReports(count: number) {
    for (let index = 0; index < count; index++) {
        const reportID = `unrelated${index}`;
        // Each write is flushed alone, the way separate server updates reach the rows.
        // eslint-disable-next-line no-await-in-loop
        await act(async () => {
            await Onyx.merge(`${ONYXKEYS.COLLECTION.REPORT}${reportID}`, {...createRandomReport(index + 10), reportID});
            await waitForBatchedUpdates();
        });
    }
}

describe('useFlatNavSectionRows', () => {
    beforeAll(() => {
        Onyx.init({keys: ONYXKEYS});
    });

    beforeEach(async () => {
        await Onyx.clear();
        await waitForBatchedUpdates();
    });

    it('should not re-render on report writes while Reports remembers Needs approval for a workflow approver', async () => {
        // Given a user who approves in the workspace approval workflow and last had Needs approval open in Reports
        await seed({approver: CURRENT_USER_EMAIL, rememberedReportsSearchKey: SEARCH_KEYS.APPROVE});
        const {getRenderCount, getReportsItemKeys} = await renderRowsOffSearch();
        const renderCountAfterMount = getRenderCount();

        // When reports are written while another tab is on screen
        await writeUnrelatedReports(20);

        // Then the rows did not re-render, because the workflow lists Needs approval without watching the reports
        expect(getRenderCount()).toBe(renderCountAfterMount);
        expect(getReportsItemKeys()).toContain(SEARCH_KEYS.APPROVE);
    });

    it('should list Needs approval off Search for a manually assigned approver who last had it open', async () => {
        // Given a user outside the approval workflow with a report awaiting their approval, who last had Needs approval
        // open in Reports
        await seed({approver: OTHER_APPROVER_EMAIL, rememberedReportsSearchKey: SEARCH_KEYS.APPROVE});

        // When the rows mount while another tab is on screen, as they do after a reload
        const {getReportsItemKeys} = await renderRowsOffSearch();

        // Then Reports lists Needs approval, so its row opens it instead of falling back to all reports
        expect(getReportsItemKeys()).toContain(SEARCH_KEYS.APPROVE);
    });

    it('should stay idle off Search for a manually assigned approver who last had another search open', async () => {
        // Given a user outside the approval workflow with a report awaiting their approval, who last had all reports
        // open in Reports
        await seed({approver: OTHER_APPROVER_EMAIL, rememberedReportsSearchKey: SEARCH_KEYS.REPORTS});
        const {getRenderCount, getReportsItemKeys} = await renderRowsOffSearch();
        const renderCountAfterMount = getRenderCount();

        // When reports are written while another tab is on screen
        await writeUnrelatedReports(5);

        // Then the rows did not re-render and Needs approval is not listed, since no row depends on it
        expect(getRenderCount()).toBe(renderCountAfterMount);
        expect(getReportsItemKeys()).not.toContain(SEARCH_KEYS.APPROVE);
    });

    it('should drop Needs approval off Search once the last report awaiting a manually assigned approver is approved', async () => {
        // Given a manually assigned approver whose Reports section lists the remembered Needs approval off Search
        await seed({approver: OTHER_APPROVER_EMAIL, rememberedReportsSearchKey: SEARCH_KEYS.APPROVE});
        const {getReportsItemKeys} = await renderRowsOffSearch();
        expect(getReportsItemKeys()).toContain(SEARCH_KEYS.APPROVE);

        // When their only report awaiting approval is approved
        await act(async () => {
            await Onyx.merge(`${ONYXKEYS.COLLECTION.REPORT}${AWAITING_REPORT_ID}`, {stateNum: CONST.REPORT.STATE_NUM.APPROVED, statusNum: CONST.REPORT.STATUS_NUM.APPROVED});
            await waitForBatchedUpdates();
        });

        // Then Reports no longer lists Needs approval, so its row falls back to all reports
        expect(getReportsItemKeys()).not.toContain(SEARCH_KEYS.APPROVE);
    });

    it('should list Held off Search for a user who last had it open in Expenses', async () => {
        // Given a user with a held expense who last had Held open in Expenses
        await seedOwnHeldExpense(SEARCH_KEYS.HELD);

        // When the rows mount while another tab is on screen, as they do after a reload
        const {getExpensesItemKeys} = await renderRowsOffSearch();

        // Then Expenses lists Held, so its row opens it instead of falling back to all expenses
        expect(getExpensesItemKeys()).toContain(SEARCH_KEYS.HELD);
    });

    it('should not watch for Held off Search while Expenses remembers another search', async () => {
        // Given a user with a held expense who last had all expenses open in Expenses
        await seedOwnHeldExpense(SEARCH_KEYS.EXPENSES);

        // When the rows mount while another tab is on screen
        const {getExpensesItemKeys} = await renderRowsOffSearch();

        // Then Held is not listed, since no row depends on it and watching every transaction write would cost renders
        expect(getExpensesItemKeys()).not.toContain(SEARCH_KEYS.HELD);
    });

    it('should not re-render on a draft transaction write while Reports remembers Needs approval', async () => {
        // Given a manually assigned approver whose approvals are watched off Search
        await seed({approver: OTHER_APPROVER_EMAIL, rememberedReportsSearchKey: SEARCH_KEYS.APPROVE});
        const {getRenderCount} = await renderRowsOffSearch();
        const renderCountAfterMount = getRenderCount();

        // When a draft transaction is created, as starting a Create expense flow does
        await act(async () => {
            await Onyx.merge(`${ONYXKEYS.COLLECTION.TRANSACTION_DRAFT}${CONST.IOU.OPTIMISTIC_TRANSACTION_ID}`, {transactionID: CONST.IOU.OPTIMISTIC_TRANSACTION_ID, amount: 100});
            await waitForBatchedUpdates();
        });

        // Then the rows did not re-render, because the draft IDs only serve a button of the focused Search page
        expect(getRenderCount()).toBe(renderCountAfterMount);
    });

    it('should show Bills off Search when the user has the newDotBillPay beta and a bill, and hide it without the beta', async () => {
        // Given a user with the newDotBillPay beta, a bill report, and a paid policy with approvals and payments enabled
        await seed({approver: CURRENT_USER_EMAIL, rememberedReportsSearchKey: SEARCH_KEYS.REPORTS});
        const billReport: Report = {
            ...createRandomReport(20),
            reportID: 'bill1',
            policyID: POLICY_ID,
            type: CONST.REPORT.TYPE.BILL,
            stateNum: CONST.REPORT.STATE_NUM.SUBMITTED,
            statusNum: CONST.REPORT.STATUS_NUM.SUBMITTED,
            ownerAccountID: SUBMITTER_ACCOUNT_ID,
            managerID: CURRENT_USER_ACCOUNT_ID,
        };
        await Onyx.set(ONYXKEYS.BETAS, [CONST.BETAS.NEW_DOT_BILL_PAY]);
        await Onyx.merge(`${ONYXKEYS.COLLECTION.POLICY}${POLICY_ID}`, {
            type: CONST.POLICY.TYPE.CORPORATE,
            role: CONST.POLICY.ROLE.ADMIN,
            reimburser: CURRENT_USER_EMAIL,
            reimbursementChoice: CONST.POLICY.REIMBURSEMENT_CHOICES.REIMBURSEMENT_MANUAL,
        });
        await Onyx.set(`${ONYXKEYS.COLLECTION.REPORT}${billReport.reportID}`, billReport);
        await waitForBatchedUpdates();

        // When the rows mount off Search
        const hook = renderHook(() => useFlatNavSectionRows(false), {wrapper: OnyxListItemProvider});
        await waitForBatchedUpdatesWithAct();

        // Then the Bills section appears with Bills as its row item and Needs approval and Ready to pay in its subnav
        const billsSection = hook.result.current.find((section) => section.id === FLAT_NAV.SECTION.BILLS);
        expect(billsSection?.rowItem?.key).toBe(SEARCH_KEYS.BILLS);
        expect(billsSection?.items.map((item) => item.key)).toEqual([SEARCH_KEYS.BILLS_APPROVE, SEARCH_KEYS.BILLS_PAY]);

        // When the newDotBillPay beta is removed
        await act(async () => {
            await Onyx.set(ONYXKEYS.BETAS, []);
            await waitForBatchedUpdates();
        });

        // Then the Bills section is hidden
        expect(hook.result.current.some((section) => section.id === FLAT_NAV.SECTION.BILLS)).toBe(false);
    });

    it('should show Bills and Ready to pay off Search for a user with the newDotBillPay beta and only a standalone received invoice', async () => {
        // Given a user with the newDotBillPay beta, no bill reports, no policy payments enabled, and one standalone received invoice
        await seed({approver: CURRENT_USER_EMAIL, rememberedReportsSearchKey: SEARCH_KEYS.REPORTS});
        const standaloneInvoice: Report = {
            ...createRandomReport(21),
            reportID: 'standaloneInvoice1',
            type: CONST.REPORT.TYPE.INVOICE,
            stateNum: CONST.REPORT.STATE_NUM.SUBMITTED,
            statusNum: CONST.REPORT.STATUS_NUM.SUBMITTED,
            ownerAccountID: SUBMITTER_ACCOUNT_ID,
            managerID: CURRENT_USER_ACCOUNT_ID,
            isBillPayReport: true,
            total: -1500,
        };
        await Onyx.set(ONYXKEYS.BETAS, [CONST.BETAS.NEW_DOT_BILL_PAY]);
        await Onyx.set(`${ONYXKEYS.COLLECTION.REPORT}${standaloneInvoice.reportID}`, standaloneInvoice);
        await waitForBatchedUpdates();

        // When the rows mount off Search
        const hook = renderHook(() => useFlatNavSectionRows(false), {wrapper: OnyxListItemProvider});
        await waitForBatchedUpdatesWithAct();

        // Then the Bills section appears with Bills as its row item and Ready to pay in its subnav
        const billsSection = hook.result.current.find((section) => section.id === FLAT_NAV.SECTION.BILLS);
        expect(billsSection?.rowItem?.key).toBe(SEARCH_KEYS.BILLS);
        expect(billsSection?.items.map((item) => item.key)).toEqual([SEARCH_KEYS.BILLS_PAY]);

        // When the newDotBillPay beta is removed
        await act(async () => {
            await Onyx.set(ONYXKEYS.BETAS, []);
            await waitForBatchedUpdates();
        });

        // Then the Bills section is hidden
        expect(hook.result.current.some((section) => section.id === FLAT_NAV.SECTION.BILLS)).toBe(false);
    });

    it('should freeze Bills visibility off Search after mount and ignore subsequent bill report writes', async () => {
        // Given a user with the newDotBillPay beta and a bill report while Search is unfocused and initial app load is done
        await seed({approver: CURRENT_USER_EMAIL, rememberedReportsSearchKey: SEARCH_KEYS.REPORTS});
        await Onyx.set(ONYXKEYS.BETAS, [CONST.BETAS.NEW_DOT_BILL_PAY]);
        await Onyx.set(`${ONYXKEYS.COLLECTION.REPORT}bill1`, {
            ...createRandomReport(22),
            reportID: 'bill1',
            policyID: POLICY_ID,
            type: CONST.REPORT.TYPE.BILL,
        });
        await waitForBatchedUpdates();
        let renderCount = 0;
        const hook = renderHook(
            () => {
                renderCount++;
                return useFlatNavSectionRows(false);
            },
            {wrapper: OnyxListItemProvider},
        );
        await waitForBatchedUpdatesWithAct();
        expect(hook.result.current.some((section) => section.id === FLAT_NAV.SECTION.BILLS)).toBe(true);
        const renderCountAfterMount = renderCount;

        // When the bill report is removed while another tab is on screen
        await act(async () => {
            await Onyx.set(`${ONYXKEYS.COLLECTION.REPORT}bill1`, null);
            await waitForBatchedUpdates();
        });

        // Then the rows do not re-render and keep the frozen Bills row, proving the watcher unsubscribed while unfocused
        expect(renderCount).toBe(renderCountAfterMount);
        expect(hook.result.current.some((section) => section.id === FLAT_NAV.SECTION.BILLS)).toBe(true);
    });

    it('should pick up bills that arrive during initial app load off Search and freeze once loading finishes', async () => {
        // Given a newDotBillPay beta user mounting off Search while IS_LOADING_APP is true and before any bill has hydrated
        await seed({approver: CURRENT_USER_EMAIL, rememberedReportsSearchKey: SEARCH_KEYS.REPORTS});
        await Onyx.set(ONYXKEYS.BETAS, [CONST.BETAS.NEW_DOT_BILL_PAY]);
        await Onyx.set(ONYXKEYS.IS_LOADING_APP, true);
        await waitForBatchedUpdates();

        let renderCount = 0;
        const hook = renderHook(
            () => {
                renderCount++;
                return useFlatNavSectionRows(false);
            },
            {wrapper: OnyxListItemProvider},
        );
        await waitForBatchedUpdatesWithAct();
        expect(hook.result.current.some((section) => section.id === FLAT_NAV.SECTION.BILLS)).toBe(false);

        // When OpenApp delivers a bill report while IS_LOADING_APP is still true
        await act(async () => {
            await Onyx.set(`${ONYXKEYS.COLLECTION.REPORT}bill1`, {
                ...createRandomReport(23),
                reportID: 'bill1',
                policyID: POLICY_ID,
                type: CONST.REPORT.TYPE.BILL,
            });
            await waitForBatchedUpdates();
        });

        // Then the Bills section appears in the unfocused sidebar
        expect(hook.result.current.some((section) => section.id === FLAT_NAV.SECTION.BILLS)).toBe(true);

        // When initial app load finishes and the bill report is removed while Search stays unfocused
        await act(async () => {
            await Onyx.set(ONYXKEYS.IS_LOADING_APP, false);
            await waitForBatchedUpdates();
        });
        const renderCountAfterLoad = renderCount;
        await act(async () => {
            await Onyx.set(`${ONYXKEYS.COLLECTION.REPORT}bill1`, null);
            await waitForBatchedUpdates();
        });

        // Then Bills visibility stays frozen and report writes do not re-render the rows
        expect(renderCount).toBe(renderCountAfterLoad);
        expect(hook.result.current.some((section) => section.id === FLAT_NAV.SECTION.BILLS)).toBe(true);
    });

    it('should show Bills off Search when the first bill arrives via Pusher without re-rendering on unrelated report updates', async () => {
        // Given a beta user on Home after initial app load with no bills yet
        await seed({approver: CURRENT_USER_EMAIL, rememberedReportsSearchKey: SEARCH_KEYS.REPORTS});
        await Onyx.set(ONYXKEYS.BETAS, [CONST.BETAS.NEW_DOT_BILL_PAY]);
        await Onyx.set(ONYXKEYS.IS_LOADING_APP, false);
        await waitForBatchedUpdates();

        let renderCount = 0;
        const hook = renderHook(
            () => {
                renderCount++;
                return useFlatNavSectionRows(false);
            },
            {wrapper: OnyxListItemProvider},
        );
        await waitForBatchedUpdatesWithAct();
        expect(hook.result.current.some((section) => section.id === FLAT_NAV.SECTION.BILLS)).toBe(false);
        const renderCountAfterMount = renderCount;

        // When unrelated chat report updates arrive via Pusher while the user stays on Home
        const triggerSpy = jest.spyOn(PusherUtils, 'triggerMultiEventHandler').mockImplementation((_eventType, data) => Onyx.update(data));
        try {
            const unrelatedUpdate: OnyxUpdatesFromServer<OnyxKey> = {
                type: CONST.ONYX_UPDATE_TYPES.PUSHER,
                previousUpdateID: 0,
                lastUpdateID: 1,
                updates: [
                    {
                        eventType: Pusher.TYPE.MULTIPLE_EVENT_TYPE.ONYX_API_UPDATE,
                        data: [{onyxMethod: Onyx.METHOD.MERGE, key: `${ONYXKEYS.COLLECTION.REPORT}chatUnrelated`, value: {...createRandomReport(30), reportID: 'chatUnrelated'}}],
                    },
                ],
            };
            await act(async () => {
                await applyOnyxUpdates(unrelatedUpdate);
                await waitForBatchedUpdates();
            });

            // Then the rows do not re-render and Bills stays hidden
            expect(renderCount).toBe(renderCountAfterMount);
            expect(hook.result.current.some((section) => section.id === FLAT_NAV.SECTION.BILLS)).toBe(false);

            // When the user receives their first bill via Pusher while still on Home
            const firstBill: Report = {
                ...createRandomReport(31),
                reportID: 'firstBill',
                policyID: POLICY_ID,
                type: CONST.REPORT.TYPE.BILL,
                stateNum: CONST.REPORT.STATE_NUM.SUBMITTED,
                statusNum: CONST.REPORT.STATUS_NUM.SUBMITTED,
                ownerAccountID: SUBMITTER_ACCOUNT_ID,
                managerID: CURRENT_USER_ACCOUNT_ID,
            };
            const firstBillUpdate: OnyxUpdatesFromServer<OnyxKey> = {
                type: CONST.ONYX_UPDATE_TYPES.PUSHER,
                previousUpdateID: 1,
                lastUpdateID: 2,
                updates: [
                    {
                        eventType: Pusher.TYPE.MULTIPLE_EVENT_TYPE.ONYX_API_UPDATE,
                        data: [{onyxMethod: Onyx.METHOD.MERGE, key: `${ONYXKEYS.COLLECTION.REPORT}${firstBill.reportID}`, value: firstBill}],
                    },
                ],
            };
            await act(async () => {
                await applyOnyxUpdates(firstBillUpdate);
                await waitForBatchedUpdates();
            });

            // Then the Bills row appears immediately while staying frozen for subsequent unrelated report writes
            expect(hook.result.current.some((section) => section.id === FLAT_NAV.SECTION.BILLS)).toBe(true);
            const renderCountAfterFirstBill = renderCount;
            await writeUnrelatedReports(5);
            expect(renderCount).toBe(renderCountAfterFirstBill);
        } finally {
            triggerSpy.mockRestore();
        }
    });
});
