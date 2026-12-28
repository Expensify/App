import {act, fireEvent, render, screen} from '@testing-library/react-native';

import AddExistingExpenseFooter from '@components/AddExistingExpenseFooter';
import ComposeProviders from '@components/ComposeProviders';
import {CurrentUserPersonalDetailsProvider} from '@components/CurrentUserPersonalDetailsProvider';
import {LocaleContextProvider} from '@components/LocaleContextProvider';
import OnyxListItemProvider from '@components/OnyxListItemProvider';

import {toIndexMap} from '@libs/RuleUtils';

import Navigation from '@navigation/Navigation';

import {convertBulkTrackedExpensesToIOU} from '@userActions/IOU/TrackExpense';
import {changeTransactionsReport} from '@userActions/Transaction';

import CONST from '@src/CONST';
import ONYXKEYS from '@src/ONYXKEYS';
import type {CardList, Policy, PolicyTagLists, QuickAction, Report, Rule} from '@src/types/onyx';

import React from 'react';
import Onyx from 'react-native-onyx';

import createRandomCard from '../utils/collections/card';
import createRandomPolicy from '../utils/collections/policies';
import waitForBatchedUpdatesWithAct from '../utils/waitForBatchedUpdatesWithAct';

jest.mock('@userActions/IOU/TrackExpense', () => ({convertBulkTrackedExpensesToIOU: jest.fn()}));
jest.mock('@userActions/Transaction', () => ({changeTransactionsReport: jest.fn()}));

// The test runs the work the footer defers until the RHP has closed, since no navigator is mounted here
jest.mock('@navigation/Navigation', () => ({
    dismissToSuperWideRHP: jest.fn(({afterTransition}: {afterTransition?: () => void | Promise<void>}) => afterTransition?.()),
}));

const POLICY_ID = 'policy1';
const CHAT_POLICY_ID = 'policy2';
const CHAT_REPORT_ID = '200';
const TRANSACTION_ID = '1';
const RULE_KEY = `${ONYXKEYS.COLLECTION.RULE}1` as const;
const RULE: Rule = {
    scope: CONST.RULES.SCOPE.POLICY,
    scopeID: POLICY_ID,
    triggers: toIndexMap([CONST.RULES.TRIGGERS.REPORT_SUBMIT]),
    filters: {operator: CONST.SEARCH.SYNTAX_OPERATORS.GREATER_THAN, left: CONST.SEARCH.SYNTAX_FILTER_KEYS.AMOUNT, right: 1000},
    actions: toIndexMap([{name: CONST.RULES.ACTIONS.FORWARD_TO, approver: 'approver@test.com'}]),
};
const CARD_ID = 1;
const CARD_LIST: CardList = {[CARD_ID]: createRandomCard(CARD_ID)};
const POLICY_TAG_LIST: PolicyTagLists = {Department: {name: 'Department', orderWeight: 0, required: false, tags: {}}};
const CHAT_POLICY_TAG_LIST: PolicyTagLists = {Project: {name: 'Project', orderWeight: 0, required: false, tags: {}}};
const QUICK_ACTION: QuickAction = {action: CONST.QUICK_ACTIONS.REQUEST_SCAN, chatReportID: CHAT_REPORT_ID};
const RECENTLY_USED_CURRENCIES = ['EUR', 'GBP'];

const policy: Policy = {...createRandomPolicy(1, CONST.POLICY.TYPE.TEAM), id: POLICY_ID};
const expenseReport: Report = {reportID: '100', type: CONST.REPORT.TYPE.EXPENSE, policyID: POLICY_ID, chatReportID: CHAT_REPORT_ID};
const iouReport: Report = {reportID: '101', type: CONST.REPORT.TYPE.IOU, chatReportID: CHAT_REPORT_ID};

