/** Verifies which report screens offer the "Create a rule" callout for an expense the user just edited. */
import {renderHook} from '@testing-library/react-native';

import OnyxListItemProvider from '@components/OnyxListItemProvider';

import useMerchantRuleSuggestion from '@hooks/useMerchantRuleSuggestion';

import initOnyxDerivedValues from '@userActions/OnyxDerived';

import CONST from '@src/CONST';
import ONYXKEYS from '@src/ONYXKEYS';
import type {Policy, Report, ReportAction} from '@src/types/onyx';

import Onyx from 'react-native-onyx';

import waitForBatchedUpdatesWithAct from '../../utils/waitForBatchedUpdatesWithAct';

const ACCOUNT_ID = 1;
const POLICY_ID = 'controlPolicy';
const REPORT_ID = 'singleExpenseReport';
const THREAD_REPORT_ID = 'expenseThread';
const TRANSACTION_ID = 'editedExpense';

// Which edits qualify, and who may create the rule, are covered elsewhere. These tests are only about where the
// callout shows, so every qualifying check passes.
jest.mock('@libs/MerchantRuleSuggestionUtils', () => ({
    ...jest.requireActual<Record<string, unknown>>('@libs/MerchantRuleSuggestionUtils'),
    isMerchantRuleSuggestionLive: () => true,
    // jest.mock factories can't read CONST, so this is CONST.MERCHANT_RULE_SUGGESTION_FIELDS.CATEGORY
    getOfferableMerchantRuleSuggestionFields: () => ['category'],
    getMerchantRuleDraftFromTransaction: () => ({category: 'Benefits'}),
}));
jest.mock('@libs/PolicyUtils', () => ({
    ...jest.requireActual<Record<string, unknown>>('@libs/PolicyUtils'),
    isControlPolicy: () => true,
    arePolicyRulesEnabled: () => true,
}));
jest.mock('@hooks/usePolicyFeatureWriteAccess', () => () => ({canWrite: true}));

const policy: Policy = {
    id: POLICY_ID,
    name: 'Control workspace',
    type: CONST.POLICY.TYPE.CORPORATE,
    role: CONST.POLICY.ROLE.ADMIN,
    owner: 'admin@test.com',
    outputCurrency: CONST.CURRENCY.USD,
};

const expenseReport: Report = {
    reportID: REPORT_ID,
    policyID: POLICY_ID,
    type: CONST.REPORT.TYPE.EXPENSE,
    ownerAccountID: ACCOUNT_ID,
    stateNum: CONST.REPORT.STATE_NUM.OPEN,
    statusNum: CONST.REPORT.STATUS_NUM.OPEN,
};

const iouAction: ReportAction<typeof CONST.REPORT.ACTIONS.TYPE.IOU> = {
    reportActionID: 'createAction',
    reportID: REPORT_ID,
    actorAccountID: ACCOUNT_ID,
    actionName: CONST.REPORT.ACTIONS.TYPE.IOU,
    childReportID: THREAD_REPORT_ID,
    originalMessage: {
        IOUReportID: REPORT_ID,
        IOUTransactionID: TRANSACTION_ID,
        amount: 1000,
        currency: CONST.CURRENCY.USD,
        type: CONST.IOU.REPORT_ACTION_TYPE.CREATE,
    },
    message: [{type: 'COMMENT', html: 'USD 10.00 expense', text: 'USD 10.00 expense', isEdited: false, whisperedTo: [], isDeletedParentAction: false, deleted: ''}],
    created: '2026-12-01 12:00:00',
};

async function renderForReport(reportID: string) {
    const {result} = renderHook(() => useMerchantRuleSuggestion(reportID, POLICY_ID), {wrapper: OnyxListItemProvider});
    await waitForBatchedUpdatesWithAct();
    return result;
}

