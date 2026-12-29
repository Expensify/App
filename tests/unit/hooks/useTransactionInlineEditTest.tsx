import {act, renderHook} from '@testing-library/react-native';

import OnyxListItemProvider from '@components/OnyxListItemProvider';
import {SearchQueryContext} from '@components/Search/SearchContextDefinitions';
import {SearchScopeProvider} from '@components/Search/SearchScopeProvider';

import useTransactionInlineEdit from '@hooks/useTransactionInlineEdit';

import {editTransactionCategoryInline} from '@libs/actions/TransactionInlineEdit';
import type * as TransactionInlineEditActions from '@libs/actions/TransactionInlineEdit';

import initOnyxDerivedValues from '@userActions/OnyxDerived';

import CONST from '@src/CONST';
import ONYXKEYS from '@src/ONYXKEYS';
import type {Policy, PolicyCategories, Report, ReportNameValuePairs, Transaction} from '@src/types/onyx';
import type ChildrenProps from '@src/types/utils/ChildrenProps';

import React, {use, useMemo} from 'react';
import Onyx from 'react-native-onyx';

import createMock from '../../utils/createMock';
import waitForBatchedUpdates from '../../utils/waitForBatchedUpdates';

jest.mock('@libs/actions/TransactionInlineEdit', () => ({
    ...jest.requireActual<typeof TransactionInlineEditActions>('@libs/actions/TransactionInlineEdit'),
    editTransactionCategoryInline: jest.fn(),
}));

const mockEditTransactionCategoryInline = jest.mocked(editTransactionCategoryInline);

const POLICY_ID = 'policy1';
const TRANSACTION_ID = 'transaction1';
const ACCOUNT_ID = 1;

const policy: Policy = {
    id: POLICY_ID,
    name: 'Workspace',
    role: CONST.POLICY.ROLE.ADMIN,
    type: CONST.POLICY.TYPE.TEAM,
    owner: 'owner@test.com',
    outputCurrency: 'USD',
    areCategoriesEnabled: true,
};

const transaction: Transaction = {
    transactionID: TRANSACTION_ID,
    reportID: CONST.REPORT.UNREPORTED_REPORT_ID,
    amount: 1000,
    currency: 'USD',
    merchant: 'Merchant',
    created: '2026-01-01',
};

const SEARCH_HASH = 42;
const EXPENSE_REPORT_ID = 'expenseReport1';
const SNAPSHOT_TRANSACTION_KEY = `${ONYXKEYS.COLLECTION.TRANSACTION}${TRANSACTION_ID}` as const;
const SNAPSHOT_REPORT_KEY = `${ONYXKEYS.COLLECTION.REPORT}${EXPENSE_REPORT_ID}` as const;
const SNAPSHOT_REPORT_NVP_KEY = `${ONYXKEYS.COLLECTION.REPORT_NAME_VALUE_PAIRS}${EXPENSE_REPORT_ID}` as const;

const expenseReport: Report = {reportID: EXPENSE_REPORT_ID, type: CONST.REPORT.TYPE.EXPENSE, policyID: POLICY_ID, ownerAccountID: ACCOUNT_ID};

function buildTitleNVP(type: string): ReportNameValuePairs {
    return createMock<ReportNameValuePairs>({
        // eslint-disable-next-line @typescript-eslint/naming-convention
        expensify_text_title: createMock<NonNullable<ReportNameValuePairs['expensify_text_title']>>({type, defaultValue: '{report:startdate}'}),
    });
}

const wrapper = ({children}: ChildrenProps) => <OnyxListItemProvider>{children}</OnyxListItemProvider>;

function SearchScreenWrapper({children}: ChildrenProps) {
    const queryContext = use(SearchQueryContext);
    const queryContextWithHash = useMemo(() => ({...queryContext, currentSearchHash: SEARCH_HASH}), [queryContext]);

    return (
        <OnyxListItemProvider>
            <SearchScopeProvider isOnSearch>
                <SearchQueryContext.Provider value={queryContextWithHash}>{children}</SearchQueryContext.Provider>
            </SearchScopeProvider>
        </OnyxListItemProvider>
    );
}