async function addToReport(report: Report) {
    render(
        <ComposeProviders components={[OnyxListItemProvider, LocaleContextProvider, CurrentUserPersonalDetailsProvider]}>
            <AddExistingExpenseFooter
                selectedIds={[TRANSACTION_ID]}
                report={report}
                reportToConfirm={report}
                policy={policy}
                policyCategories={undefined}
                errorMessage=""
                setErrorMessage={jest.fn()}
            />
        </ComposeProviders>,
    );
    await waitForBatchedUpdatesWithAct();
    fireEvent.press(screen.getByText('Add to report'));
    await waitForBatchedUpdatesWithAct();
}

describe('AddExistingExpenseFooter', () => {
    beforeAll(() => {
        Onyx.init({keys: ONYXKEYS});
    });

    beforeEach(async () => {
        await act(async () => {
            await Onyx.multiSet({
                [RULE_KEY]: RULE,
                [ONYXKEYS.CARD_LIST]: CARD_LIST,
                [ONYXKEYS.NVP_QUICK_ACTION_GLOBAL_CREATE]: QUICK_ACTION,
                [ONYXKEYS.RECENTLY_USED_CURRENCIES]: RECENTLY_USED_CURRENCIES,
                [`${ONYXKEYS.COLLECTION.POLICY_TAGS}${POLICY_ID}` as const]: POLICY_TAG_LIST,
                [`${ONYXKEYS.COLLECTION.POLICY_TAGS}${CHAT_POLICY_ID}` as const]: CHAT_POLICY_TAG_LIST,
                [`${ONYXKEYS.COLLECTION.REPORT}${CHAT_REPORT_ID}` as const]: {reportID: CHAT_REPORT_ID, policyID: CHAT_POLICY_ID},
            });
        });
    });

    afterEach(async () => {
        jest.clearAllMocks();
        await act(async () => {
            await Onyx.clear();
        });
    });

    it('moves the expenses to an expense report with the stored rules, cards and workspace tags', async () => {
        // Given stored rules, cards and tag lists, and an expense report picked as the destination
        // When the user adds the selected expense to it
        await addToReport(expenseReport);

        // Then the RHP closes
        expect(Navigation.dismissToSuperWideRHP).toHaveBeenCalledTimes(1);
        // And the expenses move with the stored rules, cards and the report workspace's tags
        expect(changeTransactionsReport).toHaveBeenCalledWith(expect.objectContaining({rules: {[RULE_KEY]: RULE}, cardList: CARD_LIST, policyTagList: POLICY_TAG_LIST}));
    });

    it('passes feed-only card ownership without changing the personal card list', async () => {
        // Given the selected expense uses another account's card, available only through a workspace feed.
        const feedCardID = 999;
        const feedCards: CardList = {
            [feedCardID]: {...createRandomCard(feedCardID), accountID: 200},
        };
        await act(async () => {
            await Onyx.set(`${ONYXKEYS.COLLECTION.WORKSPACE_CARDS_LIST}${POLICY_ID}_123`, feedCards);
        });

        // When the user adds the expense to an existing workspace report.
        await addToReport(expenseReport);

        // Then Search receives the real cardholder while ordinary card processing keeps its original input.
        expect(changeTransactionsReport).toHaveBeenCalledWith(
            expect.objectContaining({
                cardList: CARD_LIST,
                searchCardList: {...CARD_LIST, ...feedCards},
            }),
        );
    });

    it("converts the tracked expenses into an IOU with the stored rules, quick action, currencies and the chat workspace's tags", async () => {
        // Given stored rules, quick action, recently used currencies and tag lists, and an IOU report with no workspace
        // When the user adds the selected expense to it
        await addToReport(iouReport);

        // Then the expenses are converted with the stored values, and the tags come from the chat's workspace since the IOU has none
        expect(convertBulkTrackedExpensesToIOU).toHaveBeenCalledWith(
            expect.objectContaining({
                rules: {[RULE_KEY]: RULE},
                quickAction: QUICK_ACTION,
                policyRecentlyUsedCurrencies: RECENTLY_USED_CURRENCIES,
                policyTagList: CHAT_POLICY_TAG_LIST,
            }),
        );
    });
});