describe('useMerchantRuleSuggestion', () => {
    beforeAll(() => {
        Onyx.init({keys: ONYXKEYS});
        initOnyxDerivedValues();
    });

    beforeEach(async () => {
        // The user changed the category of the report's only expense from its transaction thread
        await Onyx.clear();
        await Onyx.merge(ONYXKEYS.SESSION, {accountID: ACCOUNT_ID, email: 'admin@test.com'});
        await Onyx.set(ONYXKEYS.BETAS, [CONST.BETAS.SINGLE_EXPENSE_TABLE_VIEW]);
        await Onyx.merge(`${ONYXKEYS.COLLECTION.POLICY}${POLICY_ID}`, policy);
        await Onyx.merge(`${ONYXKEYS.COLLECTION.REPORT}${REPORT_ID}`, expenseReport);
        await Onyx.merge(`${ONYXKEYS.COLLECTION.REPORT_ACTIONS}${REPORT_ID}`, {[iouAction.reportActionID]: iouAction});
        await Onyx.set(`${ONYXKEYS.COLLECTION.TRANSACTION}${TRANSACTION_ID}`, {
            transactionID: TRANSACTION_ID,
            reportID: REPORT_ID,
            amount: 1000,
            currency: CONST.CURRENCY.USD,
            created: '2026-12-01',
            merchant: 'Coffee Shop',
            category: 'Benefits',
        });
        await Onyx.set(ONYXKEYS.RAM_ONLY_MERCHANT_RULE_SUGGESTION, {
            transactionID: TRANSACTION_ID,
            reportIDs: {[TRANSACTION_ID]: THREAD_REPORT_ID},
            editedFields: {[TRANSACTION_ID]: {[CONST.MERCHANT_RULE_SUGGESTION_FIELDS.CATEGORY]: true}},
            editedFieldLocations: {[TRANSACTION_ID]: {[CONST.MERCHANT_RULE_SUGGESTION_FIELDS.CATEGORY]: POLICY_ID}},
        });
        await waitForBatchedUpdatesWithAct();
    });

    it('offers the rule on a single-expense report shown in the expense view', async () => {
        // Given the report shows its only expense inline
        await Onyx.set(ONYXKEYS.NVP_SINGLE_EXPENSE_REPORT_VIEW, CONST.REPORT_LAYOUT.SINGLE_EXPENSE_VIEW.EXPENSE);

        // When the report decides whether to show the callout
        const result = await renderForReport(REPORT_ID);

        // Then it shows, since the report displays the edited expense itself
        expect(result.current.transactionID).toBe(TRANSACTION_ID);
    });

    it('does not offer the rule on a single-expense report shown in the table view', async () => {
        // Given the user switched single-expense reports to the table view, so the report lists its expense as a row
        await Onyx.set(ONYXKEYS.NVP_SINGLE_EXPENSE_REPORT_VIEW, CONST.REPORT_LAYOUT.SINGLE_EXPENSE_VIEW.TABLE);

        // When the user closes the expense and the report decides whether to show the callout
        const result = await renderForReport(REPORT_ID);

        // Then it stays hidden, as on a report listing several expenses, because the table shows no expense details
        expect(result.current.suggestion).toBeUndefined();
    });

    it("still offers the rule on the expense's thread while its report is shown in the table view", async () => {
        // Given the report is in the table view, and the edit was made on the expense's thread opened from its row
        await Onyx.set(ONYXKEYS.NVP_SINGLE_EXPENSE_REPORT_VIEW, CONST.REPORT_LAYOUT.SINGLE_EXPENSE_VIEW.TABLE);
        await Onyx.merge(`${ONYXKEYS.COLLECTION.REPORT}${THREAD_REPORT_ID}`, {
            reportID: THREAD_REPORT_ID,
            type: CONST.REPORT.TYPE.CHAT,
            parentReportID: REPORT_ID,
            parentReportActionID: iouAction.reportActionID,
            policyID: POLICY_ID,
        });

        // When the thread decides whether to show the callout
        const result = await renderForReport(THREAD_REPORT_ID);

        // Then it shows there, since the thread displays the expense details
        expect(result.current.transactionID).toBe(TRANSACTION_ID);
    });
});
