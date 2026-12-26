import type {TransactionMonthGroupListItemType} from '@components/Search/SearchList/ListItem/types';
import type {SearchQueryJSON} from '@components/Search/types';

import {getGroupPendingDeleteOnyxUpdate, getSearchOnyxUpdate, shouldOptimisticallyUpdateSearch} from '@libs/actions/IOU/SearchUpdate';
import initOnyxDerivedValues from '@libs/actions/OnyxDerived';
import '@libs/actions/IOU/MoneyRequest';
import type * as PolicyUtils from '@libs/PolicyUtils';
import type * as SearchQueryUtils from '@libs/SearchQueryUtils';
import * as SearchSuggestionUtils from '@libs/SearchSuggestionUtils';
import {isTransactionMatchWithGroupItem} from '@libs/SearchUIUtils';
import {hasMissingSmartscanFields} from '@libs/TransactionUtils';

import CONST from '@src/CONST';
import IntlStore from '@src/languages/IntlStore';
import OnyxUpdateManager from '@src/libs/actions/OnyxUpdateManager';
import {buildCannedSearchQuery, buildSearchQueryJSON, getCurrentSearchQueryJSON} from '@src/libs/SearchQueryUtils';
import ONYXKEYS from '@src/ONYXKEYS';
import type {Policy, Report, Transaction} from '@src/types/onyx';
import type {SearchResultDataType} from '@src/types/onyx/SearchResults';

import type {OnyxEntry, OnyxUpdate} from 'react-native-onyx';

/* eslint-disable @typescript-eslint/no-unsafe-assignment */
import Onyx from 'react-native-onyx';

import currencyList from '../../unit/currencyList.json';
import createRandomPolicy from '../../utils/collections/policies';
import {createRandomReport} from '../../utils/collections/reports';
import createRandomTransaction from '../../utils/collections/transaction';
import createMock from '../../utils/createMock';
import getOnyxValue from '../../utils/getOnyxValue';
import {getGlobalFetchMock} from '../../utils/TestHelper';
import waitForBatchedUpdates from '../../utils/waitForBatchedUpdates';

const topMostReportID = '23423423';
jest.mock('@src/libs/Navigation/Navigation', () => ({
    navigate: jest.fn(),
    dismissModal: jest.fn(),
    dismissToPreviousRHP: jest.fn(),
    dismissToSuperWideRHP: jest.fn(),
    navigateBackToLastSuperWideRHPScreen: jest.fn(),
    dismissModalWithReport: jest.fn(),
    goBack: jest.fn(),
    getTopmostReportId: jest.fn(() => topMostReportID),
    setNavigationActionToMicrotaskQueue: jest.fn(),
    removeScreenByKey: jest.fn(),
    isNavigationReady: jest.fn(() => Promise.resolve()),
    getReportRouteByID: jest.fn(),
    getActiveRouteWithoutParams: jest.fn(),
    getActiveRoute: jest.fn(),
    getIsFullscreenPreInsertedUnderRHP: jest.fn(() => false),
    clearFullscreenPreInsertedFlag: jest.fn(),
    revealRouteBeforeDismissingModal: jest.fn(),
    navigationRef: {
        getRootState: jest.fn(),
        isReady: jest.fn(() => true),
    },
}));

jest.mock('@react-navigation/native');

jest.mock('@libs/Navigation/helpers/isSearchTopmostFullScreenRoute', () => jest.fn());
jest.mock('@libs/Navigation/helpers/isReportTopmostSplitNavigator', () => jest.fn());
jest.mock('@hooks/useCardFeedsForDisplay', () => jest.fn(() => ({defaultCardFeed: null, cardFeedsByPolicy: {}})));

const unapprovedCashHash = 71801560;
const unapprovedCashSimilarSearchHash = 1832274510;
jest.mock('@src/libs/SearchQueryUtils', () => {
    const actual = jest.requireActual('@src/libs/SearchQueryUtils');
    // eslint-disable-next-line @typescript-eslint/no-unsafe-return
    return {
        ...actual,
        getCurrentSearchQueryJSON: jest.fn().mockImplementation(() => ({
            hash: unapprovedCashHash,
            query: 'test',
            type: 'expense',
            status: ['drafts', 'outstanding'],
            filters: {operator: 'eq', left: 'reimbursable', right: 'yes'},
            flatFilters: [{key: 'reimbursable', filters: [{operator: 'eq', value: 'yes'}]}],
            inputQuery: '',
            recentSearchHash: 89,
            similarSearchHash: unapprovedCashSimilarSearchHash,
            sortBy: 'tag',
            sortOrder: 'asc',
        })),
        buildCannedSearchQuery: jest.fn(),
    };
});

jest.mock('@libs/PolicyUtils', () => ({
    ...jest.requireActual<typeof PolicyUtils>('@libs/PolicyUtils'),
    isPaidGroupPolicy: jest.fn().mockReturnValue(true),
    isPolicyOwner: jest.fn().mockImplementation((policy?: OnyxEntry<Policy>, currentUserAccountID?: number) => !!currentUserAccountID && policy?.ownerAccountID === currentUserAccountID),
}));

const RORY_EMAIL = 'rory@expensifail.com';
const RORY_ACCOUNT_ID = 3;

