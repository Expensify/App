import shouldSuggestMergeReports, {canHaveFullSourceReportSelection, getCurrentMergeSelection} from '@libs/shouldSuggestMergeReports';

import CONST from '@src/CONST';
import ONYXKEYS from '@src/ONYXKEYS';
import type {PersonalDetails, Policy, PolicyReportField, Report, ReportAction, Transaction} from '@src/types/onyx';
import type SearchResults from '@src/types/onyx/SearchResults';

import createRandomPolicy from '../utils/collections/policies';
import createRandomTransaction from '../utils/collections/transaction';
import createMock from '../utils/createMock';

// This unit test has no native HybridApp module, which ReportUtils loads through Navigation and Log.
jest.mock('@expensify/react-native-hybrid-app', () => ({__esModule: true, default: {isHybridApp: () => false}}));

const CURRENT_USER_ACCOUNT_ID = 1;
const MANAGER_USER_ACCOUNT_ID = 2;
const POLICY_ID = 'policy1';
const SOURCE_REPORT_ID = 'report1';
const DESTINATION_REPORT_ID = 'report2';

function createReport(reportID: string, overrides: Partial<Report> = {}): Report {
    return createMock<Report>({
        reportID,
        type: CONST.REPORT.TYPE.EXPENSE,
        ownerAccountID: CURRENT_USER_ACCOUNT_ID,
        managerID: MANAGER_USER_ACCOUNT_ID,
        policyID: POLICY_ID,
        stateNum: CONST.REPORT.STATE_NUM.OPEN,
        statusNum: CONST.REPORT.STATUS_NUM.OPEN,
        transactionCount: 2,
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
        personalDetails: {
            [CURRENT_USER_ACCOUNT_ID]: createMock<PersonalDetails>({login: 'owner@example.com'}),
            [MANAGER_USER_ACCOUNT_ID]: createMock<PersonalDetails>({login: 'manager@example.com'}),
        },
        allPolicies: {[`${ONYXKEYS.COLLECTION.POLICY}${POLICY_ID}`]: policy},
        allReportActions: {},
        rules: undefined,
        reportNameValuePairs: undefined,
        searchData: undefined,
    };
}

describe('getCurrentMergeSelection', () => {
    it('uses live edits without restoring removed expenses from Search', () => {
        // Given an updated expense, a removed expense and two expenses that were never in live Onyx
        const selectedTransactions = ['1', '2', '3', '4'].map((id) => createTransaction(id));
        const initialTransactions = {
            [`${ONYXKEYS.COLLECTION.TRANSACTION}1`]: selectedTransactions[0],
            [`${ONYXKEYS.COLLECTION.TRANSACTION}2`]: selectedTransactions[1],
        };
        const liveExpense = {...selectedTransactions[0], amount: 100};
        const currentTransactions = {[`${ONYXKEYS.COLLECTION.TRANSACTION}1`]: liveExpense};
        const searchExpense = {...selectedTransactions[2], amount: 200};
        const searchData: SearchResults['data'] = {};
        searchData[`${ONYXKEYS.COLLECTION.TRANSACTION}1`] = selectedTransactions[0];
        searchData[`${ONYXKEYS.COLLECTION.TRANSACTION}2`] = selectedTransactions[1];
        searchData[`${ONYXKEYS.COLLECTION.TRANSACTION}3`] = searchExpense;

        // When resolving the selection at confirmation
        const selection = getCurrentMergeSelection({selectedTransactions, initialTransactions, currentTransactions, searchData});

        // Then live edits win, removed expenses stay removed, and Search-only expenses keep their latest available data
        expect(selection).toEqual([liveExpense, searchExpense, selectedTransactions[3]]);
    });
});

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
        const policy = params.allPolicies[`${ONYXKEYS.COLLECTION.POLICY}${POLICY_ID}`];
        policy.areReportFieldsEnabled = true;
        policy.fieldList = {field1: policyField};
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

    it.each(['sourceReport', 'destinationReport'] as const)('does not consider %s mergeable while its preview is pending deletion', (reportKey) => {
        // Given the report itself is not marked for deletion but its preview is
        const params = createParams();
        params[reportKey].pendingFields = {preview: CONST.RED_BRICK_ROAD_PENDING_ACTION.DELETE};

        // When the initial and full selection checks run
        const canReadMergeData = canHaveFullSourceReportSelection(params);
        const canSuggestMerge = shouldSuggestMergeReports(params);

        // Then neither check allows a merge with the disappearing report
        expect(canReadMergeData).toBe(false);
        expect(canSuggestMerge).toBe(false);
    });

    it('does not let a matching Search snapshot hide a live workspace change', () => {
        // Given Search still shows both reports in the same workspace
        const params = createParams();
        const searchData: SearchResults['data'] = {};
        searchData[`${ONYXKEYS.COLLECTION.REPORT}${SOURCE_REPORT_ID}`] = params.sourceReport;
        searchData[`${ONYXKEYS.COLLECTION.REPORT}${DESTINATION_REPORT_ID}`] = params.destinationReport;

        // When the live destination has moved to a different workspace
        const destinationReport = {...params.destinationReport, policyID: 'other'};
        const result = shouldSuggestMergeReports({...params, destinationReport, searchData});

        // Then the ordinary move remains available but a cross-workspace merge is not offered
        expect(result).toBe(false);
    });

    it.each([SOURCE_REPORT_ID, DESTINATION_REPORT_ID])('blocks a merge when only the snapshot shows a pending payment for %s', (reportID) => {
        // Given an admin can merge both approved reports until Search reveals a pending payment
        const params = createParams();
        const approved = {stateNum: CONST.REPORT.STATE_NUM.APPROVED, statusNum: CONST.REPORT.STATUS_NUM.APPROVED};
        params.sourceReport = createReport(SOURCE_REPORT_ID, approved);
        params.destinationReport = createReport(DESTINATION_REPORT_ID, approved);
        expect(shouldSuggestMergeReports(params)).toBe(true);
        const searchData: SearchResults['data'] = {};
        searchData[`${ONYXKEYS.COLLECTION.REPORT}${reportID}`] = {...createReport(reportID, approved), isWaitingOnBankAccount: true};

        // When moving all expenses triggers the merge suggestion check
        const result = shouldSuggestMergeReports({...params, searchData});

        // Then the pending payment prevents the suggestion even without a live name value pair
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
        const searchData: SearchResults['data'] = {};
        searchData[`${ONYXKEYS.COLLECTION.REPORT}${SOURCE_REPORT_ID}`] = createReport(SOURCE_REPORT_ID);
        searchData[`${ONYXKEYS.COLLECTION.REPORT_ACTIONS}${SOURCE_REPORT_ID}`] = {[exportAction.reportActionID]: exportAction};

        // When suggestion eligibility is checked
        const result = shouldSuggestMergeReports({...params, searchData});

        // Then snapshot export history still prevents bypassing the existing warning
        expect(result).toBe(false);
    });
});
