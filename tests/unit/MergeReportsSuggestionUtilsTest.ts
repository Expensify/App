import shouldSuggestMergeReports from '@libs/shouldSuggestMergeReports';

import CONST from '@src/CONST';
import ONYXKEYS from '@src/ONYXKEYS';
import type {Policy, PolicyReportField, Report, ReportAction, ReportActions, Transaction} from '@src/types/onyx';

import createRandomPolicy from '../utils/collections/policies';
import createRandomTransaction from '../utils/collections/transaction';
import createMock from '../utils/createMock';

// This unit test has no native HybridApp module, which ReportUtils loads through Navigation and Log.
jest.mock('@expensify/react-native-hybrid-app', () => ({__esModule: true, default: {isHybridApp: () => false}}));

const CURRENT_USER_ACCOUNT_ID = 1;
const POLICY_ID = 'policy1';
const SOURCE_REPORT_ID = 'report1';
const DESTINATION_REPORT_ID = 'report2';

function createReport(reportID: string, overrides: Partial<Report> = {}): Report {
    return createMock<Report>({
        reportID,
        type: CONST.REPORT.TYPE.EXPENSE,
        ownerAccountID: CURRENT_USER_ACCOUNT_ID,
        policyID: POLICY_ID,
        stateNum: CONST.REPORT.STATE_NUM.OPEN,
        statusNum: CONST.REPORT.STATUS_NUM.OPEN,
        transactionCount: 2,
        isWaitingOnBankAccount: false,
        ...overrides,
    });
}

function createTransaction(transactionID: string, reportID = SOURCE_REPORT_ID): Transaction {
    return {...createRandomTransaction(Number(transactionID)), transactionID, reportID};
}

function createParams() {
    const sourceReport = createReport(SOURCE_REPORT_ID);
    const destinationReport = createReport(DESTINATION_REPORT_ID);
    const selectedTransactions = [createTransaction('1'), createTransaction('2')];
    const policy = createMock<Policy>({
        ...createRandomPolicy(1, CONST.POLICY.TYPE.TEAM),
        id: POLICY_ID,
        role: CONST.POLICY.ROLE.ADMIN,
        areReportFieldsEnabled: false,
    });

    return {
        sourceReport,
        destinationReport,
        selectedTransactionIDs: selectedTransactions.map((transaction) => transaction.transactionID),
        selectedTransactions,
        allTransactions: undefined,
        currentUserAccountID: CURRENT_USER_ACCOUNT_ID,
        reportOwnerLogin: 'owner@example.com',
        policy,
        rules: undefined,
        reportNameValuePairs: undefined,
        sourceReportExportData: {
            liveReport: sourceReport,
            liveReportActions: {},
            snapshotReport: undefined as Report | undefined,
            snapshotReportActions: undefined as ReportActions | undefined,
        },
        destinationReportExportData: {
            liveReport: destinationReport,
            liveReportActions: {},
            snapshotReport: undefined as Report | undefined,
            snapshotReportActions: undefined as ReportActions | undefined,
        },
        isTrainingDismissed: false,
        shouldSuppressPromotionalUI: false,
    };
}

