import {renderHook} from '@testing-library/react-native';

import OnyxListItemProvider from '@components/OnyxListItemProvider';
import type * as SearchContext from '@components/Search/SearchContext';

import useHasEditableExpense from '@hooks/useHasEditableExpense';
import useTransactionInlineEdit from '@hooks/useTransactionInlineEdit';

import initOnyxDerivedValues from '@userActions/OnyxDerived';

import CONST from '@src/CONST';
import ONYXKEYS from '@src/ONYXKEYS';
import type {Policy, Report, ReportAction, SearchResults, Transaction} from '@src/types/onyx';

import Onyx from 'react-native-onyx';

import waitForBatchedUpdates from '../../utils/waitForBatchedUpdates';

let mockSnapshotData: SearchResults['data'] | undefined;
jest.mock('@components/Search/SearchContext', () => ({
    ...jest.requireActual<typeof SearchContext>('@components/Search/SearchContext'),
    useSearchResultsContext: () => ({currentSearchResults: mockSnapshotData ? {data: mockSnapshotData} : undefined}),
}));

const ACCOUNT_ID = 1;
const OTHER_ACCOUNT_ID = 2;
const POLICY_ID = 'policy1';
const REPORT_ID = 'report1';
const CHAT_REPORT_ID = 'chat1';
const THREAD_REPORT_ID = 'thread1';
const TRANSACTION_ID = 'transaction1';
const ACTION_ID = 'action1';

type Fixture = {
    transaction: Transaction;
    report?: Report;
    reportAction?: ReportAction;
    policy?: Policy;
    threadReport?: Report;
};

function buildPolicy(role: Policy['role']): Policy {
    return {id: POLICY_ID, name: 'Workspace', role, type: CONST.POLICY.TYPE.TEAM, owner: 'owner@test.com', outputCurrency: CONST.CURRENCY.USD};
}

function buildTransaction(overrides: Partial<Transaction> = {}): Transaction {
    return {transactionID: TRANSACTION_ID, reportID: REPORT_ID, amount: -1000, currency: CONST.CURRENCY.USD, created: '2026-12-01', merchant: 'Coffee shop', comment: {}, ...overrides};
}

function buildReport(overrides: Partial<Report> = {}): Report {
    return {
        reportID: REPORT_ID,
        type: CONST.REPORT.TYPE.EXPENSE,
        policyID: POLICY_ID,
        chatReportID: CHAT_REPORT_ID,
        ownerAccountID: ACCOUNT_ID,
        managerID: OTHER_ACCOUNT_ID,
        stateNum: CONST.REPORT.STATE_NUM.OPEN,
        statusNum: CONST.REPORT.STATUS_NUM.OPEN,
        ...overrides,
    };
}

function buildReportAction(overrides: Partial<ReportAction> = {}, type: string = CONST.IOU.REPORT_ACTION_TYPE.CREATE): ReportAction {
    return {
        reportActionID: ACTION_ID,
        reportID: REPORT_ID,
        actionName: CONST.REPORT.ACTIONS.TYPE.IOU,
        actorAccountID: ACCOUNT_ID,
        childReportID: THREAD_REPORT_ID,
        created: '2026-12-01 00:00:00.000',
        originalMessage: {IOUTransactionID: TRANSACTION_ID, IOUReportID: REPORT_ID, type, amount: 1000, currency: CONST.CURRENCY.USD},
        message: [{type: 'COMMENT', html: '$10.00 expense', text: '$10.00 expense'}],
        ...overrides,
    } as ReportAction;
}

/** Loads the same expense both live and into the Search snapshot, the way a Search row sees it */
async function load({transaction, report, reportAction, policy, threadReport}: Fixture) {
    const data: SearchResults['data'] = {};
    data[`${ONYXKEYS.COLLECTION.TRANSACTION}${transaction.transactionID}`] = transaction;
    await Onyx.set(`${ONYXKEYS.COLLECTION.TRANSACTION}${transaction.transactionID}`, transaction);
    if (report) {
        data[`${ONYXKEYS.COLLECTION.REPORT}${report.reportID}`] = report;
        await Onyx.set(`${ONYXKEYS.COLLECTION.REPORT}${report.reportID}`, report);
    }
    if (reportAction) {
        data[`${ONYXKEYS.COLLECTION.REPORT_ACTIONS}${REPORT_ID}`] = {[reportAction.reportActionID]: reportAction};
        await Onyx.set(`${ONYXKEYS.COLLECTION.REPORT_ACTIONS}${REPORT_ID}`, {[reportAction.reportActionID]: reportAction});
    }
    if (policy) {
        data[`${ONYXKEYS.COLLECTION.POLICY}${policy.id}`] = policy;
        await Onyx.set(`${ONYXKEYS.COLLECTION.POLICY}${policy.id}`, policy);
    }
    if (threadReport) {
        data[`${ONYXKEYS.COLLECTION.REPORT}${threadReport.reportID}`] = threadReport;
        await Onyx.set(`${ONYXKEYS.COLLECTION.REPORT}${threadReport.reportID}`, threadReport);
    }
    mockSnapshotData = data;
    await waitForBatchedUpdates();
    return reportAction;
}

