import {getOriginalMessage, isReportActionVisible} from '@libs/ReportActionsUtils';
import {buildOptimisticExportIntegrationAction} from '@libs/ReportUtils';

import CONST from '@src/CONST';
import ONYXKEYS from '@src/ONYXKEYS';
import type {Policy, Report, ReportAction, ReportActions} from '@src/types/onyx';

import type {OnyxCollection} from 'react-native-onyx';

import {getAllVisibleReportActions} from '@selectors/VisibleReportActions';
import Onyx from 'react-native-onyx';

import createMock from '../../utils/createMock';
import getOnyxValue from '../../utils/getOnyxValue';
import {getFakeReportAction} from '../../utils/ReportTestUtils';
import waitForBatchedUpdates from '../../utils/waitForBatchedUpdates';

/** Reads the inputs from Onyx the way useAllVisibleReportActions does, so each test sees the visibility consumers get after its writes. */
async function getVisibleReportActions() {
    const [allReportActions, allReports, allReportNameValuePairs, allPolicies, session] = await Promise.all([
        getOnyxValue(ONYXKEYS.COLLECTION.REPORT_ACTIONS),
        getOnyxValue(ONYXKEYS.COLLECTION.REPORT),
        getOnyxValue(ONYXKEYS.COLLECTION.REPORT_NAME_VALUE_PAIRS),
        getOnyxValue(ONYXKEYS.COLLECTION.POLICY),
        getOnyxValue(ONYXKEYS.SESSION),
    ]);
    return getAllVisibleReportActions(allReportActions, allReports, allReportNameValuePairs, allPolicies, session?.accountID, session?.email);
}

beforeAll(() => {
    Onyx.init({keys: ONYXKEYS});
});

beforeEach(async () => {
    await Onyx.clear();
});