describe('shouldSuggestMergeReports', () => {
    it('suggests merging when every expense from one eligible report is explicitly selected', () => {
        // Given every counted transaction from one mergeable source report is selected
        const params = createParams();

        // When suggestion eligibility is checked
        const result = shouldSuggestMergeReports(params);

        // Then the merge suggestion is shown
        expect(result).toBe(true);
    });

    it.each([
        ['the selected count is partial', (params: ReturnType<typeof createParams>) => ({...params, selectedTransactionIDs: ['1'], selectedTransactions: [params.selectedTransactions[0]]})],
        ['a selected transaction is missing', (params: ReturnType<typeof createParams>) => ({...params, selectedTransactions: [params.selectedTransactions[0]]})],
        ['a transaction ID is duplicated', (params: ReturnType<typeof createParams>) => ({...params, selectedTransactionIDs: ['1', '1']})],
        [
            'the selection spans source reports',
            (params: ReturnType<typeof createParams>) => ({...params, selectedTransactions: [params.selectedTransactions[0], createTransaction('2', 'report3')]}),
        ],
        ['training was already dismissed', (params: ReturnType<typeof createParams>) => ({...params, isTrainingDismissed: true})],
        ['promotional UI is suppressed', (params: ReturnType<typeof createParams>) => ({...params, shouldSuppressPromotionalUI: true})],
        [
            'the reports fail merge rules',
            (params: ReturnType<typeof createParams>) => ({...params, destinationReport: createReport(DESTINATION_REPORT_ID, {ownerAccountID: CURRENT_USER_ACCOUNT_ID + 1})}),
        ],
    ])('does not suggest merging when %s', (_description, modifyParams) => {
        // Given an otherwise eligible move with one disqualifying condition
        const params = modifyParams(createParams());

        // When suggestion eligibility is checked
        const result = shouldSuggestMergeReports(params);

        // Then the existing move flow continues without training
        expect(result).toBe(false);
    });

    it('ignores deleted and unrelated expenses when Search has only partially hydrated the selection', () => {
        // Given one selected expense is only in Search, and a third expense is leaving the source
        const params = createParams();
        const allTransactions = {
            [`${ONYXKEYS.COLLECTION.TRANSACTION}1`]: params.selectedTransactions[0],
            [`${ONYXKEYS.COLLECTION.TRANSACTION}3`]: {...createTransaction('3'), pendingAction: CONST.RED_BRICK_ROAD_PENDING_ACTION.DELETE},
            [`${ONYXKEYS.COLLECTION.TRANSACTION}4`]: createTransaction('4', DESTINATION_REPORT_ID),
        };

        // When checking the selection against the available live data
        const result = shouldSuggestMergeReports({...params, allTransactions});

        // Then no active source expense is left behind
        expect(result).toBe(true);
    });

    it('does not suggest merging when report fields differ', () => {
        // Given mergeable reports with different visible report field values
        const params = createParams();
        const policyField = createMock<PolicyReportField>({
            fieldID: 'field1',
            name: 'Project',
            type: CONST.REPORT_FIELD_TYPES.TEXT,
            target: CONST.REPORT_FIELD_TARGETS.EXPENSE,
            value: '',
            defaultValue: '',
            deletable: true,
        });
        params.policy.areReportFieldsEnabled = true;
        params.policy.fieldList = {field1: policyField};
        params.sourceReport.fieldList = {field1: {...policyField, value: 'Alpha'}};
        params.destinationReport.fieldList = {field1: {...policyField, value: 'Beta'}};

        // When suggestion eligibility is checked
        const result = shouldSuggestMergeReports(params);

        // Then the suggestion does not bypass the existing mismatch protection
        expect(result).toBe(false);
    });

    it.each(['sourceReport', 'destinationReport'] as const)('does not suggest merging when the %s was exported', (reportKey) => {
        // Given one report has a pending accounting export
        const params = createParams();
        params[reportKey].pendingFields = {export: CONST.RED_BRICK_ROAD_PENDING_ACTION.ADD};

        // When suggestion eligibility is checked
        const result = shouldSuggestMergeReports(params);

        // Then the suggestion does not bypass the existing export warning
        expect(result).toBe(false);
    });

    it.each(['sourceReport', 'destinationReport'] as const)('does not suggest merging when the %s is pending deletion', (reportKey) => {
        // Given one selected report is already being deleted and cannot safely participate in another optimistic action
        const params = createParams();
        params[reportKey].pendingAction = CONST.RED_BRICK_ROAD_PENDING_ACTION.DELETE;

        // When suggestion eligibility is checked before the queued deletion resolves
        const result = shouldSuggestMergeReports(params);

        // Then the existing move flow continues without merging a report that is disappearing
        expect(result).toBe(false);
    });

    it('does not suggest merging when only the snapshot contains export history', () => {
        // Given live actions are present but only the snapshot retains the legacy export action
        const params = createParams();
        const exportAction = createMock<ReportAction<typeof CONST.REPORT.ACTIONS.TYPE.EXPORTED_TO_INTEGRATION>>({
            actionName: CONST.REPORT.ACTIONS.TYPE.EXPORTED_TO_INTEGRATION,
            reportActionID: 'export-action',
            created: '2026-01-01 00:00:00.000',
            message: {html: '', text: '', markedManually: true},
        });
        params.sourceReportExportData.snapshotReport = createReport(SOURCE_REPORT_ID);
        params.sourceReportExportData.snapshotReportActions = {[exportAction.reportActionID]: exportAction};

        // When suggestion eligibility is checked
        const result = shouldSuggestMergeReports(params);

        // Then snapshot export history still prevents bypassing the existing warning
        expect(result).toBe(false);
    });
});
