import {canEditMultipleTransactions} from '@libs/ReportUtils';

import CONST from '@src/CONST';
import ONYXKEYS from '@src/ONYXKEYS';
import type {CardList, OriginalMessageIOU, Policy, Report, ReportActions, SearchResults, Transaction} from '@src/types/onyx';
import type {SearchResultDataType} from '@src/types/onyx/SearchResults';

import type {OnyxCollection} from 'react-native-onyx';

import Onyx from 'react-native-onyx';

import createRandomCard from '../utils/collections/card';
import createRandomPolicy from '../utils/collections/policies';
import createRandomReportAction from '../utils/collections/reportActions';
import {createExpenseReport} from '../utils/collections/reports';
import createRandomTransaction from '../utils/collections/transaction';
import waitForBatchedUpdates from '../utils/waitForBatchedUpdates';

const currentUserAccountID = 1;
const currentUserEmail = 'test@example.com';

const buildTestData = (options?: {disableSecondAction?: boolean}) => {
    const transaction1: Transaction = {
        ...createRandomTransaction(1),
        transactionID: 't1',
        reportID: 'r1',
        amount: 1000,
        managedCard: false,
    };
    const transaction2: Transaction = {
        ...createRandomTransaction(2),
        transactionID: 't2',
        reportID: 'r2',
        amount: 2000,
        managedCard: false,
    };
    const report1: Report = {
        ...createExpenseReport(1),
        reportID: 'r1',
        policyID: 'p1',
        stateNum: CONST.REPORT.STATE_NUM.OPEN,
        statusNum: CONST.REPORT.STATUS_NUM.OPEN,
    };
    const report2: Report = {
        ...createExpenseReport(2),
        reportID: 'r2',
        policyID: 'p2',
        stateNum: CONST.REPORT.STATE_NUM.OPEN,
        statusNum: CONST.REPORT.STATUS_NUM.OPEN,
    };
    const policy1: Policy = {
        ...createRandomPolicy(1),
        id: 'p1',
        role: CONST.POLICY.ROLE.ADMIN,
    };
    const policy2: Policy = {
        ...createRandomPolicy(2),
        id: 'p2',
        role: CONST.POLICY.ROLE.ADMIN,
    };
    const reportAction1OriginalMessage: OriginalMessageIOU = {
        IOUTransactionID: transaction1.transactionID,
        type: CONST.IOU.REPORT_ACTION_TYPE.CREATE,
        amount: transaction1.amount,
        currency: transaction1.currency,
    };
    const reportAction1 = {
        ...createRandomReportAction(1),
        actionName: CONST.REPORT.ACTIONS.TYPE.IOU,
        actorAccountID: currentUserAccountID,
        reportID: report1.reportID,
        originalMessage: reportAction1OriginalMessage,
    };
    const reportAction2OriginalMessage: OriginalMessageIOU = {
        IOUTransactionID: transaction2.transactionID,
        type: CONST.IOU.REPORT_ACTION_TYPE.CREATE,
        amount: transaction2.amount,
        currency: transaction2.currency,
    };
    const reportAction2 = {
        ...createRandomReportAction(2),
        actionName: options?.disableSecondAction ? CONST.REPORT.ACTIONS.TYPE.ADD_COMMENT : CONST.REPORT.ACTIONS.TYPE.IOU,
        actorAccountID: currentUserAccountID,
        reportID: report2.reportID,
        originalMessage: reportAction2OriginalMessage,
    };

    const reports: OnyxCollection<Report> = {
        [`${ONYXKEYS.COLLECTION.REPORT}${report1.reportID}`]: report1,
        [`${ONYXKEYS.COLLECTION.REPORT}${report2.reportID}`]: report2,
    };
    const policies: OnyxCollection<Policy> = {
        [`${ONYXKEYS.COLLECTION.POLICY}${policy1.id}`]: policy1,
        [`${ONYXKEYS.COLLECTION.POLICY}${policy2.id}`]: policy2,
    };
    const reportActions: OnyxCollection<ReportActions> = {
        [`${ONYXKEYS.COLLECTION.REPORT_ACTIONS}${report1.reportID}`]: {
            [reportAction1.reportActionID]: reportAction1,
        },
        [`${ONYXKEYS.COLLECTION.REPORT_ACTIONS}${report2.reportID}`]: {
            [reportAction2.reportActionID]: reportAction2,
        },
    };

    return {
        transaction1,
        transaction2,
        report1,
        report2,
        policy1,
        policy2,
        reportAction1,
        reportAction2,
        reports,
        policies,
        reportActions,
    };
};