function renderInlineEditHook(hookWrapper: React.ComponentType<ChildrenProps> = wrapper, hash?: number) {
    let renderCount = 0;
    const hook = renderHook(
        () => {
            renderCount++;
            return useTransactionInlineEdit({transactionID: TRANSACTION_ID, hash});
        },
        {wrapper: hookWrapper},
    );
    return {...hook, getRenderCount: () => renderCount};
}

/** Moves the expense onto an expense report and stores that report's RNVP in live Onyx */
async function setUpExpenseReport(liveNVP: ReportNameValuePairs) {
    await Promise.all([
        Onyx.set(`${ONYXKEYS.COLLECTION.REPORT}${EXPENSE_REPORT_ID}`, expenseReport),
        Onyx.set(`${ONYXKEYS.COLLECTION.REPORT_NAME_VALUE_PAIRS}${EXPENSE_REPORT_ID}`, liveNVP),
        Onyx.merge(`${ONYXKEYS.COLLECTION.TRANSACTION}${TRANSACTION_ID}`, {reportID: EXPENSE_REPORT_ID}),
    ]);
}

describe('useTransactionInlineEdit', () => {
    beforeAll(() => {
        Onyx.init({keys: ONYXKEYS});
        initOnyxDerivedValues();
    });

    beforeEach(async () => {
        await Onyx.clear();
        await Promise.all([
            Onyx.set(ONYXKEYS.SESSION, {accountID: ACCOUNT_ID, email: 'user@test.com'}),
            Onyx.set(ONYXKEYS.NVP_ACTIVE_POLICY_ID, POLICY_ID),
            Onyx.set(`${ONYXKEYS.COLLECTION.POLICY}${POLICY_ID}`, policy),
            Onyx.set(`${ONYXKEYS.COLLECTION.POLICY_CATEGORIES}${POLICY_ID}`, {Food: {name: 'Food', enabled: true}}),
            Onyx.set(`${ONYXKEYS.COLLECTION.TRANSACTION}${TRANSACTION_ID}`, transaction),
        ]);
        await waitForBatchedUpdates();
        mockEditTransactionCategoryInline.mockClear();
    });

    it('should pass data written after mount to the edit action', async () => {
        // Given a mounted row and recently used categories and a session that change only after it rendered
        const {result} = renderInlineEditHook();
        await waitForBatchedUpdates();
        await act(async () => {
            await Onyx.merge(`${ONYXKEYS.COLLECTION.POLICY_RECENTLY_USED_CATEGORIES}${POLICY_ID}`, ['Travel']);
            await Onyx.merge(ONYXKEYS.SESSION, {email: 'renamed@test.com'});
        });

        // When the user saves an inline category edit
        await act(async () => {
            result.current.onEditCategory('Food');
            await waitForBatchedUpdates();
        });

        // Then the edit action gets the latest stored values, because the handler reads them when the edit is saved
        expect(mockEditTransactionCategoryInline).toHaveBeenCalledTimes(1);
        expect(mockEditTransactionCategoryInline).toHaveBeenCalledWith(
            expect.objectContaining({
                transactionID: TRANSACTION_ID,
                policyRecentlyUsedCategories: ['Travel'],
                currentUserAccountID: ACCOUNT_ID,
                currentUserEmail: 'renamed@test.com',
            }),
            'Food',
        );
    });

    it('should pass the expense report RNVP to the edit action', async () => {
        // Given an expense on a report whose RNVP holds a formula title, which the edit needs to tell a formula title from a manual one
        const expenseReportNVP = buildTitleNVP(CONST.REPORT_FIELD_TYPES.FORMULA);
        await setUpExpenseReport(expenseReportNVP);
        const {result} = renderInlineEditHook();
        await waitForBatchedUpdates();

        // When the user saves an inline category edit
        await act(async () => {
            await result.current.onEditCategory('Food');
        });

        // Then the edit action gets the report's RNVP, so a later amount or date edit keeps recomputing the formula title
        expect(mockEditTransactionCategoryInline).toHaveBeenCalledWith(expect.objectContaining({parentReportNameValuePairs: expenseReportNVP}), 'Food');
    });

    it('should pass the live expense report RNVP to the edit action on Search, not the snapshot copy', async () => {
        // Given a report renamed by hand after the search ran, so live Onyx holds a manual title while the snapshot still holds the formula one
        const liveNVP = buildTitleNVP(CONST.REPORT_FIELD_TYPES.TEXT);
        const staleSnapshotNVP = buildTitleNVP(CONST.REPORT_FIELD_TYPES.FORMULA);
        await setUpExpenseReport(liveNVP);
        await Onyx.merge(`${ONYXKEYS.COLLECTION.SNAPSHOT}${SEARCH_HASH}`, {
            data: {
                [SNAPSHOT_TRANSACTION_KEY]: {...transaction, reportID: EXPENSE_REPORT_ID},
                [SNAPSHOT_REPORT_KEY]: expenseReport,
                [SNAPSHOT_REPORT_NVP_KEY]: staleSnapshotNVP,
            },
        });
        const {result} = renderInlineEditHook(SearchScreenWrapper);
        await waitForBatchedUpdates();

        // When the user saves an inline category edit from the Search table
        await act(async () => {
            await result.current.onEditCategory('Food');
        });

        // Then the edit action gets the live RNVP, so the next amount or date edit can't bring back the formula title over the manual rename
        expect(mockEditTransactionCategoryInline).toHaveBeenCalledWith(expect.objectContaining({parentReportNameValuePairs: liveNVP}), 'Food');
    });

    it('should pass the next step to the edit action without re-rendering the row for it', async () => {
        // Given a row on an expense report
        await setUpExpenseReport(buildTitleNVP(CONST.REPORT_FIELD_TYPES.TEXT));
        const {result, getRenderCount} = renderInlineEditHook();
        await waitForBatchedUpdates();
        const rendersBeforeWrite = getRenderCount();

        // When the report gets a next step and the user then edits the category
        const nextStep = {messageKey: CONST.NEXT_STEP.MESSAGE_KEY.WAITING_TO_SUBMIT, icon: CONST.NEXT_STEP.ICONS.HOURGLASS};
        await act(async () => {
            await Onyx.merge(`${ONYXKEYS.COLLECTION.REPORT}${EXPENSE_REPORT_ID}`, {nextStep});
        });
        expect(getRenderCount()).toBe(rendersBeforeWrite);
        await act(async () => {
            await result.current.onEditCategory('Food');
        });

        // Then the edit still gets that next step, since a failed save puts it back on the report
        expect(mockEditTransactionCategoryInline).toHaveBeenCalledWith(expect.objectContaining({parentReport: {...expenseReport, nextStep}}), 'Food');
    });

    it("should pass the submitter's details and the next step from the search results when the expense was never opened", async () => {
        // Given another member's expense that only the search results hold
        const submitter = {accountID: 2, login: 'submitter@test.com', displayName: 'Submitter'};
        const nextStep = {messageKey: CONST.NEXT_STEP.MESSAGE_KEY.WAITING_TO_APPROVE, icon: CONST.NEXT_STEP.ICONS.HOURGLASS};
        await Onyx.set(`${ONYXKEYS.COLLECTION.TRANSACTION}${TRANSACTION_ID}`, null);
        await Onyx.merge(`${ONYXKEYS.COLLECTION.SNAPSHOT}${SEARCH_HASH}`, {
            data: {
                [SNAPSHOT_TRANSACTION_KEY]: {...transaction, reportID: EXPENSE_REPORT_ID},
                [SNAPSHOT_REPORT_KEY]: {...expenseReport, ownerAccountID: submitter.accountID, nextStep},
                [ONYXKEYS.PERSONAL_DETAILS_LIST]: {[submitter.accountID]: submitter},
            },
        });
        const {result} = renderInlineEditHook(SearchScreenWrapper, SEARCH_HASH);
        await waitForBatchedUpdates();

        // When the user edits it in the table
        await act(async () => {
            await result.current.onEditCategory('Food');
        });

        // Then the edit gets both, since it checks the submitter's approvers and a failed save puts the next step back
        expect(mockEditTransactionCategoryInline).toHaveBeenCalledWith(
            expect.objectContaining({
                personalDetailsList: expect.objectContaining({[submitter.accountID]: submitter}),
                parentReport: expect.objectContaining({nextStep}),
            }),
            'Food',
        );
    });

    it('should validate a newly created category with the categories supplied by the picker', async () => {
        // Given a mounted row whose subscribed categories do not include the category being created
        const {result} = renderInlineEditHook();
        await waitForBatchedUpdates();
        const updatedPolicyCategories: PolicyCategories = {
            Food: {name: 'Food', enabled: true},
            Training: {name: 'Training', enabled: true, pendingAction: CONST.RED_BRICK_ROAD_PENDING_ACTION.ADD},
        };

        // When category creation applies its optimistic collection before the row has rendered it
        await act(async () => {
            await result.current.onEditCategory('Training', updatedPolicyCategories);
        });

        // Then the inline edit action validates against the new collection rather than the stale subscribed categories
        expect(mockEditTransactionCategoryInline).toHaveBeenCalledWith(expect.objectContaining({transactionID: TRANSACTION_ID, policyCategories: updatedPolicyCategories}), 'Training');
    });

    it('should keep the subscribed categories when selecting an existing category', async () => {
        // Given a row with the workspace's existing categories
        const {result} = renderInlineEditHook();
        await waitForBatchedUpdates();

        // When the user selects a category without creating one
        await act(async () => {
            await result.current.onEditCategory('Food');
        });

        // Then ordinary selection still uses the subscribed categories
        expect(mockEditTransactionCategoryInline).toHaveBeenCalledWith(expect.objectContaining({policyCategories: {Food: {name: 'Food', enabled: true}}}), 'Food');
    });

    it('should not re-run when data only the edit actions read changes', async () => {
        // Given a mounted row on a workspace that already has a rule, as workspaces using approval rules do
        await Onyx.set(`${ONYXKEYS.COLLECTION.RULE}ownRule`, {scope: CONST.RULES.SCOPE.POLICY, scopeID: POLICY_ID});
        const {getRenderCount} = renderInlineEditHook();
        await waitForBatchedUpdates();
        const rendersBeforeWrites = getRenderCount();

        // When data that only the edit actions read is written, including a rule of another workspace
        await act(async () => {
            await Onyx.merge(`${ONYXKEYS.COLLECTION.POLICY_RECENTLY_USED_TAGS}${POLICY_ID}`, {Tag: ['Project']});
            await Onyx.merge(ONYXKEYS.NVP_INTRO_SELECTED, {choice: CONST.ONBOARDING_CHOICES.MANAGE_TEAM});
            await Onyx.merge(`${ONYXKEYS.COLLECTION.REPORT_NAME_VALUE_PAIRS}unrelatedReport`, {private_isArchived: ''});
            await Onyx.merge(`${ONYXKEYS.COLLECTION.RULE}otherRule`, {scope: CONST.RULES.SCOPE.POLICY, scopeID: 'otherPolicy'});
        });

        // Then the hook doesn't render again, so these writes don't reach any row
        expect(getRenderCount()).toBe(rendersBeforeWrites);
    });
});