async function getRowAnswer(linkedReportAction: ReportAction | undefined) {
    const {result} = renderHook(() => useTransactionInlineEdit({transactionID: TRANSACTION_ID, linkedReportAction}), {wrapper: OnyxListItemProvider});
    await waitForBatchedUpdates();
    return result.current.canEditMerchant || result.current.canEditDescription;
}

async function getEditModeAnswer() {
    const {result} = renderHook(() => useHasEditableExpense());
    return result.current();
}

const CASES: Array<{name: string; expected: boolean; fixture: () => Fixture}> = [
    {name: 'an unreported expense', expected: true, fixture: () => ({transaction: buildTransaction({reportID: CONST.REPORT.UNREPORTED_REPORT_ID})})},
    {
        name: 'an unreported distance expense, whose merchant is locked',
        expected: true,
        fixture: () => ({transaction: buildTransaction({reportID: CONST.REPORT.UNREPORTED_REPORT_ID, iouRequestType: CONST.IOU.REQUEST_TYPE.DISTANCE})}),
    },
    {
        name: 'an expense on an open report of a workspace the user admins',
        expected: true,
        fixture: () => ({transaction: buildTransaction(), report: buildReport(), reportAction: buildReportAction(), policy: buildPolicy(CONST.POLICY.ROLE.ADMIN)}),
    },
    {
        name: 'the user’s own expense on an open report, where the approval rules decide',
        expected: true,
        fixture: () => ({transaction: buildTransaction(), report: buildReport(), reportAction: buildReportAction(), policy: buildPolicy(CONST.POLICY.ROLE.USER)}),
    },
    {
        name: 'someone else’s expense on an approved report',
        expected: false,
        fixture: () => ({
            transaction: buildTransaction(),
            report: buildReport({ownerAccountID: OTHER_ACCOUNT_ID, stateNum: CONST.REPORT.STATE_NUM.APPROVED, statusNum: CONST.REPORT.STATUS_NUM.APPROVED}),
            reportAction: buildReportAction({actorAccountID: OTHER_ACCOUNT_ID}),
            policy: buildPolicy(CONST.POLICY.ROLE.USER),
        }),
    },
    {
        name: 'an expense whose money request action is a payment',
        expected: false,
        fixture: () => ({
            transaction: buildTransaction(),
            report: buildReport(),
            reportAction: buildReportAction({}, CONST.IOU.REPORT_ACTION_TYPE.PAY),
            policy: buildPolicy(CONST.POLICY.ROLE.ADMIN),
        }),
    },
    {
        name: 'an expense whose thread the user can only read',
        expected: false,
        fixture: () => ({
            transaction: buildTransaction(),
            report: buildReport(),
            reportAction: buildReportAction(),
            policy: buildPolicy(CONST.POLICY.ROLE.ADMIN),
            threadReport: {reportID: THREAD_REPORT_ID, parentReportID: REPORT_ID, parentReportActionID: ACTION_ID, permissions: [CONST.REPORT.PERMISSIONS.READ]},
        }),
    },
    {
        name: 'a reported expense without its money request action',
        expected: false,
        fixture: () => ({transaction: buildTransaction(), report: buildReport(), policy: buildPolicy(CONST.POLICY.ROLE.USER)}),
    },
];

describe('edit mode and the rows agree on which expenses can be edited', () => {
    beforeAll(() => {
        Onyx.init({keys: ONYXKEYS});
        initOnyxDerivedValues();
    });

    beforeEach(async () => {
        mockSnapshotData = undefined;
        await Onyx.clear();
        await Onyx.multiSet({[ONYXKEYS.SESSION]: {accountID: ACCOUNT_ID, email: 'user@test.com'}, [ONYXKEYS.NVP_ACTIVE_POLICY_ID]: POLICY_ID});
        await waitForBatchedUpdates();
    });

    it.each(CASES)('$name', async ({expected, fixture}) => {
        // Given an expense the Search table shows
        const linkedReportAction = await load(fixture());

        // When the row works out its editable cells, and edit mode checks the same expense on Edit
        const rowAnswer = await getRowAnswer(linkedReportAction);
        const editModeAnswer = await getEditModeAnswer();

        // Then both give the same answer, so Edit never says there is nothing to edit while a row would open, or the other way round
        expect(rowAnswer).toBe(expected);
        expect(editModeAnswer).toBe(rowAnswer);
    });
});