OnyxUpdateManager();
describe('actions/IOU', () => {
    beforeAll(() => {
        Onyx.init({
            keys: ONYXKEYS,
            initialKeyStates: {
                [ONYXKEYS.SESSION]: {accountID: RORY_ACCOUNT_ID, email: RORY_EMAIL},
                [ONYXKEYS.PERSONAL_DETAILS_LIST]: {
                    [RORY_ACCOUNT_ID]: {accountID: RORY_ACCOUNT_ID, login: RORY_EMAIL},
                },
                [ONYXKEYS.CURRENCY_LIST]: currencyList,
            },
        });
        initOnyxDerivedValues();
        IntlStore.load(CONST.LOCALES.EN);
        return waitForBatchedUpdates();
    });

    beforeEach(() => {
        jest.clearAllTimers();
        global.fetch = getGlobalFetchMock();
        return Onyx.clear().then(waitForBatchedUpdates);
    });

    afterEach(() => {
        jest.clearAllMocks();
    });

    describe('shouldOptimisticallyUpdateSearch', () => {
        it.each([
            ['merchant:Unique', true],
            ['merchant:unique', true],
            ['merchant:Other', false],
            ['merchant="Unique merchant"', true],
            ['merchant=Unique', false],
            ['merchant!=Other', true],
            ['merchant!="Unique merchant"', false],
            ['merchant:Other,Unique', true],
            ['merchant:Other,Elsewhere', false],
            ['merchant!="Unique merchant",Other', false],
            ['merchant!=Other,Elsewhere', true],
            ['merchant:Unique merchant:merchant', true],
            ['merchant:Unique merchant:Other', false],
            [`merchant:Unique from:${RORY_ACCOUNT_ID} footer-currency:EUR`, true],
            ['merchant:Unique category:Travel', false],
            ['merchant:Unique policyID:other', false],
            ['merchant:Unique status:paid', false],
        ])('evaluates merchant filters before inserting optimistic expenses: %s', (filters, expected) => {
            // Given a pending expense and the actual parsed merchant query, including its operators and clause groups
            const transaction = {...createRandomTransaction(1), merchant: 'Unique merchant', modifiedMerchant: undefined};
            const queryJSON = buildSearchQueryJSON(`type:expense ${filters}`);
            if (!queryJSON) {
                throw new Error('Expected a valid merchant query');
            }

            // When deciding whether to insert the expense without waiting for the server
            const shouldUpdate = shouldOptimisticallyUpdateSearch(queryJSON, undefined, false, RORY_ACCOUNT_ID, transaction);

            // Then matching merchants are admitted without bypassing other restrictive filters
            expect(shouldUpdate).toBe(expected);
        });

        it('inserts an expense on a Submitted and Closed report into the Done search', () => {
            // Given a report that a canceled payment on a policy with optional approval left Submitted and Closed
            const queryJSON = buildSearchQueryJSON('type:expense status:done');
            if (!queryJSON) {
                throw new Error('Expected a valid status query');
            }
            const iouReport = {...createRandomReport(1, undefined), stateNum: CONST.REPORT.STATE_NUM.SUBMITTED, statusNum: CONST.REPORT.STATUS_NUM.CLOSED};

            // When deciding whether to insert an expense on that report without waiting for the server
            const shouldUpdate = shouldOptimisticallyUpdateSearch(queryJSON, iouReport, false, RORY_ACCOUNT_ID);

            // Then it is inserted, because the server returns Submitted and Closed reports for status:done
            expect(shouldUpdate).toBe(true);
        });

        it('matches the edited merchant and requires a transaction to evaluate merchant filters', () => {
            // Given a transaction whose merchant was edited to match the active filter
            const queryJSON = buildSearchQueryJSON('type:expense merchant:Unique');
            if (!queryJSON) {
                throw new Error('Expected a valid merchant query');
            }
            const transaction = {...createRandomTransaction(1), merchant: 'Other', modifiedMerchant: 'Unique'};

            // When evaluating the edited merchant rather than its original value
            const shouldUpdate = shouldOptimisticallyUpdateSearch(queryJSON, undefined, false, RORY_ACCOUNT_ID, transaction);

            // Then the edit matches, while an unknown transaction is not inserted
            expect(shouldUpdate).toBe(true);
            expect(shouldOptimisticallyUpdateSearch(queryJSON, undefined, false, RORY_ACCOUNT_ID)).toBe(false);
        });

        it('puts a new expense on "My expenses" even when the query carries a Spend footer selection', () => {
            const transaction = {...createRandomTransaction(1)};
            const iouReport: Report = {
                ...createRandomReport(2, undefined),
                type: CONST.REPORT.TYPE.EXPENSE,
                stateNum: CONST.REPORT.STATE_NUM.OPEN,
                statusNum: CONST.REPORT.STATUS_NUM.OPEN,
            };

            // Given "My expenses", whose only filter is the current user
            const myExpenses = buildSearchQueryJSON(`type:expense from:${RORY_ACCOUNT_ID}`);
            expect(myExpenses && shouldOptimisticallyUpdateSearch(myExpenses, iouReport, false, RORY_ACCOUNT_ID, transaction)).toBeTruthy();

            // Then a footer selection alongside it changes nothing: it picks which figures the footer prints, it does
            // not narrow the rows, and offline the server's answer never comes to correct the list
            const withFooterCurrency = buildSearchQueryJSON(`type:expense from:${RORY_ACCOUNT_ID} footer-currency:EUR`);
            expect(withFooterCurrency && shouldOptimisticallyUpdateSearch(withFooterCurrency, iouReport, false, RORY_ACCOUNT_ID, transaction)).toBeTruthy();

            const withEveryFooterSelection = buildSearchQueryJSON(`type:expense from:${RORY_ACCOUNT_ID} footer-count:reports footer-total:billable footer-currency:EUR`);
            expect(withEveryFooterSelection && shouldOptimisticallyUpdateSearch(withEveryFooterSelection, iouReport, false, RORY_ACCOUNT_ID, transaction)).toBeTruthy();

            // While a filter that does narrow the rows still keeps the expense off the list
            const someoneElsesExpenses = buildSearchQueryJSON(`type:expense from:${RORY_ACCOUNT_ID + 1} footer-currency:EUR`);
            expect(someoneElsesExpenses && shouldOptimisticallyUpdateSearch(someoneElsesExpenses, iouReport, false, RORY_ACCOUNT_ID, transaction)).toBeFalsy();

            const narrowedByCategory = buildSearchQueryJSON(`type:expense from:${RORY_ACCOUNT_ID} category:Travel footer-currency:EUR`);
            expect(narrowedByCategory && shouldOptimisticallyUpdateSearch(narrowedByCategory, iouReport, false, RORY_ACCOUNT_ID, transaction)).toBeFalsy();
        });

        it('leaves a "from" search with a status filter as main had it, with or without a Spend footer selection', () => {
            const transaction = {...createRandomTransaction(1)};
            const iouReport: Report = {
                ...createRandomReport(2, undefined),
                type: CONST.REPORT.TYPE.EXPENSE,
                stateNum: CONST.REPORT.STATE_NUM.OPEN,
                statusNum: CONST.REPORT.STATUS_NUM.OPEN,
            };

            // Given the current user's drafts, which pairs the "from" filter with a status
            const myDrafts = buildSearchQueryJSON(`type:expense from:${RORY_ACCOUNT_ID} status:drafts`);
            const myDraftsWithFooterSelection = buildSearchQueryJSON(`type:expense from:${RORY_ACCOUNT_ID} status:drafts footer-currency:EUR`);

            // Then neither gets a new expense inserted: the footer keys are ignored, and nothing else is widened
            expect(myDrafts && shouldOptimisticallyUpdateSearch(myDrafts, iouReport, false, RORY_ACCOUNT_ID, transaction)).toBeFalsy();
            expect(myDraftsWithFooterSelection && shouldOptimisticallyUpdateSearch(myDraftsWithFooterSelection, iouReport, false, RORY_ACCOUNT_ID, transaction)).toBeFalsy();
        });

        it('when the current hash is submit action query it should only return true if the iou report is in draft state', () => {
            const transaction = {
                ...createRandomTransaction(1),
            };
            const currentSearchQueryJSON = createMock<SearchQueryJSON>({
                type: CONST.SEARCH.DATA_TYPES.EXPENSE_REPORT,
                sortBy: CONST.SEARCH.TABLE_COLUMNS.DATE,
                sortOrder: CONST.SEARCH.SORT_ORDER.DESC,
                filters: {
                    operator: CONST.SEARCH.SYNTAX_OPERATORS.AND,
                    left: {
                        operator: CONST.SEARCH.SYNTAX_OPERATORS.EQUAL_TO,
                        left: CONST.SEARCH.SYNTAX_FILTER_KEYS.ACTION,
                        right: 'submit',
                    },
                    right: {
                        operator: CONST.SEARCH.SYNTAX_OPERATORS.EQUAL_TO,
                        left: 'from',
                        right: '20671314',
                    },
                },
                inputQuery: 'sortBy:date sortOrder:desc type:expense-report action:submit from:20671314',
                flatFilters: [
                    {
                        key: CONST.SEARCH.SYNTAX_FILTER_KEYS.ACTION,
                        filters: [
                            {
                                operator: CONST.SEARCH.SYNTAX_OPERATORS.EQUAL_TO,
                                value: 'submit',
                            },
                        ],
                    },
                    {
                        key: CONST.SEARCH.SYNTAX_FILTER_KEYS.FROM,
                        filters: [
                            {
                                operator: CONST.SEARCH.SYNTAX_OPERATORS.EQUAL_TO,
                                value: '20671314',
                            },
                        ],
                    },
                ],
                hash: 939629734,
                recentSearchHash: 1023339253,
                similarSearchHash: 1855682507,
            });
            const iouReport: Report = {
                ...createRandomReport(2, undefined),
                type: CONST.REPORT.TYPE.EXPENSE,
                stateNum: CONST.REPORT.STATE_NUM.OPEN,
                statusNum: CONST.REPORT.STATUS_NUM.OPEN,
            };

            // When the report is in draft status it should return true
            expect(shouldOptimisticallyUpdateSearch(currentSearchQueryJSON, iouReport, false, RORY_ACCOUNT_ID, transaction)).toBeTruthy();

            // If the report is not in draft state it should return false
            iouReport.stateNum = CONST.REPORT.STATE_NUM.SUBMITTED;
            iouReport.statusNum = CONST.REPORT.STATUS_NUM.SUBMITTED;
            expect(shouldOptimisticallyUpdateSearch(currentSearchQueryJSON, iouReport, false, RORY_ACCOUNT_ID, transaction)).toBeFalsy();
        });

        it('when the current hash is approve action query it should only return true if the iou report is in outstanding state', () => {
            const transaction = {
                ...createRandomTransaction(1),
            };
            const currentSearchQueryJSON = createMock<SearchQueryJSON>({
                type: CONST.SEARCH.DATA_TYPES.EXPENSE_REPORT,
                sortBy: CONST.SEARCH.TABLE_COLUMNS.DATE,
                sortOrder: CONST.SEARCH.SORT_ORDER.DESC,
                filters: {
                    operator: CONST.SEARCH.SYNTAX_OPERATORS.AND,
                    left: {
                        operator: CONST.SEARCH.SYNTAX_OPERATORS.EQUAL_TO,
                        left: CONST.SEARCH.SYNTAX_FILTER_KEYS.ACTION,
                        right: 'approve',
                    },
                    right: {
                        operator: CONST.SEARCH.SYNTAX_OPERATORS.EQUAL_TO,
                        left: 'to',
                        right: '20671314',
                    },
                },
                flatFilters: [
                    {
                        key: CONST.SEARCH.SYNTAX_FILTER_KEYS.ACTION,
                        filters: [
                            {
                                operator: CONST.SEARCH.SYNTAX_OPERATORS.EQUAL_TO,
                                value: 'approve',
                            },
                        ],
                    },
                    {
                        key: CONST.SEARCH.SYNTAX_FILTER_KEYS.TO,
                        filters: [
                            {
                                operator: CONST.SEARCH.SYNTAX_OPERATORS.EQUAL_TO,
                                value: '20671314',
                            },
                        ],
                    },
                ],
                hash: 1685631874,
                inputQuery: 'sortBy:date sortOrder:desc type:expense-report action:approve to:20671314',
                recentSearchHash: 244251677,
                similarSearchHash: 1539858783,
            });
            const iouReport: Report = {
                ...createRandomReport(2, undefined),
                type: CONST.REPORT.TYPE.EXPENSE,
                stateNum: CONST.REPORT.STATE_NUM.OPEN,
                statusNum: CONST.REPORT.STATUS_NUM.OPEN,
            };

            // When the report is in draft status it should return false
            expect(shouldOptimisticallyUpdateSearch(currentSearchQueryJSON, iouReport, false, RORY_ACCOUNT_ID, transaction)).toBeFalsy();

            // If the report is in outstanding state it should return true
            iouReport.stateNum = CONST.REPORT.STATE_NUM.SUBMITTED;
            iouReport.statusNum = CONST.REPORT.STATUS_NUM.SUBMITTED;
            expect(shouldOptimisticallyUpdateSearch(currentSearchQueryJSON, iouReport, false, RORY_ACCOUNT_ID, transaction)).toBeTruthy();
        });

        it('when the current hash is unapproved cash action query it should only return true if the iou report is in either draft or outstanding state', () => {
            const transaction = {
                ...createRandomTransaction(1),
                reimbursable: true,
            };
            const currentSearchQueryJSON = createMock<SearchQueryJSON>({
                type: CONST.SEARCH.DATA_TYPES.EXPENSE,
                sortBy: CONST.SEARCH.TABLE_COLUMNS.DATE,
                sortOrder: CONST.SEARCH.SORT_ORDER.DESC,
                groupBy: CONST.SEARCH.GROUP_BY.FROM,
                filters: {
                    operator: CONST.SEARCH.SYNTAX_OPERATORS.AND,
                    left: {
                        operator: CONST.SEARCH.SYNTAX_OPERATORS.EQUAL_TO,
                        left: CONST.SEARCH.SYNTAX_FILTER_KEYS.STATUS,
                        right: [CONST.SEARCH.STATUS.EXPENSE.DRAFTS, CONST.SEARCH.STATUS.EXPENSE.OUTSTANDING],
                    },
                    right: {
                        operator: CONST.SEARCH.SYNTAX_OPERATORS.EQUAL_TO,
                        left: 'reimbursable',
                        right: 'yes',
                    },
                },
                flatFilters: [
                    {
                        key: CONST.SEARCH.SYNTAX_FILTER_KEYS.STATUS,
                        filters: [
                            {
                                operator: CONST.SEARCH.SYNTAX_OPERATORS.EQUAL_TO,
                                value: CONST.SEARCH.STATUS.EXPENSE.DRAFTS,
                            },
                            {
                                operator: CONST.SEARCH.SYNTAX_OPERATORS.EQUAL_TO,
                                value: CONST.SEARCH.STATUS.EXPENSE.OUTSTANDING,
                            },
                        ],
                    },
                    {
                        key: CONST.SEARCH.SYNTAX_FILTER_KEYS.REIMBURSABLE,
                        filters: [
                            {
                                operator: CONST.SEARCH.SYNTAX_OPERATORS.EQUAL_TO,
                                value: 'yes',
                            },
                        ],
                    },
                ],
                hash: 1967417738,
                inputQuery: 'sortBy:date sortOrder:desc type:expense groupBy:from status:drafts,outstanding reimbursable:yes',
                recentSearchHash: 1043581824,
                similarSearchHash: 1832274510,
            });

            const iouReport: Report = {
                ...createRandomReport(2, undefined),
                type: CONST.REPORT.TYPE.EXPENSE,
                stateNum: CONST.REPORT.STATE_NUM.OPEN,
                statusNum: CONST.REPORT.STATUS_NUM.OPEN,
            };

            // When the report is in draft status it should return true
            expect(shouldOptimisticallyUpdateSearch(currentSearchQueryJSON, iouReport, false, RORY_ACCOUNT_ID, transaction)).toBeTruthy();

            // If the report is in approved state it should return false
            iouReport.stateNum = CONST.REPORT.STATE_NUM.APPROVED;
            iouReport.statusNum = CONST.REPORT.STATUS_NUM.APPROVED;
            expect(shouldOptimisticallyUpdateSearch(currentSearchQueryJSON, iouReport, false, RORY_ACCOUNT_ID, transaction)).toBeFalsy();
        });

        it('when the current hash includes a policyID filter it should only return true if the iou report matches the policyID filter', () => {
            const transaction = {
                ...createRandomTransaction(1),
            };
            const policyID = '12345';
            const currentSearchQueryJSON = createMock<SearchQueryJSON>({
                type: 'expense',
                sortBy: 'date',
                sortOrder: 'desc',
                filters: {operator: 'eq', left: 'policyID', right: policyID},
                inputQuery: `type:expense sortBy:date sortOrder:desc policyID:${policyID}`,
                flatFilters: [
                    {
                        key: CONST.SEARCH.SYNTAX_FILTER_KEYS.POLICY_ID,
                        filters: [{operator: CONST.SEARCH.SYNTAX_OPERATORS.EQUAL_TO, value: policyID}],
                    },
                ],
                hash: 591785022,
                recentSearchHash: 714245044,
                similarSearchHash: 1023624110,
                rawFilterList: [
                    {
                        key: 'policyID',
                        operator: 'eq',
                        value: policyID,
                        isDefault: true,
                    },
                ],
            });

            // When the IOU report has a matching policyID, it should return true
            const matchingIOUReport: Report = {
                ...createRandomReport(2, undefined),
                type: CONST.REPORT.TYPE.EXPENSE,
                policyID,
                stateNum: CONST.REPORT.STATE_NUM.OPEN,
                statusNum: CONST.REPORT.STATUS_NUM.OPEN,
            };
            expect(shouldOptimisticallyUpdateSearch(currentSearchQueryJSON, matchingIOUReport, false, RORY_ACCOUNT_ID, transaction)).toBeTruthy();

            // When the IOU report has a different policyID, it should return false
            const nonMatchingIOUReport: Report = {
                ...createRandomReport(3, undefined),
                type: CONST.REPORT.TYPE.EXPENSE,
                policyID: 'differentPolicyID',
                stateNum: CONST.REPORT.STATE_NUM.OPEN,
                statusNum: CONST.REPORT.STATUS_NUM.OPEN,
            };
            expect(shouldOptimisticallyUpdateSearch(currentSearchQueryJSON, nonMatchingIOUReport, false, RORY_ACCOUNT_ID, transaction)).toBeFalsy();
        });

        it('when the current hash includes a positive policyID filter and there is no iou report, it should return false', () => {
            const transaction = {
                ...createRandomTransaction(1),
                reportID: CONST.REPORT.UNREPORTED_REPORT_ID,
            };
            const policyID = '12345';
            const currentSearchQueryJSON = createMock<SearchQueryJSON>({
                type: 'expense',
                sortBy: 'date',
                sortOrder: 'desc',
                filters: {operator: 'eq', left: 'policyID', right: policyID},
                inputQuery: `type:expense sortBy:date sortOrder:desc policyID:${policyID}`,
                flatFilters: [
                    {
                        key: CONST.SEARCH.SYNTAX_FILTER_KEYS.POLICY_ID,
                        filters: [{operator: CONST.SEARCH.SYNTAX_OPERATORS.EQUAL_TO, value: policyID}],
                    },
                ],
                hash: 591785023,
                recentSearchHash: 714245045,
                similarSearchHash: 1023624111,
            });

            expect(shouldOptimisticallyUpdateSearch(currentSearchQueryJSON, undefined, false, RORY_ACCOUNT_ID, transaction)).toBeFalsy();
        });

        it('when the current hash includes a non-negated status filter it should only return true if the iou report matches the status', () => {
            const transaction = {
                ...createRandomTransaction(1),
            };
            const currentSearchQueryJSON: SearchQueryJSON = {
                type: CONST.SEARCH.DATA_TYPES.EXPENSE,
                sortBy: CONST.SEARCH.TABLE_COLUMNS.DATE,
                sortOrder: CONST.SEARCH.SORT_ORDER.DESC,
                view: CONST.SEARCH.VIEW.TABLE,
                filters: {
                    operator: CONST.SEARCH.SYNTAX_OPERATORS.EQUAL_TO,
                    left: CONST.SEARCH.SYNTAX_FILTER_KEYS.STATUS,
                    right: CONST.SEARCH.STATUS.EXPENSE.APPROVED,
                },
                inputQuery: 'type:expense sortBy:date sortOrder:desc status:approved',
                flatFilters: [
                    {
                        key: CONST.SEARCH.SYNTAX_FILTER_KEYS.STATUS,
                        filters: [{operator: CONST.SEARCH.SYNTAX_OPERATORS.EQUAL_TO, value: CONST.SEARCH.STATUS.EXPENSE.APPROVED}],
                    },
                ],
                hash: 100000001,
                recentSearchHash: 100000002,
                similarSearchHash: 100000003,
            };

            // When the IOU report is approved (matches status:approved), it should return true
            const approvedIOUReport: Report = {
                ...createRandomReport(2, undefined),
                type: CONST.REPORT.TYPE.EXPENSE,
                stateNum: CONST.REPORT.STATE_NUM.APPROVED,
                statusNum: CONST.REPORT.STATUS_NUM.APPROVED,
            };
            expect(shouldOptimisticallyUpdateSearch(currentSearchQueryJSON, approvedIOUReport, false, RORY_ACCOUNT_ID, transaction)).toBeTruthy();

            // When the IOU report is in draft (does not match status:approved), it should return false
            const draftIOUReport: Report = {
                ...createRandomReport(3, undefined),
                type: CONST.REPORT.TYPE.EXPENSE,
                stateNum: CONST.REPORT.STATE_NUM.OPEN,
                statusNum: CONST.REPORT.STATUS_NUM.OPEN,
            };
            expect(shouldOptimisticallyUpdateSearch(currentSearchQueryJSON, draftIOUReport, false, RORY_ACCOUNT_ID, transaction)).toBeFalsy();
        });

        it('when the current hash includes a negated status filter it should return true for iou reports that do not match the excluded status', () => {
            const transaction = {
                ...createRandomTransaction(1),
            };
            const currentSearchQueryJSON: SearchQueryJSON = {
                type: CONST.SEARCH.DATA_TYPES.EXPENSE,
                sortBy: CONST.SEARCH.TABLE_COLUMNS.DATE,
                sortOrder: CONST.SEARCH.SORT_ORDER.DESC,
                view: CONST.SEARCH.VIEW.TABLE,
                filters: {
                    operator: CONST.SEARCH.SYNTAX_OPERATORS.NOT_EQUAL_TO,
                    left: CONST.SEARCH.SYNTAX_FILTER_KEYS.STATUS,
                    right: CONST.SEARCH.STATUS.EXPENSE.APPROVED,
                },
                inputQuery: 'type:expense sortBy:date sortOrder:desc status!=approved',
                flatFilters: [
                    {
                        key: CONST.SEARCH.SYNTAX_FILTER_KEYS.STATUS,
                        filters: [{operator: CONST.SEARCH.SYNTAX_OPERATORS.NOT_EQUAL_TO, value: CONST.SEARCH.STATUS.EXPENSE.APPROVED}],
                    },
                ],
                hash: 100000011,
                recentSearchHash: 100000012,
                similarSearchHash: 100000013,
            };

            // With status!=approved, a draft report (which is NOT approved) should return true...
            const draftIOUReport: Report = {
                ...createRandomReport(2, undefined),
                type: CONST.REPORT.TYPE.EXPENSE,
                stateNum: CONST.REPORT.STATE_NUM.OPEN,
                statusNum: CONST.REPORT.STATUS_NUM.OPEN,
            };
            expect(shouldOptimisticallyUpdateSearch(currentSearchQueryJSON, draftIOUReport, false, RORY_ACCOUNT_ID, transaction)).toBeTruthy();

            // ...and an outstanding report (also NOT approved) should return true
            const outstandingIOUReport: Report = {
                ...createRandomReport(3, undefined),
                type: CONST.REPORT.TYPE.EXPENSE,
                stateNum: CONST.REPORT.STATE_NUM.SUBMITTED,
                statusNum: CONST.REPORT.STATUS_NUM.SUBMITTED,
            };
            expect(shouldOptimisticallyUpdateSearch(currentSearchQueryJSON, outstandingIOUReport, false, RORY_ACCOUNT_ID, transaction)).toBeTruthy();
        });

        it('when the current hash includes a negated policyID filter it should only return true if the iou report does not match the policyID filter', () => {
            const transaction = {
                ...createRandomTransaction(1),
            };
            const policyID = '12345';
            const currentSearchQueryJSON: SearchQueryJSON = {
                type: CONST.SEARCH.DATA_TYPES.EXPENSE,
                sortBy: CONST.SEARCH.TABLE_COLUMNS.DATE,
                sortOrder: CONST.SEARCH.SORT_ORDER.DESC,
                view: CONST.SEARCH.VIEW.TABLE,
                filters: {operator: CONST.SEARCH.SYNTAX_OPERATORS.NOT_EQUAL_TO, left: CONST.SEARCH.SYNTAX_FILTER_KEYS.POLICY_ID, right: policyID},
                inputQuery: `type:expense sortBy:date sortOrder:desc policyID!=${policyID}`,
                flatFilters: [
                    {
                        key: CONST.SEARCH.SYNTAX_FILTER_KEYS.POLICY_ID,
                        filters: [{operator: CONST.SEARCH.SYNTAX_OPERATORS.NOT_EQUAL_TO, value: policyID}],
                    },
                ],
                hash: 100000021,
                recentSearchHash: 100000022,
                similarSearchHash: 100000023,
            };

            // When the IOU report has a different policyID (not excluded), it should return true
            const nonMatchingIOUReport: Report = {
                ...createRandomReport(2, undefined),
                type: CONST.REPORT.TYPE.EXPENSE,
                policyID: 'differentPolicyID',
                stateNum: CONST.REPORT.STATE_NUM.OPEN,
                statusNum: CONST.REPORT.STATUS_NUM.OPEN,
            };
            expect(shouldOptimisticallyUpdateSearch(currentSearchQueryJSON, nonMatchingIOUReport, false, RORY_ACCOUNT_ID, transaction)).toBeTruthy();

            // When the IOU report has the excluded policyID, it should return false
            const matchingIOUReport: Report = {
                ...createRandomReport(3, undefined),
                type: CONST.REPORT.TYPE.EXPENSE,
                policyID,
                stateNum: CONST.REPORT.STATE_NUM.OPEN,
                statusNum: CONST.REPORT.STATUS_NUM.OPEN,
            };
            expect(shouldOptimisticallyUpdateSearch(currentSearchQueryJSON, matchingIOUReport, false, RORY_ACCOUNT_ID, transaction)).toBeFalsy();
        });
    });

    describe('getSearchOnyxUpdate', () => {
        it.each([
            ['Unique', true],
            ['Other', false],
        ])('writes only the matching merchant snapshot before a server response: %s', (merchant, expected) => {
            // Given an active merchant search with no server snapshot yet
            const queryJSON = buildSearchQueryJSON('type:expense merchant:Unique');
            if (!queryJSON) {
                throw new Error('Expected a valid merchant query');
            }
            jest.mocked(getCurrentSearchQueryJSON).mockReturnValueOnce(queryJSON);
            const transaction = {...createRandomTransaction(1), merchant, modifiedMerchant: undefined};

            // When the expense creation builds its optimistic data, including while offline
            const result = getSearchOnyxUpdate({
                currentUserPersonalDetails: {accountID: RORY_ACCOUNT_ID, login: RORY_EMAIL},
                transaction,
                participant: {accountID: 42, login: 'test@test.com'},
                transactionThreadReportID: undefined,
                isInvoice: false,
            });
            const update = result?.optimisticData?.find((entry) => entry.key === `${ONYXKEYS.COLLECTION.SNAPSHOT}${queryJSON.hash}`);

            // Then only a matching expense is inserted, with the hash needed to render immediately
            expect(!!update).toBe(expected);
            if (expected) {
                expect(update?.value).toHaveProperty(`data.${ONYXKEYS.COLLECTION.TRANSACTION}${transaction.transactionID}.merchant`, merchant);
                expect(update?.value).toHaveProperty('search.hash', queryJSON.hash);
            }
        });

        it('records access for every snapshot it writes, in the same batch as the snapshots', () => {
            // Given an active merchant search the new expense matches
            const queryJSON = buildSearchQueryJSON('type:expense merchant:Unique');
            if (!queryJSON) {
                throw new Error('Expected a valid merchant query');
            }
            jest.mocked(getCurrentSearchQueryJSON).mockReturnValueOnce(queryJSON);

            // When the expense creation builds its optimistic data
            const result = getSearchOnyxUpdate({
                currentUserPersonalDetails: {accountID: RORY_ACCOUNT_ID, login: RORY_EMAIL},
                transaction: {...createRandomTransaction(1), merchant: 'Unique', modifiedMerchant: undefined},
                participant: {accountID: 42, login: 'test@test.com'},
                transactionThreadReportID: undefined,
                isInvoice: false,
            });

            // Then each written snapshot gets an access record applied with it, so one evicted before the deferred write lands is still tracked
            const writtenHashes = (result?.optimisticData ?? [])
                .filter((update) => update.key.startsWith(ONYXKEYS.COLLECTION.SNAPSHOT))
                .map((update) => update.key.slice(ONYXKEYS.COLLECTION.SNAPSHOT.length));
            const accessUpdate = result?.optimisticData?.find((update) => update.key === ONYXKEYS.SEARCH_SNAPSHOT_ACCESS);
            expect(writtenHashes).toContain(String(queryJSON.hash));
            expect(Object.keys(accessUpdate?.value ?? {}).sort()).toEqual(writtenHashes.sort());
        });

        it('returns undefined when the participant has no accountID', () => {
            const result = getSearchOnyxUpdate({
                currentUserPersonalDetails: {accountID: RORY_ACCOUNT_ID, login: RORY_EMAIL},
                transaction: {...createRandomTransaction(1)},
                participant: {},
                iouReport: undefined,
                iouAction: undefined,
                policy: undefined,
                transactionThreadReportID: undefined,
                isFromOneTransactionReport: false,
                isInvoice: false,
            });
            expect(result).toBeUndefined();
        });

        it('patches the default Spend > Expenses snapshot even when the page was never visited', () => {
            // Compute the real canned Expenses hash from the unmocked helpers.
            const actualSearchQueryUtils = jest.requireActual<typeof SearchQueryUtils>('@src/libs/SearchQueryUtils');
            const cannedExpensesQuery = actualSearchQueryUtils.buildCannedSearchQuery();
            const cannedExpensesHash = actualSearchQueryUtils.buildSearchQueryJSON(cannedExpensesQuery)?.hash;

            // Feed the real canned query strings through the mocked builder so getSearchOnyxUpdate can
            // register the canned hashes (the mock returns undefined by default).
            jest.mocked(buildCannedSearchQuery).mockImplementation(actualSearchQueryUtils.buildCannedSearchQuery);

            // Simulate a never-visited Spend > Expenses page: no snapshot records a query for the
            // canned hash (Onyx is cleared before each test) and the active search (mocked) is a different hash.
            const iouReport: Report = {
                ...createRandomReport(2, undefined),
                type: CONST.REPORT.TYPE.EXPENSE,
                stateNum: CONST.REPORT.STATE_NUM.OPEN,
                statusNum: CONST.REPORT.STATUS_NUM.OPEN,
            };

            const result = getSearchOnyxUpdate({
                currentUserPersonalDetails: {accountID: RORY_ACCOUNT_ID, login: RORY_EMAIL},
                transaction: {...createRandomTransaction(1)},
                participant: {accountID: 42, login: 'test@test.com'},
                iouReport,
                iouAction: undefined,
                policy: undefined,
                transactionThreadReportID: undefined,
                isFromOneTransactionReport: false,
                isInvoice: false,
            });

            const cannedSnapshotKey = `${ONYXKEYS.COLLECTION.SNAPSHOT}${cannedExpensesHash}`;
            const cannedUpdate = result?.optimisticData?.find((update) => update.key === cannedSnapshotKey);
            expect(cannedUpdate).toBeDefined();

            // The snapshot must carry its own `hash` or the never-visited page's `isSearchDataLoaded` gate stays
            // false and the page renders "Nothing to show" even though the transaction data was merged in.
            expect(cannedUpdate?.value).toHaveProperty('search.hash', cannedExpensesHash);
        });

        it('writes the group-by:from drill-down snapshot under a hash that excludes the group limit', () => {
            // Given an active `group-by:from` search whose `limit` is meant to bound how many member groups show.
            // `limit` is part of the query hash, so if the optimistic per-member snapshot kept it, the snapshot
            // would land on a hash the group row never reads and expanding the row would show nothing.
            const actualSearchQueryUtils = jest.requireActual<typeof SearchQueryUtils>('@src/libs/SearchQueryUtils');
            const groupedQueryJSON = actualSearchQueryUtils.buildSearchQueryJSON('type:expense group-by:from limit:10');
            if (!groupedQueryJSON) {
                throw new Error('Failed to parse the group-by:from search query');
            }
            expect(groupedQueryJSON.limit).toBe(10);

            // The drill-down query the group row builds: the grouping is replaced by a `from:<member>` filter.
            const drillDownFlatFilters = groupedQueryJSON.flatFilters.filter((filter) => filter.key !== CONST.SEARCH.SYNTAX_FILTER_KEYS.FROM);
            drillDownFlatFilters.push({
                key: CONST.SEARCH.SYNTAX_FILTER_KEYS.FROM,
                filters: [{operator: CONST.SEARCH.SYNTAX_OPERATORS.EQUAL_TO, value: RORY_ACCOUNT_ID}],
            });
            const buildDrillDownHash = (keepLimit: boolean) =>
                actualSearchQueryUtils.buildSearchQueryJSON(
                    actualSearchQueryUtils.buildSearchQueryString({
                        ...groupedQueryJSON,
                        groupBy: undefined,
                        limit: keepLimit ? groupedQueryJSON.limit : undefined,
                        flatFilters: drillDownFlatFilters,
                    }),
                )?.hash;
            const hashWithoutLimit = buildDrillDownHash(false);
            const hashWithLimit = buildDrillDownHash(true);
            // The whole point of the fix only exists if `limit` actually changes the hash.
            expect(hashWithoutLimit).toBeDefined();
            expect(hashWithoutLimit).not.toBe(hashWithLimit);

            // Only the active search should be patched. Onyx is cleared before each test, so no snapshot
            // records another query that could write the same hash.
            const iouReport: Report = {
                ...createRandomReport(2, undefined),
                type: CONST.REPORT.TYPE.EXPENSE,
                stateNum: CONST.REPORT.STATE_NUM.OPEN,
                statusNum: CONST.REPORT.STATUS_NUM.OPEN,
            };

            // When an expense is created while that grouped search is open.
            // `getSearchOnyxUpdate` reads the active search exactly once, and `mockReturnValueOnce` restores the
            // suite-wide default afterwards so this override cannot leak into the following tests.
            jest.mocked(getCurrentSearchQueryJSON).mockReturnValueOnce(groupedQueryJSON);
            const result = getSearchOnyxUpdate({
                currentUserPersonalDetails: {accountID: RORY_ACCOUNT_ID, login: RORY_EMAIL},
                transaction: {...createRandomTransaction(1), reimbursable: true},
                participant: {accountID: 42, login: 'test@test.com'},
                iouReport,
                iouAction: undefined,
                policy: undefined,
                transactionThreadReportID: undefined,
                isFromOneTransactionReport: false,
                isInvoice: false,
            });

            // Then the per-member snapshot is written under the limit-free hash the group row reads,
            // and nothing is written under the hash that would result from carrying `limit` over
            const optimisticKeys = result?.optimisticData?.map((update) => update.key) ?? [];
            expect(optimisticKeys).toContain(`${ONYXKEYS.COLLECTION.SNAPSHOT}${hashWithoutLimit}`);
            expect(optimisticKeys).not.toContain(`${ONYXKEYS.COLLECTION.SNAPSHOT}${hashWithLimit}`);

            // And that snapshot carries its own hash, without which the drill-down page stays gated on
            // `isSearchDataLoaded` and renders "Nothing to show"
            const drillDownUpdate = result?.optimisticData?.find((update) => update.key === `${ONYXKEYS.COLLECTION.SNAPSHOT}${hashWithoutLimit}`);
            expect(drillDownUpdate?.value).toHaveProperty('search.hash', hashWithoutLimit);
        });

        // Builds the snapshot update for a transaction whose `modifiedMerchant` starts at the given value, and
        // returns the optimistic snapshot update plus its transaction key so each case only asserts on the outcome.
        const getSnapshotUpdateForModifiedMerchant = (modifiedMerchant: string | undefined) => {
            const iouReport: Report = {
                ...createRandomReport(2, undefined),
                type: CONST.REPORT.TYPE.EXPENSE,
                stateNum: CONST.REPORT.STATE_NUM.OPEN,
                statusNum: CONST.REPORT.STATUS_NUM.OPEN,
            };
            const transaction = {
                ...createRandomTransaction(1),
                reimbursable: true,
                merchant: 'Coffee Shop',
                modifiedMerchant,
            };

            const result = getSearchOnyxUpdate({
                currentUserPersonalDetails: {accountID: RORY_ACCOUNT_ID, login: RORY_EMAIL},
                transaction,
                participant: {accountID: 42, login: 'test@test.com'},
                iouReport,
                iouAction: undefined,
                policy: undefined,
                transactionThreadReportID: undefined,
                isFromOneTransactionReport: false,
                isInvoice: false,
            });

            const snapshotKey = `${ONYXKEYS.COLLECTION.SNAPSHOT}${unapprovedCashHash}`;
            const update = result?.optimisticData?.find((u) => u.key === snapshotKey);
            const transactionKey = `${ONYXKEYS.COLLECTION.TRANSACTION}${transaction.transactionID}`;
            return {update, transactionKey};
        };

        // Repro of #99500: a self-DM split submitted to a workspace inherits a stale `(none)`/`Expense` placeholder
        // `modifiedMerchant` in its snapshot at split-creation time. Because `isMerchantMissing` reads
        // `modifiedMerchant` before `merchant`, spreading the fresh transaction via Onyx.merge would keep the stale
        // placeholder and show a false "Missing Merchant". The snapshot write must clear it with `''` (which
        // Onyx.merge honors and every reader treats as "not set") so `isMerchantMissing` falls through to the
        // merchant the user actually entered, while keeping the key for later merges to land on (#101700).
        it.each([undefined, '', CONST.TRANSACTION.PARTIAL_TRANSACTION_MERCHANT, CONST.TRANSACTION.DEFAULT_MERCHANT])(
            'clears a non-genuine modifiedMerchant (%s) with an empty string so the stale placeholder cannot survive the Onyx.merge',
            (modifiedMerchant) => {
                // Given a transaction whose modifiedMerchant is absent or a placeholder
                // When the optimistic snapshot update is built for it
                const {update, transactionKey} = getSnapshotUpdateForModifiedMerchant(modifiedMerchant);

                // Then the snapshot keeps the entered merchant and resets modifiedMerchant to the "not set" value
                expect(update).toBeDefined();
                expect(update?.value).toHaveProperty(['data', transactionKey, 'merchant'], 'Coffee Shop');
                expect(update?.value).toHaveProperty(['data', transactionKey, 'modifiedMerchant'], '');
            },
        );

        it('lets the SmartScan result reach the optimistic snapshot entry so Spend does not show Missing merchant', async () => {
            // Given a scanned expense whose optimistic snapshot entry is written by the client, before the scan
            // result exists. Onyx only mirrors keys that already exist on a snapshot entry into it, so the entry
            // must carry the modified* keys for the SmartScan result to reach Spend > Expenses (#101700).
            const iouReport: Report = {
                ...createRandomReport(2, undefined),
                type: CONST.REPORT.TYPE.EXPENSE,
                stateNum: CONST.REPORT.STATE_NUM.OPEN,
                statusNum: CONST.REPORT.STATUS_NUM.OPEN,
            };
            const transaction: Transaction = {
                ...createRandomTransaction(1),
                reportID: iouReport.reportID,
                reimbursable: true,
                amount: 0,
                currency: 'UZS',
                created: '2026-09-28',
                merchant: CONST.TRANSACTION.PARTIAL_TRANSACTION_MERCHANT,
                modifiedMerchant: undefined,
                modifiedAmount: undefined,
                modifiedCurrency: undefined,
                modifiedCreated: undefined,
                receipt: {state: CONST.IOU.RECEIPT_STATE.SCANNING},
            };
            const transactionKey = `${ONYXKEYS.COLLECTION.TRANSACTION}${transaction.transactionID}` as const;
            const snapshotKey = `${ONYXKEYS.COLLECTION.SNAPSHOT}${unapprovedCashHash}` as const;
            const result = getSearchOnyxUpdate({
                currentUserPersonalDetails: {accountID: RORY_ACCOUNT_ID, login: RORY_EMAIL},
                transaction,
                participant: {accountID: 42, login: 'test@test.com'},
                iouReport,
                iouAction: undefined,
                policy: undefined,
                transactionThreadReportID: undefined,
                isFromOneTransactionReport: false,
                isInvoice: false,
            });
            await Onyx.set(transactionKey, transaction);
            await Onyx.update(result?.optimisticData ?? []);
            await waitForBatchedUpdates();

            // When SmartScan completes and the server merges its result into the live transaction
            await Onyx.update([
                {
                    onyxMethod: Onyx.METHOD.MERGE,
                    key: transactionKey,
                    value: {
                        modifiedMerchant: 'Blue Bottle Coffee',
                        modifiedAmount: -3114,
                        modifiedCurrency: 'USD',
                        modifiedCreated: '2026-09-15 10:42:00',
                        receipt: {state: CONST.IOU.RECEIPT_STATE.SCAN_COMPLETE},
                    },
                },
            ]);
            await waitForBatchedUpdates();

            // Then the snapshot entry carries the scanned values and no longer reports missing SmartScan fields
            const snapshot = await getOnyxValue(snapshotKey);
            const snapshotTransaction = snapshot?.data?.[transactionKey];
            expect(snapshotTransaction?.modifiedMerchant).toBe('Blue Bottle Coffee');
            expect(snapshotTransaction?.modifiedAmount).toBe(-3114);
            expect(snapshotTransaction?.modifiedCurrency).toBe('USD');
            expect(snapshotTransaction?.modifiedCreated).toBe('2026-09-15 10:42:00');
            expect(snapshotTransaction?.receipt?.state).toBe(CONST.IOU.RECEIPT_STATE.SCAN_COMPLETE);
            expect(hasMissingSmartscanFields(snapshotTransaction, iouReport)).toBe(false);
        });

        it('seeds modifiedCreated with created so the snapshot row stays in its group-by date bucket before the scan lands', async () => {
            // Given a scanned expense that has no modifiedCreated yet. The group-by date buckets read
            // `modifiedCreated ?? created`, so an empty-string seed would win over `created` and drop the row out of its bucket.
            const iouReport: Report = {
                ...createRandomReport(2, undefined),
                type: CONST.REPORT.TYPE.EXPENSE,
                stateNum: CONST.REPORT.STATE_NUM.OPEN,
                statusNum: CONST.REPORT.STATUS_NUM.OPEN,
            };
            const transaction: Transaction = {
                ...createRandomTransaction(1),
                reimbursable: true,
                created: '2026-09-18',
                modifiedCreated: undefined,
            };

            // When the optimistic snapshot update is built for it
            const result = getSearchOnyxUpdate({
                currentUserPersonalDetails: {accountID: RORY_ACCOUNT_ID, login: RORY_EMAIL},
                transaction,
                participant: {accountID: 42, login: 'test@test.com'},
                iouReport,
                iouAction: undefined,
                policy: undefined,
                transactionThreadReportID: undefined,
                isFromOneTransactionReport: false,
                isInvoice: false,
            });

            // Then the snapshot row carries the creation date as modifiedCreated and still matches its month bucket
            const snapshotKey = `${ONYXKEYS.COLLECTION.SNAPSHOT}${unapprovedCashHash}` as const;
            const update = result?.optimisticData?.find((u) => u.key === snapshotKey);
            const transactionKey = `${ONYXKEYS.COLLECTION.TRANSACTION}${transaction.transactionID}` as const;
            expect(update?.value).toHaveProperty(['data', transactionKey, 'modifiedCreated'], '2026-09-18');
            await Onyx.update(result?.optimisticData ?? []);
            await waitForBatchedUpdates();
            const snapshot = await getOnyxValue(snapshotKey);
            const snapshotTransaction = snapshot?.data?.[transactionKey];
            expect(snapshotTransaction).toBeDefined();
            if (!snapshotTransaction) {
                return;
            }
            const monthGroup = createMock<TransactionMonthGroupListItemType>({groupedBy: CONST.SEARCH.GROUP_BY.MONTH, year: 2026, month: 9, transactions: []});
            expect(isTransactionMatchWithGroupItem(snapshotTransaction, monthGroup, CONST.SEARCH.GROUP_BY.MONTH)).toBe(true);
        });

        it('preserves a genuinely edited modifiedMerchant in the snapshot', () => {
            // The clear must only apply to an absent/placeholder modifiedMerchant. A real edited merchant is a
            // genuine value and must be preserved so the Search view keeps showing it.
            const {update, transactionKey} = getSnapshotUpdateForModifiedMerchant('Edited Merchant');
            expect(update).toBeDefined();
            expect(update?.value).toHaveProperty(['data', transactionKey, 'modifiedMerchant'], 'Edited Merchant');
        });

        it('writes the given current user details as the sender in the snapshot', () => {
            // Given an expense search and current user details whose display name and avatar differ from the stored personal details
            jest.mocked(getCurrentSearchQueryJSON).mockReturnValueOnce(buildSearchQueryJSON('type:expense'));
            const transaction = createRandomTransaction(1);
            const currentUserPersonalDetails = {accountID: RORY_ACCOUNT_ID, login: RORY_EMAIL, displayName: 'Rory Given', avatar: 'https://example.com/rory.png'};

            // When the search update is built for an expense from Rory to another user
            const result = getSearchOnyxUpdate({
                transaction,
                participant: {accountID: RORY_ACCOUNT_ID + 1, login: 'other@expensifail.com'},
                iouReport: undefined,
                iouAction: undefined,
                policy: undefined,
                transactionThreadReportID: undefined,
                isFromOneTransactionReport: false,
                isInvoice: false,
                currentUserPersonalDetails,
            });

            // Then the snapshot lists Rory with the given display name, avatar and login
            const snapshotUpdate = result?.optimisticData?.find((update) => String(update.key).startsWith(ONYXKEYS.COLLECTION.SNAPSHOT));
            expect(snapshotUpdate?.value).toHaveProperty(['data', ONYXKEYS.PERSONAL_DETAILS_LIST, String(RORY_ACCOUNT_ID)], {
                accountID: RORY_ACCOUNT_ID,
                avatar: 'https://example.com/rory.png',
                displayName: 'Rory Given',
                login: RORY_EMAIL,
            });
        });

        it('writes the money-request action under the self-DM chat when there is no iouReport', () => {
            const actualSearchQueryUtils = jest.requireActual<typeof SearchQueryUtils>('@src/libs/SearchQueryUtils');
            jest.mocked(buildCannedSearchQuery).mockImplementation(actualSearchQueryUtils.buildCannedSearchQuery);

            const selfDMReportID = 'self-dm-report';
            const transaction = {...createRandomTransaction(1), reportID: CONST.REPORT.UNREPORTED_REPORT_ID};
            const iouAction = {
                reportActionID: 'action-1',
                reportID: selfDMReportID,
                actionName: CONST.REPORT.ACTIONS.TYPE.IOU,
                actorAccountID: RORY_ACCOUNT_ID,
                created: '2024-01-01 00:00:00',
                originalMessage: {
                    IOUTransactionID: transaction.transactionID,
                    amount: transaction.amount,
                    currency: transaction.currency,
                    type: CONST.IOU.REPORT_ACTION_TYPE.TRACK,
                },
            };

            const result = getSearchOnyxUpdate({
                currentUserPersonalDetails: {accountID: RORY_ACCOUNT_ID, login: RORY_EMAIL},
                transaction,
                participant: {accountID: RORY_ACCOUNT_ID, login: RORY_EMAIL},
                iouReport: undefined,
                iouAction,
                policy: undefined,
                transactionThreadReportID: undefined,
                isFromOneTransactionReport: false,
                isInvoice: false,
            });

            const snapshotUpdate = result?.optimisticData?.find((update) => String(update.key).startsWith(ONYXKEYS.COLLECTION.SNAPSHOT));
            expect(snapshotUpdate).toBeDefined();
            expect(snapshotUpdate?.value).toHaveProperty(['data', `${ONYXKEYS.COLLECTION.REPORT_ACTIONS}${selfDMReportID}`, iouAction.reportActionID, 'actorAccountID'], RORY_ACCOUNT_ID);
            expect(snapshotUpdate?.value).toHaveProperty(['data', ONYXKEYS.PERSONAL_DETAILS_LIST, String(RORY_ACCOUNT_ID), 'displayName']);
            expect(snapshotUpdate?.value).toHaveProperty(['data', `${ONYXKEYS.COLLECTION.TRANSACTION}${transaction.transactionID}`, 'reportID'], CONST.REPORT.UNREPORTED_REPORT_ID);
        });

        it('clears the previous money-request action IOUTransactionID in the snapshot when moving', () => {
            const actualSearchQueryUtils = jest.requireActual<typeof SearchQueryUtils>('@src/libs/SearchQueryUtils');
            jest.mocked(buildCannedSearchQuery).mockImplementation(actualSearchQueryUtils.buildCannedSearchQuery);

            const oldReportID = 'old-report';
            const oldActionID = 'old-action';
            const transaction = {...createRandomTransaction(1), reportID: CONST.REPORT.UNREPORTED_REPORT_ID};

            const result = getSearchOnyxUpdate({
                currentUserPersonalDetails: {accountID: RORY_ACCOUNT_ID, login: RORY_EMAIL},
                transaction,
                participant: {accountID: RORY_ACCOUNT_ID, login: RORY_EMAIL},
                iouReport: undefined,
                iouAction: undefined,
                policy: undefined,
                transactionThreadReportID: undefined,
                previousMoneyRequestAction: {
                    reportID: oldReportID,
                    reportActionID: oldActionID,
                },
            });

            const snapshotUpdate = result?.optimisticData?.find((update) => String(update.key).startsWith(ONYXKEYS.COLLECTION.SNAPSHOT));
            expect(snapshotUpdate).toBeDefined();
            expect(snapshotUpdate?.value).toHaveProperty(['data', `${ONYXKEYS.COLLECTION.REPORT_ACTIONS}${oldReportID}`, oldActionID, 'originalMessage', 'IOUTransactionID'], null);
        });

        it('does not re-increment groupBy:from aggregates when the transaction is already in the snapshot', async () => {
            jest.mocked(buildCannedSearchQuery).mockReturnValue('');

            const groupHash = 424242;
            const transaction = {...createRandomTransaction(1), amount: -5000, reportID: CONST.REPORT.UNREPORTED_REPORT_ID};
            const groupKey = `${CONST.SEARCH.GROUP_PREFIX}${RORY_ACCOUNT_ID}` as const;
            const transactionKey = `${ONYXKEYS.COLLECTION.TRANSACTION}${transaction.transactionID}` as const;

            jest.mocked(getCurrentSearchQueryJSON).mockReturnValueOnce(
                createMock<SearchQueryJSON>({
                    type: CONST.SEARCH.DATA_TYPES.EXPENSE,
                    sortBy: CONST.SEARCH.TABLE_COLUMNS.DATE,
                    sortOrder: CONST.SEARCH.SORT_ORDER.DESC,
                    groupBy: CONST.SEARCH.GROUP_BY.FROM,
                    filters: undefined,
                    inputQuery: 'type:expense groupBy:from',
                    flatFilters: [],
                    hash: groupHash,
                    recentSearchHash: groupHash,
                    similarSearchHash: groupHash,
                }),
            );

            await Onyx.merge(`${ONYXKEYS.COLLECTION.SNAPSHOT}${groupHash}`, {
                search: {hash: groupHash, type: CONST.SEARCH.DATA_TYPES.EXPENSE, hasResults: true},
                // eslint-disable-next-line @typescript-eslint/no-unsafe-type-assertion -- fixture mixes transaction + group keys; TS widens computed keys into one signature
                data: {
                    [transactionKey]: transaction,
                    [groupKey]: {
                        accountID: RORY_ACCOUNT_ID,
                        count: 3,
                        total: -15000,
                        currency: CONST.CURRENCY.USD,
                    },
                } as unknown as SearchResultDataType,
            });
            await waitForBatchedUpdates();

            const result = getSearchOnyxUpdate({
                currentUserPersonalDetails: {accountID: RORY_ACCOUNT_ID, login: RORY_EMAIL},
                transaction: {...transaction, reportID: CONST.REPORT.UNREPORTED_REPORT_ID},
                participant: {accountID: RORY_ACCOUNT_ID, login: RORY_EMAIL},
                iouReport: undefined,
                iouAction: undefined,
                policy: undefined,
                transactionThreadReportID: undefined,
            });

            const snapshotUpdate = result?.optimisticData?.find((update) => update.key === `${ONYXKEYS.COLLECTION.SNAPSHOT}${groupHash}`);
            expect(snapshotUpdate).toBeDefined();
            expect(snapshotUpdate?.value).not.toHaveProperty(['data', groupKey]);
            expect(snapshotUpdate?.value).toHaveProperty(['data', transactionKey, 'reportID'], CONST.REPORT.UNREPORTED_REPORT_ID);
        });

        it('uses cached group totals and patches an active canned snapshot only once', async () => {
            // Given a loaded grouped search and an active canned search that is also cached
            const actualSearchQueryUtils = jest.requireActual<typeof SearchQueryUtils>('@src/libs/SearchQueryUtils');
            jest.mocked(buildCannedSearchQuery).mockImplementation(actualSearchQueryUtils.buildCannedSearchQuery);
            const cannedQuery = actualSearchQueryUtils.buildCannedSearchQuery();
            const cannedQueryJSON = actualSearchQueryUtils.buildSearchQueryJSON(cannedQuery);
            const groupedQuery = `type:expense group-by:from from:${RORY_ACCOUNT_ID}`;
            const groupedQueryJSON = actualSearchQueryUtils.buildSearchQueryJSON(groupedQuery);
            if (!cannedQueryJSON || !groupedQueryJSON) {
                throw new Error('Failed to parse the canned or grouped search query');
            }
            const cannedSnapshotKey = `${ONYXKEYS.COLLECTION.SNAPSHOT}${cannedQueryJSON.hash}` as const;
            const groupedSnapshotKey = `${ONYXKEYS.COLLECTION.SNAPSHOT}${groupedQueryJSON.hash}` as const;
            const groupKey = `${CONST.SEARCH.GROUP_PREFIX}${RORY_ACCOUNT_ID}` as const;
            await Onyx.merge(cannedSnapshotKey, {search: {hash: cannedQueryJSON.hash, inputQuery: cannedQuery}});
            await Onyx.merge(groupedSnapshotKey, {
                search: {hash: groupedQueryJSON.hash, inputQuery: groupedQuery},
                data: {[groupKey]: {accountID: RORY_ACCOUNT_ID, count: 3, total: 15000, currency: CONST.CURRENCY.USD}},
            });
            await waitForBatchedUpdates();

            // When a new expense matches both searches
            jest.mocked(getCurrentSearchQueryJSON).mockReturnValueOnce(cannedQueryJSON);
            const result = getSearchOnyxUpdate({
                currentUserPersonalDetails: {accountID: RORY_ACCOUNT_ID, login: RORY_EMAIL},
                transaction: {...createRandomTransaction(1), amount: -5000, reportID: CONST.REPORT.UNREPORTED_REPORT_ID},
                participant: {accountID: RORY_ACCOUNT_ID, login: RORY_EMAIL},
                transactionThreadReportID: undefined,
            });

            // Then each snapshot is written once and the grouped update adds to the cached count and total
            const cannedUpdates = result?.optimisticData?.filter((update) => update.key === cannedSnapshotKey);
            const groupedUpdates = result?.optimisticData?.filter((update) => update.key === groupedSnapshotKey);
            expect(cannedUpdates).toHaveLength(1);
            expect(groupedUpdates).toHaveLength(1);
            expect(groupedUpdates?.at(0)?.value).toHaveProperty(['data', groupKey, 'count'], 4);
            expect(groupedUpdates?.at(0)?.value).toHaveProperty(['data', groupKey, 'total'], 20000);
        });

        it('adds an expense report transaction to the groupBy:from total with its displayed sign', async () => {
            // Given a loaded grouped search whose group total is positive, as the server sends it
            jest.mocked(buildCannedSearchQuery).mockReturnValue('');
            const actualSearchQueryUtils = jest.requireActual<typeof SearchQueryUtils>('@src/libs/SearchQueryUtils');
            const groupedQuery = `type:expense group-by:from from:${RORY_ACCOUNT_ID}`;
            const groupedQueryJSON = actualSearchQueryUtils.buildSearchQueryJSON(groupedQuery);
            if (!groupedQueryJSON) {
                throw new Error('Failed to parse the grouped search query');
            }
            const groupedSnapshotKey = `${ONYXKEYS.COLLECTION.SNAPSHOT}${groupedQueryJSON.hash}` as const;
            const groupKey = `${CONST.SEARCH.GROUP_PREFIX}${RORY_ACCOUNT_ID}` as const;
            await Onyx.merge(groupedSnapshotKey, {
                search: {hash: groupedQueryJSON.hash, inputQuery: groupedQuery},
                data: {[groupKey]: {accountID: RORY_ACCOUNT_ID, count: 1, total: 15000, currency: CONST.CURRENCY.USD}},
            });
            await waitForBatchedUpdates();

            // When an expense is submitted to a workspace chat, which stores the amount on the expense report with the opposite sign
            const iouReport: Report = {
                ...createRandomReport(1, undefined),
                type: CONST.REPORT.TYPE.EXPENSE,
                stateNum: CONST.REPORT.STATE_NUM.OPEN,
                statusNum: CONST.REPORT.STATUS_NUM.OPEN,
                policyID: undefined,
            };
            jest.mocked(getCurrentSearchQueryJSON).mockReturnValueOnce(groupedQueryJSON);
            const result = getSearchOnyxUpdate({
                currentUserPersonalDetails: {accountID: RORY_ACCOUNT_ID, login: RORY_EMAIL},
                transaction: {...createRandomTransaction(1), amount: -5000, reportID: iouReport.reportID},
                participant: {accountID: RORY_ACCOUNT_ID, login: RORY_EMAIL},
                iouReport,
                transactionThreadReportID: undefined,
            });

            // Then the group total grows by the expense amount instead of shrinking
            const groupedUpdate = result?.optimisticData?.find((update) => update.key === groupedSnapshotKey);
            expect(groupedUpdate?.value).toHaveProperty(['data', groupKey, 'count'], 2);
            expect(groupedUpdate?.value).toHaveProperty(['data', groupKey, 'total'], 20000);
        });

        it('does not add an expense in a different currency to the groupBy:from total', async () => {
            // Given a loaded grouped search whose group total is in USD
            jest.mocked(buildCannedSearchQuery).mockReturnValue('');
            const actualSearchQueryUtils = jest.requireActual<typeof SearchQueryUtils>('@src/libs/SearchQueryUtils');
            const groupedQuery = `type:expense group-by:from from:${RORY_ACCOUNT_ID}`;
            const groupedQueryJSON = actualSearchQueryUtils.buildSearchQueryJSON(groupedQuery);
            if (!groupedQueryJSON) {
                throw new Error('Failed to parse the grouped search query');
            }
            const groupedSnapshotKey = `${ONYXKEYS.COLLECTION.SNAPSHOT}${groupedQueryJSON.hash}` as const;
            const groupKey = `${CONST.SEARCH.GROUP_PREFIX}${RORY_ACCOUNT_ID}` as const;
            await Onyx.merge(groupedSnapshotKey, {
                search: {hash: groupedQueryJSON.hash, inputQuery: groupedQuery},
                data: {[groupKey]: {accountID: RORY_ACCOUNT_ID, count: 1, total: 15000, currency: CONST.CURRENCY.USD}},
            });
            await waitForBatchedUpdates();

            // When an expense in EUR is created, since its amount can't be summed with a USD total
            jest.mocked(getCurrentSearchQueryJSON).mockReturnValueOnce(groupedQueryJSON);
            const result = getSearchOnyxUpdate({
                currentUserPersonalDetails: {accountID: RORY_ACCOUNT_ID, login: RORY_EMAIL},
                transaction: {...createRandomTransaction(1), amount: -5000, currency: CONST.CURRENCY.EUR, reportID: CONST.REPORT.UNREPORTED_REPORT_ID},
                participant: {accountID: RORY_ACCOUNT_ID, login: RORY_EMAIL},
                transactionThreadReportID: undefined,
            });

            // Then the group count grows but the total and currency stay unchanged
            const groupedUpdate = result?.optimisticData?.find((update) => update.key === groupedSnapshotKey);
            expect(groupedUpdate?.value).toHaveProperty(['data', groupKey, 'count'], 2);
            expect(groupedUpdate?.value).toHaveProperty(['data', groupKey, 'total'], 15000);
            expect(groupedUpdate?.value).toHaveProperty(['data', groupKey, 'currency'], CONST.CURRENCY.USD);
        });

        it('compares the modified currency of an edited expense with the groupBy:from currency', async () => {
            // Given a loaded grouped search whose group total is in USD
            jest.mocked(buildCannedSearchQuery).mockReturnValue('');
            const actualSearchQueryUtils = jest.requireActual<typeof SearchQueryUtils>('@src/libs/SearchQueryUtils');
            const groupedQuery = `type:expense group-by:from from:${RORY_ACCOUNT_ID}`;
            const groupedQueryJSON = actualSearchQueryUtils.buildSearchQueryJSON(groupedQuery);
            if (!groupedQueryJSON) {
                throw new Error('Failed to parse the grouped search query');
            }
            const groupedSnapshotKey = `${ONYXKEYS.COLLECTION.SNAPSHOT}${groupedQueryJSON.hash}` as const;
            const groupKey = `${CONST.SEARCH.GROUP_PREFIX}${RORY_ACCOUNT_ID}` as const;
            await Onyx.merge(groupedSnapshotKey, {
                search: {hash: groupedQueryJSON.hash, inputQuery: groupedQuery},
                data: {[groupKey]: {accountID: RORY_ACCOUNT_ID, count: 1, total: 15000, currency: CONST.CURRENCY.USD}},
            });
            await waitForBatchedUpdates();

            // When an expense created in EUR but edited to USD is added, since its displayed amount is the modified USD amount
            jest.mocked(getCurrentSearchQueryJSON).mockReturnValueOnce(groupedQueryJSON);
            const result = getSearchOnyxUpdate({
                currentUserPersonalDetails: {accountID: RORY_ACCOUNT_ID, login: RORY_EMAIL},
                transaction: {
                    ...createRandomTransaction(1),
                    amount: -1000,
                    currency: CONST.CURRENCY.EUR,
                    modifiedAmount: -5000,
                    modifiedCurrency: CONST.CURRENCY.USD,
                    reportID: CONST.REPORT.UNREPORTED_REPORT_ID,
                },
                participant: {accountID: RORY_ACCOUNT_ID, login: RORY_EMAIL},
                transactionThreadReportID: undefined,
            });

            // Then the modified USD amount is added to the USD group total
            const groupedUpdate = result?.optimisticData?.find((update) => update.key === groupedSnapshotKey);
            expect(groupedUpdate?.value).toHaveProperty(['data', groupKey, 'count'], 2);
            expect(groupedUpdate?.value).toHaveProperty(['data', groupKey, 'total'], 20000);
        });

        it('patches a loaded snapshot that is not the active search using the query recorded on it', async () => {
            // Given a loaded `from:<me>` snapshot that is not the active search, with its query recorded on the
            // snapshot by the search() action, and a second loaded snapshot for the same query that has no recorded query
            jest.mocked(buildCannedSearchQuery).mockReturnValue('');
            const actualSearchQueryUtils = jest.requireActual<typeof SearchQueryUtils>('@src/libs/SearchQueryUtils');
            const fromMeQuery = `type:expense from:${RORY_ACCOUNT_ID}`;
            const fromMeHash = actualSearchQueryUtils.buildSearchQueryJSON(fromMeQuery)?.hash;
            const unrecordedHash = 515151;
            if (fromMeHash === undefined) {
                throw new Error('Failed to parse the from:<me> search query');
            }
            await Onyx.merge(`${ONYXKEYS.COLLECTION.SNAPSHOT}${fromMeHash}`, {search: {hash: fromMeHash, type: CONST.SEARCH.DATA_TYPES.EXPENSE, inputQuery: fromMeQuery}});
            await Onyx.merge(`${ONYXKEYS.COLLECTION.SNAPSHOT}${unrecordedHash}`, {search: {hash: unrecordedHash, type: CONST.SEARCH.DATA_TYPES.EXPENSE}});
            await waitForBatchedUpdates();

            // When the user creates an expense from a chat
            const result = getSearchOnyxUpdate({
                currentUserPersonalDetails: {accountID: RORY_ACCOUNT_ID, login: RORY_EMAIL},
                transaction: {...createRandomTransaction(1), reportID: CONST.REPORT.UNREPORTED_REPORT_ID},
                participant: {accountID: RORY_ACCOUNT_ID, login: RORY_EMAIL},
                iouReport: undefined,
                iouAction: undefined,
                policy: undefined,
                transactionThreadReportID: undefined,
            });

            // Then the snapshot with a recorded query receives the expense, and the one without a recorded query is left alone
            const optimisticKeys = result?.optimisticData?.map((update) => update.key) ?? [];
            expect(optimisticKeys).toContain(`${ONYXKEYS.COLLECTION.SNAPSHOT}${fromMeHash}`);
            expect(optimisticKeys).not.toContain(`${ONYXKEYS.COLLECTION.SNAPSHOT}${unrecordedHash}`);
        });

        it('deduplicates policy writes per distinct snapshot hash in a batch while preserving byte-identical final snapshots across fresh and stale policies', async () => {
            // Given two matching loaded snapshots (one already holding a stale policy, one with no policy yet)
            jest.mocked(buildCannedSearchQuery).mockReturnValue('');
            const actualSearchQueryUtils = jest.requireActual<typeof SearchQueryUtils>('@src/libs/SearchQueryUtils');
            const expensesQuery = 'type:expense sortBy:date sortOrder:desc';
            const fromMeQuery = `type:expense from:${RORY_ACCOUNT_ID} sortBy:date sortOrder:desc`;
            const expensesQueryJSON = actualSearchQueryUtils.buildSearchQueryJSON(expensesQuery);
            const fromMeQueryJSON = actualSearchQueryUtils.buildSearchQueryJSON(fromMeQuery);
            if (!expensesQueryJSON || !fromMeQueryJSON) {
                throw new Error('Failed to build test search queries');
            }

            const policyID = 'policy-batch-1';
            const policyKey = `${ONYXKEYS.COLLECTION.POLICY}${policyID}` as const;
            const stalePolicy: Policy = {
                ...createRandomPolicy(1),
                id: policyID,
                name: 'Stale Workspace Name',
            };
            const freshPolicy: Policy = {
                ...createRandomPolicy(2),
                id: policyID,
                name: 'Fresh Xero Workspace',
            };
            const report: Report = {
                ...createRandomReport(101, undefined),
                reportID: 'report-101',
                policyID,
                type: CONST.REPORT.TYPE.EXPENSE,
                stateNum: CONST.REPORT.STATE_NUM.OPEN,
                statusNum: CONST.REPORT.STATUS_NUM.OPEN,
                currency: CONST.CURRENCY.USD,
            };
            const transactions: Transaction[] = [1, 2, 3].map((idx) => ({
                ...createRandomTransaction(idx),
                transactionID: `tx-batch-${idx}`,
                reportID: report.reportID,
                merchant: `Vendor ${idx}`,
                amount: -1000 * idx,
                currency: CONST.CURRENCY.USD,
            }));

            const expensesSnapKey = `${ONYXKEYS.COLLECTION.SNAPSHOT}${expensesQueryJSON.hash}` as const;
            const fromMeSnapKey = `${ONYXKEYS.COLLECTION.SNAPSHOT}${fromMeQueryJSON.hash}` as const;
            const seedSnapshots = async () => {
                await Onyx.clear();
                await Onyx.set(ONYXKEYS.SESSION, {email: RORY_EMAIL, accountID: RORY_ACCOUNT_ID});
                await Onyx.set(ONYXKEYS.PERSONAL_DETAILS_LIST, {[RORY_ACCOUNT_ID]: {accountID: RORY_ACCOUNT_ID, login: RORY_EMAIL, displayName: 'Rory'}});
                await Onyx.merge(expensesSnapKey, {
                    search: {hash: expensesQueryJSON.hash, type: expensesQueryJSON.type, inputQuery: expensesQuery},
                    data: {[policyKey]: stalePolicy},
                });
                await Onyx.merge(fromMeSnapKey, {
                    search: {hash: fromMeQueryJSON.hash, type: fromMeQueryJSON.type, inputQuery: fromMeQuery},
                    data: {},
                });
                await waitForBatchedUpdates();
            };

            // First run standalone (unbatched) calls to capture the reference final Onyx snapshots
            await seedSnapshots();
            const unbatchedUpdates: Array<OnyxUpdate<typeof ONYXKEYS.COLLECTION.SNAPSHOT | typeof ONYXKEYS.SEARCH_SNAPSHOT_ACCESS>> = [];
            for (const tx of transactions) {
                jest.mocked(getCurrentSearchQueryJSON).mockReturnValueOnce(expensesQueryJSON);
                const unbatched = getSearchOnyxUpdate({
                    currentUserPersonalDetails: {accountID: RORY_ACCOUNT_ID, login: RORY_EMAIL},
                    transaction: tx,
                    participant: {accountID: RORY_ACCOUNT_ID, login: RORY_EMAIL},
                    iouReport: report,
                    policy: freshPolicy,
                    transactionThreadReportID: undefined,
                });
                // Standalone calls always preserve policy on every snapshot update
                expect(unbatched?.optimisticData.find((u) => u.key === expensesSnapKey)?.value).toHaveProperty(['data', policyKey], freshPolicy);
                expect(unbatched?.optimisticData.find((u) => u.key === fromMeSnapKey)?.value).toHaveProperty(['data', policyKey], freshPolicy);
                if (unbatched?.optimisticData) {
                    unbatchedUpdates.push(...unbatched.optimisticData);
                }
            }
            await Onyx.update(unbatchedUpdates);
            await waitForBatchedUpdates();
            const expectedExpensesSnap = await getOnyxValue(expensesSnapKey);
            const expectedFromMeSnap = await getOnyxValue(fromMeSnapKey);

            await seedSnapshots();
            const writtenSnapshotPolicyKeys = new Set<string>();
            const batchedUpdates: Array<OnyxUpdate<typeof ONYXKEYS.COLLECTION.SNAPSHOT | typeof ONYXKEYS.SEARCH_SNAPSHOT_ACCESS>> = [];
            for (const tx of transactions) {
                jest.mocked(getCurrentSearchQueryJSON).mockReturnValueOnce(expensesQueryJSON);
                const batched = getSearchOnyxUpdate({
                    currentUserPersonalDetails: {accountID: RORY_ACCOUNT_ID, login: RORY_EMAIL},
                    transaction: tx,
                    participant: {accountID: RORY_ACCOUNT_ID, login: RORY_EMAIL},
                    iouReport: report,
                    policy: freshPolicy,
                    transactionThreadReportID: undefined,
                    writtenSnapshotPolicyKeys,
                });
                if (batched?.optimisticData) {
                    batchedUpdates.push(...batched.optimisticData);
                }
            }

            // Policy should appear exactly once per distinct snapshot hash (2 total, not 6)
            const hasPolicyInUpdate = (update: OnyxUpdate<typeof ONYXKEYS.COLLECTION.SNAPSHOT | typeof ONYXKEYS.SEARCH_SNAPSHOT_ACCESS>, targetKey: string): boolean => {
                if (update.key !== targetKey || !update.value || typeof update.value !== 'object' || !('data' in update.value)) {
                    return false;
                }
                const updateData = update.value.data;
                return !!updateData && typeof updateData === 'object' && policyKey in updateData;
            };
            const updatesWithPolicyForExpenses = batchedUpdates.filter((u) => hasPolicyInUpdate(u, expensesSnapKey));
            const updatesWithPolicyForFromMe = batchedUpdates.filter((u) => hasPolicyInUpdate(u, fromMeSnapKey));
            expect(updatesWithPolicyForExpenses).toHaveLength(1);
            expect(updatesWithPolicyForFromMe).toHaveLength(1);

            await Onyx.update(batchedUpdates);
            await waitForBatchedUpdates();

            const actualExpensesSnap = await getOnyxValue(expensesSnapKey);
            const actualFromMeSnap = await getOnyxValue(fromMeSnapKey);
            expect(actualExpensesSnap).toEqual(expectedExpensesSnap);
            expect(actualFromMeSnap).toEqual(expectedFromMeSnap);
            expect(actualExpensesSnap?.data?.[policyKey]).toEqual(freshPolicy);
            expect(actualFromMeSnap?.data?.[policyKey]).toEqual(freshPolicy);

            // A snapshot can contain expenses from more than one workspace.
            const otherPolicy = {...freshPolicy, id: 'policy-batch-2'};
            jest.mocked(getCurrentSearchQueryJSON).mockReturnValueOnce(expensesQueryJSON);
            const otherUpdate = getSearchOnyxUpdate({
                currentUserPersonalDetails: {accountID: RORY_ACCOUNT_ID, login: RORY_EMAIL},
                transaction: {...createRandomTransaction(4), reportID: report.reportID},
                participant: {accountID: RORY_ACCOUNT_ID, login: RORY_EMAIL},
                iouReport: {...report, policyID: otherPolicy.id},
                policy: otherPolicy,
                transactionThreadReportID: undefined,
                writtenSnapshotPolicyKeys,
            });
            expect(otherUpdate?.optimisticData.find((update) => update.key === expensesSnapKey)?.value).toHaveProperty(
                ['data', `${ONYXKEYS.COLLECTION.POLICY}${otherPolicy.id}`],
                otherPolicy,
            );
        });

        it('still writes policy to a late-matching merchant-filtered snapshot on its first matching transaction in a batch', async () => {
            jest.mocked(buildCannedSearchQuery).mockReturnValue('');
            const actualSearchQueryUtils = jest.requireActual<typeof SearchQueryUtils>('@src/libs/SearchQueryUtils');
            const allQuery = 'type:expense sortBy:date sortOrder:desc';
            const coffeeQuery = 'type:expense merchant:Coffee sortBy:date sortOrder:desc';
            const allQueryJSON = actualSearchQueryUtils.buildSearchQueryJSON(allQuery);
            const coffeeQueryJSON = actualSearchQueryUtils.buildSearchQueryJSON(coffeeQuery);
            if (!allQueryJSON || !coffeeQueryJSON) {
                throw new Error('Failed to build merchant filter queries');
            }

            const policyID = 'policy-merchant-1';
            const policyKey = `${ONYXKEYS.COLLECTION.POLICY}${policyID}` as const;
            const policy: Policy = {...createRandomPolicy(3), id: policyID, name: 'Merchant Workspace'};
            const report: Report = {
                ...createRandomReport(102, undefined),
                reportID: 'report-102',
                policyID,
                type: CONST.REPORT.TYPE.EXPENSE,
                stateNum: CONST.REPORT.STATE_NUM.OPEN,
                statusNum: CONST.REPORT.STATUS_NUM.OPEN,
            };

            const allSnapKey = `${ONYXKEYS.COLLECTION.SNAPSHOT}${allQueryJSON.hash}` as const;
            const coffeeSnapKey = `${ONYXKEYS.COLLECTION.SNAPSHOT}${coffeeQueryJSON.hash}` as const;
            await Onyx.merge(allSnapKey, {search: {hash: allQueryJSON.hash, type: allQueryJSON.type, inputQuery: allQuery}, data: {}});
            await Onyx.merge(coffeeSnapKey, {search: {hash: coffeeQueryJSON.hash, type: coffeeQueryJSON.type, inputQuery: coffeeQuery}, data: {}});
            await waitForBatchedUpdates();

            const writtenSnapshotPolicyKeys = new Set<string>();

            // Expense #1 does NOT match merchant:Coffee, so only allSnapKey receives policy
            jest.mocked(getCurrentSearchQueryJSON).mockReturnValueOnce(allQueryJSON);
            const firstResult = getSearchOnyxUpdate({
                currentUserPersonalDetails: {accountID: RORY_ACCOUNT_ID, login: RORY_EMAIL},
                transaction: {...createRandomTransaction(1), transactionID: 'tx-flight', reportID: report.reportID, merchant: 'Delta Air', modifiedMerchant: undefined},
                participant: {accountID: RORY_ACCOUNT_ID, login: RORY_EMAIL},
                iouReport: report,
                policy,
                transactionThreadReportID: undefined,
                writtenSnapshotPolicyKeys,
            });
            expect(firstResult?.optimisticData.find((u) => u.key === allSnapKey)?.value).toHaveProperty(['data', policyKey], policy);
            expect(firstResult?.optimisticData.find((u) => u.key === coffeeSnapKey)).toBeUndefined();

            // Expense #2 matches merchant:Coffee for the FIRST time, so coffeeSnapKey MUST still receive policy while allSnapKey omits it
            jest.mocked(getCurrentSearchQueryJSON).mockReturnValueOnce(allQueryJSON);
            const secondResult = getSearchOnyxUpdate({
                currentUserPersonalDetails: {accountID: RORY_ACCOUNT_ID, login: RORY_EMAIL},
                transaction: {...createRandomTransaction(2), transactionID: 'tx-coffee', reportID: report.reportID, merchant: 'Blue Bottle Coffee', modifiedMerchant: undefined},
                participant: {accountID: RORY_ACCOUNT_ID, login: RORY_EMAIL},
                iouReport: report,
                policy,
                transactionThreadReportID: undefined,
                writtenSnapshotPolicyKeys,
            });
            const secondAllUpdate = secondResult?.optimisticData.find((u) => u.key === allSnapKey);
            const secondCoffeeUpdate = secondResult?.optimisticData.find((u) => u.key === coffeeSnapKey);
            expect(secondAllUpdate?.value).not.toHaveProperty(['data', policyKey]);
            expect(secondCoffeeUpdate?.value).toHaveProperty(['data', policyKey], policy);
        });

        it('writes policy once to both parent and child snapshots for groupBy:from queries in a batch', async () => {
            jest.mocked(buildCannedSearchQuery).mockReturnValue('');
            const actualSearchQueryUtils = jest.requireActual<typeof SearchQueryUtils>('@src/libs/SearchQueryUtils');
            const groupedQuery = 'type:expense groupBy:from';
            const groupedQueryJSON = actualSearchQueryUtils.buildSearchQueryJSON(groupedQuery);
            if (!groupedQueryJSON) {
                throw new Error('Failed to build grouped query');
            }
            const childQueryJSON = actualSearchQueryUtils.buildSearchQueryJSON(
                actualSearchQueryUtils.buildSearchQueryString({
                    ...groupedQueryJSON,
                    groupBy: undefined,
                    limit: undefined,
                    flatFilters: [
                        {
                            key: CONST.SEARCH.SYNTAX_FILTER_KEYS.FROM,
                            filters: [{operator: CONST.SEARCH.SYNTAX_OPERATORS.EQUAL_TO, value: RORY_ACCOUNT_ID}],
                        },
                    ],
                }),
            );
            if (!childQueryJSON) {
                throw new Error('Failed to build grouped child query');
            }

            const policyID = 'policy-grouped-1';
            const policyKey = `${ONYXKEYS.COLLECTION.POLICY}${policyID}` as const;
            const policy: Policy = {...createRandomPolicy(4), id: policyID, name: 'Grouped Workspace'};
            const report: Report = {
                ...createRandomReport(103, undefined),
                reportID: 'report-103',
                policyID,
                type: CONST.REPORT.TYPE.EXPENSE,
                stateNum: CONST.REPORT.STATE_NUM.OPEN,
                statusNum: CONST.REPORT.STATUS_NUM.OPEN,
                currency: CONST.CURRENCY.USD,
            };

            const parentSnapKey = `${ONYXKEYS.COLLECTION.SNAPSHOT}${groupedQueryJSON.hash}` as const;
            const childSnapKey = `${ONYXKEYS.COLLECTION.SNAPSHOT}${childQueryJSON.hash}` as const;
            const groupKey = `${CONST.SEARCH.GROUP_PREFIX}${RORY_ACCOUNT_ID}` as const;

            await Onyx.merge(parentSnapKey, {
                search: {hash: groupedQueryJSON.hash, type: groupedQueryJSON.type, inputQuery: groupedQuery},
                data: {[groupKey]: {accountID: RORY_ACCOUNT_ID, count: 0, total: 0, currency: CONST.CURRENCY.USD}},
            });
            await waitForBatchedUpdates();

            const writtenSnapshotPolicyKeys = new Set<string>();

            // Expense #1 writes policy to BOTH parent grouped snapshot and per-member child snapshot
            jest.mocked(getCurrentSearchQueryJSON).mockReturnValueOnce(groupedQueryJSON);
            const res1 = getSearchOnyxUpdate({
                currentUserPersonalDetails: {accountID: RORY_ACCOUNT_ID, login: RORY_EMAIL},
                transaction: {...createRandomTransaction(1), transactionID: 'tx-g1', reportID: report.reportID, amount: -2500, currency: CONST.CURRENCY.USD},
                participant: {accountID: RORY_ACCOUNT_ID, login: RORY_EMAIL},
                iouReport: report,
                policy,
                transactionThreadReportID: undefined,
                writtenSnapshotPolicyKeys,
            });
            expect(res1?.optimisticData.find((u) => u.key === parentSnapKey)?.value).toHaveProperty(['data', policyKey], policy);
            expect(res1?.optimisticData.find((u) => u.key === childSnapKey)?.value).toHaveProperty(['data', policyKey], policy);

            // Expense #2 omits policy on BOTH parent and child snapshots, while still passing full policy for group totals
            jest.mocked(getCurrentSearchQueryJSON).mockReturnValueOnce(groupedQueryJSON);
            const res2 = getSearchOnyxUpdate({
                currentUserPersonalDetails: {accountID: RORY_ACCOUNT_ID, login: RORY_EMAIL},
                transaction: {...createRandomTransaction(2), transactionID: 'tx-g2', reportID: report.reportID, amount: -3500, currency: CONST.CURRENCY.USD},
                participant: {accountID: RORY_ACCOUNT_ID, login: RORY_EMAIL},
                iouReport: report,
                policy,
                transactionThreadReportID: undefined,
                writtenSnapshotPolicyKeys,
            });
            expect(res2?.optimisticData.find((u) => u.key === parentSnapKey)?.value).not.toHaveProperty(['data', policyKey]);
            expect(res2?.optimisticData.find((u) => u.key === childSnapKey)?.value).not.toHaveProperty(['data', policyKey]);
            expect(res2?.optimisticData.find((u) => u.key === parentSnapKey)?.value).toHaveProperty(['data', groupKey, 'total'], 3500);
        });

        it('skips suggested searches for unrestricted and current user queries', () => {
            const suggestedSpy = jest.spyOn(SearchSuggestionUtils, 'getSuggestedSearches');
            const actualSearchQueryUtils = jest.requireActual<typeof SearchQueryUtils>('@src/libs/SearchQueryUtils');
            const expensesQueryJSON = actualSearchQueryUtils.buildSearchQueryJSON('type:expense sortBy:date sortOrder:desc');
            const fromMeQueryJSON = actualSearchQueryUtils.buildSearchQueryJSON(`type:expense from:${RORY_ACCOUNT_ID} sortBy:date sortOrder:desc`);
            if (!expensesQueryJSON || !fromMeQueryJSON) {
                throw new Error('Failed to build common search queries');
            }

            const report: Report = {
                ...createRandomReport(104, undefined),
                reportID: 'report-104',
                type: CONST.REPORT.TYPE.EXPENSE,
                stateNum: CONST.REPORT.STATE_NUM.OPEN,
                statusNum: CONST.REPORT.STATUS_NUM.OPEN,
            };
            const tx: Transaction = {...createRandomTransaction(1), reportID: report.reportID, reimbursable: true};

            suggestedSpy.mockClear();
            expect(shouldOptimisticallyUpdateSearch(expensesQueryJSON, report, false, RORY_ACCOUNT_ID, tx)).toBe(true);
            expect(shouldOptimisticallyUpdateSearch(fromMeQueryJSON, report, false, RORY_ACCOUNT_ID, tx)).toBe(true);
            expect(suggestedSpy).not.toHaveBeenCalled();
            suggestedSpy.mockRestore();
        });
    });

    describe('getGroupPendingDeleteOnyxUpdate', () => {
        const groupKey = `${CONST.SEARCH.GROUP_PREFIX}42` as const;
        const otherGroupKey = `${CONST.SEARCH.GROUP_PREFIX}43` as const;

        it('flags each group optimistically and clears the flag on failure', () => {
            // A group row's snapshot entry outlives its child transactions, so the flag has to ride in the delete
            // request itself: without the failureData a failed delete would hide the group row for good.
            const result = getGroupPendingDeleteOnyxUpdate(1234, [groupKey, otherGroupKey]);

            expect(result?.optimisticData?.at(0)?.key).toBe(`${ONYXKEYS.COLLECTION.SNAPSHOT}1234`);
            expect(result?.optimisticData?.at(0)?.value).toHaveProperty(['data', groupKey, 'pendingAction'], CONST.RED_BRICK_ROAD_PENDING_ACTION.DELETE);
            expect(result?.optimisticData?.at(0)?.value).toHaveProperty(['data', otherGroupKey, 'pendingAction'], CONST.RED_BRICK_ROAD_PENDING_ACTION.DELETE);

            expect(result?.failureData?.at(0)?.key).toBe(`${ONYXKEYS.COLLECTION.SNAPSHOT}1234`);
            expect(result?.failureData?.at(0)?.value).toHaveProperty(['data', groupKey, 'pendingAction'], null);
            expect(result?.failureData?.at(0)?.value).toHaveProperty(['data', otherGroupKey, 'pendingAction'], null);
        });

        it('returns undefined for a delete that wipes out no whole group', () => {
            expect(getGroupPendingDeleteOnyxUpdate(1234, [])).toBeUndefined();
            expect(getGroupPendingDeleteOnyxUpdate(undefined, [groupKey])).toBeUndefined();
        });
    });
});