describe('getAllVisibleReportActions', () => {
    it('recomputes pending export visibility from its input snapshot when a distinct outcome arrives', async () => {
        // Given a cached pending start, with no reportID on the action itself
        const reportID = 'export-visibility';
        const key = `${ONYXKEYS.COLLECTION.REPORT_ACTIONS}${reportID}` as const;
        const start = {...buildOptimisticExportIntegrationAction(CONST.POLICY.CONNECTIONS.NAME.QBO), reportActionID: 'start', created: '2026-12-30 10:00:00.000'};
        await Onyx.set(key, {start});
        await waitForBatchedUpdates();
        expect((await getVisibleReportActions())?.[reportID]?.start).toBe(true);

        // When only its sibling outcome changes, leaving the pending start untouched
        const outcome = getFakeReportAction(2, {reportActionID: 'outcome', actionName: CONST.REPORT.ACTIONS.TYPE.EXPORTED_TO_INTEGRATION, created: '2026-12-30 10:00:01.000'});
        await Onyx.merge(key, {outcome});
        await waitForBatchedUpdates();

        // Then the selector hides the obsolete start using the supplied report snapshot, not action.reportID
        expect((await getVisibleReportActions())?.[reportID]?.start).toBe(false);
        await Onyx.set(key, {start});
        await waitForBatchedUpdates();
        expect((await getVisibleReportActions())?.[reportID]?.start).toBe(true);
    });

    it.each([
        CONST.REPORT.ACTIONS.TYPE.REIMBURSEMENT_DEQUEUED,
        CONST.REPORT.ACTIONS.TYPE.REIMBURSEMENT_ACH_CANCELED,
        CONST.REPORT.ACTIONS.TYPE.REIMBURSEMENT_ACH_BOUNCE,
        CONST.REPORT.ACTIONS.TYPE.REIMBURSEMENT_REFUNDED,
        CONST.REPORT.ACTIONS.TYPE.RETRACTED,
        CONST.REPORT.ACTIONS.TYPE.REOPENED,
        CONST.REPORT.ACTIONS.TYPE.UNAPPROVED,
    ])('keeps a later reimbursement visible after %s even when the earlier PAY was cached', async (actionName) => {
        // Given a MARKED_REIMBURSED action hidden by its sibling PAY
        const reportID = `reportWithHistoricalPay-${actionName}`;
        const reportActionsKey = `${ONYXKEYS.COLLECTION.REPORT_ACTIONS}${reportID}` as const;
        const markedReimbursed = getFakeReportAction(1, {
            reportID,
            actionName: CONST.REPORT.ACTIONS.TYPE.MARKED_REIMBURSED,
            created: '2025-01-01 00:00:00.000',
            originalMessage: {},
        });
        const pay = getFakeReportAction(2, {
            reportID,
            actionName: CONST.REPORT.ACTIONS.TYPE.IOU,
            created: '2025-01-01 00:00:01.000',
            originalMessage: {type: CONST.IOU.REPORT_ACTION_TYPE.PAY, IOUReportID: reportID, amount: 100, currency: CONST.CURRENCY.USD},
        });
        await Onyx.set(reportActionsKey, {[markedReimbursed.reportActionID]: markedReimbursed, [pay.reportActionID]: pay});
        await waitForBatchedUpdates();

        const initialVisibility = await getVisibleReportActions();
        expect(isReportActionVisible(markedReimbursed, reportID, true, initialVisibility)).toBe(false);

        // When a later reimbursement arrives, and then the action that cancelled the earlier payment
        const cancellation = getFakeReportAction(3, {reportID, actionName, created: '2025-01-02 00:00:00.000'});
        const laterReimbursement = {...markedReimbursed, reportActionID: '4', created: '2025-01-03 00:00:00.000'};
        // History can arrive out of order: initially the earlier payment appears to cover this action too.
        await Onyx.mergeCollection(ONYXKEYS.COLLECTION.REPORT_ACTIONS, {[reportActionsKey]: {[laterReimbursement.reportActionID]: laterReimbursement}});
        await waitForBatchedUpdates();
        const incompleteVisibility = await getVisibleReportActions();
        expect(isReportActionVisible(laterReimbursement, reportID, true, incompleteVisibility)).toBe(false);

        await Onyx.mergeCollection(ONYXKEYS.COLLECTION.REPORT_ACTIONS, {
            [reportActionsKey]: {[cancellation.reportActionID]: cancellation},
        });
        await waitForBatchedUpdates();

        // Then the later reimbursement shows, because the cancelled payment no longer covers it, while the earlier one stays hidden
        const updatedVisibility = await getVisibleReportActions();
        expect(isReportActionVisible(laterReimbursement, reportID, true, updatedVisibility)).toBe(true);
        expect(isReportActionVisible(markedReimbursed, reportID, true, updatedVisibility)).toBe(false);

        // A PAY belonging to the new payment attempt should still hide its duplicate when it arrives later.
        const laterPay = {...pay, reportActionID: '5', created: '2025-01-03 00:00:01.000'};
        await Onyx.mergeCollection(ONYXKEYS.COLLECTION.REPORT_ACTIONS, {[reportActionsKey]: {[laterPay.reportActionID]: laterPay}});
        await waitForBatchedUpdates();

        const finalVisibility = await getVisibleReportActions();
        expect(isReportActionVisible(laterReimbursement, reportID, true, finalVisibility)).toBe(false);
    });

    it.each([CONST.REPORT.ACTIONS.TYPE.RETRACTED, CONST.REPORT.ACTIONS.TYPE.REOPENED, CONST.REPORT.ACTIONS.TYPE.UNAPPROVED])(
        'does not retroactively hide a standalone reimbursement when PAY arrives after %s',
        async (actionName) => {
            // Given a standalone MARKED_REIMBURSED action with no PAY
            const reportID = `reportWithFuturePay-${actionName}`;
            const reportActionsKey = `${ONYXKEYS.COLLECTION.REPORT_ACTIONS}${reportID}` as const;
            const markedReimbursed = getFakeReportAction(1, {
                actionName: CONST.REPORT.ACTIONS.TYPE.MARKED_REIMBURSED,
                created: '2025-01-01 00:00:00.000',
                originalMessage: {},
            });
            await Onyx.set(reportActionsKey, {[markedReimbursed.reportActionID]: markedReimbursed});
            await waitForBatchedUpdates();
            const initialVisibility = await getVisibleReportActions();
            expect(isReportActionVisible(markedReimbursed, reportID, true, initialVisibility)).toBe(true);

            // When a boundary action, a PAY and a later reimbursement arrive
            const boundary = getFakeReportAction(2, {actionName, created: '2025-02-01 00:00:00.000'});
            const pay = getFakeReportAction(3, {
                actionName: CONST.REPORT.ACTIONS.TYPE.IOU,
                created: '2025-06-01 00:00:00.000',
                originalMessage: {type: CONST.IOU.REPORT_ACTION_TYPE.PAY, IOUReportID: reportID, amount: 100, currency: CONST.CURRENCY.USD},
            });
            const laterReimbursement = {...markedReimbursed, reportActionID: '4', created: '2025-06-01 00:00:01.000'};
            await Onyx.mergeCollection(ONYXKEYS.COLLECTION.REPORT_ACTIONS, {
                [reportActionsKey]: {[boundary.reportActionID]: boundary, [pay.reportActionID]: pay, [laterReimbursement.reportActionID]: laterReimbursement},
            });
            await waitForBatchedUpdates();

            // Then only the later reimbursement is hidden, because the boundary separates the earlier one from the PAY
            const updatedVisibility = await getVisibleReportActions();
            expect(isReportActionVisible(markedReimbursed, reportID, true, updatedVisibility)).toBe(true);
            expect(isReportActionVisible(laterReimbursement, reportID, true, updatedVisibility)).toBe(false);
        },
    );

    it('uses the collection reportID to hide MARKED_REIMBURSED when its sibling PAY arrives later', async () => {
        // Given a MARKED_REIMBURSED action without its own reportID and no sibling PAY yet
        const reportID = 'reportWithLatePaySibling';
        const reportActionsKey = `${ONYXKEYS.COLLECTION.REPORT_ACTIONS}${reportID}` as const;
        const markedReimbursedAction: ReportAction<typeof CONST.REPORT.ACTIONS.TYPE.MARKED_REIMBURSED> = {
            actionName: CONST.REPORT.ACTIONS.TYPE.MARKED_REIMBURSED,
            reportActionID: '1',
            created: '2025-01-01 00:00:00',
            message: [{type: 'TEXT', style: 'normal', text: 'Marked as reimbursed'}],
            originalMessage: {},
        };
        const payAction = {
            actionName: CONST.REPORT.ACTIONS.TYPE.IOU,
            reportActionID: '2',
            created: '2025-01-01 00:00:01',
            message: [{type: 'TEXT', style: 'normal', text: 'paid'}],
            originalMessage: {type: CONST.IOU.REPORT_ACTION_TYPE.PAY, IOUReportID: reportID, amount: 100, currency: CONST.CURRENCY.USD},
        } as ReportAction<typeof CONST.REPORT.ACTIONS.TYPE.IOU>;

        await Onyx.set(reportActionsKey, {[markedReimbursedAction.reportActionID]: markedReimbursedAction});
        await waitForBatchedUpdates();

        const initialVisibility = await getVisibleReportActions();
        expect(initialVisibility?.[reportID]).toBeDefined();
        expect(isReportActionVisible(markedReimbursedAction, reportID, true, initialVisibility)).toBe(true);

        // When only PAY arrives, so the visibility must not retain a stale result for its sibling
        await Onyx.mergeCollection(ONYXKEYS.COLLECTION.REPORT_ACTIONS, {[reportActionsKey]: {[payAction.reportActionID]: payAction}});
        await waitForBatchedUpdates();

        // Then MARKED_REIMBURSED is hidden, because the collection key ties it to the report that now has a PAY
        const updatedVisibility = await getVisibleReportActions();
        expect(updatedVisibility?.[reportID]?.[payAction.reportActionID]).toBe(true);
        expect(isReportActionVisible(markedReimbursedAction, reportID, true, updatedVisibility)).toBe(false);
        expect(isReportActionVisible(markedReimbursedAction, reportID, true)).toBe(false);
        expect(isReportActionVisible(markedReimbursedAction, reportID, true, {})).toBe(false);
        expect(isReportActionVisible({...markedReimbursedAction, pendingAction: CONST.RED_BRICK_ROAD_PENDING_ACTION.ADD}, reportID, true, updatedVisibility)).toBe(false);
    });

    it('hides a Wise REIMBURSED action once the update with the Wise details sets shouldShow true, even when it has no reportID of its own', async () => {
        // Given a Wise payment as the paying admin sees it: PAY without the Wise details, and REIMBURSED hidden by shouldShow false.
        // Neither action carries its own reportID, so only the collection key ties them to the report.
        const reportID = 'reportWithWisePayment';
        const reportActionsKey = `${ONYXKEYS.COLLECTION.REPORT_ACTIONS}${reportID}` as const;
        const reimbursedAction = {
            actionName: CONST.REPORT.ACTIONS.TYPE.REIMBURSED,
            reportActionID: '1',
            created: '2025-01-01 00:00:00',
            shouldShow: false,
            message: [{type: 'TEXT', style: 'normal', text: 'reimbursed this report'}],
            originalMessage: {entryID: 30631842, method: 'ACH'},
        } as ReportAction<typeof CONST.REPORT.ACTIONS.TYPE.REIMBURSED>;
        const payAction = {
            actionName: CONST.REPORT.ACTIONS.TYPE.IOU,
            reportActionID: '2',
            created: '2025-01-01 00:00:01',
            message: [{type: 'TEXT', style: 'normal', text: 'paid'}],
            originalMessage: {
                type: CONST.IOU.REPORT_ACTION_TYPE.PAY,
                IOUReportID: reportID,
                amount: 100000,
                currency: CONST.CURRENCY.USD,
                paymentType: CONST.IOU.PAYMENT_TYPE.VBBA,
                entryID: 30631842,
            },
        } as ReportAction<typeof CONST.REPORT.ACTIONS.TYPE.IOU>;
        await Onyx.set(reportActionsKey, {[reimbursedAction.reportActionID]: reimbursedAction, [payAction.reportActionID]: payAction});
        await waitForBatchedUpdates();

        // When the update with the Wise details arrives, adding them to PAY and setting shouldShow true on REIMBURSED
        const wiseDetails = {creditedAmount: 90711, creditedCurrency: 'EUR', debitBankAccountLast4: '1111', creditBankAccountLast4: '3000'};
        await Onyx.mergeCollection(ONYXKEYS.COLLECTION.REPORT_ACTIONS, {
            [reportActionsKey]: {
                [reimbursedAction.reportActionID]: {shouldShow: true, originalMessage: wiseDetails},
                [payAction.reportActionID]: {originalMessage: wiseDetails},
            },
        });
        await waitForBatchedUpdates();

        // Then REIMBURSED stays hidden through the cached visibility the report view uses, because the PAY action already shows the same payment
        const updatedVisibility = await getVisibleReportActions();
        const updatedReimbursedAction = {...reimbursedAction, shouldShow: true, originalMessage: {...getOriginalMessage(reimbursedAction), ...wiseDetails}};
        expect(isReportActionVisible(updatedReimbursedAction, reportID, true, updatedVisibility)).toBe(false);
        expect(isReportActionVisible(payAction, reportID, true, updatedVisibility)).toBe(true);
    });
});

