import {renderHook} from '@testing-library/react-native';

import useShowNotFoundPageInIOUStep from '@hooks/useShowNotFoundPageInIOUStep';

import CONST from '@src/CONST';
import ONYXKEYS from '@src/ONYXKEYS';
import type {Report, ReportAction, Transaction} from '@src/types/onyx';

import Onyx from 'react-native-onyx';

import createRandomReportAction from '../../utils/collections/reportActions';
import {createRandomReport} from '../../utils/collections/reports';
import createRandomTransaction from '../../utils/collections/transaction';

describe('useShowNotFoundPageInIOUStep', () => {
    beforeAll(() => {
        Onyx.init({
            keys: ONYXKEYS,
            evictableKeys: [ONYXKEYS.COLLECTION.REPORT_ACTIONS],
        });
    });

    it('should return false for report approver/manager', async () => {
        // Given an expense report and current user as the approver
        const currentUserAccountID = 123;
        // Report ID 0 is the unreported expense ID, so this report takes another index to hold a reported expense
        const iouReport: Report = {
            ...createRandomReport(2, undefined),
            type: CONST.REPORT.TYPE.EXPENSE,
            managerID: currentUserAccountID,
        };
        const moneyRequestAction: ReportAction = {
            ...createRandomReportAction(3),
            actionName: CONST.REPORT.ACTIONS.TYPE.IOU,
            reportID: iouReport.reportID,
            originalMessage: {
                type: CONST.IOU.REPORT_ACTION_TYPE.CREATE,
            },
        };
        const transactionThread: Report = {
            ...createRandomReport(1, undefined),
            parentReportID: iouReport.reportID,
            parentReportActionID: moneyRequestAction.reportActionID,
        };
        const transaction: Transaction = {
            ...createRandomTransaction(3),
            reportID: iouReport.reportID,
        };
        await Onyx.merge(ONYXKEYS.SESSION, {accountID: currentUserAccountID});
        await Onyx.merge(`${ONYXKEYS.COLLECTION.REPORT}${iouReport.reportID}`, iouReport);
        await Onyx.merge(`${ONYXKEYS.COLLECTION.REPORT_ACTIONS}${transactionThread.parentReportID}`, {
            [moneyRequestAction.reportActionID]: moneyRequestAction,
        });

        // Then not found page should not be shown when editing the expense
        const {result} = renderHook(() => useShowNotFoundPageInIOUStep(CONST.IOU.ACTION.EDIT, CONST.IOU.TYPE.CREATE, undefined, transactionThread, transaction));
        expect(result.current).toBe(false);
    });

    it('should show the not found page for the submitter when the report was forwarded since the last submit', async () => {
        // Given a corporate policy where the current user submits to an approver, and a submitted expense report owned by the current user
        const currentUserAccountID = 124;
        const currentUserEmail = 'submitter@vikings.net';
        const approverAccountID = 125;
        const approverEmail = 'approver@vikings.net';
        const policyID = 'forwarded-hook-policy';
        const policy = {
            id: policyID,
            type: CONST.POLICY.TYPE.CORPORATE,
            role: CONST.POLICY.ROLE.USER,
            name: 'Corporate policy',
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
        const iouReport: Report = {
            ...createRandomReport(10, undefined),
            type: CONST.REPORT.TYPE.EXPENSE,
            policyID,
            ownerAccountID: currentUserAccountID,
            managerID: approverAccountID,
            stateNum: CONST.REPORT.STATE_NUM.SUBMITTED,
            statusNum: CONST.REPORT.STATUS_NUM.SUBMITTED,
        };
        const moneyRequestAction: ReportAction = {
            ...createRandomReportAction(11),
            actionName: CONST.REPORT.ACTIONS.TYPE.IOU,
            reportID: iouReport.reportID,
            actorAccountID: currentUserAccountID,
            originalMessage: {
                type: CONST.IOU.REPORT_ACTION_TYPE.CREATE,
            },
        };
        const submittedAction: ReportAction = {
            ...createRandomReportAction(12),
            actionName: CONST.REPORT.ACTIONS.TYPE.SUBMITTED,
            created: '2026-04-21 17:00:00',
        };
        const forwardedAction: ReportAction = {
            ...createRandomReportAction(13),
            actionName: CONST.REPORT.ACTIONS.TYPE.FORWARDED,
            created: '2026-04-21 17:10:00',
        };
        const transactionThread: Report = {
            ...createRandomReport(14, undefined),
            policyID,
            parentReportID: iouReport.reportID,
            parentReportActionID: moneyRequestAction.reportActionID,
        };
        const transaction: Transaction = {
            ...createRandomTransaction(15),
            reportID: iouReport.reportID,
        };

        await Onyx.merge(ONYXKEYS.SESSION, {accountID: currentUserAccountID, email: currentUserEmail});
        await Onyx.merge(ONYXKEYS.PERSONAL_DETAILS_LIST, {
            [currentUserAccountID]: {accountID: currentUserAccountID, login: currentUserEmail},
            [approverAccountID]: {accountID: approverAccountID, login: approverEmail},
        });
        await Onyx.merge(`${ONYXKEYS.COLLECTION.POLICY}${policyID}`, policy);
        await Onyx.merge(`${ONYXKEYS.COLLECTION.REPORT}${iouReport.reportID}`, iouReport);
        await Onyx.merge(`${ONYXKEYS.COLLECTION.REPORT_ACTIONS}${iouReport.reportID}`, {
            [moneyRequestAction.reportActionID]: moneyRequestAction,
            [submittedAction.reportActionID]: submittedAction,
        });

        // Then the submitter can still edit while the report has not been forwarded, so no not-found page
        const {result, rerender} = renderHook(() => useShowNotFoundPageInIOUStep(CONST.IOU.ACTION.EDIT, CONST.IOU.TYPE.CREATE, undefined, transactionThread, transaction));
        expect(result.current).toBe(false);

        // When the report is forwarded after the last submit, the submitter loses edit access and the not-found page is shown
        await Onyx.merge(`${ONYXKEYS.COLLECTION.REPORT_ACTIONS}${iouReport.reportID}`, {
            [forwardedAction.reportActionID]: forwardedAction,
        });
        rerender(undefined);
        expect(result.current).toBe(true);
    });

    it('should show the not found page for the submitter when the expense report and its policy are archived', async () => {
        // Given a corporate policy and a submitted expense report owned by the current user, which the submitter can edit
        const currentUserAccountID = 134;
        const currentUserEmail = 'archived-submitter@vikings.net';
        const approverAccountID = 135;
        const approverEmail = 'archived-approver@vikings.net';
        const policyID = 'archived-hook-policy';
        const policy = {
            id: policyID,
            type: CONST.POLICY.TYPE.CORPORATE,
            role: CONST.POLICY.ROLE.USER,
            name: 'Corporate policy',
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
        const iouReport: Report = {
            ...createRandomReport(20, undefined),
            type: CONST.REPORT.TYPE.EXPENSE,
            policyID,
            ownerAccountID: currentUserAccountID,
            managerID: approverAccountID,
            stateNum: CONST.REPORT.STATE_NUM.SUBMITTED,
            statusNum: CONST.REPORT.STATUS_NUM.SUBMITTED,
        };
        const moneyRequestAction: ReportAction = {
            ...createRandomReportAction(21),
            actionName: CONST.REPORT.ACTIONS.TYPE.IOU,
            reportID: iouReport.reportID,
            actorAccountID: currentUserAccountID,
            originalMessage: {
                type: CONST.IOU.REPORT_ACTION_TYPE.CREATE,
            },
        };
        const submittedAction: ReportAction = {
            ...createRandomReportAction(22),
            actionName: CONST.REPORT.ACTIONS.TYPE.SUBMITTED,
            created: '2026-04-21 17:00:00',
        };
        const transactionThread: Report = {
            ...createRandomReport(23, undefined),
            policyID,
            parentReportID: iouReport.reportID,
            parentReportActionID: moneyRequestAction.reportActionID,
        };
        const transaction: Transaction = {
            ...createRandomTransaction(24),
            reportID: iouReport.reportID,
        };

        await Onyx.merge(ONYXKEYS.SESSION, {accountID: currentUserAccountID, email: currentUserEmail});
        await Onyx.merge(ONYXKEYS.PERSONAL_DETAILS_LIST, {
            [currentUserAccountID]: {accountID: currentUserAccountID, login: currentUserEmail},
            [approverAccountID]: {accountID: approverAccountID, login: approverEmail},
        });
        await Onyx.merge(`${ONYXKEYS.COLLECTION.POLICY}${policyID}`, policy);
        await Onyx.merge(`${ONYXKEYS.COLLECTION.REPORT}${iouReport.reportID}`, iouReport);
        await Onyx.merge(`${ONYXKEYS.COLLECTION.REPORT_ACTIONS}${iouReport.reportID}`, {
            [moneyRequestAction.reportActionID]: moneyRequestAction,
            [submittedAction.reportActionID]: submittedAction,
        });

        // Then the submitter can edit while the expense report is not archived, so no not-found page
        const {result, rerender} = renderHook(() => useShowNotFoundPageInIOUStep(CONST.IOU.ACTION.EDIT, CONST.IOU.TYPE.CREATE, undefined, transactionThread, transaction));
        expect(result.current).toBe(false);

        // When only the expense report becomes archived, as after a workspace delete, the edit page still opens, because Auth accepts the edit
        await Onyx.merge(`${ONYXKEYS.COLLECTION.REPORT_NAME_VALUE_PAIRS}${iouReport.reportID}`, {private_isArchived: '2026-04-22 10:00:00'});
        rerender(undefined);
        expect(result.current).toBe(false);

        // When the policy is archived too, the edit page must not open, because Auth rejects edits on an archived report in an archived policy
        await Onyx.merge(`${ONYXKEYS.COLLECTION.POLICY}${policyID}`, {archivedDate: '2026-04-22 10:00:00'});
        rerender(undefined);
        expect(result.current).toBe(true);
    });

    describe('an unreported expense of another member that a card admin looks at', () => {
        const currentUserAccountID = 200;
        const cardholderAccountID = 201;

        // Sets up the current user as an admin who opens the expense the cardholder tracked in their own self DM, and returns what the hook needs
        const setUpCardholderExpense = async (id: number, managedCard: boolean) => {
            const selfDMReport: Report = {
                ...createRandomReport(id, CONST.REPORT.CHAT_TYPE.SELF_DM),
                ownerAccountID: cardholderAccountID,
                stateNum: CONST.REPORT.STATE_NUM.OPEN,
                statusNum: CONST.REPORT.STATUS_NUM.OPEN,
            };
            const trackExpenseAction: ReportAction = {
                ...createRandomReportAction(id),
                actionName: CONST.REPORT.ACTIONS.TYPE.IOU,
                reportID: selfDMReport.reportID,
                actorAccountID: cardholderAccountID,
                originalMessage: {
                    type: CONST.IOU.REPORT_ACTION_TYPE.TRACK,
                },
            };
            const transactionThread: Report = {
                ...createRandomReport(id + 1000, undefined),
                parentReportID: selfDMReport.reportID,
                parentReportActionID: trackExpenseAction.reportActionID,
            };
            const transaction: Transaction = {
                ...createRandomTransaction(id),
                reportID: CONST.REPORT.UNREPORTED_REPORT_ID,
                managedCard,
            };

            await Onyx.merge(ONYXKEYS.SESSION, {accountID: currentUserAccountID});
            await Onyx.merge(`${ONYXKEYS.COLLECTION.REPORT}${selfDMReport.reportID}`, selfDMReport);
            await Onyx.merge(`${ONYXKEYS.COLLECTION.REPORT_ACTIONS}${selfDMReport.reportID}`, {
                [trackExpenseAction.reportActionID]: trackExpenseAction,
            });

            return {transactionThread, transaction};
        };

        it('should not show the not found page of the report step for an expense from a managed card', async () => {
            // Given a card admin who opens the report step of an unreported managed card expense that belongs to another member
            const {transactionThread, transaction} = await setUpCardholderExpense(98201, true);

            // When the hook checks the report step
            const {result} = renderHook(() =>
                useShowNotFoundPageInIOUStep(CONST.IOU.ACTION.EDIT, CONST.IOU.TYPE.CREATE, undefined, transactionThread, transaction, CONST.EDIT_REQUEST_FIELD.REPORT),
            );

            // Then the page opens, because Auth lets a card admin move the expense even though they cannot edit its details
            expect(result.current).toBe(false);
        });

        it('should still show the not found page of the other steps for an expense from a managed card', async () => {
            // Given the same expense, opened on a step that edits its details
            const {transactionThread, transaction} = await setUpCardholderExpense(98202, true);

            // When the hook checks a step that does not name the report field
            const {result} = renderHook(() => useShowNotFoundPageInIOUStep(CONST.IOU.ACTION.EDIT, CONST.IOU.TYPE.CREATE, undefined, transactionThread, transaction));

            // Then the page is not found, because Auth rejects detail edits from anyone but the cardholder
            expect(result.current).toBe(true);
        });

        it('should still show the not found page of the report step for an expense that is not from a managed card', async () => {
            // Given an unreported expense that is not from a managed card, which belongs to another member
            const {transactionThread, transaction} = await setUpCardholderExpense(98203, false);

            // When the hook checks the report step
            const {result} = renderHook(() =>
                useShowNotFoundPageInIOUStep(CONST.IOU.ACTION.EDIT, CONST.IOU.TYPE.CREATE, undefined, transactionThread, transaction, CONST.EDIT_REQUEST_FIELD.REPORT),
            );

            // Then the page is not found, because only expenses from a managed card skip the normal edit check
            expect(result.current).toBe(true);
        });
    });
});
