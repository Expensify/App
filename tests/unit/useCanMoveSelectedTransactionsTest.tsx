import {renderHook} from '@testing-library/react-native';

import OnyxListItemProvider from '@components/OnyxListItemProvider';
import {SearchResultsContext} from '@components/Search/SearchContext';
import type {SearchResultsContextValue, SelectedTransactions} from '@components/Search/types';

import useCanMoveSelectedTransactions from '@hooks/useCanMoveSelectedTransactions';

import initOnyxDerivedValues from '@userActions/OnyxDerived';

import CONST from '@src/CONST';
import ONYXKEYS from '@src/ONYXKEYS';
import type {SearchResults} from '@src/types/onyx';

import React from 'react';
import Onyx from 'react-native-onyx';

import createRandomPolicy from '../utils/collections/policies';
import createRandomReportAction from '../utils/collections/reportActions';
import {createExpenseReport} from '../utils/collections/reports';
import createRandomTransaction from '../utils/collections/transaction';
import createMock from '../utils/createMock';
import waitForBatchedUpdatesWithAct from '../utils/waitForBatchedUpdatesWithAct';

// The cards only matter for moves across submitters, which these tests don't make
jest.mock('@hooks/useLoadSearchCardData', () => () => ({areCardsLoaded: true, isLoadingInitialCards: false}));
jest.mock('@hooks/useNonPersonalAndWorkspaceCardList', () => () => ({}));

const CURRENT_USER_ACCOUNT_ID = 5;
const CURRENT_USER_EMAIL = 'bjorn@vikings.net';
const POLICY_ID = '11';
const REPORT_ID = '33';
const TRANSACTION_ID = '44';
const REPORT_NAME_VALUE_PAIRS_KEY = `${ONYXKEYS.COLLECTION.REPORT_NAME_VALUE_PAIRS}${REPORT_ID}` as const;

const policy = {...createRandomPolicy(Number(POLICY_ID), CONST.POLICY.TYPE.TEAM), role: CONST.POLICY.ROLE.USER, approvalMode: CONST.POLICY.APPROVAL_MODE.OPTIONAL};
const expenseReport = {
    ...createExpenseReport(Number(REPORT_ID)),
    policyID: POLICY_ID,
    ownerAccountID: CURRENT_USER_ACCOUNT_ID,
    managerID: CURRENT_USER_ACCOUNT_ID,
    stateNum: CONST.REPORT.STATE_NUM.OPEN,
    statusNum: CONST.REPORT.STATUS_NUM.OPEN,
};
const reportAction = {
    ...createRandomReportAction(1),
    reportID: REPORT_ID,
    actionName: CONST.REPORT.ACTIONS.TYPE.IOU,
    actorAccountID: CURRENT_USER_ACCOUNT_ID,
    originalMessage: {IOUTransactionID: TRANSACTION_ID, type: CONST.IOU.ACTION.CREATE, amount: 0, currency: CONST.CURRENCY.USD},
};
const corporateCardTransaction = {
    ...createRandomTransaction(Number(TRANSACTION_ID)),
    transactionID: TRANSACTION_ID,
    reportID: REPORT_ID,
    managedCard: true,
    comment: {liabilityType: CONST.TRANSACTION.LIABILITY_TYPE.RESTRICT},
};
const selectedTransactions: SelectedTransactions = {
    [TRANSACTION_ID]: {
        transaction: corporateCardTransaction,
        isSelected: true,
        canReject: false,
        canHold: false,
        canSplit: false,
        hasBeenSplit: false,
        isHeld: false,
        canUnhold: false,
        action: CONST.SEARCH.ACTION_TYPES.VIEW,
        reportID: REPORT_ID,
        policyID: POLICY_ID,
        amount: 0,
        displayAmount: 0,
        currency: CONST.CURRENCY.USD,
        isFromOneTransactionReport: true,
        ownerAccountID: CURRENT_USER_ACCOUNT_ID,
        reportAction,
        report: expenseReport,
    },
};

function renderUseCanMoveSelectedTransactions(currentSearchResults: SearchResults | undefined) {
    const resultsValue = createMock<SearchResultsContextValue>({currentSearchResults, shouldUseLiveData: false});
    function Wrapper({children}: React.PropsWithChildren) {
        return (
            <OnyxListItemProvider>
                <SearchResultsContext.Provider value={resultsValue}>{children}</SearchResultsContext.Provider>
            </OnyxListItemProvider>
        );
    }
    return renderHook(() => useCanMoveSelectedTransactions(selectedTransactions, undefined), {wrapper: Wrapper});
}

describe('useCanMoveSelectedTransactions', () => {
    beforeAll(() => {
        Onyx.init({keys: ONYXKEYS});
        initOnyxDerivedValues();
    });

    beforeEach(async () => {
        await Onyx.set(ONYXKEYS.SESSION, {email: CURRENT_USER_EMAIL, accountID: CURRENT_USER_ACCOUNT_ID});
        await Onyx.set(ONYXKEYS.PERSONAL_DETAILS_LIST, {[CURRENT_USER_ACCOUNT_ID]: {accountID: CURRENT_USER_ACCOUNT_ID, login: CURRENT_USER_EMAIL}});
        await Onyx.set(`${ONYXKEYS.COLLECTION.POLICY}${POLICY_ID}`, policy);
        await Onyx.set(`${ONYXKEYS.COLLECTION.REPORT}${REPORT_ID}`, expenseReport);
        await Onyx.set(`${ONYXKEYS.COLLECTION.TRANSACTION}${TRANSACTION_ID}`, corporateCardTransaction);
        await waitForBatchedUpdatesWithAct();
    });

    afterEach(async () => {
        await Onyx.clear();
        await waitForBatchedUpdatesWithAct();
    });

    it('offers the move of a corporate card expense on a regular report', async () => {
        // Given a corporate card expense the owner selected in Search, on a report that is not a card statement
        const {result} = renderUseCanMoveSelectedTransactions(createMock<SearchResults>({data: {}}));
        await waitForBatchedUpdatesWithAct();

        // Then the move is offered, because Auth only blocks it off a card statement report
        expect(result.current).toBe(true);
    });

    it('does not offer the move when only the Search snapshot knows the report is a card statement', async () => {
        // Given the same expense, but its report's statement card ID is only in the Search snapshot, as when the report is not loaded in live Onyx
        // eslint-disable-next-line @typescript-eslint/naming-convention -- The backend names this name value pair
        const {result} = renderUseCanMoveSelectedTransactions(createMock<SearchResults>({data: {[REPORT_NAME_VALUE_PAIRS_KEY]: {expensify_statementCardID: 12345}}}));
        await waitForBatchedUpdatesWithAct();

        // Then the move is not offered, because Auth rejects moving a corporate liability card expense off a card statement report
        expect(result.current).toBe(false);
    });
});