describe('getAllVisibleReportActions inputs', () => {
    it('hides a support survey when the ticket has been replaced, and keeps unrelated reports', () => {
        // Given a support ticket with a survey and an unrelated chat, computed before the replacement ticket arrived
        const reportID = 'supportTicketReportID';
        const surveyActionID = 'surveyActionID';
        const unrelatedReportID = 'unrelatedReportID';
        const allReportActions: OnyxCollection<ReportActions> = {
            [`${ONYXKEYS.COLLECTION.REPORT_ACTIONS}${reportID}`]: {
                [surveyActionID]: {reportActionID: surveyActionID, actionName: CONST.REPORT.ACTIONS.TYPE.SUPPORT_SURVEY, created: '2026-10-13 12:00:00.000'},
            },
            [`${ONYXKEYS.COLLECTION.REPORT_ACTIONS}${unrelatedReportID}`]: {},
        };
        const allReports: OnyxCollection<Report> = {
            [`${ONYXKEYS.COLLECTION.REPORT}${reportID}`]: {reportID, type: CONST.REPORT.TYPE.SUPPORT_TICKET},
            [`${ONYXKEYS.COLLECTION.REPORT}${unrelatedReportID}`]: {reportID: unrelatedReportID, type: CONST.REPORT.TYPE.CHAT},
        };
        const before = getAllVisibleReportActions(allReportActions, allReports, {}, {}, undefined, undefined);

        // When the ticket is replaced
        const after = getAllVisibleReportActions(
            allReportActions,
            allReports,
            {[`${ONYXKEYS.COLLECTION.REPORT_NAME_VALUE_PAIRS}${reportID}`]: {reopenedAsReportID: 'replacementReportID'}},
            {},
            undefined,
            undefined,
        );

        // Then the stale survey is hidden, and the unrelated report keeps its object because none of its inputs changed
        expect(after[reportID]?.[surveyActionID]).toBe(false);
        expect(after[unrelatedReportID]).toBe(before[unrelatedReportID]);
    });

    it('leaves invoice previews and previews of unloaded reports out of the cache, and caches a preview once its report loads', () => {
        // Given a room with a preview of an invoice, a preview of a report that isn't loaded, and a chat with an expense report preview
        const roomReportID = 'invoiceRoomReportID';
        const chatReportID = 'chatReportID';
        const makePreview = (reportActionID: string, linkedReportID: string): ReportAction =>
            createMock<ReportAction>({reportActionID, actionName: CONST.REPORT.ACTIONS.TYPE.REPORT_PREVIEW, created: '2026-11-01 12:00:00.000', message: {linkedReportID}});
        const allReportActions: OnyxCollection<ReportActions> = {
            [`${ONYXKEYS.COLLECTION.REPORT_ACTIONS}${roomReportID}`]: {
                invoicePreviewID: makePreview('invoicePreviewID', 'invoiceReportID'),
                unloadedPreviewID: makePreview('unloadedPreviewID', 'unloadedReportID'),
            },
            [`${ONYXKEYS.COLLECTION.REPORT_ACTIONS}${chatReportID}`]: {expensePreviewID: makePreview('expensePreviewID', 'expenseReportID')},
        };
        const allReports: OnyxCollection<Report> = {
            [`${ONYXKEYS.COLLECTION.REPORT}invoiceReportID`]: {reportID: 'invoiceReportID', type: CONST.REPORT.TYPE.INVOICE, isHiddenForBillReceiver: true},
            [`${ONYXKEYS.COLLECTION.REPORT}expenseReportID`]: {reportID: 'expenseReportID', type: CONST.REPORT.TYPE.EXPENSE},
        };

        // When the visibility is computed
        const result = getAllVisibleReportActions(allReportActions, allReports, {}, {}, undefined, undefined);

        // Then neither the invoice preview nor the unloaded one is cached, because the invoice's isHiddenForBillReceiver flag can change without the preview changing
        expect(result[roomReportID]?.invoicePreviewID).toBeUndefined();
        expect(result[roomReportID]?.unloadedPreviewID).toBeUndefined();
        expect(result[chatReportID]?.expensePreviewID).toBe(true);

        // When the unloaded report loads as an expense report
        const loaded = getAllVisibleReportActions(
            allReportActions,
            {...allReports, [`${ONYXKEYS.COLLECTION.REPORT}unloadedReportID`]: {reportID: 'unloadedReportID', type: CONST.REPORT.TYPE.EXPENSE}},
            {},
            {},
            undefined,
            undefined,
        );

        // Then its preview is cached, because the room's cached visibility depended on that report not being loaded
        expect(loaded[roomReportID]?.unloadedPreviewID).toBe(true);
        expect(loaded[chatReportID]).toBe(result[chatReportID]);
    });

    it('recomputes room creation whisper visibility when the policy role changes', () => {
        // Given a report with an actionable report mention whisper, a deleted one, and another report on the same policy
        const reportID = 'policyReportID';
        const policyID = 'policy1';
        const otherPolicyReportID = 'policyReportWithoutWhisperID';
        const allReportActions: OnyxCollection<ReportActions> = {
            [`${ONYXKEYS.COLLECTION.REPORT_ACTIONS}${reportID}`]: {
                whisperActionID: {
                    reportActionID: 'whisperActionID',
                    actionName: CONST.REPORT.ACTIONS.TYPE.ACTIONABLE_REPORT_MENTION_WHISPER,
                    created: '2026-11-11 12:00:00.000',
                    message: [{type: 'COMMENT', html: 'Create room?', text: 'Create room?'}],
                },
                deletedWhisperActionID: {
                    reportActionID: 'deletedWhisperActionID',
                    actionName: CONST.REPORT.ACTIONS.TYPE.ACTIONABLE_REPORT_MENTION_WHISPER,
                    created: '2026-11-11 12:01:00.000',
                    message: [],
                },
            },
            [`${ONYXKEYS.COLLECTION.REPORT_ACTIONS}${otherPolicyReportID}`]: {
                comment1: {
                    reportActionID: 'comment1',
                    actionName: CONST.REPORT.ACTIONS.TYPE.ADD_COMMENT,
                    created: '2026-11-11 12:02:00.000',
                    message: [{type: 'COMMENT', html: 'Hello', text: 'Hello'}],
                },
            },
        };
        const allReports: OnyxCollection<Report> = {
            [`${ONYXKEYS.COLLECTION.REPORT}${reportID}`]: {reportID, policyID},
            [`${ONYXKEYS.COLLECTION.REPORT}${otherPolicyReportID}`]: {reportID: otherPolicyReportID, policyID},
        };
        const memberPolicy: Policy = {
            id: policyID,
            name: 'Control Policy',
            type: CONST.POLICY.TYPE.CORPORATE,
            role: CONST.POLICY.ROLE.USER,
            owner: 'owner@test.com',
            outputCurrency: CONST.CURRENCY.USD,
        };
        const approveOnlyPolicy: Policy = {...memberPolicy, role: CONST.POLICY.ROLE.APPROVE_ONLY};
        const getVisibility = (policy: Policy) => getAllVisibleReportActions(allReportActions, allReports, {}, {[`${ONYXKEYS.COLLECTION.POLICY}${policyID}`]: policy}, 1, 'member@test.com');
        const asMember = getVisibility(memberPolicy);
        expect(asMember[reportID]?.whisperActionID).toBe(true);

        // When the user is demoted to approve-only
        const asApprover = getVisibility(approveOnlyPolicy);

        // Then the whisper is hidden, while the report without room whispers keeps its object
        expect(asApprover[reportID]?.whisperActionID).toBe(false);
        expect(asApprover[otherPolicyReportID]).toBe(asMember[otherPolicyReportID]);

        // When the user is promoted back to member, the live whisper shows again while the deleted one stays hidden
        const asMemberAgain = getVisibility(memberPolicy);
        expect(asMemberAgain[reportID]?.whisperActionID).toBe(true);
        expect(asMemberAgain[reportID]?.deletedWhisperActionID).toBe(false);
    });

    it('returns the previous map when no report changed', () => {
        // Given the visibility of a report
        const allReportActions: OnyxCollection<ReportActions> = {
            [`${ONYXKEYS.COLLECTION.REPORT_ACTIONS}A`]: {
                a1: {reportActionID: 'a1', actionName: CONST.REPORT.ACTIONS.TYPE.ADD_COMMENT, created: '2026-11-11 12:00:00.000', message: [{type: 'COMMENT', html: 'Hi', text: 'Hi'}]},
            },
        };
        const first = getAllVisibleReportActions(allReportActions, {}, {}, {}, 1, 'member@test.com');

        // When a new reports collection arrives that doesn't change anything the visibility reads
        const second = getAllVisibleReportActions(allReportActions, {[`${ONYXKEYS.COLLECTION.REPORT}B`]: {reportID: 'B'}}, {}, {}, 1, 'member@test.com');

        // Then the same map comes back, so consumers comparing it by reference skip their work
        expect(second).toBe(first);
    });
});