describe('canEditMultipleTransactions', () => {
    beforeAll(async () => {
        Onyx.init({keys: ONYXKEYS});
        await Onyx.set(ONYXKEYS.SESSION, {accountID: currentUserAccountID, email: currentUserEmail});
        await waitForBatchedUpdates();
    });

    afterEach(() => {
        jest.restoreAllMocks();
    });

    it('returns false when fewer than two transactions are selected', () => {
        const {transaction1, reports, policies, reportActions} = buildTestData();
        const result = canEditMultipleTransactions([transaction1], reportActions, reports, policies, undefined);

        expect(result).toBe(false);
    });

    it('returns false when a selected expense is on a report and policy that are archived in the search snapshot', () => {
        // Given two editable expenses where the second expense's report is archived only in the search snapshot and its policy is archived
        const {transaction1, transaction2, reports, policies, reportActions, report2, policy2} = buildTestData();
        const snapshotData: SearchResultDataType = {};
        snapshotData[`${ONYXKEYS.COLLECTION.REPORT_NAME_VALUE_PAIRS}${report2.reportID}`] = {private_isArchived: '2024-01-01 00:00:00'};

        // When checking whether both expenses can be bulk edited with the archived policy and snapshot, and without them
        const archivedPolicies = {...policies, [`${ONYXKEYS.COLLECTION.POLICY}${policy2.id}`]: {...policy2, archivedDate: '2024-01-01 00:00:00'}};
        const resultWithSnapshot = canEditMultipleTransactions([transaction1, transaction2], reportActions, reports, archivedPolicies, undefined, false, snapshotData);
        const resultWithoutSnapshot = canEditMultipleTransactions([transaction1, transaction2], reportActions, reports, policies, undefined);
        const resultWithSnapshotAndActivePolicy = canEditMultipleTransactions([transaction1, transaction2], reportActions, reports, policies, undefined, false, snapshotData);

        // Then bulk edit is blocked only when the snapshot marks the report as archived
        expect(resultWithSnapshot).toBe(false);
        expect(resultWithoutSnapshot).toBe(true);
        expect(resultWithSnapshotAndActivePolicy).toBe(true);
    });

    it('returns false when any selected transaction has no editable fields', () => {
        // Given a second expense on another member's open report, in a workspace where the current user isn't an admin
        const {transaction1, transaction2, reports, policies, reportActions, report2, policy2, reportAction2} = buildTestData();
        report2.ownerAccountID = 999;
        report2.managerID = 999;
        reportAction2.actorAccountID = 999;
        policy2.role = CONST.POLICY.ROLE.USER;

        // When checking whether both expenses can be bulk edited
        const result = canEditMultipleTransactions([transaction1, transaction2], reportActions, reports, policies, undefined);

        // Then bulk edit is unavailable, because the current user can't edit the second expense
        expect(result).toBe(false);
    });

    it('returns true when a selected expense on a report the current user submitted has no IOU action', () => {
        // Given a second expense with no IOU action, on an open report the current user submitted, in a workspace where they aren't an admin
        const {transaction1, transaction2, reports, policies, reportActions, report2, policy2} = buildTestData({disableSecondAction: true});
        report2.ownerAccountID = currentUserAccountID;
        report2.managerID = 999;
        policy2.role = CONST.POLICY.ROLE.USER;

        // When checking whether both expenses can be bulk edited
        const result = canEditMultipleTransactions([transaction1, transaction2], reportActions, reports, policies, undefined);

        // Then bulk edit is available, because the report's submitter stands in for the missing action's requester
        expect(result).toBe(true);
    });

    it('returns false when a selected expense on a report another member submitted has no IOU action', () => {
        // Given a second expense with no IOU action, on another member's open report, in a workspace where the current user isn't an admin
        const {transaction1, transaction2, reports, policies, reportActions, report2, policy2} = buildTestData({disableSecondAction: true});
        report2.ownerAccountID = 999;
        report2.managerID = 999;
        policy2.role = CONST.POLICY.ROLE.USER;

        // When checking whether both expenses can be bulk edited
        const result = canEditMultipleTransactions([transaction1, transaction2], reportActions, reports, policies, undefined);

        // Then bulk edit is unavailable, because the missing action doesn't make the current user the requester
        expect(result).toBe(false);
    });

    it.each([
        CONST.IOU.REPORT_ACTION_TYPE.SPLIT,
        CONST.IOU.REPORT_ACTION_TYPE.REJECT,
        CONST.IOU.REPORT_ACTION_TYPE.CANCEL,
        CONST.IOU.REPORT_ACTION_TYPE.DELETE,
        CONST.IOU.REPORT_ACTION_TYPE.APPROVE,
    ])('returns false when the IOU action type is %s', (actionType) => {
        const {transaction1, transaction2, reports, policies, reportActions, reportAction2} = buildTestData();

        reportAction2.originalMessage = {...reportAction2.originalMessage, type: actionType};

        const result = canEditMultipleTransactions([transaction1, transaction2], reportActions, reports, policies, undefined);

        expect(result).toBe(false);
    });

    it('returns false when the IOU action type is pay without IOU details', () => {
        const {transaction1, transaction2, reports, policies, reportActions, reportAction2} = buildTestData();

        reportAction2.originalMessage = {
            ...reportAction2.originalMessage,
            type: CONST.IOU.REPORT_ACTION_TYPE.PAY,
            IOUDetails: undefined,
        };

        const result = canEditMultipleTransactions([transaction1, transaction2], reportActions, reports, policies, undefined);

        expect(result).toBe(false);
    });

    it('returns false when the IOU action is deleted', () => {
        const {transaction1, transaction2, reports, policies, reportActions, reportAction2} = buildTestData();

        reportAction2.originalMessage = {
            ...reportAction2.originalMessage,
            deleted: '2024-01-01',
        };

        const result = canEditMultipleTransactions([transaction1, transaction2], reportActions, reports, policies, undefined);

        expect(result).toBe(false);
    });

    it('returns true for an admin when a selected transaction belongs to a reimbursed report', () => {
        const {transaction1, transaction2, reports, policies, reportActions, report2} = buildTestData();

        report2.statusNum = CONST.REPORT.STATUS_NUM.REIMBURSED;

        const result = canEditMultipleTransactions([transaction1, transaction2], reportActions, reports, policies, undefined);

        expect(result).toBe(true);
    });

    it('returns false for a non-admin when a selected transaction belongs to a reimbursed report', () => {
        const {transaction1, transaction2, reports, policies, reportActions, report2, policy2} = buildTestData();

        report2.statusNum = CONST.REPORT.STATUS_NUM.REIMBURSED;
        policy2.role = CONST.POLICY.ROLE.USER;

        const result = canEditMultipleTransactions([transaction1, transaction2], reportActions, reports, policies, undefined);

        expect(result).toBe(false);
    });

    it('returns true for an admin when a selected transaction belongs to an approved report', () => {
        const {transaction1, transaction2, reports, policies, reportActions, report2} = buildTestData();

        report2.stateNum = CONST.REPORT.STATE_NUM.APPROVED;
        report2.statusNum = CONST.REPORT.STATUS_NUM.APPROVED;

        const result = canEditMultipleTransactions([transaction1, transaction2], reportActions, reports, policies, undefined);

        expect(result).toBe(true);
    });

    it('returns false for a non-admin when a selected transaction belongs to an approved report', () => {
        const {transaction1, transaction2, reports, policies, reportActions, report2, policy2} = buildTestData();

        report2.stateNum = CONST.REPORT.STATE_NUM.APPROVED;
        report2.statusNum = CONST.REPORT.STATUS_NUM.APPROVED;
        policy2.role = CONST.POLICY.ROLE.USER;

        const result = canEditMultipleTransactions([transaction1, transaction2], reportActions, reports, policies, undefined);

        expect(result).toBe(false);
    });

    it.each([
        [CONST.IOU.REPORT_ACTION_TYPE.CREATE, true],
        [CONST.IOU.REPORT_ACTION_TYPE.REJECT, false],
    ])('looks up each expense its own IOU action when both expenses share a report and the second action type is %s', (secondActionType, expected) => {
        // Given two expenses on the same report, because the IOU actions are indexed once per report and must still resolve per expense
        const {transaction1, transaction2, reports, policies, report1, reportAction1, reportAction2} = buildTestData();
        const transactionOnSameReport: Transaction = {...transaction2, reportID: report1.reportID};
        reportAction2.reportID = report1.reportID;
        reportAction2.originalMessage = {...reportAction2.originalMessage, type: secondActionType};
        const sameReportActions: OnyxCollection<ReportActions> = {
            [`${ONYXKEYS.COLLECTION.REPORT_ACTIONS}${report1.reportID}`]: {
                [reportAction1.reportActionID]: reportAction1,
                [reportAction2.reportActionID]: reportAction2,
            },
        };

        // When checking whether both expenses can be bulk edited
        const result = canEditMultipleTransactions([transaction1, transactionOnSameReport], sameReportActions, reports, policies, undefined);

        // Then the result depends on the second expense's own action, so a rejected action blocks bulk edit
        expect(result).toBe(expected);
    });

    it('returns false when selected entities are reports', () => {
        const {transaction1, transaction2, reports, policies, reportActions} = buildTestData();

        const result = canEditMultipleTransactions([transaction1, transaction2], reportActions, reports, policies, undefined, true);

        expect(result).toBe(false);
    });

    it('returns true when all selected transactions have an editable field', () => {
        const {transaction1, transaction2, reports, policies, reportActions} = buildTestData();

        const result = canEditMultipleTransactions([transaction1, transaction2], reportActions, reports, policies, undefined);

        expect(result).toBe(true);
    });

    it('returns true when all selected transactions are unreported expenses', () => {
        const {transaction1, transaction2, reports, policies, reportActions} = buildTestData();

        const unreportedTransaction1: Transaction = {...transaction1, reportID: CONST.REPORT.UNREPORTED_REPORT_ID};
        const unreportedTransaction2: Transaction = {...transaction2, reportID: CONST.REPORT.UNREPORTED_REPORT_ID};

        const result = canEditMultipleTransactions([unreportedTransaction1, unreportedTransaction2], reportActions, reports, policies, undefined);

        expect(result).toBe(true);
    });

    it('returns false when a card admin selects unreported managed card expenses of another member', () => {
        // Given two unreported managed card expenses that another member added, on a card that is not in the current user's card list
        const {transaction1, transaction2, reports, policies, reportActions} = buildTestData();
        const cardID = 7001;
        const ownCardID = 7003;
        const cardList: CardList = {[ownCardID]: createRandomCard(ownCardID, {accountID: currentUserAccountID})};
        const unreportedTransaction1: Transaction = {...transaction1, reportID: CONST.REPORT.UNREPORTED_REPORT_ID, managedCard: true, cardID};
        const unreportedTransaction2: Transaction = {...transaction2, reportID: CONST.REPORT.UNREPORTED_REPORT_ID, managedCard: true, cardID};

        const otherMemberReportActions = Object.fromEntries(
            Object.entries(reportActions ?? {}).map(([key, actions]) => [
                key,
                Object.fromEntries(Object.entries(actions ?? {}).map(([id, action]) => [id, {...action, actorAccountID: 99}])),
            ]),
        );

        // When checking whether both expenses can be bulk edited
        const result = canEditMultipleTransactions(
            [unreportedTransaction1, unreportedTransaction2],
            otherMemberReportActions,
            reports,
            policies,
            undefined,
            false,
            undefined,
            cardList,
            currentUserAccountID,
        );

        // Then bulk edit is unavailable, because Auth rejects edits of an unreported card expense from anyone but its cardholder
        expect(result).toBe(false);
    });

    it('returns true when the cardholder selects their own unreported managed card expenses', () => {
        // Given two unreported managed card expenses on a card the current user holds
        const {transaction1, transaction2, reports, policies, reportActions} = buildTestData();
        const cardID = 7002;
        const cardList: CardList = {[cardID]: createRandomCard(cardID, {accountID: currentUserAccountID})};
        const unreportedTransaction1: Transaction = {...transaction1, reportID: CONST.REPORT.UNREPORTED_REPORT_ID, managedCard: true, cardID};
        const unreportedTransaction2: Transaction = {...transaction2, reportID: CONST.REPORT.UNREPORTED_REPORT_ID, managedCard: true, cardID};

        // When checking whether both expenses can be bulk edited
        const result = canEditMultipleTransactions(
            [unreportedTransaction1, unreportedTransaction2],
            reportActions,
            reports,
            policies,
            undefined,
            false,
            undefined,
            cardList,
            currentUserAccountID,
        );

        // Then bulk edit stays available to the cardholder
        expect(result).toBe(true);
    });

    it('returns true when the card of unreported expenses that the user added is no longer in the card list', () => {
        // Given two unreported managed card expenses that the current user added, on a deactivated card that the card list no longer has
        const {transaction1, transaction2, reports, policies, reportActions} = buildTestData();
        const cardID = 7005;
        const unreportedTransaction1: Transaction = {...transaction1, reportID: CONST.REPORT.UNREPORTED_REPORT_ID, managedCard: true, cardID};
        const unreportedTransaction2: Transaction = {...transaction2, reportID: CONST.REPORT.UNREPORTED_REPORT_ID, managedCard: true, cardID};

        // When checking whether both expenses can be bulk edited
        const result = canEditMultipleTransactions([unreportedTransaction1, unreportedTransaction2], reportActions, reports, policies, undefined, false, undefined, {}, currentUserAccountID);

        // Then bulk edit stays available, because Auth still lets the cardholder edit expenses of a deactivated card
        expect(result).toBe(true);
    });

    it('returns false for unreported managed card expenses while the card list is not loaded', () => {
        // Given two unreported managed card expenses and no card list yet, and a viewer who did not add them
        const {transaction1, transaction2, reports, policies, reportActions} = buildTestData();
        const cardID = 7004;
        const unreportedTransaction1: Transaction = {...transaction1, reportID: CONST.REPORT.UNREPORTED_REPORT_ID, managedCard: true, cardID};
        const unreportedTransaction2: Transaction = {...transaction2, reportID: CONST.REPORT.UNREPORTED_REPORT_ID, managedCard: true, cardID};

        // When checking whether both expenses can be bulk edited
        const result = canEditMultipleTransactions([unreportedTransaction1, unreportedTransaction2], reportActions, reports, policies, undefined, false, undefined, undefined, 99);

        // Then bulk edit stays hidden until the card list loads, so an admin never sees an option that Auth rejects
        expect(result).toBe(false);
    });

    it('returns true when some transactions are unreported and others are reported editable expenses', () => {
        const {transaction1, transaction2, reports, policies, reportActions} = buildTestData();

        const unreportedTransaction2: Transaction = {...transaction2, reportID: CONST.REPORT.UNREPORTED_REPORT_ID};

        const result = canEditMultipleTransactions([transaction1, unreportedTransaction2], reportActions, reports, policies, undefined);

        expect(result).toBe(true);
    });

    it('returns true when selecting a reported split expense with editable coding fields', () => {
        const {transaction1, transaction2, reports, policies, reportActions} = buildTestData();

        const splitTransaction: Transaction = {...transaction2, comment: {source: CONST.IOU.TYPE.SPLIT}};

        const result = canEditMultipleTransactions([transaction1, splitTransaction], reportActions, reports, policies, undefined);
        expect(result).toBe(true);
    });

    it('returns true when selecting an unreported expense and a reported split expense', () => {
        const {transaction1, transaction2, reports, policies, reportActions} = buildTestData();

        const unreportedTransaction: Transaction = {...transaction1, reportID: CONST.REPORT.UNREPORTED_REPORT_ID};
        const splitTransaction: Transaction = {...transaction2, comment: {source: CONST.IOU.TYPE.SPLIT}};

        // Unreported first, split second
        const result = canEditMultipleTransactions([unreportedTransaction, splitTransaction], reportActions, reports, policies, undefined);
        expect(result).toBe(true);

        // Split first, unreported second
        const resultReversed = canEditMultipleTransactions([splitTransaction, unreportedTransaction], reportActions, reports, policies, undefined);
        expect(resultReversed).toBe(true);
    });

    it('returns true for an admin when selecting an unreported expense and an approved expense', () => {
        const {transaction1, transaction2, reports, policies, reportActions, report2} = buildTestData();

        const unreportedTransaction: Transaction = {...transaction1, reportID: CONST.REPORT.UNREPORTED_REPORT_ID};
        report2.stateNum = CONST.REPORT.STATE_NUM.APPROVED;
        report2.statusNum = CONST.REPORT.STATUS_NUM.APPROVED;

        const result = canEditMultipleTransactions([unreportedTransaction, transaction2], reportActions, reports, policies, undefined);
        expect(result).toBe(true);
    });

    it('considers workflow actions that exist only in the search snapshot when checking edit permissions', async () => {
        const approverAccountID = 99;
        const approverEmail = 'approver99@example.com';
        // canEditMoneyRequest resolves the submitter and the approver route from personal details and the policy
        await Onyx.merge(ONYXKEYS.PERSONAL_DETAILS_LIST, {
            [currentUserAccountID]: {accountID: currentUserAccountID, login: currentUserEmail},
            [approverAccountID]: {accountID: approverAccountID, login: approverEmail},
        });
        await waitForBatchedUpdates();

        // A submitted corporate report whose submitter is the current user and whose manager is the first-level approver
        const report: Report = {
            ...createExpenseReport(11),
            reportID: 'fwd-r1',
            policyID: 'fwd-p1',
            ownerAccountID: currentUserAccountID,
            managerID: approverAccountID,
            stateNum: CONST.REPORT.STATE_NUM.SUBMITTED,
            statusNum: CONST.REPORT.STATUS_NUM.SUBMITTED,
        };
        // Built literally (not via createRandomPolicy) so the approval routing is deterministic: with no approval mode set,
        // getSubmitToAccountID resolves the submitter's employeeList submitsTo, which must match the report's manager
        const policy: Policy = {
            id: 'fwd-p1',
            name: 'Forwarded check policy',
            role: CONST.POLICY.ROLE.USER,
            type: CONST.POLICY.TYPE.CORPORATE,
            owner: '',
            outputCurrency: 'USD',
            employeeList: {
                [currentUserEmail]: {
                    email: currentUserEmail,
                    role: CONST.POLICY.ROLE.USER,
                    submitsTo: approverEmail,
                },
            },
        };
        const transaction1: Transaction = {...createRandomTransaction(11), transactionID: 'fwd-t1', reportID: report.reportID, amount: 1000, managedCard: false};
        const transaction2: Transaction = {...createRandomTransaction(12), transactionID: 'fwd-t2', reportID: report.reportID, amount: 2000, managedCard: false};
        const iouAction1 = {
            ...createRandomReportAction(11),
            actionName: CONST.REPORT.ACTIONS.TYPE.IOU,
            actorAccountID: currentUserAccountID,
            reportID: report.reportID,
            originalMessage: {IOUTransactionID: transaction1.transactionID, type: CONST.IOU.REPORT_ACTION_TYPE.CREATE, amount: transaction1.amount, currency: transaction1.currency},
        };
        const iouAction2 = {
            ...createRandomReportAction(12),
            actionName: CONST.REPORT.ACTIONS.TYPE.IOU,
            actorAccountID: currentUserAccountID,
            reportID: report.reportID,
            originalMessage: {IOUTransactionID: transaction2.transactionID, type: CONST.IOU.REPORT_ACTION_TYPE.CREATE, amount: transaction2.amount, currency: transaction2.currency},
        };
        const submittedAction = {...createRandomReportAction(13), actionName: CONST.REPORT.ACTIONS.TYPE.SUBMITTED, created: '2026-06-01 10:00:00'};
        const forwardedAction = {...createRandomReportAction(14), actionName: CONST.REPORT.ACTIONS.TYPE.FORWARDED, created: '2026-06-01 11:00:00'};

        const reports: OnyxCollection<Report> = {[`${ONYXKEYS.COLLECTION.REPORT}${report.reportID}`]: report};
        const policies: OnyxCollection<Policy> = {[`${ONYXKEYS.COLLECTION.POLICY}${policy.id}`]: policy};
        // The Onyx collection holds only the IOU actions; the workflow history exists solely in the search snapshot
        const reportActions: OnyxCollection<ReportActions> = {
            [`${ONYXKEYS.COLLECTION.REPORT_ACTIONS}${report.reportID}`]: {
                [iouAction1.reportActionID]: iouAction1,
                [iouAction2.reportActionID]: iouAction2,
            },
        };
        const snapshotWithoutForward: SearchResults['data'] = {};
        snapshotWithoutForward[`${ONYXKEYS.COLLECTION.REPORT_ACTIONS}${report.reportID}`] = {[submittedAction.reportActionID]: submittedAction};
        const snapshotWithForward: SearchResults['data'] = {};
        snapshotWithForward[`${ONYXKEYS.COLLECTION.REPORT_ACTIONS}${report.reportID}`] = {
            [submittedAction.reportActionID]: submittedAction,
            [forwardedAction.reportActionID]: forwardedAction,
        };

        // When the snapshot shows no forward since the last submit, the submitter can still bulk edit
        expect(canEditMultipleTransactions([transaction1, transaction2], reportActions, reports, policies, undefined, false, snapshotWithoutForward)).toBe(true);

        // When the snapshot-only actions show the report was forwarded after the last submit, bulk editing must be blocked
        expect(canEditMultipleTransactions([transaction1, transaction2], reportActions, reports, policies, undefined, false, snapshotWithForward)).toBe(false);
    });
});
