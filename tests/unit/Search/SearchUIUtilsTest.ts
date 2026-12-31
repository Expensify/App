import defaultWorkspaceAvatars from '@components/Icon/WorkspaceDefaultAvatars';
import type {LocalizedTranslate} from '@components/LocaleContextProvider';
import type {
    ReportActionListItemType,
    TransactionCardGroupListItemType,
    TransactionCategoryGroupListItemType,
    TransactionDayGroupListItemType,
    TransactionListItemType,
    TransactionMemberGroupListItemType,
    TransactionMerchantGroupListItemType,
    TransactionMonthGroupListItemType,
    TransactionQuarterGroupListItemType,
    TransactionReportGroupListItemType,
    TransactionTagGroupListItemType,
    TransactionWeekGroupListItemType,
    TransactionWithdrawalIDGroupListItemType,
    TransactionYearGroupListItemType,
} from '@components/Search/SearchList/ListItem/types';
import {GROUP_ITEM_TYPES} from '@components/Search/SearchList/ListItem/types';
import {getExpenseHeaders} from '@components/Search/SearchTableHeader';
import type {
    ASTNode,
    SearchColumnType,
    SearchCustomColumnIds,
    SearchDatePreset,
    SearchFilterKey,
    SearchQueryJSON,
    SelectedReports,
    SelectedTransactionInfo,
    SortOrder,
} from '@components/Search/types';
import type {ListItem} from '@components/SelectionList/types';

import type interceptAnonymousUser from '@libs/interceptAnonymousUser';
import {translate} from '@libs/Localize';

import Navigation from '@navigation/Navigation';

import type * as ReportUserActions from '@userActions/Report';
import {createTransactionThreadReport} from '@userActions/Report';
import type * as SearchUtils from '@userActions/Search';
import {setOptimisticDataForTransactionThreadPreview} from '@userActions/Search';

import CONST from '@src/CONST';
import IntlStore from '@src/languages/IntlStore';
import type {CardFeedForDisplay} from '@src/libs/CardFeedUtils';
import {getCardDescriptionForSearchTable} from '@src/libs/CardUtils';
import DateUtils from '@src/libs/DateUtils';
import getTransactionFromTransactionListItem, {SEARCH_TRANSACTION_ROW_ONLY_FIELD_NAMES} from '@src/libs/getTransactionFromTransactionListItem';
import {isSubmitterAndApprover} from '@src/libs/PolicyUtils';
import * as ReportActionsUtils from '@src/libs/ReportActionsUtils';
import {findSelfDMReportID, getReportStatusTranslation} from '@src/libs/ReportUtils';
import {getCustomColumns, getExportableColumns} from '@src/libs/SearchColumnsUtils';
import {FLAT_NAV_ONLY_SEARCH_KEYS, savedSearchIDToSearchKey, TODO_SEARCH_KEYS} from '@src/libs/SearchKeyUtils';
import {buildSearchQueryJSON, getDateRangeForPreset, getQueryHashes, getUserFriendlyValue} from '@src/libs/SearchQueryUtils';
import * as SearchQueryUtils from '@src/libs/SearchQueryUtils';
import * as SearchUIUtils from '@src/libs/SearchUIUtils';
import ONYXKEYS from '@src/ONYXKEYS';
import ROUTES from '@src/ROUTES';
import type {SearchAdvancedFiltersForm, SearchAdvancedFiltersKey} from '@src/types/form/SearchAdvancedFiltersForm';
import FILTER_KEYS from '@src/types/form/SearchAdvancedFiltersForm';
import type * as OnyxTypes from '@src/types/onyx';
import type {CustomCardFeedData} from '@src/types/onyx/CardFeeds';
import type {Connections} from '@src/types/onyx/Policy';
import type {SearchTask, SearchTrip} from '@src/types/onyx/SearchResults';
import type {WorkspaceTravelSettings} from '@src/types/onyx/TravelSettings';

/* eslint-disable hosted/naming-convention */
import type {OnyxCollection} from 'react-native-onyx';
import type {ValueOf} from 'type-fest';

import {setDefaultOptions} from 'date-fns';
import Onyx from 'react-native-onyx';

import createRandomPolicy from '../../utils/collections/policies';
import createRandomTransaction from '../../utils/collections/transaction';
import createMock from '../../utils/createMock';
import getOnyxValue from '../../utils/getOnyxValue';
import {convertToDisplayString, formatPhoneNumber, getCurrencyDecimalsLocal, localeCompare, translateLocal} from '../../utils/TestHelper';
import waitForBatchedUpdates from '../../utils/waitForBatchedUpdates';

declare global {
    var createTransactionThreadReportMock: jest.Mock;
    var setOptimisticDataForTransactionThreadPreviewMock: jest.Mock;
}

jest.mock('@src/components/ConfirmedRoute.tsx');
jest.mock('@src/libs/Navigation/Navigation', () => ({
    navigate: jest.fn(),
    setNavigationActionToMicrotaskQueue: jest.fn((cb: () => void) => cb()),
}));
jest.mock('@userActions/Report', () => ({
    ...jest.requireActual<typeof ReportUserActions>('@userActions/Report'),
    createTransactionThreadReport: globalThis.createTransactionThreadReportMock ?? (globalThis.createTransactionThreadReportMock = jest.fn()),
}));
jest.mock('@userActions/Search', () => ({
    setOptimisticDataForTransactionThreadPreview: jest.fn(),
    // shouldShowDeleteOption resolves a report's actions through this helper, so the real implementation has to stay available
    getReportActionsFromSearchSnapshot: jest.requireActual<typeof SearchUtils>('@userActions/Search').getReportActionsFromSearchSnapshot,
}));
jest.mock('@hooks/useCardFeedsForDisplay', () => jest.fn(() => ({defaultCardFeed: null, cardFeedsByPolicy: {}})));

const adminAccountID = 18439984;
const COMPACT_DATE_RANGE_FORMATTER = new Intl.DateTimeFormat('en-US', {month: 'short', day: 'numeric', year: '2-digit', timeZone: 'UTC'});
const adminEmail = 'admin@policy.com';
const receiverAccountID = 18439985;
const receiverEmail = 'receiver@policy.com';

const emptyPersonalDetails = {
    accountID: 0,
    avatar: '',
    displayName: undefined,
    login: undefined,
};

const approverAccountID = 1111111;
const approverEmail = 'approver@policy.com';
const overlimitApproverAccountID = 222222;
const overlimitApproverEmail = 'overlimit@policy.com';
const submitterAccountID = 333333;
const submitterEmail = 'submitter@policy.com';
const policyID = 'A1B2C3';
const reportID = '123456789';
const reportID2 = '11111';
const reportID3 = '99999';
const reportID4 = '6155022250251839';
const reportID5 = '22222';
const transactionID = '1';
const transactionID2 = '2';
const transactionID3 = '3';
const transactionID4 = '4';
const cardID = 20202020;
const cardID2 = 30303030;
const entryID = 5;
const entryID2 = 6;
const accountNumber = 'XXXXXXXX6789';
const accountNumber2 = 'XXXXXXXX5544';

const report1 = {
    accountID: adminAccountID,
    action: 'view',
    chatReportID: '1706144653204915',
    created: '2024-12-21 13:05:20',
    currency: 'USD',
    isOneTransactionReport: true,
    isWaitingOnBankAccount: false,
    managerID: adminAccountID,
    nonReimbursableTotal: 0,
    ownerAccountID: adminAccountID,
    policyID,
    reportID,
    reportName: 'Expense Report #123',
    stateNum: 0,
    statusNum: 0,
    total: -5000,
    type: 'expense',
    unheldTotal: -5000,
    transactionCount: 1,
} as const;

const report2 = {
    accountID: adminAccountID,
    action: 'view',
    chatReportID: '1706144653204915',
    created: '2024-12-21 13:05:20',
    submitted: '2024-12-21 13:05:20',
    approved: undefined,
    currency: 'USD',
    isOneTransactionReport: true,
    isWaitingOnBankAccount: false,
    managerID: adminAccountID,
    nonReimbursableTotal: 0,
    ownerAccountID: adminAccountID,
    policyID,
    reportID: reportID2,
    reportName: 'Expense Report #123',
    stateNum: 1,
    statusNum: 1,
    total: -5000,
    type: 'expense',
    unheldTotal: -5000,
    transactionCount: 1,
} as const;

const report3 = {
    accountID: adminAccountID,
    chatReportID: '6155022250251839',
    chatType: undefined,
    created: '2025-03-05 16:34:27',
    submitted: '2025-03-05',
    approved: undefined,
    currency: 'VND',
    isOneTransactionReport: false,
    isOwnPolicyExpenseChat: false,
    isWaitingOnBankAccount: false,
    managerID: approverAccountID,
    nonReimbursableTotal: 0,
    oldPolicyName: '',
    ownerAccountID: adminAccountID,
    policyID,
    private_isArchived: '',
    reportID: reportID3,
    reportName: 'owes ₫44.00',
    stateNum: 1,
    statusNum: 1,
    total: 4400,
    type: 'iou',
    unheldTotal: 4400,
    transactionCount: 2,
} as const;

const report4 = {
    accountID: adminAccountID,
    reportID: reportID4,
    chatReportID: '',
    chatType: 'policyExpenseChat',
    created: '2025-03-05 16:34:27',
    type: 'chat',
} as const;

const report5 = {
    accountID: adminAccountID,
    action: 'view',
    chatReportID: '1706144653204915',
    created: '2024-12-21 13:05:20',
    currency: 'USD',
    isOneTransactionReport: true,
    isWaitingOnBankAccount: false,
    managerID: adminAccountID,
    nonReimbursableTotal: 0,
    ownerAccountID: adminAccountID,
    policyID,
    reportID: reportID5,
    reportName: 'Expense Report #123',
    stateNum: 0,
    statusNum: 0,
    total: 0,
    type: 'expense',
    unheldTotal: 0,
    transactionCount: 0,
} as const;

const reportAction1: OnyxTypes.ReportAction = {
    accountID: adminAccountID,
    actorAccountID: adminAccountID,
    actionName: CONST.REPORT.ACTIONS.TYPE.IOU,
    created: '2024-12-21 13:05:21',
    message: [{type: 'COMMENT', html: 'IOU', text: 'IOU'}],
    reportActionID: '11111111',
    originalMessage: {
        type: CONST.IOU.REPORT_ACTION_TYPE.CREATE,
        IOUTransactionID: transactionID,
    },
    reportID: report1.reportID,
};

const reportAction2: OnyxTypes.ReportAction = {
    accountID: adminAccountID,
    actorAccountID: adminAccountID,
    actionName: CONST.REPORT.ACTIONS.TYPE.IOU,
    created: '2024-12-21 13:05:22',
    message: [{type: 'COMMENT', html: 'IOU', text: 'IOU'}],
    reportActionID: '22222222',
    originalMessage: {
        type: CONST.IOU.REPORT_ACTION_TYPE.CREATE,
        IOUTransactionID: transactionID2,
    },
    reportID: report2.reportID,
};

const reportAction3: OnyxTypes.ReportAction = {
    accountID: adminAccountID,
    actorAccountID: adminAccountID,
    actionName: CONST.REPORT.ACTIONS.TYPE.IOU,
    created: '2024-12-21 13:05:23',
    message: [{type: 'COMMENT', html: 'IOU', text: 'IOU'}],
    reportActionID: '33333333',
    originalMessage: {
        type: CONST.IOU.REPORT_ACTION_TYPE.CREATE,
        IOUTransactionID: transactionID3,
    },
    reportID: report3.reportID,
};

const reportAction4: OnyxTypes.ReportAction = {
    accountID: adminAccountID,
    actorAccountID: adminAccountID,
    actionName: CONST.REPORT.ACTIONS.TYPE.IOU,
    created: '2024-12-21 13:05:24',
    message: [{type: 'COMMENT', html: 'IOU', text: 'IOU'}],
    reportActionID: '44444444',
    originalMessage: {
        type: CONST.IOU.REPORT_ACTION_TYPE.CREATE,
        IOUTransactionID: transactionID4,
    },
    reportID: report3.reportID,
};

const policy: OnyxTypes.Policy = {
    id: 'Admin',
    name: 'Policy',
    outputCurrency: 'USD',
    approvalMode: 'ADVANCED',
    autoReimbursement: {
        limit: 0,
    },
    autoReimbursementLimit: 0,
    autoReporting: true,
    autoReportingFrequency: 'immediate',
    harvesting: {
        enabled: false,
    },
    preventSelfApproval: false,
    owner: adminEmail,
    reimbursementChoice: 'reimburseManual',
    role: 'admin',
    type: 'team',
    employeeList: {
        [adminEmail]: {
            email: adminEmail,
            role: CONST.POLICY.ROLE.ADMIN,
            forwardsTo: '',
            submitsTo: approverEmail,
        },
        [approverEmail]: {
            email: approverEmail,
            role: CONST.POLICY.ROLE.USER,
            approvalLimit: 100,
            submitsTo: adminEmail,
            overLimitForwardsTo: overlimitApproverEmail,
        },
        [overlimitApproverEmail]: {
            email: overlimitApproverEmail,
            role: CONST.POLICY.ROLE.ADMIN,
            submitsTo: approverEmail,
        },
        [submitterEmail]: {
            email: submitterEmail,
            role: CONST.POLICY.ROLE.USER,
            submitsTo: adminEmail,
        },
    },
};

const adminAvatarIcon = {
    id: adminAccountID,
    source: 'https://d2k5nsl2zxldvw.cloudfront.net/images/avatars/avatar_3.png',
    type: CONST.ICON_TYPE_AVATAR,
    name: 'Admin',
    fallbackIcon: undefined,
};

const approverAvatarIcon = {
    source: 'https://d2k5nsl2zxldvw.cloudfront.net/images/avatars/avatar_3.png',
    id: approverAccountID,
    type: CONST.ICON_TYPE_AVATAR,
    name: 'Approver',
    fallbackIcon: undefined,
};

// getReportSections passes the snapshot's policy to getPolicyName, so the workspace avatar resolves the
// policy's real name instead of falling back to "Unavailable workspace".
const resolvedPolicyWorkspaceIcon = {
    source: defaultWorkspaceAvatars.WorkspaceP,
    type: CONST.ICON_TYPE_WORKSPACE,
    name: policy.name,
    id: policyID,
};

const allViolations = {
    [`transactionViolations_${transactionID2}`]: [
        {
            name: CONST.VIOLATIONS.MISSING_CATEGORY,
            type: CONST.VIOLATION_TYPES.VIOLATION,
        },
    ],
};

// Given search data results consisting of involved users' personal details, policyID, reportID and transactionID
const searchResults: OnyxTypes.SearchResults = {
    data: {
        personalDetailsList: {
            [adminAccountID]: {
                accountID: adminAccountID,
                avatar: 'https://d2k5nsl2zxldvw.cloudfront.net/images/avatars/avatar_3.png',
                displayName: 'Admin',
                login: adminEmail,
            },
            [approverAccountID]: {
                accountID: approverAccountID,
                avatar: 'https://d2k5nsl2zxldvw.cloudfront.net/images/avatars/avatar_3.png',
                displayName: 'Approver',
                login: approverEmail,
            },
            [overlimitApproverAccountID]: {
                accountID: overlimitApproverAccountID,
                avatar: 'https://d2k5nsl2zxldvw.cloudfront.net/images/avatars/avatar_3.png',
                displayName: 'Overlimit Approver',
                login: overlimitApproverEmail,
            },
            [submitterAccountID]: {
                accountID: submitterAccountID,
                avatar: 'https://d2k5nsl2zxldvw.cloudfront.net/images/avatars/avatar_3.png',
                displayName: 'Submitter',
                login: submitterEmail,
            },
        },
        [`policy_${policyID}`]: policy,
        [`reportActions_${reportID}`]: {
            [reportAction1.reportActionID]: reportAction1,
            test: {
                accountID: adminAccountID,
                actionName: CONST.REPORT.ACTIONS.TYPE.ADD_COMMENT,
                created: '2024-12-21 13:05:20',
                message: [
                    {
                        type: 'text',
                        text: 'Payment has been processed.',
                        html: '<p>Payment has been processed.</p>',
                        whisperedTo: [],
                    },
                    {
                        type: 'comment',
                        text: 'Please review this expense.',
                        html: '<p>Please review this expense.</p>',
                    },
                ],
                reportActionID: 'Admin',
                reportID,
            },
            test1: {
                accountID: adminAccountID,
                actionName: CONST.REPORT.ACTIONS.TYPE.ADD_COMMENT,
                created: '2024-12-21 13:05:20',
                message: [
                    {
                        type: 'text',
                        text: 'Payment has been processed.',
                        html: '<p>Payment has been processed.</p>',
                        whisperedTo: [12345678, 87654321],
                    },
                    {
                        type: 'comment',
                        text: 'Please review this expense.',
                        html: '<p>Please review this expense.</p>',
                    },
                ],
                reportActionID: 'Admin1',
                reportID,
            },
        },
        [`reportActions_${reportID2}`]: {
            [reportAction2.reportActionID]: reportAction2,
        },
        [`reportActions_${reportID3}`]: {
            [reportAction3.reportActionID]: reportAction3,
            [reportAction4.reportActionID]: reportAction4,
        },
        [`report_${reportID}`]: report1,
        [`report_${reportID2}`]: report2,
        [`report_${reportID3}`]: report3,
        [`report_${reportID4}`]: report4,
        [`report_${reportID5}`]: report5,
        [`transactions_${transactionID}`]: {
            amount: -5000,
            cardID: undefined,
            cardName: undefined,
            category: '',
            comment: {
                comment: '',
            },
            created: '2024-12-21',
            currency: 'USD',
            hasEReceipt: false,
            merchant: 'Expense',
            modifiedAmount: '',
            modifiedCreated: '',
            modifiedCurrency: '',
            modifiedMerchant: 'Expense',
            parentTransactionID: '',
            pendingAction: CONST.RED_BRICK_ROAD_PENDING_ACTION.DELETE,
            reportID,
            tag: '',
            transactionID,
            receipt: undefined,
            taxAmount: undefined,
            mccGroup: undefined,
            modifiedMCCGroup: undefined,
            errors: undefined,
            groupAmount: -5000,
            groupCurrency: 'USD',
        },
        [`transactions_${transactionID2}`]: {
            amount: -5000,
            cardID: undefined,
            cardName: undefined,
            category: '',
            comment: {
                comment: '',
            },
            created: '2024-12-21',
            currency: 'USD',
            hasEReceipt: false,
            merchant: 'Expense',
            modifiedAmount: '',
            modifiedCreated: '',
            modifiedCurrency: '',
            modifiedMerchant: 'Expense',
            parentTransactionID: '',
            reportID: reportID2,
            tag: '',
            transactionID: transactionID2,
            receipt: undefined,
            taxAmount: undefined,
            mccGroup: undefined,
            modifiedMCCGroup: undefined,
            pendingAction: undefined,
            errors: undefined,
            groupAmount: -5000,
            groupCurrency: 'USD',
        },
        ...allViolations,
        [`transactions_${transactionID3}`]: {
            amount: 1200,
            cardID: undefined,
            cardName: undefined,
            category: '',
            comment: {
                comment: '',
            },
            created: '2025-03-05',
            currency: 'VND',
            hasEReceipt: false,
            merchant: '(none)',
            modifiedAmount: '',
            modifiedCreated: '',
            modifiedCurrency: '',
            modifiedMerchant: '',
            parentTransactionID: '',
            reportID: reportID3,
            tag: '',
            transactionID: transactionID3,
            receipt: undefined,
            taxAmount: undefined,
            mccGroup: undefined,
            modifiedMCCGroup: undefined,
            pendingAction: undefined,
            errors: undefined,
            groupAmount: -5000,
            groupCurrency: 'USD',
        },
        [`transactions_${transactionID4}`]: {
            amount: 3200,
            cardID: undefined,
            cardName: undefined,
            category: '',
            comment: {
                comment: '',
            },
            created: '2025-03-05',
            currency: 'VND',
            hasEReceipt: false,
            merchant: '(none)',
            modifiedAmount: '',
            modifiedCreated: '',
            modifiedCurrency: '',
            modifiedMerchant: '',
            parentTransactionID: '',
            reportID: reportID3,
            tag: '',
            transactionID: transactionID4,
            receipt: undefined,
            taxAmount: undefined,
            mccGroup: undefined,
            modifiedMCCGroup: undefined,
            pendingAction: undefined,
            errors: undefined,
            groupAmount: -5000,
            groupCurrency: 'USD',
        },
    },
    search: {
        hasMoreResults: false,
        hasResults: true,
        offset: 0,
        hash: 0,
        sortBy: 'date',
        sortOrder: 'desc',
        isLoading: false,
        type: 'expense',
    },
};

type GetSectionsResult = ReturnType<typeof SearchUIUtils.getSections>;
type GetSectionsListItem = GetSectionsResult[0][number];
type SortedSectionsResult = ReturnType<typeof SearchUIUtils.getSortedSections>;
type SortedSectionsListItem = SortedSectionsResult[number];

function getSectionsByType<T extends GetSectionsListItem>(sectionsResult: GetSectionsResult, predicate: (item: GetSectionsListItem) => item is T): [T[], number, boolean] {
    const [sections, count, hasDeletedTransaction] = sectionsResult;
    expect(sections.every(predicate)).toBe(true);
    return [sections.filter(predicate), count, hasDeletedTransaction];
}

function getSortedSectionsByType<T extends SortedSectionsListItem>(sections: SortedSectionsResult, predicate: (item: SortedSectionsListItem) => item is T): T[] {
    expect(sections.every(predicate)).toBe(true);
    return sections.filter(predicate);
}

const searchResultsGroupByFrom: OnyxTypes.SearchResults = {
    data: {
        personalDetailsList: {
            [adminAccountID]: {
                accountID: adminAccountID,
                avatar: 'https://d2k5nsl2zxldvw.cloudfront.net/images/avatars/avatar_3.png',
                displayName: 'Zara',
                login: adminEmail,
            },
            [approverAccountID]: {
                accountID: approverAccountID,
                avatar: 'https://d2k5nsl2zxldvw.cloudfront.net/images/avatars/avatar_3.png',
                displayName: 'Andrew',
                login: approverEmail,
            },
        },
        [`${CONST.SEARCH.GROUP_PREFIX}${adminAccountID}` as const]: {
            accountID: adminAccountID,
            count: 3,
            currency: 'USD',
            total: 70,
        },
        [`${CONST.SEARCH.GROUP_PREFIX}${approverAccountID}` as const]: {
            accountID: approverAccountID,
            count: 2,
            currency: 'USD',
            total: 30,
        },
    },
    search: {
        count: 5,
        currency: 'USD',
        hasMoreResults: false,
        hasResults: true,
        offset: 0,
        hash: 0,
        sortBy: 'date',
        sortOrder: 'desc',
        total: 100,
        isLoading: false,
        type: 'expense',
    },
};

const searchResultsGroupByCard: OnyxTypes.SearchResults = {
    data: {
        personalDetailsList: {
            [adminAccountID]: {
                accountID: adminAccountID,
                avatar: 'https://d2k5nsl2zxldvw.cloudfront.net/images/avatars/avatar_3.png',
                displayName: 'Zara',
                login: adminEmail,
            },
            [approverAccountID]: {
                accountID: approverAccountID,
                avatar: 'https://d2k5nsl2zxldvw.cloudfront.net/images/avatars/avatar_3.png',
                displayName: 'Andrew',
                login: approverEmail,
            },
        },
        [`${CONST.SEARCH.GROUP_PREFIX}${cardID}` as const]: {
            accountID: adminAccountID,
            bank: CONST.BANK_NAMES.CHASE,
            cardID,
            cardName: "Zara's card",
            count: 4,
            currency: 'USD',
            lastFourPAN: '1234',
            total: 40,
        },
        [`${CONST.SEARCH.GROUP_PREFIX}${cardID2}` as const]: {
            accountID: approverAccountID,
            bank: CONST.BANK_NAMES.AMERICAN_EXPRESS,
            cardID: cardID2,
            cardName: "Andrew's card",
            count: 6,
            currency: 'USD',
            lastFourPAN: '1234',
            total: 20,
        },
    },
    search: {
        count: 10,
        currency: 'USD',
        hasMoreResults: false,
        hasResults: true,
        offset: 0,
        hash: 0,
        sortBy: 'date',
        sortOrder: 'desc',
        total: 60,
        isLoading: false,
        type: 'expense',
    },
};

const searchResultsGroupByWithdrawalID: OnyxTypes.SearchResults = {
    data: {
        personalDetailsList: {},
        [`${CONST.SEARCH.GROUP_PREFIX}${entryID}` as const]: {
            entryID,
            accountNumber,
            bankName: CONST.BANK_NAMES.CHASE,
            debitPosted: '2025-08-12 17:11:22',
            count: 4,
            currency: 'USD',
            total: 40,
            state: 8,
        },
        [`${CONST.SEARCH.GROUP_PREFIX}${cardID2}` as const]: {
            entryID: entryID2,
            accountNumber: accountNumber2,
            bankName: CONST.BANK_NAMES.CITIBANK,
            debitPosted: '2025-08-19 18:10:54',
            count: 6,
            currency: 'USD',
            total: 20,
            state: 8,
        },
    },
    search: {
        count: 10,
        currency: 'USD',
        hasMoreResults: false,
        hasResults: true,
        offset: 0,
        hash: 0,
        sortBy: 'date',
        sortOrder: 'desc',
        total: 60,
        isLoading: false,
        type: 'expense',
    },
};

const categoryName1 = 'Travel';
const categoryName2 = 'Food & Drink';

const searchResultsGroupByCategory: OnyxTypes.SearchResults = {
    data: {
        personalDetailsList: {},
        [`${CONST.SEARCH.GROUP_PREFIX}${categoryName1}` as const]: {
            category: categoryName1,
            count: 5,
            currency: 'USD',
            total: 250,
        },
        [`${CONST.SEARCH.GROUP_PREFIX}${categoryName2}` as const]: {
            category: categoryName2,
            count: 3,
            currency: 'USD',
            total: 75,
        },
    },
    search: {
        count: 8,
        currency: 'USD',
        hasMoreResults: false,
        hasResults: true,
        offset: 0,
        hash: 0,
        sortBy: 'date',
        sortOrder: 'desc',
        total: 325,
        isLoading: false,
        type: 'expense',
    },
};

const groupedApproverAccountID = 22982540;
const searchResultsGroupByApprover: OnyxTypes.SearchResults = {
    data: {
        personalDetailsList: {
            [groupedApproverAccountID]: {
                accountID: groupedApproverAccountID,
                displayName: 'Approver',
                login: 'approver@policy.com',
            },
        },
        [`${CONST.SEARCH.GROUP_PREFIX}${groupedApproverAccountID}` as const]: {
            accountID: groupedApproverAccountID,
            count: 3,
            currency: 'USD',
            total: 150,
        },
    },
    search: {
        count: 3,
        currency: 'USD',
        hasMoreResults: false,
        hasResults: true,
        offset: 0,
        hash: 0,
        sortBy: 'date',
        sortOrder: 'desc',
        total: 150,
        isLoading: false,
        type: 'expense',
    },
};

const withoutReportActionErrors = <T extends OnyxTypes.ReportAction>(reportAction: T): Omit<T, 'errors'> => {
    const reportActionWithoutErrors = {...reportAction};
    delete reportActionWithoutErrors.errors;
    return reportActionWithoutErrors;
};

const reportActionListItems = createMock<ReportActionListItemType[]>([
    {
        ...withoutReportActionErrors(reportAction1),
        date: '2024-12-21 13:05:21',
        formattedFrom: 'Admin',
        from: {
            accountID: 18439984,
            avatar: 'https://d2k5nsl2zxldvw.cloudfront.net/images/avatars/avatar_3.png',
            displayName: 'Admin',
            login: adminEmail,
        },
        keyForList: reportAction1.reportActionID,
        originalMessage: {
            type: CONST.IOU.REPORT_ACTION_TYPE.CREATE,
            IOUTransactionID: transactionID,
        },
        reportName: report1.reportName,
        message: [{type: 'COMMENT', html: 'IOU', text: 'IOU'}],
    },
    {
        accountID: 18439984,
        actionName: 'ADDCOMMENT',
        created: '2024-12-21 13:05:20',
        date: '2024-12-21 13:05:20',
        formattedFrom: 'Admin',
        from: {
            accountID: 18439984,
            avatar: 'https://d2k5nsl2zxldvw.cloudfront.net/images/avatars/avatar_3.png',
            displayName: 'Admin',
            login: adminEmail,
        },
        keyForList: 'Admin',
        message: [
            {
                type: 'text',
                text: 'Payment has been processed.',
                html: '<p>Payment has been processed.</p>',
                whisperedTo: [],
            },
            {
                type: 'comment',
                text: 'Please review this expense.',
                html: '<p>Please review this expense.</p>',
            },
        ],
        reportActionID: 'Admin',
        reportName: report1.reportName,
        reportID: '123456789',
    },
    {
        ...withoutReportActionErrors(reportAction2),
        date: '2024-12-21 13:05:22',
        formattedFrom: 'Admin',
        from: {
            accountID: 18439984,
            avatar: 'https://d2k5nsl2zxldvw.cloudfront.net/images/avatars/avatar_3.png',
            displayName: 'Admin',
            login: adminEmail,
        },
        keyForList: reportAction2.reportActionID,
        originalMessage: {
            type: CONST.IOU.REPORT_ACTION_TYPE.CREATE,
            IOUTransactionID: transactionID2,
        },
        reportName: report2.reportName,
        message: [{type: 'COMMENT', html: 'IOU', text: 'IOU'}],
    },
    {
        ...withoutReportActionErrors(reportAction3),
        date: '2024-12-21 13:05:23',
        formattedFrom: 'Admin',
        from: {
            accountID: 18439984,
            avatar: 'https://d2k5nsl2zxldvw.cloudfront.net/images/avatars/avatar_3.png',
            displayName: 'Admin',
            login: adminEmail,
        },
        keyForList: reportAction3.reportActionID,
        originalMessage: {
            type: CONST.IOU.REPORT_ACTION_TYPE.CREATE,
            IOUTransactionID: transactionID3,
        },
        reportName: report3.reportName,
        message: [{type: 'COMMENT', html: 'IOU', text: 'IOU'}],
    },
    {
        ...withoutReportActionErrors(reportAction4),
        date: '2024-12-21 13:05:24',
        formattedFrom: 'Admin',
        from: {
            accountID: 18439984,
            avatar: 'https://d2k5nsl2zxldvw.cloudfront.net/images/avatars/avatar_3.png',
            displayName: 'Admin',
            login: adminEmail,
        },
        keyForList: reportAction4.reportActionID,
        originalMessage: {
            type: CONST.IOU.REPORT_ACTION_TYPE.CREATE,
            IOUTransactionID: transactionID4,
        },
        reportName: report3.reportName,
        message: [{type: 'COMMENT', html: 'IOU', text: 'IOU'}],
    },
]);

const transactionsListItems = createMock<TransactionListItemType[]>([
    {
        action: 'view',
        allActions: ['view'],
        canPay: false,
        canApprove: false,
        canSubmit: false,
        canChangeApprover: false,
        amount: -5000,
        report: report1,
        policy,
        reportAction: reportAction1,
        holdReportAction: undefined,
        isActionColumnWide: false,
        cardID: undefined,
        cardName: undefined,
        category: '',
        comment: {comment: '', attendees: []},
        created: '2024-12-21',
        submitted: '',
        approved: '',
        paid: '',
        posted: '',
        exported: '',
        exportFailed: '',
        exportedTo: '',
        currency: 'USD',
        date: '2024-12-21',
        formattedFrom: 'Admin',
        formattedMerchant: '',
        formattedTo: '',
        formattedTotal: 5000,
        from: {
            accountID: 18439984,
            avatar: 'https://d2k5nsl2zxldvw.cloudfront.net/images/avatars/avatar_3.png',
            displayName: 'Admin',
            login: adminEmail,
        },
        hasEReceipt: false,
        keyForList: '1',
        merchant: 'Expense',
        modifiedAmount: '',
        modifiedCreated: '',
        modifiedCurrency: '',
        modifiedMerchant: 'Expense',
        parentTransactionID: '',
        pendingAction: CONST.RED_BRICK_ROAD_PENDING_ACTION.DELETE,
        reportID: '123456789',
        shouldShowMerchant: false,
        shouldShowYear: true,
        shouldShowYearSubmitted: true,
        shouldShowYearApproved: false,
        shouldShowYearPaid: false,
        shouldShowYearPosted: false,
        shouldShowYearExported: false,
        isAmountColumnWide: false,
        isTaxAmountColumnWide: false,
        tag: '',
        reportManagerLogin: adminEmail,
        reportOwnerLogin: adminEmail,
        to: emptyPersonalDetails,
        transactionID: '1',
        receipt: undefined,
        taxAmount: undefined,
        mccGroup: undefined,
        modifiedMCCGroup: undefined,
        errors: undefined,
        violations: [],
        groupAmount: -5000,
        groupCurrency: 'USD',
    },
    {
        action: 'view',
        allActions: ['view'],
        canPay: false,
        canApprove: false,
        canSubmit: false,
        canChangeApprover: false,
        amount: -5000,
        report: report2,
        policy,
        reportAction: reportAction2,
        holdReportAction: undefined,
        isActionColumnWide: false,
        cardID: undefined,
        cardName: undefined,
        category: '',
        comment: {comment: '', attendees: []},
        created: '2024-12-21',
        submitted: '2024-12-21 13:05:20',
        approved: '',
        paid: '',
        posted: '',
        exported: '',
        exportFailed: '',
        exportedTo: '',
        currency: 'USD',
        date: '2024-12-21',
        formattedFrom: 'Admin',
        formattedMerchant: '',
        formattedTo: 'Admin',
        formattedTotal: 5000,
        from: {
            accountID: 18439984,
            avatar: 'https://d2k5nsl2zxldvw.cloudfront.net/images/avatars/avatar_3.png',
            displayName: 'Admin',
            login: adminEmail,
        },
        hasEReceipt: false,
        keyForList: '2',
        merchant: 'Expense',
        modifiedAmount: '',
        modifiedCreated: '',
        modifiedCurrency: '',
        modifiedMerchant: 'Expense',
        parentTransactionID: '',
        reportID: '11111',
        shouldShowMerchant: false,
        shouldShowYear: true,
        shouldShowYearSubmitted: true,
        shouldShowYearApproved: false,
        shouldShowYearPaid: false,
        shouldShowYearPosted: false,
        shouldShowYearExported: false,
        isAmountColumnWide: false,
        isTaxAmountColumnWide: false,
        tag: '',
        reportManagerLogin: adminEmail,
        reportOwnerLogin: adminEmail,
        to: {
            accountID: 18439984,
            avatar: 'https://d2k5nsl2zxldvw.cloudfront.net/images/avatars/avatar_3.png',
            displayName: 'Admin',
            login: adminEmail,
        },
        transactionID: '2',
        receipt: undefined,
        taxAmount: undefined,
        mccGroup: undefined,
        modifiedMCCGroup: undefined,
        pendingAction: undefined,
        errors: undefined,
        violations: [
            {
                name: CONST.VIOLATIONS.MISSING_CATEGORY,
                type: CONST.VIOLATION_TYPES.VIOLATION,
            },
        ],
        groupAmount: -5000,
        groupCurrency: 'USD',
    },
    {
        amount: 1200,
        action: 'view',
        allActions: ['view'],
        canPay: false,
        canApprove: false,
        canSubmit: false,
        canChangeApprover: false,
        report: report3,
        policy,
        reportAction: reportAction3,
        holdReportAction: undefined,
        isActionColumnWide: false,
        cardID: undefined,
        cardName: undefined,
        category: '',
        comment: {comment: '', attendees: []},
        created: '2025-03-05',
        submitted: '2025-03-05',
        approved: '',
        paid: '',
        posted: '',
        exported: '',
        exportFailed: '',
        exportedTo: '',
        currency: 'VND',
        hasEReceipt: false,
        merchant: '(none)',
        modifiedAmount: '',
        modifiedCreated: '',
        modifiedCurrency: '',
        modifiedMerchant: '',
        parentTransactionID: '',
        reportID: '99999',
        tag: '',
        transactionID: '3',
        from: {
            accountID: 18439984,
            avatar: 'https://d2k5nsl2zxldvw.cloudfront.net/images/avatars/avatar_3.png',
            displayName: 'Admin',
            login: 'admin@policy.com',
        },
        reportManagerLogin: approverEmail,
        reportOwnerLogin: adminEmail,
        to: {
            accountID: 1111111,
            avatar: 'https://d2k5nsl2zxldvw.cloudfront.net/images/avatars/avatar_3.png',
            displayName: 'Approver',
            login: 'approver@policy.com',
        },
        formattedFrom: 'Admin',
        formattedTo: 'Approver',
        formattedTotal: 1200,
        formattedMerchant: '',
        date: '2025-03-05',
        shouldShowMerchant: false,
        shouldShowYear: true,
        shouldShowYearSubmitted: true,
        shouldShowYearApproved: false,
        shouldShowYearPaid: false,
        shouldShowYearPosted: false,
        shouldShowYearExported: false,
        keyForList: '3',
        isAmountColumnWide: false,
        isTaxAmountColumnWide: false,
        receipt: undefined,
        taxAmount: undefined,
        mccGroup: undefined,
        modifiedMCCGroup: undefined,
        pendingAction: undefined,
        errors: undefined,
        violations: [],
        groupAmount: -5000,
        groupCurrency: 'USD',
    },
    {
        amount: 3200,
        action: 'view',
        allActions: ['view'],
        canPay: false,
        canApprove: false,
        canSubmit: false,
        canChangeApprover: false,
        report: report3,
        policy,
        reportAction: reportAction4,
        holdReportAction: undefined,
        isActionColumnWide: false,
        cardID: undefined,
        cardName: undefined,
        category: '',
        comment: {comment: '', attendees: []},
        created: '2025-03-05',
        submitted: '2025-03-05',
        approved: '',
        paid: '',
        posted: '',
        exported: '',
        exportFailed: '',
        exportedTo: '',
        currency: 'VND',
        hasEReceipt: false,
        merchant: '(none)',
        modifiedAmount: '',
        modifiedCreated: '',
        modifiedCurrency: '',
        modifiedMerchant: '',
        parentTransactionID: '',
        reportID: '99999',
        tag: '',
        transactionID: '4',
        from: {
            accountID: 18439984,
            avatar: 'https://d2k5nsl2zxldvw.cloudfront.net/images/avatars/avatar_3.png',
            displayName: 'Admin',
            login: 'admin@policy.com',
        },
        reportManagerLogin: approverEmail,
        reportOwnerLogin: adminEmail,
        to: {
            accountID: 1111111,
            avatar: 'https://d2k5nsl2zxldvw.cloudfront.net/images/avatars/avatar_3.png',
            displayName: 'Approver',
            login: 'approver@policy.com',
        },
        formattedFrom: 'Admin',
        formattedTo: 'Approver',
        formattedTotal: 3200,
        formattedMerchant: '',
        date: '2025-03-05',
        shouldShowMerchant: false,
        shouldShowYear: true,
        shouldShowYearSubmitted: true,
        shouldShowYearApproved: false,
        shouldShowYearPaid: false,
        shouldShowYearPosted: false,
        shouldShowYearExported: false,
        keyForList: '4',
        isAmountColumnWide: false,
        isTaxAmountColumnWide: false,
        receipt: undefined,
        taxAmount: undefined,
        mccGroup: undefined,
        modifiedMCCGroup: undefined,
        pendingAction: undefined,
        errors: undefined,
        violations: [],
        groupAmount: -5000,
        groupCurrency: 'USD',
    },
]);

function getTransactionListItem(index: number): TransactionListItemType {
    const transaction = transactionsListItems.at(index);
    if (!transaction) {
        throw new Error(`Missing transaction fixture at index ${index}`);
    }
    return transaction;
}

const transactionReportGroupListItems = createMock<Array<TransactionReportGroupListItemType & {private_isArchived?: string}>>([
    {
        groupedBy: 'expense-report',
        accountID: 18439984,
        action: 'submit',
        allActions: ['submit'],
        canPay: false,
        canApprove: false,
        canSubmit: true,
        canChangeApprover: false,
        canReject: false,
        chatReportID: '1706144653204915',
        created: '2024-12-21 13:05:20',
        currency: 'USD',
        formattedFrom: 'Admin',
        formattedStatus: 'Draft',
        formattedPaidStatus: '',
        formattedApprovalChange: '',
        formattedTo: '',
        from: {
            accountID: 18439984,
            avatar: 'https://d2k5nsl2zxldvw.cloudfront.net/images/avatars/avatar_3.png',
            displayName: 'Admin',
            login: 'admin@policy.com',
        },
        hasVisibleViolations: false,
        isActionColumnWide: false,
        isOneTransactionReport: true,
        isRejectedReport: false,
        shouldShowStatusAsPending: false,
        isWaitingOnBankAccount: false,
        keyForList: '123456789',
        managerID: 18439984,
        nonReimbursableTotal: 0,
        ownerAccountID: 18439984,
        policyID: 'A1B2C3',
        reportID: '123456789',
        reportName: 'Expense Report #123',
        exported: '',
        exportFailed: '',
        submitted: '',
        approved: '',
        exportedTo: '',
        shouldShowYear: true,
        shouldShowYearSubmitted: true,
        shouldShowYearApproved: false,
        shouldShowYearExported: false,
        shouldShowYearPaid: false,
        firstApproved: '',
        paid: '',
        firstApproverAvatar: undefined,
        firstApproverAccountID: undefined,
        formattedFirstApprover: '',
        paidByAvatar: undefined,
        paidByAccountID: undefined,
        formattedPaidBy: '',
        stateNum: 0,
        statusNum: 0,
        to: emptyPersonalDetails,
        total: -5000,
        totalDisplaySpend: 5000,
        nonReimbursableSpend: -0,
        reimbursableSpend: 5000,
        isAllScanning: false,
        isAmountColumnWide: false,
        primaryAvatar: adminAvatarIcon,
        secondaryAvatar: resolvedPolicyWorkspaceIcon,
        avatarType: CONST.REPORT_ACTION_AVATARS.TYPE.SUBSCRIPT,
        transactionCount: 1,
        transactions: [
            {
                action: 'view',
                allActions: ['view'],
                canPay: false,
                canApprove: false,
                canSubmit: false,
                canChangeApprover: false,
                report: report1,
                policy,
                reportAction: reportAction1,
                holdReportAction: undefined,
                isActionColumnWide: false,
                amount: -5000,
                cardID: undefined,
                cardName: undefined,
                category: '',
                comment: {comment: ''},
                created: '2024-12-21',
                currency: 'USD',
                date: '2024-12-21',
                submitted: '',
                approved: '',
                paid: '',
                exported: '',
                exportFailed: '',
                exportedTo: '',
                formattedFrom: 'Admin',
                formattedMerchant: '',
                formattedTo: '',
                formattedTotal: 5000,
                from: {
                    accountID: 18439984,
                    avatar: 'https://d2k5nsl2zxldvw.cloudfront.net/images/avatars/avatar_3.png',
                    displayName: 'Admin',
                    login: adminEmail,
                },
                hasEReceipt: false,
                keyForList: '1',
                merchant: 'Expense',
                modifiedAmount: '',
                modifiedCreated: '',
                modifiedCurrency: '',
                modifiedMerchant: 'Expense',
                parentTransactionID: '',
                pendingAction: CONST.RED_BRICK_ROAD_PENDING_ACTION.DELETE,
                reportID: '123456789',
                shouldShowMerchant: false,
                shouldShowYear: true,
                shouldShowYearSubmitted: true,
                shouldShowYearApproved: false,
                shouldShowYearPaid: false,
                shouldShowYearPosted: false,
                shouldShowYearExported: false,
                isAmountColumnWide: false,
                isTaxAmountColumnWide: false,
                tag: '',
                reportManagerLogin: adminEmail,
                reportOwnerLogin: adminEmail,
                to: emptyPersonalDetails,
                transactionID: '1',
                receipt: undefined,
                taxAmount: undefined,
                mccGroup: undefined,
                modifiedMCCGroup: undefined,
                errors: undefined,
                violations: [],
                groupAmount: -5000,
                groupCurrency: 'USD',
            },
        ],
        type: 'expense',
        unheldTotal: -5000,
    },
    {
        groupedBy: 'expense-report',
        accountID: 18439984,
        action: 'approve',
        allActions: ['approve', 'changeApprover'],
        canPay: false,
        canApprove: true,
        canSubmit: false,
        canChangeApprover: true,
        canReject: true,
        chatReportID: '1706144653204915',
        created: '2024-12-21 13:05:20',
        submitted: '2024-12-21 13:05:20',
        approved: '',
        exported: '',
        exportFailed: '',
        exportedTo: '',
        currency: 'USD',
        formattedFrom: 'Admin',
        formattedStatus: 'Outstanding',
        formattedPaidStatus: '',
        formattedApprovalChange: '',
        formattedTo: 'Admin',
        from: {
            accountID: 18439984,
            avatar: 'https://d2k5nsl2zxldvw.cloudfront.net/images/avatars/avatar_3.png',
            displayName: 'Admin',
            login: adminEmail,
        },
        hasVisibleViolations: true,
        isActionColumnWide: false,
        isOneTransactionReport: true,
        isRejectedReport: false,
        shouldShowStatusAsPending: false,
        isWaitingOnBankAccount: false,
        keyForList: '11111',
        managerID: 18439984,
        nonReimbursableTotal: 0,
        ownerAccountID: 18439984,
        policyID: 'A1B2C3',
        reportID: '11111',
        reportName: 'Expense Report #123',
        shouldShowYear: true,
        shouldShowYearSubmitted: true,
        shouldShowYearApproved: false,
        shouldShowYearExported: false,
        shouldShowYearPaid: false,
        firstApproved: '',
        paid: '',
        firstApproverAvatar: undefined,
        firstApproverAccountID: undefined,
        formattedFirstApprover: '',
        paidByAvatar: undefined,
        paidByAccountID: undefined,
        formattedPaidBy: '',
        stateNum: 1,
        statusNum: 1,
        to: {
            accountID: 18439984,
            avatar: 'https://d2k5nsl2zxldvw.cloudfront.net/images/avatars/avatar_3.png',
            displayName: 'Admin',
            login: adminEmail,
        },
        total: -5000,
        totalDisplaySpend: 5000,
        nonReimbursableSpend: -0,
        reimbursableSpend: 5000,
        isAllScanning: false,
        isAmountColumnWide: false,
        primaryAvatar: adminAvatarIcon,
        secondaryAvatar: resolvedPolicyWorkspaceIcon,
        avatarType: CONST.REPORT_ACTION_AVATARS.TYPE.SUBSCRIPT,
        transactionCount: 1,
        transactions: [
            {
                action: 'view',
                allActions: ['view'],
                canPay: false,
                canApprove: false,
                canSubmit: false,
                canChangeApprover: false,
                report: report2,
                policy,
                reportAction: reportAction2,
                holdReportAction: undefined,
                isActionColumnWide: false,
                amount: -5000,
                cardID: undefined,
                cardName: undefined,
                category: '',
                comment: {comment: ''},
                created: '2024-12-21',
                submitted: '2024-12-21 13:05:20',
                approved: '',
                paid: '',
                exported: '',
                exportFailed: '',
                exportedTo: '',
                currency: 'USD',
                date: '2024-12-21',
                formattedFrom: 'Admin',
                formattedMerchant: '',
                formattedTo: 'Admin',
                formattedTotal: 5000,
                from: {
                    accountID: 18439984,
                    avatar: 'https://d2k5nsl2zxldvw.cloudfront.net/images/avatars/avatar_3.png',
                    displayName: 'Admin',
                    login: adminEmail,
                },
                hasEReceipt: false,
                violations: [
                    {
                        name: CONST.VIOLATIONS.MISSING_CATEGORY,
                        type: CONST.VIOLATION_TYPES.VIOLATION,
                    },
                ],
                keyForList: '2',
                merchant: 'Expense',
                modifiedAmount: '',
                modifiedCreated: '',
                modifiedCurrency: '',
                modifiedMerchant: 'Expense',
                parentTransactionID: '',
                reportID: '11111',
                shouldShowMerchant: false,
                shouldShowYear: true,
                shouldShowYearSubmitted: true,
                shouldShowYearApproved: false,
                shouldShowYearPaid: false,
                shouldShowYearPosted: false,
                shouldShowYearExported: false,
                isAmountColumnWide: false,
                isTaxAmountColumnWide: false,
                tag: '',
                reportManagerLogin: adminEmail,
                reportOwnerLogin: adminEmail,
                to: {
                    accountID: 18439984,
                    avatar: 'https://d2k5nsl2zxldvw.cloudfront.net/images/avatars/avatar_3.png',
                    displayName: 'Admin',
                    login: adminEmail,
                },
                transactionID: '2',
                receipt: undefined,
                taxAmount: undefined,
                mccGroup: undefined,
                modifiedMCCGroup: undefined,
                pendingAction: undefined,
                errors: undefined,
                groupAmount: -5000,
                groupCurrency: 'USD',
            },
        ],
        type: 'expense',
        unheldTotal: -5000,
    },
    {
        groupedBy: 'expense-report',
        accountID: 18439984,
        chatReportID: '6155022250251839',
        chatType: undefined,
        created: '2025-03-05 16:34:27',
        submitted: '2025-03-05',
        approved: '',
        exported: '',
        exportFailed: '',
        exportedTo: '',
        currency: 'VND',
        formattedFrom: 'Admin',
        formattedStatus: 'Outstanding',
        formattedPaidStatus: '',
        formattedApprovalChange: '',
        formattedTo: 'Approver',
        hasVisibleViolations: false,
        isActionColumnWide: false,
        isOneTransactionReport: false,
        isRejectedReport: false,
        shouldShowStatusAsPending: false,
        isOwnPolicyExpenseChat: false,
        isWaitingOnBankAccount: false,
        managerID: 1111111,
        nonReimbursableTotal: 0,
        oldPolicyName: '',
        ownerAccountID: 18439984,
        policyID: 'A1B2C3',
        private_isArchived: '',
        reportID: '99999',
        reportName: 'Approver owes ₫44',
        shouldShowYear: true,
        shouldShowYearSubmitted: true,
        shouldShowYearApproved: false,
        shouldShowYearExported: false,
        shouldShowYearPaid: false,
        firstApproved: '',
        paid: '',
        firstApproverAvatar: undefined,
        firstApproverAccountID: undefined,
        formattedFirstApprover: '',
        paidByAvatar: undefined,
        paidByAccountID: undefined,
        formattedPaidBy: '',
        stateNum: 1,
        statusNum: 1,
        total: 4400,
        totalDisplaySpend: 4400,
        nonReimbursableSpend: 0,
        reimbursableSpend: 4400,
        isAllScanning: false,
        isAmountColumnWide: false,
        primaryAvatar: approverAvatarIcon,
        secondaryAvatar: adminAvatarIcon,
        avatarType: CONST.REPORT_ACTION_AVATARS.TYPE.SUBSCRIPT,
        transactionCount: 2,
        type: 'iou',
        unheldTotal: 4400,
        action: 'pay',
        allActions: ['pay'],
        canPay: true,
        canApprove: false,
        canSubmit: false,
        canChangeApprover: false,
        canReject: false,
        keyForList: '99999',
        from: {
            accountID: 18439984,
            avatar: 'https://d2k5nsl2zxldvw.cloudfront.net/images/avatars/avatar_3.png',
            displayName: 'Admin',
            login: 'admin@policy.com',
        },
        to: {
            accountID: 1111111,
            avatar: 'https://d2k5nsl2zxldvw.cloudfront.net/images/avatars/avatar_3.png',
            displayName: 'Approver',
            login: 'approver@policy.com',
        },
        transactions: [
            {
                amount: 1200,
                action: 'view',
                allActions: ['view'],
                canPay: false,
                canApprove: false,
                canSubmit: false,
                canChangeApprover: false,
                report: report3,
                policy,
                reportAction: reportAction3,
                holdReportAction: undefined,
                isActionColumnWide: false,
                cardID: undefined,
                cardName: undefined,
                category: '',
                comment: {comment: ''},
                created: '2025-03-05',
                submitted: '2025-03-05',
                approved: '',
                paid: '',
                exported: '',
                exportFailed: '',
                exportedTo: '',
                currency: 'VND',
                hasEReceipt: false,
                merchant: '(none)',
                modifiedAmount: '',
                modifiedCreated: '',
                modifiedCurrency: '',
                modifiedMerchant: '',
                parentTransactionID: '',
                reportID: '99999',
                tag: '',
                transactionID: '3',
                from: {
                    accountID: 18439984,
                    avatar: 'https://d2k5nsl2zxldvw.cloudfront.net/images/avatars/avatar_3.png',
                    displayName: 'Admin',
                    login: 'admin@policy.com',
                },
                reportManagerLogin: approverEmail,
                reportOwnerLogin: adminEmail,
                to: {
                    accountID: 1111111,
                    avatar: 'https://d2k5nsl2zxldvw.cloudfront.net/images/avatars/avatar_3.png',
                    displayName: 'Approver',
                    login: 'approver@policy.com',
                },
                formattedFrom: 'Admin',
                formattedTo: 'Approver',
                formattedTotal: 1200,
                formattedMerchant: '',
                date: '2025-03-05',
                shouldShowMerchant: false,
                shouldShowYear: true,
                shouldShowYearSubmitted: true,
                shouldShowYearApproved: false,
                shouldShowYearPaid: false,
                shouldShowYearPosted: false,
                shouldShowYearExported: false,
                keyForList: '3',
                isAmountColumnWide: false,
                isTaxAmountColumnWide: false,
                receipt: undefined,
                taxAmount: undefined,
                mccGroup: undefined,
                modifiedMCCGroup: undefined,
                pendingAction: undefined,
                errors: undefined,
                violations: [],
                groupAmount: -5000,
                groupCurrency: 'USD',
            },
            {
                amount: 3200,
                action: 'view',
                allActions: ['view'],
                canPay: false,
                canApprove: false,
                canSubmit: false,
                canChangeApprover: false,
                report: report3,
                policy,
                reportAction: reportAction4,
                holdReportAction: undefined,
                isActionColumnWide: false,
                cardID: undefined,
                cardName: undefined,
                category: '',
                comment: {comment: ''},
                created: '2025-03-05',
                submitted: '2025-03-05',
                approved: '',
                paid: '',
                exported: '',
                exportFailed: '',
                exportedTo: '',
                currency: 'VND',
                hasEReceipt: false,
                merchant: '(none)',
                modifiedAmount: '',
                modifiedCreated: '',
                modifiedCurrency: '',
                modifiedMerchant: '',
                parentTransactionID: '',
                reportID: '99999',
                tag: '',
                transactionID: '4',
                from: {
                    accountID: 18439984,
                    avatar: 'https://d2k5nsl2zxldvw.cloudfront.net/images/avatars/avatar_3.png',
                    displayName: 'Admin',
                    login: 'admin@policy.com',
                },
                reportManagerLogin: approverEmail,
                reportOwnerLogin: adminEmail,
                to: {
                    accountID: 1111111,
                    avatar: 'https://d2k5nsl2zxldvw.cloudfront.net/images/avatars/avatar_3.png',
                    displayName: 'Approver',
                    login: 'approver@policy.com',
                },
                formattedFrom: 'Admin',
                formattedTo: 'Approver',
                formattedTotal: 3200,
                formattedMerchant: '',
                date: '2025-03-05',
                shouldShowMerchant: false,
                shouldShowYear: true,
                shouldShowYearSubmitted: true,
                shouldShowYearApproved: false,
                shouldShowYearPaid: false,
                shouldShowYearPosted: false,
                shouldShowYearExported: false,
                keyForList: '4',
                isAmountColumnWide: false,
                isTaxAmountColumnWide: false,
                receipt: undefined,
                taxAmount: undefined,
                mccGroup: undefined,
                modifiedMCCGroup: undefined,
                pendingAction: undefined,
                errors: undefined,
                violations: [],
                groupAmount: -5000,
                groupCurrency: 'USD',
            },
        ],
    },
    {
        groupedBy: 'expense-report',
        accountID: 18439984,
        action: 'view',
        allActions: ['view'],
        canPay: false,
        canApprove: false,
        canSubmit: false,
        canChangeApprover: false,
        canReject: false,
        chatReportID: '1706144653204915',
        created: '2024-12-21 13:05:20',
        exported: '',
        exportFailed: '',
        submitted: '',
        approved: '',
        exportedTo: '',
        currency: 'USD',
        formattedFrom: 'Admin',
        formattedStatus: 'Draft',
        formattedPaidStatus: '',
        formattedApprovalChange: '',
        formattedTo: '',
        from: {
            accountID: 18439984,
            avatar: 'https://d2k5nsl2zxldvw.cloudfront.net/images/avatars/avatar_3.png',
            displayName: 'Admin',
            login: 'admin@policy.com',
        },
        hasVisibleViolations: false,
        isActionColumnWide: false,
        isOneTransactionReport: true,
        isRejectedReport: false,
        shouldShowStatusAsPending: false,
        isWaitingOnBankAccount: false,
        keyForList: reportID5,
        managerID: 18439984,
        nonReimbursableTotal: 0,
        ownerAccountID: 18439984,
        policyID: 'A1B2C3',
        reportID: reportID5,
        reportName: 'Expense Report #123',
        shouldShowYear: true,
        shouldShowYearSubmitted: true,
        shouldShowYearApproved: false,
        shouldShowYearExported: false,
        shouldShowYearPaid: false,
        firstApproved: '',
        paid: '',
        firstApproverAvatar: undefined,
        firstApproverAccountID: undefined,
        formattedFirstApprover: '',
        paidByAvatar: undefined,
        paidByAccountID: undefined,
        formattedPaidBy: '',
        stateNum: 0,
        statusNum: 0,
        to: emptyPersonalDetails,
        total: 0,
        totalDisplaySpend: 0,
        nonReimbursableSpend: 0,
        reimbursableSpend: 0,
        isAllScanning: false,
        isAmountColumnWide: false,
        primaryAvatar: adminAvatarIcon,
        secondaryAvatar: resolvedPolicyWorkspaceIcon,
        avatarType: CONST.REPORT_ACTION_AVATARS.TYPE.SUBSCRIPT,
        transactionCount: 0,
        transactions: [],
        type: 'expense',
        unheldTotal: 0,
    },
]);

const transactionMemberGroupListItems: TransactionMemberGroupListItemType[] = [
    {
        accountID: 18439984,
        avatar: 'https://d2k5nsl2zxldvw.cloudfront.net/images/avatars/avatar_3.png',
        count: 3,
        currency: 'USD',
        displayName: 'Zara',
        formattedFrom: 'Zara',
        groupedBy: 'from',
        login: 'admin@policy.com',
        total: 70,
        transactions: [],
        transactionsQueryJSON: undefined,
        keyForList: 'group_18439984',
    },
    {
        accountID: 1111111,
        avatar: 'https://d2k5nsl2zxldvw.cloudfront.net/images/avatars/avatar_3.png',
        count: 2,
        currency: 'USD',
        displayName: 'Andrew',
        formattedFrom: 'Andrew',
        groupedBy: 'from',
        login: 'approver@policy.com',
        total: 30,
        transactions: [],
        transactionsQueryJSON: undefined,
        keyForList: 'group_1111111',
    },
];

const transactionMemberGroupListItemsSorted: TransactionMemberGroupListItemType[] = [
    {
        accountID: 18439984,
        avatar: 'https://d2k5nsl2zxldvw.cloudfront.net/images/avatars/avatar_3.png',
        count: 3,
        currency: 'USD',
        displayName: 'Zara',
        formattedFrom: 'Zara',
        groupedBy: 'from',
        login: 'admin@policy.com',
        total: 70,
        transactions: [],
        transactionsQueryJSON: undefined,
        keyForList: 'group_18439984',
    },
    {
        accountID: 1111111,
        avatar: 'https://d2k5nsl2zxldvw.cloudfront.net/images/avatars/avatar_3.png',
        count: 2,
        currency: 'USD',
        displayName: 'Andrew',
        formattedFrom: 'Andrew',
        groupedBy: 'from',
        login: 'approver@policy.com',
        total: 30,
        transactions: [],
        transactionsQueryJSON: undefined,
        keyForList: 'group_1111111',
    },
];

const transactionCardGroupListItems: TransactionCardGroupListItemType[] = [
    {
        accountID: 18439984,
        avatar: 'https://d2k5nsl2zxldvw.cloudfront.net/images/avatars/avatar_3.png',
        bank: CONST.BANK_NAMES.CHASE,
        cardID: 20202020,
        cardName: "Zara's card",
        count: 4,
        currency: 'USD',
        displayName: 'Zara',
        formattedCardName: "Zara's card • 1234",
        formattedFeedName: 'chase',
        groupedBy: 'card',
        lastFourPAN: '1234',
        login: 'admin@policy.com',
        total: 40,
        transactions: [],
        transactionsQueryJSON: undefined,
        keyForList: 'group_20202020',
    },
    {
        accountID: 1111111,
        avatar: 'https://d2k5nsl2zxldvw.cloudfront.net/images/avatars/avatar_3.png',
        bank: CONST.BANK_NAMES.AMERICAN_EXPRESS,
        cardID: 30303030,
        cardName: "Andrew's card",
        count: 6,
        currency: 'USD',
        displayName: 'Andrew',
        formattedCardName: "Andrew's card • 1234",
        formattedFeedName: 'americanexpress',
        groupedBy: 'card',
        lastFourPAN: '1234',
        login: 'approver@policy.com',
        total: 20,
        transactions: [],
        transactionsQueryJSON: undefined,
        keyForList: 'group_30303030',
    },
];

const transactionCardGroupListItemsSorted: TransactionCardGroupListItemType[] = [
    {
        accountID: 18439984,
        avatar: 'https://d2k5nsl2zxldvw.cloudfront.net/images/avatars/avatar_3.png',
        bank: CONST.BANK_NAMES.CHASE,
        cardID: 20202020,
        cardName: "Zara's card",
        count: 4,
        currency: 'USD',
        displayName: 'Zara',
        formattedCardName: "Zara's card • 1234",
        formattedFeedName: 'chase',
        groupedBy: 'card',
        lastFourPAN: '1234',
        login: 'admin@policy.com',
        total: 40,
        transactions: [],
        transactionsQueryJSON: undefined,
        keyForList: 'group_20202020',
    },
    {
        accountID: 1111111,
        avatar: 'https://d2k5nsl2zxldvw.cloudfront.net/images/avatars/avatar_3.png',
        bank: CONST.BANK_NAMES.AMERICAN_EXPRESS,
        cardID: 30303030,
        cardName: "Andrew's card",
        count: 6,
        currency: 'USD',
        displayName: 'Andrew',
        formattedCardName: "Andrew's card • 1234",
        formattedFeedName: 'americanexpress',
        groupedBy: 'card',
        lastFourPAN: '1234',
        login: 'approver@policy.com',
        total: 20,
        transactions: [],
        transactionsQueryJSON: undefined,
        keyForList: 'group_30303030',
    },
];

const transactionWithdrawalIDGroupListItems: TransactionWithdrawalIDGroupListItemType[] = [
    {
        bankName: CONST.BANK_NAMES.CHASE,
        entryID,
        accountNumber,
        debitPosted: '2025-08-12 17:11:22',
        count: 4,
        currency: 'USD',
        total: 40,
        state: 8,
        groupedBy: 'withdrawal-id',
        formattedWithdrawalID: '5',
        settlementStatusRank: 8,
        transactions: [],
        transactionsQueryJSON: undefined,
        keyForList: 'group_5',
        shouldShowYearWithdrawn: true,
    },
    {
        bankName: CONST.BANK_NAMES.CITIBANK,
        entryID: entryID2,
        accountNumber: accountNumber2,
        debitPosted: '2025-08-19 18:10:54',
        count: 6,
        currency: 'USD',
        total: 20,
        state: 8,
        groupedBy: 'withdrawal-id',
        formattedWithdrawalID: '6',
        settlementStatusRank: 8,
        transactions: [],
        transactionsQueryJSON: undefined,
        keyForList: 'group_30303030',
        shouldShowYearWithdrawn: true,
    },
];

const transactionWithdrawalIDGroupListItemsSorted: TransactionWithdrawalIDGroupListItemType[] = [
    {
        bankName: CONST.BANK_NAMES.CHASE,
        entryID,
        accountNumber,
        debitPosted: '2025-08-12 17:11:22',
        count: 4,
        currency: 'USD',
        total: 40,
        state: 8,
        groupedBy: 'withdrawal-id',
        formattedWithdrawalID: '5',
        settlementStatusRank: 8,
        transactions: [],
        transactionsQueryJSON: undefined,
        keyForList: 'group_5',
        shouldShowYearWithdrawn: true,
    },
    {
        bankName: CONST.BANK_NAMES.CITIBANK,
        entryID: entryID2,
        accountNumber: accountNumber2,
        debitPosted: '2025-08-19 18:10:54',
        count: 6,
        state: 8,
        currency: 'USD',
        total: 20,
        groupedBy: 'withdrawal-id',
        formattedWithdrawalID: '6',
        settlementStatusRank: 8,
        transactions: [],
        transactionsQueryJSON: undefined,
        keyForList: 'group_30303030',
        shouldShowYearWithdrawn: true,
    },
];

const transactionCategoryGroupListItems: TransactionCategoryGroupListItemType[] = [
    {
        category: categoryName1,
        count: 5,
        currency: 'USD',
        total: 250,
        groupedBy: CONST.SEARCH.GROUP_BY.CATEGORY,
        formattedCategory: categoryName1,
        transactions: [],
        transactionsQueryJSON: undefined,
        keyForList: 'group_Travel',
    },
    {
        category: categoryName2,
        count: 3,
        currency: 'USD',
        total: 75,
        groupedBy: CONST.SEARCH.GROUP_BY.CATEGORY,
        formattedCategory: categoryName2,
        transactions: [],
        transactionsQueryJSON: undefined,
        keyForList: 'group_Food & Drink',
    },
];

const transactionCategoryGroupListItemsSorted: TransactionCategoryGroupListItemType[] = [
    {
        category: categoryName1,
        count: 5,
        currency: 'USD',
        total: 250,
        groupedBy: CONST.SEARCH.GROUP_BY.CATEGORY,
        formattedCategory: categoryName1,
        transactions: [],
        transactionsQueryJSON: undefined,
        keyForList: 'group_Travel',
    },
    {
        category: categoryName2,
        count: 3,
        currency: 'USD',
        total: 75,
        groupedBy: CONST.SEARCH.GROUP_BY.CATEGORY,
        formattedCategory: categoryName2,
        transactions: [],
        transactionsQueryJSON: undefined,
        keyForList: 'group_Food & Drink',
    },
];

// Merchant test data - backend uses hash-based keys (group_<numeric_hash>), not merchant names
const merchantName1 = 'Starbucks';
const merchantName2 = 'Whole Foods';
const merchantHash1 = '1234567890';
const merchantHash2 = '9876543210';

const searchResultsGroupByMerchant: OnyxTypes.SearchResults = {
    data: {
        personalDetailsList: {},
        [`${CONST.SEARCH.GROUP_PREFIX}${merchantHash1}` as const]: {
            merchant: merchantName1,
            count: 7,
            currency: 'USD',
            total: 350,
        },
        [`${CONST.SEARCH.GROUP_PREFIX}${merchantHash2}` as const]: {
            merchant: merchantName2,
            count: 4,
            currency: 'USD',
            total: 120,
        },
    },
    search: {
        count: 11,
        currency: 'USD',
        hasMoreResults: false,
        hasResults: true,
        offset: 0,
        hash: 0,
        sortBy: 'date',
        sortOrder: 'desc',
        total: 470,
        isLoading: false,
        type: 'expense',
    },
};

const transactionMerchantGroupListItems: TransactionMerchantGroupListItemType[] = [
    {
        merchant: merchantName1,
        count: 7,
        currency: 'USD',
        total: 350,
        groupedBy: CONST.SEARCH.GROUP_BY.MERCHANT,
        formattedMerchant: merchantName1,
        transactions: [],
        transactionsQueryJSON: undefined,
        keyForList: 'group_1234567890',
    },
    {
        merchant: merchantName2,
        count: 4,
        currency: 'USD',
        total: 120,
        groupedBy: CONST.SEARCH.GROUP_BY.MERCHANT,
        formattedMerchant: merchantName2,
        transactions: [],
        transactionsQueryJSON: undefined,
        keyForList: 'group_9876543210',
    },
];

const tagName1 = 'Project A';
const tagName2 = 'Project B';

const searchResultsGroupByTag: OnyxTypes.SearchResults = {
    data: {
        personalDetailsList: {},
        [`${CONST.SEARCH.GROUP_PREFIX}${tagName1}` as const]: {
            tag: tagName1,
            count: 5,
            currency: 'USD',
            total: 250,
        },
        [`${CONST.SEARCH.GROUP_PREFIX}${tagName2}` as const]: {
            tag: tagName2,
            count: 3,
            currency: 'USD',
            total: 75,
        },
    },
    search: {
        count: 8,
        currency: 'USD',
        hasMoreResults: false,
        hasResults: true,
        offset: 0,
        hash: 0,
        sortBy: 'date',
        sortOrder: 'desc',
        total: 325,
        isLoading: false,
        type: 'expense',
    },
};

const transactionTagGroupListItems: TransactionTagGroupListItemType[] = [
    {
        tag: tagName1,
        count: 5,
        currency: 'USD',
        total: 250,
        groupedBy: CONST.SEARCH.GROUP_BY.TAG,
        formattedTag: tagName1,
        transactions: [],
        transactionsQueryJSON: undefined,
        keyForList: 'group_Project A',
    },
    {
        tag: tagName2,
        count: 3,
        currency: 'USD',
        total: 75,
        groupedBy: CONST.SEARCH.GROUP_BY.TAG,
        formattedTag: tagName2,
        transactions: [],
        transactionsQueryJSON: undefined,
        keyForList: 'group_Project B',
    },
];

const transactionMerchantGroupListItemsSorted: TransactionMerchantGroupListItemType[] = [
    {
        merchant: merchantName1,
        count: 7,
        currency: 'USD',
        total: 350,
        groupedBy: CONST.SEARCH.GROUP_BY.MERCHANT,
        formattedMerchant: merchantName1,
        transactions: [],
        transactionsQueryJSON: undefined,
        keyForList: 'group_1234567890',
    },
    {
        merchant: merchantName2,
        count: 4,
        currency: 'USD',
        total: 120,
        groupedBy: CONST.SEARCH.GROUP_BY.MERCHANT,
        formattedMerchant: merchantName2,
        transactions: [],
        transactionsQueryJSON: undefined,
        keyForList: 'group_9876543210',
    },
];

const searchResultsGroupByMonth: OnyxTypes.SearchResults = {
    data: {
        personalDetailsList: {},
        [`${CONST.SEARCH.GROUP_PREFIX}2026_1` as const]: {
            year: 2026,
            month: 1,
            count: 5,
            currency: 'USD',
            total: 250,
        },
        [`${CONST.SEARCH.GROUP_PREFIX}2025_12` as const]: {
            year: 2025,
            month: 12,
            count: 3,
            currency: 'USD',
            total: 75,
        },
    },
    search: {
        count: 8,
        currency: 'USD',
        hasMoreResults: false,
        hasResults: true,
        offset: 0,
        hash: 0,
        sortBy: 'date',
        sortOrder: 'desc',
        total: 325,
        isLoading: false,
        type: 'expense',
    },
};

const searchResultsGroupByDay: OnyxTypes.SearchResults = {
    data: {
        personalDetailsList: {},
        [`${CONST.SEARCH.GROUP_PREFIX}2026-09-15` as const]: {
            day: '2026-09-15',
            count: 5,
            currency: 'USD',
            total: 250,
        },
    },
    search: {
        count: 5,
        currency: 'USD',
        hasMoreResults: false,
        hasResults: true,
        offset: 0,
        hash: 0,
        sortBy: CONST.SEARCH.TABLE_COLUMNS.GROUP_DAY,
        sortOrder: 'desc',
        total: 250,
        isLoading: false,
        type: 'expense',
    },
};

const searchResultsGroupByYear: OnyxTypes.SearchResults = {
    data: {
        personalDetailsList: {},
        [`${CONST.SEARCH.GROUP_PREFIX}2026` as const]: {
            year: 2026,
            count: 5,
            currency: 'USD',
            total: 250,
        },
        [`${CONST.SEARCH.GROUP_PREFIX}2025` as const]: {
            year: 2025,
            count: 3,
            currency: 'USD',
            total: 75,
        },
    },
    search: {
        count: 8,
        currency: 'USD',
        hasMoreResults: false,
        hasResults: true,
        offset: 0,
        hash: 0,
        sortBy: 'date',
        sortOrder: 'desc',
        total: 325,
        isLoading: false,
        type: 'expense',
    },
};

const searchResultsGroupByQuarter: OnyxTypes.SearchResults = {
    data: {
        personalDetailsList: {},
        [`${CONST.SEARCH.GROUP_PREFIX}2026_1` as const]: {
            year: 2026,
            quarter: 1,
            count: 5,
            currency: 'USD',
            total: 250,
        },
        [`${CONST.SEARCH.GROUP_PREFIX}2025_4` as const]: {
            year: 2025,
            quarter: 4,
            count: 3,
            currency: 'USD',
            total: 75,
        },
    },
    search: {
        count: 8,
        currency: 'USD',
        hasMoreResults: false,
        hasResults: true,
        offset: 0,
        hash: 0,
        sortBy: 'date',
        sortOrder: 'desc',
        total: 325,
        isLoading: false,
        type: 'expense',
    },
};

const searchResultsGroupByWeek: OnyxTypes.SearchResults = {
    data: {
        personalDetailsList: {},
        [`${CONST.SEARCH.GROUP_PREFIX}2026-01-25` as const]: {
            week: '2026-01-25',
            count: 5,
            currency: 'USD',
            total: 250,
        },
        [`${CONST.SEARCH.GROUP_PREFIX}2025-12-21` as const]: {
            week: '2025-12-21',
            count: 3,
            currency: 'USD',
            total: 75,
        },
    },
    search: {
        count: 8,
        currency: 'USD',
        hasMoreResults: false,
        hasResults: true,
        offset: 0,
        hash: 0,
        sortBy: 'date',
        sortOrder: 'desc',
        total: 325,
        isLoading: false,
        type: 'expense',
    },
};

describe('SearchUIUtils', () => {
    beforeAll(async () => {
        Onyx.init({
            keys: ONYXKEYS,
        });
        await IntlStore.load('en');
    });
    describe('Test getAction', () => {
        test('Should return `View` action for an invalid key', () => {
            const action = SearchUIUtils.getActions(searchResults.data, {}, 'invalid_key', CONST.SEARCH.SEARCH_KEYS.EXPENSES, '', adminAccountID, {}, {}, undefined).at(0);
            expect(action).toStrictEqual(CONST.SEARCH.ACTION_TYPES.VIEW);
        });

        test('Should return `Submit` action for report on policy with delayed submission and no violations', () => {
            const action = SearchUIUtils.getActions(searchResults.data, {}, `report_${reportID}`, CONST.SEARCH.SEARCH_KEYS.EXPENSES, '', adminAccountID, {}, {}, undefined).at(0);
            expect(action).toStrictEqual(CONST.SEARCH.ACTION_TYPES.SUBMIT);
        });

        test('Should not return `Submit` action when the report workspace is missing because it was deleted', () => {
            // Given a submittable report whose workspace was deleted. Deleting a workspace removes it from the search results and
            // leaves no archivedDate, so the only sign left is that the policy is missing.
            const data = {...searchResults.data};
            expect(data[`${ONYXKEYS.COLLECTION.POLICY}${policyID}`]).toBeDefined();
            delete data[`${ONYXKEYS.COLLECTION.POLICY}${policyID}`];

            // When the Search actions are computed for the report
            const actions = SearchUIUtils.getActions(data, {}, `report_${reportID}`, CONST.SEARCH.SEARCH_KEYS.EXPENSES, '', adminAccountID, {}, {}, undefined);

            // Then Submit is not offered, matching the report view, because the backend rejects submissions to a deleted workspace
            expect(actions).not.toContain(CONST.SEARCH.ACTION_TYPES.SUBMIT);
        });

        test('Should return only `View` action for the expense of a single-expense report that can be submitted', () => {
            // Given report1 holds a single expense and the report itself can be submitted
            const reportActions = SearchUIUtils.getActions(searchResults.data, {}, `report_${reportID}`, CONST.SEARCH.SEARCH_KEYS.EXPENSES, '', adminAccountID, {}, {}, undefined);
            expect(reportActions).toContain(CONST.SEARCH.ACTION_TYPES.SUBMIT);

            // When the actions are computed for its expense row
            const transactionActions = SearchUIUtils.getActions(
                searchResults.data,
                {},
                `transactions_${transactionID}`,
                CONST.SEARCH.SEARCH_KEYS.EXPENSES,
                '',
                adminAccountID,
                {},
                {},
                undefined,
            );

            // Then Submit is a report level action, so the expense row only offers View
            expect(transactionActions).toStrictEqual([CONST.SEARCH.ACTION_TYPES.VIEW]);
        });

        test('Should return only `View` action for the expense of a single-expense report that can be paid', async () => {
            // Given report3 is ready to be paid and holds a single expense
            Onyx.merge(ONYXKEYS.SESSION, {accountID: adminAccountID});
            await waitForBatchedUpdates();
            const localSearchResults = {
                ...searchResults.data,
                [`report_${reportID3}`]: {...searchResults.data[`report_${reportID3}`], transactionCount: 1},
            };
            const reportActions = SearchUIUtils.getActions(localSearchResults, {}, `report_${reportID3}`, CONST.SEARCH.SEARCH_KEYS.EXPENSES, '', adminAccountID, {}, {}, undefined);
            expect(reportActions).toContain(CONST.SEARCH.ACTION_TYPES.PAY);

            // When the actions are computed for its expense row
            const transactionActions = SearchUIUtils.getActions(
                localSearchResults,
                {},
                `transactions_${transactionID3}`,
                CONST.SEARCH.SEARCH_KEYS.EXPENSES,
                '',
                adminAccountID,
                {},
                {},
                undefined,
            );

            // Then Pay is a report level action, so the expense row only offers View
            expect(transactionActions).toStrictEqual([CONST.SEARCH.ACTION_TYPES.VIEW]);
        });

        test('Should keep `Pay` action for the expense of a single-line invoice the current user can pay', () => {
            // Given a submitted single-line invoice sent to the current user
            const invoiceReportID = 'invoice-report-pay';
            const invoiceChatReportID = 'invoice-chat-pay';
            const invoiceTransactionID = 'invoice-transaction-pay';
            const localSearchResults = {
                ...searchResults.data,
                [`report_${invoiceReportID}`]: {
                    ...searchResults.data[`report_${reportID3}`],
                    reportID: invoiceReportID,
                    chatReportID: invoiceChatReportID,
                    policyID: 'invoice-sender-policy',
                    type: CONST.REPORT.TYPE.INVOICE,
                    stateNum: CONST.REPORT.STATE_NUM.SUBMITTED,
                    statusNum: CONST.REPORT.STATUS_NUM.SUBMITTED,
                    transactionCount: 1,
                },
                [`report_${invoiceChatReportID}`]: {
                    ...searchResults.data[`report_${reportID4}`],
                    reportID: invoiceChatReportID,
                    chatType: CONST.REPORT.CHAT_TYPE.INVOICE,
                    invoiceReceiver: {type: CONST.REPORT.INVOICE_RECEIVER_TYPE.INDIVIDUAL, accountID: adminAccountID},
                },
                [`transactions_${invoiceTransactionID}`]: {
                    ...searchResults.data[`transactions_${transactionID3}`],
                    transactionID: invoiceTransactionID,
                    reportID: invoiceReportID,
                },
            };

            // When the actions are computed for its invoice row
            const action = SearchUIUtils.getActions(
                localSearchResults,
                {},
                `transactions_${invoiceTransactionID}`,
                CONST.SEARCH.SEARCH_KEYS.EXPENSES,
                '',
                adminAccountID,
                {},
                {},
                undefined,
            ).at(0);

            // Then invoice rows still offer Pay since only expense rows drop report level actions
            expect(action).toStrictEqual(CONST.SEARCH.ACTION_TYPES.PAY);
        });

        test('Should show `View` and no Pay capability on the Expenses tab for a non-reimbursable single-expense report', async () => {
            // Given report3 is ready to be paid and holds a single non-reimbursable expense
            await Onyx.merge(ONYXKEYS.SESSION, {accountID: adminAccountID});
            const localSearchResults = {
                ...searchResults.data,
                [`report_${reportID3}`]: {...searchResults.data[`report_${reportID3}`], transactionCount: 1},
                [`transactions_${transactionID3}`]: {...searchResults.data[`transactions_${transactionID3}`], reimbursable: false},
            };

            // When the Expenses tab sections are built
            const [sections] = SearchUIUtils.getSections({
                dateFnsLocale: undefined,
                type: CONST.SEARCH.DATA_TYPES.EXPENSE,
                data: localSearchResults,
                currentAccountID: adminAccountID,
                currentUserEmail: adminEmail,
                translate: translateLocal,
                formatPhoneNumber,
                bankAccountList: {},
                approvalRulesByPolicyID: undefined,
                conciergeReportID: undefined,
                convertToDisplayString,
                reportAttributes: undefined,
            });
            const transaction = sections.filter(SearchUIUtils.isTransactionListItemType).find((item) => item.transactionID === transactionID3);

            // Then the row shows View like the Reports tab, instead of a Pay button that does nothing
            expect(transaction?.action).toStrictEqual(CONST.SEARCH.ACTION_TYPES.VIEW);
            expect(transaction?.canPay).toBe(false);
        });

        test('Should return `Submit` action for open expense report on Submit workspace when default submit-to is the owner', () => {
            const submitPolicyID = 'submitPolicy1';
            const submitReportID = '6520936998330986';
            const localSearchResults = {
                ...searchResults.data,
                [`policy_${submitPolicyID}`]: {
                    ...policy,
                    id: submitPolicyID,
                    type: CONST.POLICY.TYPE.SUBMIT,
                    approvalMode: CONST.POLICY.APPROVAL_MODE.BASIC,
                    employeeList: {
                        [adminEmail]: {
                            email: adminEmail,
                            submitsTo: adminEmail,
                        },
                    },
                },
                [`report_${submitReportID}`]: {
                    ...report1,
                    reportID: submitReportID,
                    policyID: submitPolicyID,
                    ownerAccountID: adminAccountID,
                    managerID: adminAccountID,
                },
                [`transactions_${transactionID}`]: {
                    ...searchResults.data[`transactions_${transactionID}`],
                    reportID: submitReportID,
                },
            };

            const action = SearchUIUtils.getActions(localSearchResults, {}, `report_${submitReportID}`, CONST.SEARCH.SEARCH_KEYS.EXPENSES, adminEmail, adminAccountID, {}, {}, undefined).at(
                0,
            );
            expect(action).toStrictEqual(CONST.SEARCH.ACTION_TYPES.SUBMIT);
        });

        describe('approval rules scan for `Submit`', () => {
            /** A rules collection that counts how many times the approval rule scan enumerates it. */
            function createScanCountingRules() {
                const scan = {count: 0};
                const scanCountingRules = new Proxy<NonNullable<OnyxCollection<OnyxTypes.Rule>>>(
                    {},
                    {
                        ownKeys: (target) => {
                            scan.count++;
                            return Reflect.ownKeys(target);
                        },
                    },
                );
                return {scanCountingRules, scan};
            }

            test('Should return `Submit` without scanning the approval rules when the workspace allows self approval', () => {
                // Given a submittable report on a workspace that allows self approval
                const {scanCountingRules, scan} = createScanCountingRules();
                const approvalRulesByPolicyID: OnyxTypes.ApprovalRulesByPolicyIDDerivedValue = {[policyID]: scanCountingRules};

                // When the Search actions are computed for the report
                const actions = SearchUIUtils.getActions(
                    searchResults.data,
                    {},
                    `report_${reportID}`,
                    CONST.SEARCH.SEARCH_KEYS.EXPENSES,
                    adminEmail,
                    adminAccountID,
                    {},
                    {},
                    approvalRulesByPolicyID,
                );

                // Then Submit is offered, and the approval rules are never scanned, because only a workspace that prevents
                // self approval needs to know whether the owner submits to themselves
                expect(actions).toContain(CONST.SEARCH.ACTION_TYPES.SUBMIT);
                expect(scan.count).toBe(0);
            });

            test('Should still scan the approval rules for `Submit` when the workspace prevents self approval', () => {
                // Given the same report on a workspace that prevents self approval, where the owner submits to another member
                const localSearchResults = {
                    ...searchResults.data,
                    [`policy_${policyID}`]: {...policy, preventSelfApproval: true},
                };
                const {scanCountingRules, scan} = createScanCountingRules();
                const approvalRulesByPolicyID: OnyxTypes.ApprovalRulesByPolicyIDDerivedValue = {[policyID]: scanCountingRules};

                // When the Search actions are computed for the report
                const actions = SearchUIUtils.getActions(
                    localSearchResults,
                    {},
                    `report_${reportID}`,
                    CONST.SEARCH.SEARCH_KEYS.EXPENSES,
                    adminEmail,
                    adminAccountID,
                    {},
                    {},
                    approvalRulesByPolicyID,
                );

                // Then the rules are scanned to find who the owner submits to, and Submit is offered because it isn't the owner
                expect(scan.count).toBeGreaterThan(0);
                expect(actions).toContain(CONST.SEARCH.ACTION_TYPES.SUBMIT);
            });
        });

        test.each([
            ['open', CONST.REPORT.STATE_NUM.OPEN, CONST.REPORT.STATUS_NUM.OPEN],
            ['processing', CONST.REPORT.STATE_NUM.SUBMITTED, CONST.REPORT.STATUS_NUM.SUBMITTED],
        ])(
            'Should offer neither `Approve` nor `Submit` when the report is %s on a Control workspace that prevents self approval when the owner submits to themselves',
            (_, stateNum, statusNum) => {
                // Given a Control workspace that prevents self approval, where the owner's submit-to route is the owner
                const controlPolicyID = 'controlSelfApprovalPolicy';
                const controlReportID = '6520936998330987';
                const localSearchResults = {
                    ...searchResults.data,
                    [`policy_${controlPolicyID}`]: {
                        ...policy,
                        id: controlPolicyID,
                        type: CONST.POLICY.TYPE.CORPORATE,
                        approvalMode: CONST.POLICY.APPROVAL_MODE.ADVANCED,
                        preventSelfApproval: true,
                        employeeList: {
                            [adminEmail]: {
                                email: adminEmail,
                                role: CONST.POLICY.ROLE.ADMIN,
                                submitsTo: adminEmail,
                            },
                        },
                    },
                    [`report_${controlReportID}`]: {
                        ...report1,
                        reportID: controlReportID,
                        policyID: controlPolicyID,
                        ownerAccountID: adminAccountID,
                        managerID: adminAccountID,
                        stateNum,
                        statusNum,
                    },
                    [`transactions_${transactionID}`]: {
                        ...searchResults.data[`transactions_${transactionID}`],
                        reportID: controlReportID,
                    },
                };

                // When the owner views the report's actions
                const actions = SearchUIUtils.getActions(
                    localSearchResults,
                    {},
                    `report_${controlReportID}`,
                    CONST.SEARCH.SEARCH_KEYS.EXPENSES,
                    adminEmail,
                    adminAccountID,
                    {},
                    {},
                    undefined,
                );

                // Then the owner can't approve or submit to themselves, since the workspace forbids self approval
                expect(actions).not.toContain(CONST.SEARCH.ACTION_TYPES.APPROVE);
                expect(actions).not.toContain(CONST.SEARCH.ACTION_TYPES.SUBMIT);
            },
        );

        test.each([
            ['prevents', true, false],
            ['allows', false, true],
        ])(
            'Should decide `Approve` by the report approver, not the submit-to route, when the workspace %s self approval and the report was handed back to its owner',
            (_, preventSelfApproval, shouldOfferApprove) => {
                // Given a Control workspace where the owner's submit-to route points at another member, but a workflow edit
                // made the backend hand the submitted report back to its owner, so the owner is now its approver
                const controlPolicyID = 'controlHandedBackToOwnerPolicy';
                const controlReportID = '6520936998330990';
                const localSearchResults = {
                    ...searchResults.data,
                    [`policy_${controlPolicyID}`]: {
                        ...policy,
                        id: controlPolicyID,
                        type: CONST.POLICY.TYPE.CORPORATE,
                        approvalMode: CONST.POLICY.APPROVAL_MODE.ADVANCED,
                        preventSelfApproval,
                        employeeList: {
                            [adminEmail]: {
                                email: adminEmail,
                                role: CONST.POLICY.ROLE.ADMIN,
                                submitsTo: submitterEmail,
                            },
                            [submitterEmail]: {
                                email: submitterEmail,
                                role: CONST.POLICY.ROLE.USER,
                                submitsTo: adminEmail,
                            },
                        },
                    },
                    [`report_${controlReportID}`]: {
                        ...report1,
                        reportID: controlReportID,
                        policyID: controlPolicyID,
                        ownerAccountID: adminAccountID,
                        managerID: adminAccountID,
                        stateNum: CONST.REPORT.STATE_NUM.SUBMITTED,
                        statusNum: CONST.REPORT.STATUS_NUM.SUBMITTED,
                    },
                    [`transactions_${transactionID}`]: {
                        ...searchResults.data[`transactions_${transactionID}`],
                        reportID: controlReportID,
                    },
                };

                // When the owner, who is now the report's approver, views the row's actions
                const actions = SearchUIUtils.getActions(
                    localSearchResults,
                    {},
                    `report_${controlReportID}`,
                    CONST.SEARCH.SEARCH_KEYS.EXPENSES,
                    adminEmail,
                    adminAccountID,
                    {},
                    {},
                    undefined,
                );

                // Then Approve matches the report header: hidden when the workspace forbids self approval, since the backend
                // rejects it with CantSelfApprove, and still offered when self approval is allowed
                expect(actions.includes(CONST.SEARCH.ACTION_TYPES.APPROVE)).toBe(shouldOfferApprove);
            },
        );

        test('Should return `Approve` for the report approver when the submitter is not the approver, even if the submitter routes reports to themselves', () => {
            // Given a Control workspace that prevents self approval, where the submitter's submit-to route is the submitter,
            // but the submitted report is with another member as its approver
            const controlPolicyID = 'controlOwnerRoutesToSelfPolicy';
            const controlReportID = '6520936998330991';
            const localSearchResults = {
                ...searchResults.data,
                [`policy_${controlPolicyID}`]: {
                    ...policy,
                    id: controlPolicyID,
                    type: CONST.POLICY.TYPE.CORPORATE,
                    approvalMode: CONST.POLICY.APPROVAL_MODE.ADVANCED,
                    preventSelfApproval: true,
                    employeeList: {
                        [adminEmail]: {
                            email: adminEmail,
                            role: CONST.POLICY.ROLE.ADMIN,
                            submitsTo: adminEmail,
                        },
                        [submitterEmail]: {
                            email: submitterEmail,
                            role: CONST.POLICY.ROLE.USER,
                            submitsTo: submitterEmail,
                        },
                    },
                },
                [`report_${controlReportID}`]: {
                    ...report1,
                    reportID: controlReportID,
                    policyID: controlPolicyID,
                    ownerAccountID: submitterAccountID,
                    managerID: adminAccountID,
                    stateNum: CONST.REPORT.STATE_NUM.SUBMITTED,
                    statusNum: CONST.REPORT.STATUS_NUM.SUBMITTED,
                },
                [`transactions_${transactionID}`]: {
                    ...searchResults.data[`transactions_${transactionID}`],
                    reportID: controlReportID,
                },
            };

            // When the approver, who did not submit the report, views the row's actions
            const actions = SearchUIUtils.getActions(localSearchResults, {}, `report_${controlReportID}`, CONST.SEARCH.SEARCH_KEYS.EXPENSES, adminEmail, adminAccountID, {}, {}, undefined);

            // Then Approve is offered, since approving someone else's report is not self approval
            expect(actions).toContain(CONST.SEARCH.ACTION_TYPES.APPROVE);
        });

        test('Should not return `Submit` action for a viewer who is not the owner on a Submit workspace that prevents self approval when the owner submits to themselves', () => {
            // Given a Submit workspace that prevents self approval, whose default approver is the submitter, so the submitter's
            // report routes back to the submitter
            const submitPolicyID = 'submitSelfApprovalPolicy';
            const submitReportID = '6520936998330988';
            const localSearchResults = {
                ...searchResults.data,
                [`policy_${submitPolicyID}`]: {
                    ...policy,
                    id: submitPolicyID,
                    type: CONST.POLICY.TYPE.SUBMIT,
                    approvalMode: CONST.POLICY.APPROVAL_MODE.BASIC,
                    approver: submitterEmail,
                    preventSelfApproval: true,
                    employeeList: {
                        [submitterEmail]: {
                            email: submitterEmail,
                            role: CONST.POLICY.ROLE.USER,
                            submitsTo: submitterEmail,
                        },
                    },
                },
                [`report_${submitReportID}`]: {
                    ...report1,
                    reportID: submitReportID,
                    policyID: submitPolicyID,
                    ownerAccountID: submitterAccountID,
                    managerID: submitterAccountID,
                },
                [`transactions_${transactionID}`]: {
                    ...searchResults.data[`transactions_${transactionID}`],
                    reportID: submitReportID,
                },
            };

            // When an admin who doesn't own the report views its actions
            const actions = SearchUIUtils.getActions(localSearchResults, {}, `report_${submitReportID}`, CONST.SEARCH.SEARCH_KEYS.EXPENSES, adminEmail, adminAccountID, {}, {}, undefined);

            // Then Submit is not offered, since submitting on the owner's behalf would send the report to the owner to approve
            expect(actions).not.toContain(CONST.SEARCH.ACTION_TYPES.SUBMIT);
        });

        test('Should return `Approve` for the report approver on a Submit workspace that prevents self approval, even when the owner submits to themselves', () => {
            // Given a Submit workspace that prevents self approval, whose default approver is the submitter, so the submitter's
            // submit-to route is the submitter, but the submitted report is with an admin who doesn't own it as its approver
            const submitPolicyID = 'submitOwnerRoutesToSelfPolicy';
            const submitReportID = '6520936998330992';
            const localSearchResults = {
                ...searchResults.data,
                [`policy_${submitPolicyID}`]: {
                    ...policy,
                    id: submitPolicyID,
                    type: CONST.POLICY.TYPE.SUBMIT,
                    approvalMode: CONST.POLICY.APPROVAL_MODE.BASIC,
                    approver: submitterEmail,
                    preventSelfApproval: true,
                    employeeList: {
                        [submitterEmail]: {
                            email: submitterEmail,
                            role: CONST.POLICY.ROLE.USER,
                            submitsTo: submitterEmail,
                        },
                    },
                },
                [`report_${submitReportID}`]: {
                    ...report1,
                    reportID: submitReportID,
                    policyID: submitPolicyID,
                    ownerAccountID: submitterAccountID,
                    managerID: adminAccountID,
                    stateNum: CONST.REPORT.STATE_NUM.SUBMITTED,
                    statusNum: CONST.REPORT.STATUS_NUM.SUBMITTED,
                },
                [`transactions_${transactionID}`]: {
                    ...searchResults.data[`transactions_${transactionID}`],
                    reportID: submitReportID,
                },
            };

            // When the approver, who did not submit the report, views the row's actions
            const actions = SearchUIUtils.getActions(localSearchResults, {}, `report_${submitReportID}`, CONST.SEARCH.SEARCH_KEYS.EXPENSES, adminEmail, adminAccountID, {}, {}, undefined);

            // Then the row offers the same actions as the report header: Approve, since approving someone else's report is not
            // self approval, and Change approver
            expect(actions).toEqual([CONST.SEARCH.ACTION_TYPES.APPROVE, CONST.SEARCH.ACTION_TYPES.CHANGE_APPROVER]);
        });

        test('Should return `View` action for transaction on policy with delayed submission and with violations when current user is submitter and the expense was submitted', async () => {
            await Onyx.merge(ONYXKEYS.SESSION, {accountID: submitterAccountID});
            const localSearchResults = {
                ...searchResults.data,
                [`policy_${policyID}`]: {
                    ...searchResults.data[`policy_${policyID}`],
                    role: CONST.POLICY.ROLE.USER,
                },
                [`report_${reportID2}`]: {
                    ...searchResults.data[`report_${reportID2}`],
                    accountID: submitterAccountID,
                    ownerAccountID: submitterAccountID,
                },
                [`transactions_${transactionID2}`]: {
                    ...searchResults.data[`transactions_${transactionID2}`],
                    accountID: submitterAccountID,
                    managerID: adminAccountID,
                },
            };
            expect(
                SearchUIUtils.getActions(localSearchResults, allViolations, `report_${reportID2}`, CONST.SEARCH.SEARCH_KEYS.EXPENSES, '', submitterAccountID, {}, {}, undefined).at(0),
            ).toStrictEqual(CONST.SEARCH.ACTION_TYPES.VIEW);
            expect(
                SearchUIUtils.getActions(
                    localSearchResults,
                    allViolations,
                    `transactions_${transactionID2}`,
                    CONST.SEARCH.SEARCH_KEYS.EXPENSES,
                    '',
                    submitterAccountID,
                    {},
                    {},
                    undefined,
                ).at(0),
            ).toStrictEqual(CONST.SEARCH.ACTION_TYPES.VIEW);
        });

        test('Should return `Paid` action for a manually settled report', () => {
            const paidReportID = 'report_paid';
            const localSearchResults = {
                ...searchResults.data,
                [paidReportID]: {
                    ...searchResults.data[`report_${reportID}`],
                    reportID: paidReportID,
                    stateNum: CONST.REPORT.STATE_NUM.APPROVED,
                    statusNum: CONST.REPORT.STATUS_NUM.REIMBURSED,
                },
                [`reportNameValuePairs_${paidReportID}`]: {
                    manualReimbursed: '2024-01-01',
                },
            };

            const action = SearchUIUtils.getActions(localSearchResults, {}, paidReportID, CONST.SEARCH.SEARCH_KEYS.EXPENSES, '', submitterAccountID, {}, {}, undefined).at(0);
            expect(action).toStrictEqual(CONST.SEARCH.ACTION_TYPES.PAID);
        });

        test('Should return `Paid` action for a settled report on an auto-reimbursement policy', () => {
            const paidReportID = 'report_paid_auto';
            const policyIDAuto = 'policy_auto';

            const localSearchResults = {
                ...searchResults.data,
                [`policy_${policyIDAuto}`]: {
                    ...searchResults.data[`policy_${policyID}`],
                    id: policyIDAuto,
                    reimbursementChoice: CONST.POLICY.REIMBURSEMENT_CHOICES.REIMBURSEMENT_YES,
                },
                [paidReportID]: {
                    ...searchResults.data[`report_${reportID}`],
                    reportID: paidReportID,
                    policyID: policyIDAuto,
                    stateNum: CONST.REPORT.STATE_NUM.APPROVED,
                    statusNum: CONST.REPORT.STATUS_NUM.REIMBURSED,
                },
            };

            const action = SearchUIUtils.getActions(localSearchResults, {}, paidReportID, CONST.SEARCH.SEARCH_KEYS.EXPENSES, '', submitterAccountID, {}, {}, undefined).at(0);
            expect(action).toStrictEqual(CONST.SEARCH.ACTION_TYPES.PAID);
        });

        test('Should return `Pay` action for a closed IOU report with an outstanding balance', () => {
            const closedReportID = 'report_closed_with_balance';
            const localSearchResults = {
                ...searchResults.data,
                [`report_${closedReportID}`]: {
                    ...searchResults.data[`report_${reportID3}`],
                    reportID: closedReportID,
                    stateNum: CONST.REPORT.STATE_NUM.APPROVED,
                    statusNum: CONST.REPORT.STATUS_NUM.CLOSED,
                },
            };

            const action = SearchUIUtils.getActions(localSearchResults, {}, `report_${closedReportID}`, CONST.SEARCH.SEARCH_KEYS.EXPENSES, '', submitterAccountID, {}, {}, undefined).at(0);

            expect(action).toStrictEqual(CONST.SEARCH.ACTION_TYPES.PAY);
        });

        test('Should return `Done` action for a closed report with a zero balance', () => {
            const closedReportID = 'report_closed';
            const localSearchResults = {
                ...searchResults.data,
                [`report_${closedReportID}`]: {
                    ...searchResults.data[`report_${reportID}`],
                    reportID: closedReportID,
                    stateNum: CONST.REPORT.STATE_NUM.APPROVED,
                    statusNum: CONST.REPORT.STATUS_NUM.CLOSED,
                    total: 0,
                },
            };

            const action = SearchUIUtils.getActions(localSearchResults, {}, `report_${closedReportID}`, CONST.SEARCH.SEARCH_KEYS.EXPENSES, '', submitterAccountID, {}, {}, undefined).at(0);

            expect(action).toStrictEqual(CONST.SEARCH.ACTION_TYPES.DONE);
        });

        test('Should return `View` action for non-money request reports', () => {
            const action = SearchUIUtils.getActions(searchResults.data, {}, `report_${reportID4}`, CONST.SEARCH.SEARCH_KEYS.EXPENSES, '', submitterAccountID, {}, {}, undefined).at(0);
            expect(action).toStrictEqual(CONST.SEARCH.ACTION_TYPES.VIEW);
        });

        test('Should return `View` action for an orphaned transaction', () => {
            const orphanedTransactionID = 'transaction_orphaned';
            const localSearchResults = {
                ...searchResults.data,
                [`transactions_${orphanedTransactionID}`]: {
                    ...searchResults.data[`transactions_${transactionID}`],
                    transactionID: orphanedTransactionID,
                    reportID: 'non_existent_report',
                },
            };
            const action = SearchUIUtils.getActions(
                localSearchResults,
                {},
                `transactions_${orphanedTransactionID}`,
                CONST.SEARCH.SEARCH_KEYS.EXPENSES,
                '',
                submitterAccountID,
                {},
                {},
                undefined,
            ).at(0);
            expect(action).toStrictEqual(CONST.SEARCH.ACTION_TYPES.VIEW);
        });
        test('Should return `View` action for a transaction in a multi-transaction report', () => {
            const multiTransactionReportID = 'report_multi';
            const multiTransactionID = 'transaction_multi';
            const localSearchResults = {
                ...searchResults.data,
                [`report_${multiTransactionReportID}`]: {
                    ...searchResults.data[`report_${reportID}`],
                    transactionCount: 2,
                },
                [`transactions_${multiTransactionID}`]: {
                    ...searchResults.data[`transactions_${transactionID}`],
                    transactionID: multiTransactionID,
                    reportID: multiTransactionReportID,
                },
            };
            const action = SearchUIUtils.getActions(
                localSearchResults,
                {},
                `transactions_${multiTransactionID}`,
                CONST.SEARCH.SEARCH_KEYS.EXPENSES,
                '',
                submitterAccountID,
                {},
                {},
                undefined,
            ).at(0);
            expect(action).toStrictEqual(CONST.SEARCH.ACTION_TYPES.VIEW);
        });
        test('Should return `Pay` action for an IOU report ready to be paid', async () => {
            Onyx.merge(ONYXKEYS.SESSION, {accountID: adminAccountID});
            await waitForBatchedUpdates();
            const iouReportKey = `report_${reportID3}`;
            const action = SearchUIUtils.getActions(searchResults.data, {}, iouReportKey, CONST.SEARCH.SEARCH_KEYS.EXPENSES, '', adminAccountID, {}, {}, undefined).at(0);
            expect(action).toEqual(CONST.SEARCH.ACTION_TYPES.PAY);
        });

        test('Should return EXPORT_TO_ACCOUNTING action when report is approved and policy has verified accounting integration', () => {
            const exportReportID = 'report_export';
            const localSearchResults = createMock<OnyxTypes.SearchResults['data']>({
                ...searchResults.data,
                [`policy_${policyID}`]: {
                    ...searchResults.data[`policy_${policyID}`],
                    role: CONST.POLICY.ROLE.ADMIN,
                    exporter: adminEmail,
                    connections: createMock<Connections>({
                        [CONST.POLICY.CONNECTIONS.NAME.NETSUITE]: {
                            verified: true,
                            lastSync: {
                                errorDate: '',
                                errorMessage: '',
                                isAuthenticationError: false,
                                isConnected: true,
                                isSuccessful: true,
                                source: 'NEWEXPENSIFY',
                                successfulDate: '',
                            },
                        },
                    }),
                },
                [`report_${exportReportID}`]: {
                    ...searchResults.data[`report_${reportID2}`],
                    reportID: exportReportID,
                    stateNum: CONST.REPORT.STATE_NUM.APPROVED,
                    statusNum: CONST.REPORT.STATUS_NUM.APPROVED,
                },
            });

            const actions = SearchUIUtils.getActions(localSearchResults, {}, `report_${exportReportID}`, CONST.SEARCH.SEARCH_KEYS.EXPENSES, adminEmail, adminAccountID, {}, {}, undefined);

            expect(actions).toContain(CONST.SEARCH.ACTION_TYPES.EXPORT_TO_ACCOUNTING);
        });

        test('Should return `Submit` action when report has DEW_SUBMIT_FAILED action and is still OPEN', async () => {
            const dewReportID = '999';
            const dewTransactionID = '9999';
            const dewReportActionID = '99999';

            const localSearchResults = {
                ...searchResults.data,
                [`policy_${policyID}`]: {
                    ...searchResults.data[`policy_${policyID}`],
                    role: CONST.POLICY.ROLE.USER,
                },
                [`report_${dewReportID}`]: {
                    ...searchResults.data[`report_${reportID}`],
                    reportID: dewReportID,
                    statusNum: CONST.REPORT.STATUS_NUM.OPEN,
                    stateNum: CONST.REPORT.STATE_NUM.OPEN,
                    type: CONST.REPORT.TYPE.EXPENSE,
                },
                [`transactions_${dewTransactionID}`]: {
                    ...searchResults.data[`transactions_${transactionID}`],
                    transactionID: dewTransactionID,
                    reportID: dewReportID,
                },
            };

            const dewReportActions: OnyxTypes.ReportAction[] = [
                {
                    reportActionID: dewReportActionID,
                    actionName: CONST.REPORT.ACTIONS.TYPE.DEW_SUBMIT_FAILED,
                    reportID: dewReportID,
                    created: '2025-01-01 00:00:00',
                    originalMessage: {
                        message: 'DEW submit failed',
                    },
                },
            ];

            const action = SearchUIUtils.getActions(
                localSearchResults,
                {},
                `report_${dewReportID}`,
                CONST.SEARCH.SEARCH_KEYS.EXPENSES,
                '',
                adminAccountID,
                {},
                {},
                undefined,
                dewReportActions,
            ).at(0);
            expect(action).toStrictEqual(CONST.SEARCH.ACTION_TYPES.SUBMIT);
        });

        test('Should NOT return `View` action when report has DEW_SUBMIT_FAILED action but is not OPEN', async () => {
            const dewReportID = '888';
            const dewTransactionID = '8888';
            const dewReportActionID = '88888';

            const localSearchResults = {
                ...searchResults.data,
                [`report_${dewReportID}`]: {
                    ...searchResults.data[`report_${reportID}`],
                    reportID: dewReportID,
                    statusNum: CONST.REPORT.STATUS_NUM.SUBMITTED,
                    stateNum: CONST.REPORT.STATE_NUM.SUBMITTED,
                    type: CONST.REPORT.TYPE.EXPENSE,
                },
                [`transactions_${dewTransactionID}`]: {
                    ...searchResults.data[`transactions_${transactionID}`],
                    transactionID: dewTransactionID,
                    reportID: dewReportID,
                },
            };

            const dewReportActions: OnyxTypes.ReportAction[] = [
                {
                    reportActionID: dewReportActionID,
                    actionName: CONST.REPORT.ACTIONS.TYPE.DEW_SUBMIT_FAILED,
                    reportID: dewReportID,
                    created: '2025-01-01 00:00:00',
                    originalMessage: {
                        message: 'DEW submit failed',
                    },
                },
            ];

            const action = SearchUIUtils.getActions(
                localSearchResults,
                {},
                `report_${dewReportID}`,
                CONST.SEARCH.SEARCH_KEYS.EXPENSES,
                '',
                adminAccountID,
                {},
                {},
                undefined,
                dewReportActions,
            ).at(0);
            expect(action).not.toStrictEqual(CONST.SEARCH.ACTION_TYPES.VIEW);
        });

        test('Should NOT return `View` action when report has pending SUBMITTED action on non-DEW policy', async () => {
            const nonDewReportID = '666';
            const nonDewTransactionID = '6666';
            const nonDewReportActionID = '66666';

            const localSearchResults = {
                ...searchResults.data,
                [`report_${nonDewReportID}`]: {
                    ...searchResults.data[`report_${reportID}`],
                    reportID: nonDewReportID,
                    statusNum: CONST.REPORT.STATUS_NUM.OPEN,
                    stateNum: CONST.REPORT.STATE_NUM.OPEN,
                    type: CONST.REPORT.TYPE.EXPENSE,
                },
                [`transactions_${nonDewTransactionID}`]: {
                    ...searchResults.data[`transactions_${transactionID}`],
                    transactionID: nonDewTransactionID,
                    reportID: nonDewReportID,
                },
            };

            const nonDewReportActions: OnyxTypes.ReportAction[] = [
                {
                    reportActionID: nonDewReportActionID,
                    actionName: CONST.REPORT.ACTIONS.TYPE.SUBMITTED,
                    reportID: nonDewReportID,
                    created: '2025-01-01 00:00:00',
                    pendingAction: CONST.RED_BRICK_ROAD_PENDING_ACTION.ADD,
                    originalMessage: {
                        amount: 10000,
                        currency: 'USD',
                    },
                },
            ];

            const action = SearchUIUtils.getActions(
                localSearchResults,
                {},
                `report_${nonDewReportID}`,
                CONST.SEARCH.SEARCH_KEYS.EXPENSES,
                '',
                adminAccountID,
                {},
                {},
                undefined,
                nonDewReportActions,
            ).at(0);
            expect(action).not.toStrictEqual(CONST.SEARCH.ACTION_TYPES.VIEW);
        });

        test('Should show `View` as primary action instead of `Submit` when the current user is not the report owner (transaction view)', async () => {
            await Onyx.merge(ONYXKEYS.SESSION, {accountID: submitterAccountID});
            // report1 has ownerAccountID: adminAccountID, so submitterAccountID is not the owner
            const [sections] = SearchUIUtils.getSections({
                dateFnsLocale: undefined,
                type: CONST.SEARCH.DATA_TYPES.EXPENSE,
                data: searchResults.data,
                currentAccountID: submitterAccountID,
                currentUserEmail: submitterEmail,
                translate: translateLocal,
                formatPhoneNumber,
                bankAccountList: {},
                approvalRulesByPolicyID: undefined,
                conciergeReportID: undefined,
                convertToDisplayString,
                reportAttributes: undefined,
            });
            const transaction = sections.filter(SearchUIUtils.isTransactionListItemType).find((item) => item.transactionID === transactionID);
            expect(transaction?.action).toStrictEqual(CONST.SEARCH.ACTION_TYPES.VIEW);
        });

        test('Should show `View` as primary action instead of `Submit` when the current user is not the report owner (report view)', async () => {
            await Onyx.merge(ONYXKEYS.SESSION, {accountID: submitterAccountID});
            const [sections] = SearchUIUtils.getSections({
                dateFnsLocale: undefined,
                type: CONST.SEARCH.DATA_TYPES.EXPENSE_REPORT,
                data: searchResults.data,
                currentAccountID: submitterAccountID,
                currentUserEmail: submitterEmail,
                translate: translateLocal,
                formatPhoneNumber,
                bankAccountList: {},
                approvalRulesByPolicyID: undefined,
                conciergeReportID: undefined,
                convertToDisplayString,
                reportAttributes: undefined,
            });
            const reportSection = sections.filter(SearchUIUtils.isTransactionReportGroupListItemType).find((item) => item.reportID === reportID);
            expect(reportSection?.action).toStrictEqual(CONST.SEARCH.ACTION_TYPES.VIEW);
        });

        test('Should still show `Submit` as primary action when the current user IS the report owner', async () => {
            await Onyx.merge(ONYXKEYS.SESSION, {accountID: adminAccountID});
            // report1 has ownerAccountID: adminAccountID, so adminAccountID is the owner
            const [sections] = SearchUIUtils.getSections({
                dateFnsLocale: undefined,
                type: CONST.SEARCH.DATA_TYPES.EXPENSE_REPORT,
                data: searchResults.data,
                currentAccountID: adminAccountID,
                currentUserEmail: adminEmail,
                translate: translateLocal,
                formatPhoneNumber,
                bankAccountList: {},
                approvalRulesByPolicyID: undefined,
                conciergeReportID: undefined,
                convertToDisplayString,
                reportAttributes: undefined,
            });
            const reportSection = sections.filter(SearchUIUtils.isTransactionReportGroupListItemType).find((item) => item.reportID === reportID);
            expect(reportSection?.action).toStrictEqual(CONST.SEARCH.ACTION_TYPES.SUBMIT);
        });
    });

    describe('Test getSections', () => {
        it('should return getReportActionsSections result when type is CHAT', () => {
            const [filteredReportActions, allReportActionsLength] = SearchUIUtils.getSections({
                dateFnsLocale: undefined,
                type: CONST.SEARCH.DATA_TYPES.CHAT,
                data: searchResults.data,
                currentAccountID: 2074551,
                currentUserEmail: '',
                translate: translateLocal,
                formatPhoneNumber,
                bankAccountList: {},
                approvalRulesByPolicyID: undefined,
                conciergeReportID: undefined,
                convertToDisplayString,
                reportAttributes: {},
            });
            expect(filteredReportActions).toStrictEqual(reportActionListItems);
            expect(allReportActionsLength).toBe(6);
        });

        it('should not check the visibility of created and closed actions, which chat search never lists', () => {
            // Given a chat in the search results whose actions are a created action and a closed action, which the action type checks already leave out
            const chatReportID = 'createdAndClosedReportID';
            const createdAction = {
                actionName: CONST.REPORT.ACTIONS.TYPE.CREATED,
                reportActionID: 'createdActionID',
                reportID: chatReportID,
                created: '2025-01-01 00:00:00',
                message: [{type: 'TEXT', style: 'normal', text: 'created'}],
                originalMessage: {},
            } as OnyxTypes.ReportAction;
            const closedAction = {
                actionName: CONST.REPORT.ACTIONS.TYPE.CLOSED,
                reportActionID: 'closedActionID',
                reportID: chatReportID,
                created: '2025-01-01 00:00:01',
                message: [{type: 'TEXT', style: 'normal', text: 'closed'}],
                originalMessage: {},
            } as OnyxTypes.ReportAction;
            const data: OnyxTypes.SearchResults['data'] = {
                ...searchResults.data,
                [`${ONYXKEYS.COLLECTION.REPORT_ACTIONS}${chatReportID}`]: {
                    [createdAction.reportActionID]: createdAction,
                    [closedAction.reportActionID]: closedAction,
                },
            };
            const isReportActionVisibleSpy = jest.spyOn(ReportActionsUtils, 'isReportActionVisible');

            // When the CHAT sections are built, which checks every action in the search results
            const [sections] = SearchUIUtils.getSections({
                dateFnsLocale: undefined,
                type: CONST.SEARCH.DATA_TYPES.CHAT,
                data,
                currentAccountID: 2074551,
                currentUserEmail: '',
                translate: translateLocal,
                formatPhoneNumber,
                bankAccountList: {},
                approvalRulesByPolicyID: undefined,
                conciergeReportID: undefined,
                convertToDisplayString,
                reportAttributes: {},
            });

            // Then neither action is listed or reaches the visibility check, because the action type alone already leaves them out
            const checkedActionIDs = isReportActionVisibleSpy.mock.calls.map(([action]) => action?.reportActionID);
            const listedChatActions = sections.filter(SearchUIUtils.isReportActionListItemType).filter((item) => item.reportID === chatReportID);
            expect(listedChatActions).toStrictEqual([]);
            expect(checkedActionIDs).not.toContain(createdAction.reportActionID);
            expect(checkedActionIDs).not.toContain(closedAction.reportActionID);
            isReportActionVisibleSpy.mockRestore();
        });

        it('should list a whisper only for the account it is whispered to', () => {
            const whisperReportID = 'whisperReportID';
            const WHISPER_TARGET_ACCOUNT_ID = 959;
            const whisperAction: OnyxTypes.ReportAction = {
                actionName: CONST.REPORT.ACTIONS.TYPE.ADD_COMMENT,
                reportActionID: 'whisperActionID',
                reportID: whisperReportID,
                created: '2025-01-01 00:00:00',
                message: [{type: 'COMMENT', html: 'whisper', text: 'whisper', whisperedTo: [WHISPER_TARGET_ACCOUNT_ID]}],
            };

            // Given a chat in the search results whose only action is a comment whispered to one account
            const data: OnyxTypes.SearchResults['data'] = {
                ...searchResults.data,
                [`${ONYXKEYS.COLLECTION.REPORT_ACTIONS}${whisperReportID}`]: {
                    [whisperAction.reportActionID]: whisperAction,
                },
            };

            // When the CHAT sections are built for a given account
            const getListedWhisperIDsFor = (currentAccountID: number) => {
                const [sections] = SearchUIUtils.getSections({
                    dateFnsLocale: undefined,
                    type: CONST.SEARCH.DATA_TYPES.CHAT,
                    data,
                    currentAccountID,
                    currentUserEmail: '',
                    translate: translateLocal,
                    formatPhoneNumber,
                    bankAccountList: {},
                    approvalRulesByPolicyID: undefined,
                    conciergeReportID: undefined,
                    convertToDisplayString,
                    reportAttributes: {},
                });
                return sections
                    .filter(SearchUIUtils.isReportActionListItemType)
                    .filter((item) => item.reportID === whisperReportID)
                    .map((item) => item.reportActionID);
            };

            // Then the whisper's target sees the whisper
            expect(getListedWhisperIDsFor(WHISPER_TARGET_ACCOUNT_ID)).toStrictEqual([whisperAction.reportActionID]);

            // Then anyone else does not, because the whisper is targeted to someone else
            expect(getListedWhisperIDsFor(WHISPER_TARGET_ACCOUNT_ID + 1)).toStrictEqual([]);
        });

        it('should hide a MARKED_REIMBURSED action that has a sibling PAY action in the Search snapshot when the report is not loaded into Onyx', () => {
            // Given a CHAT search result whose report only exists in the snapshot, with a stale MARKED_REIMBURSED action and its sibling PAY action
            const snapshotReportID = 'snapshotOnlyReportID';
            const markedReimbursedAction = {
                actionName: CONST.REPORT.ACTIONS.TYPE.MARKED_REIMBURSED,
                reportActionID: 'markedReimbursedActionID',
                reportID: snapshotReportID,
                created: '2025-01-01 00:00:00',
                message: [{type: 'TEXT', style: 'normal', text: 'Marked as reimbursed'}],
                originalMessage: {},
            } as OnyxTypes.ReportAction;
            const payAction = {
                actionName: CONST.REPORT.ACTIONS.TYPE.IOU,
                reportActionID: 'payActionID',
                reportID: snapshotReportID,
                created: '2025-01-01 00:00:01',
                message: [{type: 'TEXT', style: 'normal', text: 'paid'}],
                originalMessage: {type: CONST.IOU.REPORT_ACTION_TYPE.PAY, IOUReportID: snapshotReportID, amount: 100, currency: CONST.CURRENCY.USD},
            } as OnyxTypes.ReportAction;
            const data: OnyxTypes.SearchResults['data'] = {
                ...searchResults.data,
                [`${ONYXKEYS.COLLECTION.REPORT_ACTIONS}${snapshotReportID}`]: {
                    [markedReimbursedAction.reportActionID]: markedReimbursedAction,
                    [payAction.reportActionID]: payAction,
                },
            };

            // When the CHAT sections are built from the snapshot
            const [sections] = SearchUIUtils.getSections({
                dateFnsLocale: undefined,
                type: CONST.SEARCH.DATA_TYPES.CHAT,
                data,
                currentAccountID: 2074551,
                currentUserEmail: '',
                translate: translateLocal,
                formatPhoneNumber,
                bankAccountList: {},
                approvalRulesByPolicyID: undefined,
                conciergeReportID: undefined,
                convertToDisplayString,
                reportAttributes: {},
            });

            // Then only the PAY action is listed, because the snapshot is used to find the sibling of the MARKED_REIMBURSED action
            const snapshotReportActionIDs = sections
                .filter(SearchUIUtils.isReportActionListItemType)
                .filter((item) => item.reportID === snapshotReportID)
                .map((item) => item.reportActionID);
            expect(snapshotReportActionIDs).toStrictEqual([payAction.reportActionID]);
        });

        it('should return getTransactionsSections result when groupBy is undefined', () => {
            expect(
                SearchUIUtils.getSections({
                    dateFnsLocale: undefined,
                    type: CONST.SEARCH.DATA_TYPES.EXPENSE,
                    data: searchResults.data,
                    currentAccountID: adminAccountID,
                    currentUserEmail: adminEmail,
                    translate: translateLocal,
                    formatPhoneNumber,
                    bankAccountList: {},
                    approvalRulesByPolicyID: undefined,
                    conciergeReportID: undefined,
                    convertToDisplayString,
                    reportAttributes: {},
                })[0],
            ).toEqual(transactionsListItems);
        });

        describe('bill actions in a chat search', () => {
            const billComment = {
                actionName: CONST.REPORT.ACTIONS.TYPE.ADD_COMMENT,
                reportActionID: 'billCommentActionID',
                reportID: reportID3,
                created: '2025-01-01 00:00:00',
                actorAccountID: adminAccountID,
                message: [{type: 'COMMENT', html: 'Bill comment', text: 'Bill comment'}],
                originalMessage: {html: 'Bill comment'},
            } as OnyxTypes.ReportAction;
            const billPreview = {
                actionName: CONST.REPORT.ACTIONS.TYPE.REPORT_PREVIEW,
                reportActionID: 'billPreviewActionID',
                reportID: reportID2,
                created: '2025-01-01 00:00:01',
                actorAccountID: adminAccountID,
                message: [{type: 'COMMENT', html: 'Bill preview', text: 'Bill preview'}],
                originalMessage: {linkedReportID: reportID3},
                childReportID: reportID3,
            } as OnyxTypes.ReportAction;

            const getChatSections = (reportType: string, isHiddenForBillReceiver?: boolean) =>
                SearchUIUtils.getSections({
                    dateFnsLocale: undefined,
                    type: CONST.SEARCH.DATA_TYPES.CHAT,
                    data: {
                        ...searchResults.data,
                        [`${ONYXKEYS.COLLECTION.REPORT}${reportID3}`]: {...searchResults.data[`${ONYXKEYS.COLLECTION.REPORT}${reportID3}`], type: reportType, isHiddenForBillReceiver},
                        [`${ONYXKEYS.COLLECTION.REPORT_ACTIONS}${reportID3}`]: {[billComment.reportActionID]: billComment},
                        [`${ONYXKEYS.COLLECTION.REPORT_ACTIONS}${reportID2}`]: {[billPreview.reportActionID]: billPreview},
                    },
                    currentAccountID: adminAccountID,
                    currentUserEmail: adminEmail,
                    translate: translateLocal,
                    formatPhoneNumber,
                    bankAccountList: {},
                    approvalRulesByPolicyID: undefined,
                    conciergeReportID: undefined,
                    convertToDisplayString,
                    reportAttributes: {},
                });

            it('should leave out comments on a bill and previews that link to a bill', () => {
                // Given a chat search whose snapshot holds a comment on a bill and a preview of the bill in another chat
                // When the chat sections are built
                const [sections] = getChatSections(CONST.REPORT.TYPE.BILL);

                // Then neither action is listed, because bills stay out of Search until Search supports paying bills
                const reportActionIDs = sections.filter(SearchUIUtils.isReportActionListItemType).map((item) => item.reportActionID);
                expect(reportActionIDs).not.toContain(billComment.reportActionID);
                expect(reportActionIDs).not.toContain(billPreview.reportActionID);
                expect(reportActionIDs.length).toBeGreaterThan(0);
            });

            it('should leave out comments on an invoice that the bill receiver pays through its bill, and previews that link to it', () => {
                // Given a chat search whose snapshot holds an invoice that Auth hides from the bill receiver, and that invoice isn't in Onyx
                // When the chat sections are built
                const [sections] = getChatSections(CONST.REPORT.TYPE.INVOICE, true);

                // Then neither the comment on the invoice nor its preview is listed, because the bill receiver sees only the bill
                const reportActionIDs = sections.filter(SearchUIUtils.isReportActionListItemType).map((item) => item.reportActionID);
                expect(reportActionIDs).not.toContain(billComment.reportActionID);
                expect(reportActionIDs).not.toContain(billPreview.reportActionID);
                expect(reportActionIDs.length).toBeGreaterThan(0);
            });

            it('should list comments on an invoice and its previews when the invoice is not hidden', () => {
                // Given a chat search whose snapshot holds an invoice that the user can see
                // When the chat sections are built
                const [sections] = getChatSections(CONST.REPORT.TYPE.INVOICE, false);

                // Then the comment on the invoice and its preview are listed
                const reportActionIDs = sections.filter(SearchUIUtils.isReportActionListItemType).map((item) => item.reportActionID);
                expect(reportActionIDs).toContain(billComment.reportActionID);
                expect(reportActionIDs).toContain(billPreview.reportActionID);
            });

            it('should still count the bill actions for paging', () => {
                // Given the same actions on an expense report, which Search lists
                const [, expenseReportCount] = getChatSections(CONST.REPORT.TYPE.EXPENSE);

                // When the report is a bill instead
                const [, billCount] = getChatSections(CONST.REPORT.TYPE.BILL);

                // Then the count stays the same, because paging compares it with the server offset, which counts every action
                expect(billCount).toBe(expenseReportCount);
            });
        });

        it('should include iouRequestType property for distance transactions', () => {
            const distanceTransactionID = 'distance_transaction_123';
            const testSearchResults = {
                ...searchResults,
                data: {
                    ...searchResults.data,
                    [`transactions_${distanceTransactionID}`]: {
                        ...searchResults.data[`transactions_${transactionID}`],
                        transactionID: distanceTransactionID,
                        iouRequestType: CONST.IOU.REQUEST_TYPE.DISTANCE,
                    },
                },
            };

            const result = getSectionsByType(
                SearchUIUtils.getSections({
                    dateFnsLocale: undefined,
                    type: CONST.SEARCH.DATA_TYPES.EXPENSE,
                    data: testSearchResults.data,
                    currentAccountID: 2074551,
                    currentUserEmail: '',
                    translate: translateLocal,
                    formatPhoneNumber,
                    bankAccountList: {},
                    approvalRulesByPolicyID: undefined,
                    conciergeReportID: undefined,
                    convertToDisplayString,
                    reportAttributes: {},
                }),
                SearchUIUtils.isTransactionListItemType,
            )[0];

            const distanceTransaction = result.find((item) => item.transactionID === distanceTransactionID);

            expect(distanceTransaction).toBeDefined();
            expect(distanceTransaction?.iouRequestType).toBe(CONST.IOU.REQUEST_TYPE.DISTANCE);

            const expectedPropertyCount = 64;
            expect(Object.keys(distanceTransaction ?? {}).length).toBe(expectedPropertyCount);
        });

        it('should include iouRequestType property for distance transactions in grouped results', () => {
            const distanceTransactionID = 'distance_transaction_grouped_123';
            const testSearchResults = {
                ...searchResults,
                data: {
                    ...searchResults.data,
                    [`transactions_${distanceTransactionID}`]: {
                        ...searchResults.data[`transactions_${transactionID}`],
                        transactionID: distanceTransactionID,
                        iouRequestType: CONST.IOU.REQUEST_TYPE.DISTANCE,
                    },
                },
            };

            const result = getSectionsByType(
                SearchUIUtils.getSections({
                    dateFnsLocale: undefined,
                    type: CONST.SEARCH.DATA_TYPES.EXPENSE_REPORT,
                    data: testSearchResults.data,
                    currentAccountID: 2074551,
                    currentUserEmail: '',
                    translate: translateLocal,
                    formatPhoneNumber,
                    bankAccountList: {},
                    approvalRulesByPolicyID: undefined,
                    conciergeReportID: undefined,
                    convertToDisplayString,
                    reportAttributes: {},
                }),
                SearchUIUtils.isTransactionGroupListItemType,
            )[0];

            const reportGroup = result.find((group) => group.transactions?.some((transaction) => transaction.transactionID === distanceTransactionID));

            const distanceTransaction = reportGroup?.transactions?.find((transaction) => transaction.transactionID === distanceTransactionID);

            expect(distanceTransaction).toBeDefined();
            expect(distanceTransaction?.iouRequestType).toBe(CONST.IOU.REQUEST_TYPE.DISTANCE);

            const expectedPropertyCount = 63;
            expect(Object.keys(distanceTransaction ?? {}).length).toBe(expectedPropertyCount);
        });

        it('should flag a rejected report for a viewer who is not the report owner', () => {
            const data = {
                ...searchResults.data,
                [`${ONYXKEYS.COLLECTION.REPORT}${reportID}`]: {
                    ...report1,
                    nextStep: {messageKey: CONST.NEXT_STEP.MESSAGE_KEY.REJECTED_REPORT},
                },
            } as OnyxTypes.SearchResults['data'];

            const result = getSectionsByType(
                SearchUIUtils.getSections({
                    dateFnsLocale: undefined,
                    type: CONST.SEARCH.DATA_TYPES.EXPENSE_REPORT,
                    data,
                    currentAccountID: approverAccountID,
                    currentUserEmail: '',
                    translate: translateLocal,
                    formatPhoneNumber,
                    bankAccountList: {},
                    approvalRulesByPolicyID: undefined,
                    conciergeReportID: undefined,
                    convertToDisplayString,
                    reportAttributes: {},
                }),
                SearchUIUtils.isTransactionReportGroupListItemType,
            )[0];

            expect(result.find((group) => group.reportID === reportID)?.isRejectedReport).toBe(true);
        });

        it('should show the approval changes of a report by their labels, in the order they first happened', () => {
            // Given a report with an Add followed by a Bypass
            const data = {
                ...searchResults.data,
                [`${ONYXKEYS.COLLECTION.REPORT}${reportID}`]: {
                    ...report1,
                    approvalChange: [CONST.SEARCH.APPROVAL_CHANGE.ADD, CONST.SEARCH.APPROVAL_CHANGE.BYPASS],
                },
            } as OnyxTypes.SearchResults['data'];

            // When the expense report sections are built
            const result = getSectionsByType(
                SearchUIUtils.getSections({
                    dateFnsLocale: undefined,
                    type: CONST.SEARCH.DATA_TYPES.EXPENSE_REPORT,
                    data,
                    currentAccountID: approverAccountID,
                    currentUserEmail: '',
                    translate: translateLocal,
                    formatPhoneNumber,
                    bankAccountList: {},
                    approvalRulesByPolicyID: undefined,
                    conciergeReportID: undefined,
                    convertToDisplayString,
                    reportAttributes: {},
                }),
                SearchUIUtils.isTransactionReportGroupListItemType,
            )[0];

            // Then the Approval change cell lists them in that order, and a report with none shows an empty cell
            expect(result.find((group) => group.reportID === reportID)?.formattedApprovalChange).toBe('Add, Bypass');
            expect(result.find((group) => group.reportID !== reportID)?.formattedApprovalChange).toBe('');
        });

        it('should derive exportedTo from every export action of the report', () => {
            const exportedReportID = 'exported-to-report';
            const exportedTransactionID = 'exported-to-transaction';
            const data = {
                ...searchResults.data,
                [`${ONYXKEYS.COLLECTION.REPORT}${exportedReportID}`]: {...report1, reportID: exportedReportID},
                [`${ONYXKEYS.COLLECTION.TRANSACTION}${exportedTransactionID}`]: {
                    ...searchResults.data[`${ONYXKEYS.COLLECTION.TRANSACTION}${transactionID2}`],
                    transactionID: exportedTransactionID,
                    reportID: exportedReportID,
                },
                [`${ONYXKEYS.COLLECTION.REPORT_ACTIONS}${exportedReportID}`]: {
                    exportCSV: {
                        accountID: adminAccountID,
                        actionName: CONST.REPORT.ACTIONS.TYPE.EXPORTED_TO_CSV,
                        created: '2024-12-21 13:05:20',
                        message: [],
                        reportActionID: 'exportCSV',
                        reportID: exportedReportID,
                    },
                    exportXero: {
                        accountID: adminAccountID,
                        actionName: CONST.REPORT.ACTIONS.TYPE.EXPORTED_TO_INTEGRATION,
                        created: '2024-12-22 13:05:20',
                        originalMessage: {label: CONST.EXPORT_LABELS.XERO},
                        message: [],
                        reportActionID: 'exportXero',
                        reportID: exportedReportID,
                    },
                },
            } as OnyxTypes.SearchResults['data'];

            const result = getSectionsByType(
                SearchUIUtils.getSections({
                    dateFnsLocale: undefined,
                    type: CONST.SEARCH.DATA_TYPES.EXPENSE,
                    data,
                    currentAccountID: adminAccountID,
                    currentUserEmail: adminEmail,
                    translate: translateLocal,
                    formatPhoneNumber,
                    bankAccountList: {},
                    approvalRulesByPolicyID: undefined,
                    conciergeReportID: undefined,
                    convertToDisplayString,
                    reportAttributes: {},
                }),
                SearchUIUtils.isTransactionListItemType,
            )[0];

            const exportedTransaction = result.find((item) => item.transactionID === exportedTransactionID);

            // Every destination the report was exported to is part of the sort value, so reports showing the same set
            // of "Exported to" icons sort next to each other.
            expect(exportedTransaction?.exportedTo).toBe(`${CONST.REPORT.EXPORT_OPTION_LABELS.DEFAULT_CSV}, ${CONST.EXPORT_LABELS.XERO}`);
        });

        it('should fill formattedViolations from the positive has filter only, ignoring a negated one', () => {
            // Given an expense with different submitted and approved violations,
            // and a query that includes approved violations but excludes submitted ones
            const violationsReportID = 'formatted-violations-report';
            const violationsTransactionID = 'formatted-violations-transaction';
            const data = {
                ...searchResults.data,
                [`${ONYXKEYS.COLLECTION.REPORT}${violationsReportID}`]: {...report1, reportID: violationsReportID},
                [`${ONYXKEYS.COLLECTION.TRANSACTION}${violationsTransactionID}`]: {
                    ...searchResults.data[`${ONYXKEYS.COLLECTION.TRANSACTION}${transactionID2}`],
                    transactionID: violationsTransactionID,
                    reportID: violationsReportID,
                    submittedViolations: [CONST.VIOLATIONS.MISSING_CATEGORY],
                    approvedViolations: [CONST.VIOLATIONS.OVER_LIMIT, CONST.VIOLATIONS.MISSING_COMMENT],
                },
            } as OnyxTypes.SearchResults['data'];
            const queryJSON = buildSearchQueryJSON(`type:expense has:${CONST.SEARCH.HAS_VALUES.APPROVED_VIOLATION} -has:${CONST.SEARCH.HAS_VALUES.SUBMITTED_VIOLATION}`);

            // When the expense rows are built for that query
            const result = getSectionsByType(
                SearchUIUtils.getSections({
                    dateFnsLocale: undefined,
                    type: CONST.SEARCH.DATA_TYPES.EXPENSE,
                    data,
                    currentAccountID: adminAccountID,
                    currentUserEmail: adminEmail,
                    translate: translateLocal,
                    formatPhoneNumber,
                    bankAccountList: {},
                    approvalRulesByPolicyID: undefined,
                    queryJSON,
                    conciergeReportID: undefined,
                    convertToDisplayString,
                    reportAttributes: {},
                }),
                SearchUIUtils.isTransactionListItemType,
            )[0];
            const violationsTransaction = result.find((item) => item.transactionID === violationsTransactionID);

            // Then only the approve-stage labels are listed alphabetically, so the sort key matches the cell for this query
            expect(violationsTransaction?.formattedViolations).toBe(`${translateLocal('violations.shortName.missingComment')}, ${translateLocal('violations.shortName.overLimit')}`);
            // And the row keeps the saved violation names the query counts, which tell the violation groups that hold the expense even once the violations are resolved
            expect(violationsTransaction?.violationNames).toEqual([CONST.VIOLATIONS.OVER_LIMIT, CONST.VIOLATIONS.MISSING_COMMENT]);
        });

        it('should return getReportSections result when type is EXPENSE REPORT', async () => {
            // canApproveIOU reads the Onyx session accountID, not getSections' currentAccountID; merge admin so
            // this test matches the fixture when run in isolation (without earlier getAction tests that set session).
            await Onyx.merge(ONYXKEYS.SESSION, {accountID: adminAccountID});
            await waitForBatchedUpdates();
            expect(
                SearchUIUtils.getSections({
                    dateFnsLocale: undefined,
                    type: CONST.SEARCH.DATA_TYPES.EXPENSE_REPORT,
                    data: searchResults.data,
                    currentAccountID: adminAccountID,
                    currentUserEmail: adminEmail,
                    translate: translateLocal,
                    formatPhoneNumber,
                    bankAccountList: {},
                    approvalRulesByPolicyID: undefined,
                    conciergeReportID: undefined,
                    convertToDisplayString,
                    reportAttributes: {},
                })[0],
            ).toStrictEqual(transactionReportGroupListItems);
        });

        it('should prefer preview delete over stale total when deriving expense report pending action', () => {
            const localSearchResults: OnyxTypes.SearchResults['data'] = {
                ...searchResults.data,
                [`report_${reportID2}`]: {
                    ...searchResults.data[`report_${reportID2}`],
                    pendingFields: {
                        total: CONST.RED_BRICK_ROAD_PENDING_ACTION.UPDATE,
                        preview: CONST.RED_BRICK_ROAD_PENDING_ACTION.DELETE,
                    },
                },
            };

            const result = getSectionsByType(
                SearchUIUtils.getSections({
                    dateFnsLocale: undefined,
                    type: CONST.SEARCH.DATA_TYPES.EXPENSE_REPORT,
                    data: localSearchResults,
                    currentAccountID: 2074551,
                    currentUserEmail: '',
                    translate: translateLocal,
                    formatPhoneNumber,
                    bankAccountList: {},
                    approvalRulesByPolicyID: undefined,
                    conciergeReportID: undefined,
                    convertToDisplayString,
                    reportAttributes: {},
                }),
                SearchUIUtils.isTransactionReportGroupListItemType,
            )[0];

            expect(result.find((item) => item.reportID === reportID2)?.pendingAction).toBe(CONST.RED_BRICK_ROAD_PENDING_ACTION.DELETE);
        });

        it('should decode HTML entities in the expense report name', () => {
            const localSearchResults: OnyxTypes.SearchResults['data'] = {
                ...searchResults.data,
                [`report_${reportID2}`]: {
                    ...searchResults.data[`report_${reportID2}`],
                    reportName: 'A &amp; B &#39;C&#39;',
                },
            };

            const result = getSectionsByType(
                SearchUIUtils.getSections({
                    dateFnsLocale: undefined,
                    type: CONST.SEARCH.DATA_TYPES.EXPENSE_REPORT,
                    data: localSearchResults,
                    currentAccountID: 2074551,
                    currentUserEmail: '',
                    translate: translateLocal,
                    formatPhoneNumber,
                    bankAccountList: {},
                    approvalRulesByPolicyID: undefined,
                    conciergeReportID: undefined,
                    convertToDisplayString,
                    reportAttributes: {},
                }),
                SearchUIUtils.isTransactionReportGroupListItemType,
            )[0];

            expect(result.find((item) => item.reportID === reportID2)?.reportName).toBe("A & B 'C'");
        });

        it('should keep the From user empty when the report owner has no personal details', () => {
            // Given a report without expenses whose owner is in neither the search personal details nor Onyx. It has no expenses because an expense row resets the report's From user, which would hide the fallback
            const unknownOwnerAccountID = 999999;
            const localSearchResults: OnyxTypes.SearchResults['data'] = {
                personalDetailsList: searchResults.data.personalDetailsList,
                [`report_${reportID2}`]: {
                    ...searchResults.data[`report_${reportID2}`],
                    ownerAccountID: unknownOwnerAccountID,
                },
            };

            // When the expense report rows are built
            const result = getSectionsByType(
                SearchUIUtils.getSections({
                    dateFnsLocale: undefined,
                    type: CONST.SEARCH.DATA_TYPES.EXPENSE_REPORT,
                    data: localSearchResults,
                    currentAccountID: 2074551,
                    currentUserEmail: '',
                    translate: translateLocal,
                    formatPhoneNumber,
                    bankAccountList: {},
                    approvalRulesByPolicyID: undefined,
                    conciergeReportID: undefined,
                    convertToDisplayString,
                    reportAttributes: {},
                }),
                SearchUIUtils.isTransactionReportGroupListItemType,
            )[0];

            // Then the row's From user has the default ID, because the From cell shows no user for a falsy accountID instead of a placeholder avatar
            expect(result.find((item) => item.reportID === reportID2)?.from?.accountID).toBe(CONST.DEFAULT_NUMBER_ID);
        });

        it('should use custom avatar from onyxPersonalDetailsList when search API personalDetailsList is absent', () => {
            // Reproduce the bug: the search API response does not include the report owner in
            // personalDetailsList (data.personalDetailsList is empty/undefined), so without the
            // Onyx fallback the avatar resolves to FallbackAvatar instead of the user's custom avatar.
            const customAvatarUrl = 'https://example.com/custom-avatar.png';

            // Simulate the API returning an empty personalDetailsList (owner details not included)
            const dataWithoutPersonalDetails: OnyxTypes.SearchResults['data'] = {
                ...searchResults.data,
                personalDetailsList: {},
            };

            const onyxPersonalDetailsList: OnyxTypes.PersonalDetailsList = {
                [adminAccountID]: {
                    accountID: adminAccountID,
                    avatar: customAvatarUrl,
                    displayName: 'Admin',
                    login: adminEmail,
                },
            };

            // Without onyxPersonalDetailsList, the report owner avatar is not found — not the custom URL
            const [resultWithoutOnyx] = getSectionsByType(
                SearchUIUtils.getSections({
                    dateFnsLocale: undefined,
                    type: CONST.SEARCH.DATA_TYPES.EXPENSE_REPORT,
                    data: dataWithoutPersonalDetails,
                    currentAccountID: 2074551,
                    currentUserEmail: '',
                    translate: translateLocal,
                    formatPhoneNumber,
                    bankAccountList: {},
                    approvalRulesByPolicyID: undefined,
                    conciergeReportID: undefined,
                    convertToDisplayString,
                    reportAttributes: {},
                }),
                SearchUIUtils.isTransactionReportGroupListItemType,
            );

            expect(resultWithoutOnyx.at(0)?.primaryAvatar?.source).not.toBe(customAvatarUrl);

            // With onyxPersonalDetailsList, the custom avatar from Onyx fills the gap
            const [resultWithOnyx] = getSectionsByType(
                SearchUIUtils.getSections({
                    dateFnsLocale: undefined,
                    type: CONST.SEARCH.DATA_TYPES.EXPENSE_REPORT,
                    data: dataWithoutPersonalDetails,
                    currentAccountID: 2074551,
                    currentUserEmail: '',
                    translate: translateLocal,
                    formatPhoneNumber,
                    bankAccountList: {},
                    approvalRulesByPolicyID: undefined,
                    conciergeReportID: undefined,
                    onyxPersonalDetailsList,
                    convertToDisplayString,
                    reportAttributes: {},
                }),
                SearchUIUtils.isTransactionReportGroupListItemType,
            );

            expect(resultWithOnyx.at(0)?.primaryAvatar?.source).toBe(customAvatarUrl);
        });

        it('should prefer API personalDetailsList avatar over onyxPersonalDetailsList when both have an avatar', () => {
            const onyxAvatarUrl = 'https://example.com/onyx-avatar.png';
            const apiAvatarUrl = 'https://example.com/api-avatar.png';

            const onyxPersonalDetailsList: OnyxTypes.PersonalDetailsList = {
                [adminAccountID]: {
                    accountID: adminAccountID,
                    avatar: onyxAvatarUrl,
                    displayName: 'Admin',
                    login: adminEmail,
                },
            };

            // API response provides its own avatar — should take precedence over Onyx
            const [result] = getSectionsByType(
                SearchUIUtils.getSections({
                    dateFnsLocale: undefined,
                    type: CONST.SEARCH.DATA_TYPES.EXPENSE_REPORT,
                    data: {
                        ...searchResults.data,
                        personalDetailsList: {
                            [adminAccountID]: {
                                accountID: adminAccountID,
                                avatar: apiAvatarUrl,
                                displayName: 'Admin',
                                login: adminEmail,
                            },
                        },
                    },
                    currentAccountID: 2074551,
                    currentUserEmail: '',
                    translate: translateLocal,
                    formatPhoneNumber,
                    bankAccountList: {},
                    approvalRulesByPolicyID: undefined,
                    conciergeReportID: undefined,
                    onyxPersonalDetailsList,
                    convertToDisplayString,
                    reportAttributes: {},
                }),
                SearchUIUtils.isTransactionReportGroupListItemType,
            );

            expect(result?.at(0)?.primaryAvatar?.source).toBe(apiAvatarUrl);
        });

        it('should use onyxPersonalDetailsList for report manager (toDetails) when API personalDetailsList is absent', () => {
            const managerDisplayName = 'Manager From Onyx';

            const submittedReportWithDistinctManager = {
                ...report2,
                managerID: approverAccountID,
                ownerAccountID: adminAccountID,
            };

            const dataWithoutManager: OnyxTypes.SearchResults['data'] = {
                ...searchResults.data,
                [`report_${reportID2}`]: submittedReportWithDistinctManager,
            };
            const personalDetails = searchResults.data.personalDetailsList?.[adminAccountID];
            if (personalDetails) {
                dataWithoutManager.personalDetailsList = {[adminAccountID]: personalDetails};
            }

            const onyxPersonalDetailsList: OnyxTypes.PersonalDetailsList = {
                [approverAccountID]: {
                    accountID: approverAccountID,
                    avatar: 'https://example.com/manager-avatar.png',
                    displayName: managerDisplayName,
                    login: approverEmail,
                },
            };

            const [resultWithoutOnyx] = getSectionsByType(
                SearchUIUtils.getSections({
                    dateFnsLocale: undefined,
                    type: CONST.SEARCH.DATA_TYPES.EXPENSE_REPORT,
                    data: dataWithoutManager,
                    currentAccountID: 2074551,
                    currentUserEmail: '',
                    translate: translateLocal,
                    formatPhoneNumber,
                    bankAccountList: {},
                    approvalRulesByPolicyID: undefined,
                    conciergeReportID: undefined,
                    convertToDisplayString,
                    reportAttributes: {},
                }),
                SearchUIUtils.isTransactionReportGroupListItemType,
            );

            const reportWithoutOnyx = resultWithoutOnyx.find((item) => item.reportID === reportID2);
            expect(reportWithoutOnyx?.to?.displayName).not.toBe(managerDisplayName);

            const [resultWithOnyx] = getSectionsByType(
                SearchUIUtils.getSections({
                    dateFnsLocale: undefined,
                    type: CONST.SEARCH.DATA_TYPES.EXPENSE_REPORT,
                    data: dataWithoutManager,
                    currentAccountID: 2074551,
                    currentUserEmail: '',
                    translate: translateLocal,
                    formatPhoneNumber,
                    bankAccountList: {},
                    approvalRulesByPolicyID: undefined,
                    conciergeReportID: undefined,
                    onyxPersonalDetailsList,
                    convertToDisplayString,
                    reportAttributes: {},
                }),
                SearchUIUtils.isTransactionReportGroupListItemType,
            );

            const reportWithOnyx = resultWithOnyx.find((item) => item.reportID === reportID2);
            expect(reportWithOnyx?.to?.displayName).toBe(managerDisplayName);
        });

        it('should use onyxPersonalDetailsList for transaction from field (within report group) when API personalDetailsList is absent', () => {
            const actorDisplayName = 'Actor From Onyx';

            const dataWithoutActor: OnyxTypes.SearchResults['data'] = {
                ...searchResults.data,
                personalDetailsList: {}, // actor intentionally absent
            };

            const onyxPersonalDetailsList: OnyxTypes.PersonalDetailsList = {
                [adminAccountID]: {
                    accountID: adminAccountID,
                    avatar: 'https://example.com/actor-avatar.png',
                    displayName: actorDisplayName,
                    login: adminEmail,
                },
            };

            const [resultWithoutOnyx] = getSectionsByType(
                SearchUIUtils.getSections({
                    dateFnsLocale: undefined,
                    type: CONST.SEARCH.DATA_TYPES.EXPENSE_REPORT,
                    data: dataWithoutActor,
                    currentAccountID: 2074551,
                    currentUserEmail: '',
                    translate: translateLocal,
                    formatPhoneNumber,
                    bankAccountList: {},
                    approvalRulesByPolicyID: undefined,
                    conciergeReportID: undefined,
                    convertToDisplayString,
                    reportAttributes: {},
                }),
                SearchUIUtils.isTransactionReportGroupListItemType,
            );

            const reportGroupWithoutOnyx = resultWithoutOnyx.find((item) => item.reportID === reportID);
            const txWithoutOnyx = reportGroupWithoutOnyx?.transactions?.find((t) => t.transactionID === transactionID);
            expect(txWithoutOnyx?.from?.displayName).not.toBe(actorDisplayName);

            const [resultWithOnyx] = getSectionsByType(
                SearchUIUtils.getSections({
                    dateFnsLocale: undefined,
                    type: CONST.SEARCH.DATA_TYPES.EXPENSE_REPORT,
                    data: dataWithoutActor,
                    currentAccountID: 2074551,
                    currentUserEmail: '',
                    translate: translateLocal,
                    formatPhoneNumber,
                    bankAccountList: {},
                    approvalRulesByPolicyID: undefined,
                    conciergeReportID: undefined,
                    onyxPersonalDetailsList,
                    convertToDisplayString,
                    reportAttributes: {},
                }),
                SearchUIUtils.isTransactionReportGroupListItemType,
            );

            const reportGroupWithOnyx = resultWithOnyx.find((item) => item.reportID === reportID);
            const txWithOnyx = reportGroupWithOnyx?.transactions?.find((t) => t.transactionID === transactionID);
            expect(txWithOnyx?.from?.displayName).toBe(actorDisplayName);
        });

        it('should prefer API personalDetailsList for transaction from field over onyxPersonalDetailsList', () => {
            const onyxDisplayName = 'Actor From Onyx';
            const apiDisplayName = 'Actor From API';

            const onyxPersonalDetailsList: OnyxTypes.PersonalDetailsList = {
                [adminAccountID]: {
                    accountID: adminAccountID,
                    avatar: 'https://example.com/onyx-actor.png',
                    displayName: onyxDisplayName,
                    login: adminEmail,
                },
            };

            const [result] = getSectionsByType(
                SearchUIUtils.getSections({
                    dateFnsLocale: undefined,
                    type: CONST.SEARCH.DATA_TYPES.EXPENSE_REPORT,
                    data: {
                        ...searchResults.data,
                        personalDetailsList: {
                            [adminAccountID]: {
                                accountID: adminAccountID,
                                avatar: 'https://example.com/api-actor.png',
                                displayName: apiDisplayName,
                                login: adminEmail,
                            },
                        },
                    },
                    currentAccountID: 2074551,
                    currentUserEmail: '',
                    translate: translateLocal,
                    formatPhoneNumber,
                    bankAccountList: {},
                    approvalRulesByPolicyID: undefined,
                    conciergeReportID: undefined,
                    onyxPersonalDetailsList,
                    convertToDisplayString,
                    reportAttributes: {},
                }),
                SearchUIUtils.isTransactionReportGroupListItemType,
            );

            const reportGroup = result.find((item) => item.reportID === reportID);
            const tx = reportGroup?.transactions?.find((t) => t.transactionID === transactionID);
            expect(tx?.from?.displayName).toBe(apiDisplayName);
        });

        it('should handle data where transaction keys appear before report keys in getReportSections', () => {
            const testDataTransactionFirst = {
                // Transaction keys first
                [`transactions_${transactionID}`]: searchResults.data[`transactions_${transactionID}`],
                [`transactions_${transactionID2}`]: searchResults.data[`transactions_${transactionID2}`],
                // Report keys after transactions
                [`report_${reportID}`]: searchResults.data[`report_${reportID}`],
                [`report_${reportID2}`]: searchResults.data[`report_${reportID2}`],
                // Other required data
                [`reportActions_${reportID}`]: searchResults.data[`reportActions_${reportID}`],
                [`reportActions_${reportID2}`]: searchResults.data[`reportActions_${reportID2}`],
                personalDetailsList: searchResults.data.personalDetailsList,
                [`policy_${policyID}`]: searchResults.data[`policy_${policyID}`],
            };

            const testDataReportFirst = {
                // Report keys first
                [`report_${reportID}`]: searchResults.data[`report_${reportID}`],
                [`report_${reportID2}`]: searchResults.data[`report_${reportID2}`],
                // Transaction keys after reports
                [`transactions_${transactionID}`]: searchResults.data[`transactions_${transactionID}`],
                [`transactions_${transactionID2}`]: searchResults.data[`transactions_${transactionID2}`],
                // Other required data
                [`reportActions_${reportID}`]: searchResults.data[`reportActions_${reportID}`],
                [`reportActions_${reportID2}`]: searchResults.data[`reportActions_${reportID2}`],
                personalDetailsList: searchResults.data.personalDetailsList,
                [`policy_${policyID}`]: searchResults.data[`policy_${policyID}`],
            };

            const resultTransactionFirst = SearchUIUtils.getSections({
                dateFnsLocale: undefined,
                type: CONST.SEARCH.DATA_TYPES.EXPENSE_REPORT,
                data: testDataTransactionFirst,
                currentAccountID: 2074551,
                currentUserEmail: '',
                translate: translateLocal,
                formatPhoneNumber,
                bankAccountList: {},
                approvalRulesByPolicyID: undefined,
                conciergeReportID: undefined,
                convertToDisplayString,
                reportAttributes: {},
            })[0];
            const resultReportFirst = SearchUIUtils.getSections({
                dateFnsLocale: undefined,
                type: CONST.SEARCH.DATA_TYPES.EXPENSE_REPORT,
                data: testDataReportFirst,
                currentAccountID: 2074551,
                currentUserEmail: '',
                translate: translateLocal,
                formatPhoneNumber,
                bankAccountList: {},
                approvalRulesByPolicyID: undefined,
                conciergeReportID: undefined,
                convertToDisplayString,
                reportAttributes: {},
            })[0];

            expect(resultTransactionFirst).toBeDefined();
            expect(Array.isArray(resultTransactionFirst)).toBe(true);
            expect(resultReportFirst).toBeDefined();
            expect(Array.isArray(resultReportFirst)).toBe(true);

            expect(resultTransactionFirst).toEqual(resultReportFirst);

            expect(resultTransactionFirst.length).toBeGreaterThan(0);
        });

        it('should return getMemberSections result when type is EXPENSE and groupBy is from', () => {
            expect(
                SearchUIUtils.getSections({
                    dateFnsLocale: undefined,
                    type: CONST.SEARCH.DATA_TYPES.EXPENSE,
                    data: searchResultsGroupByFrom.data,
                    currentAccountID: 2074551,
                    currentUserEmail: '',
                    translate: translateLocal,
                    formatPhoneNumber,
                    bankAccountList: {},
                    approvalRulesByPolicyID: undefined,
                    groupBy: CONST.SEARCH.GROUP_BY.FROM,
                    conciergeReportID: undefined,
                    convertToDisplayString,
                    reportAttributes: {},
                })[0],
            ).toStrictEqual(transactionMemberGroupListItems);
        });

        it('resolves member group fallback names through the provided translate function', () => {
            const translateWithHiddenMarker: LocalizedTranslate = (path, ...parameters) => (path === 'common.hidden' ? 'HiddenMarker' : translateLocal(path, ...parameters));

            const [result] = SearchUIUtils.getSections({
                dateFnsLocale: undefined,
                type: CONST.SEARCH.DATA_TYPES.EXPENSE,
                data: {...searchResultsGroupByFrom.data, personalDetailsList: {}},
                currentAccountID: 2074551,
                currentUserEmail: '',
                translate: translateWithHiddenMarker,
                formatPhoneNumber,
                bankAccountList: {},
                approvalRulesByPolicyID: undefined,
                groupBy: CONST.SEARCH.GROUP_BY.FROM,
                conciergeReportID: undefined,
                convertToDisplayString,
                reportAttributes: undefined,
            });

            expect(result.length).toBeGreaterThan(0);
            expect(result).toEqual(expect.arrayContaining([expect.objectContaining({formattedFrom: 'HiddenMarker'})]));
        });

        it('should return getCardSections result when type is EXPENSE and groupBy is card', () => {
            const mockCardFeed = createMock<OnyxTypes.CardFeeds>({settings: {companyCards: {}}});
            const companyCards = mockCardFeed.settings.companyCards ?? {};
            Object.assign(companyCards, {
                [CONST.BANK_NAMES.CHASE]: createMock<CustomCardFeedData>({}),
                [CONST.BANK_NAMES.AMERICAN_EXPRESS]: createMock<CustomCardFeedData>({}),
            });
            const mockCardFeeds: OnyxCollection<OnyxTypes.CardFeeds> = {policy1: mockCardFeed};
            expect(
                SearchUIUtils.getSections({
                    dateFnsLocale: undefined,
                    type: CONST.SEARCH.DATA_TYPES.EXPENSE,
                    data: searchResultsGroupByCard.data,
                    currentAccountID: 2074551,
                    currentUserEmail: '',
                    translate: translateLocal,
                    formatPhoneNumber,
                    bankAccountList: {},
                    approvalRulesByPolicyID: undefined,
                    groupBy: CONST.SEARCH.GROUP_BY.CARD,
                    cardFeeds: mockCardFeeds,
                    conciergeReportID: undefined,
                    convertToDisplayString,
                    reportAttributes: {},
                })[0],
            ).toStrictEqual(transactionCardGroupListItems);
        });

        it('uses the server feed label when available and falls back to local card data for older snapshots', () => {
            const personalCardID = 40404040;
            const csvPersonalCardID = 50505050;
            const deletedFeedCardID = 60606060;
            const workspaceFeedCardID = 70707070;
            const mockFeedCardID = 80808080;
            const renamedFeedCardID = 90909090;
            const renamedFeedOwnerAccountID = 10101010;

            // Given a server label and older card groups without that field.
            const data: OnyxTypes.SearchResults['data'] = {
                personalDetailsList: {},
                [`${CONST.SEARCH.GROUP_PREFIX}${personalCardID}` as const]: {
                    accountID: adminAccountID,
                    bank: CONST.PERSONAL_CARDS.BANK_NAME.CHASE,
                    cardID: personalCardID,
                    cardName: 'Personal Chase',
                    count: 1,
                    currency: 'USD',
                    lastFourPAN: '1111',
                    total: 10,
                },
                [`${CONST.SEARCH.GROUP_PREFIX}${csvPersonalCardID}` as const]: {
                    accountID: adminAccountID,
                    bank: CONST.PERSONAL_CARDS.BANK_NAME.CSV,
                    cardID: csvPersonalCardID,
                    cardName: 'CSV import',
                    count: 1,
                    currency: 'USD',
                    lastFourPAN: '2222',
                    total: 20,
                },
                [`${CONST.SEARCH.GROUP_PREFIX}${deletedFeedCardID}` as const]: {
                    accountID: adminAccountID,
                    bank: CONST.COMPANY_CARD.FEED_BANK_NAME.CITIBANK,
                    cardID: deletedFeedCardID,
                    cardName: 'Removed company card',
                    count: 1,
                    currency: 'USD',
                    lastFourPAN: '3333',
                    total: 30,
                },
                [`${CONST.SEARCH.GROUP_PREFIX}${workspaceFeedCardID}` as const]: {
                    accountID: adminAccountID,
                    bank: CONST.COMPANY_CARD.FEED_BANK_NAME.VISA,
                    cardID: workspaceFeedCardID,
                    cardName: 'Workspace Visa',
                    count: 1,
                    currency: 'USD',
                    lastFourPAN: '4444',
                    total: 40,
                },
                [`${CONST.SEARCH.GROUP_PREFIX}${mockFeedCardID}` as const]: {
                    accountID: adminAccountID,
                    bank: 'vcfmock1',
                    cardID: mockFeedCardID,
                    cardName: 'Mock Feed card',
                    count: 1,
                    currency: 'USD',
                    lastFourPAN: '5555',
                    total: 50,
                    feedLabel: {type: 'default', name: 'Mock Commercial Feed'},
                },
                [`${CONST.SEARCH.GROUP_PREFIX}${renamedFeedCardID}` as const]: {
                    accountID: adminAccountID,
                    bank: 'vcfmock1',
                    cardID: renamedFeedCardID,
                    cardName: 'Renamed Feed card',
                    count: 1,
                    currency: 'USD',
                    lastFourPAN: '6666',
                    total: 60,
                    feedLabel: {type: 'default', name: 'Mock Commercial Feed', ownerAccountID: renamedFeedOwnerAccountID},
                },
            };

            // Personal cards have no fundID; the deleted company feed card keeps its fundID so it is not personal.
            // The workspace-feed company card also has no fundID (company-feed cards never carry one), so it must be
            // distinguished from a personal card via the non-personal card list rather than `isPersonalCard` alone.
            const cardList = createMock<OnyxTypes.CardList>({
                [personalCardID]: {cardID: personalCardID, bank: CONST.PERSONAL_CARDS.BANK_NAME.CHASE},
                [csvPersonalCardID]: {cardID: csvPersonalCardID, bank: CONST.PERSONAL_CARDS.BANK_NAME.CSV, fundID: '123'},
                [deletedFeedCardID]: {cardID: deletedFeedCardID, bank: CONST.COMPANY_CARD.FEED_BANK_NAME.CITIBANK, fundID: '456'},
                [workspaceFeedCardID]: {cardID: workspaceFeedCardID, bank: CONST.COMPANY_CARD.FEED_BANK_NAME.VISA},
            });

            // The non-personal list keeps every company/workspace-feed card while filtering personal cards out.
            const nonPersonalAndWorkspaceCardList = createMock<OnyxTypes.CardList>({
                [workspaceFeedCardID]: {cardID: workspaceFeedCardID, bank: CONST.COMPANY_CARD.FEED_BANK_NAME.VISA},
            });

            // The VISA feed exists in the workspace, so it should resolve to a real feed name (not "Deleted feed").
            const cardFeeds = {
                policy1: {
                    settings: {
                        companyCards: {
                            [CONST.COMPANY_CARD.FEED_BANK_NAME.VISA]: createMock<CustomCardFeedData>({}),
                        },
                    },
                },
                [`${ONYXKEYS.COLLECTION.SHARED_NVP_PRIVATE_DOMAIN_MEMBER}${renamedFeedOwnerAccountID}`]: {
                    settings: {companyCardNicknames: {vcfmock1: 'Mock Commercial Feed'}},
                },
            } satisfies OnyxCollection<OnyxTypes.CardFeeds>;

            // When Search builds the card group rows.
            const [sections] = getSectionsByType(
                SearchUIUtils.getSections({
                    dateFnsLocale: undefined,
                    type: CONST.SEARCH.DATA_TYPES.EXPENSE,
                    data,
                    currentAccountID: adminAccountID,
                    currentUserEmail: '',
                    translate: translateLocal,
                    formatPhoneNumber,
                    bankAccountList: {},
                    approvalRulesByPolicyID: undefined,
                    groupBy: CONST.SEARCH.GROUP_BY.CARD,
                    cardFeeds,
                    cardList,
                    nonPersonalAndWorkspaceCardList,
                    conciergeReportID: undefined,
                    convertToDisplayString,
                    reportAttributes: undefined,
                }),
                (item): item is TransactionCardGroupListItemType => SearchUIUtils.isTransactionGroupListItemType(item) && 'cardID' in item,
            );

            const feedNameByCardID = new Map(sections.map((section) => [section.cardID, section.formattedFeedName]));

            // Then only the renamed feed drops the default suffix, and cached groups keep their fallback labels.
            expect(feedNameByCardID.get(mockFeedCardID)).toBe('Mock Commercial Feed cards');
            expect(feedNameByCardID.get(renamedFeedCardID)).toBe('Mock Commercial Feed');
            expect(feedNameByCardID.get(personalCardID)).toBe('Personal card');
            expect(feedNameByCardID.get(csvPersonalCardID)).toBe('Personal card');
            expect(feedNameByCardID.get(deletedFeedCardID)).toBe('Deleted feed');
            // A workspace-feed company card without a fundID must NOT be mislabeled as a personal card.
            expect(feedNameByCardID.get(workspaceFeedCardID)).not.toBe('Personal card');
            expect(feedNameByCardID.get(workspaceFeedCardID)).not.toBe('Deleted feed');
        });

        it('should name an Expensify Card group by the title an admin gave the card', () => {
            const loadedCardID = 80808080;
            const unloadedCardID = 80808081;
            const untitledCardID = 80808082;
            const travelCardID = 90909090;
            const cardholderAccountID = 12345;
            const expensifyCardGroup = {accountID: cardholderAccountID, bank: CONST.EXPENSIFY_CARD.BANK, count: 1, currency: 'USD', total: 10};

            // Given renamed Expensify Cards with and without the card loaded, a card with no title, which Search names after
            // the bank, and a travel card with a title
            const data: OnyxTypes.SearchResults['data'] = {
                personalDetailsList: {[cardholderAccountID]: {accountID: cardholderAccountID, displayName: 'Alexandra Woodward'}},
                [`${CONST.SEARCH.GROUP_PREFIX}${loadedCardID}` as const]: {...expensifyCardGroup, cardID: loadedCardID, cardName: 'Old name', lastFourPAN: '8782'},
                [`${CONST.SEARCH.GROUP_PREFIX}${unloadedCardID}` as const]: {...expensifyCardGroup, cardID: unloadedCardID, cardName: 'Virtual - BK', lastFourPAN: '2324'},
                [`${CONST.SEARCH.GROUP_PREFIX}${untitledCardID}` as const]: {...expensifyCardGroup, cardID: untitledCardID, cardName: CONST.EXPENSIFY_CARD.BANK, lastFourPAN: '6877'},
                [`${CONST.SEARCH.GROUP_PREFIX}${travelCardID}` as const]: {
                    ...expensifyCardGroup,
                    cardID: travelCardID,
                    cardName: 'Travel billing',
                    lastFourPAN: '1234',
                    feedCountry: CONST.TRAVEL.PROGRAM_TRAVEL_US,
                },
            };
            const cardList = createMock<OnyxTypes.CardList>({
                [loadedCardID]: {cardID: loadedCardID, bank: CONST.EXPENSIFY_CARD.BANK, nameValuePairs: {cardTitle: 'Virtual - AW'}},
                [travelCardID]: {cardID: travelCardID, bank: CONST.EXPENSIFY_CARD.BANK, nameValuePairs: {cardTitle: 'Trips', feedCountry: CONST.TRAVEL.PROGRAM_TRAVEL_US}},
            });

            // When the expenses are grouped by card
            const [sections] = getSectionsByType(
                SearchUIUtils.getSections({
                    dateFnsLocale: undefined,
                    type: CONST.SEARCH.DATA_TYPES.EXPENSE,
                    data,
                    currentAccountID: cardholderAccountID,
                    currentUserEmail: '',
                    translate: translateLocal,
                    formatPhoneNumber,
                    bankAccountList: {},
                    approvalRulesByPolicyID: undefined,
                    groupBy: CONST.SEARCH.GROUP_BY.CARD,
                    cardList,
                    conciergeReportID: undefined,
                    convertToDisplayString,
                    reportAttributes: undefined,
                }),
                (item): item is TransactionCardGroupListItemType => SearchUIUtils.isTransactionGroupListItemType(item) && 'cardID' in item,
            );
            const cardNameByCardID = new Map(sections.map((section) => [section.cardID, section.formattedCardName]));

            // Then a loaded card shows its title from the card list, as its card details page does, an unloaded card shows the
            // title Search sent, a card with no title keeps the cardholder name, and the travel card does not use its title
            expect(cardNameByCardID.get(loadedCardID)).toBe('Virtual - AW • 8782');
            expect(cardNameByCardID.get(unloadedCardID)).toBe('Virtual - BK • 2324');
            expect(cardNameByCardID.get(untitledCardID)).toBe("Alexandra Woodward's card • 6877");
            expect(cardNameByCardID.get(travelCardID)).not.toContain('Trips');
        });

        it('should return getWithdrawalIDSections result when type is EXPENSE and groupBy is withdrawal-id', () => {
            expect(
                SearchUIUtils.getSections({
                    dateFnsLocale: undefined,
                    type: CONST.SEARCH.DATA_TYPES.EXPENSE,
                    data: searchResultsGroupByWithdrawalID.data,
                    currentAccountID: 2074551,
                    currentUserEmail: '',
                    translate: translateLocal,
                    formatPhoneNumber,
                    bankAccountList: {},
                    approvalRulesByPolicyID: undefined,
                    groupBy: CONST.SEARCH.GROUP_BY.WITHDRAWAL_ID,
                    conciergeReportID: undefined,
                    convertToDisplayString,
                    reportAttributes: {},
                })[0],
            ).toStrictEqual(transactionWithdrawalIDGroupListItems);
        });

        it('should filter invalid withdrawal-id entries without accountNumber', () => {
            const staleCacheData: OnyxTypes.SearchResults['data'] = {
                personalDetailsList: {},
                [`${CONST.SEARCH.GROUP_PREFIX}2074551` as const]: {
                    accountID: 2074551,
                    count: 1,
                    currency: 'USD',
                    total: 100,
                },
            };

            const [result] = getSectionsByType(
                SearchUIUtils.getSections({
                    dateFnsLocale: undefined,
                    type: CONST.SEARCH.DATA_TYPES.EXPENSE,
                    data: staleCacheData,
                    currentAccountID: 2074551,
                    currentUserEmail: '',
                    translate: translateLocal,
                    formatPhoneNumber,
                    bankAccountList: {},
                    approvalRulesByPolicyID: undefined,
                    groupBy: CONST.SEARCH.GROUP_BY.WITHDRAWAL_ID,
                    conciergeReportID: undefined,
                    convertToDisplayString,
                    reportAttributes: {},
                }),
                SearchUIUtils.isTransactionGroupListItemType,
            );

            expect(result).toHaveLength(0);
        });

        it('should return getCategorySections result when type is EXPENSE and groupBy is category', () => {
            expect(
                SearchUIUtils.getSections({
                    dateFnsLocale: undefined,
                    type: CONST.SEARCH.DATA_TYPES.EXPENSE,
                    data: searchResultsGroupByCategory.data,
                    currentAccountID: 2074551,
                    currentUserEmail: '',
                    translate: translateLocal,
                    formatPhoneNumber,
                    bankAccountList: {},
                    approvalRulesByPolicyID: undefined,
                    groupBy: CONST.SEARCH.GROUP_BY.CATEGORY,
                    conciergeReportID: undefined,
                    convertToDisplayString,
                    reportAttributes: {},
                })[0],
            ).toStrictEqual(transactionCategoryGroupListItems);
        });

        it('should handle empty category values correctly', () => {
            const dataWithEmptyCategory: OnyxTypes.SearchResults['data'] = {
                personalDetailsList: {},
                [`${CONST.SEARCH.GROUP_PREFIX}empty` as const]: {
                    category: '',
                    count: 2,
                    currency: 'USD',
                    total: 50,
                },
                [`${CONST.SEARCH.GROUP_PREFIX}none` as const]: {
                    category: CONST.SEARCH.CATEGORY_EMPTY_VALUE,
                    count: 1,
                    currency: 'USD',
                    total: 25,
                },
            };

            const [result] = getSectionsByType(
                SearchUIUtils.getSections({
                    dateFnsLocale: undefined,
                    type: CONST.SEARCH.DATA_TYPES.EXPENSE,
                    data: dataWithEmptyCategory,
                    currentAccountID: 2074551,
                    currentUserEmail: '',
                    translate: translateLocal,
                    formatPhoneNumber,
                    bankAccountList: {},
                    approvalRulesByPolicyID: undefined,
                    groupBy: CONST.SEARCH.GROUP_BY.CATEGORY,
                    conciergeReportID: undefined,
                    convertToDisplayString,
                    reportAttributes: {},
                }),
                SearchUIUtils.isTransactionCategoryGroupListItemType,
            );

            expect(result).toHaveLength(2);
            expect(result.some((item) => item.category === '')).toBe(true);
            expect(result.some((item) => item.category === CONST.SEARCH.CATEGORY_EMPTY_VALUE)).toBe(true);
        });

        it.each([
            {groupBy: CONST.SEARCH.GROUP_BY.FROM, validGroup: {accountID: 0, count: 2, currency: 'USD', total: 50}},
            {groupBy: CONST.SEARCH.GROUP_BY.CATEGORY, validGroup: {category: '', count: 2, currency: 'USD', total: 50}},
            {groupBy: CONST.SEARCH.GROUP_BY.MERCHANT, validGroup: {merchant: '', count: 2, currency: 'USD', total: 50}},
            {groupBy: CONST.SEARCH.GROUP_BY.TAG, validGroup: {tag: '', count: 2, currency: 'USD', total: 50}},
        ])('should skip a group without the field it is grouped by when grouping by $groupBy', ({groupBy, validGroup}) => {
            // Given a group of the right shape, with an empty or zero value, and a day group that has no field to group it by
            const data: OnyxTypes.SearchResults['data'] = {
                personalDetailsList: {},
                [`${CONST.SEARCH.GROUP_PREFIX}valid` as const]: validGroup,
                [`${CONST.SEARCH.GROUP_PREFIX}day` as const]: {day: '2026-01-01', count: 1, currency: 'USD', total: 25},
            };

            // When the sections are built
            const [sections] = SearchUIUtils.getSections({
                dateFnsLocale: undefined,
                type: CONST.SEARCH.DATA_TYPES.EXPENSE,
                data,
                currentAccountID: 2074551,
                currentUserEmail: '',
                translate: translateLocal,
                formatPhoneNumber,
                bankAccountList: {},
                approvalRulesByPolicyID: undefined,
                groupBy,
                conciergeReportID: undefined,
                convertToDisplayString,
                reportAttributes: {},
            });

            // Then only the group of the right shape gets a section, because the other one cannot be labelled or opened
            expect(sections.map((item) => item.keyForList)).toEqual([`${CONST.SEARCH.GROUP_PREFIX}valid`]);
        });

        it('should return isTransactionCategoryGroupListItemType true for category group items', () => {
            const categoryItem: TransactionCategoryGroupListItemType = {
                category: 'Travel',
                count: 5,
                currency: 'USD',
                total: 250,
                groupedBy: CONST.SEARCH.GROUP_BY.CATEGORY,
                formattedCategory: 'Travel',
                transactions: [],
                transactionsQueryJSON: undefined,
                keyForList: 'group_Travel',
            };

            expect(SearchUIUtils.isTransactionCategoryGroupListItemType(categoryItem)).toBe(true);
        });

        it('should build a day section with an exact-day transaction query', () => {
            const parsedQuery = buildSearchQueryJSON('type:expense group-by:day');
            if (!parsedQuery) {
                throw new Error('Failed to parse day-grouped search query');
            }

            const [sections] = SearchUIUtils.getSections({
                dateFnsLocale: undefined,
                type: CONST.SEARCH.DATA_TYPES.EXPENSE,
                data: searchResultsGroupByDay.data,
                currentAccountID: 2074551,
                currentUserEmail: '',
                translate: translateLocal,
                formatPhoneNumber,
                bankAccountList: {},
                approvalRulesByPolicyID: undefined,
                groupBy: CONST.SEARCH.GROUP_BY.DAY,
                conciergeReportID: undefined,
                convertToDisplayString,
                reportAttributes: {},
                queryJSON: {...parsedQuery},
            });
            expect(sections).toHaveLength(1);
            expect(sections.at(0)).toEqual(
                expect.objectContaining({
                    day: '2026-09-15',
                    count: 5,
                    currency: 'USD',
                    total: 250,
                    groupedBy: CONST.SEARCH.GROUP_BY.DAY,
                    formattedDay: 'September 15, 2026',
                    shortFormattedDay: 'Sep 15',
                    transactions: [],
                    keyForList: 'group_2026-09-15',
                }),
            );
            const daySection = sections.at(0);
            if (!daySection) {
                throw new Error('Expected a day group section');
            }
            expect(SearchUIUtils.isTransactionDayGroupListItemType(daySection)).toBe(true);
            if (!SearchUIUtils.isTransactionDayGroupListItemType(daySection)) {
                throw new Error('Expected a day group section');
            }
            expect(daySection.transactionsQueryJSON?.groupBy).toBeUndefined();
            expect(daySection.transactionsQueryJSON?.flatFilters).toEqual(
                expect.arrayContaining([
                    {
                        key: CONST.SEARCH.SYNTAX_FILTER_KEYS.DATE,
                        filters: [{operator: CONST.SEARCH.SYNTAX_OPERATORS.GREATER_THAN_OR_EQUAL_TO, value: '2026-09-15'}],
                    },
                    {
                        key: CONST.SEARCH.SYNTAX_FILTER_KEYS.DATE,
                        filters: [{operator: CONST.SEARCH.SYNTAX_OPERATORS.LOWER_THAN_OR_EQUAL_TO, value: '2026-09-15'}],
                    },
                ]),
            );
        });

        it('should not carry the group limit into the category drill-down query', () => {
            // Given a category-grouped query whose limit is meant to bound how many groups are shown
            const parsedQuery = buildSearchQueryJSON('type:expense group-by:category limit:10');
            if (!parsedQuery) {
                throw new Error('Failed to parse category-grouped search query');
            }
            expect(parsedQuery.limit).toBe(10);

            // When the category sections are built
            const [sections] = getSectionsByType(
                SearchUIUtils.getSections({
                    dateFnsLocale: undefined,
                    type: CONST.SEARCH.DATA_TYPES.EXPENSE,
                    data: searchResultsGroupByCategory.data,
                    currentAccountID: 2074551,
                    currentUserEmail: '',
                    translate: translateLocal,
                    formatPhoneNumber,
                    bankAccountList: {},
                    approvalRulesByPolicyID: undefined,
                    groupBy: CONST.SEARCH.GROUP_BY.CATEGORY,
                    conciergeReportID: undefined,
                    convertToDisplayString,
                    reportAttributes: {},
                    queryJSON: {...parsedQuery},
                }),
                SearchUIUtils.isTransactionCategoryGroupListItemType,
            );

            // Then the per-group query drops the limit along with the grouping, so expanding a group
            // shows every transaction in it instead of capping them at the group limit
            const categorySection = sections.at(0);
            if (!categorySection) {
                throw new Error('Expected a category group section');
            }
            expect(categorySection.transactionsQueryJSON?.groupBy).toBeUndefined();
            expect(categorySection.transactionsQueryJSON?.limit).toBeUndefined();
            expect(categorySection.transactionsQueryJSON?.inputQuery).not.toContain('limit:');
        });

        it('should build an approver drill-down for an approver group', () => {
            // Given an approver-grouped query whose limit is meant to bound how many groups are shown
            const parsedQuery = buildSearchQueryJSON(`type:expense group-by:${CONST.SEARCH.GROUP_BY.APPROVER} limit:10`);
            if (!parsedQuery) {
                throw new Error('Failed to parse approver grouped search query');
            }
            expect(parsedQuery.limit).toBe(10);

            // When the approver sections are built
            const [sections] = getSectionsByType(
                SearchUIUtils.getSections({
                    dateFnsLocale: undefined,
                    type: CONST.SEARCH.DATA_TYPES.EXPENSE,
                    data: searchResultsGroupByApprover.data,
                    currentAccountID: 2074551,
                    currentUserEmail: '',
                    translate: translateLocal,
                    formatPhoneNumber,
                    bankAccountList: {},
                    approvalRulesByPolicyID: undefined,
                    groupBy: CONST.SEARCH.GROUP_BY.APPROVER,
                    conciergeReportID: undefined,
                    convertToDisplayString,
                    reportAttributes: {},
                    queryJSON: {...parsedQuery},
                }),
                SearchUIUtils.isTransactionApproverGroupListItemType,
            );

            // Then the per-group query drops the grouping and limit, and filters by the approver as a syntax filter
            const approverSection = sections.at(0);
            if (!approverSection) {
                throw new Error('Expected an approver group section');
            }
            expect(approverSection.transactionsQueryJSON?.groupBy).toBeUndefined();
            expect(approverSection.transactionsQueryJSON?.limit).toBeUndefined();
            expect(approverSection.transactionsQueryJSON?.inputQuery).not.toContain('limit:');
            expect(approverSection.transactionsQueryJSON?.filters).toEqual({
                operator: CONST.SEARCH.SYNTAX_OPERATORS.EQUAL_TO,
                left: CONST.SEARCH.SYNTAX_FILTER_KEYS.APPROVER,
                right: String(groupedApproverAccountID),
            });
        });

        // Every date granularity drills down through the same `buildDateRangeGroupQuery` builder, so they are
        // covered together: a regression that reintroduced `limit` in that one builder would break all five.
        it.each([
            [CONST.SEARCH.GROUP_BY.DAY, searchResultsGroupByDay, SearchUIUtils.isTransactionDayGroupListItemType],
            [CONST.SEARCH.GROUP_BY.WEEK, searchResultsGroupByWeek, SearchUIUtils.isTransactionWeekGroupListItemType],
            [CONST.SEARCH.GROUP_BY.MONTH, searchResultsGroupByMonth, SearchUIUtils.isTransactionMonthGroupListItemType],
            [CONST.SEARCH.GROUP_BY.QUARTER, searchResultsGroupByQuarter, SearchUIUtils.isTransactionQuarterGroupListItemType],
            [CONST.SEARCH.GROUP_BY.YEAR, searchResultsGroupByYear, SearchUIUtils.isTransactionYearGroupListItemType],
        ] as const)('should not carry the group limit into the %s drill-down query', (groupBy, groupSearchResults, isExpectedGroupType) => {
            // Given a date-grouped query whose limit is meant to bound how many groups are shown
            const parsedQuery = buildSearchQueryJSON(`type:expense group-by:${groupBy} limit:10`);
            if (!parsedQuery) {
                throw new Error(`Failed to parse ${groupBy}-grouped search query`);
            }
            expect(parsedQuery.limit).toBe(10);

            // When the date-range sections are built
            const [sections] = SearchUIUtils.getSections({
                dateFnsLocale: undefined,
                type: CONST.SEARCH.DATA_TYPES.EXPENSE,
                data: groupSearchResults.data,
                currentAccountID: 2074551,
                currentUserEmail: '',
                translate: translateLocal,
                formatPhoneNumber,
                bankAccountList: {},
                approvalRulesByPolicyID: undefined,
                groupBy,
                conciergeReportID: undefined,
                convertToDisplayString,
                reportAttributes: {},
                queryJSON: {...parsedQuery},
            });

            // Then the per-group query drops the limit along with the grouping, so expanding a date group
            // shows every transaction in the range instead of capping them at the group limit
            const dateSection = sections.at(0);
            if (!dateSection || !isExpectedGroupType(dateSection)) {
                throw new Error(`Expected a ${groupBy} group section`);
            }
            expect(dateSection.transactionsQueryJSON?.groupBy).toBeUndefined();
            expect(dateSection.transactionsQueryJSON?.limit).toBeUndefined();
            expect(dateSection.transactionsQueryJSON?.inputQuery).not.toContain('limit:');

            // And the date-range filter that defines the group is still present, so dropping `limit` did not
            // widen the drill-down beyond the bar the user clicked
            expect(dateSection.transactionsQueryJSON?.inputQuery).toContain('date>=');
            expect(dateSection.transactionsQueryJSON?.inputQuery).toContain('date<=');
        });

        it('should match a day group using created when modifiedCreated is empty', () => {
            const dayGroup: TransactionDayGroupListItemType = {
                day: '2026-09-15',
                count: 1,
                currency: 'USD',
                total: 100,
                groupedBy: CONST.SEARCH.GROUP_BY.DAY,
                formattedDay: 'September 15, 2026',
                shortFormattedDay: 'Sep 15, 26',
                lineChartFormattedDay: 'Sep 15',
                transactions: [],
                transactionsQueryJSON: undefined,
                keyForList: 'group_2026-09-15',
            };
            const transaction = createMock<OnyxTypes.Transaction>({
                created: '2026-09-15 12:00:00',
                modifiedCreated: '',
            });

            expect(SearchUIUtils.isTransactionMatchWithGroupItem(transaction, dayGroup, CONST.SEARCH.GROUP_BY.DAY)).toBe(true);
        });

        it('should return getMonthSections result when type is EXPENSE and groupBy is month', () => {
            const transactionMonthGroupListItems: TransactionMonthGroupListItemType[] = [
                {
                    year: 2026,
                    month: 1,
                    count: 5,
                    currency: 'USD',
                    total: 250,
                    groupedBy: CONST.SEARCH.GROUP_BY.MONTH,
                    formattedMonth: 'January 2026',
                    shortFormattedMonth: 'Jan 26',
                    sortKey: 202601,
                    transactions: [],
                    transactionsQueryJSON: undefined,
                    keyForList: 'group_2026_1',
                },
                {
                    year: 2025,
                    month: 12,
                    count: 3,
                    currency: 'USD',
                    total: 75,
                    groupedBy: CONST.SEARCH.GROUP_BY.MONTH,
                    formattedMonth: 'December 2025',
                    shortFormattedMonth: 'Dec 25',
                    sortKey: 202512,
                    transactions: [],
                    transactionsQueryJSON: undefined,
                    keyForList: 'group_2025_12',
                },
            ];

            expect(
                SearchUIUtils.getSections({
                    dateFnsLocale: undefined,
                    type: CONST.SEARCH.DATA_TYPES.EXPENSE,
                    data: searchResultsGroupByMonth.data,
                    currentAccountID: 2074551,
                    currentUserEmail: '',
                    translate: translateLocal,
                    formatPhoneNumber,
                    bankAccountList: {},
                    approvalRulesByPolicyID: undefined,
                    groupBy: CONST.SEARCH.GROUP_BY.MONTH,
                    conciergeReportID: undefined,
                    convertToDisplayString,
                    reportAttributes: {},
                })[0],
            ).toStrictEqual(transactionMonthGroupListItems);
        });

        it('should format month names correctly', () => {
            const dataWithDifferentMonths: OnyxTypes.SearchResults['data'] = {
                personalDetailsList: {},
                [`${CONST.SEARCH.GROUP_PREFIX}2026_1` as const]: {
                    year: 2026,
                    month: 1,
                    count: 2,
                    currency: 'USD',
                    total: 50,
                },
                [`${CONST.SEARCH.GROUP_PREFIX}2026_6` as const]: {
                    year: 2026,
                    month: 6,
                    count: 1,
                    currency: 'USD',
                    total: 25,
                },
            };

            const [result] = getSectionsByType(
                SearchUIUtils.getSections({
                    dateFnsLocale: undefined,
                    type: CONST.SEARCH.DATA_TYPES.EXPENSE,
                    data: dataWithDifferentMonths,
                    currentAccountID: 2074551,
                    currentUserEmail: '',
                    translate: translateLocal,
                    formatPhoneNumber,
                    bankAccountList: {},
                    approvalRulesByPolicyID: undefined,
                    groupBy: CONST.SEARCH.GROUP_BY.MONTH,
                    conciergeReportID: undefined,
                    convertToDisplayString,
                    reportAttributes: {},
                }),
                SearchUIUtils.isTransactionMonthGroupListItemType,
            );

            expect(result).toHaveLength(2);
            expect(result.some((item) => item.formattedMonth === 'January 2026')).toBe(true);
            expect(result.some((item) => item.formattedMonth === 'June 2026')).toBe(true);
        });

        it('should skip a month group outside 1-12', () => {
            // Given a month 13 group, which would otherwise get a "January 2027" label and no query to open
            const dataWithInvalidMonth: OnyxTypes.SearchResults['data'] = {
                personalDetailsList: {},
                [`${CONST.SEARCH.GROUP_PREFIX}2026_1` as const]: {year: 2026, month: 1, count: 2, currency: 'USD', total: 50},
                [`${CONST.SEARCH.GROUP_PREFIX}2026_13` as const]: {year: 2026, month: 13, count: 1, currency: 'USD', total: 25},
            };

            // When the month sections are built
            const [result] = getSectionsByType(
                SearchUIUtils.getSections({
                    dateFnsLocale: undefined,
                    type: CONST.SEARCH.DATA_TYPES.EXPENSE,
                    data: dataWithInvalidMonth,
                    currentAccountID: 2074551,
                    currentUserEmail: '',
                    translate: translateLocal,
                    formatPhoneNumber,
                    bankAccountList: {},
                    approvalRulesByPolicyID: undefined,
                    groupBy: CONST.SEARCH.GROUP_BY.MONTH,
                    conciergeReportID: undefined,
                    convertToDisplayString,
                    reportAttributes: {},
                }),
                SearchUIUtils.isTransactionMonthGroupListItemType,
            );

            // Then only the real month gets a section, the same way week skips a group it can't place
            expect(result.map((item) => item.keyForList)).toEqual([`${CONST.SEARCH.GROUP_PREFIX}2026_1`]);
        });

        it('should skip a quarter group outside 1-4', () => {
            // Given a quarter 5 group, which would otherwise get a rolled-over label and no query to open
            const dataWithInvalidQuarter: OnyxTypes.SearchResults['data'] = {
                personalDetailsList: {},
                [`${CONST.SEARCH.GROUP_PREFIX}2026_1` as const]: {year: 2026, quarter: 1, count: 2, currency: 'USD', total: 50},
                [`${CONST.SEARCH.GROUP_PREFIX}2026_5` as const]: {year: 2026, quarter: 5, count: 1, currency: 'USD', total: 25},
            };

            // When the quarter sections are built
            const [result] = getSectionsByType(
                SearchUIUtils.getSections({
                    dateFnsLocale: undefined,
                    type: CONST.SEARCH.DATA_TYPES.EXPENSE,
                    data: dataWithInvalidQuarter,
                    currentAccountID: 2074551,
                    currentUserEmail: '',
                    translate: translateLocal,
                    formatPhoneNumber,
                    bankAccountList: {},
                    approvalRulesByPolicyID: undefined,
                    groupBy: CONST.SEARCH.GROUP_BY.QUARTER,
                    conciergeReportID: undefined,
                    convertToDisplayString,
                    reportAttributes: {},
                }),
                SearchUIUtils.isTransactionQuarterGroupListItemType,
            );

            // Then only the real quarter gets a section
            expect(result.map((item) => item.keyForList)).toEqual([`${CONST.SEARCH.GROUP_PREFIX}2026_1`]);
        });

        it('should leave the year out of short labels when every month falls in the same year', () => {
            // Given months that all fall in 2026, so a year on every chart axis label would repeat the same information
            const dataInOneYear: OnyxTypes.SearchResults['data'] = {
                personalDetailsList: {},
                [`${CONST.SEARCH.GROUP_PREFIX}2026_1` as const]: {year: 2026, month: 1, count: 2, currency: 'USD', total: 50},
                [`${CONST.SEARCH.GROUP_PREFIX}2026_6` as const]: {year: 2026, month: 6, count: 1, currency: 'USD', total: 25},
            };

            // When the month sections are built
            const [result] = getSectionsByType(
                SearchUIUtils.getSections({
                    dateFnsLocale: undefined,
                    type: CONST.SEARCH.DATA_TYPES.EXPENSE,
                    data: dataInOneYear,
                    currentAccountID: 2074551,
                    currentUserEmail: '',
                    translate: translateLocal,
                    formatPhoneNumber,
                    bankAccountList: {},
                    approvalRulesByPolicyID: undefined,
                    groupBy: CONST.SEARCH.GROUP_BY.MONTH,
                    conciergeReportID: undefined,
                    convertToDisplayString,
                    reportAttributes: {},
                }),
                SearchUIUtils.isTransactionMonthGroupListItemType,
            );

            // Then the short labels drop the year while the full labels, used by the tooltip, keep it
            expect(result.map((item) => item.shortFormattedMonth)).toEqual(['Jan', 'Jun']);
            expect(result.map((item) => item.formattedMonth)).toEqual(['January 2026', 'June 2026']);
        });

        it('should leave the year out of short week labels when every week falls in the same year', () => {
            // Given weeks that all fall in 2026
            const dataInOneYear: OnyxTypes.SearchResults['data'] = {
                personalDetailsList: {},
                [`${CONST.SEARCH.GROUP_PREFIX}2026-01-25` as const]: {week: '2026-01-25', count: 5, currency: 'USD', total: 250},
                [`${CONST.SEARCH.GROUP_PREFIX}2026-02-01` as const]: {week: '2026-02-01', count: 3, currency: 'USD', total: 75},
            };

            // When the week sections are built
            const [result] = getSectionsByType(
                SearchUIUtils.getSections({
                    dateFnsLocale: undefined,
                    type: CONST.SEARCH.DATA_TYPES.EXPENSE,
                    data: dataInOneYear,
                    currentAccountID: 2074551,
                    currentUserEmail: '',
                    translate: translateLocal,
                    formatPhoneNumber,
                    bankAccountList: {},
                    approvalRulesByPolicyID: undefined,
                    groupBy: CONST.SEARCH.GROUP_BY.WEEK,
                    conciergeReportID: undefined,
                    convertToDisplayString,
                    reportAttributes: {},
                }),
                SearchUIUtils.isTransactionWeekGroupListItemType,
            );

            // Then the short labels show only the date range, without the year
            expect(result.map((item) => item.shortFormattedWeek)).toEqual(['Jan 25\u2009–\u200931', 'Feb 1\u2009–\u20097']);
        });

        it('should leave the year out of short week labels when the date filter trims the first week to the new year', () => {
            // Given a search starting Jan 1, whose first week starts in December but only shows its 2026 days
            const parsedQuery = buildSearchQueryJSON('type:expense group-by:week date>=2026-01-01');
            if (!parsedQuery) {
                throw new Error('Expected a parsed query');
            }
            const data: OnyxTypes.SearchResults['data'] = {
                personalDetailsList: {},
                [`${CONST.SEARCH.GROUP_PREFIX}2025-12-28` as const]: {week: '2025-12-28', count: 5, currency: 'USD', total: 250},
                [`${CONST.SEARCH.GROUP_PREFIX}2026-01-04` as const]: {week: '2026-01-04', count: 3, currency: 'USD', total: 75},
            };

            // When the week sections are built
            const [result] = getSectionsByType(
                SearchUIUtils.getSections({
                    dateFnsLocale: undefined,
                    type: CONST.SEARCH.DATA_TYPES.EXPENSE,
                    data,
                    currentAccountID: 2074551,
                    currentUserEmail: '',
                    translate: translateLocal,
                    formatPhoneNumber,
                    bankAccountList: {},
                    approvalRulesByPolicyID: undefined,
                    groupBy: CONST.SEARCH.GROUP_BY.WEEK,
                    conciergeReportID: undefined,
                    convertToDisplayString,
                    reportAttributes: {},
                    queryJSON: parsedQuery,
                }),
                SearchUIUtils.isTransactionWeekGroupListItemType,
            );

            // Then the December days don't count, so no label shows the year
            expect(result.map((item) => item.shortFormattedWeek)).toEqual(['Jan 1\u2009–\u20093', 'Jan 4\u2009–\u200910']);
        });

        it('should calculate sortKey correctly for month groups', () => {
            const [result] = getSectionsByType(
                SearchUIUtils.getSections({
                    dateFnsLocale: undefined,
                    type: CONST.SEARCH.DATA_TYPES.EXPENSE,
                    data: searchResultsGroupByMonth.data,
                    currentAccountID: 2074551,
                    currentUserEmail: '',
                    translate: translateLocal,
                    formatPhoneNumber,
                    bankAccountList: {},
                    approvalRulesByPolicyID: undefined,
                    groupBy: CONST.SEARCH.GROUP_BY.MONTH,
                    conciergeReportID: undefined,
                    convertToDisplayString,
                    reportAttributes: {},
                }),
                SearchUIUtils.isTransactionMonthGroupListItemType,
            );

            expect(result).toHaveLength(2);
            expect(result.some((item) => item.sortKey === 202601)).toBe(true);
            expect(result.some((item) => item.sortKey === 202512)).toBe(true);
        });

        it('should return isTransactionMonthGroupListItemType true for month group items', () => {
            const monthItem: TransactionMonthGroupListItemType = {
                year: 2026,
                month: 1,
                count: 5,
                currency: 'USD',
                total: 250,
                groupedBy: CONST.SEARCH.GROUP_BY.MONTH,
                formattedMonth: 'January 2026',
                shortFormattedMonth: 'Jan 26',
                sortKey: 202601,
                transactions: [],
                transactionsQueryJSON: undefined,
                keyForList: 'group_2026_1',
            };

            expect(SearchUIUtils.isTransactionMonthGroupListItemType(monthItem)).toBe(true);
        });

        it('should return isTransactionWeekGroupListItemType true for week group items', () => {
            const weekItem: TransactionWeekGroupListItemType = {
                week: '2026-01-25',
                count: 5,
                currency: 'USD',
                total: 250,
                groupedBy: CONST.SEARCH.GROUP_BY.WEEK,
                formattedWeek: 'Jan 25\u2009–\u200931, 2026',
                shortFormattedWeek: COMPACT_DATE_RANGE_FORMATTER.formatRange(new Date('2026-01-25T00:00:00Z'), new Date('2026-01-31T00:00:00Z')),
                lineChartFormattedWeek: DateUtils.getShortFormattedDayForSearch('2026-01-25', undefined, new Date().getFullYear() !== 2026),
                transactions: [],
                transactionsQueryJSON: undefined,
                keyForList: '2026-01-25-01-25',
            };

            expect(SearchUIUtils.isTransactionWeekGroupListItemType(weekItem)).toBe(true);
        });

        const [memberGroup] = transactionMemberGroupListItems;
        const [cardGroup] = transactionCardGroupListItems;
        const {transactions: memberTransactions, ...memberRowWithoutTransactions} = memberGroup;
        const {transactions: cardTransactions, ...cardRowWithoutTransactions} = cardGroup;

        it.each([
            {row: 'a From group', item: memberGroup, isMemberGroup: true, isCardGroup: false},
            {row: 'a Card group', item: cardGroup, isMemberGroup: false, isCardGroup: true},
            {row: 'a From row with no transactions', item: memberRowWithoutTransactions, isMemberGroup: false, isCardGroup: false},
            {row: 'a Card row with no transactions', item: cardRowWithoutTransactions, isMemberGroup: false, isCardGroup: false},
        ])('should tell From and Card group rows apart for $row', ({item, isMemberGroup, isCardGroup}) => {
            // Given a Search row, which the group list item renders as a From or Card header only when the matching guard passes

            // When both guards check the same row, so a guard that also accepts the other grouping fails the row of that grouping
            const isMember = SearchUIUtils.isTransactionMemberGroupListItemType(item);
            const isCard = SearchUIUtils.isTransactionCardGroupListItemType(item);

            // Then only the guard for the row's own grouping passes, and neither passes for a row without transactions, because it is not a group row
            expect(isMember).toBe(isMemberGroup);
            expect(isCard).toBe(isCardGroup);
        });

        it('should return getYearSections result when type is EXPENSE and groupBy is year', () => {
            const transactionYearGroupListItems: TransactionYearGroupListItemType[] = [
                {
                    year: 2026,
                    count: 5,
                    currency: 'USD',
                    total: 250,
                    groupedBy: CONST.SEARCH.GROUP_BY.YEAR,
                    formattedYear: '2026',
                    sortKey: 2026,
                    transactions: [],
                    transactionsQueryJSON: undefined,
                    keyForList: 'group_2026',
                },
                {
                    year: 2025,
                    count: 3,
                    currency: 'USD',
                    total: 75,
                    groupedBy: CONST.SEARCH.GROUP_BY.YEAR,
                    formattedYear: '2025',
                    sortKey: 2025,
                    transactions: [],
                    transactionsQueryJSON: undefined,
                    keyForList: 'group_2025',
                },
            ];

            expect(
                SearchUIUtils.getSections({
                    dateFnsLocale: undefined,
                    type: CONST.SEARCH.DATA_TYPES.EXPENSE,
                    data: searchResultsGroupByYear.data,
                    currentAccountID: 2074551,
                    currentUserEmail: '',
                    translate: translateLocal,
                    formatPhoneNumber,
                    bankAccountList: {},
                    approvalRulesByPolicyID: undefined,
                    groupBy: CONST.SEARCH.GROUP_BY.YEAR,
                    conciergeReportID: undefined,
                    convertToDisplayString,
                    reportAttributes: {},
                })[0],
            ).toStrictEqual(transactionYearGroupListItems);
        });

        it('should format year names correctly', () => {
            const dataWithDifferentYears: OnyxTypes.SearchResults['data'] = {
                personalDetailsList: {},
                [`${CONST.SEARCH.GROUP_PREFIX}2026` as const]: {
                    year: 2026,
                    count: 2,
                    currency: 'USD',
                    total: 50,
                },
                [`${CONST.SEARCH.GROUP_PREFIX}2024` as const]: {
                    year: 2024,
                    count: 1,
                    currency: 'USD',
                    total: 25,
                },
            };

            const [result] = getSectionsByType(
                SearchUIUtils.getSections({
                    dateFnsLocale: undefined,
                    type: CONST.SEARCH.DATA_TYPES.EXPENSE,
                    data: dataWithDifferentYears,
                    currentAccountID: 2074551,
                    currentUserEmail: '',
                    translate: translateLocal,
                    formatPhoneNumber,
                    bankAccountList: {},
                    approvalRulesByPolicyID: undefined,
                    groupBy: CONST.SEARCH.GROUP_BY.YEAR,
                    conciergeReportID: undefined,
                    convertToDisplayString,
                    reportAttributes: {},
                }),
                SearchUIUtils.isTransactionYearGroupListItemType,
            );

            expect(result).toHaveLength(2);
            expect(result.some((item) => item.formattedYear === '2026')).toBe(true);
            expect(result.some((item) => item.formattedYear === '2024')).toBe(true);
        });

        it('should calculate sortKey correctly for year groups', () => {
            const [result] = getSectionsByType(
                SearchUIUtils.getSections({
                    dateFnsLocale: undefined,
                    type: CONST.SEARCH.DATA_TYPES.EXPENSE,
                    data: searchResultsGroupByYear.data,
                    currentAccountID: 2074551,
                    currentUserEmail: '',
                    translate: translateLocal,
                    formatPhoneNumber,
                    bankAccountList: {},
                    approvalRulesByPolicyID: undefined,
                    groupBy: CONST.SEARCH.GROUP_BY.YEAR,
                    conciergeReportID: undefined,
                    convertToDisplayString,
                    reportAttributes: {},
                }),
                SearchUIUtils.isTransactionYearGroupListItemType,
            );

            expect(result).toHaveLength(2);
            expect(result.some((item) => item.sortKey === 2026)).toBe(true);
            expect(result.some((item) => item.sortKey === 2025)).toBe(true);
        });

        it('should return isTransactionYearGroupListItemType true for year group items', () => {
            const yearItem: TransactionYearGroupListItemType = {
                year: 2026,
                count: 5,
                currency: 'USD',
                total: 250,
                groupedBy: CONST.SEARCH.GROUP_BY.YEAR,
                formattedYear: '2026',
                sortKey: 2026,
                transactions: [],
                transactionsQueryJSON: undefined,
                keyForList: '2026',
            };

            expect(SearchUIUtils.isTransactionYearGroupListItemType(yearItem)).toBe(true);
        });

        it('should apply date filter when expanding year group', () => {
            // Test that adjustTimeRangeToDateFilters correctly applies a date filter
            // when expanding a year group (e.g., date >= 2025-12-01)
            const yearDateRange = {start: '2025-01-01', end: '2025-12-31'};
            const dateFilter = {
                key: CONST.SEARCH.SYNTAX_FILTER_KEYS.DATE,
                filters: [
                    {
                        operator: CONST.SEARCH.SYNTAX_OPERATORS.GREATER_THAN_OR_EQUAL_TO,
                        value: '2025-12-01',
                    },
                ],
            };

            const result = SearchUIUtils.adjustTimeRangeToDateFilters(yearDateRange, [dateFilter]);

            // The start date should be adjusted to 2025-12-01 (the filter limit)
            // instead of 2025-01-01 (the year start)
            expect(result.start).toBe('2025-12-01');
            // The end date should remain 2025-12-31 (the year end)
            expect(result.end).toBe('2025-12-31');
        });

        it('should apply date filter with both start and end limits when expanding year group', () => {
            // Test that adjustTimeRangeToDateFilters correctly applies both start and end date filters
            const yearDateRange = {start: '2025-01-01', end: '2025-12-31'};
            const dateFilter = {
                key: CONST.SEARCH.SYNTAX_FILTER_KEYS.DATE,
                filters: [
                    {
                        operator: CONST.SEARCH.SYNTAX_OPERATORS.GREATER_THAN_OR_EQUAL_TO,
                        value: '2025-06-15',
                    },
                    {
                        operator: CONST.SEARCH.SYNTAX_OPERATORS.LOWER_THAN_OR_EQUAL_TO,
                        value: '2025-09-30',
                    },
                ],
            };

            const result = SearchUIUtils.adjustTimeRangeToDateFilters(yearDateRange, [dateFilter]);

            // The start date should be adjusted to 2025-06-15 (the filter limit)
            expect(result.start).toBe('2025-06-15');
            // The end date should be adjusted to 2025-09-30 (the filter limit)
            expect(result.end).toBe('2025-09-30');
        });

        it('should return original time range when no date filter is provided', () => {
            const yearDateRange = {start: '2025-01-01', end: '2025-12-31'};

            const result = SearchUIUtils.adjustTimeRangeToDateFilters(yearDateRange, undefined);

            // Should return the original year date range unchanged
            expect(result.start).toBe('2025-01-01');
            expect(result.end).toBe('2025-12-31');
        });

        it('should apply date filter when expanding month group', () => {
            // Test that adjustTimeRangeToDateFilters correctly applies a date filter
            // when expanding a month group (e.g., date >= 2025-12-15)
            const monthDateRange = {start: '2025-12-01', end: '2025-12-31'};
            const dateFilter = {
                key: CONST.SEARCH.SYNTAX_FILTER_KEYS.DATE,
                filters: [
                    {
                        operator: CONST.SEARCH.SYNTAX_OPERATORS.GREATER_THAN_OR_EQUAL_TO,
                        value: '2025-12-15',
                    },
                ],
            };

            const result = SearchUIUtils.adjustTimeRangeToDateFilters(monthDateRange, [dateFilter]);

            // The start date should be adjusted to 2025-12-15 (the filter limit)
            // instead of 2025-12-01 (the month start)
            expect(result.start).toBe('2025-12-15');
            // The end date should remain 2025-12-31 (the month end)
            expect(result.end).toBe('2025-12-31');
        });

        it('should apply date filter with both start and end limits when expanding month group', () => {
            // Test that adjustTimeRangeToDateFilters correctly applies both start and end date filters
            const monthDateRange = {start: '2025-06-01', end: '2025-06-30'};
            const dateFilter = {
                key: CONST.SEARCH.SYNTAX_FILTER_KEYS.DATE,
                filters: [
                    {
                        operator: CONST.SEARCH.SYNTAX_OPERATORS.GREATER_THAN_OR_EQUAL_TO,
                        value: '2025-06-10',
                    },
                    {
                        operator: CONST.SEARCH.SYNTAX_OPERATORS.LOWER_THAN_OR_EQUAL_TO,
                        value: '2025-06-20',
                    },
                ],
            };

            const result = SearchUIUtils.adjustTimeRangeToDateFilters(monthDateRange, [dateFilter]);

            // The start date should be adjusted to 2025-06-10 (the filter limit)
            expect(result.start).toBe('2025-06-10');
            // The end date should be adjusted to 2025-06-20 (the filter limit)
            expect(result.end).toBe('2025-06-20');
        });

        it('should apply date filter when expanding quarter group', () => {
            // Test that adjustTimeRangeToDateFilters correctly applies a date filter
            // when expanding a quarter group (e.g., date >= 2025-09-15)
            const quarterDateRange = {start: '2025-07-01', end: '2025-09-30'};
            const dateFilter = {
                key: CONST.SEARCH.SYNTAX_FILTER_KEYS.DATE,
                filters: [
                    {
                        operator: CONST.SEARCH.SYNTAX_OPERATORS.GREATER_THAN_OR_EQUAL_TO,
                        value: '2025-09-15',
                    },
                ],
            };

            const result = SearchUIUtils.adjustTimeRangeToDateFilters(quarterDateRange, [dateFilter]);

            // The start date should be adjusted to 2025-09-15 (the filter limit)
            // instead of 2025-07-01 (the quarter start)
            expect(result.start).toBe('2025-09-15');
            // The end date should remain 2025-09-30 (the quarter end)
            expect(result.end).toBe('2025-09-30');
        });

        it('should apply date filter with both start and end limits when expanding quarter group', () => {
            // Test that adjustTimeRangeToDateFilters correctly applies both start and end date filters
            const quarterDateRange = {start: '2025-04-01', end: '2025-06-30'};
            const dateFilter = {
                key: CONST.SEARCH.SYNTAX_FILTER_KEYS.DATE,
                filters: [
                    {
                        operator: CONST.SEARCH.SYNTAX_OPERATORS.GREATER_THAN_OR_EQUAL_TO,
                        value: '2025-05-10',
                    },
                    {
                        operator: CONST.SEARCH.SYNTAX_OPERATORS.LOWER_THAN_OR_EQUAL_TO,
                        value: '2025-06-20',
                    },
                ],
            };

            const result = SearchUIUtils.adjustTimeRangeToDateFilters(quarterDateRange, [dateFilter]);

            // The start date should be adjusted to 2025-05-10 (the filter limit)
            expect(result.start).toBe('2025-05-10');
            // The end date should be adjusted to 2025-06-20 (the filter limit)
            expect(result.end).toBe('2025-06-20');
        });

        // These tests use LAST_MONTH date preset which resolves relative to the current date,
        // so we freeze the clock to February 2026 to ensure LAST_MONTH always means January 2026.
        describe('date preset intersection with frozen clock', () => {
            beforeEach(() => {
                jest.useFakeTimers();
                jest.setSystemTime(new Date('2026-02-15T12:00:00Z'));
            });

            afterEach(() => {
                jest.useRealTimers();
            });

            it('should intersect date preset with additional constraints instead of overwriting', () => {
                // Test that when combining a date preset (EQUAL_TO) with additional constraints,
                // we intersect the ranges (take max for start, min for end) rather than overwriting
                const yearDateRange = {start: '2026-01-01', end: '2026-12-31'};
                const dateFilter = {
                    key: CONST.SEARCH.SYNTAX_FILTER_KEYS.DATE,
                    filters: [
                        {
                            operator: CONST.SEARCH.SYNTAX_OPERATORS.EQUAL_TO,
                            value: CONST.SEARCH.DATE_PRESETS.LAST_MONTH, // January 2026: 2026-01-01 to 2026-01-31
                        },
                        {
                            operator: CONST.SEARCH.SYNTAX_OPERATORS.GREATER_THAN_OR_EQUAL_TO,
                            value: '2025-04-01', // Earlier than preset start
                        },
                    ],
                };

                const result = SearchUIUtils.adjustTimeRangeToDateFilters(yearDateRange, [dateFilter]);

                // Should intersect: max(preset start, constraint start) = max(2026-01-01, 2025-04-01) = 2026-01-01
                // The preset start should be preserved, not overwritten by the earlier constraint
                expect(result.start).toBe('2026-01-01');
                // End should remain the preset end (2026-01-31)
                expect(result.end).toBe('2026-01-31');
            });

            it('should intersect date preset end limit with additional constraints', () => {
                // Test that when combining a date preset with an end constraint,
                // we take the minimum (earliest) end date to intersect ranges
                const yearDateRange = {start: '2026-01-01', end: '2026-12-31'};
                const dateFilter = {
                    key: CONST.SEARCH.SYNTAX_FILTER_KEYS.DATE,
                    filters: [
                        {
                            operator: CONST.SEARCH.SYNTAX_OPERATORS.EQUAL_TO,
                            value: CONST.SEARCH.DATE_PRESETS.LAST_MONTH, // January 2026: 2026-01-01 to 2026-01-31
                        },
                        {
                            operator: CONST.SEARCH.SYNTAX_OPERATORS.LOWER_THAN_OR_EQUAL_TO,
                            value: '2026-01-15', // Earlier than preset end
                        },
                    ],
                };

                const result = SearchUIUtils.adjustTimeRangeToDateFilters(yearDateRange, [dateFilter]);

                // Start should remain the preset start (2026-01-01)
                expect(result.start).toBe('2026-01-01');
                // Should intersect: min(preset end, constraint end) = min(2026-01-31, 2026-01-15) = 2026-01-15
                // The constraint end should be used (earlier date)
                expect(result.end).toBe('2026-01-15');
            });

            it('should resolve LAST_12_MONTHS preset to span the current month and 11 preceding months', () => {
                const range = getDateRangeForPreset(CONST.SEARCH.DATE_PRESETS.LAST_12_MONTHS);

                // Clock is frozen at 2026-02-15, so last 12 months = March 2025 through February 2026
                expect(range.start).toBe('2025-03-01');
                expect(range.end).toBe('2026-02-28');
            });

            it('should resolve the calendar and rolling presets around the frozen date', () => {
                // Given the clock frozen at Sunday 2026-02-15, the first day of its week and the middle of Q1
                const expectedRanges: Array<[SearchDatePreset, {start: string; end: string}]> = [
                    [CONST.SEARCH.DATE_PRESETS.THIS_WEEK, {start: '2026-02-15', end: '2026-02-21'}],
                    [CONST.SEARCH.DATE_PRESETS.LAST_WEEK, {start: '2026-02-08', end: '2026-02-14'}],
                    [CONST.SEARCH.DATE_PRESETS.THIS_QUARTER, {start: '2026-01-01', end: '2026-03-31'}],
                    [CONST.SEARCH.DATE_PRESETS.LAST_QUARTER, {start: '2025-10-01', end: '2025-12-31'}],
                    [CONST.SEARCH.DATE_PRESETS.THIS_YEAR, {start: '2026-01-01', end: '2026-12-31'}],
                    [CONST.SEARCH.DATE_PRESETS.YEAR_TO_DATE, {start: '2026-01-01', end: '2026-12-31'}],
                    [CONST.SEARCH.DATE_PRESETS.LAST_YEAR, {start: '2025-01-01', end: '2025-12-31'}],
                    [CONST.SEARCH.DATE_PRESETS.LAST_30_DAYS, {start: '2026-01-17', end: '2026-02-15'}],
                    [CONST.SEARCH.DATE_PRESETS.LAST_90_DAYS, {start: '2025-11-18', end: '2026-02-15'}],
                    [CONST.SEARCH.DATE_PRESETS.LAST_6_MONTHS, {start: '2025-09-01', end: '2026-02-28'}],
                ];

                for (const [preset, expectedRange] of expectedRanges) {
                    // When each preset is resolved
                    const range = getDateRangeForPreset(preset);

                    // Then current periods run to the end of the period, previous periods cover the whole period, rolling day ranges end today,
                    // and the deprecated year to date matches this year
                    expect(range).toEqual(expectedRange);
                }
            });

            it('should start weeks on Sunday even when the locale starts them on Monday', () => {
                // Given a date-fns default locale whose weeks start on Monday, as some app languages set
                setDefaultOptions({weekStartsOn: 1});

                // When the week presets are resolved
                const thisWeek = getDateRangeForPreset(CONST.SEARCH.DATE_PRESETS.THIS_WEEK);
                const lastWeek = getDateRangeForPreset(CONST.SEARCH.DATE_PRESETS.LAST_WEEK);
                setDefaultOptions({weekStartsOn: 0});

                // Then they still match the Sunday-based week buckets of group-by:week
                expect(thisWeek).toEqual({start: '2026-02-15', end: '2026-02-21'});
                expect(lastWeek).toEqual({start: '2026-02-08', end: '2026-02-14'});
            });
        });

        it('should correctly intersect multiple date filters (GREATER_THAN and LOWER_THAN) when expanding quarter groups', () => {
            // This verifies that both date filters are respected when expanding quarter groups
            const quarterDateRange = {start: '2026-01-01', end: '2026-03-31'};
            const dateFilter = {
                key: CONST.SEARCH.SYNTAX_FILTER_KEYS.DATE,
                filters: [
                    {
                        operator: CONST.SEARCH.SYNTAX_OPERATORS.GREATER_THAN,
                        value: '2025-12-02',
                    },
                    {
                        operator: CONST.SEARCH.SYNTAX_OPERATORS.LOWER_THAN,
                        value: '2026-02-02',
                    },
                ],
            };

            const result = SearchUIUtils.adjustTimeRangeToDateFilters(quarterDateRange, [dateFilter]);

            // The start date should be adjusted to 2025-12-03 (GREATER_THAN 2025-12-02 means >= 2025-12-03)
            // But since quarter starts at 2026-01-01, we take the max: max(2026-01-01, 2025-12-03) = 2026-01-01
            expect(result.start).toBe('2026-01-01');
            // The end date should be adjusted to 2026-02-01 (LOWER_THAN 2026-02-02 means <= 2026-02-01)
            // And we take the min: min(2026-03-31, 2026-02-01) = 2026-02-01
            expect(result.end).toBe('2026-02-01');
        });

        it('should correctly intersect GREATER_THAN and LOWER_THAN filters that narrow the range', () => {
            // Test case where both filters narrow down a quarter range
            const quarterDateRange = {start: '2025-10-01', end: '2025-12-31'};
            const dateFilter = {
                key: CONST.SEARCH.SYNTAX_FILTER_KEYS.DATE,
                filters: [
                    {
                        operator: CONST.SEARCH.SYNTAX_OPERATORS.GREATER_THAN,
                        value: '2025-12-02',
                    },
                    {
                        operator: CONST.SEARCH.SYNTAX_OPERATORS.LOWER_THAN,
                        value: '2026-02-02',
                    },
                ],
            };

            const result = SearchUIUtils.adjustTimeRangeToDateFilters(quarterDateRange, [dateFilter]);

            // The start date should be adjusted to 2025-12-03 (GREATER_THAN 2025-12-02 means >= 2025-12-03)
            expect(result.start).toBe('2025-12-03');
            // The end date should be adjusted to 2025-12-31 (quarter end, since 2026-02-01 is outside the quarter)
            // We take min(2025-12-31, 2026-02-01) = 2025-12-31
            expect(result.end).toBe('2025-12-31');
        });

        it('should handle multiple date filter objects when multiple date filters exist in flatFilters', () => {
            // Test that adjustTimeRangeToDateFilters correctly merges and processes multiple date filter objects
            // This simulates the scenario where date>2025-12-02 and date<2026-02-02 are stored as separate filter objects
            const quarterDateRange = {start: '2026-01-01', end: '2026-03-31'};
            const flatFilters = [
                {
                    key: CONST.SEARCH.SYNTAX_FILTER_KEYS.DATE,
                    filters: [
                        {
                            operator: CONST.SEARCH.SYNTAX_OPERATORS.GREATER_THAN,
                            value: '2025-12-02',
                        },
                    ],
                },
                {
                    key: CONST.SEARCH.SYNTAX_FILTER_KEYS.DATE,
                    filters: [
                        {
                            operator: CONST.SEARCH.SYNTAX_OPERATORS.LOWER_THAN,
                            value: '2026-02-02',
                        },
                    ],
                },
            ];

            const result = SearchUIUtils.adjustTimeRangeToDateFilters(quarterDateRange, flatFilters);

            // The start date should be adjusted to 2026-01-01 (quarter start, since 2025-12-03 is before the quarter)
            expect(result.start).toBe('2026-01-01');
            // The end date should be adjusted to 2026-02-01 (LOWER_THAN 2026-02-02 means <= 2026-02-01)
            expect(result.end).toBe('2026-02-01');
        });

        it('should return getQuarterSections result when type is EXPENSE and groupBy is quarter', () => {
            const transactionQuarterGroupListItems: TransactionQuarterGroupListItemType[] = [
                {
                    year: 2026,
                    quarter: 1,
                    count: 5,
                    currency: 'USD',
                    total: 250,
                    groupedBy: CONST.SEARCH.GROUP_BY.QUARTER,
                    formattedQuarter: 'Q1 2026 (Jan 1\u2009–\u2009Mar 31)',
                    shortFormattedQuarter: 'Q1 ’26',
                    sortKey: 20261,
                    transactions: [],
                    transactionsQueryJSON: undefined,
                    keyForList: 'group_2026_1',
                },
                {
                    year: 2025,
                    quarter: 4,
                    count: 3,
                    currency: 'USD',
                    total: 75,
                    groupedBy: CONST.SEARCH.GROUP_BY.QUARTER,
                    formattedQuarter: 'Q4 2025 (Oct 1\u2009–\u2009Dec 31)',
                    shortFormattedQuarter: 'Q4 ’25',
                    sortKey: 20254,
                    transactions: [],
                    transactionsQueryJSON: undefined,
                    keyForList: 'group_2025_4',
                },
            ];

            expect(
                SearchUIUtils.getSections({
                    dateFnsLocale: undefined,
                    type: CONST.SEARCH.DATA_TYPES.EXPENSE,
                    data: searchResultsGroupByQuarter.data,
                    currentAccountID: 2074551,
                    currentUserEmail: '',
                    translate: translateLocal,
                    formatPhoneNumber,
                    bankAccountList: {},
                    approvalRulesByPolicyID: undefined,
                    groupBy: CONST.SEARCH.GROUP_BY.QUARTER,
                    conciergeReportID: undefined,
                    convertToDisplayString,
                    reportAttributes: {},
                })[0],
            ).toStrictEqual(transactionQuarterGroupListItems);
        });

        it('should format quarter names correctly', () => {
            const dataWithDifferentQuarters: OnyxTypes.SearchResults['data'] = {
                personalDetailsList: {},
                [`${CONST.SEARCH.GROUP_PREFIX}2026_1` as const]: {
                    year: 2026,
                    quarter: 1,
                    count: 2,
                    currency: 'USD',
                    total: 50,
                },
                [`${CONST.SEARCH.GROUP_PREFIX}2026_3` as const]: {
                    year: 2026,
                    quarter: 3,
                    count: 1,
                    currency: 'USD',
                    total: 25,
                },
            };

            const [result] = getSectionsByType(
                SearchUIUtils.getSections({
                    dateFnsLocale: undefined,
                    type: CONST.SEARCH.DATA_TYPES.EXPENSE,
                    data: dataWithDifferentQuarters,
                    currentAccountID: 2074551,
                    currentUserEmail: '',
                    translate: translateLocal,
                    formatPhoneNumber,
                    bankAccountList: {},
                    approvalRulesByPolicyID: undefined,
                    groupBy: CONST.SEARCH.GROUP_BY.QUARTER,
                    conciergeReportID: undefined,
                    convertToDisplayString,
                    reportAttributes: {},
                }),
                SearchUIUtils.isTransactionQuarterGroupListItemType,
            );

            expect(result).toHaveLength(2);
            expect(result.some((item) => item.formattedQuarter === 'Q1 2026 (Jan 1\u2009–\u2009Mar 31)')).toBe(true);
            expect(result.some((item) => item.formattedQuarter === 'Q3 2026 (Jul 1\u2009–\u2009Sep 30)')).toBe(true);
        });

        it('should calculate sortKey correctly for quarter groups', () => {
            const [result] = getSectionsByType(
                SearchUIUtils.getSections({
                    dateFnsLocale: undefined,
                    type: CONST.SEARCH.DATA_TYPES.EXPENSE,
                    data: searchResultsGroupByQuarter.data,
                    currentAccountID: 2074551,
                    currentUserEmail: '',
                    translate: translateLocal,
                    formatPhoneNumber,
                    bankAccountList: {},
                    approvalRulesByPolicyID: undefined,
                    groupBy: CONST.SEARCH.GROUP_BY.QUARTER,
                    conciergeReportID: undefined,
                    convertToDisplayString,
                    reportAttributes: {},
                }),
                SearchUIUtils.isTransactionQuarterGroupListItemType,
            );

            expect(result).toHaveLength(2);
            expect(result.some((item) => item.sortKey === 20261)).toBe(true);
            expect(result.some((item) => item.sortKey === 20254)).toBe(true);
        });

        it('should return isTransactionQuarterGroupListItemType true for quarter group items', () => {
            const quarterItem: TransactionQuarterGroupListItemType = {
                year: 2026,
                quarter: 1,
                count: 5,
                currency: 'USD',
                total: 250,
                groupedBy: CONST.SEARCH.GROUP_BY.QUARTER,
                formattedQuarter: 'Q1 2026 (Jan 1\u2009–\u2009Mar 31)',
                shortFormattedQuarter: 'Q1 ’26',
                sortKey: 20261,
                transactions: [],
                transactionsQueryJSON: undefined,
                keyForList: '202601',
            };

            expect(SearchUIUtils.isTransactionQuarterGroupListItemType(quarterItem)).toBe(true);
        });
        it('should return getWeekSections result when type is EXPENSE and groupBy is week', () => {
            const transactionWeekGroupListItems: TransactionWeekGroupListItemType[] = [
                {
                    week: '2026-01-25',
                    count: 5,
                    currency: 'USD',
                    total: 250,
                    groupedBy: CONST.SEARCH.GROUP_BY.WEEK,
                    formattedWeek: 'Jan 25\u2009–\u200931, 2026',
                    shortFormattedWeek: COMPACT_DATE_RANGE_FORMATTER.formatRange(new Date('2026-01-25T00:00:00Z'), new Date('2026-01-31T00:00:00Z')),
                    lineChartFormattedWeek: DateUtils.getShortFormattedDayForSearch('2026-01-25', undefined, new Date().getFullYear() !== 2026),
                    transactions: [],
                    transactionsQueryJSON: undefined,
                    keyForList: 'group_2026-01-25',
                },
                {
                    week: '2025-12-21',
                    count: 3,
                    currency: 'USD',
                    total: 75,
                    groupedBy: CONST.SEARCH.GROUP_BY.WEEK,
                    formattedWeek: 'Dec 21\u2009–\u200927, 2025',
                    shortFormattedWeek: COMPACT_DATE_RANGE_FORMATTER.formatRange(new Date('2025-12-21T00:00:00Z'), new Date('2025-12-27T00:00:00Z')),
                    lineChartFormattedWeek: DateUtils.getShortFormattedDayForSearch('2025-12-21', undefined, new Date().getFullYear() !== 2025),
                    transactions: [],
                    transactionsQueryJSON: undefined,
                    keyForList: 'group_2025-12-21',
                },
            ];

            expect(
                SearchUIUtils.getSections({
                    dateFnsLocale: undefined,
                    type: CONST.SEARCH.DATA_TYPES.EXPENSE,
                    data: searchResultsGroupByWeek.data,
                    currentAccountID: 2074551,
                    currentUserEmail: '',
                    translate: translateLocal,
                    formatPhoneNumber,
                    bankAccountList: {},
                    approvalRulesByPolicyID: undefined,
                    groupBy: CONST.SEARCH.GROUP_BY.WEEK,
                    conciergeReportID: undefined,
                    convertToDisplayString,
                    reportAttributes: {},
                })[0],
            ).toStrictEqual(transactionWeekGroupListItems);
        });

        it('should format week dates correctly', () => {
            const dataWithDifferentWeeks: OnyxTypes.SearchResults['data'] = {
                personalDetailsList: {},
                [`${CONST.SEARCH.GROUP_PREFIX}2026-01-25` as const]: {
                    week: '2026-01-25',
                    count: 2,
                    currency: 'USD',
                    total: 50,
                },
                [`${CONST.SEARCH.GROUP_PREFIX}2026-06-15` as const]: {
                    week: '2026-06-15',
                    count: 1,
                    currency: 'USD',
                    total: 25,
                },
            };

            const [result] = getSectionsByType(
                SearchUIUtils.getSections({
                    dateFnsLocale: undefined,
                    type: CONST.SEARCH.DATA_TYPES.EXPENSE,
                    data: dataWithDifferentWeeks,
                    currentAccountID: 2074551,
                    currentUserEmail: '',
                    translate: translateLocal,
                    formatPhoneNumber,
                    bankAccountList: {},
                    approvalRulesByPolicyID: undefined,
                    groupBy: CONST.SEARCH.GROUP_BY.WEEK,
                    conciergeReportID: undefined,
                    convertToDisplayString,
                    reportAttributes: {},
                }),
                SearchUIUtils.isTransactionWeekGroupListItemType,
            );

            expect(result).toHaveLength(2);
            // Check that formatted week contains the start date
            expect(result.some((item) => item.formattedWeek.includes('Jan 25'))).toBe(true);
            expect(result.some((item) => item.formattedWeek.includes('Jun 15'))).toBe(true);
        });

        it('should skip a week group without a week', () => {
            // Given a week-grouped snapshot where one group has an empty week
            const data: OnyxTypes.SearchResults['data'] = {
                personalDetailsList: {},
                [`${CONST.SEARCH.GROUP_PREFIX}2026-01-25` as const]: {week: '2026-01-25', count: 2, currency: 'USD', total: 50},
                [`${CONST.SEARCH.GROUP_PREFIX}empty` as const]: {week: '', count: 1, currency: 'USD', total: 25},
            };

            // When the week sections are built
            const [result] = getSectionsByType(
                SearchUIUtils.getSections({
                    dateFnsLocale: undefined,
                    type: CONST.SEARCH.DATA_TYPES.EXPENSE,
                    data,
                    currentAccountID: 2074551,
                    currentUserEmail: '',
                    translate: translateLocal,
                    formatPhoneNumber,
                    bankAccountList: {},
                    approvalRulesByPolicyID: undefined,
                    groupBy: CONST.SEARCH.GROUP_BY.WEEK,
                    conciergeReportID: undefined,
                    convertToDisplayString,
                    reportAttributes: {},
                }),
                SearchUIUtils.isTransactionWeekGroupListItemType,
            );

            // Then only the valid week is shown, because a week's dates are also its label and an empty week has none
            expect(result.map((item) => item.week)).toEqual(['2026-01-25']);
        });

        it('should return isTransactionCategoryGroupListItemType false for non-category group items', () => {
            const memberItem: TransactionMemberGroupListItemType = {
                accountID: 123,
                avatar: '',
                count: 3,
                currency: 'USD',
                displayName: 'Test User',
                formattedFrom: 'Test User',
                groupedBy: 'from',
                login: 'test@test.com',
                total: 100,
                transactions: [],
                transactionsQueryJSON: undefined,
                keyForList: '123',
            };

            expect(SearchUIUtils.isTransactionCategoryGroupListItemType(memberItem)).toBe(false);
        });

        it('should generate transactionsQueryJSON with valid hash for category sections', () => {
            const [result] = getSectionsByType(
                SearchUIUtils.getSections({
                    dateFnsLocale: undefined,
                    type: CONST.SEARCH.DATA_TYPES.EXPENSE,
                    data: searchResultsGroupByCategory.data,
                    currentAccountID: 2074551,
                    currentUserEmail: '',
                    translate: translateLocal,
                    formatPhoneNumber,
                    bankAccountList: {},
                    approvalRulesByPolicyID: undefined,
                    groupBy: CONST.SEARCH.GROUP_BY.CATEGORY,
                    queryJSON: {
                        type: CONST.SEARCH.DATA_TYPES.EXPENSE,
                        sortBy: CONST.SEARCH.TABLE_COLUMNS.DATE,
                        sortOrder: CONST.SEARCH.SORT_ORDER.DESC,
                        view: CONST.SEARCH.VIEW.TABLE,
                        hash: 12345,
                        flatFilters: [],
                        inputQuery: 'type:expense groupBy:category',
                        recentSearchHash: 12345,
                        similarSearchHash: 12345,
                        filters: {
                            operator: CONST.SEARCH.SYNTAX_OPERATORS.AND,
                            left: CONST.SEARCH.SYNTAX_FILTER_KEYS.TYPE,
                            right: CONST.SEARCH.DATA_TYPES.EXPENSE,
                        },
                    },
                    conciergeReportID: undefined,
                    convertToDisplayString,
                    reportAttributes: {},
                }),
                SearchUIUtils.isTransactionCategoryGroupListItemType,
            );

            // Each category section should have a transactionsQueryJSON with a hash
            for (const item of result) {
                expect(item.transactionsQueryJSON).toBeDefined();
                expect(item.transactionsQueryJSON?.hash).toBeDefined();
                expect(typeof item.transactionsQueryJSON?.hash).toBe('number');
            }
        });

        it('should handle Unicode characters in category names', () => {
            const dataWithUnicode: OnyxTypes.SearchResults['data'] = {
                personalDetailsList: {},
                [`${CONST.SEARCH.GROUP_PREFIX}japanese` as const]: {
                    category: '日本旅行',
                    count: 3,
                    currency: 'JPY',
                    total: 50000,
                },
                [`${CONST.SEARCH.GROUP_PREFIX}chinese` as const]: {
                    category: '办公用品',
                    count: 2,
                    currency: 'CNY',
                    total: 1000,
                },
                [`${CONST.SEARCH.GROUP_PREFIX}emoji` as const]: {
                    category: 'Travel ✈️',
                    count: 1,
                    currency: 'USD',
                    total: 500,
                },
            };

            const [result] = getSectionsByType(
                SearchUIUtils.getSections({
                    dateFnsLocale: undefined,
                    type: CONST.SEARCH.DATA_TYPES.EXPENSE,
                    data: dataWithUnicode,
                    currentAccountID: 2074551,
                    currentUserEmail: '',
                    translate: translateLocal,
                    formatPhoneNumber,
                    bankAccountList: {},
                    approvalRulesByPolicyID: undefined,
                    groupBy: CONST.SEARCH.GROUP_BY.CATEGORY,
                    conciergeReportID: undefined,
                    convertToDisplayString,
                    reportAttributes: {},
                }),
                SearchUIUtils.isTransactionCategoryGroupListItemType,
            );

            expect(result).toHaveLength(3);
            expect(result.some((item) => item.category === '日本旅行')).toBe(true);
            expect(result.some((item) => item.category === '办公用品')).toBe(true);
            expect(result.some((item) => item.category === 'Travel ✈️')).toBe(true);
        });

        it('should handle special characters in category names', () => {
            const dataWithSpecialChars: OnyxTypes.SearchResults['data'] = {
                personalDetailsList: {},
                [`${CONST.SEARCH.GROUP_PREFIX}rd` as const]: {
                    category: 'R&D/Training',
                    count: 5,
                    currency: 'USD',
                    total: 2500,
                },
                [`${CONST.SEARCH.GROUP_PREFIX}parentheses` as const]: {
                    category: 'Travel (Old)',
                    count: 2,
                    currency: 'USD',
                    total: 1000,
                },
                [`${CONST.SEARCH.GROUP_PREFIX}quotes` as const]: {
                    category: "Client's Expenses",
                    count: 1,
                    currency: 'USD',
                    total: 300,
                },
            };

            const [result] = getSectionsByType(
                SearchUIUtils.getSections({
                    dateFnsLocale: undefined,
                    type: CONST.SEARCH.DATA_TYPES.EXPENSE,
                    data: dataWithSpecialChars,
                    currentAccountID: 2074551,
                    currentUserEmail: '',
                    translate: translateLocal,
                    formatPhoneNumber,
                    bankAccountList: {},
                    approvalRulesByPolicyID: undefined,
                    groupBy: CONST.SEARCH.GROUP_BY.CATEGORY,
                    conciergeReportID: undefined,
                    convertToDisplayString,
                    reportAttributes: {},
                }),
                SearchUIUtils.isTransactionCategoryGroupListItemType,
            );

            expect(result).toHaveLength(3);
            expect(result.some((item) => item.category === 'R&D/Training')).toBe(true);
            expect(result.some((item) => item.category === 'Travel (Old)')).toBe(true);
            expect(result.some((item) => item.category === "Client's Expenses")).toBe(true);
        });

        it('should handle very long category names', () => {
            const longCategoryName = 'A'.repeat(150); // 150 character category name
            const dataWithLongNames: OnyxTypes.SearchResults['data'] = {
                personalDetailsList: {},
                [`${CONST.SEARCH.GROUP_PREFIX}long` as const]: {
                    category: longCategoryName,
                    count: 1,
                    currency: 'USD',
                    total: 100,
                },
            };

            const [result] = getSectionsByType(
                SearchUIUtils.getSections({
                    dateFnsLocale: undefined,
                    type: CONST.SEARCH.DATA_TYPES.EXPENSE,
                    data: dataWithLongNames,
                    currentAccountID: 2074551,
                    currentUserEmail: '',
                    translate: translateLocal,
                    formatPhoneNumber,
                    bankAccountList: {},
                    approvalRulesByPolicyID: undefined,
                    groupBy: CONST.SEARCH.GROUP_BY.CATEGORY,
                    conciergeReportID: undefined,
                    convertToDisplayString,
                    reportAttributes: {},
                }),
                SearchUIUtils.isTransactionCategoryGroupListItemType,
            );

            expect(result).toHaveLength(1);
            expect(result.at(0)?.category).toBe(longCategoryName);
            expect(result.at(0)?.formattedCategory).toBe(longCategoryName);
            expect(result.at(0)?.category.length).toBe(150);
        });

        it('should decode HTML entities in category names via formattedCategory', () => {
            const dataWithHtmlEntities: OnyxTypes.SearchResults['data'] = {
                personalDetailsList: {},
                [`${CONST.SEARCH.GROUP_PREFIX}ampersand` as const]: {
                    category: 'Travel &amp; Entertainment',
                    count: 3,
                    currency: 'USD',
                    total: 1500,
                },
                [`${CONST.SEARCH.GROUP_PREFIX}quotes` as const]: {
                    category: '&quot;Special&quot; Category',
                    count: 2,
                    currency: 'USD',
                    total: 500,
                },
            };

            const [result] = getSectionsByType(
                SearchUIUtils.getSections({
                    dateFnsLocale: undefined,
                    type: CONST.SEARCH.DATA_TYPES.EXPENSE,
                    data: dataWithHtmlEntities,
                    currentAccountID: 2074551,
                    currentUserEmail: '',
                    translate: translateLocal,
                    formatPhoneNumber,
                    bankAccountList: {},
                    approvalRulesByPolicyID: undefined,
                    groupBy: CONST.SEARCH.GROUP_BY.CATEGORY,
                    conciergeReportID: undefined,
                    convertToDisplayString,
                    reportAttributes: {},
                }),
                SearchUIUtils.isTransactionCategoryGroupListItemType,
            );

            expect(result).toHaveLength(2);
            // formattedCategory should have decoded HTML entities
            const ampersandItem = result.find((item) => item.category === 'Travel &amp; Entertainment');
            expect(ampersandItem?.formattedCategory).toBe('Travel & Entertainment');

            const quotesItem = result.find((item) => item.category === '&quot;Special&quot; Category');
            expect(quotesItem?.formattedCategory).toBe('"Special" Category');
        });

        // Merchant groupBy tests
        it('should return getMerchantSections result when type is EXPENSE and groupBy is merchant', () => {
            expect(
                SearchUIUtils.getSections({
                    dateFnsLocale: undefined,
                    type: CONST.SEARCH.DATA_TYPES.EXPENSE,
                    data: searchResultsGroupByMerchant.data,
                    currentAccountID: 2074551,
                    currentUserEmail: '',
                    translate: translateLocal,
                    formatPhoneNumber,
                    bankAccountList: {},
                    approvalRulesByPolicyID: undefined,
                    groupBy: CONST.SEARCH.GROUP_BY.MERCHANT,
                    conciergeReportID: undefined,
                    convertToDisplayString,
                    reportAttributes: {},
                })[0],
            ).toStrictEqual(transactionMerchantGroupListItems);
        });

        it('should handle empty merchant values correctly', () => {
            // Backend uses hash-based keys (group_<numeric_hash>), not merchant names
            const dataWithEmptyMerchant: OnyxTypes.SearchResults['data'] = {
                personalDetailsList: {},
                [`${CONST.SEARCH.GROUP_PREFIX}111111111` as const]: {
                    merchant: '',
                    count: 2,
                    currency: 'USD',
                    total: 50,
                },
                [`${CONST.SEARCH.GROUP_PREFIX}222222222` as const]: {
                    merchant: 'Starbucks',
                    count: 1,
                    currency: 'USD',
                    total: 25,
                },
            };

            const [result] = getSectionsByType(
                SearchUIUtils.getSections({
                    dateFnsLocale: undefined,
                    type: CONST.SEARCH.DATA_TYPES.EXPENSE,
                    data: dataWithEmptyMerchant,
                    currentAccountID: 2074551,
                    currentUserEmail: '',
                    translate: translateLocal,
                    formatPhoneNumber,
                    bankAccountList: {},
                    approvalRulesByPolicyID: undefined,
                    groupBy: CONST.SEARCH.GROUP_BY.MERCHANT,
                    conciergeReportID: undefined,
                    convertToDisplayString,
                    reportAttributes: {},
                }),
                SearchUIUtils.isTransactionMerchantGroupListItemType,
            );

            expect(result).toHaveLength(2);
            expect(result.some((item) => item.merchant === '')).toBe(true);
            expect(result.some((item) => item.merchant === 'Starbucks')).toBe(true);
        });

        it('should normalize empty merchant to MERCHANT_EMPTY_VALUE in transactionsQueryJSON', () => {
            // Backend uses hash-based keys (group_<numeric_hash>), not merchant names
            const dataWithEmptyMerchant: OnyxTypes.SearchResults['data'] = {
                personalDetailsList: {},
                [`${CONST.SEARCH.GROUP_PREFIX}333333333` as const]: {
                    merchant: '',
                    count: 2,
                    currency: 'USD',
                    total: 50,
                },
            };

            const [result] = getSectionsByType(
                SearchUIUtils.getSections({
                    dateFnsLocale: undefined,
                    type: CONST.SEARCH.DATA_TYPES.EXPENSE,
                    data: dataWithEmptyMerchant,
                    currentAccountID: 2074551,
                    currentUserEmail: '',
                    translate: translateLocal,
                    formatPhoneNumber,
                    bankAccountList: {},
                    approvalRulesByPolicyID: undefined,
                    groupBy: CONST.SEARCH.GROUP_BY.MERCHANT,
                    queryJSON: {
                        type: CONST.SEARCH.DATA_TYPES.EXPENSE,
                        sortBy: CONST.SEARCH.TABLE_COLUMNS.DATE,
                        sortOrder: CONST.SEARCH.SORT_ORDER.DESC,
                        view: CONST.SEARCH.VIEW.TABLE,
                        hash: 12345,
                        flatFilters: [],
                        inputQuery: 'type:expense groupBy:merchant',
                        recentSearchHash: 12345,
                        similarSearchHash: 12345,
                        filters: {
                            operator: CONST.SEARCH.SYNTAX_OPERATORS.AND,
                            left: CONST.SEARCH.SYNTAX_FILTER_KEYS.TYPE,
                            right: CONST.SEARCH.DATA_TYPES.EXPENSE,
                        },
                    },
                    conciergeReportID: undefined,
                    convertToDisplayString,
                    reportAttributes: {},
                }),
                SearchUIUtils.isTransactionMerchantGroupListItemType,
            );

            expect(result).toHaveLength(1);
            const emptyMerchantItem = result.find((item) => item.merchant === '');
            expect(emptyMerchantItem?.transactionsQueryJSON).toBeDefined();
            // The query should use 'none' (MERCHANT_EMPTY_VALUE) instead of empty string
            expect(emptyMerchantItem?.transactionsQueryJSON?.inputQuery).toContain(CONST.SEARCH.MERCHANT_EMPTY_VALUE);
            expect(emptyMerchantItem?.transactionsQueryJSON?.inputQuery).toContain(`merchant=${CONST.SEARCH.MERCHANT_EMPTY_VALUE}`);
        });

        it('should treat DEFAULT_MERCHANT "Expense" as empty merchant and display "No merchant"', () => {
            // Backend uses hash-based keys (group_<numeric_hash>), not merchant names
            const dataWithDefaultMerchant: OnyxTypes.SearchResults['data'] = {
                personalDetailsList: {},
                [`${CONST.SEARCH.GROUP_PREFIX}444444444` as const]: {
                    merchant: CONST.TRANSACTION.DEFAULT_MERCHANT, // 'Expense'
                    count: 1,
                    currency: 'USD',
                    total: 25,
                },
            };

            const [result] = getSectionsByType(
                SearchUIUtils.getSections({
                    dateFnsLocale: undefined,
                    type: CONST.SEARCH.DATA_TYPES.EXPENSE,
                    data: dataWithDefaultMerchant,
                    currentAccountID: 2074551,
                    currentUserEmail: '',
                    translate: translateLocal,
                    formatPhoneNumber,
                    bankAccountList: {},
                    approvalRulesByPolicyID: undefined,
                    groupBy: CONST.SEARCH.GROUP_BY.MERCHANT,
                    queryJSON: {
                        type: CONST.SEARCH.DATA_TYPES.EXPENSE,
                        sortBy: CONST.SEARCH.TABLE_COLUMNS.DATE,
                        sortOrder: CONST.SEARCH.SORT_ORDER.DESC,
                        view: CONST.SEARCH.VIEW.TABLE,
                        hash: 12345,
                        flatFilters: [],
                        inputQuery: 'type:expense groupBy:merchant',
                        recentSearchHash: 12345,
                        similarSearchHash: 12345,
                        filters: {
                            operator: CONST.SEARCH.SYNTAX_OPERATORS.AND,
                            left: CONST.SEARCH.SYNTAX_FILTER_KEYS.TYPE,
                            right: CONST.SEARCH.DATA_TYPES.EXPENSE,
                        },
                    },
                    conciergeReportID: undefined,
                    convertToDisplayString,
                    reportAttributes: {},
                }),
                SearchUIUtils.isTransactionMerchantGroupListItemType,
            );

            expect(result).toHaveLength(1);
            // The merchant field keeps the original value for query purposes
            expect(result.at(0)?.merchant).toBe(CONST.TRANSACTION.DEFAULT_MERCHANT);
            // But formattedMerchant should be "No merchant" for display
            expect(result.at(0)?.formattedMerchant).toBe('No merchant');
        });

        it('should treat PARTIAL_TRANSACTION_MERCHANT "(none)" as empty merchant and display "No merchant"', () => {
            // Backend uses hash-based keys (group_<numeric_hash>), not merchant names
            const dataWithPartialMerchant: OnyxTypes.SearchResults['data'] = {
                personalDetailsList: {},
                [`${CONST.SEARCH.GROUP_PREFIX}555555550` as const]: {
                    merchant: CONST.TRANSACTION.PARTIAL_TRANSACTION_MERCHANT, // '(none)'
                    count: 1,
                    currency: 'USD',
                    total: 25,
                },
            };

            const [result] = getSectionsByType(
                SearchUIUtils.getSections({
                    dateFnsLocale: undefined,
                    type: CONST.SEARCH.DATA_TYPES.EXPENSE,
                    data: dataWithPartialMerchant,
                    currentAccountID: 2074551,
                    currentUserEmail: '',
                    translate: translateLocal,
                    formatPhoneNumber,
                    bankAccountList: {},
                    approvalRulesByPolicyID: undefined,
                    groupBy: CONST.SEARCH.GROUP_BY.MERCHANT,
                    queryJSON: {
                        type: CONST.SEARCH.DATA_TYPES.EXPENSE,
                        sortBy: CONST.SEARCH.TABLE_COLUMNS.DATE,
                        sortOrder: CONST.SEARCH.SORT_ORDER.DESC,
                        view: CONST.SEARCH.VIEW.TABLE,
                        hash: 12345,
                        flatFilters: [],
                        inputQuery: 'type:expense groupBy:merchant',
                        recentSearchHash: 12345,
                        similarSearchHash: 12345,
                        filters: {
                            operator: CONST.SEARCH.SYNTAX_OPERATORS.AND,
                            left: CONST.SEARCH.SYNTAX_FILTER_KEYS.TYPE,
                            right: CONST.SEARCH.DATA_TYPES.EXPENSE,
                        },
                    },
                    conciergeReportID: undefined,
                    convertToDisplayString,
                    reportAttributes: {},
                }),
                SearchUIUtils.isTransactionMerchantGroupListItemType,
            );

            expect(result).toHaveLength(1);
            // The merchant field keeps the original value for query purposes
            expect(result.at(0)?.merchant).toBe(CONST.TRANSACTION.PARTIAL_TRANSACTION_MERCHANT);
            // But formattedMerchant should be "No merchant" for display
            expect(result.at(0)?.formattedMerchant).toBe('No merchant');
        });

        it('should treat UNKNOWN_MERCHANT "Unknown Merchant" as empty merchant and display "No merchant"', () => {
            // Backend uses hash-based keys (group_<numeric_hash>), not merchant names
            const dataWithUnknownMerchant: OnyxTypes.SearchResults['data'] = {
                personalDetailsList: {},
                [`${CONST.SEARCH.GROUP_PREFIX}666666660` as const]: {
                    merchant: CONST.TRANSACTION.UNKNOWN_MERCHANT, // 'Unknown Merchant'
                    count: 1,
                    currency: 'USD',
                    total: 25,
                },
            };

            const [result] = getSectionsByType(
                SearchUIUtils.getSections({
                    dateFnsLocale: undefined,
                    type: CONST.SEARCH.DATA_TYPES.EXPENSE,
                    data: dataWithUnknownMerchant,
                    currentAccountID: 2074551,
                    currentUserEmail: '',
                    translate: translateLocal,
                    formatPhoneNumber,
                    bankAccountList: {},
                    approvalRulesByPolicyID: undefined,
                    groupBy: CONST.SEARCH.GROUP_BY.MERCHANT,
                    queryJSON: {
                        type: CONST.SEARCH.DATA_TYPES.EXPENSE,
                        sortBy: CONST.SEARCH.TABLE_COLUMNS.DATE,
                        sortOrder: CONST.SEARCH.SORT_ORDER.DESC,
                        view: CONST.SEARCH.VIEW.TABLE,
                        hash: 12345,
                        flatFilters: [],
                        inputQuery: 'type:expense groupBy:merchant',
                        recentSearchHash: 12345,
                        similarSearchHash: 12345,
                        filters: {
                            operator: CONST.SEARCH.SYNTAX_OPERATORS.AND,
                            left: CONST.SEARCH.SYNTAX_FILTER_KEYS.TYPE,
                            right: CONST.SEARCH.DATA_TYPES.EXPENSE,
                        },
                    },
                    conciergeReportID: undefined,
                    convertToDisplayString,
                    reportAttributes: {},
                }),
                SearchUIUtils.isTransactionMerchantGroupListItemType,
            );

            expect(result).toHaveLength(1);
            // The merchant field keeps the original value for query purposes
            expect(result.at(0)?.merchant).toBe(CONST.TRANSACTION.UNKNOWN_MERCHANT);
            // But formattedMerchant should be "No merchant" for display
            expect(result.at(0)?.formattedMerchant).toBe('No merchant');
        });

        it('should return isTransactionMerchantGroupListItemType true for merchant group items', () => {
            const merchantItem: TransactionMerchantGroupListItemType = {
                merchant: 'Starbucks',
                count: 5,
                currency: 'USD',
                total: 250,
                groupedBy: CONST.SEARCH.GROUP_BY.MERCHANT,
                formattedMerchant: 'Starbucks',
                transactions: [],
                transactionsQueryJSON: undefined,
                keyForList: 'merchantName1',
            };

            expect(SearchUIUtils.isTransactionMerchantGroupListItemType(merchantItem)).toBe(true);
        });

        it('should return isTransactionMerchantGroupListItemType false for non-merchant group items', () => {
            const categoryItem: TransactionCategoryGroupListItemType = {
                category: 'Travel',
                count: 3,
                currency: 'USD',
                total: 100,
                groupedBy: CONST.SEARCH.GROUP_BY.CATEGORY,
                formattedCategory: 'Travel',
                transactions: [],
                transactionsQueryJSON: undefined,
                keyForList: 'categoryName1',
            };

            expect(SearchUIUtils.isTransactionMerchantGroupListItemType(categoryItem)).toBe(false);
        });

        it('should generate transactionsQueryJSON with valid hash for merchant sections', () => {
            const [result] = getSectionsByType(
                SearchUIUtils.getSections({
                    dateFnsLocale: undefined,
                    type: CONST.SEARCH.DATA_TYPES.EXPENSE,
                    data: searchResultsGroupByMerchant.data,
                    currentAccountID: 2074551,
                    currentUserEmail: '',
                    translate: translateLocal,
                    formatPhoneNumber,
                    bankAccountList: {},
                    approvalRulesByPolicyID: undefined,
                    groupBy: CONST.SEARCH.GROUP_BY.MERCHANT,
                    queryJSON: {
                        type: CONST.SEARCH.DATA_TYPES.EXPENSE,
                        sortBy: CONST.SEARCH.TABLE_COLUMNS.DATE,
                        sortOrder: CONST.SEARCH.SORT_ORDER.DESC,
                        view: CONST.SEARCH.VIEW.TABLE,
                        hash: 12345,
                        flatFilters: [],
                        inputQuery: 'type:expense groupBy:merchant',
                        recentSearchHash: 12345,
                        similarSearchHash: 12345,
                        filters: {
                            operator: CONST.SEARCH.SYNTAX_OPERATORS.AND,
                            left: CONST.SEARCH.SYNTAX_FILTER_KEYS.TYPE,
                            right: CONST.SEARCH.DATA_TYPES.EXPENSE,
                        },
                    },
                    conciergeReportID: undefined,
                    convertToDisplayString,
                    reportAttributes: {},
                }),
                SearchUIUtils.isTransactionMerchantGroupListItemType,
            );

            // Each merchant section should have a transactionsQueryJSON with a hash
            for (const item of result) {
                expect(item.transactionsQueryJSON).toBeDefined();
                expect(item.transactionsQueryJSON?.hash).toBeDefined();
                expect(typeof item.transactionsQueryJSON?.hash).toBe('number');
            }
        });

        it('should handle Unicode characters in merchant names', () => {
            // Backend uses hash-based keys (group_<numeric_hash>), not merchant names
            const dataWithUnicode: OnyxTypes.SearchResults['data'] = {
                personalDetailsList: {},
                [`${CONST.SEARCH.GROUP_PREFIX}555555555` as const]: {
                    merchant: 'カフェ東京',
                    count: 3,
                    currency: 'JPY',
                    total: 50000,
                },
                [`${CONST.SEARCH.GROUP_PREFIX}666666666` as const]: {
                    merchant: '北京饭店',
                    count: 2,
                    currency: 'CNY',
                    total: 1000,
                },
                [`${CONST.SEARCH.GROUP_PREFIX}777777777` as const]: {
                    merchant: 'Coffee ☕',
                    count: 1,
                    currency: 'USD',
                    total: 500,
                },
            };

            const [result] = getSectionsByType(
                SearchUIUtils.getSections({
                    dateFnsLocale: undefined,
                    type: CONST.SEARCH.DATA_TYPES.EXPENSE,
                    data: dataWithUnicode,
                    currentAccountID: 2074551,
                    currentUserEmail: '',
                    translate: translateLocal,
                    formatPhoneNumber,
                    bankAccountList: {},
                    approvalRulesByPolicyID: undefined,
                    groupBy: CONST.SEARCH.GROUP_BY.MERCHANT,
                    conciergeReportID: undefined,
                    convertToDisplayString,
                    reportAttributes: {},
                }),
                SearchUIUtils.isTransactionMerchantGroupListItemType,
            );

            expect(result).toHaveLength(3);
            expect(result.some((item) => item.merchant === 'カフェ東京')).toBe(true);
            expect(result.some((item) => item.merchant === '北京饭店')).toBe(true);
            expect(result.some((item) => item.merchant === 'Coffee ☕')).toBe(true);
        });

        it('should handle special characters in merchant names', () => {
            // Backend uses hash-based keys (group_<numeric_hash>), not merchant names
            const dataWithSpecialChars: OnyxTypes.SearchResults['data'] = {
                personalDetailsList: {},
                [`${CONST.SEARCH.GROUP_PREFIX}888888888` as const]: {
                    merchant: "McDonald's & Co.",
                    count: 5,
                    currency: 'USD',
                    total: 2500,
                },
                [`${CONST.SEARCH.GROUP_PREFIX}999999999` as const]: {
                    merchant: 'Walmart (Express)',
                    count: 2,
                    currency: 'USD',
                    total: 1000,
                },
                [`${CONST.SEARCH.GROUP_PREFIX}101010101` as const]: {
                    merchant: '"Best" Coffee',
                    count: 1,
                    currency: 'USD',
                    total: 300,
                },
            };

            const [result] = getSectionsByType(
                SearchUIUtils.getSections({
                    dateFnsLocale: undefined,
                    type: CONST.SEARCH.DATA_TYPES.EXPENSE,
                    data: dataWithSpecialChars,
                    currentAccountID: 2074551,
                    currentUserEmail: '',
                    translate: translateLocal,
                    formatPhoneNumber,
                    bankAccountList: {},
                    approvalRulesByPolicyID: undefined,
                    groupBy: CONST.SEARCH.GROUP_BY.MERCHANT,
                    conciergeReportID: undefined,
                    convertToDisplayString,
                    reportAttributes: {},
                }),
                SearchUIUtils.isTransactionMerchantGroupListItemType,
            );

            expect(result).toHaveLength(3);
            expect(result.some((item) => item.merchant === "McDonald's & Co.")).toBe(true);
            expect(result.some((item) => item.merchant === 'Walmart (Express)')).toBe(true);
            expect(result.some((item) => item.merchant === '"Best" Coffee')).toBe(true);
        });

        // Tag groupBy tests
        it('should return getTagSections result when type is EXPENSE and groupBy is tag', () => {
            expect(
                SearchUIUtils.getSections({
                    dateFnsLocale: undefined,
                    type: CONST.SEARCH.DATA_TYPES.EXPENSE,
                    data: searchResultsGroupByTag.data,
                    currentAccountID: 2074551,
                    currentUserEmail: '',
                    translate: translateLocal,
                    formatPhoneNumber,
                    bankAccountList: {},
                    approvalRulesByPolicyID: undefined,
                    groupBy: CONST.SEARCH.GROUP_BY.TAG,
                    conciergeReportID: undefined,
                    convertToDisplayString,
                    reportAttributes: {},
                })[0],
            ).toStrictEqual(transactionTagGroupListItems);
        });

        it('keeps selected-level leaves literal and separates identical names by dependent parent', () => {
            // Given identical decoded leaves under two encoded ancestor paths
            const leaf = 'R&amp;D: Path\\name';
            const queryJSON = buildSearchQueryJSON('groupBy:tag tagLevel:2 limit:5');
            const data: OnyxTypes.SearchResults['data'] = {
                group_us: {tag: leaf, tagLevel: 2, parentTagPath: 'US', count: 1, total: 100, currency: 'USD'},
                group_eu: {tag: leaf, tagLevel: 2, parentTagPath: 'EU', count: 1, total: 200, currency: 'USD'},
            };

            // When Search prepares chart labels and the expanded groups' expense queries
            const [rows] = getSectionsByType(
                SearchUIUtils.getSections({
                    type: CONST.SEARCH.DATA_TYPES.EXPENSE,
                    data,
                    queryJSON,
                    groupBy: CONST.SEARCH.GROUP_BY.TAG,
                    currentAccountID: 2074551,
                    currentUserEmail: '',
                    translate: translateLocal,
                    formatPhoneNumber,
                    bankAccountList: {},
                    approvalRulesByPolicyID: undefined,
                    conciergeReportID: undefined,
                    convertToDisplayString,
                    reportAttributes: {},
                    dateFnsLocale: undefined,
                }),
                SearchUIUtils.isTransactionTagGroupListItemType,
            );

            // Then labels decode HTML without treating literal colons or backslashes as stored separators
            expect(rows.map((row) => row.formattedTagName)).toEqual(['R&D: Path\\name', 'R&D: Path\\name']);
            expect(rows.map((row) => row.formattedTag)).toEqual(['R&D: Path\\name (US)', 'R&D: Path\\name (EU)']);
            expect(rows.map((row) => row.transactionsQueryJSON?.tagParent)).toEqual(['US', 'EU']);
            expect(new Set(rows.map((row) => row.transactionsQueryJSON?.hash)).size).toBe(2);
            expect(SearchUIUtils.getActiveGroupSearchHashes(data, queryJSON)).toEqual(rows.map((row) => row.transactionsQueryJSON?.hash));
        });

        it('should unescape colons in tag names when grouping by tag', () => {
            // Backend sends tags with escaped colons (e.g., 'Parent\: Child')
            const escapedTagName = 'Parent\\: Child';
            const dataWithEscapedTag: OnyxTypes.SearchResults['data'] = {
                personalDetailsList: {},
                [`${CONST.SEARCH.GROUP_PREFIX}${escapedTagName}` as const]: {
                    tag: escapedTagName,
                    count: 1,
                    currency: 'USD',
                    total: 100,
                },
            };

            const [result] = getSectionsByType(
                SearchUIUtils.getSections({
                    dateFnsLocale: undefined,
                    type: CONST.SEARCH.DATA_TYPES.EXPENSE,
                    data: dataWithEscapedTag,
                    currentAccountID: 2074551,
                    currentUserEmail: '',
                    translate: translateLocal,
                    formatPhoneNumber,
                    bankAccountList: {},
                    approvalRulesByPolicyID: undefined,
                    groupBy: CONST.SEARCH.GROUP_BY.TAG,
                    conciergeReportID: undefined,
                    convertToDisplayString,
                    reportAttributes: {},
                }),
                SearchUIUtils.isTransactionTagGroupListItemType,
            );

            // formattedTag should have unescaped colons for display
            expect(result.at(0)?.formattedTag).toBe('Parent: Child');
            // Original tag property should remain unchanged
            expect(result.at(0)?.tag).toBe(escapedTagName);
        });

        it('should handle empty tag values correctly', () => {
            const dataWithEmptyTag: OnyxTypes.SearchResults['data'] = {
                personalDetailsList: {},
                [`${CONST.SEARCH.GROUP_PREFIX}empty` as const]: {
                    tag: '',
                    count: 2,
                    currency: 'USD',
                    total: 50,
                },
                [`${CONST.SEARCH.GROUP_PREFIX}none` as const]: {
                    tag: CONST.SEARCH.TAG_EMPTY_VALUE,
                    count: 1,
                    currency: 'USD',
                    total: 25,
                },
            };

            const [result] = getSectionsByType(
                SearchUIUtils.getSections({
                    dateFnsLocale: undefined,
                    type: CONST.SEARCH.DATA_TYPES.EXPENSE,
                    data: dataWithEmptyTag,
                    currentAccountID: 2074551,
                    currentUserEmail: '',
                    translate: translateLocal,
                    formatPhoneNumber,
                    bankAccountList: {},
                    approvalRulesByPolicyID: undefined,
                    groupBy: CONST.SEARCH.GROUP_BY.TAG,
                    conciergeReportID: undefined,
                    convertToDisplayString,
                    reportAttributes: {},
                }),
                SearchUIUtils.isTransactionTagGroupListItemType,
            );

            expect(result).toHaveLength(2);
            expect(result.some((item) => item.tag === '')).toBe(true);
            expect(result.some((item) => item.tag === CONST.SEARCH.TAG_EMPTY_VALUE)).toBe(true);
        });

        it('should handle "(untagged)" value from backend', () => {
            const dataWithUntagged: OnyxTypes.SearchResults['data'] = {
                personalDetailsList: {},
                [`${CONST.SEARCH.GROUP_PREFIX}untagged` as const]: {
                    tag: '(untagged)',
                    count: 3,
                    currency: 'USD',
                    total: 100,
                },
            };

            const [result] = getSectionsByType(
                SearchUIUtils.getSections({
                    dateFnsLocale: undefined,
                    type: CONST.SEARCH.DATA_TYPES.EXPENSE,
                    data: dataWithUntagged,
                    currentAccountID: 2074551,
                    currentUserEmail: '',
                    translate: translateLocal,
                    formatPhoneNumber,
                    bankAccountList: {},
                    approvalRulesByPolicyID: undefined,
                    groupBy: CONST.SEARCH.GROUP_BY.TAG,
                    conciergeReportID: undefined,
                    convertToDisplayString,
                    reportAttributes: {},
                }),
                SearchUIUtils.isTransactionTagGroupListItemType,
            );

            expect(result).toHaveLength(1);
            expect(result.at(0)?.tag).toBe('(untagged)');
        });

        it('should return isTransactionTagGroupListItemType true for tag group items', () => {
            const tagItem: TransactionTagGroupListItemType = {
                tag: 'Project A',
                count: 5,
                currency: 'USD',
                total: 250,
                groupedBy: CONST.SEARCH.GROUP_BY.TAG,
                formattedTag: 'Project A',
                transactions: [],
                transactionsQueryJSON: undefined,
                keyForList: 'tagName1',
            };

            expect(SearchUIUtils.isTransactionTagGroupListItemType(tagItem)).toBe(true);
        });

        it('should return isTransactionTagGroupListItemType false for non-tag group items', () => {
            const categoryItem: TransactionCategoryGroupListItemType = {
                category: 'Travel',
                count: 5,
                currency: 'USD',
                total: 250,
                groupedBy: CONST.SEARCH.GROUP_BY.CATEGORY,
                formattedCategory: 'Travel',
                transactions: [],
                transactionsQueryJSON: undefined,
                keyForList: 'categoryName1',
            };

            expect(SearchUIUtils.isTransactionTagGroupListItemType(categoryItem)).toBe(false);
        });

        it('should generate transactionsQueryJSON with valid hash for tag sections', () => {
            const [result] = getSectionsByType(
                SearchUIUtils.getSections({
                    dateFnsLocale: undefined,
                    type: CONST.SEARCH.DATA_TYPES.EXPENSE,
                    data: searchResultsGroupByTag.data,
                    currentAccountID: 2074551,
                    currentUserEmail: '',
                    translate: translateLocal,
                    formatPhoneNumber,
                    bankAccountList: {},
                    approvalRulesByPolicyID: undefined,
                    groupBy: CONST.SEARCH.GROUP_BY.TAG,
                    queryJSON: {
                        type: CONST.SEARCH.DATA_TYPES.EXPENSE,
                        sortBy: CONST.SEARCH.TABLE_COLUMNS.DATE,
                        sortOrder: CONST.SEARCH.SORT_ORDER.DESC,
                        view: CONST.SEARCH.VIEW.TABLE,
                        hash: 12345,
                        flatFilters: [],
                        inputQuery: 'type:expense groupBy:tag',
                        recentSearchHash: 12345,
                        similarSearchHash: 12345,
                        filters: {
                            operator: CONST.SEARCH.SYNTAX_OPERATORS.AND,
                            left: CONST.SEARCH.SYNTAX_FILTER_KEYS.TYPE,
                            right: CONST.SEARCH.DATA_TYPES.EXPENSE,
                        },
                    },
                    conciergeReportID: undefined,
                    convertToDisplayString,
                    reportAttributes: {},
                }),
                SearchUIUtils.isTransactionTagGroupListItemType,
            );

            // Each tag section should have a transactionsQueryJSON with a hash
            for (const item of result) {
                expect(item.transactionsQueryJSON).toBeDefined();
                expect(item.transactionsQueryJSON?.hash).toBeDefined();
                expect(typeof item.transactionsQueryJSON?.hash).toBe('number');
            }
        });

        it('should return getTaskSections result when type is TASK', () => {
            const taskReportID = 'task_report_100';
            const parentReportID = 'parent_report_200';
            const taskCreatorAccountID = 11111;
            const taskAssigneeAccountID = 22222;

            const taskReport = createMock<SearchTask>({
                type: CONST.REPORT.TYPE.TASK,
                accountID: taskCreatorAccountID,
                reportID: taskReportID,
                reportName: 'Fix the login bug',
                description: 'The login page has a bug that needs fixing',
                managerID: taskAssigneeAccountID,
                parentReportID,
                stateNum: CONST.REPORT.STATE_NUM.OPEN,
                statusNum: CONST.REPORT.STATUS_NUM.OPEN,
                created: '2025-01-15 10:00:00',
            });

            const taskData = createMock<OnyxTypes.SearchResults['data']>({
                personalDetailsList: {
                    [taskCreatorAccountID]: {
                        accountID: taskCreatorAccountID,
                        avatar: '',
                        displayName: 'Task Creator',
                        login: 'creator@test.com',
                    },
                    [taskAssigneeAccountID]: {
                        accountID: taskAssigneeAccountID,
                        avatar: '',
                        displayName: 'Task Assignee',
                        login: 'assignee@test.com',
                    },
                },
                [`report_${taskReportID}`]: taskReport,
            });

            const [result, count] = getSectionsByType(
                SearchUIUtils.getSections({
                    dateFnsLocale: undefined,
                    type: CONST.SEARCH.DATA_TYPES.TASK,
                    data: taskData,
                    currentAccountID: taskCreatorAccountID,
                    currentUserEmail: 'creator@test.com',
                    translate: translateLocal,
                    formatPhoneNumber,
                    bankAccountList: {},
                    approvalRulesByPolicyID: undefined,
                    conciergeReportID: '999',
                    convertToDisplayString,
                    reportAttributes: {},
                }),
                SearchUIUtils.isTaskListItemType,
            );

            expect(result).toHaveLength(1);
            expect(count).toBe(1);
            expect(result.at(0)?.reportName).toBe('Fix the login bug');
            expect(result.at(0)?.formattedAssignee).toBe('Task Assignee');
            expect(result.at(0)?.formattedCreatedBy).toBe('Task Creator');
            expect(result.at(0)?.keyForList).toBe(taskReportID);
        });

        it('should compute parentReportName and parentReportIcon when the parent report exists in the data', () => {
            const taskReportID = 'task_report_101';
            const parentReportID = 'parent_report_201';
            const taskCreatorAccountID = 11111;
            const taskAssigneeAccountID = 22222;

            const taskReport = createMock<SearchTask>({
                type: CONST.REPORT.TYPE.TASK,
                accountID: taskCreatorAccountID,
                reportID: taskReportID,
                reportName: 'Fix the login bug',
                description: 'The login page has a bug that needs fixing',
                managerID: taskAssigneeAccountID,
                parentReportID,
                stateNum: CONST.REPORT.STATE_NUM.OPEN,
                statusNum: CONST.REPORT.STATUS_NUM.OPEN,
                created: '2025-01-15 10:00:00',
            });

            const parentReport = createMock<OnyxTypes.Report>({
                type: CONST.REPORT.TYPE.CHAT,
                reportID: parentReportID,
                reportName: 'Parent chat',
                participants: {
                    [taskCreatorAccountID]: {notificationPreference: CONST.REPORT.NOTIFICATION_PREFERENCE.ALWAYS},
                    [taskAssigneeAccountID]: {notificationPreference: CONST.REPORT.NOTIFICATION_PREFERENCE.ALWAYS},
                },
            });

            const taskData = createMock<OnyxTypes.SearchResults['data']>({
                personalDetailsList: {
                    [taskCreatorAccountID]: {
                        accountID: taskCreatorAccountID,
                        avatar: '',
                        displayName: 'Task Creator',
                        login: 'creator@test.com',
                    },
                    [taskAssigneeAccountID]: {
                        accountID: taskAssigneeAccountID,
                        avatar: '',
                        displayName: 'Task Assignee',
                        login: 'assignee@test.com',
                    },
                },
                [`report_${taskReportID}`]: taskReport,
                [`report_${parentReportID}`]: parentReport,
            });

            const [result] = SearchUIUtils.getSections({
                dateFnsLocale: undefined,
                type: CONST.SEARCH.DATA_TYPES.TASK,
                data: taskData,
                currentAccountID: taskCreatorAccountID,
                currentUserEmail: 'creator@test.com',
                translate: translateLocal,
                formatPhoneNumber,
                bankAccountList: {},
                approvalRulesByPolicyID: undefined,
                conciergeReportID: '999',
                convertToDisplayString,
                reportAttributes: undefined,
            });

            expect(result).toHaveLength(1);
            expect(result.at(0)).toEqual(
                expect.objectContaining({
                    parentReportName: 'Parent chat',
                    parentReportIcon: expect.objectContaining({id: taskCreatorAccountID, type: CONST.ICON_TYPE_AVATAR, name: 'Task Creator'}),
                }),
            );
        });

        it('resolves task assignee and creator fallback names through the provided translate function', () => {
            const taskReportID = 'task_report_hidden_members';
            const taskReport = createMock<SearchTask>({
                type: CONST.REPORT.TYPE.TASK,
                accountID: 33333,
                reportID: taskReportID,
                reportName: 'Task without known members',
                description: '',
                managerID: 44444,
                parentReportID: 'parent_report_hidden_members',
                stateNum: CONST.REPORT.STATE_NUM.OPEN,
                statusNum: CONST.REPORT.STATUS_NUM.OPEN,
                created: '2025-01-15 10:00:00',
            });
            const taskData: OnyxTypes.SearchResults['data'] = {
                personalDetailsList: {},
                [`report_${taskReportID}`]: taskReport,
            };
            const translateWithHiddenMarker: LocalizedTranslate = (path, ...parameters) => (path === 'common.hidden' ? 'HiddenMarker' : translateLocal(path, ...parameters));

            const [result] = SearchUIUtils.getSections({
                dateFnsLocale: undefined,
                type: CONST.SEARCH.DATA_TYPES.TASK,
                data: taskData,
                currentAccountID: 33333,
                currentUserEmail: 'creator@test.com',
                translate: translateWithHiddenMarker,
                formatPhoneNumber,
                bankAccountList: {},
                approvalRulesByPolicyID: undefined,
                conciergeReportID: undefined,
                convertToDisplayString,
                reportAttributes: undefined,
            });

            expect(result).toHaveLength(1);
            expect(result.at(0)).toEqual(expect.objectContaining({formattedAssignee: 'HiddenMarker', formattedCreatedBy: 'HiddenMarker'}));
        });

        it('should return empty task sections when no task reports exist in data', () => {
            const nonTaskData: OnyxTypes.SearchResults['data'] = {
                personalDetailsList: {},
            };

            const [result, count] = getSectionsByType(
                SearchUIUtils.getSections({
                    dateFnsLocale: undefined,
                    type: CONST.SEARCH.DATA_TYPES.TASK,
                    data: nonTaskData,
                    currentAccountID: 1,
                    currentUserEmail: 'test@test.com',
                    translate: translateLocal,
                    formatPhoneNumber,
                    bankAccountList: {},
                    approvalRulesByPolicyID: undefined,
                    conciergeReportID: '999',
                    convertToDisplayString,
                    reportAttributes: {},
                }),
                SearchUIUtils.isTaskListItemType,
            );

            expect(result).toHaveLength(0);
            expect(count).toBe(0);
        });

        it('should handle multiple tasks in getSections with TASK type', () => {
            const taskReportID1 = 'task_report_301';
            const taskReportID2 = 'task_report_302';
            const creatorID = 33333;
            const assigneeID = 44444;

            const taskReportA = createMock<SearchTask>({
                type: CONST.REPORT.TYPE.TASK,
                accountID: creatorID,
                reportID: taskReportID1,
                reportName: 'First task',
                description: 'First task description',
                managerID: assigneeID,
                parentReportID: 'parent_1',
                stateNum: CONST.REPORT.STATE_NUM.OPEN,
                statusNum: CONST.REPORT.STATUS_NUM.OPEN,
                created: '2025-01-10 10:00:00',
            });

            const taskReportB = createMock<SearchTask>({
                type: CONST.REPORT.TYPE.TASK,
                accountID: creatorID,
                reportID: taskReportID2,
                reportName: 'Second task',
                description: 'Second task description',
                managerID: creatorID,
                parentReportID: 'parent_2',
                stateNum: CONST.REPORT.STATE_NUM.OPEN,
                statusNum: CONST.REPORT.STATUS_NUM.OPEN,
                created: '2025-01-11 10:00:00',
            });

            const multiTaskData = createMock<OnyxTypes.SearchResults['data']>({
                personalDetailsList: {
                    [creatorID]: {
                        accountID: creatorID,
                        avatar: '',
                        displayName: 'Creator User',
                        login: 'creator@test.com',
                    },
                    [assigneeID]: {
                        accountID: assigneeID,
                        avatar: '',
                        displayName: 'Assignee User',
                        login: 'assignee@test.com',
                    },
                },
                [`report_${taskReportID1}`]: taskReportA,
                [`report_${taskReportID2}`]: taskReportB,
            });

            const [result, count] = getSectionsByType(
                SearchUIUtils.getSections({
                    dateFnsLocale: undefined,
                    type: CONST.SEARCH.DATA_TYPES.TASK,
                    data: multiTaskData,
                    currentAccountID: creatorID,
                    currentUserEmail: 'creator@test.com',
                    translate: translateLocal,
                    formatPhoneNumber,
                    bankAccountList: {},
                    approvalRulesByPolicyID: undefined,
                    conciergeReportID: '999',
                    convertToDisplayString,
                    reportAttributes: {},
                }),
                SearchUIUtils.isTaskListItemType,
            );

            expect(result).toHaveLength(2);
            expect(count).toBe(2);
            expect(result.some((item) => item.reportName === 'First task')).toBe(true);
            expect(result.some((item) => item.reportName === 'Second task')).toBe(true);
        });

        it('should pass conciergeReportID through to getTaskSections and strip HTML from task names', () => {
            const taskReportID = 'task_report_400';
            const creatorID = 55555;
            const assigneeID = 66666;

            const htmlTaskReport = createMock<SearchTask>({
                type: CONST.REPORT.TYPE.TASK,
                accountID: creatorID,
                reportID: taskReportID,
                reportName: '<b>Bold task name</b>',
                description: '<i>Italic description</i>',
                managerID: assigneeID,
                parentReportID: 'parent_html',
                stateNum: CONST.REPORT.STATE_NUM.OPEN,
                statusNum: CONST.REPORT.STATUS_NUM.OPEN,
                created: '2025-01-20 10:00:00',
            });

            const taskDataWithHTML = createMock<OnyxTypes.SearchResults['data']>({
                personalDetailsList: {
                    [creatorID]: {
                        accountID: creatorID,
                        avatar: '',
                        displayName: 'HTML Creator',
                        login: 'creator@test.com',
                    },
                    [assigneeID]: {
                        accountID: assigneeID,
                        avatar: '',
                        displayName: 'HTML Assignee',
                        login: 'assignee@test.com',
                    },
                },
                [`report_${taskReportID}`]: htmlTaskReport,
            });

            const [result] = getSectionsByType(
                SearchUIUtils.getSections({
                    dateFnsLocale: undefined,
                    type: CONST.SEARCH.DATA_TYPES.TASK,
                    data: taskDataWithHTML,
                    currentAccountID: creatorID,
                    currentUserEmail: 'creator@test.com',
                    translate: translateLocal,
                    formatPhoneNumber,
                    bankAccountList: {},
                    approvalRulesByPolicyID: undefined,
                    conciergeReportID: '999',
                    convertToDisplayString,
                    reportAttributes: {},
                }),
                SearchUIUtils.isTaskListItemType,
            );

            expect(result).toHaveLength(1);
            // HTML should be stripped from reportName and description
            expect(result.at(0)?.reportName).toBe('Bold task name');
            expect(result.at(0)?.description).toBe('Italic description');
        });

        it('should filter out non-task reports when type is TASK', () => {
            const taskReportID = 'task_report_500';
            const nonTaskReportID = 'non_task_report_501';
            const creatorID = 77777;

            const realTaskReport = createMock<SearchTask>({
                type: CONST.REPORT.TYPE.TASK,
                accountID: creatorID,
                reportID: taskReportID,
                reportName: 'A real task',
                description: 'This is a task',
                managerID: creatorID,
                parentReportID: 'parent_mixed',
                stateNum: CONST.REPORT.STATE_NUM.OPEN,
                statusNum: CONST.REPORT.STATUS_NUM.OPEN,
                created: '2025-01-25 10:00:00',
            });

            const mixedData = createMock<OnyxTypes.SearchResults['data']>({
                personalDetailsList: {
                    [creatorID]: {
                        accountID: creatorID,
                        avatar: '',
                        displayName: 'Mixed Creator',
                        login: 'creator@test.com',
                    },
                },
                [`report_${taskReportID}`]: realTaskReport,
                [`report_${nonTaskReportID}`]: {
                    type: CONST.REPORT.TYPE.CHAT,
                    reportID: nonTaskReportID,
                    reportName: 'Not a task',
                },
            });

            const [result, count] = getSectionsByType(
                SearchUIUtils.getSections({
                    dateFnsLocale: undefined,
                    type: CONST.SEARCH.DATA_TYPES.TASK,
                    data: mixedData,
                    currentAccountID: creatorID,
                    currentUserEmail: 'creator@test.com',
                    translate: translateLocal,
                    formatPhoneNumber,
                    bankAccountList: {},
                    approvalRulesByPolicyID: undefined,
                    conciergeReportID: '999',
                    convertToDisplayString,
                    reportAttributes: {},
                }),
                SearchUIUtils.isTaskListItemType,
            );

            // Only the task report should be included
            expect(result).toHaveLength(1);
            expect(count).toBe(1);
            expect(result.at(0)?.reportName).toBe('A real task');
        });

        it('should handle task with conciergeReportID as undefined', () => {
            const taskReportID = 'task_report_600';
            const creatorID = 88888;
            const assigneeID = 99999;

            const noConciergeTaskReport = createMock<SearchTask>({
                type: CONST.REPORT.TYPE.TASK,
                accountID: creatorID,
                reportID: taskReportID,
                reportName: 'Task without concierge',
                description: 'No concierge here',
                managerID: assigneeID,
                parentReportID: 'parent_no_concierge',
                stateNum: CONST.REPORT.STATE_NUM.OPEN,
                statusNum: CONST.REPORT.STATUS_NUM.OPEN,
                created: '2025-02-01 10:00:00',
            });

            const taskData = createMock<OnyxTypes.SearchResults['data']>({
                personalDetailsList: {
                    [creatorID]: {
                        accountID: creatorID,
                        avatar: '',
                        displayName: 'Creator',
                        login: 'creator@test.com',
                    },
                    [assigneeID]: {
                        accountID: assigneeID,
                        avatar: '',
                        displayName: 'Assignee',
                        login: 'assignee@test.com',
                    },
                },
                [`report_${taskReportID}`]: noConciergeTaskReport,
            });

            // conciergeReportID is undefined, simulating the case where it hasn't been loaded from Onyx yet
            const [result, count] = getSectionsByType(
                SearchUIUtils.getSections({
                    dateFnsLocale: undefined,
                    type: CONST.SEARCH.DATA_TYPES.TASK,
                    data: taskData,
                    currentAccountID: creatorID,
                    currentUserEmail: 'creator@test.com',
                    translate: translateLocal,
                    formatPhoneNumber,
                    bankAccountList: {},
                    approvalRulesByPolicyID: undefined,
                    conciergeReportID: undefined,
                    convertToDisplayString,
                    reportAttributes: {},
                }),
                SearchUIUtils.isTaskListItemType,
            );

            expect(result).toHaveLength(1);
            expect(count).toBe(1);
            expect(result.at(0)?.reportName).toBe('Task without concierge');
        });

        describe('task status filter uses the live report instead of the stale snapshot', () => {
            const staleTaskReportID = 'task_report_700';
            const staleCreatorID = 121212;
            const staleAssigneeID = 131313;

            // The snapshot still says the task is open — this is exactly what `completeTask` leaves behind,
            // because it only writes to `report_<taskID>` and never patches `snapshot_<hash>`.
            const snapshotTask = createMock<SearchTask>({
                type: CONST.REPORT.TYPE.TASK,
                accountID: staleCreatorID,
                reportID: staleTaskReportID,
                reportName: 'Stale outstanding task',
                description: 'Completed but still in the snapshot as open',
                managerID: staleAssigneeID,
                parentReportID: 'parent_stale',
                stateNum: CONST.REPORT.STATE_NUM.OPEN,
                statusNum: CONST.REPORT.STATUS_NUM.OPEN,
                created: '2025-02-05 10:00:00',
            });

            const staleTaskData = createMock<OnyxTypes.SearchResults['data']>({
                personalDetailsList: {
                    [staleCreatorID]: {
                        accountID: staleCreatorID,
                        avatar: '',
                        displayName: 'Stale Creator',
                        login: 'creator@test.com',
                    },
                    [staleAssigneeID]: {
                        accountID: staleAssigneeID,
                        avatar: '',
                        displayName: 'Stale Assignee',
                        login: 'assignee@test.com',
                    },
                },
                [`report_${staleTaskReportID}`]: snapshotTask,
            });

            const getStaleTaskSections = (query: string) =>
                getSectionsByType(
                    SearchUIUtils.getSections({
                        dateFnsLocale: undefined,
                        type: CONST.SEARCH.DATA_TYPES.TASK,
                        data: staleTaskData,
                        currentAccountID: staleCreatorID,
                        currentUserEmail: 'creator@test.com',
                        translate: translateLocal,
                        formatPhoneNumber,
                        bankAccountList: {},
                        approvalRulesByPolicyID: undefined,
                        conciergeReportID: '999',
                        convertToDisplayString,
                        reportAttributes: {},
                        queryJSON: buildSearchQueryJSON(query),
                    }),
                    SearchUIUtils.isTaskListItemType,
                );

            beforeEach(async () => {
                // The live report has been completed, mirroring what `completeTask` merges into Onyx.
                await Onyx.merge(`${ONYXKEYS.COLLECTION.REPORT}${staleTaskReportID}`, {
                    ...snapshotTask,
                    stateNum: CONST.REPORT.STATE_NUM.APPROVED,
                    statusNum: CONST.REPORT.STATUS_NUM.APPROVED,
                });
                await waitForBatchedUpdates();
            });

            afterEach(async () => {
                await Onyx.set(`${ONYXKEYS.COLLECTION.REPORT}${staleTaskReportID}`, null);
                await waitForBatchedUpdates();
            });

            it('drops a completed task from the outstanding filter', () => {
                const [result, count] = getStaleTaskSections('type:task status:outstanding');

                expect(result).toHaveLength(0);
                expect(count).toBe(0);
            });

            it('keeps a completed task in the completed filter and reports its live status', () => {
                const [result, count] = getStaleTaskSections('type:task status:completed');

                expect(result).toHaveLength(1);
                expect(count).toBe(1);
                expect(result.at(0)?.statusNum).toBe(CONST.REPORT.STATUS_NUM.APPROVED);
                expect(result.at(0)?.stateNum).toBe(CONST.REPORT.STATE_NUM.APPROVED);
            });

            it('keeps a still-open task in the outstanding filter', async () => {
                await Onyx.merge(`${ONYXKEYS.COLLECTION.REPORT}${staleTaskReportID}`, {
                    stateNum: CONST.REPORT.STATE_NUM.OPEN,
                    statusNum: CONST.REPORT.STATUS_NUM.OPEN,
                });
                await waitForBatchedUpdates();

                const [result, count] = getStaleTaskSections('type:task status:outstanding');

                expect(result).toHaveLength(1);
                expect(count).toBe(1);
                expect(result.at(0)?.reportName).toBe('Stale outstanding task');
            });

            // A negated filter (`-status:completed`) keeps every status *except* the excluded ones, so it has to be
            // judged against the live report too. `-` is the negation prefix and `status` is negatable, so these
            // queries are reachable by typing them into the search router.
            it('drops a completed task from a negated completed filter', () => {
                const [result, count] = getStaleTaskSections('type:task -status:completed');

                expect(result).toHaveLength(0);
                expect(count).toBe(0);
            });

            it('keeps a completed task in a negated outstanding filter', () => {
                const [result, count] = getStaleTaskSections('type:task -status:outstanding');

                expect(result).toHaveLength(1);
                expect(count).toBe(1);
                expect(result.at(0)?.statusNum).toBe(CONST.REPORT.STATUS_NUM.APPROVED);
            });

            it('keeps a still-open task in a negated completed filter', async () => {
                await Onyx.merge(`${ONYXKEYS.COLLECTION.REPORT}${staleTaskReportID}`, {
                    stateNum: CONST.REPORT.STATE_NUM.OPEN,
                    statusNum: CONST.REPORT.STATUS_NUM.OPEN,
                });
                await waitForBatchedUpdates();

                const [result, count] = getStaleTaskSections('type:task -status:completed');

                expect(result).toHaveLength(1);
                expect(count).toBe(1);
                expect(result.at(0)?.statusNum).toBe(CONST.REPORT.STATUS_NUM.OPEN);
            });
        });

        describe('reopening a task re-filters against the live report', () => {
            const reopenedTaskReportID = 'task_report_701';
            const reopenedCreatorID = 141414;
            const reopenedAssigneeID = 151515;

            // Mirror image of the complete case: `reopenTask` writes only to `report_<taskID>`, so the snapshot is
            // left claiming the task is still completed.
            const completedSnapshotTask = createMock<SearchTask>({
                type: CONST.REPORT.TYPE.TASK,
                accountID: reopenedCreatorID,
                reportID: reopenedTaskReportID,
                reportName: 'Stale completed task',
                description: 'Reopened but still in the snapshot as completed',
                managerID: reopenedAssigneeID,
                parentReportID: 'parent_reopened',
                stateNum: CONST.REPORT.STATE_NUM.APPROVED,
                statusNum: CONST.REPORT.STATUS_NUM.APPROVED,
                created: '2025-02-06 10:00:00',
            });

            const reopenedTaskData = createMock<OnyxTypes.SearchResults['data']>({
                personalDetailsList: {
                    [reopenedCreatorID]: {
                        accountID: reopenedCreatorID,
                        avatar: '',
                        displayName: 'Reopened Creator',
                        login: 'reopencreator@test.com',
                    },
                    [reopenedAssigneeID]: {
                        accountID: reopenedAssigneeID,
                        avatar: '',
                        displayName: 'Reopened Assignee',
                        login: 'reopenassignee@test.com',
                    },
                },
                [`report_${reopenedTaskReportID}`]: completedSnapshotTask,
            });

            const getReopenedTaskSections = (query: string) =>
                getSectionsByType(
                    SearchUIUtils.getSections({
                        dateFnsLocale: undefined,
                        type: CONST.SEARCH.DATA_TYPES.TASK,
                        data: reopenedTaskData,
                        currentAccountID: reopenedCreatorID,
                        currentUserEmail: 'reopencreator@test.com',
                        translate: translateLocal,
                        formatPhoneNumber,
                        bankAccountList: {},
                        approvalRulesByPolicyID: undefined,
                        conciergeReportID: '999',
                        convertToDisplayString,
                        reportAttributes: {},
                        queryJSON: buildSearchQueryJSON(query),
                    }),
                    SearchUIUtils.isTaskListItemType,
                );

            beforeEach(async () => {
                // The live report has been reopened, mirroring what `reopenTask` merges into Onyx.
                await Onyx.merge(`${ONYXKEYS.COLLECTION.REPORT}${reopenedTaskReportID}`, {
                    ...completedSnapshotTask,
                    stateNum: CONST.REPORT.STATE_NUM.OPEN,
                    statusNum: CONST.REPORT.STATUS_NUM.OPEN,
                });
                await waitForBatchedUpdates();
            });

            afterEach(async () => {
                await Onyx.set(`${ONYXKEYS.COLLECTION.REPORT}${reopenedTaskReportID}`, null);
                await waitForBatchedUpdates();
            });

            it('drops a reopened task from the completed filter', () => {
                const [result, count] = getReopenedTaskSections('type:task status:completed');

                expect(result).toHaveLength(0);
                expect(count).toBe(0);
            });

            it('shows a reopened task under the outstanding filter with its live status', () => {
                const [result, count] = getReopenedTaskSections('type:task status:outstanding');

                expect(result).toHaveLength(1);
                expect(count).toBe(1);
                expect(result.at(0)?.reportName).toBe('Stale completed task');
                expect(result.at(0)?.statusNum).toBe(CONST.REPORT.STATUS_NUM.OPEN);
                expect(result.at(0)?.stateNum).toBe(CONST.REPORT.STATE_NUM.OPEN);
            });
        });

        describe('getReportSections computed fields (totalDisplaySpend, nonReimbursableSpend, reimbursableSpend, isAllScanning)', () => {
            const testReportID = 'spend-test-report';
            const testTxID1 = 'spend-tx-1';
            const testTxID2 = 'spend-tx-2';

            function makeSpendTestData(reportOverrides: Partial<OnyxTypes.Report>, transactionOverrides: Array<{transactionID: string; overrides?: Partial<OnyxTypes.Transaction>}>) {
                const baseData = {
                    ...searchResults.data,
                    [`${ONYXKEYS.COLLECTION.REPORT}${testReportID}`]: {
                        ...report1,
                        reportID: testReportID,
                        transactionCount: transactionOverrides.length,
                        ...reportOverrides,
                    },
                    [`${ONYXKEYS.COLLECTION.REPORT_ACTIONS}${testReportID}`]: {},
                };

                for (const tx of transactionOverrides) {
                    Object.assign(baseData, {
                        [`${ONYXKEYS.COLLECTION.TRANSACTION}${tx.transactionID}`]: {
                            ...searchResults.data[`${ONYXKEYS.COLLECTION.TRANSACTION}${transactionID2}`],
                            transactionID: tx.transactionID,
                            reportID: testReportID,
                            ...tx.overrides,
                        },
                    });
                }

                return baseData;
            }

            function getComputedFields(data: typeof searchResults.data) {
                const sections = getSectionsByType(
                    SearchUIUtils.getSections({
                        dateFnsLocale: undefined,
                        type: CONST.SEARCH.DATA_TYPES.EXPENSE_REPORT,
                        data,
                        currentAccountID: adminAccountID,
                        currentUserEmail: '',
                        translate: translateLocal,
                        formatPhoneNumber,
                        bankAccountList: {},
                        approvalRulesByPolicyID: undefined,
                        conciergeReportID: undefined,
                        convertToDisplayString,
                        reportAttributes: {},
                    }),
                    SearchUIUtils.isTransactionReportGroupListItemType,
                )[0];

                const item = sections.find((s) => s.keyForList === testReportID);
                expect(item).toBeDefined();
                return {
                    totalDisplaySpend: item?.totalDisplaySpend,
                    nonReimbursableSpend: item?.nonReimbursableSpend,
                    reimbursableSpend: item?.reimbursableSpend,
                    isAllScanning: item?.isAllScanning,
                };
            }

            it('should compute spend breakdown for expense report with only reimbursable spend', () => {
                const data = makeSpendTestData({total: -3000, nonReimbursableTotal: 0, type: CONST.REPORT.TYPE.EXPENSE}, [{transactionID: testTxID1}]);
                const fields = getComputedFields(data);
                expect(fields.totalDisplaySpend).toBe(3000);
                expect(fields.reimbursableSpend).toBe(3000);
                expect(fields.nonReimbursableSpend).toBe(-0);
            });

            it('should compute spend breakdown for expense report with mixed reimbursable and non-reimbursable spend', () => {
                const data = makeSpendTestData({total: -5000, nonReimbursableTotal: -2000, type: CONST.REPORT.TYPE.EXPENSE}, [{transactionID: testTxID1}, {transactionID: testTxID2}]);
                const fields = getComputedFields(data);
                expect(fields.totalDisplaySpend).toBe(5000);
                expect(fields.nonReimbursableSpend).toBe(2000);
                expect(fields.reimbursableSpend).toBe(3000);
            });

            it('should compute spend breakdown for expense report with only non-reimbursable spend', () => {
                const data = makeSpendTestData({total: -4000, nonReimbursableTotal: -4000, type: CONST.REPORT.TYPE.EXPENSE}, [{transactionID: testTxID1}]);
                const fields = getComputedFields(data);
                expect(fields.totalDisplaySpend).toBe(4000);
                expect(fields.nonReimbursableSpend).toBe(4000);
                expect(fields.reimbursableSpend).toBe(0);
            });

            it('should compute spend breakdown for IOU report (non-expense type)', () => {
                const data = makeSpendTestData({total: 7500, nonReimbursableTotal: 2500, type: CONST.REPORT.TYPE.IOU}, [{transactionID: testTxID1}]);
                const fields = getComputedFields(data);
                expect(fields.totalDisplaySpend).toBe(7500);
                expect(fields.nonReimbursableSpend).toBe(2500);
                expect(fields.reimbursableSpend).toBe(5000);
            });

            it('should return zero spend breakdown when total and nonReimbursableTotal are both 0', () => {
                const data = makeSpendTestData({total: 0, nonReimbursableTotal: 0, type: CONST.REPORT.TYPE.EXPENSE}, [{transactionID: testTxID1}]);
                const fields = getComputedFields(data);
                expect(fields.totalDisplaySpend).toBe(0);
                expect(fields.nonReimbursableSpend).toBe(0);
                expect(fields.reimbursableSpend).toBe(0);
            });

            it('should set isAllScanning=true when all transactions are scanning', () => {
                const scanningReceipt = {state: CONST.IOU.RECEIPT_STATE.SCANNING};
                const data = makeSpendTestData({total: -2000, type: CONST.REPORT.TYPE.EXPENSE}, [
                    {transactionID: testTxID1, overrides: {receipt: scanningReceipt, merchant: '', modifiedMerchant: ''}},
                    {transactionID: testTxID2, overrides: {receipt: scanningReceipt, merchant: '', modifiedMerchant: ''}},
                ]);
                const fields = getComputedFields(data);
                expect(fields.isAllScanning).toBe(true);
            });

            it('should set isAllScanning=false when some transactions are not scanning', () => {
                const scanningReceipt = {state: CONST.IOU.RECEIPT_STATE.SCANNING};
                const data = makeSpendTestData({total: -2000, type: CONST.REPORT.TYPE.EXPENSE}, [
                    {transactionID: testTxID1, overrides: {receipt: scanningReceipt, merchant: '', modifiedMerchant: ''}},
                    {transactionID: testTxID2},
                ]);
                const fields = getComputedFields(data);
                expect(fields.isAllScanning).toBe(false);
            });

            it('should set isAllScanning=false when there are no transactions', () => {
                const data = makeSpendTestData({total: 0, transactionCount: 0, type: CONST.REPORT.TYPE.EXPENSE}, []);
                const fields = getComputedFields(data);
                expect(fields.isAllScanning).toBe(false);
            });
        });

        describe('getReportSections pre-computed avatar fields (primaryAvatar, secondaryAvatar, avatarType)', () => {
            const avatarTestReportID = 'avatar-test-report';
            const avatarTestTxID = 'avatar-tx-1';

            function makeAvatarTestData(reportOverrides: Partial<OnyxTypes.Report> = {}) {
                return {
                    ...searchResults.data,
                    [`${ONYXKEYS.COLLECTION.REPORT}${avatarTestReportID}`]: {
                        ...report1,
                        reportID: avatarTestReportID,
                        ownerAccountID: adminAccountID,
                        type: CONST.REPORT.TYPE.EXPENSE,
                        policyID,
                        ...reportOverrides,
                    },
                    [`${ONYXKEYS.COLLECTION.REPORT_ACTIONS}${avatarTestReportID}`]: {},
                    [`${ONYXKEYS.COLLECTION.TRANSACTION}${avatarTestTxID}`]: {
                        ...searchResults.data[`${ONYXKEYS.COLLECTION.TRANSACTION}${transactionID2}`],
                        transactionID: avatarTestTxID,
                        reportID: avatarTestReportID,
                    },
                };
            }

            function getAvatarFields(data: typeof searchResults.data) {
                const sections = getSectionsByType(
                    SearchUIUtils.getSections({
                        dateFnsLocale: undefined,
                        type: CONST.SEARCH.DATA_TYPES.EXPENSE_REPORT,
                        data,
                        currentAccountID: adminAccountID,
                        currentUserEmail: '',
                        translate: translateLocal,
                        formatPhoneNumber,
                        bankAccountList: {},
                        approvalRulesByPolicyID: undefined,
                        conciergeReportID: undefined,
                        convertToDisplayString,
                        reportAttributes: {},
                    }),
                    SearchUIUtils.isTransactionReportGroupListItemType,
                )[0];

                const item = sections.find((s) => s.keyForList === avatarTestReportID);
                expect(item).toBeDefined();
                return {
                    primaryAvatar: item?.primaryAvatar,
                    secondaryAvatar: item?.secondaryAvatar,
                    avatarType: item?.avatarType,
                };
            }

            it('should pre-compute primaryAvatar from the report owner personal details', () => {
                const data = makeAvatarTestData();
                const fields = getAvatarFields(data);
                expect(fields.primaryAvatar).toBeDefined();
                expect(fields.primaryAvatar?.id).toBe(adminAccountID);
                expect(fields.primaryAvatar?.type).toBe(CONST.ICON_TYPE_AVATAR);
            });

            it('should pre-compute secondaryAvatar as workspace icon', () => {
                const data = makeAvatarTestData();
                const fields = getAvatarFields(data);
                expect(fields.secondaryAvatar).toBeDefined();
                expect(fields.secondaryAvatar?.type).toBe(CONST.ICON_TYPE_WORKSPACE);
                expect(fields.secondaryAvatar?.id).toBe(policyID);
            });

            it('should set avatarType=SUBSCRIPT for expense reports with a named workspace icon', () => {
                const data = makeAvatarTestData();
                const fields = getAvatarFields(data);
                expect(fields.avatarType).toBe(CONST.REPORT_ACTION_AVATARS.TYPE.SUBSCRIPT);
            });

            it('should set avatarType for IOU reports', () => {
                const data = makeAvatarTestData({type: CONST.REPORT.TYPE.IOU, managerID: adminAccountID});
                const fields = getAvatarFields(data);
                expect(fields.primaryAvatar).toBeDefined();
                expect(fields.secondaryAvatar).toBeDefined();
                expect(fields.avatarType).toBeDefined();
            });

            it('should use owner avatar from personalDetailsList when available', () => {
                const data = makeAvatarTestData({ownerAccountID: receiverAccountID});
                // Add receiver to personalDetailsList
                data.personalDetailsList = {
                    ...data.personalDetailsList,
                    [receiverAccountID]: {
                        accountID: receiverAccountID,
                        avatar: 'https://example.com/receiver-avatar.png',
                        displayName: 'Receiver',
                        login: receiverEmail,
                    },
                };
                const fields = getAvatarFields(data);
                expect(fields.primaryAvatar?.id).toBe(receiverAccountID);
                expect(fields.primaryAvatar?.source).toBe('https://example.com/receiver-avatar.png');
            });

            it('should produce stable avatar structure across identical calls', () => {
                const data = makeAvatarTestData();
                const fields1 = getAvatarFields(data);
                const fields2 = getAvatarFields(data);
                expect(fields1.primaryAvatar?.id).toBe(fields2.primaryAvatar?.id);
                expect(fields1.secondaryAvatar?.id).toBe(fields2.secondaryAvatar?.id);
                expect(fields1.avatarType).toBe(fields2.avatarType);
            });
        });

        const TEST_QUERY_HASH = 99999;
        const expenseType: typeof CONST.SEARCH.DATA_TYPES.EXPENSE = CONST.SEARCH.DATA_TYPES.EXPENSE;

        function makeExpenseQueryJSON(status: string[] | undefined, isNegated = false) {
            const operator = isNegated ? CONST.SEARCH.SYNTAX_OPERATORS.NOT_EQUAL_TO : CONST.SEARCH.SYNTAX_OPERATORS.EQUAL_TO;
            const flatFilters = status
                ? [
                      {
                          key: CONST.SEARCH.SYNTAX_FILTER_KEYS.STATUS,
                          filters: status.map((value) => ({operator, value})),
                      },
                  ]
                : [];
            return {
                type: expenseType,
                sortBy: CONST.SEARCH.TABLE_COLUMNS.DATE,
                sortOrder: CONST.SEARCH.SORT_ORDER.DESC,
                view: CONST.SEARCH.VIEW.TABLE,
                hash: TEST_QUERY_HASH,
                flatFilters,
                inputQuery: 'type:expense' as const,
                recentSearchHash: TEST_QUERY_HASH,
                similarSearchHash: TEST_QUERY_HASH,
                filters: {
                    operator: CONST.SEARCH.SYNTAX_OPERATORS.AND,
                    left: CONST.SEARCH.SYNTAX_FILTER_KEYS.TYPE,
                    right: CONST.SEARCH.DATA_TYPES.EXPENSE,
                },
            };
        }

        // `getSections` only routes to `getReportSections` for `expense-report`, so an `expense` query never
        // exercises that path in production.
        function makeExpenseReportQueryJSON(status: string[] | undefined, isNegated = false) {
            return {
                ...makeExpenseQueryJSON(status, isNegated),
                type: CONST.SEARCH.DATA_TYPES.EXPENSE_REPORT,
                inputQuery: 'type:expense-report' as const,
                filters: {
                    operator: CONST.SEARCH.SYNTAX_OPERATORS.AND,
                    left: CONST.SEARCH.SYNTAX_FILTER_KEYS.TYPE,
                    right: CONST.SEARCH.DATA_TYPES.EXPENSE_REPORT,
                },
            };
        }

        function makeBillQueryJSON(status: string[] | undefined) {
            return {
                ...makeExpenseQueryJSON(status),
                type: CONST.SEARCH.DATA_TYPES.BILL,
                inputQuery: 'type:bill' as const,
                filters: {
                    operator: CONST.SEARCH.SYNTAX_OPERATORS.AND,
                    left: CONST.SEARCH.SYNTAX_FILTER_KEYS.TYPE,
                    right: CONST.SEARCH.DATA_TYPES.BILL,
                },
            };
        }

        describe('getTransactionsSections filtering and edge cases', () => {
            const filterTestReportID = 'filter-report-1';
            const filterTestTxID = 'filter-tx-1';

            function makeFilterTestData(reportOverrides: Record<string, unknown> = {}, txOverrides: Record<string, unknown> = {}, extraData: Record<string, unknown> = {}) {
                return {
                    ...searchResults.data,
                    [`${ONYXKEYS.COLLECTION.REPORT}${filterTestReportID}`]: {
                        ...report1,
                        reportID: filterTestReportID,
                        ...reportOverrides,
                    },
                    [`${ONYXKEYS.COLLECTION.REPORT_ACTIONS}${filterTestReportID}`]: {},
                    [`${ONYXKEYS.COLLECTION.TRANSACTION}${filterTestTxID}`]: {
                        ...searchResults.data[`${ONYXKEYS.COLLECTION.TRANSACTION}${transactionID}`],
                        transactionID: filterTestTxID,
                        reportID: filterTestReportID,
                        ...txOverrides,
                    },
                    ...extraData,
                };
            }

            function callGetTransactionsSections(data: typeof searchResults.data, options: Record<string, unknown> = {}) {
                return getSectionsByType(
                    SearchUIUtils.getSections({
                        dateFnsLocale: undefined,
                        type: CONST.SEARCH.DATA_TYPES.EXPENSE,
                        data,
                        currentAccountID: adminAccountID,
                        currentUserEmail: adminEmail,
                        translate: translateLocal,
                        formatPhoneNumber,
                        bankAccountList: {},
                        approvalRulesByPolicyID: undefined,
                        conciergeReportID: undefined,
                        ...options,
                        convertToDisplayString,
                        reportAttributes: {},
                    }),
                    SearchUIUtils.isTransactionListItemType,
                );
            }

            it('should include transactions when queryJSON status matches report state (DRAFTS)', () => {
                const data = makeFilterTestData({stateNum: CONST.REPORT.STATE_NUM.OPEN, statusNum: CONST.REPORT.STATUS_NUM.OPEN});
                const [sections] = callGetTransactionsSections(data, {queryJSON: makeExpenseQueryJSON([CONST.SEARCH.STATUS.EXPENSE.DRAFTS])});
                expect(sections.some((s) => s.transactionID === filterTestTxID)).toBe(true);
            });

            it('should exclude transactions when queryJSON status does not match report state', () => {
                const data = makeFilterTestData({stateNum: CONST.REPORT.STATE_NUM.OPEN, statusNum: CONST.REPORT.STATUS_NUM.OPEN});
                const [sections] = callGetTransactionsSections(data, {queryJSON: makeExpenseQueryJSON([CONST.SEARCH.STATUS.EXPENSE.OUTSTANDING])});
                expect(sections.some((s) => s.transactionID === filterTestTxID)).toBe(false);
            });

            it('should include transactions when queryJSON status is an array and at least one matches', () => {
                const data = makeFilterTestData({stateNum: CONST.REPORT.STATE_NUM.OPEN, statusNum: CONST.REPORT.STATUS_NUM.OPEN});
                const [sections] = callGetTransactionsSections(data, {
                    queryJSON: makeExpenseQueryJSON([CONST.SEARCH.STATUS.EXPENSE.OUTSTANDING, CONST.SEARCH.STATUS.EXPENSE.DRAFTS]),
                });
                expect(sections.some((s) => s.transactionID === filterTestTxID)).toBe(true);
            });

            it('should exclude transactions when queryJSON status is an array and none match', () => {
                const data = makeFilterTestData({stateNum: CONST.REPORT.STATE_NUM.OPEN, statusNum: CONST.REPORT.STATUS_NUM.OPEN});
                const [sections] = callGetTransactionsSections(data, {
                    queryJSON: makeExpenseQueryJSON([CONST.SEARCH.STATUS.EXPENSE.OUTSTANDING, CONST.SEARCH.STATUS.EXPENSE.APPROVED]),
                });
                expect(sections.some((s) => s.transactionID === filterTestTxID)).toBe(false);
            });

            it('should include transactions when queryJSON status is an invalid string', () => {
                const data = makeFilterTestData({stateNum: CONST.REPORT.STATE_NUM.OPEN, statusNum: CONST.REPORT.STATUS_NUM.OPEN});
                const [sections] = callGetTransactionsSections(data, {queryJSON: makeExpenseQueryJSON(['not_a_valid_status'])});
                expect(sections.some((s) => s.transactionID === filterTestTxID)).toBe(true);
            });

            it('should include transactions when queryJSON status array contains only invalid strings', () => {
                const data = makeFilterTestData({stateNum: CONST.REPORT.STATE_NUM.OPEN, statusNum: CONST.REPORT.STATUS_NUM.OPEN});
                const [sections] = callGetTransactionsSections(data, {queryJSON: makeExpenseQueryJSON(['invalid1', 'invalid2'])});
                expect(sections.some((s) => s.transactionID === filterTestTxID)).toBe(true);
            });

            it('should include transactions when queryJSON status is the backend-only all value', () => {
                const data = makeFilterTestData({stateNum: CONST.REPORT.STATE_NUM.SUBMITTED, statusNum: CONST.REPORT.STATUS_NUM.SUBMITTED});
                const [sections] = callGetTransactionsSections(data, {queryJSON: makeExpenseQueryJSON(['all'])});
                expect(sections.some((s) => s.transactionID === filterTestTxID)).toBe(true);
            });

            it('should filter on the valid status when queryJSON status mixes a valid status with an invalid one', () => {
                const data = makeFilterTestData({stateNum: CONST.REPORT.STATE_NUM.SUBMITTED, statusNum: CONST.REPORT.STATUS_NUM.SUBMITTED});
                const [outstandingSections] = callGetTransactionsSections(data, {queryJSON: makeExpenseQueryJSON(['all', CONST.SEARCH.STATUS.EXPENSE.OUTSTANDING])});
                expect(outstandingSections.some((s) => s.transactionID === filterTestTxID)).toBe(true);

                const [draftsSections] = callGetTransactionsSections(data, {queryJSON: makeExpenseQueryJSON(['all', CONST.SEARCH.STATUS.EXPENSE.DRAFTS])});
                expect(draftsSections.some((s) => s.transactionID === filterTestTxID)).toBe(false);
            });

            it('should include transactions when queryJSON status is ALL', () => {
                const data = makeFilterTestData({stateNum: CONST.REPORT.STATE_NUM.SUBMITTED, statusNum: CONST.REPORT.STATUS_NUM.SUBMITTED});
                const [sections] = callGetTransactionsSections(data, {queryJSON: makeExpenseQueryJSON(undefined)});
                expect(sections.some((s) => s.transactionID === filterTestTxID)).toBe(true);
            });

            it('should include transactions when negated status excludes a different status than the report state', () => {
                // Report is OUTSTANDING but we negate DRAFTS, so OUTSTANDING is not excluded and the transaction is shown.
                const data = makeFilterTestData({stateNum: CONST.REPORT.STATE_NUM.SUBMITTED, statusNum: CONST.REPORT.STATUS_NUM.SUBMITTED});
                const [sections] = callGetTransactionsSections(data, {queryJSON: makeExpenseQueryJSON([CONST.SEARCH.STATUS.EXPENSE.DRAFTS], true)});
                expect(sections.some((s) => s.transactionID === filterTestTxID)).toBe(true);
            });

            it('should include transactions when negated status array excludes statuses other than the report state', () => {
                // Report is OUTSTANDING and we negate DRAFTS + APPROVED, so OUTSTANDING is not excluded and the transaction is shown.
                const data = makeFilterTestData({stateNum: CONST.REPORT.STATE_NUM.SUBMITTED, statusNum: CONST.REPORT.STATUS_NUM.SUBMITTED});
                const [sections] = callGetTransactionsSections(data, {
                    queryJSON: makeExpenseQueryJSON([CONST.SEARCH.STATUS.EXPENSE.DRAFTS, CONST.SEARCH.STATUS.EXPENSE.APPROVED], true),
                });
                expect(sections.some((s) => s.transactionID === filterTestTxID)).toBe(true);
            });

            it('should exclude transactions when negated status excludes every status matching the report (including ALL)', () => {
                // Report is OUTSTANDING and we negate both OUTSTANDING and ALL, so no non-excluded predicate matches and the transaction is hidden.
                const data = makeFilterTestData({stateNum: CONST.REPORT.STATE_NUM.SUBMITTED, statusNum: CONST.REPORT.STATUS_NUM.SUBMITTED});
                const [sections] = callGetTransactionsSections(data, {
                    queryJSON: makeExpenseQueryJSON([CONST.SEARCH.STATUS.EXPENSE.OUTSTANDING], true),
                });
                expect(sections.some((s) => s.transactionID === filterTestTxID)).toBe(false);
            });

            it('should include UNREPORTED transactions when there is no associated report', () => {
                const unreportedTxID = 'unreported-tx-1';
                const data = {
                    ...searchResults.data,
                    [`${ONYXKEYS.COLLECTION.TRANSACTION}${unreportedTxID}`]: {
                        ...searchResults.data[`${ONYXKEYS.COLLECTION.TRANSACTION}${transactionID}`],
                        transactionID: unreportedTxID,
                        reportID: 'nonexistent-report',
                    },
                };
                const [sections] = callGetTransactionsSections(data, {queryJSON: makeExpenseQueryJSON([CONST.SEARCH.STATUS.EXPENSE.UNREPORTED])});
                expect(sections.some((s) => s.transactionID === unreportedTxID)).toBe(true);
            });

            it('should include transactions matching each valid expense status (OUTSTANDING, APPROVED, PAID, DONE)', () => {
                const statusToReportState: Array<{status: string; stateNum: number; statusNum: number}> = [
                    {status: CONST.SEARCH.STATUS.EXPENSE.OUTSTANDING, stateNum: CONST.REPORT.STATE_NUM.SUBMITTED, statusNum: CONST.REPORT.STATUS_NUM.SUBMITTED},
                    {status: CONST.SEARCH.STATUS.EXPENSE.APPROVED, stateNum: CONST.REPORT.STATE_NUM.APPROVED, statusNum: CONST.REPORT.STATUS_NUM.APPROVED},
                    {status: CONST.SEARCH.STATUS.EXPENSE.PAID, stateNum: CONST.REPORT.STATE_NUM.APPROVED, statusNum: CONST.REPORT.STATUS_NUM.REIMBURSED},
                    {status: CONST.SEARCH.STATUS.EXPENSE.DONE, stateNum: CONST.REPORT.STATE_NUM.APPROVED, statusNum: CONST.REPORT.STATUS_NUM.CLOSED},
                ];

                for (const {status, stateNum, statusNum} of statusToReportState) {
                    const data = makeFilterTestData({stateNum, statusNum});
                    const [sections] = callGetTransactionsSections(data, {queryJSON: makeExpenseQueryJSON([status])});
                    expect(sections.some((s) => s.transactionID === filterTestTxID)).toBe(true);
                }
            });

            it('should include a Submitted and Closed report in the DONE filter', () => {
                // Given a report that a canceled payment on a policy with optional approval left Submitted and Closed
                const data = makeFilterTestData({stateNum: CONST.REPORT.STATE_NUM.SUBMITTED, statusNum: CONST.REPORT.STATUS_NUM.CLOSED});

                // When the sections are built for the Done filter
                const [sections] = callGetTransactionsSections(data, {queryJSON: makeExpenseQueryJSON([CONST.SEARCH.STATUS.EXPENSE.DONE])});

                // Then the report stays in the results, because the server returns it for status:done
                expect(sections.some((s) => s.transactionID === filterTestTxID)).toBe(true);
            });

            it('should bypass status filter when isActionLoadingSet contains the report metadata key', () => {
                const data = makeFilterTestData({stateNum: CONST.REPORT.STATE_NUM.OPEN, statusNum: CONST.REPORT.STATUS_NUM.OPEN});
                const loadingSet = new Set([`${ONYXKEYS.COLLECTION.RAM_ONLY_REPORT_LOADING_STATE}${filterTestReportID}`]);
                const [sections] = callGetTransactionsSections(data, {
                    queryJSON: makeExpenseQueryJSON([CONST.SEARCH.STATUS.EXPENSE.OUTSTANDING]),
                    isActionLoadingSet: loadingSet,
                });
                expect(sections.some((s) => s.transactionID === filterTestTxID)).toBe(true);
            });

            it('should exclude the tracked optimistic item from a terminal status filter it can never match (DELETED)', () => {
                // A just-created draft expense (OPEN report, not in the trash report) is the tracked optimistic item.
                // It must not leak into the "Deleted" tab.
                const data = makeFilterTestData({stateNum: CONST.REPORT.STATE_NUM.OPEN, statusNum: CONST.REPORT.STATUS_NUM.OPEN});
                const [sections] = callGetTransactionsSections(data, {
                    queryJSON: makeExpenseQueryJSON([CONST.SEARCH.STATUS.EXPENSE.DELETED]),
                    optimisticTransactionID: filterTestTxID,
                });
                expect(sections.some((s) => s.transactionID === filterTestTxID)).toBe(false);
            });

            it('should exclude the tracked optimistic item from other terminal status filters (APPROVED)', () => {
                const data = makeFilterTestData({stateNum: CONST.REPORT.STATE_NUM.OPEN, statusNum: CONST.REPORT.STATUS_NUM.OPEN});
                const [sections] = callGetTransactionsSections(data, {
                    queryJSON: makeExpenseQueryJSON([CONST.SEARCH.STATUS.EXPENSE.APPROVED]),
                    optimisticTransactionID: filterTestTxID,
                });
                expect(sections.some((s) => s.transactionID === filterTestTxID)).toBe(false);
            });

            it('should keep the tracked optimistic item visible under a compatible status filter (DRAFTS)', () => {
                const data = makeFilterTestData({stateNum: CONST.REPORT.STATE_NUM.OPEN, statusNum: CONST.REPORT.STATUS_NUM.OPEN});
                const [sections] = callGetTransactionsSections(data, {
                    queryJSON: makeExpenseQueryJSON([CONST.SEARCH.STATUS.EXPENSE.DRAFTS]),
                    optimisticTransactionID: filterTestTxID,
                });
                expect(sections.some((s) => s.transactionID === filterTestTxID)).toBe(true);
            });

            it('should keep the tracked optimistic item visible when there is no status filter', () => {
                const data = makeFilterTestData({stateNum: CONST.REPORT.STATE_NUM.OPEN, statusNum: CONST.REPORT.STATUS_NUM.OPEN});
                const [sections] = callGetTransactionsSections(data, {
                    queryJSON: makeExpenseQueryJSON(undefined),
                    optimisticTransactionID: filterTestTxID,
                });
                expect(sections.some((s) => s.transactionID === filterTestTxID)).toBe(true);
            });

            it('should keep the tracked optimistic item visible under a negated terminal status filter (not DELETED)', () => {
                const data = makeFilterTestData({stateNum: CONST.REPORT.STATE_NUM.OPEN, statusNum: CONST.REPORT.STATUS_NUM.OPEN});
                const [sections] = callGetTransactionsSections(data, {
                    queryJSON: makeExpenseQueryJSON([CONST.SEARCH.STATUS.EXPENSE.DELETED], true),
                    optimisticTransactionID: filterTestTxID,
                });
                expect(sections.some((s) => s.transactionID === filterTestTxID)).toBe(true);
            });

            it('should exclude transactions with missing transactionID', () => {
                const data = makeFilterTestData({}, {transactionID: ''});
                const [sections] = callGetTransactionsSections(data);
                expect(sections.some((s) => s.transactionID === '')).toBe(false);
            });

            it('should return empty sections when data has no transaction keys', () => {
                const data = {...searchResults.data};
                for (const key of Object.keys(data)) {
                    if (key.startsWith(ONYXKEYS.COLLECTION.TRANSACTION)) {
                        Reflect.deleteProperty(data, key);
                    }
                }
                const [sections, count] = callGetTransactionsSections(data);
                expect(sections).toEqual([]);
                expect(count).toBe(0);
            });

            it('should set formattedTo to empty string when report is missing', () => {
                const orphanTxID = 'orphan-tx-1';
                const data = {
                    ...searchResults.data,
                    [`${ONYXKEYS.COLLECTION.TRANSACTION}${orphanTxID}`]: {
                        ...searchResults.data[`${ONYXKEYS.COLLECTION.TRANSACTION}${transactionID}`],
                        transactionID: orphanTxID,
                        reportID: 'no-such-report',
                    },
                };
                const [sections] = callGetTransactionsSections(data);
                const item = sections.find((s) => s.transactionID === orphanTxID);
                expect(item).toBeDefined();
                expect(item?.formattedTo).toBe('');
            });

            it('should set formattedTo to empty string for open expense reports', () => {
                const data = makeFilterTestData({stateNum: CONST.REPORT.STATE_NUM.OPEN, statusNum: CONST.REPORT.STATUS_NUM.OPEN, type: CONST.REPORT.TYPE.EXPENSE});
                const [sections] = callGetTransactionsSections(data);
                const item = sections.find((s) => s.transactionID === filterTestTxID);
                expect(item).toBeDefined();
                expect(item?.formattedTo).toBe('');
            });

            it('should resolve from using reportAction actorAccountID when available', () => {
                const actorAccountID = approverAccountID;
                const data = makeFilterTestData(
                    {stateNum: CONST.REPORT.STATE_NUM.SUBMITTED, statusNum: CONST.REPORT.STATUS_NUM.SUBMITTED, managerID: adminAccountID},
                    {},
                    {
                        [`${ONYXKEYS.COLLECTION.REPORT_ACTIONS}${filterTestReportID}`]: {
                            ra1: {
                                ...reportAction1,
                                actorAccountID,
                                reportActionID: 'ra1',
                                reportID: filterTestReportID,
                                originalMessage: {
                                    type: CONST.IOU.REPORT_ACTION_TYPE.CREATE,
                                    IOUTransactionID: filterTestTxID,
                                },
                            },
                        },
                        personalDetailsList: {
                            [adminAccountID]: {
                                accountID: adminAccountID,
                                avatar: 'https://example.com/avatar.png',
                                displayName: 'Admin',
                                login: adminEmail,
                            },
                            [actorAccountID]: {
                                accountID: actorAccountID,
                                avatar: 'https://example.com/approver.png',
                                displayName: 'Approver',
                                login: approverEmail,
                            },
                        },
                    },
                );
                const [sections] = callGetTransactionsSections(data);
                const item = sections.find((s) => s.transactionID === filterTestTxID);
                expect(item?.from?.accountID).toBe(actorAccountID);
            });

            it('should fall back to report ownerAccountID for from when no reportAction actorAccountID', () => {
                const data = makeFilterTestData(
                    {stateNum: CONST.REPORT.STATE_NUM.SUBMITTED, statusNum: CONST.REPORT.STATUS_NUM.SUBMITTED, ownerAccountID: adminAccountID, managerID: adminAccountID},
                    {},
                    {[`${ONYXKEYS.COLLECTION.REPORT_ACTIONS}${filterTestReportID}`]: {}},
                );
                const [sections] = callGetTransactionsSections(data);
                const item = sections.find((s) => s.transactionID === filterTestTxID);
                expect(item?.from?.accountID).toBe(adminAccountID);
            });

            it('should set exported to empty string when transaction has no reportID', () => {
                const noReportTxID = 'no-report-tx';
                const data = {
                    ...searchResults.data,
                    [`${ONYXKEYS.COLLECTION.TRANSACTION}${noReportTxID}`]: {
                        ...searchResults.data[`${ONYXKEYS.COLLECTION.TRANSACTION}${transactionID}`],
                        transactionID: noReportTxID,
                        reportID: '',
                    },
                };
                const [sections] = callGetTransactionsSections(data);
                const item = sections.find((s) => s.transactionID === noReportTxID);
                expect(item).toBeDefined();
                expect(item?.exported).toBe('');
            });

            it('should set category to empty string for IOU reports', () => {
                const iouTxID = 'iou-cat-tx';
                const iouReportID = 'iou-cat-report';
                const data = {
                    ...searchResults.data,
                    [`${ONYXKEYS.COLLECTION.REPORT}${iouReportID}`]: {
                        ...report3,
                        reportID: iouReportID,
                        type: CONST.REPORT.TYPE.IOU,
                    },
                    [`${ONYXKEYS.COLLECTION.REPORT_ACTIONS}${iouReportID}`]: {},
                    [`${ONYXKEYS.COLLECTION.TRANSACTION}${iouTxID}`]: {
                        ...searchResults.data[`${ONYXKEYS.COLLECTION.TRANSACTION}${transactionID}`],
                        transactionID: iouTxID,
                        reportID: iouReportID,
                        category: 'Food',
                    },
                };
                const [sections] = callGetTransactionsSections(data);
                const item = sections.find((s) => s.transactionID === iouTxID);
                expect(item?.category).toBe('');
            });

            it('should preserve category for non-IOU reports', () => {
                const data = makeFilterTestData({type: CONST.REPORT.TYPE.EXPENSE}, {category: 'Travel'});
                const [sections] = callGetTransactionsSections(data);
                const item = sections.find((s) => s.transactionID === filterTestTxID);
                expect(item?.category).toBe('Travel');
            });

            it('should populate submitted/approved from live actions missing from the snapshot (offline submit/approve reflected in the Expenses view)', () => {
                const submittedAt = '2024-12-20 08:00:00';
                const approvedAt = '2024-12-22 09:30:00';
                const data = makeFilterTestData(
                    {type: CONST.REPORT.TYPE.EXPENSE, statusNum: CONST.REPORT.STATUS_NUM.APPROVED},
                    {},
                    {
                        [`${ONYXKEYS.COLLECTION.REPORT_ACTIONS}${filterTestReportID}`]: {
                            'submitted-1': {
                                reportActionID: 'submitted-1',
                                actionName: CONST.REPORT.ACTIONS.TYPE.SUBMITTED,
                                actorAccountID: adminAccountID,
                                created: submittedAt,
                            },
                            'approved-1': {
                                reportActionID: 'approved-1',
                                actionName: CONST.REPORT.ACTIONS.TYPE.APPROVED,
                                actorAccountID: adminAccountID,
                                created: approvedAt,
                            },
                        },
                    },
                );
                const [sections] = callGetTransactionsSections(data);
                const item = sections.find((s) => s.transactionID === filterTestTxID);
                expect(item?.submitted).toBe(submittedAt);
                expect(item?.approved).toBe(approvedAt);
            });

            it('should keep the snapshot approved date on a paid report when the live report from OpenReport lacks it', async () => {
                // Given a paid report whose Search snapshot has an approved date
                const approvedAt = '2024-12-22 09:30:00';
                const reportFields = {...report1, reportID: filterTestReportID, type: CONST.REPORT.TYPE.EXPENSE, statusNum: CONST.REPORT.STATUS_NUM.REIMBURSED};
                const data = makeFilterTestData({...reportFields, approved: approvedAt});

                // And the same report is already in Onyx without the approved date, as happens after opening it in Inbox first
                await Onyx.merge(`${ONYXKEYS.COLLECTION.REPORT}${filterTestReportID}`, {...reportFields, approved: undefined});
                await waitForBatchedUpdates();

                // When the expense rows are built
                const [sections] = callGetTransactionsSections(data);
                const item = sections.find((s) => s.transactionID === filterTestTxID);

                // Then the live report is layered over the snapshot report, so the approved date is not lost
                expect(item?.approved).toBe(approvedAt);

                await Onyx.set(`${ONYXKEYS.COLLECTION.REPORT}${filterTestReportID}`, null);
                await waitForBatchedUpdates();
            });

            it('should keep submitted/approved blank for a still-Open (never submitted) report even if unrelated live actions exist', () => {
                const data = makeFilterTestData({type: CONST.REPORT.TYPE.EXPENSE, statusNum: CONST.REPORT.STATUS_NUM.OPEN});
                const [sections] = callGetTransactionsSections(data);
                const item = sections.find((s) => s.transactionID === filterTestTxID);
                expect(item?.submitted).toBe('');
                expect(item?.approved).toBe('');
            });

            it('should keep submitted blank for a still-Open report even when the snapshot already has a submitted date (backend can set it before an actual submit)', () => {
                const data = makeFilterTestData({type: CONST.REPORT.TYPE.EXPENSE, statusNum: CONST.REPORT.STATUS_NUM.OPEN, submitted: '2024-12-20 08:00:00'});
                const [sections] = callGetTransactionsSections(data);
                const item = sections.find((s) => s.transactionID === filterTestTxID);
                expect(item?.submitted).toBe('');
            });

            it("should show the report's paid date on its expenses and widen the Paid column when it was paid in a past year", () => {
                // Given an expense on a report the backend returned as paid in a past year
                const paidAt = '2024-12-22 09:30:00';
                const data = makeFilterTestData({type: CONST.REPORT.TYPE.EXPENSE, stateNum: CONST.REPORT.STATE_NUM.APPROVED, statusNum: CONST.REPORT.STATUS_NUM.REIMBURSED, paid: paidAt});

                // When the expense rows and the header's year flags are built
                const [sections] = callGetTransactionsSections(data);
                const item = sections.find((s) => s.transactionID === filterTestTxID);
                const yearFlags = SearchUIUtils.shouldShowYear(data);

                // Then the expense shows its report's paid date, and both the row and the header use the wide Paid column so the year fits
                expect(item?.paid).toBe(paidAt);
                expect(item?.shouldShowYearPaid).toBe(true);
                expect(yearFlags.shouldShowYearPaid).toBe(true);
            });

            it('should keep the Paid date blank and the column narrow on expenses whose report is not paid', () => {
                // Given an expense on an approved report, which the backend returns with a blank paid date
                const data = makeFilterTestData({
                    type: CONST.REPORT.TYPE.EXPENSE,
                    stateNum: CONST.REPORT.STATE_NUM.APPROVED,
                    statusNum: CONST.REPORT.STATUS_NUM.APPROVED,
                    paid: '',
                });

                // When the expense rows and the header's year flags are built
                const [sections] = callGetTransactionsSections(data);
                const item = sections.find((s) => s.transactionID === filterTestTxID);
                const yearFlags = SearchUIUtils.shouldShowYear(data);

                // Then the cell is blank and the column stays narrow, since the report hasn't been paid
                expect(item?.paid).toBe('');
                expect(item?.shouldShowYearPaid).toBe(false);
                expect(yearFlags.shouldShowYearPaid).toBe(false);
            });

            it('should show the failed export date of the report on its expenses, so the Export failed column can sort them', () => {
                // Given an expense on a report whose last export failed on 2024-12-22 at 09:30 UTC, stored in microseconds
                const data = makeFilterTestData(
                    {type: CONST.REPORT.TYPE.EXPENSE, stateNum: CONST.REPORT.STATE_NUM.APPROVED, statusNum: CONST.REPORT.STATUS_NUM.APPROVED},
                    {},
                    {[`${ONYXKEYS.COLLECTION.REPORT_NAME_VALUE_PAIRS}${filterTestReportID}`]: {exportFailedTime: '1734859800000000'}},
                );

                // When the expense rows are built
                const [sections] = callGetTransactionsSections(data);
                const item = sections.find((s) => s.transactionID === filterTestTxID);

                // Then the expense carries the failure date of its report in UTC
                expect(item?.exportFailed).toBe('2024-12-22 09:30:00.000');
            });

            it('should leave the failed export date empty when the last export of the report did not fail', () => {
                // Given an expense on a report whose failure was cleared by a later successful export
                const data = makeFilterTestData(
                    {type: CONST.REPORT.TYPE.EXPENSE, stateNum: CONST.REPORT.STATE_NUM.APPROVED, statusNum: CONST.REPORT.STATUS_NUM.APPROVED},
                    {},
                    {[`${ONYXKEYS.COLLECTION.REPORT_NAME_VALUE_PAIRS}${filterTestReportID}`]: {exportFailedTime: ''}},
                );

                // When the expense rows are built
                const [sections] = callGetTransactionsSections(data);
                const item = sections.find((s) => s.transactionID === filterTestTxID);

                // Then the Export failed column shows no date
                expect(item?.exportFailed).toBe('');
            });

            it("should take an expense's paid date from the snapshot payment when the live actions don't include it", () => {
                // Given a paid report with no paid date of its own, whose payment is only in the snapshot actions
                const paidAt = '2024-12-22 09:30:00';
                const data = makeFilterTestData(
                    {type: CONST.REPORT.TYPE.EXPENSE, stateNum: CONST.REPORT.STATE_NUM.APPROVED, statusNum: CONST.REPORT.STATUS_NUM.REIMBURSED},
                    {},
                    {
                        [`${ONYXKEYS.COLLECTION.REPORT_ACTIONS}${filterTestReportID}`]: {
                            'reimbursed-1': {
                                reportActionID: 'reimbursed-1',
                                actionName: CONST.REPORT.ACTIONS.TYPE.MARKED_REIMBURSED,
                                actorAccountID: adminAccountID,
                                created: paidAt,
                            },
                        },
                    },
                );

                // When the expense rows are built with live actions that only hold a later comment, as when only the latest messages are loaded
                const [sections] = callGetTransactionsSections(data, {
                    reportActions: {
                        [`${ONYXKEYS.COLLECTION.REPORT_ACTIONS}${filterTestReportID}`]: [
                            {
                                reportActionID: 'comment-1',
                                actionName: CONST.REPORT.ACTIONS.TYPE.ADD_COMMENT,
                                actorAccountID: adminAccountID,
                                created: '2024-12-23 10:00:00',
                            },
                        ],
                    },
                });
                const item = sections.find((s) => s.transactionID === filterTestTxID);

                // Then the expense still shows the snapshot's payment date, the same way the report row does
                expect(item?.paid).toBe(paidAt);
            });

            it('should keep the negative sign on formattedTotal for an unreported (tracked) credit', () => {
                const data = makeFilterTestData({}, {reportID: CONST.REPORT.UNREPORTED_REPORT_ID, amount: 5000});
                const [sections] = callGetTransactionsSections(data);
                const item = sections.find((s) => s.transactionID === filterTestTxID);
                expect(item?.formattedTotal).toBe(-5000);
            });

            describe('From for card expenses', () => {
                const deletedQueryJSON = makeExpenseQueryJSON([CONST.SEARCH.STATUS.EXPENSE.DELETED]);
                const deletedCardID = 40404040;
                const cardList = createMock<OnyxTypes.CardList>({
                    [deletedCardID]: {cardID: deletedCardID, accountID: submitterAccountID},
                });

                it('should show the cardholder when a deleted expense has no report or IOU action', () => {
                    // Given a deleted card expense, which sits on the trash report and has no IOU action in the snapshot
                    const data = makeFilterTestData({}, {reportID: CONST.REPORT.TRASH_REPORT_ID, cardID: deletedCardID});

                    // When the sections are built with the card list
                    const [sections] = callGetTransactionsSections(data, {queryJSON: deletedQueryJSON, cardList});

                    // Then From falls back to the holder of the card the expense was charged to
                    const item = sections.find((s) => s.transactionID === filterTestTxID);
                    expect(item?.from.accountID).toBe(submitterAccountID);
                    expect(item?.formattedFrom).toBe('Submitter');
                });

                it('should use card owner over the report owner for an active expense', () => {
                    // Given an active card expense whose report is owned by the admin, while the card belongs to the submitter
                    const data = makeFilterTestData({}, {cardID: deletedCardID});

                    // When the sections are built with the card list
                    const [sections] = callGetTransactionsSections(data, {cardList});

                    // Then the cardholder wins, because the card owner is the canonical owner of a card expense
                    const item = sections.find((s) => s.transactionID === filterTestTxID);
                    expect(item?.from.accountID).toBe(submitterAccountID);
                });

                it('should use the cardholder for an unreported card expense', () => {
                    // Given an unreported card expense, which has no report or IOU action
                    const data = makeFilterTestData({}, {reportID: CONST.REPORT.UNREPORTED_REPORT_ID, cardID: deletedCardID});

                    // When the sections are built with the card list
                    const [sections] = callGetTransactionsSections(data, {cardList});

                    // Then From shows the cardholder, the same as for any other card expense
                    const item = sections.find((s) => s.transactionID === filterTestTxID);
                    expect(item?.from.accountID).toBe(submitterAccountID);
                });

                it('should fall back to the report owner when the card is not in the card list', () => {
                    // Given an active card expense whose card the viewer hasn't loaded
                    const data = makeFilterTestData({}, {cardID: deletedCardID});

                    // When the sections are built without that card
                    const [sections] = callGetTransactionsSections(data, {cardList: {}});

                    // Then From falls back to the report owner
                    const item = sections.find((s) => s.transactionID === filterTestTxID);
                    expect(item?.from.accountID).toBe(adminAccountID);
                });

                it('should read the cardholder from Onyx personal details when the snapshot does not include them', () => {
                    // Given a deleted card expense whose cardholder is missing from the snapshot's personal details
                    const outsiderAccountID = 555555;
                    const outsiderCardList = createMock<OnyxTypes.CardList>({
                        [deletedCardID]: {cardID: deletedCardID, accountID: outsiderAccountID},
                    });
                    const data = makeFilterTestData({}, {reportID: CONST.REPORT.TRASH_REPORT_ID, cardID: deletedCardID});
                    const onyxPersonalDetailsList = {[outsiderAccountID]: {accountID: outsiderAccountID, displayName: 'Outsider', login: 'outsider@test.com'}};

                    // When the sections are built with Onyx personal details
                    const [sections] = callGetTransactionsSections(data, {queryJSON: deletedQueryJSON, cardList: outsiderCardList, onyxPersonalDetailsList});

                    // Then From still shows the cardholder
                    const item = sections.find((s) => s.transactionID === filterTestTxID);
                    expect(item?.formattedFrom).toBe('Outsider');
                });

                it.each([false, true])('should resolve the default cardholder attendee with snapshot details present: %s', (hasSnapshotDetails) => {
                    // Given an unreported card expense whose holder is known in Onyx but may be missing from the snapshot
                    const outsiderAccountID = 555555;
                    const outsiderCardList = createMock<OnyxTypes.CardList>({
                        [deletedCardID]: {cardID: deletedCardID, accountID: outsiderAccountID},
                    });
                    const liveDetails = {accountID: outsiderAccountID, displayName: 'Live Cardholder', login: 'live@test.com'};
                    const snapshotDetails = {accountID: outsiderAccountID, displayName: 'Snapshot Cardholder', login: 'snapshot@test.com'};
                    const data = makeFilterTestData(
                        {},
                        {reportID: CONST.REPORT.UNREPORTED_REPORT_ID, cardID: deletedCardID, comment: {attendees: []}},
                        {personalDetailsList: {...searchResults.data.personalDetailsList, ...(hasSnapshotDetails ? {[outsiderAccountID]: snapshotDetails} : {})}},
                    );

                    // When attendee tracking is enabled and the admin views the expense with live personal details available
                    const [sections] = callGetTransactionsSections(data, {
                        cardList: outsiderCardList,
                        onyxPersonalDetailsList: {[outsiderAccountID]: liveDetails},
                        isAttendeesEnabledForMovingPolicy: true,
                    });

                    // Then the cardholder remains visible as the default attendee, with snapshot details taking precedence
                    const item = sections.find((s) => s.transactionID === filterTestTxID);
                    const expectedDetails = hasSnapshotDetails ? snapshotDetails : liveDetails;
                    expect(item?.comment?.attendees).toEqual([{email: expectedDetails.login, displayName: expectedDetails.displayName, avatarUrl: ''}]);
                });

                it('should leave From empty when the deleted expense card is not in the card list', () => {
                    // Given a deleted card expense whose card the viewer hasn't loaded
                    const data = makeFilterTestData({}, {reportID: CONST.REPORT.TRASH_REPORT_ID, cardID: deletedCardID});

                    // When the sections are built without that card
                    const [sections] = callGetTransactionsSections(data, {queryJSON: deletedQueryJSON, cardList: {}});

                    // Then the row still renders, with no owner to show
                    const item = sections.find((s) => s.transactionID === filterTestTxID);
                    expect(item).toBeDefined();
                    expect(item?.from.accountID).toBe(CONST.REPORT.OWNER_ACCOUNT_ID_FAKE);
                });
            });

            // Amounts are stored with the opposite sign, so these three rows render +$80.00, -$40.00 and +$10.00.
            function makeAmountSortData() {
                const baseTransaction = searchResults.data[`${ONYXKEYS.COLLECTION.TRANSACTION}${transactionID}`];
                return makeFilterTestData(
                    {},
                    {reportID: CONST.REPORT.UNREPORTED_REPORT_ID, amount: -8000},
                    {
                        [`${ONYXKEYS.COLLECTION.TRANSACTION}sort-credit`]: {...baseTransaction, transactionID: 'sort-credit', reportID: CONST.REPORT.UNREPORTED_REPORT_ID, amount: 4000},
                        [`${ONYXKEYS.COLLECTION.TRANSACTION}sort-small`]: {...baseTransaction, transactionID: 'sort-small', reportID: CONST.REPORT.UNREPORTED_REPORT_ID, amount: -1000},
                    },
                );
            }

            function getAmountSortedIDs(sortOrder: SortOrder) {
                const [sections] = callGetTransactionsSections(makeAmountSortData());
                const rows = sections.filter((section) => [filterTestTxID, 'sort-credit', 'sort-small'].includes(section.transactionID));
                expect(rows).toHaveLength(3);
                const sorted = SearchUIUtils.getSortedSections(CONST.SEARCH.DATA_TYPES.EXPENSE, rows, localeCompare, translateLocal, CONST.SEARCH.TABLE_COLUMNS.TOTAL_AMOUNT, sortOrder);
                return sorted.map((item) => ('transactionID' in item ? item.transactionID : undefined));
            }

            it('should rank a credit below every positive expense when sorting the Amount column descending', () => {
                expect(getAmountSortedIDs(CONST.SEARCH.SORT_ORDER.DESC)).toEqual([filterTestTxID, 'sort-small', 'sort-credit']);
            });

            it('should rank a credit above every positive expense when sorting the Amount column ascending', () => {
                expect(getAmountSortedIDs(CONST.SEARCH.SORT_ORDER.ASC)).toEqual(['sort-credit', 'sort-small', filterTestTxID]);
            });
        });

        describe('getReportSections filtering and edge cases', () => {
            const rptFilterReportID = 'rpt-filter-report-1';
            const rptFilterTxID = 'rpt-filter-tx-1';

            function makeReportFilterTestData(reportOverrides: Record<string, unknown> = {}, txOverrides: Record<string, unknown> = {}, extraData: Record<string, unknown> = {}) {
                return {
                    ...searchResults.data,
                    [`${ONYXKEYS.COLLECTION.REPORT}${rptFilterReportID}`]: {
                        ...report1,
                        reportID: rptFilterReportID,
                        ...reportOverrides,
                    },
                    [`${ONYXKEYS.COLLECTION.REPORT_ACTIONS}${rptFilterReportID}`]: {},
                    [`${ONYXKEYS.COLLECTION.TRANSACTION}${rptFilterTxID}`]: {
                        ...searchResults.data[`${ONYXKEYS.COLLECTION.TRANSACTION}${transactionID}`],
                        transactionID: rptFilterTxID,
                        reportID: rptFilterReportID,
                        ...txOverrides,
                    },
                    ...extraData,
                };
            }

            function callGetReportSections(data: typeof searchResults.data, options: Record<string, unknown> = {}) {
                return getSectionsByType(
                    SearchUIUtils.getSections({
                        dateFnsLocale: undefined,
                        type: CONST.SEARCH.DATA_TYPES.EXPENSE_REPORT,
                        data,
                        currentAccountID: adminAccountID,
                        currentUserEmail: adminEmail,
                        translate: translateLocal,
                        formatPhoneNumber,
                        bankAccountList: {},
                        approvalRulesByPolicyID: undefined,
                        conciergeReportID: undefined,
                        ...options,
                        convertToDisplayString,
                        reportAttributes: {},
                    }),
                    SearchUIUtils.isTransactionReportGroupListItemType,
                );
            }

            it('should include report when queryJSON status matches report state (DRAFTS)', () => {
                const data = makeReportFilterTestData({stateNum: CONST.REPORT.STATE_NUM.OPEN, statusNum: CONST.REPORT.STATUS_NUM.OPEN, type: CONST.REPORT.TYPE.EXPENSE});
                const [sections] = callGetReportSections(data, {queryJSON: makeExpenseQueryJSON([CONST.SEARCH.STATUS.EXPENSE.DRAFTS])});
                expect(sections.some((s) => s.keyForList === rptFilterReportID)).toBe(true);
            });

            it('should show a submitted and closed bill under the Done filter', () => {
                // Given a bill that closed after its payment was canceled, for a user with the newDotBillPay beta.
                const data = makeReportFilterTestData({
                    stateNum: CONST.REPORT.STATE_NUM.SUBMITTED,
                    statusNum: CONST.REPORT.STATUS_NUM.CLOSED,
                    type: CONST.REPORT.TYPE.BILL,
                });

                // When the Bills search uses the Done filter.
                const [sections] = callGetReportSections(data, {
                    queryJSON: makeBillQueryJSON([CONST.SEARCH.STATUS.EXPENSE.DONE]),
                    type: CONST.SEARCH.DATA_TYPES.BILL,
                    isBillPayBetaEnabled: true,
                });

                // Then the bill remains visible in the results.
                expect(sections.some((s) => s.keyForList === rptFilterReportID)).toBe(true);
            });

            it('should exclude report when queryJSON status does not match', () => {
                const data = makeReportFilterTestData({stateNum: CONST.REPORT.STATE_NUM.OPEN, statusNum: CONST.REPORT.STATUS_NUM.OPEN, type: CONST.REPORT.TYPE.EXPENSE});
                const [sections] = callGetReportSections(data, {queryJSON: makeExpenseQueryJSON([CONST.SEARCH.STATUS.EXPENSE.OUTSTANDING])});
                expect(sections.some((s) => s.keyForList === rptFilterReportID)).toBe(false);
            });

            it('should include report when queryJSON status is an array with at least one match', () => {
                const data = makeReportFilterTestData({stateNum: CONST.REPORT.STATE_NUM.OPEN, statusNum: CONST.REPORT.STATUS_NUM.OPEN, type: CONST.REPORT.TYPE.EXPENSE});
                const [sections] = callGetReportSections(data, {
                    queryJSON: makeExpenseQueryJSON([CONST.SEARCH.STATUS.EXPENSE.APPROVED, CONST.SEARCH.STATUS.EXPENSE.DRAFTS]),
                });
                expect(sections.some((s) => s.keyForList === rptFilterReportID)).toBe(true);
            });

            it('should exclude report when queryJSON status array has no matching entries', () => {
                const data = makeReportFilterTestData({stateNum: CONST.REPORT.STATE_NUM.OPEN, statusNum: CONST.REPORT.STATUS_NUM.OPEN, type: CONST.REPORT.TYPE.EXPENSE});
                const [sections] = callGetReportSections(data, {
                    queryJSON: makeExpenseQueryJSON([CONST.SEARCH.STATUS.EXPENSE.OUTSTANDING, CONST.SEARCH.STATUS.EXPENSE.PAID]),
                });
                expect(sections.some((s) => s.keyForList === rptFilterReportID)).toBe(false);
            });

            it('should include report when queryJSON status is the backend-only all value', () => {
                const data = makeReportFilterTestData({stateNum: CONST.REPORT.STATE_NUM.SUBMITTED, statusNum: CONST.REPORT.STATUS_NUM.SUBMITTED, type: CONST.REPORT.TYPE.EXPENSE});
                const [sections] = callGetReportSections(data, {queryJSON: makeExpenseQueryJSON(['all'])});
                expect(sections.some((s) => s.keyForList === rptFilterReportID)).toBe(true);
            });

            it('should include report when negated status excludes a different status than the report state', () => {
                // Report is OUTSTANDING but we negate DRAFTS, so OUTSTANDING is not excluded and the report is shown.
                const data = makeReportFilterTestData({stateNum: CONST.REPORT.STATE_NUM.SUBMITTED, statusNum: CONST.REPORT.STATUS_NUM.SUBMITTED, type: CONST.REPORT.TYPE.EXPENSE});
                const [sections] = callGetReportSections(data, {queryJSON: makeExpenseQueryJSON([CONST.SEARCH.STATUS.EXPENSE.DRAFTS], true)});
                expect(sections.some((s) => s.keyForList === rptFilterReportID)).toBe(true);
            });

            it('should include report when negated status array excludes statuses other than the report state', () => {
                // Report is OUTSTANDING and we negate DRAFTS + APPROVED, so OUTSTANDING is not excluded and the report is shown.
                const data = makeReportFilterTestData({stateNum: CONST.REPORT.STATE_NUM.SUBMITTED, statusNum: CONST.REPORT.STATUS_NUM.SUBMITTED, type: CONST.REPORT.TYPE.EXPENSE});
                const [sections] = callGetReportSections(data, {
                    queryJSON: makeExpenseQueryJSON([CONST.SEARCH.STATUS.EXPENSE.DRAFTS, CONST.SEARCH.STATUS.EXPENSE.APPROVED], true),
                });
                expect(sections.some((s) => s.keyForList === rptFilterReportID)).toBe(true);
            });

            it('should exclude report when negated status excludes every status matching the report (including ALL)', () => {
                // Report is OUTSTANDING and we negate both OUTSTANDING and ALL, so no non-excluded predicate matches and the report is hidden.
                const data = makeReportFilterTestData({stateNum: CONST.REPORT.STATE_NUM.SUBMITTED, statusNum: CONST.REPORT.STATUS_NUM.SUBMITTED, type: CONST.REPORT.TYPE.EXPENSE});
                const [sections] = callGetReportSections(data, {
                    queryJSON: makeExpenseQueryJSON([CONST.SEARCH.STATUS.EXPENSE.OUTSTANDING], true),
                });
                expect(sections.some((s) => s.keyForList === rptFilterReportID)).toBe(false);
            });

            it('should bypass status filter when isActionLoadingSet contains the report metadata key', () => {
                const data = makeReportFilterTestData({stateNum: CONST.REPORT.STATE_NUM.OPEN, statusNum: CONST.REPORT.STATUS_NUM.OPEN, type: CONST.REPORT.TYPE.EXPENSE});
                const loadingSet = new Set([`${ONYXKEYS.COLLECTION.RAM_ONLY_REPORT_LOADING_STATE}${rptFilterReportID}`]);
                const [sections] = callGetReportSections(data, {
                    queryJSON: makeExpenseQueryJSON([CONST.SEARCH.STATUS.EXPENSE.OUTSTANDING]),
                    isActionLoadingSet: loadingSet,
                });
                expect(sections.some((s) => s.keyForList === rptFilterReportID)).toBe(true);
            });

            it('should exclude a submitted report from the drafts filter on an expense-report query', () => {
                const data = makeReportFilterTestData({stateNum: CONST.REPORT.STATE_NUM.SUBMITTED, statusNum: CONST.REPORT.STATUS_NUM.SUBMITTED, type: CONST.REPORT.TYPE.EXPENSE});
                const [sections] = callGetReportSections(data, {queryJSON: makeExpenseReportQueryJSON([CONST.SEARCH.STATUS.EXPENSE.DRAFTS])});
                expect(sections.some((s) => s.keyForList === rptFilterReportID)).toBe(false);
            });

            it('should keep a draft report under the drafts filter on an expense-report query', () => {
                const data = makeReportFilterTestData({stateNum: CONST.REPORT.STATE_NUM.OPEN, statusNum: CONST.REPORT.STATUS_NUM.OPEN, type: CONST.REPORT.TYPE.EXPENSE});
                const [sections] = callGetReportSections(data, {queryJSON: makeExpenseReportQueryJSON([CONST.SEARCH.STATUS.EXPENSE.DRAFTS])});
                expect(sections.some((s) => s.keyForList === rptFilterReportID)).toBe(true);
            });

            it('should exclude a paid report from the approved filter on an expense-report query', () => {
                const data = makeReportFilterTestData({stateNum: CONST.REPORT.STATE_NUM.APPROVED, statusNum: CONST.REPORT.STATUS_NUM.REIMBURSED, type: CONST.REPORT.TYPE.EXPENSE});
                const [sections] = callGetReportSections(data, {queryJSON: makeExpenseReportQueryJSON([CONST.SEARCH.STATUS.EXPENSE.APPROVED])});
                expect(sections.some((s) => s.keyForList === rptFilterReportID)).toBe(false);
            });

            it('should show every report when an expense-report query has no status filter', () => {
                const data = makeReportFilterTestData({stateNum: CONST.REPORT.STATE_NUM.SUBMITTED, statusNum: CONST.REPORT.STATUS_NUM.SUBMITTED, type: CONST.REPORT.TYPE.EXPENSE});
                const [sections] = callGetReportSections(data, {queryJSON: makeExpenseReportQueryJSON(undefined)});
                expect(sections.some((s) => s.keyForList === rptFilterReportID)).toBe(true);
            });

            it('should honor a negated status filter on an expense-report query', () => {
                const data = makeReportFilterTestData({stateNum: CONST.REPORT.STATE_NUM.SUBMITTED, statusNum: CONST.REPORT.STATUS_NUM.SUBMITTED, type: CONST.REPORT.TYPE.EXPENSE});
                const [sections] = callGetReportSections(data, {queryJSON: makeExpenseReportQueryJSON([CONST.SEARCH.STATUS.EXPENSE.OUTSTANDING], true)});
                expect(sections.some((s) => s.keyForList === rptFilterReportID)).toBe(false);
            });

            it('should keep a report visible while its action is loading on an expense-report query', () => {
                const data = makeReportFilterTestData({stateNum: CONST.REPORT.STATE_NUM.SUBMITTED, statusNum: CONST.REPORT.STATUS_NUM.SUBMITTED, type: CONST.REPORT.TYPE.EXPENSE});
                const loadingSet = new Set([`${ONYXKEYS.COLLECTION.RAM_ONLY_REPORT_LOADING_STATE}${rptFilterReportID}`]);
                const [sections] = callGetReportSections(data, {
                    queryJSON: makeExpenseReportQueryJSON([CONST.SEARCH.STATUS.EXPENSE.DRAFTS]),
                    isActionLoadingSet: loadingSet,
                });
                expect(sections.some((s) => s.keyForList === rptFilterReportID)).toBe(true);
            });

            it('should drop transactions when their parent report is filtered out', () => {
                const data = makeReportFilterTestData({stateNum: CONST.REPORT.STATE_NUM.OPEN, statusNum: CONST.REPORT.STATUS_NUM.OPEN, type: CONST.REPORT.TYPE.EXPENSE});
                const [sections] = callGetReportSections(data, {queryJSON: makeExpenseQueryJSON([CONST.SEARCH.STATUS.EXPENSE.OUTSTANDING])});
                expect(sections.some((s) => s.keyForList === rptFilterReportID)).toBe(false);
                const allTxIDs = sections.flatMap((s) => s.transactions?.map((t) => t.transactionID) ?? []);
                expect(allTxIDs).not.toContain(rptFilterTxID);
            });

            it('should skip report entries with non-IOU/EXPENSE/INVOICE types', () => {
                const chatReportID = 'chat-type-report';
                const chatTxID = 'chat-type-tx';
                const data = {
                    ...searchResults.data,
                    [`${ONYXKEYS.COLLECTION.REPORT}${chatReportID}`]: {
                        ...report4,
                        reportID: chatReportID,
                        type: CONST.REPORT.TYPE.CHAT,
                    },
                    [`${ONYXKEYS.COLLECTION.REPORT_ACTIONS}${chatReportID}`]: {},
                    [`${ONYXKEYS.COLLECTION.TRANSACTION}${chatTxID}`]: {
                        ...searchResults.data[`${ONYXKEYS.COLLECTION.TRANSACTION}${transactionID}`],
                        transactionID: chatTxID,
                        reportID: chatReportID,
                    },
                };
                const [sections] = callGetReportSections(data);
                expect(sections.some((s) => s.keyForList === chatReportID)).toBe(false);
            });

            it('should include INVOICE type reports', () => {
                const invoiceReportID = 'invoice-report-1';
                const invoiceTxID = 'invoice-tx-1';
                const data = {
                    ...searchResults.data,
                    [`${ONYXKEYS.COLLECTION.REPORT}${invoiceReportID}`]: {
                        ...report1,
                        reportID: invoiceReportID,
                        type: CONST.REPORT.TYPE.INVOICE,
                    },
                    [`${ONYXKEYS.COLLECTION.REPORT_ACTIONS}${invoiceReportID}`]: {},
                    [`${ONYXKEYS.COLLECTION.TRANSACTION}${invoiceTxID}`]: {
                        ...searchResults.data[`${ONYXKEYS.COLLECTION.TRANSACTION}${transactionID}`],
                        transactionID: invoiceTxID,
                        reportID: invoiceReportID,
                    },
                };
                const [sections] = callGetReportSections(data);
                expect(sections.some((s) => s.keyForList === invoiceReportID)).toBe(true);
            });

            it('should set shouldShowStatusAsPending when isOffline and pendingFields.nextStep is UPDATE', () => {
                const data = makeReportFilterTestData({
                    type: CONST.REPORT.TYPE.EXPENSE,
                    pendingFields: {nextStep: CONST.RED_BRICK_ROAD_PENDING_ACTION.UPDATE},
                });
                const [sections] = callGetReportSections(data, {isOffline: true});
                const item = sections.find((s) => s.keyForList === rptFilterReportID);
                expect(item?.shouldShowStatusAsPending).toBe(true);
            });

            it('should not set shouldShowStatusAsPending when not offline', () => {
                const data = makeReportFilterTestData({
                    type: CONST.REPORT.TYPE.EXPENSE,
                    pendingFields: {nextStep: CONST.RED_BRICK_ROAD_PENDING_ACTION.UPDATE},
                });
                const [sections] = callGetReportSections(data, {isOffline: false});
                const item = sections.find((s) => s.keyForList === rptFilterReportID);
                expect(item?.shouldShowStatusAsPending).toBe(false);
            });

            it('should set shouldShowYear when report created date belongs to a past year', () => {
                const data = makeReportFilterTestData({type: CONST.REPORT.TYPE.EXPENSE, created: '2020-01-15 10:00:00'});
                const [sections] = callGetReportSections(data);
                const item = sections.find((s) => s.keyForList === rptFilterReportID);
                expect(item?.shouldShowYear).toBe(true);
            });

            it('should not set shouldShowYear when all report created dates are in the current year', () => {
                const currentYearDate = `${new Date().getFullYear()}-06-15 10:00:00`;
                const data = {
                    ...makeReportFilterTestData({type: CONST.REPORT.TYPE.EXPENSE, created: currentYearDate}),
                    [`${ONYXKEYS.COLLECTION.REPORT}${reportID}`]: {...report1, created: currentYearDate},
                    [`${ONYXKEYS.COLLECTION.REPORT}${reportID2}`]: {...report2, created: currentYearDate},
                    [`${ONYXKEYS.COLLECTION.REPORT}${reportID3}`]: {...report3, created: currentYearDate},
                    [`${ONYXKEYS.COLLECTION.REPORT}${reportID4}`]: {...report4, created: currentYearDate},
                    [`${ONYXKEYS.COLLECTION.REPORT}${reportID5}`]: {...report5, created: currentYearDate},
                };
                const [sections] = callGetReportSections(data);
                const item = sections.find((s) => s.keyForList === rptFilterReportID);
                expect(item?.shouldShowYear).toBe(false);
            });

            it('should set shouldShowYearSubmitted when report submitted date belongs to a past year', () => {
                const data = makeReportFilterTestData({type: CONST.REPORT.TYPE.EXPENSE, submitted: '2019-05-20'});
                const [sections] = callGetReportSections(data);
                const item = sections.find((s) => s.keyForList === rptFilterReportID);
                expect(item?.shouldShowYearSubmitted).toBe(true);
            });

            it('should set hasVisibleViolations on report section when transaction has visible violations', () => {
                const violationTxID = 'violation-tx-1';
                const violationReportID = 'violation-report-1';
                const violationKey = `${ONYXKEYS.COLLECTION.TRANSACTION_VIOLATIONS}${violationTxID}`;
                const data = {
                    ...searchResults.data,
                    [`${ONYXKEYS.COLLECTION.REPORT}${violationReportID}`]: {
                        ...report2,
                        reportID: violationReportID,
                        type: CONST.REPORT.TYPE.EXPENSE,
                        ownerAccountID: adminAccountID,
                        managerID: adminAccountID,
                        stateNum: CONST.REPORT.STATE_NUM.OPEN,
                        statusNum: CONST.REPORT.STATUS_NUM.OPEN,
                    },
                    [`${ONYXKEYS.COLLECTION.REPORT_ACTIONS}${violationReportID}`]: {},
                    [`${ONYXKEYS.COLLECTION.TRANSACTION}${violationTxID}`]: {
                        ...searchResults.data[`${ONYXKEYS.COLLECTION.TRANSACTION}${transactionID}`],
                        transactionID: violationTxID,
                        reportID: violationReportID,
                    },
                    [violationKey]: [
                        {
                            name: CONST.VIOLATIONS.MISSING_CATEGORY,
                            type: CONST.VIOLATION_TYPES.VIOLATION,
                        },
                    ],
                };

                const [sections] = callGetReportSections(data, {
                    allTransactionViolations: {
                        [violationKey]: [
                            {
                                name: CONST.VIOLATIONS.MISSING_CATEGORY,
                                type: CONST.VIOLATION_TYPES.VIOLATION,
                            },
                        ],
                    },
                });
                const item = sections.find((s) => s.keyForList === violationReportID);
                expect(item).toBeDefined();
                expect(item?.hasVisibleViolations).toBeDefined();
            });

            it('should use pendingAction from report when available', () => {
                const data = makeReportFilterTestData({
                    type: CONST.REPORT.TYPE.EXPENSE,
                    pendingAction: CONST.RED_BRICK_ROAD_PENDING_ACTION.ADD,
                });
                const [sections] = callGetReportSections(data);
                const item = sections.find((s) => s.keyForList === rptFilterReportID);
                expect(item?.pendingAction).toBe(CONST.RED_BRICK_ROAD_PENDING_ACTION.ADD);
            });

            it('should fall back to pendingFields.preview when pendingAction is not set', () => {
                const data = makeReportFilterTestData({
                    type: CONST.REPORT.TYPE.EXPENSE,
                    pendingAction: undefined,
                    pendingFields: {preview: CONST.RED_BRICK_ROAD_PENDING_ACTION.UPDATE},
                });
                const [sections] = callGetReportSections(data);
                const item = sections.find((s) => s.keyForList === rptFilterReportID);
                expect(item?.pendingAction).toBe(CONST.RED_BRICK_ROAD_PENDING_ACTION.UPDATE);
            });

            it('should not set pendingAction when neither pendingAction nor pendingFields.preview exists', () => {
                const data = makeReportFilterTestData({
                    type: CONST.REPORT.TYPE.EXPENSE,
                    pendingAction: undefined,
                    pendingFields: undefined,
                });
                const [sections] = callGetReportSections(data);
                const item = sections.find((s) => s.keyForList === rptFilterReportID);
                expect(item?.pendingAction).toBeUndefined();
            });

            it('should populate firstApprover/firstApproved from the report APPROVED action', () => {
                const approvedAt = '2024-12-22 09:30:00';
                const data = makeReportFilterTestData(
                    {type: CONST.REPORT.TYPE.EXPENSE},
                    {},
                    {
                        [`${ONYXKEYS.COLLECTION.REPORT_ACTIONS}${rptFilterReportID}`]: {
                            'approved-1': {
                                reportActionID: 'approved-1',
                                actionName: CONST.REPORT.ACTIONS.TYPE.APPROVED,
                                actorAccountID: approverAccountID,
                                created: approvedAt,
                            },
                        },
                    },
                );
                const [sections] = callGetReportSections(data);
                const item = sections.find((s) => s.keyForList === rptFilterReportID);
                expect(item?.firstApproved).toBe(approvedAt);
                expect(item?.firstApproverAccountID).toBe(approverAccountID);
                expect(item?.formattedFirstApprover).toBeTruthy();
            });

            it('should use the earliest approval action (FORWARDED before APPROVED) for the first approver', () => {
                const forwardedAt = '2024-12-20 08:00:00';
                const approvedAt = '2024-12-22 09:30:00';
                const data = makeReportFilterTestData(
                    {type: CONST.REPORT.TYPE.EXPENSE},
                    {},
                    {
                        [`${ONYXKEYS.COLLECTION.REPORT_ACTIONS}${rptFilterReportID}`]: {
                            'approved-1': {
                                reportActionID: 'approved-1',
                                actionName: CONST.REPORT.ACTIONS.TYPE.APPROVED,
                                actorAccountID: adminAccountID,
                                created: approvedAt,
                            },
                            'forwarded-1': {
                                reportActionID: 'forwarded-1',
                                actionName: CONST.REPORT.ACTIONS.TYPE.FORWARDED,
                                actorAccountID: approverAccountID,
                                created: forwardedAt,
                            },
                        },
                    },
                );
                const [sections] = callGetReportSections(data);
                const item = sections.find((s) => s.keyForList === rptFilterReportID);
                expect(item?.firstApproved).toBe(forwardedAt);
                expect(item?.firstApproverAccountID).toBe(approverAccountID);
            });

            it('should leave firstApprover/firstApproved blank when there is no approval action (no FE fallback to managerID/approved)', () => {
                const data = makeReportFilterTestData(
                    {type: CONST.REPORT.TYPE.EXPENSE, approved: '2024-12-22 09:30:00', managerID: adminAccountID},
                    {},
                    {
                        [`${ONYXKEYS.COLLECTION.REPORT_ACTIONS}${rptFilterReportID}`]: {
                            'comment-1': {
                                reportActionID: 'comment-1',
                                actionName: CONST.REPORT.ACTIONS.TYPE.ADD_COMMENT,
                                actorAccountID: adminAccountID,
                                created: '2024-12-22 09:30:00',
                            },
                        },
                    },
                );
                const [sections] = callGetReportSections(data);
                const item = sections.find((s) => s.keyForList === rptFilterReportID);
                expect(item?.firstApproved).toBe('');
                expect(item?.firstApproverAccountID).toBeUndefined();
                expect(item?.formattedFirstApprover).toBe('');
            });

            it('should populate firstApprover/firstApproved from a live APPROVED action missing from the snapshot (offline approve)', () => {
                const approvedAt = '2024-12-22 09:30:00';
                const data = makeReportFilterTestData({type: CONST.REPORT.TYPE.EXPENSE});
                const [sections] = callGetReportSections(data, {
                    reportActions: {
                        [`${ONYXKEYS.COLLECTION.REPORT_ACTIONS}${rptFilterReportID}`]: [
                            {
                                reportActionID: 'optimistic-approved-1',
                                actionName: CONST.REPORT.ACTIONS.TYPE.APPROVED,
                                actorAccountID: approverAccountID,
                                created: approvedAt,
                                pendingAction: CONST.RED_BRICK_ROAD_PENDING_ACTION.ADD,
                            },
                        ],
                    },
                });
                const item = sections.find((s) => s.keyForList === rptFilterReportID);
                expect(item?.firstApproved).toBe(approvedAt);
                expect(item?.firstApproverAccountID).toBe(approverAccountID);
                expect(item?.formattedFirstApprover).toBeTruthy();
            });

            it('should add approver changes made after the search to the approval changes the server returned', () => {
                // Given a report the server returned with an Add, whose approver was then reassigned and bypassed, and taken over automatically
                const data = makeReportFilterTestData({type: CONST.REPORT.TYPE.EXPENSE, approvalChange: [CONST.SEARCH.APPROVAL_CHANGE.ADD]});
                const reportActions = {
                    [`${ONYXKEYS.COLLECTION.REPORT_ACTIONS}${rptFilterReportID}`]: [
                        {
                            reportActionID: 'bypass',
                            actionName: CONST.REPORT.ACTIONS.TYPE.TAKE_CONTROL,
                            created: '2024-12-22 09:30:00',
                            originalMessage: {isFinalApprover: true},
                        },
                        {
                            reportActionID: 'reassign',
                            actionName: CONST.REPORT.ACTIONS.TYPE.REROUTE,
                            created: '2024-12-21 09:30:00',
                            originalMessage: {isReassignment: true},
                        },
                        {
                            reportActionID: 'add',
                            actionName: CONST.REPORT.ACTIONS.TYPE.REROUTE,
                            created: '2024-12-20 09:30:00',
                            originalMessage: {},
                        },
                    ],
                };

                // When the expense report sections are built from the old search results and the live actions
                const [sections] = callGetReportSections(data, {reportActions});

                // Then the row lists the new changes after the server's, oldest first and without repeating Add, so the cell and its sorting are current without a new search
                const item = sections.find((s) => s.keyForList === rptFilterReportID);
                expect(item?.approvalChange).toEqual([CONST.SEARCH.APPROVAL_CHANGE.ADD, CONST.SEARCH.APPROVAL_CHANGE.REASSIGN, CONST.SEARCH.APPROVAL_CHANGE.BYPASS]);
                expect(item?.formattedApprovalChange).toBe('Add, Reassign, Bypass');
            });

            it('should leave the approval change blank when the approver change failed', () => {
                // Given a report without approval changes, and a bypass that failed and still shows its error in the report
                const data = makeReportFilterTestData({type: CONST.REPORT.TYPE.EXPENSE, approvalChange: null});
                const reportActions = {
                    [`${ONYXKEYS.COLLECTION.REPORT_ACTIONS}${rptFilterReportID}`]: [
                        {
                            reportActionID: 'failed',
                            actionName: CONST.REPORT.ACTIONS.TYPE.TAKE_CONTROL,
                            created: '2024-12-22 09:30:00',
                            originalMessage: {isFinalApprover: true},
                            errors: {'1734859800000000': 'Unexpected error'},
                        },
                    ],
                };

                // When the expense report sections are built
                const [sections] = callGetReportSections(data, {reportActions});

                // Then the cell stays blank, because the approver didn't change
                expect(sections.find((s) => s.keyForList === rptFilterReportID)?.formattedApprovalChange).toBe('');
            });

            it('should leave the approval change blank when control was only taken automatically', () => {
                // Given a report without approval changes that was taken over automatically when it was paid
                const data = makeReportFilterTestData({type: CONST.REPORT.TYPE.EXPENSE, approvalChange: null});
                const reportActions = {
                    [`${ONYXKEYS.COLLECTION.REPORT_ACTIONS}${rptFilterReportID}`]: [
                        {
                            reportActionID: 'automatic',
                            actionName: CONST.REPORT.ACTIONS.TYPE.TAKE_CONTROL,
                            created: '2024-12-22 09:30:00',
                            originalMessage: {automaticAction: true, isFinalApprover: true},
                        },
                    ],
                };

                // When the expense report sections are built
                const [sections] = callGetReportSections(data, {reportActions});

                // Then the cell stays blank, because nobody changed the approver
                expect(sections.find((s) => s.keyForList === rptFilterReportID)?.formattedApprovalChange).toBe('');
            });

            it('should keep the earliest approval when both the snapshot and live actions have one', () => {
                const snapshotApprovedAt = '2024-12-20 08:00:00';
                const liveApprovedAt = '2024-12-22 09:30:00';
                const data = makeReportFilterTestData(
                    {type: CONST.REPORT.TYPE.EXPENSE},
                    {},
                    {
                        [`${ONYXKEYS.COLLECTION.REPORT_ACTIONS}${rptFilterReportID}`]: {
                            'approved-1': {
                                reportActionID: 'approved-1',
                                actionName: CONST.REPORT.ACTIONS.TYPE.APPROVED,
                                actorAccountID: approverAccountID,
                                created: snapshotApprovedAt,
                            },
                        },
                    },
                );
                const [sections] = callGetReportSections(data, {
                    reportActions: {
                        [`${ONYXKEYS.COLLECTION.REPORT_ACTIONS}${rptFilterReportID}`]: [
                            {
                                reportActionID: 'approved-2',
                                actionName: CONST.REPORT.ACTIONS.TYPE.APPROVED,
                                actorAccountID: adminAccountID,
                                created: liveApprovedAt,
                            },
                        ],
                    },
                });
                const item = sections.find((s) => s.keyForList === rptFilterReportID);
                expect(item?.firstApproved).toBe(snapshotApprovedAt);
                expect(item?.firstApproverAccountID).toBe(approverAccountID);
            });

            it('should clear firstApprover/firstApproved when the report was unapproved after the approval', () => {
                const data = makeReportFilterTestData(
                    {type: CONST.REPORT.TYPE.EXPENSE, statusNum: CONST.REPORT.STATUS_NUM.SUBMITTED},
                    {},
                    {
                        [`${ONYXKEYS.COLLECTION.REPORT_ACTIONS}${rptFilterReportID}`]: {
                            'approved-1': {
                                reportActionID: 'approved-1',
                                actionName: CONST.REPORT.ACTIONS.TYPE.APPROVED,
                                actorAccountID: approverAccountID,
                                created: '2024-12-20 08:00:00',
                            },
                            'unapproved-1': {
                                reportActionID: 'unapproved-1',
                                actionName: CONST.REPORT.ACTIONS.TYPE.UNAPPROVED,
                                actorAccountID: approverAccountID,
                                created: '2024-12-21 10:00:00',
                            },
                        },
                    },
                );
                const [sections] = callGetReportSections(data);
                const item = sections.find((s) => s.keyForList === rptFilterReportID);
                expect(item?.firstApproved).toBe('');
                expect(item?.firstApproverAccountID).toBeUndefined();
                expect(item?.formattedFirstApprover).toBe('');
            });

            it('should clear firstApprover/firstApproved when a live UNAPPROVED action follows the snapshot approval (offline unapprove)', () => {
                const approvedAt = '2024-12-20 08:00:00';
                const data = makeReportFilterTestData(
                    {type: CONST.REPORT.TYPE.EXPENSE, statusNum: CONST.REPORT.STATUS_NUM.SUBMITTED},
                    {},
                    {
                        [`${ONYXKEYS.COLLECTION.REPORT_ACTIONS}${rptFilterReportID}`]: {
                            'approved-1': {
                                reportActionID: 'approved-1',
                                actionName: CONST.REPORT.ACTIONS.TYPE.APPROVED,
                                actorAccountID: approverAccountID,
                                created: approvedAt,
                            },
                        },
                    },
                );
                const [sections] = callGetReportSections(data, {
                    reportActions: {
                        [`${ONYXKEYS.COLLECTION.REPORT_ACTIONS}${rptFilterReportID}`]: [
                            {
                                reportActionID: 'approved-1',
                                actionName: CONST.REPORT.ACTIONS.TYPE.APPROVED,
                                actorAccountID: approverAccountID,
                                created: approvedAt,
                            },
                            {
                                reportActionID: 'optimistic-unapproved-1',
                                actionName: CONST.REPORT.ACTIONS.TYPE.UNAPPROVED,
                                actorAccountID: approverAccountID,
                                created: '2024-12-21 10:00:00',
                                pendingAction: CONST.RED_BRICK_ROAD_PENDING_ACTION.ADD,
                            },
                        ],
                    },
                });
                const item = sections.find((s) => s.keyForList === rptFilterReportID);
                expect(item?.firstApproved).toBe('');
                expect(item?.firstApproverAccountID).toBeUndefined();
            });

            it('should populate paidBy from a snapshot payment action on a paid report', () => {
                const data = makeReportFilterTestData(
                    {type: CONST.REPORT.TYPE.EXPENSE, stateNum: CONST.REPORT.STATE_NUM.APPROVED, statusNum: CONST.REPORT.STATUS_NUM.REIMBURSED},
                    {},
                    {
                        [`${ONYXKEYS.COLLECTION.REPORT_ACTIONS}${rptFilterReportID}`]: {
                            'reimbursed-1': {
                                reportActionID: 'reimbursed-1',
                                actionName: CONST.REPORT.ACTIONS.TYPE.MARKED_REIMBURSED,
                                actorAccountID: approverAccountID,
                                created: '2024-12-22 09:30:00',
                            },
                        },
                    },
                );
                const [sections] = callGetReportSections(data);
                const item = sections.find((s) => s.keyForList === rptFilterReportID);
                expect(item?.paidByAccountID).toBe(approverAccountID);
            });

            it('should populate paidBy from a live pay action missing from the snapshot (pay from Search)', () => {
                const data = makeReportFilterTestData({type: CONST.REPORT.TYPE.EXPENSE, stateNum: CONST.REPORT.STATE_NUM.APPROVED, statusNum: CONST.REPORT.STATUS_NUM.REIMBURSED});
                const [sections] = callGetReportSections(data, {
                    reportActions: {
                        [`${ONYXKEYS.COLLECTION.REPORT_ACTIONS}${rptFilterReportID}`]: [
                            {
                                reportActionID: 'optimistic-pay-1',
                                actionName: CONST.REPORT.ACTIONS.TYPE.IOU,
                                originalMessage: {type: CONST.IOU.REPORT_ACTION_TYPE.PAY},
                                actorAccountID: approverAccountID,
                                created: '2024-12-22 09:30:00',
                                pendingAction: CONST.RED_BRICK_ROAD_PENDING_ACTION.ADD,
                            },
                        ],
                    },
                });
                const item = sections.find((s) => s.keyForList === rptFilterReportID);
                expect(item?.paidByAccountID).toBe(approverAccountID);
            });

            it('should leave paidBy blank when the submitter marked the payment as received', () => {
                const [sections] = callGetReportSections(
                    makeReportFilterTestData({type: CONST.REPORT.TYPE.EXPENSE, stateNum: CONST.REPORT.STATE_NUM.APPROVED, statusNum: CONST.REPORT.STATUS_NUM.REIMBURSED}),
                    {
                        reportActions: {
                            [`${ONYXKEYS.COLLECTION.REPORT_ACTIONS}${rptFilterReportID}`]: [
                                {
                                    reportActionID: 'received-pay-1',
                                    actionName: CONST.REPORT.ACTIONS.TYPE.IOU,
                                    originalMessage: {type: CONST.IOU.REPORT_ACTION_TYPE.PAY, isSubmitterMarkedPaymentReceived: true},
                                    actorAccountID: adminAccountID,
                                    created: '2024-12-22 09:30:00',
                                },
                                {
                                    reportActionID: 'received-reimbursed-1',
                                    actionName: CONST.REPORT.ACTIONS.TYPE.MARKED_REIMBURSED,
                                    actorAccountID: adminAccountID,
                                    created: '2024-12-22 09:30:00',
                                },
                                {
                                    reportActionID: 'received-redeemed-1',
                                    actionName: CONST.REPORT.ACTIONS.TYPE.MARKED_REDEEMED,
                                    actorAccountID: adminAccountID,
                                    created: '2024-12-22 09:30:01',
                                },
                            ],
                        },
                    },
                );
                const item = sections.find((s) => s.keyForList === rptFilterReportID);
                expect(item?.paidByAccountID).toBeUndefined();
                expect(item?.formattedPaidBy).toBe('');
            });

            it('should ignore payment actions at or before the latest reimbursement cancellation', () => {
                const [sections] = callGetReportSections(
                    makeReportFilterTestData({type: CONST.REPORT.TYPE.EXPENSE, stateNum: CONST.REPORT.STATE_NUM.APPROVED, statusNum: CONST.REPORT.STATUS_NUM.REIMBURSED}),
                    {
                        reportActions: {
                            [`${ONYXKEYS.COLLECTION.REPORT_ACTIONS}${rptFilterReportID}`]: [
                                {
                                    reportActionID: 'reimbursed-1',
                                    actionName: CONST.REPORT.ACTIONS.TYPE.REIMBURSED,
                                    actorAccountID: approverAccountID,
                                    created: '2024-12-20 08:00:00',
                                },
                                {
                                    reportActionID: 'dequeued-1',
                                    actionName: CONST.REPORT.ACTIONS.TYPE.REIMBURSEMENT_DEQUEUED,
                                    actorAccountID: approverAccountID,
                                    created: '2024-12-21 10:00:00',
                                },
                            ],
                        },
                    },
                );
                const item = sections.find((s) => s.keyForList === rptFilterReportID);
                expect(item?.paidByAccountID).toBeUndefined();
            });

            it('should populate paid from a snapshot payment action on a paid report', () => {
                // Given a paid report whose only payment action comes from the Search snapshot, which is the case when the report was never opened
                const paidAt = '2024-12-22 09:30:00';
                const data = makeReportFilterTestData(
                    {type: CONST.REPORT.TYPE.EXPENSE, stateNum: CONST.REPORT.STATE_NUM.APPROVED, statusNum: CONST.REPORT.STATUS_NUM.REIMBURSED},
                    {},
                    {
                        [`${ONYXKEYS.COLLECTION.REPORT_ACTIONS}${rptFilterReportID}`]: {
                            'reimbursed-1': {
                                reportActionID: 'reimbursed-1',
                                actionName: CONST.REPORT.ACTIONS.TYPE.MARKED_REIMBURSED,
                                actorAccountID: approverAccountID,
                                created: paidAt,
                            },
                        },
                    },
                );

                // When the report sections are built
                const [sections] = callGetReportSections(data);
                const item = sections.find((s) => s.keyForList === rptFilterReportID);

                // Then the paid date is the payment action's created time, because the report itself carries no paid date
                expect(item?.paid).toBe(paidAt);
            });

            it('should populate paid from a live pay action missing from the snapshot (pay from Search)', () => {
                // Given a paid report whose payment action only exists in the live report actions, as it does right after paying from Search
                const paidAt = '2024-12-22 09:30:00';
                const data = makeReportFilterTestData({type: CONST.REPORT.TYPE.EXPENSE, stateNum: CONST.REPORT.STATE_NUM.APPROVED, statusNum: CONST.REPORT.STATUS_NUM.REIMBURSED});

                // When the report sections are built with the live actions
                const [sections] = callGetReportSections(data, {
                    reportActions: {
                        [`${ONYXKEYS.COLLECTION.REPORT_ACTIONS}${rptFilterReportID}`]: [
                            {
                                reportActionID: 'optimistic-pay-1',
                                actionName: CONST.REPORT.ACTIONS.TYPE.IOU,
                                originalMessage: {type: CONST.IOU.REPORT_ACTION_TYPE.PAY},
                                actorAccountID: approverAccountID,
                                created: paidAt,
                                pendingAction: CONST.RED_BRICK_ROAD_PENDING_ACTION.ADD,
                            },
                        ],
                    },
                });
                const item = sections.find((s) => s.keyForList === rptFilterReportID);

                // Then the paid date shows without waiting for the snapshot to catch up
                expect(item?.paid).toBe(paidAt);
            });

            it('should populate paid when the submitter marked the payment as received', () => {
                // Given a paid report that the submitter marked as received, which identifies no payer
                const receivedAt = '2024-12-22 09:30:00';
                const [sections] = callGetReportSections(
                    makeReportFilterTestData({type: CONST.REPORT.TYPE.EXPENSE, stateNum: CONST.REPORT.STATE_NUM.APPROVED, statusNum: CONST.REPORT.STATUS_NUM.REIMBURSED}),
                    {
                        reportActions: {
                            [`${ONYXKEYS.COLLECTION.REPORT_ACTIONS}${rptFilterReportID}`]: [
                                {
                                    reportActionID: 'received-pay-1',
                                    actionName: CONST.REPORT.ACTIONS.TYPE.IOU,
                                    originalMessage: {type: CONST.IOU.REPORT_ACTION_TYPE.PAY, isSubmitterMarkedPaymentReceived: true},
                                    actorAccountID: adminAccountID,
                                    created: receivedAt,
                                },
                                {
                                    reportActionID: 'received-reimbursed-1',
                                    actionName: CONST.REPORT.ACTIONS.TYPE.MARKED_REIMBURSED,
                                    actorAccountID: adminAccountID,
                                    created: receivedAt,
                                },
                                {
                                    reportActionID: 'received-redeemed-1',
                                    actionName: CONST.REPORT.ACTIONS.TYPE.MARKED_REDEEMED,
                                    actorAccountID: adminAccountID,
                                    created: '2024-12-22 09:30:01',
                                },
                            ],
                        },
                    },
                );

                // When the row is read
                const item = sections.find((s) => s.keyForList === rptFilterReportID);

                // Then Paid by stays blank but the paid date is set, because the report was still paid on that date
                expect(item?.paidByAccountID).toBeUndefined();
                expect(item?.paid).toBe(receivedAt);
            });

            it('should keep the first received date when the submitter marks the payment as received again', () => {
                // Given a report marked as received on two days, which the backend dates from the first marking
                const firstReceivedAt = '2024-12-22 09:30:00';
                const secondReceivedAt = '2024-12-23 10:00:00';
                const receivedActions = (id: string, created: string) => [
                    {
                        reportActionID: `received-pay-${id}`,
                        actionName: CONST.REPORT.ACTIONS.TYPE.IOU,
                        originalMessage: {type: CONST.IOU.REPORT_ACTION_TYPE.PAY, isSubmitterMarkedPaymentReceived: true},
                        actorAccountID: adminAccountID,
                        created,
                    },
                    {reportActionID: `received-reimbursed-${id}`, actionName: CONST.REPORT.ACTIONS.TYPE.MARKED_REIMBURSED, actorAccountID: adminAccountID, created},
                    {reportActionID: `received-redeemed-${id}`, actionName: CONST.REPORT.ACTIONS.TYPE.MARKED_REDEEMED, actorAccountID: adminAccountID, created},
                ];
                const data = makeReportFilterTestData({
                    type: CONST.REPORT.TYPE.EXPENSE,
                    stateNum: CONST.REPORT.STATE_NUM.APPROVED,
                    statusNum: CONST.REPORT.STATUS_NUM.REIMBURSED,
                    ownerAccountID: adminAccountID,
                    paid: firstReceivedAt,
                });

                // When the row is built after the report's actions are loaded
                const [sections] = callGetReportSections(data, {
                    reportActions: {[`${ONYXKEYS.COLLECTION.REPORT_ACTIONS}${rptFilterReportID}`]: [...receivedActions('1', firstReceivedAt), ...receivedActions('2', secondReceivedAt)]},
                });
                const item = sections.find((s) => s.keyForList === rptFilterReportID);

                // Then Paid keeps the first marking, so it doesn't change once the actions load
                expect(item?.paid).toBe(firstReceivedAt);
            });

            it('should keep the first received date and no payer right after the submitter marks the payment as received again', () => {
                // Given a report marked as received twice, where the second marking was just made in this session, so only its
                // flagged pay action and MARKED_REIMBURSED are stored yet; its MARKED_REDEEMED only arrives once the report reloads
                const firstReceivedAt = '2024-12-22 09:30:00';
                const secondReceivedAt = '2024-12-23 10:00:00';
                const data = makeReportFilterTestData({
                    type: CONST.REPORT.TYPE.EXPENSE,
                    stateNum: CONST.REPORT.STATE_NUM.APPROVED,
                    statusNum: CONST.REPORT.STATUS_NUM.REIMBURSED,
                    ownerAccountID: adminAccountID,
                    paid: firstReceivedAt,
                });

                // When the row is built from those stored actions
                const [sections] = callGetReportSections(data, {
                    reportActions: {
                        [`${ONYXKEYS.COLLECTION.REPORT_ACTIONS}${rptFilterReportID}`]: [
                            {
                                reportActionID: 'received-pay-1',
                                actionName: CONST.REPORT.ACTIONS.TYPE.IOU,
                                originalMessage: {type: CONST.IOU.REPORT_ACTION_TYPE.PAY, isSubmitterMarkedPaymentReceived: true},
                                actorAccountID: adminAccountID,
                                created: firstReceivedAt,
                            },
                            {reportActionID: 'received-reimbursed-1', actionName: CONST.REPORT.ACTIONS.TYPE.MARKED_REIMBURSED, actorAccountID: adminAccountID, created: firstReceivedAt},
                            {reportActionID: 'received-redeemed-1', actionName: CONST.REPORT.ACTIONS.TYPE.MARKED_REDEEMED, actorAccountID: adminAccountID, created: firstReceivedAt},
                            {reportActionID: 'received-reimbursed-2', actionName: CONST.REPORT.ACTIONS.TYPE.MARKED_REIMBURSED, actorAccountID: adminAccountID, created: secondReceivedAt},
                            {
                                reportActionID: 'received-pay-2',
                                actionName: CONST.REPORT.ACTIONS.TYPE.IOU,
                                originalMessage: {type: CONST.IOU.REPORT_ACTION_TYPE.PAY, isSubmitterMarkedPaymentReceived: true},
                                actorAccountID: adminAccountID,
                                created: '2024-12-23 10:00:01',
                            },
                        ],
                    },
                });
                const item = sections.find((s) => s.keyForList === rptFilterReportID);

                // Then the second marking is still recognized as received: Paid keeps the first date and Paid by stays blank
                expect(item?.paid).toBe(firstReceivedAt);
                expect(item?.paidByAccountID).toBeUndefined();
            });

            it('should populate paid from the report paid date when the response has no payment actions', () => {
                // Given a paid report that carries its paid date but no payment actions, which is what Search returns when the Paid by column is not requested
                const reportPaidAt = '2024-12-22 09:30:00';
                const data = makeReportFilterTestData({
                    type: CONST.REPORT.TYPE.EXPENSE,
                    stateNum: CONST.REPORT.STATE_NUM.APPROVED,
                    statusNum: CONST.REPORT.STATUS_NUM.REIMBURSED,
                    paid: reportPaidAt,
                });

                // When the report sections are built
                const [sections] = callGetReportSections(data);
                const item = sections.find((s) => s.keyForList === rptFilterReportID);

                // Then the paid date comes from the report, so the column fills in without the payment actions
                expect(item?.paid).toBe(reportPaidAt);
            });

            it('should show the failed export date on the report and on its expenses', () => {
                // Given a report whose last export failed on 2024-12-22 at 09:30 UTC, stored in microseconds
                const exportFailedAt = '2024-12-22 09:30:00.000';
                const data = makeReportFilterTestData(
                    {type: CONST.REPORT.TYPE.EXPENSE, stateNum: CONST.REPORT.STATE_NUM.APPROVED, statusNum: CONST.REPORT.STATUS_NUM.APPROVED},
                    {},
                    {[`${ONYXKEYS.COLLECTION.REPORT_NAME_VALUE_PAIRS}${rptFilterReportID}`]: {exportFailedTime: '1734859800000000'}},
                );

                // When the report sections are built
                const [sections] = callGetReportSections(data);
                const item = sections.find((s) => s.keyForList === rptFilterReportID);

                // Then the report row and each of its expense rows show the failure date
                expect(item?.exportFailed).toBe(exportFailedAt);
                expect(item?.transactions.length).toBeGreaterThan(0);
                for (const transaction of item?.transactions ?? []) {
                    expect(transaction.exportFailed).toBe(exportFailedAt);
                }
            });

            it('should prefer a newer payment action over a stale report paid date (offline re-payment)', () => {
                // Given a paid report whose paid date predates a payment action that is not yet reflected on the report
                const data = makeReportFilterTestData({
                    type: CONST.REPORT.TYPE.EXPENSE,
                    stateNum: CONST.REPORT.STATE_NUM.APPROVED,
                    statusNum: CONST.REPORT.STATUS_NUM.REIMBURSED,
                    paid: '2024-12-20 08:00:00',
                });
                const rePaidAt = '2024-12-22 09:30:00';

                // When the report sections are built with the live payment action
                const [sections] = callGetReportSections(data, {
                    reportActions: {
                        [`${ONYXKEYS.COLLECTION.REPORT_ACTIONS}${rptFilterReportID}`]: [
                            {
                                reportActionID: 'optimistic-pay-1',
                                actionName: CONST.REPORT.ACTIONS.TYPE.IOU,
                                originalMessage: {type: CONST.IOU.REPORT_ACTION_TYPE.PAY},
                                actorAccountID: approverAccountID,
                                created: rePaidAt,
                                pendingAction: CONST.RED_BRICK_ROAD_PENDING_ACTION.ADD,
                            },
                        ],
                    },
                });
                const item = sections.find((s) => s.keyForList === rptFilterReportID);

                // Then the newer payment wins, the same way a newer approval wins over a stale approved date
                expect(item?.paid).toBe(rePaidAt);
            });

            it('should ignore the report paid date when the report is not paid', () => {
                // Given a report that was paid and then reopened, so it still carries its old paid date
                const data = makeReportFilterTestData({
                    type: CONST.REPORT.TYPE.EXPENSE,
                    stateNum: CONST.REPORT.STATE_NUM.APPROVED,
                    statusNum: CONST.REPORT.STATUS_NUM.APPROVED,
                    paid: '2024-12-20 08:00:00',
                });

                // When the report sections are built
                const [sections] = callGetReportSections(data);
                const item = sections.find((s) => s.keyForList === rptFilterReportID);

                // Then the paid date is blank, because only a report in the Paid status has a paid date
                expect(item?.paid).toBe('');
            });

            it('should leave paid blank when the payment was cancelled', () => {
                // Given a report still marked Paid whose only payment action precedes a reimbursement cancellation
                const [sections] = callGetReportSections(
                    makeReportFilterTestData({type: CONST.REPORT.TYPE.EXPENSE, stateNum: CONST.REPORT.STATE_NUM.APPROVED, statusNum: CONST.REPORT.STATUS_NUM.REIMBURSED}),
                    {
                        reportActions: {
                            [`${ONYXKEYS.COLLECTION.REPORT_ACTIONS}${rptFilterReportID}`]: [
                                {
                                    reportActionID: 'reimbursed-1',
                                    actionName: CONST.REPORT.ACTIONS.TYPE.REIMBURSED,
                                    actorAccountID: approverAccountID,
                                    created: '2024-12-20 08:00:00',
                                },
                                {
                                    reportActionID: 'dequeued-1',
                                    actionName: CONST.REPORT.ACTIONS.TYPE.REIMBURSEMENT_DEQUEUED,
                                    actorAccountID: approverAccountID,
                                    created: '2024-12-21 10:00:00',
                                },
                            ],
                        },
                    },
                );

                // When the row is read
                const item = sections.find((s) => s.keyForList === rptFilterReportID);

                // Then the paid date is blank, because the reversed payment no longer counts
                expect(item?.paid).toBe('');
            });

            it('should leave paid blank when the report is not paid', () => {
                // Given an approved report that still holds a payment action from an earlier payment
                const [sections] = callGetReportSections(
                    makeReportFilterTestData({type: CONST.REPORT.TYPE.EXPENSE, stateNum: CONST.REPORT.STATE_NUM.APPROVED, statusNum: CONST.REPORT.STATUS_NUM.APPROVED}),
                    {
                        reportActions: {
                            [`${ONYXKEYS.COLLECTION.REPORT_ACTIONS}${rptFilterReportID}`]: [
                                {
                                    reportActionID: 'reimbursed-1',
                                    actionName: CONST.REPORT.ACTIONS.TYPE.MARKED_REIMBURSED,
                                    actorAccountID: approverAccountID,
                                    created: '2024-12-20 08:00:00',
                                },
                            ],
                        },
                    },
                );

                // When the row is read
                const item = sections.find((s) => s.keyForList === rptFilterReportID);

                // Then the paid date is blank, because only a report in the Paid status has a paid date
                expect(item?.paid).toBe('');
            });

            it('should widen the Paid column when a report was paid in a past year', () => {
                // Given a report the backend returned as paid in a past year
                const data = makeReportFilterTestData({
                    type: CONST.REPORT.TYPE.EXPENSE,
                    stateNum: CONST.REPORT.STATE_NUM.APPROVED,
                    statusNum: CONST.REPORT.STATUS_NUM.REIMBURSED,
                    paid: '2024-12-22 09:30:00',
                });

                // When the report sections and the header's year flags are built
                const [sections] = callGetReportSections(data);
                const item = sections.find((s) => s.keyForList === rptFilterReportID);
                const yearFlags = SearchUIUtils.shouldShowYear(data, true);

                // Then both the row and the header use the wide Paid column, so the date has room for its year
                expect(item?.shouldShowYearPaid).toBe(true);
                expect(yearFlags.shouldShowYearPaid).toBe(true);
            });

            it('should keep the Paid column narrow when every report was paid this year', () => {
                // Given a report the backend returned as paid this year
                const data = makeReportFilterTestData({
                    type: CONST.REPORT.TYPE.EXPENSE,
                    stateNum: CONST.REPORT.STATE_NUM.APPROVED,
                    statusNum: CONST.REPORT.STATUS_NUM.REIMBURSED,
                    paid: `${new Date().getFullYear()}-01-02 09:30:00`,
                });

                // When the report sections and the header's year flags are built
                const [sections] = callGetReportSections(data);
                const item = sections.find((s) => s.keyForList === rptFilterReportID);
                const yearFlags = SearchUIUtils.shouldShowYear(data, true);

                // Then the row and the header keep the narrow Paid column, matching the other date columns
                expect(item?.shouldShowYearPaid).toBe(false);
                expect(yearFlags.shouldShowYearPaid).toBe(false);
            });

            it('should use the first approval after the latest UNAPPROVED action when the report was re-approved', () => {
                const reApprovedAt = '2024-12-22 09:30:00';
                const data = makeReportFilterTestData(
                    {type: CONST.REPORT.TYPE.EXPENSE, statusNum: CONST.REPORT.STATUS_NUM.APPROVED},
                    {},
                    {
                        [`${ONYXKEYS.COLLECTION.REPORT_ACTIONS}${rptFilterReportID}`]: {
                            'approved-1': {
                                reportActionID: 'approved-1',
                                actionName: CONST.REPORT.ACTIONS.TYPE.APPROVED,
                                actorAccountID: approverAccountID,
                                created: '2024-12-20 08:00:00',
                            },
                            'unapproved-1': {
                                reportActionID: 'unapproved-1',
                                actionName: CONST.REPORT.ACTIONS.TYPE.UNAPPROVED,
                                actorAccountID: approverAccountID,
                                created: '2024-12-21 10:00:00',
                            },
                            'approved-2': {
                                reportActionID: 'approved-2',
                                actionName: CONST.REPORT.ACTIONS.TYPE.APPROVED,
                                actorAccountID: adminAccountID,
                                created: reApprovedAt,
                            },
                        },
                    },
                );
                const [sections] = callGetReportSections(data);
                const item = sections.find((s) => s.keyForList === rptFilterReportID);
                expect(item?.firstApproved).toBe(reApprovedAt);
                expect(item?.firstApproverAccountID).toBe(adminAccountID);
            });

            it('should populate approved from a live APPROVED action missing from the snapshot when the report is optimistically fully approved (offline approve)', () => {
                const approvedAt = '2024-12-22 09:30:00';
                const data = makeReportFilterTestData({type: CONST.REPORT.TYPE.EXPENSE, statusNum: CONST.REPORT.STATUS_NUM.APPROVED});
                const [sections] = callGetReportSections(data, {
                    reportActions: {
                        [`${ONYXKEYS.COLLECTION.REPORT_ACTIONS}${rptFilterReportID}`]: [
                            {
                                reportActionID: 'optimistic-approved-1',
                                actionName: CONST.REPORT.ACTIONS.TYPE.APPROVED,
                                actorAccountID: approverAccountID,
                                created: approvedAt,
                                pendingAction: CONST.RED_BRICK_ROAD_PENDING_ACTION.ADD,
                            },
                        ],
                    },
                });
                const item = sections.find((s) => s.keyForList === rptFilterReportID);
                expect(item?.approved).toBe(approvedAt);
            });

            it('should keep approved blank when a live APPROVED action exists but the report is not yet optimistically fully approved (intermediate step of a multi-level workflow)', () => {
                const approvedAt = '2024-12-22 09:30:00';
                const data = makeReportFilterTestData({type: CONST.REPORT.TYPE.EXPENSE, statusNum: CONST.REPORT.STATUS_NUM.SUBMITTED});
                const [sections] = callGetReportSections(data, {
                    reportActions: {
                        [`${ONYXKEYS.COLLECTION.REPORT_ACTIONS}${rptFilterReportID}`]: [
                            {
                                reportActionID: 'optimistic-approved-1',
                                actionName: CONST.REPORT.ACTIONS.TYPE.APPROVED,
                                actorAccountID: approverAccountID,
                                created: approvedAt,
                                pendingAction: CONST.RED_BRICK_ROAD_PENDING_ACTION.ADD,
                            },
                        ],
                    },
                });
                const item = sections.find((s) => s.keyForList === rptFilterReportID);
                expect(item?.approved).toBe('');
            });

            it('should use the latest live APPROVED action when multiple exist', () => {
                const earlierApprovedAt = '2024-12-20 08:00:00';
                const latestApprovedAt = '2024-12-22 09:30:00';
                const data = makeReportFilterTestData({type: CONST.REPORT.TYPE.EXPENSE, statusNum: CONST.REPORT.STATUS_NUM.APPROVED});
                const [sections] = callGetReportSections(data, {
                    reportActions: {
                        [`${ONYXKEYS.COLLECTION.REPORT_ACTIONS}${rptFilterReportID}`]: [
                            {
                                reportActionID: 'approved-1',
                                actionName: CONST.REPORT.ACTIONS.TYPE.APPROVED,
                                actorAccountID: approverAccountID,
                                created: earlierApprovedAt,
                            },
                            {
                                reportActionID: 'approved-2',
                                actionName: CONST.REPORT.ACTIONS.TYPE.APPROVED,
                                actorAccountID: adminAccountID,
                                created: latestApprovedAt,
                            },
                        ],
                    },
                });
                const item = sections.find((s) => s.keyForList === rptFilterReportID);
                expect(item?.approved).toBe(latestApprovedAt);
            });

            it('should prefer the snapshot approved date when it is newer than the live actions', () => {
                const snapshotApprovedAt = '2024-12-25 07:00:00';
                const liveApprovedAt = '2024-12-22 09:30:00';
                const data = makeReportFilterTestData({
                    type: CONST.REPORT.TYPE.EXPENSE,
                    statusNum: CONST.REPORT.STATUS_NUM.APPROVED,
                    approved: snapshotApprovedAt,
                });
                const [sections] = callGetReportSections(data, {
                    reportActions: {
                        [`${ONYXKEYS.COLLECTION.REPORT_ACTIONS}${rptFilterReportID}`]: [
                            {
                                reportActionID: 'approved-1',
                                actionName: CONST.REPORT.ACTIONS.TYPE.APPROVED,
                                actorAccountID: approverAccountID,
                                created: liveApprovedAt,
                            },
                        ],
                    },
                });
                const item = sections.find((s) => s.keyForList === rptFilterReportID);
                expect(item?.approved).toBe(snapshotApprovedAt);
            });

            it('should use the newer live APPROVED action over a stale report approved date (offline re-approve after unapprove)', () => {
                const staleApprovedAt = '2024-12-18 07:00:00';
                const reApprovedAt = '2024-12-22 09:30:00';
                const data = makeReportFilterTestData({
                    type: CONST.REPORT.TYPE.EXPENSE,
                    statusNum: CONST.REPORT.STATUS_NUM.APPROVED,
                    approved: staleApprovedAt,
                });
                const [sections] = callGetReportSections(data, {
                    reportActions: {
                        [`${ONYXKEYS.COLLECTION.REPORT_ACTIONS}${rptFilterReportID}`]: [
                            {
                                reportActionID: 'optimistic-approved-2',
                                actionName: CONST.REPORT.ACTIONS.TYPE.APPROVED,
                                actorAccountID: approverAccountID,
                                created: reApprovedAt,
                                pendingAction: CONST.RED_BRICK_ROAD_PENDING_ACTION.ADD,
                            },
                        ],
                    },
                });
                const item = sections.find((s) => s.keyForList === rptFilterReportID);
                expect(item?.approved).toBe(reApprovedAt);
            });

            it('should clear the approved date for a report that is back to Outstanding while its approved date is still set (offline unapprove)', () => {
                const staleApprovedAt = '2024-12-18 07:00:00';
                const data = makeReportFilterTestData({
                    type: CONST.REPORT.TYPE.EXPENSE,
                    statusNum: CONST.REPORT.STATUS_NUM.SUBMITTED,
                    approved: staleApprovedAt,
                });
                const [sections] = callGetReportSections(data);
                const item = sections.find((s) => s.keyForList === rptFilterReportID);
                expect(item?.approved).toBe('');
            });

            it('should clear the approved date for a report that is back to Draft while its approved date is still set', () => {
                const staleApprovedAt = '2024-12-18 07:00:00';
                const data = makeReportFilterTestData({
                    type: CONST.REPORT.TYPE.EXPENSE,
                    statusNum: CONST.REPORT.STATUS_NUM.OPEN,
                    approved: staleApprovedAt,
                });
                const [sections] = callGetReportSections(data);
                const item = sections.find((s) => s.keyForList === rptFilterReportID);
                expect(item?.approved).toBe('');
            });

            it('should populate submitted from a live SUBMITTED action missing from the snapshot when the report is optimistically submitted (offline submit)', () => {
                const submittedAt = '2024-12-22 09:30:00';
                const data = makeReportFilterTestData({type: CONST.REPORT.TYPE.EXPENSE, statusNum: CONST.REPORT.STATUS_NUM.SUBMITTED});
                const [sections] = callGetReportSections(data, {
                    reportActions: {
                        [`${ONYXKEYS.COLLECTION.REPORT_ACTIONS}${rptFilterReportID}`]: [
                            {
                                reportActionID: 'optimistic-submitted-1',
                                actionName: CONST.REPORT.ACTIONS.TYPE.SUBMITTED,
                                actorAccountID: adminAccountID,
                                created: submittedAt,
                                pendingAction: CONST.RED_BRICK_ROAD_PENDING_ACTION.ADD,
                            },
                        ],
                    },
                });
                const item = sections.find((s) => s.keyForList === rptFilterReportID);
                expect(item?.submitted).toBe(submittedAt);
            });

            it('should keep submitted blank when the report has never been submitted (still Open) even if a live SUBMITTED action exists', () => {
                const submittedAt = '2024-12-22 09:30:00';
                const data = makeReportFilterTestData({type: CONST.REPORT.TYPE.EXPENSE, statusNum: CONST.REPORT.STATUS_NUM.OPEN});
                const [sections] = callGetReportSections(data, {
                    reportActions: {
                        [`${ONYXKEYS.COLLECTION.REPORT_ACTIONS}${rptFilterReportID}`]: [
                            {
                                reportActionID: 'stray-submitted-1',
                                actionName: CONST.REPORT.ACTIONS.TYPE.SUBMITTED,
                                actorAccountID: adminAccountID,
                                created: submittedAt,
                            },
                        ],
                    },
                });
                const item = sections.find((s) => s.keyForList === rptFilterReportID);
                expect(item?.submitted).toBe('');
            });

            it('should keep submitted blank for a still-Open report even when the snapshot already has a submitted date (backend can set it before an actual submit)', () => {
                const data = makeReportFilterTestData({type: CONST.REPORT.TYPE.EXPENSE, statusNum: CONST.REPORT.STATUS_NUM.OPEN, submitted: '2024-12-20 08:00:00'});
                const [sections] = callGetReportSections(data);
                const item = sections.find((s) => s.keyForList === rptFilterReportID);
                expect(item?.submitted).toBe('');
            });

            it('should prefer the snapshot submitted date when it is newer than the live actions', () => {
                const snapshotSubmittedAt = '2024-12-25 07:00:00';
                const liveSubmittedAt = '2024-12-22 09:30:00';
                const data = makeReportFilterTestData({
                    type: CONST.REPORT.TYPE.EXPENSE,
                    statusNum: CONST.REPORT.STATUS_NUM.SUBMITTED,
                    submitted: snapshotSubmittedAt,
                });
                const [sections] = callGetReportSections(data, {
                    reportActions: {
                        [`${ONYXKEYS.COLLECTION.REPORT_ACTIONS}${rptFilterReportID}`]: [
                            {
                                reportActionID: 'submitted-1',
                                actionName: CONST.REPORT.ACTIONS.TYPE.SUBMITTED,
                                actorAccountID: adminAccountID,
                                created: liveSubmittedAt,
                            },
                        ],
                    },
                });
                const item = sections.find((s) => s.keyForList === rptFilterReportID);
                expect(item?.submitted).toBe(snapshotSubmittedAt);
            });

            it('should use the newer live SUBMITTED action over a stale report submitted date (offline retract and resubmit)', () => {
                const staleSubmittedAt = '2024-12-20 08:00:00';
                const reSubmittedAt = '2024-12-21 09:30:00';
                const data = makeReportFilterTestData({
                    type: CONST.REPORT.TYPE.EXPENSE,
                    statusNum: CONST.REPORT.STATUS_NUM.SUBMITTED,
                    submitted: staleSubmittedAt,
                });
                const [sections] = callGetReportSections(data, {
                    reportActions: {
                        [`${ONYXKEYS.COLLECTION.REPORT_ACTIONS}${rptFilterReportID}`]: [
                            {
                                reportActionID: 'optimistic-submitted-2',
                                actionName: CONST.REPORT.ACTIONS.TYPE.SUBMITTED,
                                actorAccountID: adminAccountID,
                                created: reSubmittedAt,
                                pendingAction: CONST.RED_BRICK_ROAD_PENDING_ACTION.ADD,
                            },
                        ],
                    },
                });
                const item = sections.find((s) => s.keyForList === rptFilterReportID);
                expect(item?.submitted).toBe(reSubmittedAt);
            });

            it('should populate submitted/approved on nested transaction rows from live actions missing from the snapshot', () => {
                const submittedAt = '2024-12-20 08:00:00';
                const approvedAt = '2024-12-22 09:30:00';
                const data = makeReportFilterTestData({type: CONST.REPORT.TYPE.EXPENSE, statusNum: CONST.REPORT.STATUS_NUM.APPROVED});
                const [sections] = callGetReportSections(data, {
                    reportActions: {
                        [`${ONYXKEYS.COLLECTION.REPORT_ACTIONS}${rptFilterReportID}`]: [
                            {
                                reportActionID: 'submitted-1',
                                actionName: CONST.REPORT.ACTIONS.TYPE.SUBMITTED,
                                actorAccountID: adminAccountID,
                                created: submittedAt,
                            },
                            {
                                reportActionID: 'approved-1',
                                actionName: CONST.REPORT.ACTIONS.TYPE.APPROVED,
                                actorAccountID: adminAccountID,
                                created: approvedAt,
                            },
                        ],
                    },
                });
                const item = sections.find((s) => s.keyForList === rptFilterReportID);
                const nestedTransaction = item?.transactions.at(0);
                expect(nestedTransaction?.submitted).toBe(submittedAt);
                expect(nestedTransaction?.approved).toBe(approvedAt);
            });
        });
    });

    describe('Merchant group exact match', () => {
        function findFilterNode(node: ASTNode | null | undefined, key: string): ASTNode | undefined {
            if (!node) {
                return undefined;
            }
            if (node.left === key) {
                return node;
            }
            const leftMatch = typeof node.left === 'object' ? findFilterNode(node.left, key) : undefined;
            if (leftMatch) {
                return leftMatch;
            }
            return typeof node.right === 'object' && !Array.isArray(node.right) ? findFilterNode(node.right, key) : undefined;
        }

        function getMerchantNode(queryJSON: SearchQueryJSON): ASTNode | undefined {
            return findFilterNode(queryJSON.filters, CONST.SEARCH.SYNTAX_FILTER_KEYS.MERCHANT);
        }

        function getMerchantDrillDownQuery(merchant: string): SearchQueryJSON | undefined {
            const [result] = getSectionsByType(
                SearchUIUtils.getSections({
                    dateFnsLocale: undefined,
                    type: CONST.SEARCH.DATA_TYPES.EXPENSE,
                    data: {
                        personalDetailsList: {},
                        [`${CONST.SEARCH.GROUP_PREFIX}777777777` as const]: {merchant, count: 1, currency: 'USD', total: 10},
                    },
                    currentAccountID: 2074551,
                    currentUserEmail: '',
                    translate: translateLocal,
                    formatPhoneNumber,
                    bankAccountList: {},
                    approvalRulesByPolicyID: undefined,
                    groupBy: CONST.SEARCH.GROUP_BY.MERCHANT,
                    queryJSON: buildSearchQueryJSON('type:expense groupBy:merchant'),
                    conciergeReportID: undefined,
                    convertToDisplayString,
                    reportAttributes: {},
                }),
                SearchUIUtils.isTransactionMerchantGroupListItemType,
            );
            return result.at(0)?.transactionsQueryJSON;
        }

        it('should send an exact merchant match when drilling down into a merchant group', () => {
            // Given a merchant group "Amazon", where a contains match would also load "Amazon Marketplace" expenses
            // When the sections build the drill-down query for that group
            const drillDownQueryJSON = getMerchantDrillDownQuery('Amazon');
            if (!drillDownQueryJSON) {
                throw new Error('Expected the merchant drill-down query to be defined');
            }

            // Then the query uses the exact `merchant=` syntax and the backend receives it unchanged as `eq`,
            // so only the group's own expenses load
            expect(drillDownQueryJSON.inputQuery).toContain('merchant=Amazon');
            expect(SearchQueryUtils.serializeQueryJSONForBackend(drillDownQueryJSON)).toBe(JSON.stringify(drillDownQueryJSON));
            const merchantNode = getMerchantNode(drillDownQueryJSON);
            expect(merchantNode?.operator).toBe(CONST.SEARCH.SYNTAX_OPERATORS.EQUAL_TO);
            expect(merchantNode?.right).toBe('Amazon');
        });

        it.each(['merchant:Amazon', 'merchant*:Amazon'])('should give the merchant drill-down query a different hash than the same search with %s', (containsFilter) => {
            // Given the drill-down query of the "Amazon" group and the same search with a contains merchant filter
            const drillDownQueryJSON = getMerchantDrillDownQuery('Amazon');
            const containsQueryJSON = buildSearchQueryJSON(drillDownQueryJSON?.inputQuery.replace('merchant=Amazon', containsFilter) ?? '');

            // When the two queries are compared
            // Then their hashes differ, because `merchant=` already makes the query string differ, so the snapshots never share results
            expect(containsQueryJSON?.inputQuery).toContain(containsFilter);
            expect(drillDownQueryJSON?.hash).not.toBe(containsQueryJSON?.hash);
            expect(drillDownQueryJSON?.recentSearchHash).not.toBe(containsQueryJSON?.recentSearchHash);
        });

        it('should give each selected merchant group a merchant filter entry with its own value', () => {
            // Given the "Amazon" group and the "No merchant" group of a merchant-grouped search
            const groups = [
                {count: 1, total: 100, currency: CONST.CURRENCY.USD, merchant: 'Amazon'},
                {count: 1, total: 100, currency: CONST.CURRENCY.USD, merchant: ''},
            ];

            // When the export builds the filter entry for each selected group
            const selectedGroupEntries = groups.map((group) => SearchUIUtils.getSelectedGroupFilterEntry(CONST.SEARCH.GROUP_BY.MERCHANT, group));

            // Then each entry filters on merchant with the group's own value, and the empty merchant maps to `none`,
            // so the export can match each group exactly. The hook test checks that the backend gets `eq`.
            expect(selectedGroupEntries).toEqual([
                {kind: 'value', key: CONST.SEARCH.SYNTAX_FILTER_KEYS.MERCHANT, value: 'Amazon'},
                {kind: 'value', key: CONST.SEARCH.SYNTAX_FILTER_KEYS.MERCHANT, value: CONST.SEARCH.MERCHANT_EMPTY_VALUE},
            ]);
        });
    });

    describe('Test getSortedSections', () => {
        describe.each([CONST.SEARCH.DATA_TYPES.EXPENSE_REPORT, CONST.SEARCH.DATA_TYPES.EXPENSE])('Status sorting for %s', (type) => {
            beforeAll(async () => {
                await IntlStore.load(CONST.LOCALES.ES);
                await IntlStore.load(CONST.LOCALES.EN);
            });

            it.each([CONST.LOCALES.EN, CONST.LOCALES.ES])('sorts lifecycle statuses in both directions independently of %s labels', (language) => {
                // Given shuffled lifecycle statuses with Paid states deliberately out of numeric state order
                const translateStatus: LocalizedTranslate = (path, ...params) => translate(language, path, ...params);
                const statuses = [
                    {keyForList: 'paid-billing', stateNum: CONST.REPORT.STATE_NUM.BILLING, statusNum: CONST.REPORT.STATUS_NUM.REIMBURSED},
                    {keyForList: 'done', stateNum: CONST.REPORT.STATE_NUM.APPROVED, statusNum: CONST.REPORT.STATUS_NUM.CLOSED},
                    {keyForList: 'draft', stateNum: CONST.REPORT.STATE_NUM.OPEN, statusNum: CONST.REPORT.STATUS_NUM.OPEN},
                    {keyForList: 'paid-auto', stateNum: CONST.REPORT.STATE_NUM.AUTOREIMBURSED, statusNum: CONST.REPORT.STATUS_NUM.REIMBURSED},
                    {keyForList: 'approved', stateNum: CONST.REPORT.STATE_NUM.APPROVED, statusNum: CONST.REPORT.STATUS_NUM.APPROVED},
                    {keyForList: 'outstanding', stateNum: CONST.REPORT.STATE_NUM.SUBMITTED, statusNum: CONST.REPORT.STATUS_NUM.SUBMITTED},
                    {keyForList: 'paid-approved', stateNum: CONST.REPORT.STATE_NUM.APPROVED, statusNum: CONST.REPORT.STATUS_NUM.REIMBURSED},
                ];
                const reportRows = statuses.map((status) =>
                    createMock<TransactionReportGroupListItemType>({
                        ...status,
                        reportID: status.keyForList,
                        type: CONST.REPORT.TYPE.EXPENSE,
                        groupedBy: 'expense-report',
                        transactions: [],
                        formattedStatus: getReportStatusTranslation({...status, translate: translateStatus}),
                    }),
                );
                const transactionRows = reportRows.map((report) =>
                    createMock<TransactionListItemType>({
                        keyForList: report.keyForList,
                        transactionID: report.reportID,
                        reportID: report.reportID,
                        report: createMock<OnyxTypes.Report>({reportID: report.reportID, stateNum: report.stateNum, statusNum: report.statusNum, type: CONST.REPORT.TYPE.EXPENSE}),
                    }),
                );
                if (type === CONST.SEARCH.DATA_TYPES.EXPENSE) {
                    transactionRows.splice(3, 0, createMock<TransactionListItemType>({keyForList: 'unreported', transactionID: 'unreported', reportID: CONST.REPORT.UNREPORTED_REPORT_ID}));
                    // The trashed expense goes first so the test shows it moving past every other status
                    transactionRows.unshift(createMock<TransactionListItemType>({keyForList: 'deleted', transactionID: 'deleted', reportID: CONST.REPORT.TRASH_REPORT_ID}));
                }

                // When Status is sorted in each direction using the selected language
                const sortRows = (sortOrder: SortOrder) =>
                    SearchUIUtils.getSortedSections(
                        type,
                        type === CONST.SEARCH.DATA_TYPES.EXPENSE_REPORT ? [...reportRows] : [...transactionRows],
                        localeCompare,
                        translateStatus,
                        CONST.SEARCH.TABLE_COLUMNS.STATUS,
                        sortOrder,
                    ).map((row) => row.keyForList);
                const ascending = sortRows(CONST.SEARCH.SORT_ORDER.ASC);
                const descending = sortRows(CONST.SEARCH.SORT_ORDER.DESC);

                // Then lifecycle order matches the backend, with Unreported first and Deleted last for Expenses, and equal Paid ranks preserving input order
                const expectedAscending = ['draft', 'outstanding', 'approved', 'paid-billing', 'paid-auto', 'paid-approved', 'done'];
                const expectedDescending = ['done', 'paid-billing', 'paid-auto', 'paid-approved', 'approved', 'outstanding', 'draft'];
                if (type === CONST.SEARCH.DATA_TYPES.EXPENSE) {
                    expectedAscending.unshift('unreported');
                    expectedAscending.push('deleted');
                    expectedDescending.unshift('deleted');
                    expectedDescending.push('unreported');
                }
                expect(ascending).toEqual(expectedAscending);
                expect(descending).toEqual(expectedDescending);
            });
        });

        it('should return getSortedReportActionData result when type is CHAT', () => {
            const sortedActions = getSortedSectionsByType(
                SearchUIUtils.getSortedSections(CONST.SEARCH.DATA_TYPES.CHAT, reportActionListItems, localeCompare, translateLocal),
                SearchUIUtils.isReportActionListItemType,
            );
            // Should return all report actions sorted by creation date in descending order (newest first)
            expect(sortedActions).toHaveLength(5);
            expect(sortedActions.at(0)?.created).toBe('2024-12-21 13:05:24'); // reportAction4 (newest)
            expect(sortedActions.at(4)?.created).toBe('2024-12-21 13:05:20'); // ADDCOMMENT action (oldest)
        });

        it('should return getSortedTransactionData result when groupBy is undefined', () => {
            expect(SearchUIUtils.getSortedSections(CONST.SEARCH.DATA_TYPES.EXPENSE, transactionsListItems, localeCompare, translateLocal, 'date', 'asc', undefined)).toStrictEqual(
                transactionsListItems,
            );
        });

        it('sorts transactions by the policy name resolved through the provided translate function', () => {
            const base = transactionsListItems.at(0);
            if (!base) {
                throw new Error('Missing base transaction fixture');
            }
            // A transaction whose policy cannot be resolved sorts by the translate-provided unavailable label ('Aaa ...'), which sorts before 'Mmm Workspace'.
            const translateWithUnavailableMarker: LocalizedTranslate = (path, ...parameters) =>
                path === 'workspace.common.unavailable' ? 'Aaa Unavailable Marker' : translateLocal(path, ...parameters);
            const reportedTransaction = {
                ...base,
                transactionID: 'txn-with-policy',
                keyForList: 'txn-with-policy',
                report: createMock<OnyxTypes.Report>({reportID: 'report-with-policy', type: CONST.REPORT.TYPE.EXPENSE, policyName: 'Mmm Workspace'}),
                policy: undefined,
            };
            const noPolicyTransaction = {
                ...base,
                transactionID: 'txn-without-policy',
                keyForList: 'txn-without-policy',
                report: createMock<OnyxTypes.Report>({reportID: 'report-without-policy', type: CONST.REPORT.TYPE.EXPENSE, policyID: 'missing-policy'}),
                policy: undefined,
            };

            const result = SearchUIUtils.getSortedSections(
                CONST.SEARCH.DATA_TYPES.EXPENSE,
                [reportedTransaction, noPolicyTransaction],
                localeCompare,
                translateWithUnavailableMarker,
                CONST.SEARCH.TABLE_COLUMNS.POLICY_NAME,
                CONST.SEARCH.SORT_ORDER.ASC,
                undefined,
            );

            expect(result.map((item) => ('transactionID' in item ? item.transactionID : undefined))).toEqual(['txn-without-policy', 'txn-with-policy']);
        });

        it('should sort expense data by category GL code using policy categories', () => {
            const glCodePolicyID = 'policyGLCodeSort';
            const glCodeReport = {
                ...report1,
                policyID: glCodePolicyID,
            };
            const glCodePolicy = {
                ...policy,
                id: glCodePolicyID,
            };
            const policyCategoriesForSort: OnyxCollection<OnyxTypes.PolicyCategories> = {
                [`${ONYXKEYS.COLLECTION.POLICY_CATEGORIES}${glCodePolicyID}`]: {
                    Advertising: {name: 'Advertising', enabled: true, 'GL Code': '6100'},
                    Benefits: {name: 'Benefits', enabled: true, 'GL Code': '1010'},
                    Travel: {name: 'Travel', enabled: true, 'GL Code': '6200'},
                },
            };
            const getTransactionFixture = (index: number): TransactionListItemType => {
                const transaction = transactionsListItems.at(index);
                if (!transaction) {
                    throw new Error(`Missing transaction fixture at index ${index}`);
                }
                return transaction;
            };
            const transactionWithoutGLCode: TransactionListItemType = {
                ...getTransactionFixture(0),
                transactionID: 'without-gl-code',
                keyForList: 'without-gl-code',
                reportID: glCodeReport.reportID,
                report: glCodeReport,
                policy: glCodePolicy,
                category: 'Meals',
            };
            const transactionWithGLCode6100: TransactionListItemType = {
                ...getTransactionFixture(1),
                transactionID: 'gl-code-6100',
                keyForList: 'gl-code-6100',
                reportID: glCodeReport.reportID,
                report: glCodeReport,
                policy: glCodePolicy,
                category: 'Advertising',
            };
            const transactionWithGLCode1010: TransactionListItemType = {
                ...getTransactionFixture(2),
                transactionID: 'gl-code-1010',
                keyForList: 'gl-code-1010',
                reportID: glCodeReport.reportID,
                report: glCodeReport,
                policy: glCodePolicy,
                category: 'Benefits',
            };
            const transactionWithGLCode6200: TransactionListItemType = {
                ...getTransactionFixture(3),
                transactionID: 'gl-code-6200',
                keyForList: 'gl-code-6200',
                reportID: glCodeReport.reportID,
                report: glCodeReport,
                policy: glCodePolicy,
                category: 'Travel',
            };
            const unorderedTransactions = [transactionWithGLCode6100, transactionWithoutGLCode, transactionWithGLCode6200, transactionWithGLCode1010];

            const ascendingResult = SearchUIUtils.getSortedSections(
                CONST.SEARCH.DATA_TYPES.EXPENSE,
                [...unorderedTransactions],
                localeCompare,
                translateLocal,
                CONST.SEARCH.SORT_BY_COLUMNS.CATEGORY_GL_CODE,
                CONST.SEARCH.SORT_ORDER.ASC,
                undefined,
                {policyCategories: policyCategoriesForSort},
            );
            const descendingResult = SearchUIUtils.getSortedSections(
                CONST.SEARCH.DATA_TYPES.EXPENSE,
                [...unorderedTransactions],
                localeCompare,
                translateLocal,
                CONST.SEARCH.SORT_BY_COLUMNS.CATEGORY_GL_CODE,
                CONST.SEARCH.SORT_ORDER.DESC,
                undefined,
                {policyCategories: policyCategoriesForSort},
            );

            expect(ascendingResult.map((item) => ('transactionID' in item ? item.transactionID : undefined))).toEqual(['without-gl-code', 'gl-code-1010', 'gl-code-6100', 'gl-code-6200']);
            expect(descendingResult.map((item) => ('transactionID' in item ? item.transactionID : undefined))).toEqual(['gl-code-6200', 'gl-code-6100', 'gl-code-1010', 'without-gl-code']);
        });

        it('should sort expense data by the converted amount shown in the column', () => {
            // Given expenses whose workspace amounts rank in the opposite order to their own amounts, and an expense created
            // offline that has no workspace amount yet, so its column shows its own amount
            const baseTransaction = transactionsListItems.at(0);
            if (!baseTransaction) {
                throw new Error('Missing transaction fixture');
            }
            const smallConverted: TransactionListItemType = {
                ...baseTransaction,
                transactionID: 'small-converted',
                keyForList: 'small-converted',
                amount: -900,
                modifiedAmount: -900,
                policyConvertedAmount: -100,
            };
            const largeConverted: TransactionListItemType = {
                ...baseTransaction,
                transactionID: 'large-converted',
                keyForList: 'large-converted',
                amount: -100,
                modifiedAmount: -100,
                policyConvertedAmount: -900,
            };
            const createdOffline: TransactionListItemType = {
                ...baseTransaction,
                transactionID: 'created-offline',
                keyForList: 'created-offline',
                amount: -500,
                modifiedAmount: -500,
                policyConvertedAmount: undefined,
            };
            const unorderedTransactions = [largeConverted, createdOffline, smallConverted];

            // When the expenses are sorted by converted amount in both directions
            const ascendingResult = SearchUIUtils.getSortedSections(
                CONST.SEARCH.DATA_TYPES.EXPENSE,
                [...unorderedTransactions],
                localeCompare,
                translateLocal,
                CONST.SEARCH.TABLE_COLUMNS.CONVERTED_AMOUNT,
                CONST.SEARCH.SORT_ORDER.ASC,
            );
            const descendingResult = SearchUIUtils.getSortedSections(
                CONST.SEARCH.DATA_TYPES.EXPENSE,
                [...unorderedTransactions],
                localeCompare,
                translateLocal,
                CONST.SEARCH.TABLE_COLUMNS.CONVERTED_AMOUNT,
                CONST.SEARCH.SORT_ORDER.DESC,
            );

            // Then they are ordered by the workspace amount, falling back to the expense's own amount when it has none
            expect(ascendingResult.map((item) => ('transactionID' in item ? item.transactionID : undefined))).toEqual(['small-converted', 'created-offline', 'large-converted']);
            expect(descendingResult.map((item) => ('transactionID' in item ? item.transactionID : undefined))).toEqual(['large-converted', 'created-offline', 'small-converted']);
        });

        it('should sort expenses by Transaction ID as whole numbers without losing digits', () => {
            // Given transaction IDs of different lengths, where text order differs from number order, and two IDs that a
            // double can't tell apart because they differ past its 15 to 17 significant digits
            const shortestID = '999999999999999999';
            const middleID = '1234567890123456789';
            const largeID = '4611686018427387904';
            const largestID = '4611686018427387905';
            const baseTransaction = transactionsListItems.at(0);
            if (!baseTransaction) {
                throw new Error('Missing transaction fixture');
            }
            const unorderedTransactions: TransactionListItemType[] = [largeID, shortestID, largestID, middleID].map((id) => ({
                ...baseTransaction,
                transactionID: id,
                keyForList: id,
            }));

            // When the expenses are sorted by Transaction ID in both directions
            const ascendingResult = SearchUIUtils.getSortedSections(
                CONST.SEARCH.DATA_TYPES.EXPENSE,
                [...unorderedTransactions],
                localeCompare,
                translateLocal,
                CONST.SEARCH.TABLE_COLUMNS.TRANSACTION_ID,
                CONST.SEARCH.SORT_ORDER.ASC,
            );
            const descendingResult = SearchUIUtils.getSortedSections(
                CONST.SEARCH.DATA_TYPES.EXPENSE,
                [...unorderedTransactions],
                localeCompare,
                translateLocal,
                CONST.SEARCH.TABLE_COLUMNS.TRANSACTION_ID,
                CONST.SEARCH.SORT_ORDER.DESC,
            );

            // Then they follow the IDs' number order, so the backend's order and the local order agree
            expect(ascendingResult.map((item) => ('transactionID' in item ? item.transactionID : undefined))).toEqual([shortestID, middleID, largeID, largestID]);
            expect(descendingResult.map((item) => ('transactionID' in item ? item.transactionID : undefined))).toEqual([largestID, largeID, middleID, shortestID]);
        });

        it('should keep the row order unchanged when sorting a column that is empty for every row (asc and desc are no-ops)', () => {
            // Regression test for https://github.com/Expensify/App/issues/94893: sorting an all-empty column must be a no-op —
            // the order stays the same and is identical for both directions. `created` is intentionally unsorted so that the
            // previous created-based tie breaker would have reordered the rows and produced different asc/desc results.
            const baseTransaction = transactionsListItems.at(0);
            if (!baseTransaction) {
                throw new Error('Missing base transaction fixture');
            }
            const emptyPostedTransactions: TransactionListItemType[] = [
                {...baseTransaction, transactionID: 'empty-posted-c', keyForList: 'empty-posted-c', created: '2024-03-03', posted: ''},
                {...baseTransaction, transactionID: 'empty-posted-a', keyForList: 'empty-posted-a', created: '2024-01-01', posted: ''},
                {...baseTransaction, transactionID: 'empty-posted-b', keyForList: 'empty-posted-b', created: '2024-02-02', posted: ''},
            ];
            const inputOrder = emptyPostedTransactions.map((item) => item.transactionID);

            const ascendingResult = SearchUIUtils.getSortedSections(
                CONST.SEARCH.DATA_TYPES.EXPENSE,
                [...emptyPostedTransactions],
                localeCompare,
                translateLocal,
                CONST.SEARCH.TABLE_COLUMNS.POSTED,
                CONST.SEARCH.SORT_ORDER.ASC,
                undefined,
            );
            const descendingResult = SearchUIUtils.getSortedSections(
                CONST.SEARCH.DATA_TYPES.EXPENSE,
                [...emptyPostedTransactions],
                localeCompare,
                translateLocal,
                CONST.SEARCH.TABLE_COLUMNS.POSTED,
                CONST.SEARCH.SORT_ORDER.DESC,
                undefined,
            );

            expect(ascendingResult.map((item) => ('transactionID' in item ? item.transactionID : undefined))).toEqual(inputOrder);
            expect(descendingResult.map((item) => ('transactionID' in item ? item.transactionID : undefined))).toEqual(inputOrder);
        });

        it.each([
            {columnName: 'Reimbursable', sortBy: CONST.SEARCH.TABLE_COLUMNS.REIMBURSABLE, boolOverride: {reimbursable: true}},
            {columnName: 'Billable', sortBy: CONST.SEARCH.TABLE_COLUMNS.BILLABLE, boolOverride: {billable: true}},
            {columnName: 'Held', sortBy: CONST.SEARCH.TABLE_COLUMNS.HELD, boolOverride: {comment: {hold: '123'}}},
        ])('should still tie-break tied $columnName rows by inserted honoring sortOrder', ({sortBy, boolOverride}) => {
            // Guards against this fix over-reaching: boolean columns resolve to a non-empty "yes"/"no" value, so every row
            // ties on the primary comparison but is NOT empty — the inserted/transactionID tie breaker must still run and
            // still honor sortOrder. `inserted` is intentionally unsorted in the input.
            const baseTransaction = transactionsListItems.at(0);
            if (!baseTransaction) {
                throw new Error('Missing base transaction fixture');
            }
            const tiedTransactions: TransactionListItemType[] = [
                {...baseTransaction, ...boolOverride, transactionID: 'bool-mar', keyForList: 'bool-mar', inserted: '2024-03-03'},
                {...baseTransaction, ...boolOverride, transactionID: 'bool-jan', keyForList: 'bool-jan', inserted: '2024-01-01'},
                {...baseTransaction, ...boolOverride, transactionID: 'bool-feb', keyForList: 'bool-feb', inserted: '2024-02-02'},
            ];

            const ascendingResult = SearchUIUtils.getSortedSections(
                CONST.SEARCH.DATA_TYPES.EXPENSE,
                [...tiedTransactions],
                localeCompare,
                translateLocal,
                sortBy,
                CONST.SEARCH.SORT_ORDER.ASC,
                undefined,
            );
            const descendingResult = SearchUIUtils.getSortedSections(
                CONST.SEARCH.DATA_TYPES.EXPENSE,
                [...tiedTransactions],
                localeCompare,
                translateLocal,
                sortBy,
                CONST.SEARCH.SORT_ORDER.DESC,
                undefined,
            );

            expect(ascendingResult.map((item) => ('transactionID' in item ? item.transactionID : undefined))).toEqual(['bool-jan', 'bool-feb', 'bool-mar']);
            expect(descendingResult.map((item) => ('transactionID' in item ? item.transactionID : undefined))).toEqual(['bool-mar', 'bool-feb', 'bool-jan']);
        });

        it('should sort the held column by whether the expense is on hold, with expenses not on hold first when ascending', () => {
            // Given one expense on hold, one that was unheld (its hold is an empty string), and one that was never held
            const baseTransaction = transactionsListItems.at(0);
            if (!baseTransaction) {
                throw new Error('Missing base transaction fixture');
            }
            const transactions: TransactionListItemType[] = [
                {...baseTransaction, transactionID: 'held', keyForList: 'held', inserted: '2024-01-01', comment: {hold: '123'}},
                {...baseTransaction, transactionID: 'unheld', keyForList: 'unheld', inserted: '2024-02-02', comment: {hold: ''}},
                {...baseTransaction, transactionID: 'never-held', keyForList: 'never-held', inserted: '2024-03-03', comment: {}},
            ];

            // When the expenses are sorted by the held column in both directions
            const ascendingResult = SearchUIUtils.getSortedSections(
                CONST.SEARCH.DATA_TYPES.EXPENSE,
                [...transactions],
                localeCompare,
                translateLocal,
                CONST.SEARCH.TABLE_COLUMNS.HELD,
                CONST.SEARCH.SORT_ORDER.ASC,
                undefined,
            );
            const descendingResult = SearchUIUtils.getSortedSections(
                CONST.SEARCH.DATA_TYPES.EXPENSE,
                [...transactions],
                localeCompare,
                translateLocal,
                CONST.SEARCH.TABLE_COLUMNS.HELD,
                CONST.SEARCH.SORT_ORDER.DESC,
                undefined,
            );

            // Then the expense on hold comes last ascending and first descending, and the unheld expense counts as not held
            expect(ascendingResult.map((item) => ('transactionID' in item ? item.transactionID : undefined))).toEqual(['unheld', 'never-held', 'held']);
            expect(descendingResult.map((item) => ('transactionID' in item ? item.transactionID : undefined))).toEqual(['held', 'never-held', 'unheld']);
        });

        it('should sort the vendor column by the vendor name the column shows, with expenses without a vendor first when ascending', () => {
            // Given a workspace whose synced vendor list renamed "Zeta" to "Acme", and expenses holding that vendor, a vendor no longer synced, and no vendor
            const baseTransaction = transactionsListItems.at(0);
            if (!baseTransaction) {
                throw new Error('Missing base transaction fixture');
            }
            const policyWithVendors = createMock<OnyxTypes.Policy>({
                ...baseTransaction.policy,
                connections: {[CONST.POLICY.CONNECTIONS.NAME.QBO]: {data: {vendors: [{id: 'v-1', name: 'Acme', currency: 'USD', email: ''}]}}},
            });
            const transactions: TransactionListItemType[] = [
                {
                    ...baseTransaction,
                    policy: policyWithVendors,
                    transactionID: 'unsynced',
                    keyForList: 'unsynced',
                    comment: {vendor: {externalID: 'gone', name: 'Midway', wasManuallySet: true}},
                },
                {...baseTransaction, policy: policyWithVendors, transactionID: 'renamed', keyForList: 'renamed', comment: {vendor: {externalID: 'v-1', name: 'Zeta', wasManuallySet: true}}},
                {...baseTransaction, policy: policyWithVendors, transactionID: 'no-vendor', keyForList: 'no-vendor', comment: {}},
            ];

            // When the expenses are sorted by the vendor column in both directions
            const ascendingResult = SearchUIUtils.getSortedSections(
                CONST.SEARCH.DATA_TYPES.EXPENSE,
                [...transactions],
                localeCompare,
                translateLocal,
                CONST.SEARCH.TABLE_COLUMNS.VENDOR,
                CONST.SEARCH.SORT_ORDER.ASC,
                undefined,
            );
            const descendingResult = SearchUIUtils.getSortedSections(
                CONST.SEARCH.DATA_TYPES.EXPENSE,
                [...transactions],
                localeCompare,
                translateLocal,
                CONST.SEARCH.TABLE_COLUMNS.VENDOR,
                CONST.SEARCH.SORT_ORDER.DESC,
                undefined,
            );

            // Then the renamed vendor sorts by its synced name "Acme", the unsynced one by its stored name, and the expense without a vendor comes first ascending
            expect(ascendingResult.map((item) => ('transactionID' in item ? item.transactionID : undefined))).toEqual(['no-vendor', 'renamed', 'unsynced']);
            expect(descendingResult.map((item) => ('transactionID' in item ? item.transactionID : undefined))).toEqual(['unsynced', 'renamed', 'no-vendor']);
        });

        it('should sort the exported-to column by export name, with never exported rows first when ascending', () => {
            // The backend sorts this column by the name of the export, so the local sort has to do the same instead of
            // only sorting on whether the report was exported. Rows that were never exported have no name, so they end
            // up at the top when ascending and at the bottom when descending.
            const baseTransaction = transactionsListItems.at(0);
            if (!baseTransaction) {
                throw new Error('Missing base transaction fixture');
            }
            const exportedTransactions: TransactionListItemType[] = [
                {...baseTransaction, transactionID: 'exported-xero', keyForList: 'exported-xero', exported: '2024-03-03', exportedTo: CONST.EXPORT_LABELS.XERO},
                {...baseTransaction, transactionID: 'not-exported', keyForList: 'not-exported', exported: '', exportedTo: ''},
                {...baseTransaction, transactionID: 'exported-netsuite', keyForList: 'exported-netsuite', exported: '2024-01-01', exportedTo: CONST.EXPORT_LABELS.NETSUITE},
                {
                    ...baseTransaction,
                    transactionID: 'exported-csv',
                    keyForList: 'exported-csv',
                    exported: '2024-02-02',
                    exportedTo: CONST.REPORT.EXPORT_OPTION_LABELS.DEFAULT_CSV,
                },
            ];

            const ascendingResult = SearchUIUtils.getSortedSections(
                CONST.SEARCH.DATA_TYPES.EXPENSE,
                [...exportedTransactions],
                localeCompare,
                translateLocal,
                CONST.SEARCH.TABLE_COLUMNS.EXPORTED_TO,
                CONST.SEARCH.SORT_ORDER.ASC,
                undefined,
            );
            const descendingResult = SearchUIUtils.getSortedSections(
                CONST.SEARCH.DATA_TYPES.EXPENSE,
                [...exportedTransactions],
                localeCompare,
                translateLocal,
                CONST.SEARCH.TABLE_COLUMNS.EXPORTED_TO,
                CONST.SEARCH.SORT_ORDER.DESC,
                undefined,
            );

            expect(ascendingResult.map((item) => ('transactionID' in item ? item.transactionID : undefined))).toEqual(['not-exported', 'exported-csv', 'exported-netsuite', 'exported-xero']);
            expect(descendingResult.map((item) => ('transactionID' in item ? item.transactionID : undefined))).toEqual([
                'exported-xero',
                'exported-netsuite',
                'exported-csv',
                'not-exported',
            ]);
        });

        it('should sort the violations column by its labels, with expenses without violations first when ascending', () => {
            // Given expenses whose violation labels are already joined alphabetically, as the Violations cell lists them, and one
            // expense without violations
            const baseTransaction = transactionsListItems.at(0);
            if (!baseTransaction) {
                throw new Error('Missing base transaction fixture');
            }
            const transactions: TransactionListItemType[] = [
                {...baseTransaction, transactionID: 'missing-category', keyForList: 'missing-category', formattedViolations: translateLocal('violations.shortName.missingCategory')},
                {...baseTransaction, transactionID: 'no-violations', keyForList: 'no-violations', formattedViolations: undefined},
                {
                    ...baseTransaction,
                    transactionID: 'card-match-and-tag',
                    keyForList: 'card-match-and-tag',
                    formattedViolations: `${translateLocal('violations.shortName.rter')}, ${translateLocal('violations.shortName.missingTag')}`,
                },
                {...baseTransaction, transactionID: 'description', keyForList: 'description', formattedViolations: translateLocal('violations.shortName.missingComment')},
            ];

            // When the expenses are sorted by the Violations column in both directions
            const ascendingResult = SearchUIUtils.getSortedSections(
                CONST.SEARCH.DATA_TYPES.EXPENSE,
                [...transactions],
                localeCompare,
                translateLocal,
                CONST.SEARCH.TABLE_COLUMNS.VIOLATIONS,
                CONST.SEARCH.SORT_ORDER.ASC,
                undefined,
            );
            const descendingResult = SearchUIUtils.getSortedSections(
                CONST.SEARCH.DATA_TYPES.EXPENSE,
                [...transactions],
                localeCompare,
                translateLocal,
                CONST.SEARCH.TABLE_COLUMNS.VIOLATIONS,
                CONST.SEARCH.SORT_ORDER.DESC,
                undefined,
            );

            // Then the rows follow the labels the column shows, not the raw violation names, and the expense without
            // violations comes first ascending and last descending, as the backend orders it
            expect(ascendingResult.map((item) => ('transactionID' in item ? item.transactionID : undefined))).toEqual([
                'no-violations',
                'card-match-and-tag',
                'description',
                'missing-category',
            ]);
            expect(descendingResult.map((item) => ('transactionID' in item ? item.transactionID : undefined))).toEqual([
                'missing-category',
                'description',
                'card-match-and-tag',
                'no-violations',
            ]);
        });

        it('should sort expenses by the Rejected column, ranking expenses without the field as not rejected', () => {
            // Given a rejected expense, a never rejected one, and one returned without the field, with `inserted` set so
            // the tie breaker between the equal rows is predictable
            const baseTransaction = transactionsListItems.at(0);
            if (!baseTransaction) {
                throw new Error('Missing base transaction fixture');
            }
            const transactions: TransactionListItemType[] = [
                {...baseTransaction, transactionID: 'rejected', keyForList: 'rejected', inserted: '2024-01-01', declined: true},
                {...baseTransaction, transactionID: 'not-rejected', keyForList: 'not-rejected', inserted: '2024-02-02', declined: false},
                {...baseTransaction, transactionID: 'no-field', keyForList: 'no-field', inserted: '2024-03-03'},
            ];

            // When the expenses are sorted by Rejected in each direction
            const sortTransactions = (sortOrder: SortOrder) =>
                SearchUIUtils.getSortedSections(
                    CONST.SEARCH.DATA_TYPES.EXPENSE,
                    [...transactions],
                    localeCompare,
                    translateLocal,
                    CONST.SEARCH.TABLE_COLUMNS.DECLINED,
                    sortOrder,
                    undefined,
                ).map((item) => ('transactionID' in item ? item.transactionID : undefined));

            // Then the expense without the field ranks with the not rejected one, the way its cell shows "No", so the local
            // sort agrees with the backend's 'yes'/'no' ranking
            expect(sortTransactions(CONST.SEARCH.SORT_ORDER.ASC)).toEqual(['not-rejected', 'no-field', 'rejected']);
            expect(sortTransactions(CONST.SEARCH.SORT_ORDER.DESC)).toEqual(['rejected', 'no-field', 'not-rejected']);
        });

        it('should sort expense reports by the Rejected column, ranking reports without the field as not rejected', () => {
            // Given a rejected expense report, a never rejected one, and one returned without the field
            const createReport = (keyForList: string, declined?: boolean) =>
                createMock<TransactionReportGroupListItemType>({
                    groupedBy: 'expense-report',
                    keyForList,
                    reportID: keyForList,
                    created: '2025-08-12 17:11:22',
                    currency: 'USD',
                    transactions: [],
                    ...(declined === undefined ? {} : {declined}),
                });
            const reports = [createReport('report_rejected', true), createReport('report_not_rejected', false), createReport('report_no_field')];

            // When the reports are sorted by Rejected in each direction
            const sortReports = (sortOrder: SortOrder) =>
                SearchUIUtils.getSortedSections(CONST.SEARCH.DATA_TYPES.EXPENSE_REPORT, [...reports], localeCompare, translateLocal, CONST.SEARCH.TABLE_COLUMNS.DECLINED, sortOrder).map(
                    (report) => report.keyForList,
                );

            // Then the report without the field ranks with the not rejected one, the way its cell shows "No", and equal
            // reports keep the order the backend returned them in
            expect(sortReports(CONST.SEARCH.SORT_ORDER.ASC)).toStrictEqual(['report_not_rejected', 'report_no_field', 'report_rejected']);
            expect(sortReports(CONST.SEARCH.SORT_ORDER.DESC)).toStrictEqual(['report_rejected', 'report_not_rejected', 'report_no_field']);
        });

        it('should sort expense reports by the Approval change column, ranking reports with no approval changes first', () => {
            // Given reports with one or more approval changes, and one with none
            const createReport = (keyForList: string, approvalChange: TransactionReportGroupListItemType['approvalChange']) =>
                createMock<TransactionReportGroupListItemType>({
                    groupedBy: 'expense-report',
                    keyForList,
                    reportID: keyForList,
                    created: '2025-08-12 17:11:22',
                    currency: 'USD',
                    transactions: [],
                    approvalChange,
                });
            const reports = [
                createReport('report_reassign', [CONST.SEARCH.APPROVAL_CHANGE.REASSIGN]),
                createReport('report_add_bypass', [CONST.SEARCH.APPROVAL_CHANGE.ADD, CONST.SEARCH.APPROVAL_CHANGE.BYPASS]),
                createReport('report_none', null),
                createReport('report_bypass_reassign', [CONST.SEARCH.APPROVAL_CHANGE.BYPASS, CONST.SEARCH.APPROVAL_CHANGE.REASSIGN]),
                createReport('report_add', [CONST.SEARCH.APPROVAL_CHANGE.ADD]),
            ];

            // When the reports are sorted by Approval change in each direction
            const sortReports = (sortOrder: SortOrder) =>
                SearchUIUtils.getSortedSections(
                    CONST.SEARCH.DATA_TYPES.EXPENSE_REPORT,
                    [...reports],
                    localeCompare,
                    translateLocal,
                    CONST.SEARCH.TABLE_COLUMNS.APPROVAL_CHANGE,
                    sortOrder,
                ).map((report) => report.keyForList);

            // Then they are ranked by the comma-separated values the backend sorts by, with the report that has none first
            expect(sortReports(CONST.SEARCH.SORT_ORDER.ASC)).toStrictEqual(['report_none', 'report_add', 'report_add_bypass', 'report_bypass_reassign', 'report_reassign']);
            expect(sortReports(CONST.SEARCH.SORT_ORDER.DESC)).toStrictEqual(['report_reassign', 'report_bypass_reassign', 'report_add_bypass', 'report_add', 'report_none']);
        });

        it('should return getSortedReportData result when type is expense-report', () => {
            expect(SearchUIUtils.getSortedSections(CONST.SEARCH.DATA_TYPES.EXPENSE_REPORT, transactionReportGroupListItems, localeCompare, translateLocal, 'date', 'asc')).toStrictEqual(
                transactionReportGroupListItems,
            );
        });

        it('should return getSortedReportData result when type is TRIP and groupBy is report', () => {
            expect(SearchUIUtils.getSortedSections(CONST.SEARCH.DATA_TYPES.TRIP, transactionReportGroupListItems, localeCompare, translateLocal, 'date', 'asc')).toStrictEqual(
                transactionReportGroupListItems,
            );
        });

        it('should return getSortedReportData result when type is INVOICE and groupBy is report', () => {
            expect(SearchUIUtils.getSortedSections(CONST.SEARCH.DATA_TYPES.INVOICE, transactionReportGroupListItems, localeCompare, translateLocal, 'date', 'asc')).toStrictEqual(
                transactionReportGroupListItems,
            );
        });

        it('should sort member group data when type is EXPENSE and groupBy is member', () => {
            expect(
                SearchUIUtils.getSortedSections(CONST.SEARCH.DATA_TYPES.EXPENSE, transactionMemberGroupListItems, localeCompare, translateLocal, 'date', 'asc', CONST.SEARCH.GROUP_BY.FROM),
            ).toStrictEqual(transactionMemberGroupListItemsSorted);
        });

        it('should sort flat expense rows by From when they are sorted with the member grouping', () => {
            // Given flat expense rows, which the expense-creation overlay sorts with the search's grouping and sort column
            const rows = createMock<TransactionListItemType[]>([
                {transactionID: 'zed', keyForList: 'zed', formattedFrom: 'Zed'},
                {transactionID: 'amy', keyForList: 'amy', formattedFrom: 'Amy'},
            ]);

            // When they are sorted by the group From column with the member grouping
            const sorted = SearchUIUtils.getSortedSections(
                CONST.SEARCH.DATA_TYPES.EXPENSE,
                [...rows],
                localeCompare,
                translateLocal,
                CONST.SEARCH.TABLE_COLUMNS.GROUP_FROM,
                CONST.SEARCH.SORT_ORDER.ASC,
                CONST.SEARCH.GROUP_BY.FROM,
            );

            // Then they are ordered by their own From value, the one field they share with the member group rows
            expect(sorted.map((row) => row.keyForList)).toStrictEqual(['amy', 'zed']);
        });

        it('should sort card group data when type is EXPENSE and groupBy is card', () => {
            expect(
                SearchUIUtils.getSortedSections(CONST.SEARCH.DATA_TYPES.EXPENSE, transactionCardGroupListItems, localeCompare, translateLocal, 'date', 'asc', CONST.SEARCH.GROUP_BY.CARD),
            ).toStrictEqual(transactionCardGroupListItemsSorted);
        });

        it('should sort withdrawal-id group data when type is EXPENSE and groupBy is withdrawal-id', () => {
            expect(
                SearchUIUtils.getSortedSections(
                    CONST.SEARCH.DATA_TYPES.EXPENSE,
                    transactionWithdrawalIDGroupListItems,
                    localeCompare,
                    translateLocal,
                    'date',
                    'asc',
                    CONST.SEARCH.GROUP_BY.WITHDRAWAL_ID,
                ),
            ).toStrictEqual(transactionWithdrawalIDGroupListItemsSorted);
        });

        it('should sort withdrawal-id groups by each conversion amount, leaving the settlements that did not convert at the empty end', () => {
            const withConversion = (keyForList: string, debitedAmount?: number, creditedAmount?: number): TransactionWithdrawalIDGroupListItemType => ({
                bankName: CONST.BANK_NAMES.CHASE,
                entryID,
                accountNumber,
                debitPosted: '2025-08-12 17:11:22',
                count: 4,
                currency: 'USD',
                total: 40,
                state: 8,
                groupedBy: CONST.SEARCH.GROUP_BY.WITHDRAWAL_ID,
                formattedWithdrawalID: '5',
                transactions: [],
                transactionsQueryJSON: undefined,
                shouldShowYearWithdrawn: true,
                keyForList,
                ...(debitedAmount ? {debitedAmount, debitedCurrency: 'USD'} : {}),
                ...(creditedAmount ? {creditedAmount, creditedCurrency: 'GBP'} : {}),
            });
            const domestic = withConversion('group_domestic');
            const smallConversion = withConversion('group_small', 1694, 1340);
            const largeConversion = withConversion('group_large', 32200, 26886);
            const groups = [smallConversion, domestic, largeConversion];

            const sortGroups = (sortBy: SearchColumnType, sortOrder: SortOrder) =>
                SearchUIUtils.getSortedSections(CONST.SEARCH.DATA_TYPES.EXPENSE, [...groups], localeCompare, translateLocal, sortBy, sortOrder, CONST.SEARCH.GROUP_BY.WITHDRAWAL_ID).map(
                    (group) => group.keyForList,
                );

            expect(sortGroups(CONST.SEARCH.TABLE_COLUMNS.GROUP_AMOUNT_DEBITED, CONST.SEARCH.SORT_ORDER.ASC)).toStrictEqual(['group_domestic', 'group_small', 'group_large']);
            expect(sortGroups(CONST.SEARCH.TABLE_COLUMNS.GROUP_AMOUNT_DEBITED, CONST.SEARCH.SORT_ORDER.DESC)).toStrictEqual(['group_large', 'group_small', 'group_domestic']);
            expect(sortGroups(CONST.SEARCH.TABLE_COLUMNS.GROUP_AMOUNT_REIMBURSED, CONST.SEARCH.SORT_ORDER.ASC)).toStrictEqual(['group_domestic', 'group_small', 'group_large']);
            expect(sortGroups(CONST.SEARCH.TABLE_COLUMNS.GROUP_AMOUNT_REIMBURSED, CONST.SEARCH.SORT_ORDER.DESC)).toStrictEqual(['group_large', 'group_small', 'group_domestic']);
        });

        it('should keep cash back rows out of the settlement states when sorting by withdrawal status', () => {
            const statusGroup = (state: number, isCashBack = false) => ({
                bankName: CONST.BANK_NAMES.CHASE,
                entryID,
                accountNumber,
                debitPosted: '2025-08-12 17:11:22',
                count: isCashBack ? 0 : 4,
                currency: 'USD',
                total: isCashBack ? -2500 : 40,
                state,
                ...(isCashBack ? {isCashBack} : {}),
            });
            // Given two cash back rows carrying state 8, the same state a cleared settlement carries, among settlements in every state
            const data: OnyxTypes.SearchResults['data'] = {
                personalDetailsList: {},
                [`${CONST.SEARCH.GROUP_PREFIX}cashBackA` as const]: statusGroup(8, true),
                [`${CONST.SEARCH.GROUP_PREFIX}cleared8` as const]: statusGroup(8),
                [`${CONST.SEARCH.GROUP_PREFIX}cashBackB` as const]: statusGroup(8, true),
                [`${CONST.SEARCH.GROUP_PREFIX}cleared9` as const]: statusGroup(9),
                [`${CONST.SEARCH.GROUP_PREFIX}failed` as const]: statusGroup(5),
                [`${CONST.SEARCH.GROUP_PREFIX}pending` as const]: statusGroup(1),
            };

            // When the rows are built and sorted by withdrawal status in each direction
            const [sections] = getSectionsByType(
                SearchUIUtils.getSections({
                    dateFnsLocale: undefined,
                    type: CONST.SEARCH.DATA_TYPES.EXPENSE,
                    data,
                    currentAccountID: 2074551,
                    currentUserEmail: '',
                    translate: translateLocal,
                    formatPhoneNumber,
                    bankAccountList: {},
                    groupBy: CONST.SEARCH.GROUP_BY.WITHDRAWAL_ID,
                    conciergeReportID: undefined,
                    convertToDisplayString,
                    reportAttributes: {},
                    approvalRulesByPolicyID: undefined,
                }),
                SearchUIUtils.isTransactionGroupListItemType,
            );

            const sortGroups = (sortOrder: SortOrder) =>
                SearchUIUtils.getSortedSections(
                    CONST.SEARCH.DATA_TYPES.EXPENSE,
                    [...sections],
                    localeCompare,
                    translateLocal,
                    CONST.SEARCH.TABLE_COLUMNS.GROUP_WITHDRAWAL_STATUS,
                    sortOrder,
                    CONST.SEARCH.GROUP_BY.WITHDRAWAL_ID,
                ).map((group) => group.keyForList);

            // Then cash back sorts past every settlement state instead of sitting between the cleared settlements
            expect(sortGroups(CONST.SEARCH.SORT_ORDER.ASC)).toStrictEqual(['group_pending', 'group_failed', 'group_cleared8', 'group_cleared9', 'group_cashBackA', 'group_cashBackB']);
            expect(sortGroups(CONST.SEARCH.SORT_ORDER.DESC)).toStrictEqual(['group_cashBackA', 'group_cashBackB', 'group_cleared9', 'group_cleared8', 'group_failed', 'group_pending']);
        });

        it('should sort expense reports by each conversion amount, leaving the reports that did not convert at the empty end', () => {
            const withConversion = (keyForList: string, debitedAmount?: number, creditedAmount?: number) =>
                createMock<TransactionReportGroupListItemType>({
                    groupedBy: 'expense-report',
                    keyForList,
                    reportID: keyForList,
                    created: '2025-08-12 17:11:22',
                    currency: 'USD',
                    transactions: [],
                    ...(debitedAmount ? {debitedAmount, debitedCurrency: 'GBP'} : {}),
                    ...(creditedAmount ? {creditedAmount, creditedCurrency: 'USD'} : {}),
                });
            const domestic = withConversion('report_domestic');
            const smallConversion = withConversion('report_small', 1694, 2000);
            const largeConversion = withConversion('report_large', 32200, 40000);
            // Debited the most but reimbursed the least, so the two sides rank the reports differently
            const reversedConversion = withConversion('report_reversed', 90000, 100);
            const reports = [smallConversion, domestic, largeConversion, reversedConversion];

            const sortReports = (sortBy: SearchColumnType, sortOrder: SortOrder) =>
                SearchUIUtils.getSortedSections(CONST.SEARCH.DATA_TYPES.EXPENSE_REPORT, [...reports], localeCompare, translateLocal, sortBy, sortOrder).map((report) => report.keyForList);

            expect(sortReports(CONST.SEARCH.TABLE_COLUMNS.AMOUNT_DEBITED, CONST.SEARCH.SORT_ORDER.ASC)).toStrictEqual(['report_domestic', 'report_small', 'report_large', 'report_reversed']);
            expect(sortReports(CONST.SEARCH.TABLE_COLUMNS.AMOUNT_DEBITED, CONST.SEARCH.SORT_ORDER.DESC)).toStrictEqual([
                'report_reversed',
                'report_large',
                'report_small',
                'report_domestic',
            ]);
            expect(sortReports(CONST.SEARCH.TABLE_COLUMNS.AMOUNT_REIMBURSED, CONST.SEARCH.SORT_ORDER.ASC)).toStrictEqual([
                'report_domestic',
                'report_reversed',
                'report_small',
                'report_large',
            ]);
            expect(sortReports(CONST.SEARCH.TABLE_COLUMNS.AMOUNT_REIMBURSED, CONST.SEARCH.SORT_ORDER.DESC)).toStrictEqual([
                'report_large',
                'report_small',
                'report_reversed',
                'report_domestic',
            ]);
        });

        it('should sort expense reports by paid date, leaving the unpaid reports at the empty end', () => {
            // Given two paid reports and one that has no paid date
            const withPaid = (keyForList: string, paid: string) =>
                createMock<TransactionReportGroupListItemType>({
                    groupedBy: 'expense-report',
                    keyForList,
                    reportID: keyForList,
                    created: '2025-08-12 17:11:22',
                    transactions: [],
                    paid,
                });
            const reports = [withPaid('report_paid_later', '2025-09-02 10:00:00'), withPaid('report_unpaid', ''), withPaid('report_paid_earlier', '2025-08-20 10:00:00')];

            // When the reports are sorted by the Paid column in each direction
            const sortReports = (sortOrder: SortOrder) =>
                SearchUIUtils.getSortedSections(CONST.SEARCH.DATA_TYPES.EXPENSE_REPORT, [...reports], localeCompare, translateLocal, CONST.SEARCH.TABLE_COLUMNS.PAID, sortOrder).map(
                    (report) => report.keyForList,
                );

            // Then the paid dates are ordered and the unpaid report groups at one end, the same as a blank Approved date
            expect(sortReports(CONST.SEARCH.SORT_ORDER.ASC)).toStrictEqual(['report_unpaid', 'report_paid_earlier', 'report_paid_later']);
            expect(sortReports(CONST.SEARCH.SORT_ORDER.DESC)).toStrictEqual(['report_paid_later', 'report_paid_earlier', 'report_unpaid']);
        });

        it('should sort expense reports by failed export date, leaving the reports without a failure at the empty end', () => {
            // Given two reports whose last export failed and one whose last export did not fail
            const withExportFailed = (keyForList: string, exportFailed: string) =>
                createMock<TransactionReportGroupListItemType>({
                    groupedBy: 'expense-report',
                    keyForList,
                    reportID: keyForList,
                    created: '2025-08-12 17:11:22',
                    transactions: [],
                    exportFailed,
                });
            const reports = [
                withExportFailed('report_failed_later', '2025-09-02 10:00:00'),
                withExportFailed('report_not_failed', ''),
                withExportFailed('report_failed_earlier', '2025-08-20 10:00:00'),
            ];

            // When the reports are sorted by the Export failed column in each direction
            const sortReports = (sortOrder: SortOrder) =>
                SearchUIUtils.getSortedSections(CONST.SEARCH.DATA_TYPES.EXPENSE_REPORT, [...reports], localeCompare, translateLocal, CONST.SEARCH.TABLE_COLUMNS.EXPORT_FAILED, sortOrder).map(
                    (report) => report.keyForList,
                );

            // Then the failure dates are ordered and the report without a failure groups at one end, the same as the backend sort
            expect(sortReports(CONST.SEARCH.SORT_ORDER.ASC)).toStrictEqual(['report_not_failed', 'report_failed_earlier', 'report_failed_later']);
            expect(sortReports(CONST.SEARCH.SORT_ORDER.DESC)).toStrictEqual(['report_failed_later', 'report_failed_earlier', 'report_not_failed']);
        });

        it('should export the Export failed column under its column label', () => {
            // Given the Export failed column is visible on a report search
            const column = CONST.SEARCH.TABLE_COLUMNS.EXPORT_FAILED;

            // When the Current view CSV picks its columns and labels
            const exportableColumns = getExportableColumns([column]);
            const label = SearchUIUtils.getSearchColumnTranslationKey(column, CONST.SEARCH.DATA_TYPES.EXPENSE_REPORT);

            // Then the CSV includes the column, with the same label as the column header
            expect(exportableColumns).toContain(column);
            expect(label).toBe('search.filters.exportFailed');
        });

        it('should sort expense reports by their lowest withdrawal ID, leaving the reports without a withdrawal at the empty end', () => {
            // Given reports whose comma separated withdrawal IDs start with numbers of different lengths, and one report without a withdrawal
            const withWithdrawals = (keyForList: string, withdrawalIDs?: string) =>
                createMock<TransactionReportGroupListItemType>({
                    groupedBy: 'expense-report',
                    keyForList,
                    reportID: keyForList,
                    created: '2025-08-12 17:11:22',
                    currency: 'USD',
                    transactions: [],
                    ...(withdrawalIDs ? {withdrawalIDs} : {}),
                });
            const reports = [withWithdrawals('report_high', '100,250'), withWithdrawals('report_none'), withWithdrawals('report_low', '99')];

            // When the reports are sorted by Withdrawal ID
            const sortReports = (sortOrder: SortOrder) =>
                SearchUIUtils.getSortedSections(CONST.SEARCH.DATA_TYPES.EXPENSE_REPORT, [...reports], localeCompare, translateLocal, CONST.SEARCH.TABLE_COLUMNS.WITHDRAWAL_ID, sortOrder).map(
                    (report) => report.keyForList,
                );

            // Then they are ranked numerically by their first ID, as the backend ranks them, rather than as text
            expect(sortReports(CONST.SEARCH.SORT_ORDER.ASC)).toStrictEqual(['report_none', 'report_low', 'report_high']);
            expect(sortReports(CONST.SEARCH.SORT_ORDER.DESC)).toStrictEqual(['report_high', 'report_low', 'report_none']);
        });

        it('should sort category group data when type is EXPENSE and groupBy is category', () => {
            expect(
                SearchUIUtils.getSortedSections(
                    CONST.SEARCH.DATA_TYPES.EXPENSE,
                    transactionCategoryGroupListItems,
                    localeCompare,
                    translateLocal,
                    CONST.SEARCH.TABLE_COLUMNS.DATE,
                    CONST.SEARCH.SORT_ORDER.ASC,
                    CONST.SEARCH.GROUP_BY.CATEGORY,
                ),
            ).toStrictEqual(transactionCategoryGroupListItemsSorted);
        });

        it('should sort category data by category name in ascending order', () => {
            const result = getSortedSectionsByType(
                SearchUIUtils.getSortedSections(
                    CONST.SEARCH.DATA_TYPES.EXPENSE,
                    transactionCategoryGroupListItems,
                    localeCompare,
                    translateLocal,
                    CONST.SEARCH.TABLE_COLUMNS.GROUP_CATEGORY,
                    CONST.SEARCH.SORT_ORDER.ASC,
                    CONST.SEARCH.GROUP_BY.CATEGORY,
                ),
                SearchUIUtils.isTransactionCategoryGroupListItemType,
            );

            // "Food & Drink" should come before "Travel" in ascending alphabetical order
            expect(result.at(0)?.category).toBe(categoryName2); // Food & Drink
            expect(result.at(1)?.category).toBe(categoryName1); // Travel
        });

        it('should sort category data by category name in descending order', () => {
            const result = getSortedSectionsByType(
                SearchUIUtils.getSortedSections(
                    CONST.SEARCH.DATA_TYPES.EXPENSE,
                    transactionCategoryGroupListItems,
                    localeCompare,
                    translateLocal,
                    CONST.SEARCH.TABLE_COLUMNS.GROUP_CATEGORY,
                    CONST.SEARCH.SORT_ORDER.DESC,
                    CONST.SEARCH.GROUP_BY.CATEGORY,
                ),
                SearchUIUtils.isTransactionCategoryGroupListItemType,
            );

            // "Travel" should come before "Food & Drink" in descending alphabetical order
            expect(result.at(0)?.category).toBe(categoryName1); // Travel
            expect(result.at(1)?.category).toBe(categoryName2); // Food & Drink
        });

        it('should sort category data by total amount', () => {
            const result = getSortedSectionsByType(
                SearchUIUtils.getSortedSections(
                    CONST.SEARCH.DATA_TYPES.EXPENSE,
                    transactionCategoryGroupListItems,
                    localeCompare,
                    translateLocal,
                    CONST.SEARCH.TABLE_COLUMNS.GROUP_TOTAL,
                    CONST.SEARCH.SORT_ORDER.DESC,
                    CONST.SEARCH.GROUP_BY.CATEGORY,
                ),
                SearchUIUtils.isTransactionCategoryGroupListItemType,
            );

            // Travel (250) should come before Food & Drink (75) when sorted by total descending
            expect(result.at(0)?.total).toBe(250);
            expect(result.at(1)?.total).toBe(75);
        });

        it('should sort category data using non-group column name (parser default sortBy)', () => {
            // The parser sets default sortBy to 'category' (not 'groupCategory') when groupBy is category
            // This test verifies that the sorting works with the parser's default value
            const result = getSortedSectionsByType(
                SearchUIUtils.getSortedSections(
                    CONST.SEARCH.DATA_TYPES.EXPENSE,
                    transactionCategoryGroupListItems,
                    localeCompare,
                    translateLocal,
                    CONST.SEARCH.TABLE_COLUMNS.CATEGORY,
                    CONST.SEARCH.SORT_ORDER.ASC,
                    CONST.SEARCH.GROUP_BY.CATEGORY,
                ),
                SearchUIUtils.isTransactionCategoryGroupListItemType,
            );

            // "Food & Drink" should come before "Travel" in ascending alphabetical order
            expect(result.at(0)?.category).toBe(categoryName2); // Food & Drink
            expect(result.at(1)?.category).toBe(categoryName1); // Travel
        });

        it('should sort category data by expenses count', () => {
            const result = getSortedSectionsByType(
                SearchUIUtils.getSortedSections(
                    CONST.SEARCH.DATA_TYPES.EXPENSE,
                    transactionCategoryGroupListItems,
                    localeCompare,
                    translateLocal,
                    CONST.SEARCH.TABLE_COLUMNS.GROUP_EXPENSES,
                    CONST.SEARCH.SORT_ORDER.DESC,
                    CONST.SEARCH.GROUP_BY.CATEGORY,
                ),
                SearchUIUtils.isTransactionCategoryGroupListItemType,
            );

            // Travel (5 expenses) should come before Food & Drink (3 expenses) when sorted by count descending
            expect(result.at(0)?.count).toBe(5);
            expect(result.at(1)?.count).toBe(3);
        });

        // Merchant sorting tests
        it('should sort merchant group data when type is EXPENSE and groupBy is merchant', () => {
            expect(
                SearchUIUtils.getSortedSections(
                    CONST.SEARCH.DATA_TYPES.EXPENSE,
                    transactionMerchantGroupListItems,
                    localeCompare,
                    translateLocal,
                    CONST.SEARCH.TABLE_COLUMNS.DATE,
                    CONST.SEARCH.SORT_ORDER.ASC,
                    CONST.SEARCH.GROUP_BY.MERCHANT,
                ),
            ).toStrictEqual(transactionMerchantGroupListItemsSorted);
        });

        it('should sort merchant data by merchant name in ascending order', () => {
            const result = getSortedSectionsByType(
                SearchUIUtils.getSortedSections(
                    CONST.SEARCH.DATA_TYPES.EXPENSE,
                    transactionMerchantGroupListItems,
                    localeCompare,
                    translateLocal,
                    CONST.SEARCH.TABLE_COLUMNS.GROUP_MERCHANT,
                    CONST.SEARCH.SORT_ORDER.ASC,
                    CONST.SEARCH.GROUP_BY.MERCHANT,
                ),
                SearchUIUtils.isTransactionMerchantGroupListItemType,
            );

            // "Starbucks" should come before "Whole Foods" in ascending alphabetical order
            expect(result.at(0)?.merchant).toBe(merchantName1); // Starbucks
            expect(result.at(1)?.merchant).toBe(merchantName2); // Whole Foods
        });

        it('should sort merchant data by merchant name in descending order', () => {
            const result = getSortedSectionsByType(
                SearchUIUtils.getSortedSections(
                    CONST.SEARCH.DATA_TYPES.EXPENSE,
                    transactionMerchantGroupListItems,
                    localeCompare,
                    translateLocal,
                    CONST.SEARCH.TABLE_COLUMNS.GROUP_MERCHANT,
                    CONST.SEARCH.SORT_ORDER.DESC,
                    CONST.SEARCH.GROUP_BY.MERCHANT,
                ),
                SearchUIUtils.isTransactionMerchantGroupListItemType,
            );

            // "Whole Foods" should come before "Starbucks" in descending alphabetical order
            expect(result.at(0)?.merchant).toBe(merchantName2); // Whole Foods
            expect(result.at(1)?.merchant).toBe(merchantName1); // Starbucks
        });

        it('should sort merchant data by total amount', () => {
            const result = getSortedSectionsByType(
                SearchUIUtils.getSortedSections(
                    CONST.SEARCH.DATA_TYPES.EXPENSE,
                    transactionMerchantGroupListItems,
                    localeCompare,
                    translateLocal,
                    CONST.SEARCH.TABLE_COLUMNS.GROUP_TOTAL,
                    CONST.SEARCH.SORT_ORDER.DESC,
                    CONST.SEARCH.GROUP_BY.MERCHANT,
                ),
                SearchUIUtils.isTransactionMerchantGroupListItemType,
            );

            // Starbucks (350) should come before Whole Foods (120) when sorted by total descending
            expect(result.at(0)?.total).toBe(350);
            expect(result.at(1)?.total).toBe(120);
        });

        it('should sort merchant data using non-group column name (parser default sortBy)', () => {
            // The parser sets default sortBy to 'merchant' (not 'groupMerchant') when groupBy is merchant
            // This test verifies that the sorting works with the parser's default value
            const result = getSortedSectionsByType(
                SearchUIUtils.getSortedSections(
                    CONST.SEARCH.DATA_TYPES.EXPENSE,
                    transactionMerchantGroupListItems,
                    localeCompare,
                    translateLocal,
                    CONST.SEARCH.TABLE_COLUMNS.MERCHANT,
                    CONST.SEARCH.SORT_ORDER.ASC,
                    CONST.SEARCH.GROUP_BY.MERCHANT,
                ),
                SearchUIUtils.isTransactionMerchantGroupListItemType,
            );

            // "Starbucks" should come before "Whole Foods" in ascending alphabetical order
            expect(result.at(0)?.merchant).toBe(merchantName1); // Starbucks
            expect(result.at(1)?.merchant).toBe(merchantName2); // Whole Foods
        });

        it('should sort merchant data by expenses count', () => {
            const result = getSortedSectionsByType(
                SearchUIUtils.getSortedSections(
                    CONST.SEARCH.DATA_TYPES.EXPENSE,
                    transactionMerchantGroupListItems,
                    localeCompare,
                    translateLocal,
                    CONST.SEARCH.TABLE_COLUMNS.GROUP_EXPENSES,
                    CONST.SEARCH.SORT_ORDER.DESC,
                    CONST.SEARCH.GROUP_BY.MERCHANT,
                ),
                SearchUIUtils.isTransactionMerchantGroupListItemType,
            );

            // Starbucks (7 expenses) should come before Whole Foods (4 expenses) when sorted by count descending
            expect(result.at(0)?.count).toBe(7);
            expect(result.at(1)?.count).toBe(4);
        });

        it('should sort "No merchant" alphabetically like other merchant names', () => {
            // "No merchant" should sort alphabetically, not at the bottom
            const merchantDataWithEmpty: TransactionMerchantGroupListItemType[] = [
                {
                    merchant: '',
                    count: 2,
                    currency: 'USD',
                    total: 50,
                    groupedBy: CONST.SEARCH.GROUP_BY.MERCHANT,
                    formattedMerchant: 'No merchant', // Translated by getMerchantSections
                    transactions: [],
                    transactionsQueryJSON: undefined,
                    keyForList: 'noMerchant',
                },
                {
                    merchant: 'Apple Store',
                    count: 3,
                    currency: 'USD',
                    total: 100,
                    groupedBy: CONST.SEARCH.GROUP_BY.MERCHANT,
                    formattedMerchant: 'Apple Store',
                    transactions: [],
                    transactionsQueryJSON: undefined,
                    keyForList: 'appleStore',
                },
                {
                    merchant: 'Zebra Coffee',
                    count: 1,
                    currency: 'USD',
                    total: 25,
                    groupedBy: CONST.SEARCH.GROUP_BY.MERCHANT,
                    formattedMerchant: 'Zebra Coffee',
                    transactions: [],
                    transactionsQueryJSON: undefined,
                    keyForList: 'zebraCoffee',
                },
            ];

            const result = getSortedSectionsByType(
                SearchUIUtils.getSortedSections(
                    CONST.SEARCH.DATA_TYPES.EXPENSE,
                    merchantDataWithEmpty,
                    localeCompare,
                    translateLocal,
                    CONST.SEARCH.TABLE_COLUMNS.GROUP_MERCHANT,
                    CONST.SEARCH.SORT_ORDER.ASC,
                    CONST.SEARCH.GROUP_BY.MERCHANT,
                ),
                SearchUIUtils.isTransactionMerchantGroupListItemType,
            );

            // Should sort alphabetically: "Apple Store", "No merchant", "Zebra Coffee"
            expect(result.at(0)?.formattedMerchant).toBe('Apple Store');
            expect(result.at(1)?.formattedMerchant).toBe('No merchant');
            expect(result.at(2)?.formattedMerchant).toBe('Zebra Coffee');
        });

        // Tag sorting tests
        it('should sort tag group data when type is EXPENSE and groupBy is tag', () => {
            expect(
                SearchUIUtils.getSortedSections(
                    CONST.SEARCH.DATA_TYPES.EXPENSE,
                    transactionTagGroupListItems,
                    localeCompare,
                    translateLocal,
                    CONST.SEARCH.TABLE_COLUMNS.DATE,
                    CONST.SEARCH.SORT_ORDER.ASC,
                    CONST.SEARCH.GROUP_BY.TAG,
                ),
            ).toStrictEqual(transactionTagGroupListItems);
        });

        it('should sort tag data by tag name in ascending order', () => {
            const result = getSortedSectionsByType(
                SearchUIUtils.getSortedSections(
                    CONST.SEARCH.DATA_TYPES.EXPENSE,
                    transactionTagGroupListItems,
                    localeCompare,
                    translateLocal,
                    CONST.SEARCH.TABLE_COLUMNS.GROUP_TAG,
                    CONST.SEARCH.SORT_ORDER.ASC,
                    CONST.SEARCH.GROUP_BY.TAG,
                ),
                SearchUIUtils.isTransactionTagGroupListItemType,
            );

            // "Project A" should come before "Project B" in ascending alphabetical order
            expect(result.at(0)?.tag).toBe(tagName1);
            expect(result.at(1)?.tag).toBe(tagName2);
        });

        it('should sort tag data by tag name in descending order', () => {
            const result = getSortedSectionsByType(
                SearchUIUtils.getSortedSections(
                    CONST.SEARCH.DATA_TYPES.EXPENSE,
                    transactionTagGroupListItems,
                    localeCompare,
                    translateLocal,
                    CONST.SEARCH.TABLE_COLUMNS.GROUP_TAG,
                    CONST.SEARCH.SORT_ORDER.DESC,
                    CONST.SEARCH.GROUP_BY.TAG,
                ),
                SearchUIUtils.isTransactionTagGroupListItemType,
            );

            // "Project B" should come before "Project A" in descending alphabetical order
            expect(result.at(0)?.tag).toBe(tagName2);
            expect(result.at(1)?.tag).toBe(tagName1);
        });

        it('should sort tag data by total amount', () => {
            const result = getSortedSectionsByType(
                SearchUIUtils.getSortedSections(
                    CONST.SEARCH.DATA_TYPES.EXPENSE,
                    transactionTagGroupListItems,
                    localeCompare,
                    translateLocal,
                    CONST.SEARCH.TABLE_COLUMNS.GROUP_TOTAL,
                    CONST.SEARCH.SORT_ORDER.DESC,
                    CONST.SEARCH.GROUP_BY.TAG,
                ),
                SearchUIUtils.isTransactionTagGroupListItemType,
            );

            // Project A (250) should come before Project B (75) when sorted by total descending
            expect(result.at(0)?.total).toBe(250);
            expect(result.at(1)?.total).toBe(75);
        });

        it('should sort "No tag" alphabetically with other tags (not at the top)', () => {
            // Create raw search results data WITHOUT formattedTag -
            // this is what comes from the backend. getSections will call getTagSections
            // which populates formattedTag with the translated "No tag" text for empty tags.
            const dataWithEmptyTag: OnyxTypes.SearchResults['data'] = {
                personalDetailsList: {},
                [`${CONST.SEARCH.GROUP_PREFIX}123456` as const]: {
                    tag: 'Zulu',
                    count: 2,
                    currency: 'USD',
                    total: 100,
                },
                [`${CONST.SEARCH.GROUP_PREFIX}789012` as const]: {
                    // Empty tag - should become "No tag" in formattedTag
                    tag: '',
                    count: 1,
                    currency: 'USD',
                    total: 50,
                },
                [`${CONST.SEARCH.GROUP_PREFIX}345678` as const]: {
                    tag: 'Alpha',
                    count: 3,
                    currency: 'USD',
                    total: 150,
                },
            };

            // First, call getSections to process raw data through getTagSections.
            // This is where formattedTag gets populated
            const [sections] = getSectionsByType(
                SearchUIUtils.getSections({
                    dateFnsLocale: undefined,
                    type: CONST.SEARCH.DATA_TYPES.EXPENSE,
                    data: dataWithEmptyTag,
                    currentAccountID: 2074551,
                    currentUserEmail: '',
                    translate: translateLocal,
                    formatPhoneNumber,
                    bankAccountList: {},
                    approvalRulesByPolicyID: undefined,
                    groupBy: CONST.SEARCH.GROUP_BY.TAG,
                    conciergeReportID: undefined,
                    convertToDisplayString,
                    reportAttributes: {},
                }),
                SearchUIUtils.isTransactionTagGroupListItemType,
            );

            // Then sort the sections
            const result = getSortedSectionsByType(
                SearchUIUtils.getSortedSections(
                    CONST.SEARCH.DATA_TYPES.EXPENSE,
                    sections,
                    localeCompare,
                    translateLocal,
                    CONST.SEARCH.TABLE_COLUMNS.GROUP_TAG,
                    CONST.SEARCH.SORT_ORDER.ASC,
                    CONST.SEARCH.GROUP_BY.TAG,
                ),
                SearchUIUtils.isTransactionTagGroupListItemType,
            );

            const emptyTagDisplayText = translateLocal('search.noTag');

            // In ascending alphabetical order: Alpha < No tag < Zulu
            // "No tag" should NOT be at the top (that was the bug with empty string sorting)
            expect(result.at(0)?.formattedTag).toBe('Alpha');
            expect(result.at(1)?.formattedTag).toBe(emptyTagDisplayText);
            expect(result.at(2)?.formattedTag).toBe('Zulu');
        });
    });

    describe('formatBadgeText', () => {
        it('should return empty string for 0', () => {
            expect(SearchUIUtils.formatBadgeText(0)).toBe('');
        });

        it('should return count as string for values between 1 and max', () => {
            expect(SearchUIUtils.formatBadgeText(1)).toBe('1');
            expect(SearchUIUtils.formatBadgeText(25)).toBe('25');
            expect(SearchUIUtils.formatBadgeText(50)).toBe('50');
        });

        it('should return max+ for values above max count', () => {
            expect(SearchUIUtils.formatBadgeText(51)).toBe('50+');
            expect(SearchUIUtils.formatBadgeText(100)).toBe('50+');
        });
    });

    describe('getItemBadgeText', () => {
        const reportCounts = {submit: 5, approve: 0, pay: 51, export: 1};

        it('should return formatted badge text for a matching key', () => {
            expect(SearchUIUtils.getItemBadgeText('submit', reportCounts)).toBe('5');
            expect(SearchUIUtils.getItemBadgeText('export', reportCounts)).toBe('1');
        });

        it('should return empty string when count is 0', () => {
            expect(SearchUIUtils.getItemBadgeText('approve', reportCounts)).toBe('');
        });

        it('should return max+ when count exceeds max', () => {
            expect(SearchUIUtils.getItemBadgeText('pay', reportCounts)).toBe('50+');
        });

        it('should return undefined for non-matching key', () => {
            expect(SearchUIUtils.getItemBadgeText('unknown', reportCounts)).toBeUndefined();
        });
    });

    describe('isTodoSearchKey', () => {
        it('should accept only the searches that have a to-do count', () => {
            // Given the to-do searches and searches that have no to-do count
            const todoSearchKeys = [CONST.SEARCH.SEARCH_KEYS.SUBMIT, CONST.SEARCH.SEARCH_KEYS.APPROVE, CONST.SEARCH.SEARCH_KEYS.PAY, CONST.SEARCH.SEARCH_KEYS.EXPORT];
            const otherSearchKeys = [CONST.SEARCH.SEARCH_KEYS.EXPENSES, CONST.SEARCH.SEARCH_KEYS.REPORTS, CONST.SEARCH.SEARCH_KEYS.STATEMENTS];

            // When we check each of them
            // Then only the to-do searches are accepted, since only they can index the live to-do counts
            for (const searchKey of todoSearchKeys) {
                expect(SearchUIUtils.isTodoSearchKey(searchKey)).toBe(true);
            }
            for (const searchKey of otherSearchKeys) {
                expect(SearchUIUtils.isTodoSearchKey(searchKey)).toBe(false);
            }
        });
    });

    describe('Test createTypeMenuItems', () => {
        it('should return the default menu items', () => {
            const menuItems = SearchUIUtils.createTypeMenuSections({
                currentUserEmail: undefined,
                currentUserAccountID: undefined,
                cardFeedsByPolicy: {},
                defaultCardFeed: undefined,
                policies: {},
                savedSearches: {},
                isOffline: false,
                defaultExpensifyCard: undefined,
                draftTransactionIDs: [],
                isTrackIntentUser: false,
                session: undefined,
            }).flatMap((section) => section.menuItems);

            // Then My reports is not listed, since like My expenses it is shown only to a user who both submits and approves, which needs a workspace
            expect(menuItems).toHaveLength(2);
            expect(menuItems.map((item) => item.key)).not.toContain(CONST.SEARCH.SEARCH_KEYS.MY_REPORTS);
            expect(menuItems).toStrictEqual(
                expect.arrayContaining([
                    expect.objectContaining({
                        translationPath: 'search.tabs.expenses',
                        type: CONST.SEARCH.DATA_TYPES.EXPENSE,
                        icon: 'Receipt',
                    }),
                    expect.objectContaining({
                        translationPath: 'search.tabs.reports',
                        type: CONST.SEARCH.DATA_TYPES.EXPENSE_REPORT,
                        icon: 'Document',
                    }),
                ]),
            );
        });

        it('should show todo section with submit, approve, pay, and export items when user has appropriate permissions', () => {
            const mockPolicies = {
                policy1: {
                    id: 'policy1',
                    name: 'Test Policy',
                    owner: adminEmail,
                    outputCurrency: 'USD',
                    role: CONST.POLICY.ROLE.ADMIN,
                    type: CONST.POLICY.TYPE.TEAM,
                    approvalMode: CONST.POLICY.APPROVAL_MODE.ADVANCED,
                    approver: adminEmail,
                    exporter: adminEmail,
                    // The export suggestion needs a connection whose exporter is this user
                    connections: createMock<Connections>({
                        [CONST.POLICY.CONNECTIONS.NAME.QBO]: {
                            lastSync: {isConnected: true, isSuccessful: true, isAuthenticationError: false, source: 'DIRECT'},
                            config: {export: {exporter: adminEmail}},
                        },
                    }),
                    achAccount: {
                        bankAccountID: 1,
                        reimburser: adminEmail,
                        state: CONST.BANK_ACCOUNT.STATE.OPEN,
                        accountNumber: '1234567890',
                        routingNumber: '1234567890',
                        addressName: 'Test Address',
                        bankName: 'Test Bank',
                    },
                    areExpensifyCardsEnabled: true,
                    areCompanyCardsEnabled: true,
                    employeeList: {
                        [adminEmail]: {
                            email: adminEmail,
                            role: CONST.POLICY.ROLE.ADMIN,
                            submitsTo: approverEmail,
                        },
                        [approverEmail]: {
                            email: approverEmail,
                            role: CONST.POLICY.ROLE.USER,
                            submitsTo: adminEmail,
                        },
                    },
                },
            };

            const mockCardFeedsByPolicy: Record<string, CardFeedForDisplay[]> = {
                policy1: [
                    {
                        id: 'card1',
                        feed: 'Expensify Card' as const,
                        fundID: 'fund1',
                        name: 'Test Card Feed',
                    },
                ],
            };

            const mockSavedSearches = {};

            const sections = SearchUIUtils.createTypeMenuSections({
                currentUserEmail: adminEmail,
                currentUserAccountID: adminAccountID,
                cardFeedsByPolicy: mockCardFeedsByPolicy,
                defaultCardFeed: undefined,
                policies: mockPolicies,
                savedSearches: mockSavedSearches,
                isOffline: false,
                defaultExpensifyCard: undefined,
                draftTransactionIDs: [],
                isTrackIntentUser: false,
                session: undefined,
            });

            const todoSectionMenuItems = sections.flatMap((section) => section.menuItems.filter((item) => TODO_SEARCH_KEYS.has(item.key)));
            expect(todoSectionMenuItems.length).toBeGreaterThan(0);

            const menuItemKeys = todoSectionMenuItems.map((item) => item.key);
            expect(menuItemKeys).toContain(CONST.SEARCH.SEARCH_KEYS.SUBMIT);
            expect(menuItemKeys).toContain(CONST.SEARCH.SEARCH_KEYS.APPROVE);
            expect(menuItemKeys).toContain(CONST.SEARCH.SEARCH_KEYS.EXPORT);
        });

        it.each([adminAccountID, adminAccountID + 1])('shows Rejected and Held only for the current user %s while they have matching expenses', (currentAccountID) => {
            // Given a user with no policies, so no policy-based signal affects these suggestions
            const params = {
                currentUserEmail: adminEmail,
                currentUserAccountID: currentAccountID,
                cardFeedsByPolicy: {},
                defaultCardFeed: undefined,
                policies: {},
                savedSearches: {},
                isOffline: false,
                defaultExpensifyCard: undefined,
                draftTransactionIDs: [],
                isTrackIntentUser: false,
                session: undefined,
            };

            // When the user has no rejected or held expense
            const hiddenKeys = SearchUIUtils.createTypeMenuSections(params).flatMap((section) => section.menuItems.map((item) => item.key));

            // Then both suggestions are hidden
            expect(hiddenKeys).not.toContain(CONST.SEARCH.SEARCH_KEYS.REJECTED);
            expect(hiddenKeys).not.toContain(CONST.SEARCH.SEARCH_KEYS.HELD);

            // When the user has a rejected and a held expense
            const sections = SearchUIUtils.createTypeMenuSections({...params, shouldShowRejectedSuggestion: true, shouldShowHeldSuggestion: true});
            const expenseReports = sections.find((section) => section.translationPath === 'search.tabs.expenseReports');
            const rejected = expenseReports?.menuItems.find((item) => item.key === CONST.SEARCH.SEARCH_KEYS.REJECTED);
            const held = expenseReports?.menuItems.find((item) => item.key === CONST.SEARCH.SEARCH_KEYS.HELD);

            // Navigation labels have independent keys so filter-copy changes cannot rename these items
            expect(rejected?.translationPath).toBe('search.tabs.rejected');
            expect(held?.translationPath).toBe('search.tabs.held');

            // Then both parsed queries restrict results to the current user, including after switching accounts
            expect(rejected?.searchQuery).toContain('declinedUnresolved:yes');
            expect(rejected?.searchQueryJSON?.flatFilters).toContainEqual({key: 'declinedUnresolved', filters: [{operator: 'eq', value: 'yes'}]});
            expect(rejected?.searchQuery).toContain(`from:${currentAccountID}`);
            expect(rejected?.searchQueryJSON?.flatFilters).toContainEqual({key: 'from', filters: [{operator: 'eq', value: currentAccountID.toString()}]});
            expect(held?.searchQuery).toContain('held:yes');
            expect(held?.searchQuery).toContain(`from:${currentAccountID}`);
            expect(held?.searchQueryJSON?.flatFilters).toContainEqual({key: 'from', filters: [{operator: 'eq', value: currentAccountID.toString()}]});

            // Then both close the section, after the report to-dos, where users of this menu already look for them
            const keys = expenseReports?.menuItems.map((item) => item.key) ?? [];
            expect(keys.slice(-2)).toEqual([CONST.SEARCH.SEARCH_KEYS.REJECTED, CONST.SEARCH.SEARCH_KEYS.HELD]);
        });

        it('should keep Submit visible without CTA buttons for group workspaces that are not CTA-eligible', () => {
            const sections = SearchUIUtils.createTypeMenuSections({
                currentUserEmail: adminEmail,
                currentUserAccountID: adminAccountID,
                cardFeedsByPolicy: {},
                defaultCardFeed: undefined,
                policies: {
                    policy1: createMock<OnyxTypes.Policy>({
                        id: 'policy1',
                        name: 'Test Policy',
                        owner: adminEmail,
                        outputCurrency: 'USD',
                        role: CONST.POLICY.ROLE.ADMIN,
                        type: CONST.POLICY.TYPE.TEAM,
                        pendingAction: CONST.RED_BRICK_ROAD_PENDING_ACTION.DELETE,
                    }),
                },
                savedSearches: {},
                isOffline: false,
                defaultExpensifyCard: undefined,
                draftTransactionIDs: [],
                isTrackIntentUser: false,
                session: undefined,
            });

            const submitItem = sections.flatMap((section) => section.menuItems).find((item) => item.key === CONST.SEARCH.SEARCH_KEYS.SUBMIT);

            expect(submitItem).toBeDefined();
            expect(submitItem?.emptyState?.buttons).toEqual([]);
        });

        it('passes the session to interceptAnonymousUser from the Submit empty state create expense button', () => {
            // Given a CTA-eligible group workspace and an anonymous session, which decides whether the button sends the user to sign in
            const interceptAnonymousUserSpy = jest.spyOn(require<{default: typeof interceptAnonymousUser}>('@libs/interceptAnonymousUser'), 'default').mockImplementation(() => {});
            const session = {authTokenType: CONST.AUTH_TOKEN_TYPES.ANONYMOUS};
            const sections = SearchUIUtils.createTypeMenuSections({
                currentUserEmail: adminEmail,
                currentUserAccountID: adminAccountID,
                cardFeedsByPolicy: {},
                defaultCardFeed: undefined,
                policies: {
                    policy1: createMock<OnyxTypes.Policy>({
                        id: 'policy1',
                        name: 'Test Policy',
                        owner: adminEmail,
                        outputCurrency: 'USD',
                        role: CONST.POLICY.ROLE.ADMIN,
                        type: CONST.POLICY.TYPE.TEAM,
                    }),
                },
                savedSearches: {},
                isOffline: false,
                defaultExpensifyCard: undefined,
                draftTransactionIDs: [],
                isTrackIntentUser: false,
                session,
            });
            const submitItem = sections.flatMap((section) => section.menuItems).find((item) => item.key === CONST.SEARCH.SEARCH_KEYS.SUBMIT);

            // When the create expense button in the Submit empty state is pressed
            submitItem?.emptyState?.buttons?.at(0)?.buttonAction();

            // Then the passed session is forwarded to interceptAnonymousUser
            expect(interceptAnonymousUserSpy).toHaveBeenCalledWith(expect.any(Function), session);

            interceptAnonymousUserSpy.mockRestore();
        });

        it('should hide submit, approve, pay, export, and top spenders for track intent users without workflows enabled', () => {
            const mockPolicies = {
                policy1: {
                    id: 'policy1',
                    name: 'Test Policy',
                    owner: adminEmail,
                    outputCurrency: 'USD',
                    role: CONST.POLICY.ROLE.ADMIN,
                    type: CONST.POLICY.TYPE.TEAM,
                    approvalMode: CONST.POLICY.APPROVAL_MODE.ADVANCED,
                    approver: adminEmail,
                    exporter: adminEmail,
                    // The export suggestion needs a connection whose exporter is this user
                    connections: createMock<Connections>({
                        [CONST.POLICY.CONNECTIONS.NAME.QBO]: {
                            lastSync: {isConnected: true, isSuccessful: true, isAuthenticationError: false, source: 'DIRECT'},
                            config: {export: {exporter: adminEmail}},
                        },
                    }),
                    areWorkflowsEnabled: false,
                    achAccount: {
                        bankAccountID: 1,
                        reimburser: adminEmail,
                        state: CONST.BANK_ACCOUNT.STATE.OPEN,
                        accountNumber: '1234567890',
                        routingNumber: '1234567890',
                        addressName: 'Test Address',
                        bankName: 'Test Bank',
                    },
                    areExpensifyCardsEnabled: true,
                    areCompanyCardsEnabled: true,
                    employeeList: {
                        [adminEmail]: {
                            email: adminEmail,
                            role: CONST.POLICY.ROLE.ADMIN,
                            submitsTo: approverEmail,
                        },
                        [approverEmail]: {
                            email: approverEmail,
                            role: CONST.POLICY.ROLE.USER,
                            submitsTo: adminEmail,
                        },
                    },
                },
            };

            const mockCardFeedsByPolicy: Record<string, CardFeedForDisplay[]> = {
                policy1: [
                    {
                        id: 'card1',
                        feed: 'Expensify Card' as const,
                        fundID: 'fund1',
                        name: 'Test Card Feed',
                    },
                ],
            };

            const sections = SearchUIUtils.createTypeMenuSections({
                currentUserEmail: adminEmail,
                currentUserAccountID: adminAccountID,
                cardFeedsByPolicy: mockCardFeedsByPolicy,
                defaultCardFeed: undefined,
                policies: mockPolicies,
                savedSearches: {},
                isOffline: false,
                defaultExpensifyCard: undefined,
                draftTransactionIDs: [],
                isTrackIntentUser: true,
                session: undefined,
            });

            const allMenuItemKeys = sections.flatMap((section) => section.menuItems.map((item) => item.key));
            expect(allMenuItemKeys).not.toContain(CONST.SEARCH.SEARCH_KEYS.SUBMIT);
            expect(allMenuItemKeys).not.toContain(CONST.SEARCH.SEARCH_KEYS.APPROVE);
            expect(allMenuItemKeys).not.toContain(CONST.SEARCH.SEARCH_KEYS.PAY);
            expect(allMenuItemKeys).not.toContain(CONST.SEARCH.SEARCH_KEYS.EXPORT);
            expect(allMenuItemKeys).not.toContain(CONST.SEARCH.SEARCH_KEYS.TOP_SPENDERS);
        });

        it('should show submit, approve, pay, and export for track intent users when workflows are enabled', () => {
            const mockPolicies = {
                policy1: {
                    id: 'policy1',
                    name: 'Test Policy',
                    owner: adminEmail,
                    outputCurrency: 'USD',
                    role: CONST.POLICY.ROLE.ADMIN,
                    type: CONST.POLICY.TYPE.TEAM,
                    approvalMode: CONST.POLICY.APPROVAL_MODE.ADVANCED,
                    approver: adminEmail,
                    exporter: adminEmail,
                    // The export suggestion needs a connection whose exporter is this user
                    connections: createMock<Connections>({
                        [CONST.POLICY.CONNECTIONS.NAME.QBO]: {
                            lastSync: {isConnected: true, isSuccessful: true, isAuthenticationError: false, source: 'DIRECT'},
                            config: {export: {exporter: adminEmail}},
                        },
                    }),
                    areWorkflowsEnabled: true,
                    achAccount: {
                        bankAccountID: 1,
                        reimburser: adminEmail,
                        state: CONST.BANK_ACCOUNT.STATE.OPEN,
                        accountNumber: '1234567890',
                        routingNumber: '1234567890',
                        addressName: 'Test Address',
                        bankName: 'Test Bank',
                    },
                    areExpensifyCardsEnabled: true,
                    areCompanyCardsEnabled: true,
                    employeeList: {
                        [adminEmail]: {
                            email: adminEmail,
                            role: CONST.POLICY.ROLE.ADMIN,
                            submitsTo: approverEmail,
                        },
                        [approverEmail]: {
                            email: approverEmail,
                            role: CONST.POLICY.ROLE.USER,
                            submitsTo: adminEmail,
                        },
                    },
                },
            };

            const mockCardFeedsByPolicy: Record<string, CardFeedForDisplay[]> = {
                policy1: [
                    {
                        id: 'card1',
                        feed: 'Expensify Card' as const,
                        fundID: 'fund1',
                        name: 'Test Card Feed',
                    },
                ],
            };

            const sections = SearchUIUtils.createTypeMenuSections({
                currentUserEmail: adminEmail,
                currentUserAccountID: adminAccountID,
                cardFeedsByPolicy: mockCardFeedsByPolicy,
                defaultCardFeed: undefined,
                policies: mockPolicies,
                savedSearches: {},
                isOffline: false,
                defaultExpensifyCard: undefined,
                draftTransactionIDs: [],
                isTrackIntentUser: true,
                session: undefined,
            });

            const allMenuItemKeys = sections.flatMap((section) => section.menuItems.map((item) => item.key));
            expect(allMenuItemKeys).toContain(CONST.SEARCH.SEARCH_KEYS.SUBMIT);
            expect(allMenuItemKeys).toContain(CONST.SEARCH.SEARCH_KEYS.APPROVE);
            expect(allMenuItemKeys).toContain(CONST.SEARCH.SEARCH_KEYS.EXPORT);
        });

        it('should show monthly accrual and reconciliation sections with expected items', () => {
            const mockPolicies = {
                policy1: {
                    id: 'policy1',
                    name: 'Test Policy',
                    owner: adminEmail,
                    outputCurrency: 'USD',
                    role: CONST.POLICY.ROLE.ADMIN,
                    type: CONST.POLICY.TYPE.TEAM,
                    approvalMode: CONST.POLICY.APPROVAL_MODE.ADVANCED,
                    areExpensifyCardsEnabled: true,
                    areCompanyCardsEnabled: true,
                    achAccount: {
                        bankAccountID: 1234,
                        reimburser: adminEmail,
                        state: CONST.BANK_ACCOUNT.STATE.OPEN,
                        accountNumber: '1234567890',
                        routingNumber: '1234567890',
                        addressName: 'Test Address',
                        bankName: 'Test Bank',
                    },
                },
            };

            const mockCardFeedsByPolicy: Record<string, CardFeedForDisplay[]> = {
                policy1: [
                    {
                        id: 'card1',
                        feed: 'Expensify Card' as const,
                        fundID: 'fund1',
                        name: 'Test Card Feed',
                    },
                ],
            };

            const mockSavedSearches = {};

            const sections = SearchUIUtils.createTypeMenuSections({
                currentUserEmail: adminEmail,
                currentUserAccountID: adminAccountID,
                cardFeedsByPolicy: mockCardFeedsByPolicy,
                defaultCardFeed: undefined,
                policies: mockPolicies,
                savedSearches: mockSavedSearches,
                isOffline: false,
                defaultExpensifyCard: undefined,
                draftTransactionIDs: [],
                isTrackIntentUser: false,
                session: undefined,
            });

            const monthlyAccrualSectionMenuItems = sections.flatMap((section) => section.menuItems.filter((item) => SearchUIUtils.MONTHLY_ACCRUAL_SEARCH_KEYS.has(item.key)));
            expect(monthlyAccrualSectionMenuItems.length).toBeGreaterThan(0);

            const monthlyAccrualKeys = monthlyAccrualSectionMenuItems.map((item) => item.key);
            expect(monthlyAccrualKeys).toContain(CONST.SEARCH.SEARCH_KEYS.UNAPPROVED_CASH);
            expect(monthlyAccrualKeys).toContain(CONST.SEARCH.SEARCH_KEYS.UNAPPROVED_CARD);

            const reconciliationSectionMenuItems = sections.flatMap((section) => section.menuItems.filter((item) => SearchUIUtils.RECONCILIATION_SEARCH_KEYS.has(item.key)));
            expect(reconciliationSectionMenuItems.length).toBeGreaterThan(0);

            const reconciliationKeys = reconciliationSectionMenuItems.map((item) => item.key);
            expect(reconciliationKeys).toContain(CONST.SEARCH.SEARCH_KEYS.STATEMENTS);
            expect(reconciliationKeys).toContain(CONST.SEARCH.SEARCH_KEYS.RECONCILIATION);
        });

        it('should show saved section when there are saved searches', () => {
            const mockSavedSearches = {
                search1: {
                    id: 'search1',
                    name: 'My Saved Search',
                    query: 'type:expense',
                    pendingAction: undefined,
                },
                search2: {
                    id: 'search2',
                    name: 'Another Search',
                    query: 'type:report',
                    pendingAction: undefined,
                },
            };

            const sections = SearchUIUtils.createTypeMenuSections({
                currentUserEmail: adminEmail,
                currentUserAccountID: adminAccountID,
                cardFeedsByPolicy: {},
                defaultCardFeed: undefined,
                policies: {},
                savedSearches: mockSavedSearches,
                isOffline: false,
                defaultExpensifyCard: undefined,
                draftTransactionIDs: [],
                isTrackIntentUser: false,
                session: undefined,
            });

            const savedSection = sections.find((section) => section.translationPath === 'search.savedSearchesMenuItemTitle');
            expect(savedSection).toBeDefined();
        });

        it('should not show saved section when there are no saved searches', () => {
            const mockSavedSearches = {};

            const sections = SearchUIUtils.createTypeMenuSections({
                currentUserEmail: adminEmail,
                currentUserAccountID: adminAccountID,
                cardFeedsByPolicy: {},
                defaultCardFeed: undefined,
                policies: {},
                savedSearches: mockSavedSearches,
                isOffline: false,
                defaultExpensifyCard: undefined,
                draftTransactionIDs: [],
                isTrackIntentUser: false,
                session: undefined,
            });

            const savedSection = sections.find((section) => section.translationPath === 'search.savedSearchesMenuItemTitle');
            expect(savedSection).toBeUndefined();
        });

        it('should not show saved section when all saved searches are pending deletion and not offline', () => {
            const mockSavedSearches = {
                search1: {
                    id: 'search1',
                    name: 'Deleted Search',
                    query: 'type:expense',
                    pendingAction: CONST.RED_BRICK_ROAD_PENDING_ACTION.DELETE,
                },
            };

            const sections = SearchUIUtils.createTypeMenuSections({
                currentUserEmail: adminEmail,
                currentUserAccountID: adminAccountID,
                cardFeedsByPolicy: {},
                defaultCardFeed: undefined,
                policies: {},
                savedSearches: mockSavedSearches,
                isOffline: false,
                defaultExpensifyCard: undefined,
                draftTransactionIDs: [],
                isTrackIntentUser: false,
                session: undefined,
            });

            const savedSection = sections.find((section) => section.translationPath === 'search.savedSearchesMenuItemTitle');
            expect(savedSection).toBeUndefined();
        });

        it('should show saved section when searches are pending deletion but user is offline', () => {
            const mockSavedSearches = {
                search1: {
                    id: 'search1',
                    name: 'Deleted Search',
                    query: 'type:expense',
                    pendingAction: CONST.RED_BRICK_ROAD_PENDING_ACTION.DELETE,
                },
            };

            const sections = SearchUIUtils.createTypeMenuSections({
                currentUserEmail: adminEmail,
                currentUserAccountID: adminAccountID,
                cardFeedsByPolicy: {},
                defaultCardFeed: undefined,
                policies: {},
                savedSearches: mockSavedSearches,
                isOffline: true,
                defaultExpensifyCard: undefined,
                draftTransactionIDs: [],
                isTrackIntentUser: false,
                session: undefined,
            });

            const savedSection = sections.find((section) => section.translationPath === 'search.savedSearchesMenuItemTitle');
            expect(savedSection).toBeDefined();
        });

        it('should not show todo section when user has no appropriate permissions', () => {
            const mockPolicies = {
                policy1: {
                    id: 'policy1',
                    name: 'Personal Policy',
                    owner: adminEmail,
                    outputCurrency: 'USD',
                    role: CONST.POLICY.ROLE.USER,
                    type: CONST.POLICY.TYPE.PERSONAL, // personal policy, not team
                    approvalMode: CONST.POLICY.APPROVAL_MODE.OPTIONAL,
                },
            };

            const sections = SearchUIUtils.createTypeMenuSections({
                currentUserEmail: adminEmail,
                currentUserAccountID: adminAccountID,
                cardFeedsByPolicy: {},
                defaultCardFeed: undefined,
                policies: mockPolicies,
                savedSearches: {},
                isOffline: false,
                defaultExpensifyCard: undefined,
                draftTransactionIDs: [],
                isTrackIntentUser: false,
                session: undefined,
            });

            const todoSectionMenuItems = sections.flatMap((section) => section.menuItems.filter((item) => TODO_SEARCH_KEYS.has(item.key)));
            expect(todoSectionMenuItems.length).toBe(0);
        });

        it('should show drafts and insights for a Submit workspace', () => {
            const mockPolicies = {
                policy1: {
                    id: 'policy1',
                    name: 'Submit Workspace',
                    owner: adminEmail,
                    outputCurrency: 'USD',
                    role: CONST.POLICY.ROLE.USER,
                    type: CONST.POLICY.TYPE.SUBMIT,
                    approvalMode: CONST.POLICY.APPROVAL_MODE.ADVANCED,
                    approver: adminEmail,
                    areCategoriesEnabled: true,
                    employeeList: {
                        [adminEmail]: {
                            email: adminEmail,
                            role: CONST.POLICY.ROLE.USER,
                            submitsTo: approverEmail,
                        },
                        [approverEmail]: {
                            email: approverEmail,
                            role: CONST.POLICY.ROLE.USER,
                            submitsTo: adminEmail,
                        },
                    },
                },
            };

            const sections = SearchUIUtils.createTypeMenuSections({
                currentUserEmail: adminEmail,
                currentUserAccountID: adminAccountID,
                cardFeedsByPolicy: {},
                defaultCardFeed: undefined,
                policies: mockPolicies,
                savedSearches: {},
                isOffline: false,
                defaultExpensifyCard: undefined,
                draftTransactionIDs: [],
                isTrackIntentUser: false,
                session: undefined,
            });

            const allMenuItemKeys = sections.flatMap((section) => section.menuItems.map((item) => item.key));

            // Drafts (Submit) should appear for a Submit workspace
            expect(allMenuItemKeys).toContain(CONST.SEARCH.SEARCH_KEYS.SUBMIT);

            // The Insights section and its items should appear for a Submit workspace
            const insightsSection = sections.find((section) => section.translationPath === 'search.tabs.insights');
            expect(insightsSection).toBeDefined();
            const insightsKeys = insightsSection?.menuItems.map((item) => item.key) ?? [];
            expect(insightsKeys).toContain(CONST.SEARCH.SEARCH_KEYS.TOP_MERCHANTS);
            expect(insightsKeys).toContain(CONST.SEARCH.SEARCH_KEYS.TOP_CATEGORIES);
            expect(insightsKeys).toContain(CONST.SEARCH.SEARCH_KEYS.TOP_SPENDERS);
            expect(insightsKeys).toContain(CONST.SEARCH.SEARCH_KEYS.SPEND_OVER_TIME);

            // A Submit approver (policy approver / others submit to them) sees "Needs approval" (#94187)
            expect(allMenuItemKeys).toContain(CONST.SEARCH.SEARCH_KEYS.APPROVE);

            // Submit workspaces still don't have pay/export/statements features
            expect(allMenuItemKeys).not.toContain(CONST.SEARCH.SEARCH_KEYS.PAY);
            expect(allMenuItemKeys).not.toContain(CONST.SEARCH.SEARCH_KEYS.EXPORT);
            expect(allMenuItemKeys).not.toContain(CONST.SEARCH.SEARCH_KEYS.STATEMENTS);
        });

        it('should hide Violations by submitter from Spend menus once the Insights page replaces those entries', () => {
            // Given a Control admin who still gets Violations by submitter from the Spend Insights section
            const mockPolicies = {
                policy1: {
                    id: policyID,
                    name: 'Control Workspace',
                    owner: adminEmail,
                    outputCurrency: 'USD',
                    role: CONST.POLICY.ROLE.ADMIN,
                    type: CONST.POLICY.TYPE.CORPORATE,
                    areRulesEnabled: true,
                    areCategoriesEnabled: true,
                    employeeList: {
                        'employee1@policy.com': {email: 'employee1@policy.com'},
                        'employee2@policy.com': {email: 'employee2@policy.com'},
                    },
                },
            };

            const sections = SearchUIUtils.createTypeMenuSections({
                currentUserEmail: adminEmail,
                currentUserAccountID: adminAccountID,
                cardFeedsByPolicy: {},
                defaultCardFeed: undefined,
                policies: mockPolicies,
                savedSearches: {},
                isOffline: false,
                defaultExpensifyCard: undefined,
                draftTransactionIDs: [],
                isTrackIntentUser: false,
                session: undefined,
            });

            const menuKeysBeforeInsightsPage = sections.flatMap((section) => section.menuItems.map((item) => item.key));
            expect(menuKeysBeforeInsightsPage).toContain(CONST.SEARCH.SEARCH_KEYS.VIOLATIONS_BY_SUBMITTER);

            // When Spend menus hide the entries the Insights page takes over
            const menuSections = SearchUIUtils.omitInsightsPageMenuItems(sections);
            const menuKeys = menuSections.flatMap((section) => section.menuItems.map((item) => item.key));

            // Then Violations by submitter leaves the Spend menu, while the suggested search definition remains
            expect(menuKeys).not.toContain(CONST.SEARCH.SEARCH_KEYS.VIOLATIONS_BY_SUBMITTER);
            expect(menuKeys).toContain(CONST.SEARCH.SEARCH_KEYS.EXPENSES);
            expect(menuSections.find((section) => section.translationPath === 'search.tabs.insights')).toBeUndefined();
            expect(SearchUIUtils.getSuggestedSearches(adminAccountID)[CONST.SEARCH.SEARCH_KEYS.VIOLATIONS_BY_SUBMITTER].key).toBe(CONST.SEARCH.SEARCH_KEYS.VIOLATIONS_BY_SUBMITTER);
        });

        it('should not show Needs approval for a Submit workspace member who is not an approver', () => {
            const mockPolicies = {
                policy1: {
                    id: 'policy1',
                    name: 'Submit Workspace',
                    owner: adminEmail,
                    outputCurrency: 'USD',
                    role: CONST.POLICY.ROLE.USER,
                    type: CONST.POLICY.TYPE.SUBMIT,
                    approvalMode: CONST.POLICY.APPROVAL_MODE.ADVANCED,
                    approver: adminEmail,
                    areCategoriesEnabled: true,
                    employeeList: {
                        [submitterEmail]: {
                            email: submitterEmail,
                            role: CONST.POLICY.ROLE.USER,
                            submitsTo: adminEmail,
                        },
                    },
                },
            };

            const sections = SearchUIUtils.createTypeMenuSections({
                currentUserEmail: submitterEmail,
                currentUserAccountID: adminAccountID,
                cardFeedsByPolicy: {},
                defaultCardFeed: undefined,
                policies: mockPolicies,
                savedSearches: {},
                isOffline: false,
                defaultExpensifyCard: undefined,
                draftTransactionIDs: [],
                isTrackIntentUser: false,
                session: undefined,
            });

            const allMenuItemKeys = sections.flatMap((section) => section.menuItems.map((item) => item.key));

            // A plain Submit submitter (not an approver) still gets Drafts but not "Needs approval"
            expect(allMenuItemKeys).toContain(CONST.SEARCH.SEARCH_KEYS.SUBMIT);
            expect(allMenuItemKeys).not.toContain(CONST.SEARCH.SEARCH_KEYS.APPROVE);
        });

        it('should not show monthly accrual or reconciliation sections when user has no admin permissions or card feeds', () => {
            const mockPolicies = {
                policy1: {
                    id: 'policy1',
                    name: 'Team Policy',
                    owner: adminEmail,
                    outputCurrency: 'USD',
                    role: CONST.POLICY.ROLE.USER, // not admin
                    type: CONST.POLICY.TYPE.TEAM,
                    areCompanyCardsEnabled: false,
                },
            };

            const sections = SearchUIUtils.createTypeMenuSections({
                currentUserEmail: adminEmail,
                currentUserAccountID: adminAccountID,
                cardFeedsByPolicy: {},
                defaultCardFeed: undefined,
                policies: mockPolicies,
                savedSearches: {},
                isOffline: false,
                defaultExpensifyCard: undefined,
                draftTransactionIDs: [],
                isTrackIntentUser: false,
                session: undefined,
            });

            const monthlyAccrualSectionMenuItems = sections.flatMap((section) => section.menuItems.filter((item) => SearchUIUtils.MONTHLY_ACCRUAL_SEARCH_KEYS.has(item.key)));
            const reconciliationSectionMenuItems = sections.flatMap((section) => section.menuItems.filter((item) => SearchUIUtils.RECONCILIATION_SEARCH_KEYS.has(item.key)));
            expect(monthlyAccrualSectionMenuItems.length).toBe(0);
            expect(reconciliationSectionMenuItems.length).toBe(0);
        });

        it('should show reconciliation for ACH-only scenario (payments enabled, active VBBA, reimburser set, areExpensifyCardsEnabled = false)', () => {
            const mockPolicies = {
                policy1: {
                    id: 'policy1',
                    name: 'ACH Only Policy',
                    owner: adminEmail,
                    outputCurrency: 'USD',
                    role: CONST.POLICY.ROLE.ADMIN,
                    type: CONST.POLICY.TYPE.TEAM,
                    approvalMode: CONST.POLICY.APPROVAL_MODE.ADVANCED,
                    areExpensifyCardsEnabled: false,
                    achAccount: {
                        bankAccountID: 1234,
                        reimburser: adminEmail,
                        state: CONST.BANK_ACCOUNT.STATE.OPEN,
                        accountNumber: '1234567890',
                        routingNumber: '1234567890',
                        addressName: 'Test Address',
                        bankName: 'Test Bank',
                    },
                },
            };

            const sections = SearchUIUtils.createTypeMenuSections({
                currentUserEmail: adminEmail,
                currentUserAccountID: adminAccountID,
                cardFeedsByPolicy: {},
                defaultCardFeed: undefined,
                policies: mockPolicies,
                savedSearches: {},
                isOffline: false,
                defaultExpensifyCard: undefined,
                draftTransactionIDs: [],
                isTrackIntentUser: false,
                session: undefined,
            });

            const reconciliationSectionMenuItems = sections.flatMap((section) => section.menuItems.filter((item) => SearchUIUtils.RECONCILIATION_SEARCH_KEYS.has(item.key)));
            expect(reconciliationSectionMenuItems.length).toBeGreaterThan(0);

            const menuItemKeys = reconciliationSectionMenuItems.map((item) => item.key);
            expect(menuItemKeys).toContain(CONST.SEARCH.SEARCH_KEYS.RECONCILIATION);
        });

        it('should show only expensify card in reconciliation for card-only scenario without card feeds', () => {
            const mockPolicies = {
                policy1: {
                    id: 'policy1',
                    name: 'Card Only Policy',
                    owner: adminEmail,
                    outputCurrency: 'USD',
                    role: CONST.POLICY.ROLE.ADMIN,
                    type: CONST.POLICY.TYPE.TEAM,
                    approvalMode: CONST.POLICY.APPROVAL_MODE.ADVANCED,
                    areExpensifyCardsEnabled: true,
                },
            };

            const mockCardFeedsByPolicy: Record<string, CardFeedForDisplay[]> = {};
            const sections = SearchUIUtils.createTypeMenuSections({
                currentUserEmail: adminEmail,
                currentUserAccountID: adminAccountID,
                cardFeedsByPolicy: mockCardFeedsByPolicy,
                defaultCardFeed: undefined,
                policies: mockPolicies,
                savedSearches: {},
                isOffline: false,
                defaultExpensifyCard: undefined,
                draftTransactionIDs: [],
                isTrackIntentUser: false,
                session: undefined,
            });
            const reconciliationSectionMenuItems = sections.flatMap((section) => section.menuItems.filter((item) => SearchUIUtils.RECONCILIATION_SEARCH_KEYS.has(item.key)));
            expect(reconciliationSectionMenuItems.length).toBeGreaterThan(0);

            const menuItemKeys = reconciliationSectionMenuItems.map((item) => item.key);
            expect(menuItemKeys).toContain(CONST.SEARCH.SEARCH_KEYS.RECONCILIATION);
            expect(menuItemKeys).not.toContain(CONST.SEARCH.SEARCH_KEYS.STATEMENTS);
        });

        it('should default reconciliation withdrawal type to Expensify Card when both card and reimbursement are available', () => {
            const mockPolicies = {
                policy1: {
                    id: 'policy1',
                    name: 'Full Policy',
                    owner: adminEmail,
                    outputCurrency: 'USD',
                    role: CONST.POLICY.ROLE.ADMIN,
                    type: CONST.POLICY.TYPE.TEAM,
                    approvalMode: CONST.POLICY.APPROVAL_MODE.ADVANCED,
                    areExpensifyCardsEnabled: true,
                    reimbursementChoice: CONST.POLICY.REIMBURSEMENT_CHOICES.REIMBURSEMENT_YES,
                    achAccount: {
                        bankAccountID: 1234,
                        reimburser: adminEmail,
                        state: CONST.BANK_ACCOUNT.STATE.OPEN,
                        accountNumber: '1234567890',
                        routingNumber: '1234567890',
                        addressName: 'Test Address',
                        bankName: 'Test Bank',
                    },
                },
            };

            const mockCardFeedsByPolicy: Record<string, CardFeedForDisplay[]> = {
                policy1: [
                    {
                        id: 'card1',
                        feed: 'Expensify Card' as const,
                        fundID: 'fund1',
                        name: 'Test Card Feed',
                    },
                ],
            };

            const sections = SearchUIUtils.createTypeMenuSections({
                currentUserEmail: adminEmail,
                currentUserAccountID: adminAccountID,
                cardFeedsByPolicy: mockCardFeedsByPolicy,
                defaultCardFeed: undefined,
                policies: mockPolicies,
                savedSearches: {},
                isOffline: false,
                defaultExpensifyCard: undefined,
                draftTransactionIDs: [],
                isTrackIntentUser: false,
                session: undefined,
            });

            const reconciliationItem = sections.flatMap((section) => section.menuItems).find((item) => item.key === CONST.SEARCH.SEARCH_KEYS.RECONCILIATION);

            expect(reconciliationItem).toBeDefined();
            expect(reconciliationItem?.searchQuery).toContain('withdrawalType:expensify-card');
        });

        it('should default reconciliation withdrawal type to Reimbursement when only ACH is available (no Expensify Card)', () => {
            const mockPolicies = {
                policy1: {
                    id: 'policy1',
                    name: 'ACH Only Policy',
                    owner: adminEmail,
                    outputCurrency: 'USD',
                    role: CONST.POLICY.ROLE.ADMIN,
                    type: CONST.POLICY.TYPE.TEAM,
                    approvalMode: CONST.POLICY.APPROVAL_MODE.ADVANCED,
                    areExpensifyCardsEnabled: false,
                    achAccount: {
                        bankAccountID: 1234,
                        reimburser: adminEmail,
                        state: CONST.BANK_ACCOUNT.STATE.OPEN,
                        accountNumber: '1234567890',
                        routingNumber: '1234567890',
                        addressName: 'Test Address',
                        bankName: 'Test Bank',
                    },
                },
            };

            const sections = SearchUIUtils.createTypeMenuSections({
                currentUserEmail: adminEmail,
                currentUserAccountID: adminAccountID,
                cardFeedsByPolicy: {},
                defaultCardFeed: undefined,
                policies: mockPolicies,
                savedSearches: {},
                isOffline: false,
                defaultExpensifyCard: undefined,
                draftTransactionIDs: [],
                isTrackIntentUser: false,
                session: undefined,
            });

            const reconciliationItem = sections.flatMap((section) => section.menuItems).find((item) => item.key === CONST.SEARCH.SEARCH_KEYS.RECONCILIATION);

            expect(reconciliationItem).toBeDefined();
            expect(reconciliationItem?.searchQuery).toContain('withdrawalType:reimbursement');
        });

        it('should show Cash accruals and Bank reconciliation, but no Card searches, to a Payments Admin', () => {
            // Given a Payments Admin on a workspace with approvals, ACH reimbursement, Expensify Cards, and a card feed
            const paymentsAdminEmail = 'paymentsadmin@policy.com';
            const mockPolicies = {
                policy1: {
                    id: 'policy1',
                    name: 'Payments Admin Policy',
                    owner: adminEmail,
                    outputCurrency: 'USD',
                    role: CONST.POLICY.ROLE.PAYMENTS_ADMIN,
                    type: CONST.POLICY.TYPE.CORPORATE,
                    approvalMode: CONST.POLICY.APPROVAL_MODE.ADVANCED,
                    areExpensifyCardsEnabled: true,
                    reimbursementChoice: CONST.POLICY.REIMBURSEMENT_CHOICES.REIMBURSEMENT_YES,
                    achAccount: {
                        bankAccountID: 1234,
                        reimburser: adminEmail,
                        state: CONST.BANK_ACCOUNT.STATE.OPEN,
                        accountNumber: '1234567890',
                        routingNumber: '1234567890',
                        addressName: 'Test Address',
                        bankName: 'Test Bank',
                    },
                },
            };
            const mockCardFeedsByPolicy: Record<string, CardFeedForDisplay[]> = {
                policy1: [
                    {
                        id: 'card1',
                        feed: 'Expensify Card' as const,
                        fundID: 'fund1',
                        name: 'Test Card Feed',
                    },
                ],
            };

            // When the suggested searches are computed for that Payments Admin
            const {visibility, shouldShowExpensifyCard} = SearchUIUtils.getSuggestedSearchesVisibility(paymentsAdminEmail, mockCardFeedsByPolicy, mockPolicies, undefined);
            const sections = SearchUIUtils.createTypeMenuSections({
                currentUserEmail: paymentsAdminEmail,
                currentUserAccountID: adminAccountID,
                cardFeedsByPolicy: mockCardFeedsByPolicy,
                defaultCardFeed: undefined,
                policies: mockPolicies,
                savedSearches: {},
                isOffline: false,
                defaultExpensifyCard: undefined,
                draftTransactionIDs: [],
                isTrackIntentUser: false,
                session: undefined,
            });
            const reconciliationItem = sections.flatMap((section) => section.menuItems).find((item) => item.key === CONST.SEARCH.SEARCH_KEYS.RECONCILIATION);

            // Then the role gets the reimbursement searches, while Card accruals and Card reconciliation stay limited to Admins and Auditors
            expect(visibility[CONST.SEARCH.SEARCH_KEYS.UNAPPROVED_CASH]).toBe(true);
            expect(visibility[CONST.SEARCH.SEARCH_KEYS.RECONCILIATION]).toBe(true);
            expect(visibility[CONST.SEARCH.SEARCH_KEYS.UNAPPROVED_CARD]).toBe(false);
            expect(shouldShowExpensifyCard).toBe(false);
            expect(reconciliationItem?.searchQuery).toContain('withdrawalType:reimbursement');
        });

        it('should hide Bank reconciliation from a Payments Admin when the workspace has no active business bank account', () => {
            // Given a Payments Admin on a workspace that pays without a verified business bank account
            const paymentsAdminEmail = 'paymentsadmin@policy.com';
            const mockPolicies = {
                policy1: {
                    id: 'policy1',
                    name: 'Payments Admin Policy',
                    owner: adminEmail,
                    outputCurrency: 'USD',
                    role: CONST.POLICY.ROLE.PAYMENTS_ADMIN,
                    type: CONST.POLICY.TYPE.CORPORATE,
                    approvalMode: CONST.POLICY.APPROVAL_MODE.ADVANCED,
                    reimbursementChoice: CONST.POLICY.REIMBURSEMENT_CHOICES.REIMBURSEMENT_MANUAL,
                },
            };

            // When the suggested searches are computed for that Payments Admin
            const {visibility} = SearchUIUtils.getSuggestedSearchesVisibility(paymentsAdminEmail, {}, mockPolicies, undefined);

            // Then Cash accruals still shows, but Bank reconciliation needs a bank account to reconcile against
            expect(visibility[CONST.SEARCH.SEARCH_KEYS.UNAPPROVED_CASH]).toBe(true);
            expect(visibility[CONST.SEARCH.SEARCH_KEYS.RECONCILIATION]).toBe(false);
        });

        it('should show Card accruals, Card statements, and Expensify Card reconciliation, but no Cash accruals, to a Card Admin', () => {
            // Given a Card Admin on a workspace with approvals, ACH reimbursement, Expensify Cards, and a card feed
            const cardAdminEmail = 'cardadmin@policy.com';
            const mockPolicies = {
                policy1: {
                    id: 'policy1',
                    name: 'Card Admin Policy',
                    owner: adminEmail,
                    outputCurrency: 'USD',
                    role: CONST.POLICY.ROLE.CARD_ADMIN,
                    type: CONST.POLICY.TYPE.CORPORATE,
                    approvalMode: CONST.POLICY.APPROVAL_MODE.ADVANCED,
                    areExpensifyCardsEnabled: true,
                    reimbursementChoice: CONST.POLICY.REIMBURSEMENT_CHOICES.REIMBURSEMENT_YES,
                    achAccount: {
                        bankAccountID: 1234,
                        reimburser: adminEmail,
                        state: CONST.BANK_ACCOUNT.STATE.OPEN,
                        accountNumber: '1234567890',
                        routingNumber: '1234567890',
                        addressName: 'Test Address',
                        bankName: 'Test Bank',
                    },
                },
            };
            const mockCardFeedsByPolicy: Record<string, CardFeedForDisplay[]> = {
                policy1: [
                    {
                        id: 'card1',
                        feed: 'Expensify Card' as const,
                        fundID: 'fund1',
                        name: 'Test Card Feed',
                    },
                ],
            };

            // When the suggested searches are computed for that Card Admin
            const {visibility, shouldShowExpensifyCard} = SearchUIUtils.getSuggestedSearchesVisibility(cardAdminEmail, mockCardFeedsByPolicy, mockPolicies, undefined);
            const sections = SearchUIUtils.createTypeMenuSections({
                currentUserEmail: cardAdminEmail,
                currentUserAccountID: adminAccountID,
                cardFeedsByPolicy: mockCardFeedsByPolicy,
                defaultCardFeed: undefined,
                policies: mockPolicies,
                savedSearches: {},
                isOffline: false,
                defaultExpensifyCard: undefined,
                draftTransactionIDs: [],
                isTrackIntentUser: false,
                session: undefined,
            });
            const reconciliationItem = sections.flatMap((section) => section.menuItems).find((item) => item.key === CONST.SEARCH.SEARCH_KEYS.RECONCILIATION);

            // Then the role gets the card searches it manages, with reconciliation opening on the Expensify Card, while
            // Cash accruals stays limited to roles that see reimbursements
            expect(visibility[CONST.SEARCH.SEARCH_KEYS.UNAPPROVED_CARD]).toBe(true);
            expect(visibility[CONST.SEARCH.SEARCH_KEYS.STATEMENTS]).toBe(true);
            expect(visibility[CONST.SEARCH.SEARCH_KEYS.RECONCILIATION]).toBe(true);
            expect(visibility[CONST.SEARCH.SEARCH_KEYS.UNAPPROVED_CASH]).toBe(false);
            expect(shouldShowExpensifyCard).toBe(true);
            expect(reconciliationItem?.searchQuery).toContain('withdrawalType:expensify-card');
        });

        it('should hide Bank reconciliation from a Card Admin when the workspace only has company cards', () => {
            // Given a Card Admin on a workspace with approvals and a company card feed, but no Expensify Cards
            const cardAdminEmail = 'cardadmin@policy.com';
            const mockPolicies = {
                policy1: {
                    id: 'policy1',
                    name: 'Card Admin Policy',
                    owner: adminEmail,
                    outputCurrency: 'USD',
                    role: CONST.POLICY.ROLE.CARD_ADMIN,
                    type: CONST.POLICY.TYPE.CORPORATE,
                    approvalMode: CONST.POLICY.APPROVAL_MODE.ADVANCED,
                    areCompanyCardsEnabled: true,
                    reimbursementChoice: CONST.POLICY.REIMBURSEMENT_CHOICES.REIMBURSEMENT_YES,
                    achAccount: {
                        bankAccountID: 1234,
                        reimburser: adminEmail,
                        state: CONST.BANK_ACCOUNT.STATE.OPEN,
                        accountNumber: '1234567890',
                        routingNumber: '1234567890',
                        addressName: 'Test Address',
                        bankName: 'Test Bank',
                    },
                },
            };
            const mockCardFeedsByPolicy: Record<string, CardFeedForDisplay[]> = {
                policy1: [
                    {
                        id: 'companyCard1',
                        feed: CONST.COMPANY_CARD.FEED_BANK_NAME.VISA,
                        fundID: 'fund1',
                        name: 'Company Card Feed',
                    },
                ],
            };

            // When the suggested searches are computed for that Card Admin
            const {visibility} = SearchUIUtils.getSuggestedSearchesVisibility(cardAdminEmail, mockCardFeedsByPolicy, mockPolicies, undefined);

            // Then the card searches still show, but Bank reconciliation has no Expensify Card withdrawals to show the role
            expect(visibility[CONST.SEARCH.SEARCH_KEYS.UNAPPROVED_CARD]).toBe(true);
            expect(visibility[CONST.SEARCH.SEARCH_KEYS.STATEMENTS]).toBe(true);
            expect(visibility[CONST.SEARCH.SEARCH_KEYS.RECONCILIATION]).toBe(false);
        });

        it('should keep every accounting search for a user who is an Admin on one workspace and a Card Admin on another', () => {
            // Given an Admin of a workspace with ACH reimbursement who is also a Card Admin on a workspace with Expensify Cards
            const mockPolicies = {
                policy1: {
                    id: 'policy1',
                    name: 'Admin Policy',
                    owner: adminEmail,
                    outputCurrency: 'USD',
                    role: CONST.POLICY.ROLE.ADMIN,
                    type: CONST.POLICY.TYPE.CORPORATE,
                    approvalMode: CONST.POLICY.APPROVAL_MODE.ADVANCED,
                    reimbursementChoice: CONST.POLICY.REIMBURSEMENT_CHOICES.REIMBURSEMENT_YES,
                    achAccount: {
                        bankAccountID: 1234,
                        reimburser: adminEmail,
                        state: CONST.BANK_ACCOUNT.STATE.OPEN,
                        accountNumber: '1234567890',
                        routingNumber: '1234567890',
                        addressName: 'Test Address',
                        bankName: 'Test Bank',
                    },
                },
                policy2: {
                    id: 'policy2',
                    name: 'Card Admin Policy',
                    owner: 'owner@policy.com',
                    outputCurrency: 'USD',
                    role: CONST.POLICY.ROLE.CARD_ADMIN,
                    type: CONST.POLICY.TYPE.CORPORATE,
                    approvalMode: CONST.POLICY.APPROVAL_MODE.ADVANCED,
                    areExpensifyCardsEnabled: true,
                },
            };
            const mockCardFeedsByPolicy: Record<string, CardFeedForDisplay[]> = {
                policy2: [
                    {
                        id: 'card1',
                        feed: 'Expensify Card' as const,
                        fundID: 'fund1',
                        name: 'Test Card Feed',
                    },
                ],
            };

            // When the suggested searches are computed for that user
            const {visibility, shouldShowExpensifyCard} = SearchUIUtils.getSuggestedSearchesVisibility(adminEmail, mockCardFeedsByPolicy, mockPolicies, undefined);

            // Then the Card Admin role adds the card searches without hiding the Admin's reimbursement searches
            expect(visibility[CONST.SEARCH.SEARCH_KEYS.UNAPPROVED_CASH]).toBe(true);
            expect(visibility[CONST.SEARCH.SEARCH_KEYS.UNAPPROVED_CARD]).toBe(true);
            expect(visibility[CONST.SEARCH.SEARCH_KEYS.STATEMENTS]).toBe(true);
            expect(visibility[CONST.SEARCH.SEARCH_KEYS.RECONCILIATION]).toBe(true);
            expect(shouldShowExpensifyCard).toBe(true);
        });

        it('should place todo items (submit, approve, pay) inside the Expense reports section', () => {
            const mockPolicies = {
                policy1: {
                    id: 'policy1',
                    name: 'Test Policy',
                    owner: adminEmail,
                    outputCurrency: 'USD',
                    role: CONST.POLICY.ROLE.ADMIN,
                    type: CONST.POLICY.TYPE.TEAM,
                    approvalMode: CONST.POLICY.APPROVAL_MODE.ADVANCED,
                    approver: adminEmail,
                    exporter: adminEmail,
                    // The export suggestion needs a connection whose exporter is this user
                    connections: createMock<Connections>({
                        [CONST.POLICY.CONNECTIONS.NAME.QBO]: {
                            lastSync: {isConnected: true, isSuccessful: true, isAuthenticationError: false, source: 'DIRECT'},
                            config: {export: {exporter: adminEmail}},
                        },
                    }),
                    achAccount: {
                        bankAccountID: 1,
                        reimburser: adminEmail,
                        state: CONST.BANK_ACCOUNT.STATE.OPEN,
                        accountNumber: '1234567890',
                        routingNumber: '1234567890',
                        addressName: 'Test Address',
                        bankName: 'Test Bank',
                    },
                    areExpensifyCardsEnabled: true,
                    areCompanyCardsEnabled: true,
                    employeeList: {
                        [adminEmail]: {
                            email: adminEmail,
                            role: CONST.POLICY.ROLE.ADMIN,
                            submitsTo: approverEmail,
                        },
                        [approverEmail]: {
                            email: approverEmail,
                            role: CONST.POLICY.ROLE.USER,
                            submitsTo: adminEmail,
                        },
                    },
                },
            };

            const mockCardFeedsByPolicy: Record<string, CardFeedForDisplay[]> = {
                policy1: [
                    {
                        id: 'card1',
                        feed: 'Expensify Card' as const,
                        fundID: 'fund1',
                        name: 'Test Card Feed',
                    },
                ],
            };

            const sections = SearchUIUtils.createTypeMenuSections({
                currentUserEmail: adminEmail,
                currentUserAccountID: adminAccountID,
                cardFeedsByPolicy: mockCardFeedsByPolicy,
                defaultCardFeed: undefined,
                policies: mockPolicies,
                savedSearches: {},
                isOffline: false,
                defaultExpensifyCard: undefined,
                draftTransactionIDs: [],
                isTrackIntentUser: false,
                session: undefined,
            });

            const expenseReportsSection = sections.find((section) => section.translationPath === 'search.tabs.expenseReports');
            expect(expenseReportsSection).toBeDefined();

            const sectionKeys = expenseReportsSection?.menuItems.map((item) => item.key) ?? [];
            expect(sectionKeys).toContain(CONST.SEARCH.SEARCH_KEYS.REPORTS);
            expect(sectionKeys).toContain(CONST.SEARCH.SEARCH_KEYS.EXPENSES);
            expect(sectionKeys).toContain(CONST.SEARCH.SEARCH_KEYS.SUBMIT);
            expect(sectionKeys).toContain(CONST.SEARCH.SEARCH_KEYS.APPROVE);
        });

        it('should group export, accruals, statements, and reconciliation under Accounting section', () => {
            const mockPolicies = {
                policy1: {
                    id: 'policy1',
                    name: 'Test Policy',
                    owner: adminEmail,
                    outputCurrency: 'USD',
                    role: CONST.POLICY.ROLE.ADMIN,
                    type: CONST.POLICY.TYPE.TEAM,
                    approvalMode: CONST.POLICY.APPROVAL_MODE.ADVANCED,
                    approver: adminEmail,
                    exporter: adminEmail,
                    // The export suggestion needs a connection whose exporter is this user
                    connections: createMock<Connections>({
                        [CONST.POLICY.CONNECTIONS.NAME.QBO]: {
                            lastSync: {isConnected: true, isSuccessful: true, isAuthenticationError: false, source: 'DIRECT'},
                            config: {export: {exporter: adminEmail}},
                        },
                    }),
                    areExpensifyCardsEnabled: true,
                    areCompanyCardsEnabled: true,
                    achAccount: {
                        bankAccountID: 1234,
                        reimburser: adminEmail,
                        state: CONST.BANK_ACCOUNT.STATE.OPEN,
                        accountNumber: '1234567890',
                        routingNumber: '1234567890',
                        addressName: 'Test Address',
                        bankName: 'Test Bank',
                    },
                    employeeList: {
                        [adminEmail]: {
                            email: adminEmail,
                            role: CONST.POLICY.ROLE.ADMIN,
                            submitsTo: approverEmail,
                        },
                        [approverEmail]: {
                            email: approverEmail,
                            role: CONST.POLICY.ROLE.USER,
                            submitsTo: adminEmail,
                        },
                    },
                },
            };

            const mockCardFeedsByPolicy: Record<string, CardFeedForDisplay[]> = {
                policy1: [
                    {
                        id: 'card1',
                        feed: 'Expensify Card' as const,
                        fundID: 'fund1',
                        name: 'Test Card Feed',
                    },
                ],
            };

            const sections = SearchUIUtils.createTypeMenuSections({
                currentUserEmail: adminEmail,
                currentUserAccountID: adminAccountID,
                cardFeedsByPolicy: mockCardFeedsByPolicy,
                defaultCardFeed: undefined,
                policies: mockPolicies,
                savedSearches: {},
                isOffline: false,
                defaultExpensifyCard: undefined,
                draftTransactionIDs: [],
                isTrackIntentUser: false,
                session: undefined,
            });

            const accountingSection = sections.find((section) => section.translationPath === 'search.tabs.accounting');
            expect(accountingSection).toBeDefined();

            const sectionKeys = accountingSection?.menuItems.map((item) => item.key) ?? [];
            expect(sectionKeys).toContain(CONST.SEARCH.SEARCH_KEYS.EXPORT);
            expect(sectionKeys).toContain(CONST.SEARCH.SEARCH_KEYS.UNAPPROVED_CASH);
            expect(sectionKeys).toContain(CONST.SEARCH.SEARCH_KEYS.UNAPPROVED_CARD);
            expect(sectionKeys).toContain(CONST.SEARCH.SEARCH_KEYS.STATEMENTS);
            expect(sectionKeys).toContain(CONST.SEARCH.SEARCH_KEYS.RECONCILIATION);
            expect(sectionKeys).toContain(CONST.SEARCH.SEARCH_KEYS.MISSING_RECEIPT);
        });

        it('should show submit/approve/pay/export when policy has approvals and payments enabled', () => {
            const mockPolicies = {
                policy1: {
                    id: 'policy1',
                    name: 'Test Policy',
                    owner: adminEmail,
                    outputCurrency: 'USD',
                    role: CONST.POLICY.ROLE.ADMIN,
                    type: CONST.POLICY.TYPE.TEAM,
                    approvalMode: CONST.POLICY.APPROVAL_MODE.ADVANCED,
                    approver: adminEmail,
                    exporter: adminEmail,
                    // The export suggestion needs a connection whose exporter is this user
                    connections: createMock<Connections>({
                        [CONST.POLICY.CONNECTIONS.NAME.QBO]: {
                            lastSync: {isConnected: true, isSuccessful: true, isAuthenticationError: false, source: 'DIRECT'},
                            config: {export: {exporter: adminEmail}},
                        },
                    }),
                    reimbursementChoice: CONST.POLICY.REIMBURSEMENT_CHOICES.REIMBURSEMENT_YES,
                    reimburser: adminEmail,
                    achAccount: {
                        bankAccountID: 1,
                        reimburser: adminEmail,
                        state: CONST.BANK_ACCOUNT.STATE.OPEN,
                        accountNumber: '1234567890',
                        routingNumber: '1234567890',
                        addressName: 'Test Address',
                        bankName: 'Test Bank',
                    },
                    areExpensifyCardsEnabled: true,
                    areCompanyCardsEnabled: true,
                    employeeList: {
                        [adminEmail]: {
                            email: adminEmail,
                            role: CONST.POLICY.ROLE.ADMIN,
                            submitsTo: approverEmail,
                        },
                        [approverEmail]: {
                            email: approverEmail,
                            role: CONST.POLICY.ROLE.USER,
                            submitsTo: adminEmail,
                        },
                    },
                },
            };

            const mockCardFeedsByPolicy: Record<string, CardFeedForDisplay[]> = {
                policy1: [
                    {
                        id: 'card1',
                        feed: 'Expensify Card' as const,
                        fundID: 'fund1',
                        name: 'Test Card Feed',
                    },
                ],
            };

            const sections = SearchUIUtils.createTypeMenuSections({
                currentUserEmail: adminEmail,
                currentUserAccountID: adminAccountID,
                cardFeedsByPolicy: mockCardFeedsByPolicy,
                defaultCardFeed: undefined,
                policies: mockPolicies,
                savedSearches: {},
                isOffline: false,
                defaultExpensifyCard: undefined,
                draftTransactionIDs: [],
                isTrackIntentUser: false,
                session: undefined,
            });

            const allMenuItems = sections.flatMap((section) => section.menuItems);
            const allKeys = allMenuItems.map((item) => item.key);

            expect(allKeys).toContain(CONST.SEARCH.SEARCH_KEYS.SUBMIT);
            expect(allKeys).toContain(CONST.SEARCH.SEARCH_KEYS.APPROVE);
            expect(allKeys).toContain(CONST.SEARCH.SEARCH_KEYS.PAY);
            expect(allKeys).toContain(CONST.SEARCH.SEARCH_KEYS.EXPORT);
        });

        it('should generate correct routes', () => {
            const menuItems = SearchUIUtils.createTypeMenuSections({
                currentUserEmail: undefined,
                currentUserAccountID: undefined,
                cardFeedsByPolicy: {},
                defaultCardFeed: undefined,
                policies: {},
                savedSearches: {},
                isOffline: false,
                defaultExpensifyCard: undefined,
                draftTransactionIDs: [],
                isTrackIntentUser: false,
                session: undefined,
            }).flatMap((section) => section.menuItems);

            const expectedQueries = ['type:expense sortBy:date sortOrder:desc', 'type:expense-report sortBy:date sortOrder:desc', 'type:expense-report from:0'];

            for (const [index, item] of menuItems.entries()) {
                expect(item.searchQuery).toStrictEqual(expectedQueries.at(index));
            }
        });

        it('should hide badge in todo section when todo report count is 0', () => {
            const mockPolicies = {
                policy1: {
                    id: 'policy1',
                    name: 'Test Policy',
                    owner: adminEmail,
                    outputCurrency: 'USD',
                    role: CONST.POLICY.ROLE.ADMIN,
                    type: CONST.POLICY.TYPE.TEAM,
                    approvalMode: CONST.POLICY.APPROVAL_MODE.ADVANCED,
                    approver: adminEmail,
                    exporter: adminEmail,
                    // The export suggestion needs a connection whose exporter is this user
                    connections: createMock<Connections>({
                        [CONST.POLICY.CONNECTIONS.NAME.QBO]: {
                            lastSync: {isConnected: true, isSuccessful: true, isAuthenticationError: false, source: 'DIRECT'},
                            config: {export: {exporter: adminEmail}},
                        },
                    }),
                    reimbursementChoice: CONST.POLICY.REIMBURSEMENT_CHOICES.REIMBURSEMENT_YES,
                    achAccount: {
                        bankAccountID: 1,
                        reimburser: adminEmail,
                        state: CONST.BANK_ACCOUNT.STATE.OPEN,
                        accountNumber: '1234567890',
                        routingNumber: '1234567890',
                        addressName: 'Test Address',
                        bankName: 'Test Bank',
                    },
                    areExpensifyCardsEnabled: true,
                    areCompanyCardsEnabled: true,
                    employeeList: {
                        [adminEmail]: {
                            email: adminEmail,
                            role: CONST.POLICY.ROLE.ADMIN,
                            submitsTo: approverEmail,
                        },
                        [approverEmail]: {
                            email: approverEmail,
                            role: CONST.POLICY.ROLE.USER,
                            submitsTo: adminEmail,
                        },
                    },
                },
            };

            const mockCardFeedsByPolicy: Record<string, CardFeedForDisplay[]> = {
                policy1: [
                    {
                        id: 'card1',
                        feed: 'Expensify Card' as const,
                        fundID: 'fund1',
                        name: 'Test Card Feed',
                    },
                ],
            };

            const sections = SearchUIUtils.createTypeMenuSections({
                currentUserEmail: adminEmail,
                currentUserAccountID: adminAccountID,
                cardFeedsByPolicy: mockCardFeedsByPolicy,
                defaultCardFeed: undefined,
                policies: mockPolicies,
                savedSearches: {},
                isOffline: false,
                defaultExpensifyCard: undefined,
                draftTransactionIDs: [],
                isTrackIntentUser: false,
                session: undefined,
            });
            const todoSectionMenuItems = sections.flatMap((section) => section.menuItems.filter((item) => TODO_SEARCH_KEYS.has(item.key)));

            const submitItem = todoSectionMenuItems.find((item) => item.key === CONST.SEARCH.SEARCH_KEYS.SUBMIT);
            const approveItem = todoSectionMenuItems.find((item) => item.key === CONST.SEARCH.SEARCH_KEYS.APPROVE);
            const payItem = todoSectionMenuItems.find((item) => item.key === CONST.SEARCH.SEARCH_KEYS.PAY);
            const exportItem = todoSectionMenuItems.find((item) => item.key === CONST.SEARCH.SEARCH_KEYS.EXPORT);

            expect(submitItem).toBeDefined();
            expect(approveItem).toBeDefined();
            expect(payItem).toBeDefined();
            expect(exportItem).toBeDefined();
        });

        describe('Travel section', () => {
            const createSectionsForPolicy = (travelSettings: WorkspaceTravelSettings | undefined) =>
                SearchUIUtils.createTypeMenuSections({
                    currentUserEmail: adminEmail,
                    currentUserAccountID: adminAccountID,
                    cardFeedsByPolicy: {},
                    defaultCardFeed: undefined,
                    policies: {
                        policy1: {
                            ...createRandomPolicy(1, CONST.POLICY.TYPE.CORPORATE),
                            isTravelEnabled: true,
                            travelSettings,
                        },
                    },
                    savedSearches: {},
                    isOffline: false,
                    defaultExpensifyCard: undefined,
                    draftTransactionIDs: [],
                    isTrackIntentUser: false,
                    session: undefined,
                });

            it('should show the Travel section with Trips when a workspace is set up for Expensify Travel', () => {
                // Given a workspace that is set up in Spotnana
                const sections = createSectionsForPolicy({spotnanaCompanyID: 'spotnana-company-1', hasAcceptedTerms: true});

                // When looking for the Travel section in the Spend menu
                const travelSection = sections.find((section) => section.translationPath === 'search.tabs.travel');

                // Then it holds only the Trips search, which is a trip search
                expect(travelSection?.menuItems).toHaveLength(1);
                expect(travelSection?.menuItems.at(0)).toStrictEqual(
                    expect.objectContaining({
                        key: CONST.SEARCH.SEARCH_KEYS.TRIPS,
                        translationPath: 'search.tabs.trips',
                        type: CONST.SEARCH.DATA_TYPES.TRIP,
                        icon: 'Plane',
                    }),
                );
            });

            it('should show the Travel section when the travel domain is linked even without a Spotnana company', () => {
                // Given a workspace provisioned through its travel domain only, since either ID means it's set up for travel
                const sections = createSectionsForPolicy({associatedTravelDomainAccountID: '123'});

                // When looking for the Travel section in the Spend menu
                const travelSection = sections.find((section) => section.translationPath === 'search.tabs.travel');

                // Then the Travel section shows
                expect(travelSection).toBeDefined();
            });

            it('should not show the Travel section when travel is only switched on but the workspace is not set up', () => {
                // Given a workspace with the travel feature switched on but not provisioned in Spotnana, since isTravelEnabled is only the feature switch
                const sections = createSectionsForPolicy(undefined);

                // When looking for the Trips search in the Spend menu
                const menuKeys = sections.flatMap((section) => section.menuItems.map((item) => item.key));

                // Then there is no Travel section and no Trips search
                expect(sections.find((section) => section.translationPath === 'search.tabs.travel')).toBeUndefined();
                expect(menuKeys).not.toContain(CONST.SEARCH.SEARCH_KEYS.TRIPS);
            });

            it('should remove the Travel section for users without the TravelApproval beta', () => {
                // Given a user in a workspace set up for travel
                const sections = createSectionsForPolicy({spotnanaCompanyID: 'spotnana-company-1'});
                expect(sections.find((section) => section.translationPath === 'search.tabs.travel')).toBeDefined();

                // When the menu drops the items behind the TravelApproval beta, as it does when the beta is off
                const menuSections = SearchUIUtils.omitTravelApprovalMenuItems(sections);
                const menuKeys = menuSections.flatMap((section) => section.menuItems.map((item) => item.key));

                // Then the empty Travel section is removed and the other sections stay as they are
                expect(menuSections.find((section) => section.translationPath === 'search.tabs.travel')).toBeUndefined();
                expect(menuKeys).not.toContain(CONST.SEARCH.SEARCH_KEYS.TRIPS);
                expect(menuSections).toHaveLength(sections.length - 1);
                expect(menuKeys).toContain(CONST.SEARCH.SEARCH_KEYS.EXPENSES);
            });
        });

        describe('Missing receipt, Missing coding and Out of policy searches', () => {
            const createSections = (role: ValueOf<typeof CONST.POLICY.ROLE>) =>
                SearchUIUtils.createTypeMenuSections({
                    currentUserEmail: adminEmail,
                    currentUserAccountID: adminAccountID,
                    cardFeedsByPolicy: {},
                    defaultCardFeed: undefined,
                    policies: {
                        [`${ONYXKEYS.COLLECTION.POLICY}1`]: {
                            ...createRandomPolicy(1, CONST.POLICY.TYPE.CORPORATE),
                            role,
                            areExpensifyCardsEnabled: true,
                            pendingAction: null,
                            archivedDate: undefined,
                        },
                    },
                    savedSearches: {},
                    isOffline: false,
                    defaultExpensifyCard: undefined,
                    draftTransactionIDs: [],
                    isTrackIntentUser: false,
                    session: undefined,
                });
            const getAccountingKeys = (sections: SearchUIUtils.SearchTypeMenuSection[]) =>
                sections.find((section) => section.translationPath === 'search.tabs.accounting')?.menuItems.map((item) => item.key) ?? [];

            it('should list Missing receipt, Missing coding and Out of policy last in Accounting for a user who sees another Accounting search', () => {
                // Given an admin of a workspace with the Expensify Card, who sees Bank reconciliation
                const sections = createSections(CONST.POLICY.ROLE.ADMIN);

                // When reading the Accounting section of the Spend menu
                const accountingKeys = getAccountingKeys(sections);

                // Then they follow the Month end close searches in subtab order, because they add no visibility rule of their own
                expect(accountingKeys).toContain(CONST.SEARCH.SEARCH_KEYS.RECONCILIATION);
                expect(accountingKeys.slice(-3)).toEqual([CONST.SEARCH.SEARCH_KEYS.MISSING_RECEIPT, CONST.SEARCH.SEARCH_KEYS.MISSING_CODING, CONST.SEARCH.SEARCH_KEYS.OUT_OF_POLICY]);
            });

            it('should not show Missing receipt to a user who sees no other Accounting search', () => {
                // Given a member of the same workspace, who sees none of the Month end close searches
                const sections = createSections(CONST.POLICY.ROLE.USER);

                // When looking for Missing receipt in the Spend menu
                const menuKeys = sections.flatMap((section) => section.menuItems.map((item) => item.key));

                // Then it is hidden along with the rest of Accounting, so the search gives no new access, and so are Missing coding and Out of policy
                expect(menuKeys).not.toContain(CONST.SEARCH.SEARCH_KEYS.MISSING_RECEIPT);
                expect(menuKeys).not.toContain(CONST.SEARCH.SEARCH_KEYS.MISSING_CODING);
                expect(menuKeys).not.toContain(CONST.SEARCH.SEARCH_KEYS.OUT_OF_POLICY);
            });

            it('should remove Missing receipt for users without the accountingWorkflows beta', () => {
                // Given an admin who sees Missing receipt
                const sections = createSections(CONST.POLICY.ROLE.ADMIN);

                // When the menu drops the items behind the accountingWorkflows beta, as it does when the beta is off
                const accountingKeys = getAccountingKeys(SearchUIUtils.omitAccountingWorkflowsMenuItems(sections));

                // Then Missing receipt, Missing coding and Out of policy are gone and the other Accounting searches stay
                expect(accountingKeys).not.toContain(CONST.SEARCH.SEARCH_KEYS.MISSING_RECEIPT);
                expect(accountingKeys).not.toContain(CONST.SEARCH.SEARCH_KEYS.MISSING_CODING);
                expect(accountingKeys).not.toContain(CONST.SEARCH.SEARCH_KEYS.OUT_OF_POLICY);
                expect(accountingKeys).toContain(CONST.SEARCH.SEARCH_KEYS.RECONCILIATION);
            });

            it('should build the Missing receipt query from the existing filters and columns', () => {
                // Given the Missing receipt suggested search
                const {searchQuery} = SearchUIUtils.getSuggestedSearches(adminAccountID)[CONST.SEARCH.SEARCH_KEYS.MISSING_RECEIPT];

                // When it is read as a query
                // Then it matches the spec, newest card expenses without a receipt first, with the spec's columns
                expect(searchQuery).toBe(
                    'sortBy:date sortOrder:desc type:expense columns:receipt,date,status,merchant,card,from,amount,action expenseType:card -has:receipt status:drafts,outstanding',
                );
            });

            it('should build the Missing coding query from the existing filters and columns', () => {
                // Given the Missing coding suggested search
                const {searchQuery} = SearchUIUtils.getSuggestedSearches(adminAccountID)[CONST.SEARCH.SEARCH_KEYS.MISSING_CODING];

                // When it is read as a query
                // Then it matches the spec, newest unreported, draft and outstanding expenses without a category first, with the spec's columns
                expect(searchQuery).toBe(
                    'sortBy:date sortOrder:desc type:expense columns:receipt,date,status,merchant,category,card,from,amount,action status:unreported,drafts,outstanding category:none',
                );
            });

            it('should build the Out of policy query from the existing filters and columns', () => {
                // Given the Out of policy suggested search
                const {searchQuery} = SearchUIUtils.getSuggestedSearches(adminAccountID)[CONST.SEARCH.SEARCH_KEYS.OUT_OF_POLICY];

                // When it is read as a query
                // Then it matches the spec, expenses approved in the last 30 days with one of the 34 policy violations, with the spec's columns
                expect(searchQuery).toBe(
                    'sortBy:date sortOrder:desc type:expense columns:receipt,date,status,merchant,description,from,to,category,violations,amount,action violationName:allTagLevelsRequired,overLimit,overLimitAttendee,overTripLimit,receiptGeneratedWithAI,prohibitedExpense,customUnitRateOutOfDateRange,receiptNotSmartScanned,receiptRequired,smartscanFailed,fieldRequired,someTagLevelsRequired,perDayLimit,overCategoryLimit,noRoute,taxRequired,missingTag,missingCategory,itemizedReceiptRequired,futureDate,increasedDistance,missingComment,maxAge,companyCardRequired,categoryNotAllowed,missingAttendees has:approved-violation status:approved,paid anyApproval:last-30-days',
                );
            });
        });

        describe('Invoices section', () => {
            const createSections = ({role, areInvoicesEnabled, hasDualRole = false}: {role: ValueOf<typeof CONST.POLICY.ROLE>; areInvoicesEnabled: boolean; hasDualRole?: boolean}) =>
                SearchUIUtils.createTypeMenuSections({
                    currentUserEmail: adminEmail,
                    currentUserAccountID: adminAccountID,
                    cardFeedsByPolicy: {},
                    defaultCardFeed: undefined,
                    policies: {
                        [`${ONYXKEYS.COLLECTION.POLICY}1`]: {
                            ...createRandomPolicy(1, CONST.POLICY.TYPE.CORPORATE),
                            role,
                            areInvoicesEnabled,
                            ...(hasDualRole ? {approvalMode: CONST.POLICY.APPROVAL_MODE.BASIC, approver: adminEmail} : {}),
                            pendingAction: null,
                            archivedDate: undefined,
                        },
                    },
                    savedSearches: {},
                    isOffline: false,
                    defaultExpensifyCard: undefined,
                    draftTransactionIDs: [],
                    isTrackIntentUser: false,
                    session: undefined,
                });
            const getInvoicesSection = (sections: SearchUIUtils.SearchTypeMenuSection[]) => sections.find((section) => section.translationPath === 'search.tabs.invoices');

            it('should show the Invoices section to an admin of a workspace with invoices enabled', () => {
                // Given an admin of a workspace that sends invoices, without any invoice yet
                const sections = createSections({role: CONST.POLICY.ROLE.ADMIN, areInvoicesEnabled: true});

                // When looking for the Invoices section in the Spend menu
                const invoicesSection = getInvoicesSection(sections);

                // Then it holds only the Invoices search, which opens the invoice type, so they can find the invoices they send
                expect(invoicesSection?.menuItems.map((item) => item.key)).toEqual([CONST.SEARCH.SEARCH_KEYS.INVOICES]);
                expect(invoicesSection?.menuItems.at(0)?.searchQueryJSON?.type).toBe(CONST.SEARCH.DATA_TYPES.INVOICE);
            });

            it('should not show the Invoices section to a user who cannot send invoices', () => {
                // Given a member of a workspace with invoices enabled, who cannot send invoices since only admins can
                const sections = createSections({role: CONST.POLICY.ROLE.USER, areInvoicesEnabled: true});

                // When looking for the Invoices search in the Spend menu
                const menuKeys = sections.flatMap((section) => section.menuItems.map((item) => item.key));

                // Then there is no Invoices section and no Invoices search, since it lists only sent invoices and received ones belong to Bill Pay
                expect(getInvoicesSection(sections)).toBeUndefined();
                expect(menuKeys).not.toContain(CONST.SEARCH.SEARCH_KEYS.INVOICES);
            });

            it('should not show the Invoices section once invoices are turned off in every workspace', () => {
                // Given an admin who sent invoices before turning invoices off in their only workspace
                const sections = createSections({role: CONST.POLICY.ROLE.ADMIN, areInvoicesEnabled: false});

                // When looking for the Invoices section in the Spend menu
                // Then it is gone, and the old invoices stay reachable only through a type:invoice search
                expect(getInvoicesSection(sections)).toBeUndefined();
            });

            it('should list My reports right after Reports and drop it for users without the FlatNav beta', () => {
                // Given a member who cannot send invoices and who both submits and approves, so My expenses and My reports are the searches added for the flat nav
                const sections = createSections({role: CONST.POLICY.ROLE.USER, areInvoicesEnabled: false, hasDualRole: true});
                const getMenuKeys = (menuSections: SearchUIUtils.SearchTypeMenuSection[]) => menuSections.flatMap((section) => section.menuItems.map((item) => item.key));
                const menuKeys = getMenuKeys(sections);

                // When the menu drops the items added for the flat nav, as it does when the FlatNav beta is off
                const menuKeysWithoutBeta = getMenuKeys(SearchUIUtils.omitFlatNavOnlyMenuItems(sections));

                // Then My reports sits next to the search it narrows, and without the beta the menu is the same list without My expenses and My reports, so the classic Spend menu is unchanged
                expect(menuKeys.indexOf(CONST.SEARCH.SEARCH_KEYS.MY_REPORTS)).toBe(menuKeys.indexOf(CONST.SEARCH.SEARCH_KEYS.REPORTS) + 1);
                expect(menuKeysWithoutBeta).toEqual(menuKeys.filter((key) => key !== CONST.SEARCH.SEARCH_KEYS.MY_EXPENSES && key !== CONST.SEARCH.SEARCH_KEYS.MY_REPORTS));
            });

            it('should remove the Invoices section for users without the FlatNav beta', () => {
                // Given an admin of a workspace that sends invoices
                const sections = createSections({role: CONST.POLICY.ROLE.ADMIN, areInvoicesEnabled: true});
                expect(getInvoicesSection(sections)).toBeDefined();

                // When the menu drops the items added for the flat nav, as it does when the FlatNav beta is off
                const menuSections = SearchUIUtils.omitFlatNavOnlyMenuItems(sections);
                const menuKeys = menuSections.flatMap((section) => section.menuItems.map((item) => item.key));

                // Then the empty Invoices section is removed and the other sections stay as they are, so the classic Spend menu is unchanged
                expect(getInvoicesSection(menuSections)).toBeUndefined();
                expect(menuKeys).not.toContain(CONST.SEARCH.SEARCH_KEYS.INVOICES);
                expect(menuSections).toHaveLength(sections.length - 1);
                expect(menuKeys).toContain(CONST.SEARCH.SEARCH_KEYS.EXPENSES);
            });
        });
    });

    describe('getTypeOptions', () => {
        const getTypeValues = ({
            role,
            areInvoicesEnabled,
            hasSentInvoiceReport,
            hasBills = false,
        }: {
            role: ValueOf<typeof CONST.POLICY.ROLE>;
            areInvoicesEnabled: boolean;
            hasSentInvoiceReport: boolean;
            hasBills?: boolean;
        }) =>
            SearchUIUtils.getTypeOptions(
                translateLocal,
                {
                    [`${ONYXKEYS.COLLECTION.POLICY}1`]: {
                        ...createRandomPolicy(1, CONST.POLICY.TYPE.CORPORATE),
                        role,
                        areInvoicesEnabled,
                        pendingAction: null,
                        archivedDate: undefined,
                    },
                },
                adminEmail,
                hasSentInvoiceReport,
                hasBills,
            ).map((option) => option.value);

        it('should offer the invoice type to an admin of a workspace with invoices enabled', () => {
            // Given an admin who can send invoices, without any invoice yet
            // When the type filter lists its options
            const values = getTypeValues({role: CONST.POLICY.ROLE.ADMIN, areInvoicesEnabled: true, hasSentInvoiceReport: false});

            // Then the invoice type is offered, so they can find the invoices they are about to send
            expect(values).toContain(CONST.SEARCH.DATA_TYPES.INVOICE);
        });

        it('should offer the invoice type to a user who sent invoices but cannot send them anymore', () => {
            // Given a member who cannot send invoices anymore but has sent an invoice before
            // When the type filter lists its options
            const values = getTypeValues({role: CONST.POLICY.ROLE.USER, areInvoicesEnabled: true, hasSentInvoiceReport: true});

            // Then the invoice type is offered, so they can still find the invoices they sent, even though the Invoices search is hidden
            expect(values).toContain(CONST.SEARCH.DATA_TYPES.INVOICE);
        });

        it('should hide the invoice type from a user who cannot send invoices and has not sent any', () => {
            // Given a member who cannot send invoices and has not sent any, even if they have received some
            // When the type filter lists its options
            const values = getTypeValues({role: CONST.POLICY.ROLE.USER, areInvoicesEnabled: true, hasSentInvoiceReport: false});

            // Then the invoice type is hidden while the other types stay, since there is nothing for them to filter
            expect(values).not.toContain(CONST.SEARCH.DATA_TYPES.INVOICE);
            expect(values).toContain(CONST.SEARCH.DATA_TYPES.EXPENSE);
        });

        it('should offer the bill type to a user with bills and hide it otherwise', () => {
            // Given a policy member with bills and a policy member without bills
            // When the type filter lists its options for each user
            const optionsWithBills = SearchUIUtils.getTypeOptions(translateLocal, {}, adminEmail, false, true);
            const valuesWithoutBills = getTypeValues({role: CONST.POLICY.ROLE.USER, areInvoicesEnabled: false, hasSentInvoiceReport: false, hasBills: false});

            // Then the bill type is offered with the Bill label only when the user has bills
            expect(optionsWithBills).toContainEqual({text: translateLocal('workspace.common.bill'), value: CONST.SEARCH.DATA_TYPES.BILL});
            expect(valuesWithoutBills).not.toContain(CONST.SEARCH.DATA_TYPES.BILL);
        });
    });

    describe('My expenses search', () => {
        const createSections = (approvalMode: OnyxTypes.Policy['approvalMode']) =>
            SearchUIUtils.createTypeMenuSections({
                currentUserEmail: adminEmail,
                currentUserAccountID: adminAccountID,
                cardFeedsByPolicy: {},
                defaultCardFeed: undefined,
                policies: {
                    policy1: {
                        ...createRandomPolicy(1, CONST.POLICY.TYPE.TEAM),
                        approvalMode,
                        approver: adminEmail,
                    },
                },
                savedSearches: {},
                isOffline: false,
                defaultExpensifyCard: undefined,
                draftTransactionIDs: [],
                isTrackIntentUser: false,
                session: undefined,
            });
        const getMenuKeys = (sections: SearchUIUtils.SearchTypeMenuSection[]) => sections.flatMap((section) => section.menuItems.map((item) => item.key));

        it('should list My expenses right after Expenses for a user who both submits and approves', () => {
            // Given a user who is a member of a workspace with an approval flow and is its approver
            const sections = createSections(CONST.POLICY.APPROVAL_MODE.BASIC);

            // When we read the keys of the Spend menu
            const menuKeys = getMenuKeys(sections);

            // Then My expenses follows Expenses, which is where flat nav lists it
            const expensesIndex = menuKeys.indexOf(CONST.SEARCH.SEARCH_KEYS.EXPENSES);
            expect(menuKeys.at(expensesIndex + 1)).toBe(CONST.SEARCH.SEARCH_KEYS.MY_EXPENSES);
        });

        it('should not list My expenses or My reports for a user who only submits', () => {
            // Given a user in a workspace without an approval flow, so nobody approves
            const sections = createSections(CONST.POLICY.APPROVAL_MODE.OPTIONAL);

            // When we read the keys of the Spend menu
            const menuKeys = getMenuKeys(sections);

            // Then neither is there, as My reports follows the My expenses rule, and the saved search was never seeded for these users either
            expect(menuKeys).not.toContain(CONST.SEARCH.SEARCH_KEYS.MY_EXPENSES);
            expect(menuKeys).not.toContain(CONST.SEARCH.SEARCH_KEYS.MY_REPORTS);
        });

        it('should remove My expenses from the menu of a user without the flatNav beta and keep the rest', () => {
            // Given the menu of a user who both submits and approves
            const sections = createSections(CONST.POLICY.APPROVAL_MODE.BASIC);

            // When the menu drops the items behind the flatNav beta, as it does when the beta is off
            const menuKeys = getMenuKeys(SearchUIUtils.omitFlatNavOnlyMenuItems(sections));

            // Then only My expenses and My reports are gone
            expect(menuKeys).not.toContain(CONST.SEARCH.SEARCH_KEYS.MY_EXPENSES);
            expect(menuKeys).toEqual(getMenuKeys(sections).filter((key) => key !== CONST.SEARCH.SEARCH_KEYS.MY_EXPENSES && key !== CONST.SEARCH.SEARCH_KEYS.MY_REPORTS));
        });

        it('should leave the menu as it is when there is no flatNav only item to remove', () => {
            // Given the menu of a user who only submits, which has no flatNav only item
            const sections = SearchUIUtils.omitFlatNavOnlyMenuItems(createSections(CONST.POLICY.APPROVAL_MODE.OPTIONAL));

            // When the flatNav only items are removed
            // Then the sections are the same objects, so nothing re-renders for nothing
            expect(SearchUIUtils.omitFlatNavOnlyMenuItems(sections)).toStrictEqual(sections);
        });

        it('should remove flatNav-only searches from the suggested searches and keep the others with their query', () => {
            // Given all the suggested searches of a user
            const suggestedSearches = SearchUIUtils.getSuggestedSearches(adminAccountID);

            // When the flatNav only searches are removed
            const availableSearches = SearchUIUtils.omitSuggestedSearches(suggestedSearches, FLAT_NAV_ONLY_SEARCH_KEYS);

            // Then My expenses, My reports and Invoices are gone and Expenses is untouched
            expect(availableSearches[CONST.SEARCH.SEARCH_KEYS.MY_EXPENSES]).toBeUndefined();
            expect(availableSearches[CONST.SEARCH.SEARCH_KEYS.MY_REPORTS]).toBeUndefined();
            expect(availableSearches[CONST.SEARCH.SEARCH_KEYS.INVOICES]).toBeUndefined();
            expect(availableSearches[CONST.SEARCH.SEARCH_KEYS.EXPENSES]?.searchQuery).toBe(suggestedSearches[CONST.SEARCH.SEARCH_KEYS.EXPENSES].searchQuery);
            expect(Object.keys(availableSearches)).toHaveLength(Object.keys(suggestedSearches).length - 3);
        });

        it('should keep My expenses selected after the user changes its sort, like Expenses', () => {
            // Given the My expenses menu item and a sort that differs from its default
            const myExpensesKey = CONST.SEARCH.SEARCH_KEYS.MY_EXPENSES;

            // When we check whether the item still matches the sort the user picked
            const matchesChangedSort = SearchUIUtils.doesSearchItemMatchSort(myExpensesKey, 'date', 'desc', 'amount', 'asc');

            // Then it does, as a sort change does not make it another search
            expect(matchesChangedSort).toBe(true);
        });

        it('should keep the My reports title after the user changes its sort, like Reports', () => {
            // Given the My reports search, which is Reports narrowed to the user's own, and a sort that differs from its default
            const myReportsKey = CONST.SEARCH.SEARCH_KEYS.MY_REPORTS;

            // When we check whether the search still matches the sort the user picked
            const matchesChangedSort = SearchUIUtils.doesSearchItemMatchSort(myReportsKey, 'date', 'desc', 'amount', 'asc');

            // Then it does, so the chart keeps the "My reports" title instead of switching to the group-by title
            expect(matchesChangedSort).toBe(true);
        });
    });

    describe('My expenses and My reports visibility parity with isSubmitterAndApprover', () => {
        const email = 'user@test.com';
        const otherEmail = 'other@test.com';
        const teamPolicy = (id: string, overrides: Partial<OnyxTypes.Policy> = {}): OnyxTypes.Policy => ({
            ...createRandomPolicy(Number(id), CONST.POLICY.TYPE.TEAM),
            id,
            approvalMode: CONST.POLICY.APPROVAL_MODE.BASIC,
            approver: undefined,
            employeeList: {},
            ...overrides,
        });

        // Onyx collections can hold a null entry at runtime even though the type does not allow it, and both implementations guard for it
        // eslint-disable-next-line @typescript-eslint/no-unsafe-type-assertion -- This entry deliberately exercises the runtime guard for a null policy.
        const nullPolicy = null as unknown as OnyxTypes.Policy;
        const cases: Array<[string, OnyxCollection<OnyxTypes.Policy> | undefined, string | undefined]> = [
            ['no policies', undefined, email],
            ['an empty collection', {}, email],
            ['a personal policy only', {p1: {...createRandomPolicy(1, CONST.POLICY.TYPE.PERSONAL), approvalMode: CONST.POLICY.APPROVAL_MODE.BASIC, approver: email}}, email],
            ['a team policy with optional approval', {p1: teamPolicy('1', {approvalMode: CONST.POLICY.APPROVAL_MODE.OPTIONAL, approver: email})}, email],
            ['a team policy with basic approval where the user is the approver', {p1: teamPolicy('1', {approver: email})}, email],
            ['a team policy with basic approval where another person is the approver', {p1: teamPolicy('1', {approver: otherEmail})}, email],
            ['an approver through an employee submitsTo', {p1: teamPolicy('1', {employeeList: {[otherEmail]: {email: otherEmail, submitsTo: email}}})}, email],
            ['an approver through an employee forwardsTo', {p1: teamPolicy('1', {employeeList: {[otherEmail]: {email: otherEmail, forwardsTo: email}}})}, email],
            [
                'a submitter on one workspace and the approver on another',
                {p1: teamPolicy('1', {approvalMode: CONST.POLICY.APPROVAL_MODE.OPTIONAL}), p2: teamPolicy('2', {approver: email})},
                email,
            ],
            ['a null entry next to a dual role policy', {p0: nullPolicy, p1: teamPolicy('1', {approver: email})}, email],
            ['only a null entry', {p0: nullPolicy}, email],
            [
                'a corporate policy with advanced approval where an employee submitsTo the user',
                {
                    p1: {
                        ...createRandomPolicy(1, CONST.POLICY.TYPE.CORPORATE),
                        id: '1',
                        approvalMode: CONST.POLICY.APPROVAL_MODE.ADVANCED,
                        approver: undefined,
                        employeeList: {[otherEmail]: {email: otherEmail, submitsTo: email}},
                    },
                },
                email,
            ],
            [
                'a corporate policy with advanced approval where an employee forwardsTo the user',
                {
                    p1: {
                        ...createRandomPolicy(1, CONST.POLICY.TYPE.CORPORATE),
                        id: '1',
                        approvalMode: CONST.POLICY.APPROVAL_MODE.ADVANCED,
                        approver: undefined,
                        employeeList: {[otherEmail]: {email: otherEmail, forwardsTo: email}},
                    },
                },
                email,
            ],
            [
                'a corporate policy with advanced approval where the user is not an approver',
                {
                    p1: {
                        ...createRandomPolicy(1, CONST.POLICY.TYPE.CORPORATE),
                        id: '1',
                        approvalMode: CONST.POLICY.APPROVAL_MODE.ADVANCED,
                        approver: otherEmail,
                        employeeList: {[email]: {email, submitsTo: otherEmail}},
                    },
                },
                email,
            ],
            ['an undefined email', {p1: teamPolicy('1', {approver: email})}, undefined],
        ];

        it.each(cases)('should show My expenses exactly when isSubmitterAndApprover is true for %s', (_name, policies, currentUserEmail) => {
            // Given policies for a user, as the Submit and Approve rule and the seeded saved search cleanup see them
            const expected = isSubmitterAndApprover(policies, currentUserEmail);

            // When the suggested searches visibility is computed, which folds the same rule into its per policy loop
            const {visibility} = SearchUIUtils.getSuggestedSearchesVisibility(currentUserEmail, {}, policies, undefined);

            // Then both agree, otherwise the cleanup would delete the saved search of a user who does not see the fixed item or leave a duplicate
            expect(visibility[CONST.SEARCH.SEARCH_KEYS.MY_EXPENSES]).toBe(expected);
        });

        it.each(cases)('should show My reports exactly when isSubmitterAndApprover is true for %s', (_name, policies, currentUserEmail) => {
            // Given policies for a user, as the native Reports tab sees them when it reopens a remembered My reports
            const expected = isSubmitterAndApprover(policies, currentUserEmail);

            // When the suggested searches visibility is computed
            const {visibility} = SearchUIUtils.getSuggestedSearchesVisibility(currentUserEmail, {}, policies, undefined);

            // Then both agree, since My reports follows the My expenses rule and the Reports tab checks it with isSubmitterAndApprover
            expect(visibility[CONST.SEARCH.SEARCH_KEYS.MY_REPORTS]).toBe(expected);
        });
    });

    describe('Test isSearchDataLoaded', () => {
        const queryJSON = buildSearchQueryJSON('type:expense');

        function makeSearchResults(overrides: Partial<OnyxTypes.SearchResults> = {}): OnyxTypes.SearchResults {
            return {
                data: {personalDetailsList: {}},
                search: {
                    hasMoreResults: false,
                    hasResults: true,
                    offset: 0,
                    hash: queryJSON?.hash ?? 0,
                    isLoading: false,
                    type: CONST.SEARCH.DATA_TYPES.EXPENSE,
                    sortBy: queryJSON?.sortBy ?? 'date',
                    sortOrder: queryJSON?.sortOrder ?? 'desc',
                },
                ...overrides,
            };
        }

        it('should return true when data is present and search type and hash match the query', () => {
            expect(SearchUIUtils.isSearchDataLoaded(makeSearchResults(), queryJSON)).toBe(true);
        });

        it('only accepts the scoped Insights snapshot before successData restores its state', () => {
            // Given equivalent queries with separate snapshot keys for Insights and Search
            const insightsQuery = queryJSON && {...queryJSON, hash: -1 - queryJSON.hash};
            const unscopedSnapshot = makeSearchResults();
            const scopedSnapshot = makeSearchResults({search: {...unscopedSnapshot.search, hash: insightsQuery?.hash ?? 0}});

            // When the snapshots contain response data and sort metadata but no client-side state
            const isScopedSnapshotLoaded = SearchUIUtils.isSearchDataLoaded(scopedSnapshot, insightsQuery);
            const isUnscopedSnapshotLoaded = SearchUIUtils.isSearchDataLoaded(unscopedSnapshot, insightsQuery);

            // Then only the snapshot with the Insights hash counts as loaded
            expect(isScopedSnapshotLoaded).toBe(true);
            expect(isUnscopedSnapshotLoaded).toBe(false);
        });

        it('should return true when data is absent but errors are present and type and hash match', () => {
            const results = makeSearchResults({data: undefined, errors: {error: 'Something went wrong'}});
            expect(SearchUIUtils.isSearchDataLoaded(results, queryJSON)).toBe(true);
        });

        it('should return false when both data and errors are absent', () => {
            const results = makeSearchResults({data: undefined, errors: undefined});
            expect(SearchUIUtils.isSearchDataLoaded(results, queryJSON)).toBe(false);
        });

        it('should return false when the search type does not match the query type', () => {
            const results = makeSearchResults({
                search: {
                    hasMoreResults: false,
                    hasResults: true,
                    offset: 0,
                    hash: queryJSON?.hash ?? 0,
                    sortBy: 'date',
                    sortOrder: 'desc',
                    isLoading: false,
                    type: CONST.SEARCH.DATA_TYPES.CHAT,
                },
            });
            expect(SearchUIUtils.isSearchDataLoaded(results, queryJSON)).toBe(false);
        });

        it('should return false when the search hash does not match the query hash', () => {
            const results = makeSearchResults({
                search: {
                    hasMoreResults: false,
                    hasResults: true,
                    offset: 0,
                    hash: (queryJSON?.hash ?? 0) + 1,
                    sortBy: 'date',
                    sortOrder: 'desc',
                    isLoading: false,
                    type: CONST.SEARCH.DATA_TYPES.EXPENSE,
                },
            });
            expect(SearchUIUtils.isSearchDataLoaded(results, queryJSON)).toBe(false);
        });

        it('should return true even when the search sortBy/sortOrder is different from the query', () => {
            const sortBy = CONST.SEARCH.TABLE_COLUMNS.MERCHANT;
            const sortOrder = CONST.SEARCH.SORT_ORDER.ASC;
            const expectedHash = queryJSON ? getQueryHashes({...queryJSON, sortBy, sortOrder}).primaryHash : 0;
            const results = makeSearchResults({
                search: {hasMoreResults: false, hasResults: true, offset: 0, hash: expectedHash, isLoading: false, type: CONST.SEARCH.DATA_TYPES.EXPENSE, sortBy, sortOrder},
            });
            expect(SearchUIUtils.isSearchDataLoaded(results, queryJSON)).toBe(true);
        });

        it('should reject the requested hash when the response carries conflicting sort metadata', () => {
            const results = makeSearchResults({
                search: {
                    hasMoreResults: false,
                    hasResults: true,
                    offset: 0,
                    hash: queryJSON?.hash ?? 0,
                    isLoading: false,
                    type: CONST.SEARCH.DATA_TYPES.EXPENSE,
                    sortBy: CONST.SEARCH.TABLE_COLUMNS.MERCHANT,
                    sortOrder: CONST.SEARCH.SORT_ORDER.ASC,
                },
            });

            expect(SearchUIUtils.isSearchDataLoaded(results, queryJSON)).toBe(false);
        });

        it('should return false when searchResults is undefined', () => {
            expect(SearchUIUtils.isSearchDataLoaded(undefined, queryJSON)).toBe(false);
        });

        it('should return false when queryJSON is undefined but searchResults has a concrete type and hash', () => {
            expect(SearchUIUtils.isSearchDataLoaded(makeSearchResults(), undefined)).toBe(false);
        });

        it('should return true on a terminal response without data that only carries the requested hash', () => {
            const results = makeSearchResults({
                data: undefined,
                errors: undefined,
                search: {
                    hasMoreResults: false,
                    hasResults: false,
                    offset: 0,
                    hash: queryJSON?.hash ?? 0,
                    isLoading: false,
                    type: CONST.SEARCH.DATA_TYPES.EXPENSE,
                    sortBy: queryJSON?.sortBy ?? 'date',
                    sortOrder: queryJSON?.sortOrder ?? 'desc',
                    state: CONST.SEARCH.SNAPSHOT_STATE.LOADED,
                },
            });
            Reflect.deleteProperty(results.search, 'sortBy');
            Reflect.deleteProperty(results.search, 'sortOrder');

            expect(SearchUIUtils.isSearchDataLoaded(results, queryJSON)).toBe(true);
        });

        it('should use the requested hash when a loaded request preserves cached data and stale sort metadata', () => {
            const results = makeSearchResults({
                search: {
                    hasMoreResults: false,
                    hasResults: false,
                    offset: 0,
                    hash: queryJSON?.hash ?? 0,
                    isLoading: false,
                    type: CONST.SEARCH.DATA_TYPES.EXPENSE,
                    sortBy: CONST.SEARCH.TABLE_COLUMNS.MERCHANT,
                    sortOrder: CONST.SEARCH.SORT_ORDER.ASC,
                    state: CONST.SEARCH.SNAPSHOT_STATE.LOADED,
                },
            });
            expect(SearchUIUtils.isSearchDataLoaded(results, queryJSON)).toBe(true);
        });

        it('should return false while a request is still loading with no data yet', () => {
            const results = makeSearchResults({
                data: undefined,
                errors: undefined,
                search: {
                    hasMoreResults: false,
                    hasResults: false,
                    offset: 0,
                    hash: queryJSON?.hash ?? 0,
                    isLoading: true,
                    type: CONST.SEARCH.DATA_TYPES.EXPENSE,
                    sortBy: queryJSON?.sortBy ?? 'date',
                    sortOrder: queryJSON?.sortOrder ?? 'desc',
                    state: CONST.SEARCH.SNAPSHOT_STATE.LOADING,
                },
            });
            expect(SearchUIUtils.isSearchDataLoaded(results, queryJSON)).toBe(false);
        });

        it('should return false when a terminal state belongs to a stale snapshot (hash mismatch)', () => {
            const results = makeSearchResults({
                data: undefined,
                errors: undefined,
                search: {
                    hasMoreResults: false,
                    hasResults: false,
                    offset: 0,
                    hash: (queryJSON?.hash ?? 0) + 1,
                    isLoading: false,
                    type: CONST.SEARCH.DATA_TYPES.EXPENSE,
                    sortBy: queryJSON?.sortBy ?? 'date',
                    sortOrder: queryJSON?.sortOrder ?? 'desc',
                    state: CONST.SEARCH.SNAPSHOT_STATE.LOADED,
                },
            });
            expect(SearchUIUtils.isSearchDataLoaded(results, queryJSON)).toBe(false);
        });

        it('should return false when searchResults.search is undefined', () => {
            const results = makeSearchResults({search: undefined});
            expect(SearchUIUtils.isSearchDataLoaded(results, queryJSON)).toBe(false);
        });
    });

    describe('Test isSearchPending', () => {
        const queryJSON = buildSearchQueryJSON('type:expense');

        function makeSearch(state: OnyxTypes.SearchResults['search']['state']): OnyxTypes.SearchResults {
            return {
                data: {personalDetailsList: {}},
                search: {
                    hasMoreResults: false,
                    hasResults: true,
                    offset: 0,
                    hash: queryJSON?.hash ?? 0,
                    isLoading: false,
                    type: CONST.SEARCH.DATA_TYPES.EXPENSE,
                    sortBy: queryJSON?.sortBy ?? 'date',
                    sortOrder: queryJSON?.sortOrder ?? 'desc',
                    state,
                },
            };
        }

        it('should return true only while the snapshot state is loading', () => {
            expect(SearchUIUtils.isSearchPending(makeSearch(CONST.SEARCH.SNAPSHOT_STATE.LOADING))).toBe(true);
        });

        it('should return false for the terminal loaded state', () => {
            expect(SearchUIUtils.isSearchPending(makeSearch(CONST.SEARCH.SNAPSHOT_STATE.LOADED))).toBe(false);
        });

        it('should return false when the state is absent or searchResults is undefined', () => {
            expect(SearchUIUtils.isSearchPending(makeSearch(undefined))).toBe(false);
            expect(SearchUIUtils.isSearchPending(undefined)).toBe(false);
        });
    });

    describe('Test isSearchResultsEmpty', () => {
        it('should return true when all transactions have delete pending action', () => {
            const results: OnyxTypes.SearchResults = {
                data: {
                    personalDetailsList: {},

                    transactions_1805965960759424086: {
                        amount: 0,
                        category: 'Employee Meals Remote (Fringe Benefit)',
                        comment: {
                            comment: '',
                        },
                        created: '2025-05-26',
                        currency: 'USD',
                        hasEReceipt: false,
                        merchant: '(none)',
                        modifiedAmount: -1000,
                        modifiedCreated: '2025-05-22',
                        modifiedCurrency: 'USD',
                        modifiedMerchant: 'Costco Wholesale',
                        parentTransactionID: '',
                        receipt: {
                            source: 'https://www.expensify.com/receipts/fake.jpg',
                            state: CONST.IOU.RECEIPT_STATE.SCAN_COMPLETE,
                        },
                        reportID: '6523565988285061',
                        tag: '',
                        transactionID: '1805965960759424086',
                        pendingAction: CONST.RED_BRICK_ROAD_PENDING_ACTION.DELETE,
                        groupAmount: -5000,
                        groupCurrency: 'USD',
                    },
                },
                search: {
                    type: 'expense',
                    hash: 0,
                    offset: 0,
                    sortBy: 'date',
                    sortOrder: 'desc',
                    hasMoreResults: false,
                    hasResults: true,
                    isLoading: false,
                },
            };
            expect(SearchUIUtils.isSearchResultsEmpty(results)).toBe(true);
        });
    });

    test('Should show `View` to overlimit approver', () => {
        Onyx.merge(ONYXKEYS.SESSION, {accountID: overlimitApproverAccountID});
        searchResults.data[`policy_${policyID}`].role = CONST.POLICY.ROLE.USER;
        return waitForBatchedUpdates().then(() => {
            let action = SearchUIUtils.getActions(
                searchResults.data,
                allViolations,
                `report_${reportID2}`,
                CONST.SEARCH.SEARCH_KEYS.EXPENSES,
                '',
                overlimitApproverAccountID,
                {},
                {},
                undefined,
            ).at(0);
            expect(action).toEqual(CONST.SEARCH.ACTION_TYPES.VIEW);

            action = SearchUIUtils.getActions(
                searchResults.data,
                allViolations,
                `transactions_${transactionID2}`,
                CONST.SEARCH.SEARCH_KEYS.EXPENSES,
                '',
                overlimitApproverAccountID,
                {},
                {},
                undefined,
            ).at(0);
            expect(action).toEqual(CONST.SEARCH.ACTION_TYPES.VIEW);
        });
    });

    test('Should show `Approve` for report', () => {
        Onyx.merge(ONYXKEYS.SESSION, {accountID: adminAccountID});

        const result: OnyxTypes.SearchResults = {
            data: {
                personalDetailsList: {
                    adminAccountID: {
                        accountID: adminAccountID,
                        avatar: 'https://d1wpcgnaa73g0y.cloudfront.net/fake.jpeg',
                        displayName: 'You',
                        login: 'you@expensifail.com',
                    },

                    '2074551': {
                        accountID: 2074551,
                        avatar: 'https://d1wpcgnaa73g0y.cloudfront.net/fake2.jpeg',
                        displayName: 'Jason',
                        login: 'jason@expensifail.com',
                    },
                },

                policy_137DA25D273F2423: {
                    approvalMode: 'ADVANCED',
                    approver: '',
                    autoReimbursement: {
                        limit: 500000,
                    },
                    autoReimbursementLimit: 500000,
                    autoReporting: true,
                    autoReportingFrequency: 'immediate',
                    harvesting: {
                        enabled: true,
                    },
                    id: '137DA25D273F2423',
                    name: 'Expenses - Expensify US',
                    owner: 'accounting@expensifail.com',
                    preventSelfApproval: true,
                    reimbursementChoice: 'reimburseYes',
                    role: 'user',
                    rules: {
                        approvalRules: [],
                        expenseRules: [],
                    },
                    type: 'corporate',
                    outputCurrency: 'USD',
                },

                report_6523565988285061: {
                    chatReportID: '4128157185472356',
                    created: '2025-05-26 19:49:56',
                    currency: 'USD',
                    isOwnPolicyExpenseChat: false,
                    isWaitingOnBankAccount: false,
                    managerID: adminAccountID,
                    nonReimbursableTotal: 0,
                    oldPolicyName: '',
                    ownerAccountID: 2074551,
                    parentReportActionID: '5568426544518647396',
                    parentReportID: '4128157185472356',
                    policyID: '137DA25D273F2423',
                    reportID: '6523565988285061',
                    reportName: 'Expense Report #6523565988285061',
                    stateNum: 1,
                    statusNum: 1,
                    total: -1000,
                    type: 'expense',
                    unheldTotal: -1000,
                },

                transactions_1805965960759424086: {
                    amount: 0,
                    cardID: undefined,
                    cardName: undefined,
                    category: 'Employee Meals Remote (Fringe Benefit)',
                    comment: {
                        comment: '',
                    },
                    created: '2025-05-26',
                    currency: 'USD',
                    hasEReceipt: false,
                    merchant: '(none)',
                    modifiedAmount: -1000,
                    modifiedCreated: '2025-05-22',
                    modifiedCurrency: 'USD',
                    modifiedMerchant: 'Costco Wholesale',
                    parentTransactionID: '',
                    receipt: {
                        source: 'https://www.expensify.com/receipts/fake.jpg',
                        state: CONST.IOU.RECEIPT_STATE.SCAN_COMPLETE,
                    },
                    reportID: '6523565988285061',
                    tag: '',
                    transactionID: '1805965960759424086',
                    groupAmount: -5000,
                    groupCurrency: 'USD',
                },
            },
            search: {
                type: 'expense',
                hash: 0,
                offset: 0,
                sortBy: 'date',
                sortOrder: 'desc',
                hasMoreResults: false,
                hasResults: true,
                isLoading: false,
            },
        };
        return waitForBatchedUpdates().then(() => {
            const action = SearchUIUtils.getActions(result.data, allViolations, 'report_6523565988285061', CONST.SEARCH.SEARCH_KEYS.EXPENSES, '', adminAccountID, {}, {}, undefined).at(0);
            expect(action).toEqual(CONST.SEARCH.ACTION_TYPES.APPROVE);
        });
    });

    test.each([
        [false, true],
        [true, false],
    ])('Change approver on a dynamic external workflow for a report the admin submitted: preventSelfApproval=%s', (preventSelfApproval, expected) => {
        // Given an admin's own submitted report on a dynamic external workflow, where bypassing the approvers is the admin's only approver change
        const dewPolicyID = 'dewPolicy';
        const dewReportID = 'dewReport';
        const data = createMock<OnyxTypes.SearchResults['data']>({
            policy_dewPolicy: {
                id: dewPolicyID,
                role: CONST.POLICY.ROLE.ADMIN,
                type: CONST.POLICY.TYPE.CORPORATE,
                approvalMode: CONST.POLICY.APPROVAL_MODE.DYNAMICEXTERNAL,
                preventSelfApproval,
            },
            report_dewReport: {
                reportID: dewReportID,
                policyID: dewPolicyID,
                type: CONST.REPORT.TYPE.EXPENSE,
                stateNum: CONST.REPORT.STATE_NUM.SUBMITTED,
                statusNum: CONST.REPORT.STATUS_NUM.SUBMITTED,
                ownerAccountID: adminAccountID,
                managerID: adminAccountID + 1,
                total: -1000,
            },
        });

        // When the Search actions are computed for the report
        const actions = SearchUIUtils.getActions(data, {}, `report_${dewReportID}`, CONST.SEARCH.SEARCH_KEYS.EXPENSES, '', adminAccountID, {}, {}, undefined);

        // Then Change approver is offered only when the admin may approve their own report, so it never opens an empty page
        expect(actions.includes(CONST.SEARCH.ACTION_TYPES.CHANGE_APPROVER)).toBe(expected);
    });

    test('Should return true if the search result has valid type', () => {
        expect(SearchUIUtils.shouldShowEmptyState(false, transactionReportGroupListItems.length, searchResults.search.type)).toBe(true);
        expect(SearchUIUtils.shouldShowEmptyState(true, 0, searchResults.search.type)).toBe(true);
        const inValidSearchType = 'expensify';
        expect(Reflect.apply(SearchUIUtils.shouldShowEmptyState, undefined, [true, transactionReportGroupListItems.length, inValidSearchType])).toBe(true);
        expect(SearchUIUtils.shouldShowEmptyState(true, transactionReportGroupListItems.length, searchResults.search.type)).toBe(false);
    });

    test('Should determine whether the date, amount, and tax column require wide columns or not', () => {
        // Test case 1: `isAmountLengthLong` should be false if the current symbol + amount length does not exceed 11 characters
        const {shouldShowAmountInWideColumn} = SearchUIUtils.getWideAmountIndicators(transactionsListItems);
        expect(shouldShowAmountInWideColumn).toBe(false);

        const transaction = getTransactionListItem(0);

        // Test case 2: `isAmountLengthLong` should be true when the current symbol + amount length exceeds 11 characters
        // `isTaxAmountLengthLong` should be false if current symbol + tax amount length does not exceed 11 characters
        const {shouldShowAmountInWideColumn: isAmountLengthLong2, shouldShowTaxAmountInWideColumn} = SearchUIUtils.getWideAmountIndicators(
            createMock<TransactionListItemType[]>([...transactionsListItems, {...transaction, amount: 99999999.99, taxAmount: 2332.77, modifiedAmount: undefined}]),
        );
        expect(isAmountLengthLong2).toBe(true);
        expect(shouldShowTaxAmountInWideColumn).toBe(false);

        // Test case 3: Both `isAmountLengthLong` and `isTaxAmountLengthLong` should be true
        // when the current symbol + amount and current symbol + tax amount lengths exceed 11 characters
        const {shouldShowAmountInWideColumn: isAmountLengthLong3, shouldShowTaxAmountInWideColumn: isTaxAmountLengthLong2} = SearchUIUtils.getWideAmountIndicators(
            createMock<TransactionListItemType[]>([...transactionsListItems, {...transaction, amount: 99999999.99, taxAmount: 45555555.55, modifiedAmount: undefined}]),
        );
        expect(isAmountLengthLong3).toBe(true);
        expect(isTaxAmountLengthLong2).toBe(true);
    });

    describe('Test getSuggestedSearchesVisibility', () => {
        const mockDefaultExpensifyCard: CardFeedForDisplay = {id: 'default_Expensify Card', fundID: 'default', feed: CONST.EXPENSIFY_CARD.BANK, name: CONST.EXPENSIFY_CARD.BANK};

        test('Should not show export if there are no valid connections', () => {
            const policyKey = `policy_${policyID}`;

            const policies: OnyxCollection<OnyxTypes.Policy> = {
                [policyKey]: createMock<OnyxTypes.Policy>({
                    exporter: adminEmail,
                    approver: adminEmail,
                    approvalMode: CONST.POLICY.APPROVAL_MODE.OPTIONAL,
                    role: CONST.POLICY.ROLE.ADMIN,
                    // Failed connection
                    connections: createMock<Connections>({
                        [CONST.POLICY.CONNECTIONS.NAME.NETSUITE]: {
                            verified: false,
                            options: {config: {exporter: adminEmail}},
                            lastSync: {
                                errorDate: new Date().toISOString(),
                                errorMessage: 'Error',
                                isAuthenticationError: true,
                                isConnected: false,
                                isSuccessful: false,
                                source: 'NEWEXPENSIFY',
                                successfulDate: '',
                            },
                        },
                    }),
                }),
            };

            const response = SearchUIUtils.getSuggestedSearchesVisibility(adminEmail, {}, policies, undefined);
            expect(response.visibility.export).toBe(false);

            // eslint-disable-next-line @typescript-eslint/no-non-null-assertion
            policies[policyKey]!.connections![CONST.POLICY.CONNECTIONS.NAME.NETSUITE]!.verified = true;
            // eslint-disable-next-line @typescript-eslint/no-non-null-assertion
            policies[policyKey]!.connections![CONST.POLICY.CONNECTIONS.NAME.NETSUITE]!.lastSync = {
                errorDate: '',
                errorMessage: '',
                isAuthenticationError: false,
                isConnected: true,
                isSuccessful: true,
                source: 'NEWEXPENSIFY',
                successfulDate: new Date().toISOString(),
            };

            const response2 = SearchUIUtils.getSuggestedSearchesVisibility(adminEmail, {}, policies, undefined);
            expect(response2.visibility.export).toBe(true);
        });

        test('Should show approve suggestion for a report awaiting approval even when the user is not a workflow approver', () => {
            // An approval-enabled group policy where the current user is neither the approver nor a submitsTo/forwardsTo target.
            const policies: OnyxCollection<OnyxTypes.Policy> = {
                [`policy_${policyID}`]: {
                    ...createRandomPolicy(1, CONST.POLICY.TYPE.TEAM),
                    id: policyID,
                    role: CONST.POLICY.ROLE.ADMIN,
                    approvalMode: CONST.POLICY.APPROVAL_MODE.ADVANCED,
                    approver: 'someoneelse@policy.com',
                    employeeList: {
                        'employee@policy.com': {email: 'employee@policy.com', submitsTo: 'someoneelse@policy.com'},
                    },
                },
            };

            // Without a report awaiting approval, the workflow gate hides the suggestion.
            const withoutReport = SearchUIUtils.getSuggestedSearchesVisibility(adminEmail, {}, policies, undefined, false);
            expect(withoutReport.visibility.approve).toBe(false);

            // A report awaiting the user's approval surfaces the suggestion regardless of workflow membership.
            const withReport = SearchUIUtils.getSuggestedSearchesVisibility(adminEmail, {}, policies, undefined, true);
            expect(withReport.visibility.approve).toBe(true);
        });

        test('Should not throw when employeeList contains a null entry', () => {
            // Given an approval-enabled policy whose employeeList holds a null entry, which Onyx can leave behind when
            // several policy updates are applied in one batch
            const policies: OnyxCollection<OnyxTypes.Policy> = {
                [`policy_${policyID}`]: {
                    ...createRandomPolicy(1, CONST.POLICY.TYPE.TEAM),
                    id: policyID,
                    role: CONST.POLICY.ROLE.USER,
                    approvalMode: CONST.POLICY.APPROVAL_MODE.ADVANCED,
                    approver: 'someoneelse@policy.com',
                    employeeList: {
                        // eslint-disable-next-line @typescript-eslint/no-unsafe-type-assertion -- This entry deliberately exercises the runtime guard for a null employee.
                        'removed@policy.com': null as unknown as OnyxTypes.PolicyEmployee,
                        'employee@policy.com': {email: 'employee@policy.com', submitsTo: adminEmail},
                    },
                },
            };

            // When the suggested searches visibility is computed
            const getVisibility = () => SearchUIUtils.getSuggestedSearchesVisibility(adminEmail, {}, policies, undefined);

            // Then it skips the null entry instead of crashing, and still finds the member who submits to the user
            expect(getVisibility).not.toThrow();
            expect(getVisibility().visibility.approve).toBe(true);
        });

        test('Should show Top Categories when areCategoriesEnabled is true', () => {
            const policyKey = `policy_${policyID}`;

            const policies: OnyxCollection<OnyxTypes.Policy> = {
                [policyKey]: createMock<OnyxTypes.Policy>({
                    id: policyID,
                    type: CONST.POLICY.TYPE.TEAM,
                    role: CONST.POLICY.ROLE.ADMIN,
                    areCategoriesEnabled: true,
                }),
            };

            const response = SearchUIUtils.getSuggestedSearchesVisibility(adminEmail, {}, policies, undefined);
            expect(response.visibility.topCategories).toBe(true);
        });

        test('Should hide Top Categories when areCategoriesEnabled is false', () => {
            const policyKey = `policy_${policyID}`;

            const policies: OnyxCollection<OnyxTypes.Policy> = {
                [policyKey]: createMock<OnyxTypes.Policy>({
                    id: policyID,
                    type: CONST.POLICY.TYPE.TEAM,
                    role: CONST.POLICY.ROLE.ADMIN,
                    areCategoriesEnabled: false,
                }),
            };

            const response = SearchUIUtils.getSuggestedSearchesVisibility(adminEmail, {}, policies, undefined);
            expect(response.visibility.topCategories).toBe(false);
        });

        test('Should not show Top Categories when areCategoriesEnabled is undefined', () => {
            const policyKey = `policy_${policyID}`;

            const policies: OnyxCollection<OnyxTypes.Policy> = {
                [policyKey]: createMock<OnyxTypes.Policy>({
                    id: policyID,
                    type: CONST.POLICY.TYPE.TEAM,
                    role: CONST.POLICY.ROLE.ADMIN,
                    areCategoriesEnabled: undefined,
                }),
            };

            const response = SearchUIUtils.getSuggestedSearchesVisibility(adminEmail, {}, policies, undefined);
            expect(response.visibility.topCategories).toBe(false);
        });

        test('Should not show Top Categories for free policies even if categories are enabled', () => {
            const policyKey = `policy_${policyID}`;

            const policies: OnyxCollection<OnyxTypes.Policy> = {
                [policyKey]: createMock<OnyxTypes.Policy>({
                    id: policyID,
                    type: CONST.POLICY.TYPE.PERSONAL,
                    role: CONST.POLICY.ROLE.ADMIN,
                    areCategoriesEnabled: true,
                }),
            };

            const response = SearchUIUtils.getSuggestedSearchesVisibility(adminEmail, {}, policies, undefined);
            expect(response.visibility.topCategories).toBe(false);
        });

        test('Should set hasEligibleGroupPolicies only for group workspaces', () => {
            const groupPolicies: OnyxCollection<OnyxTypes.Policy> = {
                [`policy_${policyID}`]: createMock<OnyxTypes.Policy>({
                    id: policyID,
                    type: CONST.POLICY.TYPE.TEAM,
                    role: CONST.POLICY.ROLE.ADMIN,
                }),
            };

            const personalPolicies: OnyxCollection<OnyxTypes.Policy> = {
                [`policy_${policyID}`]: createMock<OnyxTypes.Policy>({
                    id: policyID,
                    type: CONST.POLICY.TYPE.PERSONAL,
                    role: CONST.POLICY.ROLE.ADMIN,
                }),
            };

            const groupResponse = SearchUIUtils.getSuggestedSearchesVisibility(adminEmail, {}, groupPolicies, undefined);
            const personalResponse = SearchUIUtils.getSuggestedSearchesVisibility(adminEmail, {}, personalPolicies, undefined);

            expect(groupResponse.hasEligibleGroupPolicies).toBe(true);
            expect(personalResponse.hasEligibleGroupPolicies).toBe(false);
        });

        test('Should keep deleted group workspaces eligible when they still have errors', () => {
            const policies: OnyxCollection<OnyxTypes.Policy> = {
                [`policy_${policyID}`]: createMock<OnyxTypes.Policy>({
                    id: policyID,
                    type: CONST.POLICY.TYPE.TEAM,
                    role: CONST.POLICY.ROLE.ADMIN,
                    pendingAction: CONST.RED_BRICK_ROAD_PENDING_ACTION.DELETE,
                    errors: {name: 'Workspace still has an error'},
                }),
            };

            const response = SearchUIUtils.getSuggestedSearchesVisibility(adminEmail, {}, policies, undefined);

            expect(response.hasEligibleGroupPolicies).toBe(true);
        });

        test('Should show Top Categories if at least one policy has categories enabled', () => {
            const policies: OnyxCollection<OnyxTypes.Policy> = {
                policyOne: createMock<OnyxTypes.Policy>({
                    id: 'policyOne',
                    type: CONST.POLICY.TYPE.TEAM,
                    role: CONST.POLICY.ROLE.ADMIN,
                    areCategoriesEnabled: false,
                }),
                policyTwo: createMock<OnyxTypes.Policy>({
                    id: 'policyTwo',
                    type: CONST.POLICY.TYPE.TEAM,
                    role: CONST.POLICY.ROLE.ADMIN,
                    areCategoriesEnabled: true,
                }),
            };

            const response = SearchUIUtils.getSuggestedSearchesVisibility(adminEmail, {}, policies, undefined);
            expect(response.visibility.topCategories).toBe(true);
        });

        test('Should hide Top Categories if all policies have categories disabled', () => {
            const policies: OnyxCollection<OnyxTypes.Policy> = {
                policyOne: createMock<OnyxTypes.Policy>({
                    id: 'policyOne',
                    type: CONST.POLICY.TYPE.TEAM,
                    role: CONST.POLICY.ROLE.ADMIN,
                    areCategoriesEnabled: false,
                }),
                policyTwo: createMock<OnyxTypes.Policy>({
                    id: 'policyTwo',
                    type: CONST.POLICY.TYPE.TEAM,
                    role: CONST.POLICY.ROLE.ADMIN,
                    areCategoriesEnabled: false,
                }),
            };

            const response = SearchUIUtils.getSuggestedSearchesVisibility(adminEmail, {}, policies, undefined);
            expect(response.visibility.topCategories).toBe(false);
        });

        test('Should show Violations by submitter for Admin on a Control policy with rules and 2+ members', () => {
            const policies: OnyxCollection<OnyxTypes.Policy> = {
                [`policy_${policyID}`]: createMock<OnyxTypes.Policy>({
                    id: policyID,
                    type: CONST.POLICY.TYPE.CORPORATE,
                    role: CONST.POLICY.ROLE.ADMIN,
                    areRulesEnabled: true,
                    employeeList: {
                        'employee1@policy.com': {email: 'employee1@policy.com'},
                        'employee2@policy.com': {email: 'employee2@policy.com'},
                    },
                }),
            };

            const response = SearchUIUtils.getSuggestedSearchesVisibility(adminEmail, {}, policies, undefined);
            expect(response.visibility[CONST.SEARCH.SEARCH_KEYS.VIOLATIONS_BY_SUBMITTER]).toBe(true);
        });

        test('Should show Violations by submitter for Auditor on a Control policy with rules and 2+ members', () => {
            const auditorEmail = 'auditor@policy.com';
            const policies: OnyxCollection<OnyxTypes.Policy> = {
                [`policy_${policyID}`]: createMock<OnyxTypes.Policy>({
                    id: policyID,
                    type: CONST.POLICY.TYPE.CORPORATE,
                    role: CONST.POLICY.ROLE.AUDITOR,
                    areRulesEnabled: true,
                    employeeList: {
                        'employee1@policy.com': {email: 'employee1@policy.com'},
                        'employee2@policy.com': {email: 'employee2@policy.com'},
                    },
                }),
            };

            const response = SearchUIUtils.getSuggestedSearchesVisibility(auditorEmail, {}, policies, undefined);
            expect(response.visibility[CONST.SEARCH.SEARCH_KEYS.VIOLATIONS_BY_SUBMITTER]).toBe(true);
        });

        test('Should hide Violations by submitter for User role even on a Control policy with rules', () => {
            const policies: OnyxCollection<OnyxTypes.Policy> = {
                [`policy_${policyID}`]: createMock<OnyxTypes.Policy>({
                    id: policyID,
                    type: CONST.POLICY.TYPE.CORPORATE,
                    role: CONST.POLICY.ROLE.USER,
                    areRulesEnabled: true,
                    employeeList: {
                        'employee1@policy.com': {email: 'employee1@policy.com'},
                        'employee2@policy.com': {email: 'employee2@policy.com'},
                    },
                }),
            };

            const response = SearchUIUtils.getSuggestedSearchesVisibility('user@policy.com', {}, policies, undefined);
            expect(response.visibility[CONST.SEARCH.SEARCH_KEYS.VIOLATIONS_BY_SUBMITTER]).toBe(false);
        });

        test('Should hide Violations by submitter when rules are disabled', () => {
            const policies: OnyxCollection<OnyxTypes.Policy> = {
                [`policy_${policyID}`]: createMock<OnyxTypes.Policy>({
                    id: policyID,
                    type: CONST.POLICY.TYPE.CORPORATE,
                    role: CONST.POLICY.ROLE.ADMIN,
                    areRulesEnabled: false,
                    employeeList: {
                        'employee1@policy.com': {email: 'employee1@policy.com'},
                        'employee2@policy.com': {email: 'employee2@policy.com'},
                    },
                }),
            };

            const response = SearchUIUtils.getSuggestedSearchesVisibility(adminEmail, {}, policies, undefined);
            expect(response.visibility[CONST.SEARCH.SEARCH_KEYS.VIOLATIONS_BY_SUBMITTER]).toBe(false);
        });

        test('Should hide Violations by submitter for Collect/Team policies even when areRulesEnabled is true', () => {
            const policies: OnyxCollection<OnyxTypes.Policy> = {
                [`policy_${policyID}`]: createMock<OnyxTypes.Policy>({
                    id: policyID,
                    type: CONST.POLICY.TYPE.TEAM,
                    role: CONST.POLICY.ROLE.ADMIN,
                    areRulesEnabled: true,
                    employeeList: {
                        'employee1@policy.com': {email: 'employee1@policy.com'},
                        'employee2@policy.com': {email: 'employee2@policy.com'},
                    },
                }),
            };

            const response = SearchUIUtils.getSuggestedSearchesVisibility(adminEmail, {}, policies, undefined);
            expect(response.visibility[CONST.SEARCH.SEARCH_KEYS.VIOLATIONS_BY_SUBMITTER]).toBe(false);
        });

        test('Should hide Violations by submitter for migrated Control workspaces when category data is not supplied', () => {
            const policies: OnyxCollection<OnyxTypes.Policy> = {
                [`policy_${policyID}`]: createMock<OnyxTypes.Policy>({
                    id: policyID,
                    type: CONST.POLICY.TYPE.CORPORATE,
                    role: CONST.POLICY.ROLE.ADMIN,
                    areRulesEnabled: undefined,
                    employeeList: {
                        'employee1@policy.com': {email: 'employee1@policy.com'},
                        'employee2@policy.com': {email: 'employee2@policy.com'},
                    },
                }),
            };

            const response = SearchUIUtils.getSuggestedSearchesVisibility(adminEmail, {}, policies, undefined);
            expect(response.visibility[CONST.SEARCH.SEARCH_KEYS.VIOLATIONS_BY_SUBMITTER]).toBe(false);
        });

        test('Should show Violations by submitter for migrated Control workspaces with Classic category rules', () => {
            const policies: OnyxCollection<OnyxTypes.Policy> = {
                [`policy_${policyID}`]: createMock<OnyxTypes.Policy>({
                    id: policyID,
                    type: CONST.POLICY.TYPE.CORPORATE,
                    role: CONST.POLICY.ROLE.ADMIN,
                    areRulesEnabled: undefined,
                    employeeList: {
                        'employee1@policy.com': {email: 'employee1@policy.com'},
                        'employee2@policy.com': {email: 'employee2@policy.com'},
                    },
                }),
            };
            const policyCategories: OnyxCollection<OnyxTypes.PolicyCategories> = {
                [`${ONYXKEYS.COLLECTION.POLICY_CATEGORIES}${policyID}`]: {
                    Travel: {name: 'Travel', enabled: true, maxExpenseAmount: 50000},
                },
            };

            const response = SearchUIUtils.getSuggestedSearchesVisibility(adminEmail, {}, policies, undefined, false, false, policyCategories);
            expect(response.visibility[CONST.SEARCH.SEARCH_KEYS.VIOLATIONS_BY_SUBMITTER]).toBe(true);
        });

        test('Should hide Violations by submitter for migrated Control workspaces with no category rules', () => {
            const policies: OnyxCollection<OnyxTypes.Policy> = {
                [`policy_${policyID}`]: createMock<OnyxTypes.Policy>({
                    id: policyID,
                    type: CONST.POLICY.TYPE.CORPORATE,
                    role: CONST.POLICY.ROLE.ADMIN,
                    areRulesEnabled: undefined,
                    employeeList: {
                        'employee1@policy.com': {email: 'employee1@policy.com'},
                        'employee2@policy.com': {email: 'employee2@policy.com'},
                    },
                }),
            };
            const policyCategories: OnyxCollection<OnyxTypes.PolicyCategories> = {
                [`${ONYXKEYS.COLLECTION.POLICY_CATEGORIES}${policyID}`]: {
                    Travel: {name: 'Travel', enabled: true},
                },
            };

            const response = SearchUIUtils.getSuggestedSearchesVisibility(adminEmail, {}, policies, undefined, false, false, policyCategories);
            expect(response.visibility[CONST.SEARCH.SEARCH_KEYS.VIOLATIONS_BY_SUBMITTER]).toBe(false);
        });

        test('Should hide Violations by submitter when the workspace has fewer than 2 members', () => {
            const policies: OnyxCollection<OnyxTypes.Policy> = {
                [`policy_${policyID}`]: createMock<OnyxTypes.Policy>({
                    id: policyID,
                    type: CONST.POLICY.TYPE.CORPORATE,
                    role: CONST.POLICY.ROLE.ADMIN,
                    areRulesEnabled: true,
                    employeeList: {
                        'employee1@policy.com': {email: 'employee1@policy.com'},
                    },
                }),
            };

            const response = SearchUIUtils.getSuggestedSearchesVisibility(adminEmail, {}, policies, undefined);
            expect(response.visibility[CONST.SEARCH.SEARCH_KEYS.VIOLATIONS_BY_SUBMITTER]).toBe(false);
        });

        test('Should show Spend Over Time for Admin role in paid policy', () => {
            const policyKey = `policy_${policyID}`;

            const policies: OnyxCollection<OnyxTypes.Policy> = {
                [policyKey]: createMock<OnyxTypes.Policy>({
                    id: policyID,
                    type: CONST.POLICY.TYPE.TEAM,
                    role: CONST.POLICY.ROLE.ADMIN,
                }),
            };

            const response = SearchUIUtils.getSuggestedSearchesVisibility(adminEmail, {}, policies, undefined);
            expect(response.visibility.spendOverTime).toBe(true);
        });

        test('Should show Spend Over Time for Auditor role in paid policy', () => {
            const policyKey = `policy_${policyID}`;

            const policies: OnyxCollection<OnyxTypes.Policy> = {
                [policyKey]: createMock<OnyxTypes.Policy>({
                    id: policyID,
                    type: CONST.POLICY.TYPE.TEAM,
                    role: CONST.POLICY.ROLE.AUDITOR,
                }),
            };

            const response = SearchUIUtils.getSuggestedSearchesVisibility('auditor@policy.com', {}, policies, undefined);
            expect(response.visibility.spendOverTime).toBe(true);
        });

        test('Should show Spend Over Time for Approver role in paid policy', () => {
            const policyKey = `policy_${policyID}`;

            const policies: OnyxCollection<OnyxTypes.Policy> = {
                [policyKey]: createMock<OnyxTypes.Policy>({
                    id: policyID,
                    type: CONST.POLICY.TYPE.TEAM,
                    approver: approverEmail,
                }),
            };

            const response = SearchUIUtils.getSuggestedSearchesVisibility(approverEmail, {}, policies, undefined);
            expect(response.visibility.spendOverTime).toBe(true);
        });

        test('Should hide Spend Over Time for User role in paid policy', () => {
            const policyKey = `policy_${policyID}`;

            const policies: OnyxCollection<OnyxTypes.Policy> = {
                [policyKey]: createMock<OnyxTypes.Policy>({
                    id: policyID,
                    type: CONST.POLICY.TYPE.TEAM,
                    role: CONST.POLICY.ROLE.USER,
                }),
            };

            const response = SearchUIUtils.getSuggestedSearchesVisibility('user@policy.com', {}, policies, undefined);
            expect(response.visibility.spendOverTime).toBe(false);
        });

        test('Should hide Spend Over Time for free policies even with Admin role', () => {
            const policyKey = `policy_${policyID}`;

            const policies: OnyxCollection<OnyxTypes.Policy> = {
                [policyKey]: createMock<OnyxTypes.Policy>({
                    id: policyID,
                    type: CONST.POLICY.TYPE.PERSONAL,
                    role: CONST.POLICY.ROLE.ADMIN,
                }),
            };

            const response = SearchUIUtils.getSuggestedSearchesVisibility(adminEmail, {}, policies, undefined);
            expect(response.visibility.spendOverTime).toBe(false);
        });

        test('Should show Spend Over Time if at least one policy has Admin/Auditor/Approver role', () => {
            const policies: OnyxCollection<OnyxTypes.Policy> = {
                policyOne: createMock<OnyxTypes.Policy>({
                    id: 'policyOne',
                    type: CONST.POLICY.TYPE.TEAM,
                    role: CONST.POLICY.ROLE.USER,
                }),
                policyTwo: createMock<OnyxTypes.Policy>({
                    id: 'policyTwo',
                    type: CONST.POLICY.TYPE.TEAM,
                    role: CONST.POLICY.ROLE.ADMIN,
                }),
            };

            const response = SearchUIUtils.getSuggestedSearchesVisibility(adminEmail, {}, policies, undefined);
            expect(response.visibility.spendOverTime).toBe(true);
        });

        test('Should hide Spend Over Time if all policies have User role', () => {
            const policies: OnyxCollection<OnyxTypes.Policy> = {
                policyOne: createMock<OnyxTypes.Policy>({
                    id: 'policyOne',
                    type: CONST.POLICY.TYPE.TEAM,
                    role: CONST.POLICY.ROLE.USER,
                }),
                policyTwo: createMock<OnyxTypes.Policy>({
                    id: 'policyTwo',
                    type: CONST.POLICY.TYPE.TEAM,
                    role: CONST.POLICY.ROLE.USER,
                }),
            };

            const response = SearchUIUtils.getSuggestedSearchesVisibility('user@policy.com', {}, policies, undefined);
            expect(response.visibility.spendOverTime).toBe(false);
        });

        test('Should return Spend Over Time search with correct properties', () => {
            const suggestedSearches = SearchUIUtils.getSuggestedSearches(adminAccountID, undefined);
            const spendOverTimeSearch = suggestedSearches[CONST.SEARCH.SEARCH_KEYS.SPEND_OVER_TIME];

            expect(spendOverTimeSearch).toBeDefined();
            expect(spendOverTimeSearch.key).toBe(CONST.SEARCH.SEARCH_KEYS.SPEND_OVER_TIME);
            expect(spendOverTimeSearch.translationPath).toBe('search.spendOverTime');
            expect(spendOverTimeSearch.type).toBe(CONST.SEARCH.DATA_TYPES.EXPENSE);
            expect(spendOverTimeSearch.icon).toBe('CalendarSolid');
        });

        test('Should return Spend Over Time search query with correct parameters', () => {
            const suggestedSearches = SearchUIUtils.getSuggestedSearches(adminAccountID, undefined);
            const spendOverTimeSearch = suggestedSearches[CONST.SEARCH.SEARCH_KEYS.SPEND_OVER_TIME];
            const searchQueryJSON = spendOverTimeSearch.searchQueryJSON;

            expect(searchQueryJSON).toBeDefined();
            expect(searchQueryJSON?.type).toBe(CONST.SEARCH.DATA_TYPES.EXPENSE);
            expect(searchQueryJSON?.groupBy).toBe(CONST.SEARCH.GROUP_BY.MONTH);

            // Check that date filter with year-to-date preset exists in flatFilters
            const dateFilter = searchQueryJSON?.flatFilters?.find((filter) => filter.key === CONST.SEARCH.SYNTAX_FILTER_KEYS.DATE);
            expect(dateFilter).toBeDefined();
            expect(dateFilter?.filters?.some((f) => f.value === CONST.SEARCH.DATE_PRESETS.LAST_12_MONTHS)).toBe(true);

            expect(searchQueryJSON?.view).toBe(CONST.SEARCH.VIEW.LINE);
            expect(searchQueryJSON?.sortBy).toBe(CONST.SEARCH.TABLE_COLUMNS.GROUP_MONTH);
            expect(searchQueryJSON?.sortOrder).toBe(CONST.SEARCH.SORT_ORDER.ASC);
        });

        test('Should return Spend Over Time search with valid hash', () => {
            const suggestedSearches = SearchUIUtils.getSuggestedSearches(adminAccountID, undefined);
            const spendOverTimeSearch = suggestedSearches[CONST.SEARCH.SEARCH_KEYS.SPEND_OVER_TIME];

            expect(spendOverTimeSearch.hash).toBeGreaterThan(0);
            expect(spendOverTimeSearch.similarSearchHash).toBeGreaterThan(0);
        });

        test('Should return Spend Over Time search query string with correct format', () => {
            const suggestedSearches = SearchUIUtils.getSuggestedSearches(adminAccountID, undefined);
            const spendOverTimeSearch = suggestedSearches[CONST.SEARCH.SEARCH_KEYS.SPEND_OVER_TIME];
            const searchQuery = spendOverTimeSearch.searchQuery;

            expect(searchQuery).toContain(`type:${CONST.SEARCH.DATA_TYPES.EXPENSE}`);
            expect(searchQuery).toContain(`groupBy:${CONST.SEARCH.GROUP_BY.MONTH}`);
            expect(searchQuery).toContain(`date:${CONST.SEARCH.DATE_PRESETS.LAST_12_MONTHS}`);
            expect(searchQuery).toContain(`view:${CONST.SEARCH.VIEW.LINE}`);
            expect(searchQuery).toContain(`sortBy:${CONST.SEARCH.TABLE_COLUMNS.GROUP_MONTH}`);
            expect(searchQuery).toContain(`sortOrder:${CONST.SEARCH.SORT_ORDER.ASC}`);
        });

        test('Should return Top Merchants search query with pie view', () => {
            const suggestedSearches = SearchUIUtils.getSuggestedSearches(adminAccountID, undefined);
            const topMerchantsSearch = suggestedSearches[CONST.SEARCH.SEARCH_KEYS.TOP_MERCHANTS];

            expect(topMerchantsSearch).toBeDefined();
            const searchQueryJSON = topMerchantsSearch.searchQueryJSON;

            expect(searchQueryJSON).toBeDefined();
            expect(searchQueryJSON?.view).toBe(CONST.SEARCH.VIEW.PIE);
        });

        test('Should return Top Merchants search query string with pie view', () => {
            const suggestedSearches = SearchUIUtils.getSuggestedSearches(adminAccountID, undefined);
            const topMerchantsSearch = suggestedSearches[CONST.SEARCH.SEARCH_KEYS.TOP_MERCHANTS];

            expect(topMerchantsSearch).toBeDefined();
            const searchQuery = topMerchantsSearch.searchQuery;

            expect(searchQuery).toContain(`view:${CONST.SEARCH.VIEW.PIE}`);
        });

        test('Should show Top Spenders for workflow approver (submitsTo) in paid policy', () => {
            const workflowApproverEmail = 'workflow-approver@policy.com';
            const policyKey = `policy_${policyID}`;

            const policies: OnyxCollection<OnyxTypes.Policy> = {
                [policyKey]: createMock<OnyxTypes.Policy>({
                    id: policyID,
                    type: CONST.POLICY.TYPE.TEAM,
                    approver: 'someone-else@policy.com',
                    employeeList: {
                        'employee1@policy.com': {submitsTo: workflowApproverEmail, forwardsTo: ''},
                        'employee2@policy.com': {submitsTo: '', forwardsTo: ''},
                    },
                }),
            };

            const response = SearchUIUtils.getSuggestedSearchesVisibility(workflowApproverEmail, {}, policies, undefined);
            expect(response.visibility.topSpenders).toBe(true);
        });

        test('Should show Spend Over Time for workflow approver (forwardsTo) in paid policy', () => {
            const workflowApproverEmail = 'workflow-approver@policy.com';
            const policyKey = `policy_${policyID}`;

            const policies: OnyxCollection<OnyxTypes.Policy> = {
                [policyKey]: createMock<OnyxTypes.Policy>({
                    id: policyID,
                    type: CONST.POLICY.TYPE.TEAM,
                    approver: 'someone-else@policy.com',
                    employeeList: {
                        'employee1@policy.com': {submitsTo: '', forwardsTo: workflowApproverEmail},
                        'employee2@policy.com': {submitsTo: '', forwardsTo: ''},
                    },
                }),
            };

            const response = SearchUIUtils.getSuggestedSearchesVisibility(workflowApproverEmail, {}, policies, undefined);
            expect(response.visibility.spendOverTime).toBe(true);
        });

        test('Should hide Top Spenders for regular member who is not a workflow approver', () => {
            const regularEmail = 'regular@policy.com';
            const policyKey = `policy_${policyID}`;

            const policies: OnyxCollection<OnyxTypes.Policy> = {
                [policyKey]: createMock<OnyxTypes.Policy>({
                    id: policyID,
                    type: CONST.POLICY.TYPE.TEAM,
                    approver: 'someone-else@policy.com',
                    employeeList: {
                        'employee1@policy.com': {submitsTo: 'someone-else@policy.com', forwardsTo: ''},
                        [regularEmail]: {submitsTo: '', forwardsTo: ''},
                    },
                }),
            };

            const response = SearchUIUtils.getSuggestedSearchesVisibility(regularEmail, {}, policies, undefined);
            expect(response.visibility.topSpenders).toBe(false);
        });

        test('Should show Unapproved Cash for Auditor role in paid policy with approvals and payments enabled', () => {
            const auditorEmail = 'auditor@policy.com';
            const policyKey = `policy_${policyID}`;

            const policies: OnyxCollection<OnyxTypes.Policy> = {
                [policyKey]: createMock<OnyxTypes.Policy>({
                    id: policyID,
                    type: CONST.POLICY.TYPE.TEAM,
                    role: CONST.POLICY.ROLE.AUDITOR,
                    approvalMode: CONST.POLICY.APPROVAL_MODE.ADVANCED,
                }),
            };

            const response = SearchUIUtils.getSuggestedSearchesVisibility(auditorEmail, {}, policies, undefined);
            expect(response.visibility.unapprovedCash).toBe(true);
        });

        test('Should show Unapproved Card for Auditor role in paid policy with approvals enabled and a default Expensify card', () => {
            const auditorEmail = 'auditor@policy.com';
            const policyKey = `policy_${policyID}`;

            const policies: OnyxCollection<OnyxTypes.Policy> = {
                [policyKey]: createMock<OnyxTypes.Policy>({
                    id: policyID,
                    type: CONST.POLICY.TYPE.TEAM,
                    role: CONST.POLICY.ROLE.AUDITOR,
                    approvalMode: CONST.POLICY.APPROVAL_MODE.ADVANCED,
                }),
            };

            const response = SearchUIUtils.getSuggestedSearchesVisibility(auditorEmail, {}, policies, mockDefaultExpensifyCard);
            expect(response.visibility.unapprovedCard).toBe(true);
        });

        test('Should show Reconciliation for Auditor role in paid policy with Expensify Cards enabled', () => {
            const auditorEmail = 'auditor@policy.com';
            const policyKey = `policy_${policyID}`;

            const policies: OnyxCollection<OnyxTypes.Policy> = {
                [policyKey]: createMock<OnyxTypes.Policy>({
                    id: policyID,
                    type: CONST.POLICY.TYPE.TEAM,
                    role: CONST.POLICY.ROLE.AUDITOR,
                    areExpensifyCardsEnabled: true,
                }),
            };

            const response = SearchUIUtils.getSuggestedSearchesVisibility(auditorEmail, {}, policies, undefined);
            expect(response.visibility.reconciliation).toBe(true);
        });

        test('Should hide Unapproved Cash, Unapproved Card, and Reconciliation for User role even when prerequisites are met', () => {
            const userEmail = 'user@policy.com';
            const policyKey = `policy_${policyID}`;

            const policies: OnyxCollection<OnyxTypes.Policy> = {
                [policyKey]: createMock<OnyxTypes.Policy>({
                    id: policyID,
                    type: CONST.POLICY.TYPE.TEAM,
                    role: CONST.POLICY.ROLE.USER,
                    approvalMode: CONST.POLICY.APPROVAL_MODE.ADVANCED,
                    areExpensifyCardsEnabled: true,
                }),
            };

            const response = SearchUIUtils.getSuggestedSearchesVisibility(userEmail, {}, policies, mockDefaultExpensifyCard);
            expect(response.visibility.unapprovedCash).toBe(false);
            expect(response.visibility.unapprovedCard).toBe(false);
            expect(response.visibility.reconciliation).toBe(false);
        });

        test('Should still show Unapproved Cash, Unapproved Card, and Reconciliation for Admin role when prerequisites are met (regression)', () => {
            const policyKey = `policy_${policyID}`;

            const policies: OnyxCollection<OnyxTypes.Policy> = {
                [policyKey]: createMock<OnyxTypes.Policy>({
                    id: policyID,
                    type: CONST.POLICY.TYPE.TEAM,
                    role: CONST.POLICY.ROLE.ADMIN,
                    approvalMode: CONST.POLICY.APPROVAL_MODE.ADVANCED,
                    areExpensifyCardsEnabled: true,
                }),
            };

            const response = SearchUIUtils.getSuggestedSearchesVisibility(adminEmail, {}, policies, mockDefaultExpensifyCard);
            expect(response.visibility.unapprovedCash).toBe(true);
            expect(response.visibility.unapprovedCard).toBe(true);
            expect(response.visibility.reconciliation).toBe(true);
        });

        test('Should show Statements for an Expensify Card-only paid workspace (Expensify Cards enabled, no company card feed, default Expensify card present)', () => {
            const policies: OnyxCollection<OnyxTypes.Policy> = {
                [`policy_${policyID}`]: {
                    ...createRandomPolicy(1, CONST.POLICY.TYPE.TEAM),
                    id: policyID,
                    role: CONST.POLICY.ROLE.ADMIN,
                    areExpensifyCardsEnabled: true,
                    areCompanyCardsEnabled: false,
                },
            };

            const defaultExpensifyCard: CardFeedForDisplay = {
                id: 'fund1_Expensify Card',
                feed: 'Expensify Card',
                fundID: 'fund1',
                name: 'Expensify Card',
            };

            const response = SearchUIUtils.getSuggestedSearchesVisibility(adminEmail, {}, policies, defaultExpensifyCard);
            expect(response.visibility.statements).toBe(true);
        });

        test('Should hide Statements for an Expensify Card-only paid workspace when there is no Expensify card feed', () => {
            const policies: OnyxCollection<OnyxTypes.Policy> = {
                [`policy_${policyID}`]: {
                    ...createRandomPolicy(1, CONST.POLICY.TYPE.TEAM),
                    id: policyID,
                    role: CONST.POLICY.ROLE.ADMIN,
                    areExpensifyCardsEnabled: true,
                    areCompanyCardsEnabled: false,
                },
            };

            const response = SearchUIUtils.getSuggestedSearchesVisibility(adminEmail, {}, policies, undefined);
            expect(response.visibility.statements).toBe(false);
        });

        test('Should still show Statements for a company-card paid workspace with a card feed (regression)', () => {
            const policies: OnyxCollection<OnyxTypes.Policy> = {
                [`policy_${policyID}`]: {
                    ...createRandomPolicy(1, CONST.POLICY.TYPE.TEAM),
                    id: policyID,
                    role: CONST.POLICY.ROLE.ADMIN,
                    areCompanyCardsEnabled: true,
                },
            };

            const cardFeedsByPolicy: Record<string, CardFeedForDisplay[]> = {
                [policyID]: [
                    {
                        id: 'fund1_oauth.chase.com',
                        feed: 'oauth.chase.com',
                        fundID: 'fund1',
                        name: 'Chase',
                    },
                ],
            };

            const response = SearchUIUtils.getSuggestedSearchesVisibility(adminEmail, cardFeedsByPolicy, policies, undefined);
            expect(response.visibility.statements).toBe(true);
        });

        test('Should show Statements when a domain card feed is linked via linkedPolicyIDs but areCompanyCardsEnabled is false on the policy summary', () => {
            const policies: OnyxCollection<OnyxTypes.Policy> = {
                [`policy_${policyID}`]: {
                    ...createRandomPolicy(1, CONST.POLICY.TYPE.TEAM),
                    id: policyID,
                    role: CONST.POLICY.ROLE.ADMIN,
                    areCompanyCardsEnabled: false,
                    areExpensifyCardsEnabled: false,
                },
            };

            const cardFeedsByPolicy: Record<string, CardFeedForDisplay[]> = {
                [policyID]: [
                    {
                        id: 'fund1_oauth.chase.com',
                        feed: 'oauth.chase.com',
                        fundID: 'fund1',
                        linkedPolicyIDs: [policyID],
                        name: 'Chase',
                    },
                ],
            };

            const response = SearchUIUtils.getSuggestedSearchesVisibility(adminEmail, cardFeedsByPolicy, policies, undefined);
            expect(response.visibility.statements).toBe(true);
        });
    });

    describe('Test isApproveSuggestedByPolicies', () => {
        const createApprovalPolicy = (overrides: Partial<OnyxTypes.Policy>): OnyxCollection<OnyxTypes.Policy> => ({
            [`policy_${policyID}`]: {
                ...createRandomPolicy(1, CONST.POLICY.TYPE.TEAM),
                id: policyID,
                role: CONST.POLICY.ROLE.USER,
                owner: 'owner@policy.com',
                approvalMode: CONST.POLICY.APPROVAL_MODE.ADVANCED,
                approver: 'someoneelse@policy.com',
                employeeList: {},
                ...overrides,
            },
        });

        test('Should be true for the approver of a workspace with approvals on', () => {
            // Given a workspace with approvals on whose approver is the user
            const policies = createApprovalPolicy({approver: adminEmail});

            // When the workflows are checked for the user
            const isSuggested = SearchUIUtils.isApproveSuggestedByPolicies(policies, adminEmail);

            // Then the workflow alone lists Needs approval, as it does in the suggested searches
            expect(isSuggested).toBe(true);
            expect(SearchUIUtils.getSuggestedSearchesVisibility(adminEmail, {}, policies, undefined, false).visibility.approve).toBe(true);
        });

        test('Should be true when a member submits or forwards reports to the user', () => {
            // Given workspaces where the user is not the approver, but a member submits or forwards to them
            const submitsToPolicies = createApprovalPolicy({employeeList: {'employee@policy.com': {email: 'employee@policy.com', submitsTo: adminEmail}}});
            const forwardsToPolicies = createApprovalPolicy({employeeList: {'employee@policy.com': {email: 'employee@policy.com', forwardsTo: adminEmail}}});

            // When the workflows are checked for the user
            // Then both list Needs approval, since those reports reach the user through the workflow
            expect(SearchUIUtils.isApproveSuggestedByPolicies(submitsToPolicies, adminEmail)).toBe(true);
            expect(SearchUIUtils.isApproveSuggestedByPolicies(forwardsToPolicies, adminEmail)).toBe(true);
        });

        test('Should be false for a user outside the approval workflow', () => {
            // Given a workspace with approvals on where the user neither approves nor receives reports
            const policies = createApprovalPolicy({employeeList: {'employee@policy.com': {email: 'employee@policy.com', submitsTo: 'someoneelse@policy.com'}}});

            // When the workflows are checked for the user
            const isSuggested = SearchUIUtils.isApproveSuggestedByPolicies(policies, adminEmail);

            // Then no workflow lists Needs approval, so only a report awaiting the user can
            expect(isSuggested).toBe(false);
            expect(SearchUIUtils.getSuggestedSearchesVisibility(adminEmail, {}, policies, undefined, false).visibility.approve).toBe(false);
        });

        test('Should be false when approvals are optional or the workspace is personal', () => {
            // Given the user as the approver of a workspace without approvals, and of a personal workspace
            const optionalApprovalPolicies = createApprovalPolicy({approver: adminEmail, approvalMode: CONST.POLICY.APPROVAL_MODE.OPTIONAL});
            const personalPolicies = createApprovalPolicy({approver: adminEmail, type: CONST.POLICY.TYPE.PERSONAL});

            // When the workflows are checked for the user
            // Then neither lists Needs approval, since nothing is submitted for approval there
            expect(SearchUIUtils.isApproveSuggestedByPolicies(optionalApprovalPolicies, adminEmail)).toBe(false);
            expect(SearchUIUtils.isApproveSuggestedByPolicies(personalPolicies, adminEmail)).toBe(false);
        });

        test('Should be false without a user email or policies', () => {
            // Given a workspace whose approver is the user
            const policies = createApprovalPolicy({approver: adminEmail});

            // When the user email or the policies are not loaded yet
            // Then no workflow is matched, and a null policy left by Onyx is skipped
            expect(SearchUIUtils.isApproveSuggestedByPolicies(policies, undefined)).toBe(false);
            expect(SearchUIUtils.isApproveSuggestedByPolicies(undefined, adminEmail)).toBe(false);
            expect(SearchUIUtils.isApproveSuggestedByPolicies({[`policy_${policyID}`]: undefined}, adminEmail)).toBe(false);
        });
    });

    describe('Accounting card searches', () => {
        test.each(['fund1_oauth.chase.com', 'fund1_Expensify Card', undefined])('uses the same default feed for both card searches: %s', (feedID) => {
            // Given a resolved feed or no available feed
            const expected = feedID ? [feedID] : [];

            // When building both canned searches
            const searches = SearchUIUtils.getSuggestedSearches(adminAccountID, feedID);

            // Then both searches start on the same feed
            for (const searchKey of [CONST.SEARCH.SEARCH_KEYS.UNAPPROVED_CARD, CONST.SEARCH.SEARCH_KEYS.STATEMENTS]) {
                const filter = searches[searchKey].searchQueryJSON?.flatFilters.find(({key}) => key === CONST.SEARCH.SYNTAX_FILTER_KEYS.FEED);
                expect(filter?.filters.map(({value}) => value) ?? []).toEqual(expected);
            }
        });
    });

    describe('Test getSuggestedSearches sort defaults', () => {
        test('Should default Top Categories to sortBy groupTotal and sortOrder desc', () => {
            const suggestedSearches = SearchUIUtils.getSuggestedSearches(adminAccountID);
            const topCategories = suggestedSearches[CONST.SEARCH.SEARCH_KEYS.TOP_CATEGORIES];
            expect(topCategories.searchQueryJSON?.sortBy).toBe(CONST.SEARCH.TABLE_COLUMNS.GROUP_TOTAL);
            expect(topCategories.searchQueryJSON?.sortOrder).toBe(CONST.SEARCH.SORT_ORDER.DESC);
        });

        test('Should default Top Merchants to sortBy groupTotal and sortOrder desc', () => {
            const suggestedSearches = SearchUIUtils.getSuggestedSearches(adminAccountID);
            const topMerchants = suggestedSearches[CONST.SEARCH.SEARCH_KEYS.TOP_MERCHANTS];
            expect(topMerchants.searchQueryJSON?.sortBy).toBe(CONST.SEARCH.TABLE_COLUMNS.GROUP_TOTAL);
            expect(topMerchants.searchQueryJSON?.sortOrder).toBe(CONST.SEARCH.SORT_ORDER.DESC);
        });

        test('Should default Violations by submitter to sortBy groupExpenses and sortOrder desc', () => {
            const suggestedSearches = SearchUIUtils.getSuggestedSearches(adminAccountID);
            const violationsBySubmitter = suggestedSearches[CONST.SEARCH.SEARCH_KEYS.VIOLATIONS_BY_SUBMITTER];
            expect(violationsBySubmitter.searchQueryJSON?.sortBy).toBe(CONST.SEARCH.TABLE_COLUMNS.GROUP_EXPENSES);
            expect(violationsBySubmitter.searchQueryJSON?.sortOrder).toBe(CONST.SEARCH.SORT_ORDER.DESC);
        });
    });

    describe('Test getSuggestedSearches', () => {
        test('Should return Violations by submitter search with correct properties', () => {
            const suggestedSearches = SearchUIUtils.getSuggestedSearches(adminAccountID, undefined);
            const violationsBySubmitterSearch = suggestedSearches[CONST.SEARCH.SEARCH_KEYS.VIOLATIONS_BY_SUBMITTER];

            expect(violationsBySubmitterSearch).toBeDefined();
            expect(violationsBySubmitterSearch.key).toBe(CONST.SEARCH.SEARCH_KEYS.VIOLATIONS_BY_SUBMITTER);
            expect(violationsBySubmitterSearch.translationPath).toBe('search.tabs.violationsBySubmitter');
            expect(violationsBySubmitterSearch.type).toBe(CONST.SEARCH.DATA_TYPES.EXPENSE);
            expect(violationsBySubmitterSearch.icon).toBe('UserEye');
        });

        test('Should return Violations by submitter search query with correct parameters', () => {
            const suggestedSearches = SearchUIUtils.getSuggestedSearches(adminAccountID, undefined);
            const violationsBySubmitterSearch = suggestedSearches[CONST.SEARCH.SEARCH_KEYS.VIOLATIONS_BY_SUBMITTER];
            const searchQueryJSON = violationsBySubmitterSearch.searchQueryJSON;

            expect(searchQueryJSON).toBeDefined();
            expect(searchQueryJSON?.type).toBe(CONST.SEARCH.DATA_TYPES.EXPENSE);
            expect(searchQueryJSON?.groupBy).toBe(CONST.SEARCH.GROUP_BY.FROM);
            expect(searchQueryJSON?.view).toBe(CONST.SEARCH.VIEW.TABLE);
            expect(searchQueryJSON?.sortBy).toBe(CONST.SEARCH.TABLE_COLUMNS.GROUP_EXPENSES);
            expect(searchQueryJSON?.sortOrder).toBe(CONST.SEARCH.SORT_ORDER.DESC);

            const submittedFilter = searchQueryJSON?.flatFilters?.find((filter) => filter.key === CONST.SEARCH.SYNTAX_FILTER_KEYS.SUBMITTED);
            expect(submittedFilter).toBeDefined();
            expect(submittedFilter?.filters?.some((filter) => filter.value === CONST.SEARCH.DATE_PRESETS.LAST_MONTH)).toBe(true);

            const hasFilter = searchQueryJSON?.flatFilters?.find((filter) => filter.key === CONST.SEARCH.SYNTAX_FILTER_KEYS.HAS);
            expect(hasFilter).toBeDefined();
            expect(hasFilter?.filters?.some((filter) => filter.value === CONST.SEARCH.HAS_VALUES.SUBMITTED_VIOLATION)).toBe(true);

            expect(searchQueryJSON?.limit).toBe(CONST.SEARCH.TOP_SEARCH_LIMIT);
        });

        test('Should return Violations by submitter search query string with correct format', () => {
            const suggestedSearches = SearchUIUtils.getSuggestedSearches(adminAccountID, undefined);
            const violationsBySubmitterSearch = suggestedSearches[CONST.SEARCH.SEARCH_KEYS.VIOLATIONS_BY_SUBMITTER];
            const searchQuery = violationsBySubmitterSearch.searchQuery;

            expect(searchQuery).toContain(`type:${CONST.SEARCH.DATA_TYPES.EXPENSE}`);
            expect(searchQuery).toContain(`groupBy:${CONST.SEARCH.GROUP_BY.FROM}`);
            expect(searchQuery).toContain(`submitted:${CONST.SEARCH.DATE_PRESETS.LAST_MONTH}`);
            expect(searchQuery).toContain(`has:${CONST.SEARCH.HAS_VALUES.SUBMITTED_VIOLATION}`);
            expect(searchQuery).toContain(`view:${CONST.SEARCH.VIEW.TABLE}`);
            expect(searchQuery).toContain(`limit:${CONST.SEARCH.TOP_SEARCH_LIMIT}`);
            expect(searchQuery).toContain(`sortBy:${CONST.SEARCH.TABLE_COLUMNS.GROUP_EXPENSES}`);
            expect(searchQuery).toContain(`sortOrder:${CONST.SEARCH.SORT_ORDER.DESC}`);
        });

        test('Should return Violations by submitter search with valid hash', () => {
            const suggestedSearches = SearchUIUtils.getSuggestedSearches(adminAccountID, undefined);
            const violationsBySubmitterSearch = suggestedSearches[CONST.SEARCH.SEARCH_KEYS.VIOLATIONS_BY_SUBMITTER];

            expect(violationsBySubmitterSearch.hash).toBeGreaterThan(0);
            expect(violationsBySubmitterSearch.similarSearchHash).toBeGreaterThan(0);
        });
    });

    describe('Test getColumnsToShow', () => {
        test.each(['unchanged', 'enabled', 'disabled'])('Should keep Receipt before Type when column visibility is %s', (change) => {
            // Given the default expense layout, with Receipt before Type
            const defaultColumns = SearchUIUtils.getColumnsToShow({currentAccountID: 1, data: [], type: CONST.SEARCH.DATA_TYPES.EXPENSE});
            const selectableColumns = getCustomColumns(CONST.SEARCH.DATA_TYPES.EXPENSE);
            const visibleColumns = defaultColumns.filter((column): column is SearchCustomColumnIds => selectableColumns.some((selectableColumn) => selectableColumn === column));
            let expectedColumns = defaultColumns;
            if (change === 'enabled') {
                visibleColumns.push(CONST.SEARCH.TABLE_COLUMNS.MCC);
                expectedColumns = [...defaultColumns, CONST.SEARCH.TABLE_COLUMNS.MCC];
            } else if (change === 'disabled') {
                visibleColumns.splice(visibleColumns.indexOf(CONST.SEARCH.TABLE_COLUMNS.STATUS), 1);
                expectedColumns = defaultColumns.filter((column) => column !== CONST.SEARCH.TABLE_COLUMNS.STATUS);
            }

            // When the editor saves without reordering columns, Type is omitted because it is not selectable
            const columns = SearchUIUtils.getColumnsToShow({currentAccountID: 1, data: [], visibleColumns, type: CONST.SEARCH.DATA_TYPES.EXPENSE});

            // Then changing visibility or saving an unchanged selection leaves every other column in place
            expect(columns).toEqual(expectedColumns);
            expect(columns.slice(0, 2)).toEqual([CONST.SEARCH.TABLE_COLUMNS.RECEIPT, CONST.SEARCH.TABLE_COLUMNS.TYPE]);
        });

        test.each([
            [CONST.SEARCH.TABLE_COLUMNS.DATE, CONST.SEARCH.TABLE_COLUMNS.TOTAL_AMOUNT],
            [CONST.SEARCH.TABLE_COLUMNS.DATE, CONST.SEARCH.TABLE_COLUMNS.RECEIPT, CONST.SEARCH.TABLE_COLUMNS.TOTAL_AMOUNT],
        ])('Should keep Type first when Receipt is hidden or reordered: %j', (...visibleColumns) => {
            // Given a saved layout where Receipt is not the first column
            // When the expense columns are resolved
            const columns = SearchUIUtils.getColumnsToShow({currentAccountID: 1, data: [], visibleColumns, type: CONST.SEARCH.DATA_TYPES.EXPENSE});

            // Then Type stays first without moving any of the user's selected columns
            expect(columns).toEqual([CONST.SEARCH.TABLE_COLUMNS.TYPE, ...visibleColumns]);
        });

        test('Should only return default expense columns that the table header renders', () => {
            // Given the column headings the expense table renders
            const headerColumns = new Set(getExpenseHeaders({}).map((header) => header.columnName));

            // When the default expense columns are resolved, with no columns picked
            const columns = SearchUIUtils.getColumnsToShow({currentAccountID: 1, data: [createRandomTransaction(1)], type: CONST.SEARCH.DATA_TYPES.EXPENSE});

            // Then each has a heading, since the table is sized from these columns and one that renders nothing leaves empty room in every row
            expect(columns.filter((column) => !headerColumns.has(column))).toEqual([]);
        });

        test('Should show the vendor column on Search only when picked, and in the report view when an expense has a vendor assigned', () => {
            const transactionWithoutVendor = createRandomTransaction(1);
            const transactionWithVendor = {...createRandomTransaction(2), comment: {vendor: {externalID: 'qbo-1', name: 'Acme Tools', wasManuallySet: true}}};
            const pickedColumns = [CONST.SEARCH.TABLE_COLUMNS.DATE, CONST.SEARCH.TABLE_COLUMNS.VENDOR, CONST.SEARCH.TABLE_COLUMNS.TOTAL_AMOUNT];

            expect(SearchUIUtils.getColumnsToShow({currentAccountID: 1, data: [transactionWithVendor], visibleColumns: [], type: CONST.SEARCH.DATA_TYPES.EXPENSE})).not.toContain(
                CONST.SEARCH.TABLE_COLUMNS.VENDOR,
            );
            expect(SearchUIUtils.getColumnsToShow({currentAccountID: 1, data: [transactionWithVendor], visibleColumns: pickedColumns, type: CONST.SEARCH.DATA_TYPES.EXPENSE})).toContain(
                CONST.SEARCH.TABLE_COLUMNS.VENDOR,
            );
            expect(
                SearchUIUtils.getColumnsToShow({currentAccountID: 1, data: [transactionWithoutVendor], visibleColumns: [], type: CONST.SEARCH.DATA_TYPES.EXPENSE, isExpenseReportView: true}),
            ).not.toContain(CONST.SEARCH.TABLE_COLUMNS.VENDOR);
            expect(
                SearchUIUtils.getColumnsToShow({currentAccountID: 1, data: [transactionWithVendor], visibleColumns: [], type: CONST.SEARCH.DATA_TYPES.EXPENSE, isExpenseReportView: true}),
            ).toContain(CONST.SEARCH.TABLE_COLUMNS.VENDOR);
        });

        test('Should drop the vendor column from the saved list and the report view when the vendor feature is unavailable', () => {
            // Given a saved Search column list that includes Vendor, and an expense that still carries a vendor
            const transactionWithVendor = {...createRandomTransaction(3), comment: {vendor: {externalID: 'qbo-1', name: 'Acme Tools', wasManuallySet: true}}};
            const pickedColumns = [CONST.SEARCH.TABLE_COLUMNS.DATE, CONST.SEARCH.TABLE_COLUMNS.VENDOR, CONST.SEARCH.TABLE_COLUMNS.TOTAL_AMOUNT];

            // When no workspace has the vendor feature anymore
            const searchColumns = SearchUIUtils.getColumnsToShow({
                currentAccountID: 1,
                data: [transactionWithVendor],
                visibleColumns: pickedColumns,
                type: CONST.SEARCH.DATA_TYPES.EXPENSE,
                isVendorColumnAvailable: false,
            });
            const reportColumns = SearchUIUtils.getColumnsToShow({
                currentAccountID: 1,
                data: [transactionWithVendor],
                visibleColumns: [],
                type: CONST.SEARCH.DATA_TYPES.EXPENSE,
                isExpenseReportView: true,
                isVendorColumnAvailable: false,
            });

            // Then the Search table keeps the other saved columns but not Vendor, and the report view does not auto-show it either
            expect(searchColumns).not.toContain(CONST.SEARCH.TABLE_COLUMNS.VENDOR);
            expect(searchColumns).toContain(CONST.SEARCH.TABLE_COLUMNS.DATE);
            expect(reportColumns).not.toContain(CONST.SEARCH.TABLE_COLUMNS.VENDOR);
        });

        test('Should show all default columns when no custom columns are saved & viewing expense reports', () => {
            expect(SearchUIUtils.getColumnsToShow({currentAccountID: 1, data: [], visibleColumns: [], type: CONST.SEARCH.DATA_TYPES.EXPENSE_REPORT})).toEqual([
                CONST.SEARCH.TABLE_COLUMNS.AVATAR,
                CONST.SEARCH.TABLE_COLUMNS.DATE,
                CONST.SEARCH.TABLE_COLUMNS.STATUS,
                CONST.SEARCH.TABLE_COLUMNS.TITLE,
                CONST.SEARCH.TABLE_COLUMNS.FROM,
                CONST.SEARCH.TABLE_COLUMNS.TO,
                CONST.SEARCH.TABLE_COLUMNS.TOTAL,
                CONST.SEARCH.TABLE_COLUMNS.ACTION,
            ]);
        });

        test('Should show specific columns when custom columns are saved & viewing expense reports', () => {
            const visibleColumns = [CONST.SEARCH.TABLE_COLUMNS.DATE, CONST.SEARCH.TABLE_COLUMNS.STATUS, CONST.SEARCH.TABLE_COLUMNS.TITLE, CONST.SEARCH.TABLE_COLUMNS.TOTAL];

            expect(SearchUIUtils.getColumnsToShow({currentAccountID: 1, data: [], visibleColumns, type: CONST.SEARCH.DATA_TYPES.EXPENSE_REPORT})).toEqual([
                CONST.SEARCH.TABLE_COLUMNS.DATE,
                CONST.SEARCH.TABLE_COLUMNS.STATUS,
                CONST.SEARCH.TABLE_COLUMNS.TITLE,
                CONST.SEARCH.TABLE_COLUMNS.TOTAL,
            ]);
        });

        test('Should include Avatar when user keeps it in visible columns for expense reports', () => {
            const visibleColumns = [CONST.SEARCH.TABLE_COLUMNS.AVATAR, CONST.SEARCH.TABLE_COLUMNS.DATE, CONST.SEARCH.TABLE_COLUMNS.TOTAL];

            expect(SearchUIUtils.getColumnsToShow({currentAccountID: 1, data: [], visibleColumns, type: CONST.SEARCH.DATA_TYPES.EXPENSE_REPORT})).toEqual([
                CONST.SEARCH.TABLE_COLUMNS.AVATAR,
                CONST.SEARCH.TABLE_COLUMNS.DATE,
                CONST.SEARCH.TABLE_COLUMNS.TOTAL,
            ]);
        });

        test('Should omit Avatar but keep Total when Avatar is toggled off for expense reports', () => {
            const visibleColumns = [CONST.SEARCH.TABLE_COLUMNS.DATE, CONST.SEARCH.TABLE_COLUMNS.STATUS];

            const result = SearchUIUtils.getColumnsToShow({currentAccountID: 1, data: [], visibleColumns, type: CONST.SEARCH.DATA_TYPES.EXPENSE_REPORT});
            expect(result).not.toContain(CONST.SEARCH.TABLE_COLUMNS.AVATAR);
            expect(result).toContain(CONST.SEARCH.TABLE_COLUMNS.TOTAL);
        });

        test('Should keep the Rejected column hidden on expense searches until the user picks it', () => {
            // Given an expense the backend marked as rejected
            const rejectedTransaction = {...createRandomTransaction(4), declined: true};
            const pickedColumns = [CONST.SEARCH.TABLE_COLUMNS.DATE, CONST.SEARCH.TABLE_COLUMNS.DECLINED, CONST.SEARCH.TABLE_COLUMNS.TOTAL_AMOUNT];

            // When the columns are resolved with and without the user picking Rejected
            const defaultColumns = SearchUIUtils.getColumnsToShow({currentAccountID: 1, data: [rejectedTransaction], visibleColumns: [], type: CONST.SEARCH.DATA_TYPES.EXPENSE});
            const pickedResult = SearchUIUtils.getColumnsToShow({currentAccountID: 1, data: [rejectedTransaction], visibleColumns: pickedColumns, type: CONST.SEARCH.DATA_TYPES.EXPENSE});

            // Then Rejected is offered in the Search column picker but only shown once picked, and it is not offered in the
            // single-report view because the report view's transactions never carry the field
            expect(getCustomColumns(CONST.SEARCH.DATA_TYPES.EXPENSE)).toContain(CONST.SEARCH.TABLE_COLUMNS.DECLINED);
            expect(SearchUIUtils.getCustomColumnDefault(CONST.SEARCH.DATA_TYPES.EXPENSE)).not.toContain(CONST.SEARCH.TABLE_COLUMNS.DECLINED);
            expect(Object.values(CONST.SEARCH.REPORT_DETAILS_CUSTOM_COLUMNS)).not.toContain(CONST.SEARCH.TABLE_COLUMNS.DECLINED);
            expect(defaultColumns).not.toContain(CONST.SEARCH.TABLE_COLUMNS.DECLINED);
            expect(pickedResult).toContain(CONST.SEARCH.TABLE_COLUMNS.DECLINED);
        });

        test('Should keep the Rejected column hidden on expense report searches until the user picks it', () => {
            // Given the column lists for expense report searches
            const visibleColumns = [CONST.SEARCH.TABLE_COLUMNS.DATE, CONST.SEARCH.TABLE_COLUMNS.DECLINED, CONST.SEARCH.TABLE_COLUMNS.TOTAL];

            // When the columns are resolved with and without the user picking Rejected
            const defaultColumns = SearchUIUtils.getColumnsToShow({currentAccountID: 1, data: [], visibleColumns: [], type: CONST.SEARCH.DATA_TYPES.EXPENSE_REPORT});
            const pickedResult = SearchUIUtils.getColumnsToShow({currentAccountID: 1, data: [], visibleColumns, type: CONST.SEARCH.DATA_TYPES.EXPENSE_REPORT});

            // Then Rejected is offered in the expense report column picker, stays out of the defaults, and is shown in the
            // picked position once chosen, so it is sent in the query columns the backend reads to return the field
            expect(getCustomColumns(CONST.SEARCH.DATA_TYPES.EXPENSE_REPORT)).toContain(CONST.SEARCH.TABLE_COLUMNS.DECLINED);
            expect(SearchUIUtils.getCustomColumnDefault(CONST.SEARCH.DATA_TYPES.EXPENSE_REPORT)).not.toContain(CONST.SEARCH.TABLE_COLUMNS.DECLINED);
            expect(defaultColumns).not.toContain(CONST.SEARCH.TABLE_COLUMNS.DECLINED);
            expect(pickedResult).toEqual(visibleColumns);
        });

        test('Should keep the Approval change column hidden on expense report searches until the user picks it', () => {
            // Given the column lists for expense report searches
            const visibleColumns = [CONST.SEARCH.TABLE_COLUMNS.DATE, CONST.SEARCH.TABLE_COLUMNS.APPROVAL_CHANGE, CONST.SEARCH.TABLE_COLUMNS.TOTAL];

            // When the columns are resolved with and without the user picking Approval change
            const defaultColumns = SearchUIUtils.getColumnsToShow({currentAccountID: 1, data: [], visibleColumns: [], type: CONST.SEARCH.DATA_TYPES.EXPENSE_REPORT});
            const pickedResult = SearchUIUtils.getColumnsToShow({currentAccountID: 1, data: [], visibleColumns, type: CONST.SEARCH.DATA_TYPES.EXPENSE_REPORT});

            // Then Approval change is offered only in the expense report column picker, stays out of the defaults, and is
            // shown once chosen, so it is sent in the query columns the backend reads to return the value
            expect(getCustomColumns(CONST.SEARCH.DATA_TYPES.EXPENSE_REPORT)).toContain(CONST.SEARCH.TABLE_COLUMNS.APPROVAL_CHANGE);
            expect(getCustomColumns(CONST.SEARCH.DATA_TYPES.EXPENSE)).not.toContain(CONST.SEARCH.TABLE_COLUMNS.APPROVAL_CHANGE);
            expect(SearchUIUtils.getCustomColumnDefault(CONST.SEARCH.DATA_TYPES.EXPENSE_REPORT)).not.toContain(CONST.SEARCH.TABLE_COLUMNS.APPROVAL_CHANGE);
            expect(defaultColumns).not.toContain(CONST.SEARCH.TABLE_COLUMNS.APPROVAL_CHANGE);
            expect(pickedResult).toEqual(visibleColumns);
        });

        test('Should not force Avatar for group-by:from when toggled off', () => {
            const visibleColumns = [CONST.SEARCH.TABLE_COLUMNS.GROUP_FROM, CONST.SEARCH.TABLE_COLUMNS.GROUP_TOTAL];

            const result = SearchUIUtils.getColumnsToShow({currentAccountID: 1, data: [], visibleColumns, groupBy: CONST.SEARCH.GROUP_BY.FROM});
            expect(result).not.toContain(CONST.SEARCH.TABLE_COLUMNS.AVATAR);
            expect(result).toContain(CONST.SEARCH.TABLE_COLUMNS.GROUP_FROM);
        });

        test('Should only show the conversion amount columns for reports whose reimbursement converted currencies', () => {
            const visibleColumns = [CONST.SEARCH.TABLE_COLUMNS.DATE, CONST.SEARCH.TABLE_COLUMNS.AMOUNT_DEBITED, CONST.SEARCH.TABLE_COLUMNS.AMOUNT_REIMBURSED];
            const domesticReport = {reportID: '1', type: CONST.REPORT.TYPE.EXPENSE, total: -10000, currency: 'USD'};
            const crossBorderReport = {
                ...domesticReport,
                reportID: '2',
                debitedAmount: 30000,
                debitedCurrency: 'GBP',
                creditedAmount: 37250,
                creditedCurrency: 'USD',
            };

            // @ts-expect-error minimal dataset for getColumnsToShow
            const domesticData: OnyxTypes.SearchResults['data'] = {[`${ONYXKEYS.COLLECTION.REPORT}${domesticReport.reportID}`]: domesticReport};
            const crossBorderData: OnyxTypes.SearchResults['data'] = {...domesticData, [`${ONYXKEYS.COLLECTION.REPORT}${crossBorderReport.reportID}`]: crossBorderReport};

            const domesticColumns = SearchUIUtils.getColumnsToShow({currentAccountID: 1, data: domesticData, visibleColumns, type: CONST.SEARCH.DATA_TYPES.EXPENSE_REPORT});
            expect(domesticColumns).not.toContain(CONST.SEARCH.TABLE_COLUMNS.AMOUNT_DEBITED);
            expect(domesticColumns).not.toContain(CONST.SEARCH.TABLE_COLUMNS.AMOUNT_REIMBURSED);

            const crossBorderColumns = SearchUIUtils.getColumnsToShow({currentAccountID: 1, data: crossBorderData, visibleColumns, type: CONST.SEARCH.DATA_TYPES.EXPENSE_REPORT});
            expect(crossBorderColumns).toContain(CONST.SEARCH.TABLE_COLUMNS.AMOUNT_DEBITED);
            expect(crossBorderColumns).toContain(CONST.SEARCH.TABLE_COLUMNS.AMOUNT_REIMBURSED);

            // Without a currency the amount cannot be rendered, so that column stays hidden.
            const missingCurrencyData: OnyxTypes.SearchResults['data'] = {
                ...domesticData,
                [`${ONYXKEYS.COLLECTION.REPORT}${crossBorderReport.reportID}`]: {...crossBorderReport, creditedCurrency: undefined},
            };
            const missingCurrencyColumns = SearchUIUtils.getColumnsToShow({
                currentAccountID: 1,
                data: missingCurrencyData,
                visibleColumns,
                type: CONST.SEARCH.DATA_TYPES.EXPENSE_REPORT,
            });
            expect(missingCurrencyColumns).toContain(CONST.SEARCH.TABLE_COLUMNS.AMOUNT_DEBITED);
            expect(missingCurrencyColumns).not.toContain(CONST.SEARCH.TABLE_COLUMNS.AMOUNT_REIMBURSED);

            const sortedColumns = SearchUIUtils.getColumnsToShow({
                currentAccountID: 1,
                data: domesticData,
                visibleColumns,
                type: CONST.SEARCH.DATA_TYPES.EXPENSE_REPORT,
                sortBy: CONST.SEARCH.TABLE_COLUMNS.AMOUNT_DEBITED,
            });
            expect(sortedColumns).toContain(CONST.SEARCH.TABLE_COLUMNS.AMOUNT_DEBITED);
            expect(sortedColumns).not.toContain(CONST.SEARCH.TABLE_COLUMNS.AMOUNT_REIMBURSED);
        });

        test('Should show the selected Withdrawal ID column on report searches even when no report on the page has a withdrawal', () => {
            // Given a page of reports where no report has withdrawals, and the user selected the Withdrawal ID column
            const visibleColumns = [CONST.SEARCH.TABLE_COLUMNS.DATE, CONST.SEARCH.TABLE_COLUMNS.WITHDRAWAL_ID];
            const unpaidReportID = '1';
            const unpaidReport = {reportID: unpaidReportID, type: CONST.REPORT.TYPE.EXPENSE, total: -10000, currency: 'USD'};
            const unpaidData: OnyxTypes.SearchResults['data'] = {[`report_${unpaidReportID}`]: unpaidReport};

            // When the columns to show are computed
            const columns = SearchUIUtils.getColumnsToShow({currentAccountID: 1, data: unpaidData, visibleColumns, type: CONST.SEARCH.DATA_TYPES.EXPENSE_REPORT});

            // Then the column stays visible, because the user selected it
            expect(columns).toContain(CONST.SEARCH.TABLE_COLUMNS.WITHDRAWAL_ID);
        });

        test('Should only show the conversion amount columns for withdrawal groups that converted currencies', () => {
            const domesticGroup = {
                entryID: 1,
                count: 1,
                total: -10000,
                currency: 'USD',
                accountNumber: '1234',
                bankName: CONST.BANK_NAMES.CHASE,
                debitPosted: '2026-01-02',
                state: 8,
            };
            const crossBorderGroup = {
                ...domesticGroup,
                entryID: 2,
                debitedAmount: 10000,
                debitedCurrency: 'USD',
                creditedAmount: 9200,
                creditedCurrency: 'EUR',
            };

            // @ts-expect-error minimal dataset for getColumnsToShow
            const domesticData: OnyxTypes.SearchResults['data'] = {[`group_${domesticGroup.entryID}`]: domesticGroup};
            const crossBorderData: OnyxTypes.SearchResults['data'] = {...domesticData, [`group_${crossBorderGroup.entryID}`]: crossBorderGroup};

            const domesticColumns = SearchUIUtils.getColumnsToShow({currentAccountID: 1, data: domesticData, visibleColumns: [], groupBy: CONST.SEARCH.GROUP_BY.WITHDRAWAL_ID});
            expect(domesticColumns).not.toContain(CONST.SEARCH.TABLE_COLUMNS.GROUP_AMOUNT_DEBITED);
            expect(domesticColumns).not.toContain(CONST.SEARCH.TABLE_COLUMNS.GROUP_AMOUNT_REIMBURSED);

            const crossBorderColumns = SearchUIUtils.getColumnsToShow({currentAccountID: 1, data: crossBorderData, visibleColumns: [], groupBy: CONST.SEARCH.GROUP_BY.WITHDRAWAL_ID});
            expect(crossBorderColumns).toContain(CONST.SEARCH.TABLE_COLUMNS.GROUP_AMOUNT_DEBITED);
            expect(crossBorderColumns).toContain(CONST.SEARCH.TABLE_COLUMNS.GROUP_AMOUNT_REIMBURSED);

            // A group with no account number never reaches the list, so its amounts must not open a column either.
            const unrenderedData: OnyxTypes.SearchResults['data'] = {...domesticData, [`group_${crossBorderGroup.entryID}`]: {...crossBorderGroup, accountNumber: ''}};
            const unrenderedColumns = SearchUIUtils.getColumnsToShow({currentAccountID: 1, data: unrenderedData, visibleColumns: [], groupBy: CONST.SEARCH.GROUP_BY.WITHDRAWAL_ID});
            expect(unrenderedColumns).not.toContain(CONST.SEARCH.TABLE_COLUMNS.GROUP_AMOUNT_DEBITED);
            expect(unrenderedColumns).not.toContain(CONST.SEARCH.TABLE_COLUMNS.GROUP_AMOUNT_REIMBURSED);
        });

        test('Should hide a conversion amount column when its currency is missing', () => {
            const groupMissingCreditedCurrency = {
                entryID: 3,
                count: 1,
                total: -10000,
                currency: 'USD',
                accountNumber: '1234',
                bankName: CONST.BANK_NAMES.CHASE,
                debitPosted: '2026-01-02',
                state: 8,
                debitedAmount: 10000,
                debitedCurrency: 'USD',
                creditedAmount: 9200,
            };

            // @ts-expect-error minimal dataset for getColumnsToShow
            const data: OnyxTypes.SearchResults['data'] = {[`group_${groupMissingCreditedCurrency.entryID}`]: groupMissingCreditedCurrency};

            const columns = SearchUIUtils.getColumnsToShow({currentAccountID: 1, data, visibleColumns: [], groupBy: CONST.SEARCH.GROUP_BY.WITHDRAWAL_ID});
            expect(columns).toContain(CONST.SEARCH.TABLE_COLUMNS.GROUP_AMOUNT_DEBITED);
            expect(columns).not.toContain(CONST.SEARCH.TABLE_COLUMNS.GROUP_AMOUNT_REIMBURSED);
        });

        test('Should keep the conversion amount column the groups are sorted by', () => {
            const domesticGroup = {
                entryID: 4,
                count: 1,
                total: -10000,
                currency: 'USD',
                accountNumber: '1234',
                bankName: CONST.BANK_NAMES.CHASE,
                debitPosted: '2026-01-02',
                state: 8,
            };

            // @ts-expect-error minimal dataset for getColumnsToShow
            const data: OnyxTypes.SearchResults['data'] = {[`group_${domesticGroup.entryID}`]: domesticGroup};

            const columns = SearchUIUtils.getColumnsToShow({
                currentAccountID: 1,
                data,
                visibleColumns: [],
                groupBy: CONST.SEARCH.GROUP_BY.WITHDRAWAL_ID,
                sortBy: CONST.SEARCH.TABLE_COLUMNS.GROUP_AMOUNT_DEBITED,
            });
            expect(columns).toContain(CONST.SEARCH.TABLE_COLUMNS.GROUP_AMOUNT_DEBITED);
            expect(columns).not.toContain(CONST.SEARCH.TABLE_COLUMNS.GROUP_AMOUNT_REIMBURSED);
        });

        test('Should hide To for strict default expense columns', () => {
            const baseTransaction = searchResults.data[`transactions_${transactionID}`];
            const tx = {
                ...baseTransaction,
                transactionID: 'strict-default-columns',
                merchant: 'Test Merchant',
                modifiedMerchant: '',
                comment: {comment: 'Has description'},
                category: '',
                tag: 'Project A',
                reportID: reportID2,
            };

            // @ts-expect-error minimal dataset for getColumnsToShow
            const data: OnyxTypes.SearchResults['data'] = {
                [`report_${reportID2}`]: searchResults.data[`report_${reportID2}`],
                [`transactions_${tx.transactionID}`]: tx,
                [`reportActions_${reportID2}`]: searchResults.data[`reportActions_${reportID2}`],
                personalDetailsList: searchResults.data.personalDetailsList,
            };

            const nonStrictColumns = SearchUIUtils.getColumnsToShow({currentAccountID: submitterAccountID, data, visibleColumns: []});
            expect(nonStrictColumns).toContain(CONST.SEARCH.TABLE_COLUMNS.DESCRIPTION);
            expect(nonStrictColumns).toContain(CONST.SEARCH.TABLE_COLUMNS.TAG);
            expect(nonStrictColumns).toContain(CONST.SEARCH.TABLE_COLUMNS.TO);

            const strictColumns = SearchUIUtils.getColumnsToShow({currentAccountID: submitterAccountID, data, visibleColumns: [], shouldUseStrictDefaultExpenseColumns: true});
            expect(strictColumns).toContain(CONST.SEARCH.TABLE_COLUMNS.DESCRIPTION);
            expect(strictColumns).toContain(CONST.SEARCH.TABLE_COLUMNS.TAG);
            expect(strictColumns).not.toContain(CONST.SEARCH.TABLE_COLUMNS.TO);
        });

        test('Should not show Violations on expense search when no submitted-violation data is present', () => {
            // Given an expense that Search returned without any violation names
            const baseTransaction = searchResults.data[`transactions_${transactionID}`];
            const tx = {
                ...baseTransaction,
                transactionID: 'no-submitted-violations',
                merchant: 'Test Merchant',
                modifiedMerchant: '',
                reportID,
            };

            // @ts-expect-error minimal dataset for getColumnsToShow
            const data: OnyxTypes.SearchResults['data'] = {
                [`report_${reportID}`]: searchResults.data[`report_${reportID}`],
                [`transactions_${tx.transactionID}`]: tx,
                personalDetailsList: searchResults.data.personalDetailsList,
            };

            // When the columns are worked out for a search with a violation filter
            const columns = SearchUIUtils.getColumnsToShow({currentAccountID: submitterAccountID, data, visibleColumns: [], shouldShowViolationsColumn: true});

            // Then the Violations column is hidden, because it would be empty
            expect(columns).not.toContain(CONST.SEARCH.TABLE_COLUMNS.VIOLATIONS);
        });

        test('Should not show Violations when approved violation names are present without a violation has-filter', () => {
            // Given an expense that has approved violation names
            const baseTransaction = searchResults.data[`transactions_${transactionID}`];
            const tx = {
                ...baseTransaction,
                transactionID: 'approved-without-filter',
                merchant: 'Test Merchant',
                modifiedMerchant: '',
                reportID,
                approvedViolations: [CONST.VIOLATIONS.MISSING_CATEGORY],
            };

            // @ts-expect-error minimal dataset for getColumnsToShow
            const data: OnyxTypes.SearchResults['data'] = {
                [`report_${reportID}`]: searchResults.data[`report_${reportID}`],
                [`transactions_${tx.transactionID}`]: tx,
                personalDetailsList: searchResults.data.personalDetailsList,
            };

            // When the columns are worked out for a search without a violation filter
            const columns = SearchUIUtils.getColumnsToShow({currentAccountID: submitterAccountID, data, visibleColumns: []});

            // Then the Violations column is hidden, because it only describes the violation filters
            expect(columns).not.toContain(CONST.SEARCH.TABLE_COLUMNS.VIOLATIONS);
        });

        test('Should show Violations only when submitted-violation data is present', () => {
            // Given an expense that Search returned with submitted violation names
            const baseTransaction = searchResults.data[`transactions_${transactionID}`];
            const tx = {
                ...baseTransaction,
                transactionID: 'with-submitted-violations',
                merchant: 'Test Merchant',
                modifiedMerchant: '',
                reportID,
                submittedViolations: [CONST.VIOLATIONS.MISSING_CATEGORY],
            };

            // @ts-expect-error minimal dataset for getColumnsToShow
            const data: OnyxTypes.SearchResults['data'] = {
                [`report_${reportID}`]: searchResults.data[`report_${reportID}`],
                [`transactions_${tx.transactionID}`]: tx,
                personalDetailsList: searchResults.data.personalDetailsList,
            };

            // When the columns are worked out for a search with a violation filter
            const columns = SearchUIUtils.getColumnsToShow({currentAccountID: submitterAccountID, data, visibleColumns: [], shouldShowViolationsColumn: true});

            // Then the Violations column is shown
            expect(columns).toContain(CONST.SEARCH.TABLE_COLUMNS.VIOLATIONS);
        });

        test('Should inject Violations into custom column layouts when submitted-violation data is present', () => {
            // Given an expense with submitted violation names and a custom column layout without Violations
            const baseTransaction = searchResults.data[`transactions_${transactionID}`];
            const tx = {
                ...baseTransaction,
                transactionID: 'custom-columns-submitted-violations',
                merchant: 'Test Merchant',
                modifiedMerchant: '',
                category: 'Advertising',
                reportID,
                submittedViolations: [CONST.VIOLATIONS.MISSING_CATEGORY],
            };
            const customVisibleColumns = [
                CONST.SEARCH.TABLE_COLUMNS.RECEIPT,
                CONST.SEARCH.TABLE_COLUMNS.DATE,
                CONST.SEARCH.TABLE_COLUMNS.MERCHANT,
                CONST.SEARCH.TABLE_COLUMNS.CATEGORY,
                CONST.SEARCH.TABLE_COLUMNS.TOTAL_AMOUNT,
            ];

            // @ts-expect-error minimal dataset for getColumnsToShow
            const data: OnyxTypes.SearchResults['data'] = {
                [`report_${reportID}`]: searchResults.data[`report_${reportID}`],
                [`transactions_${tx.transactionID}`]: tx,
                personalDetailsList: searchResults.data.personalDetailsList,
            };

            // When the columns are worked out for a search with a violation filter
            const columns = SearchUIUtils.getColumnsToShow({
                currentAccountID: submitterAccountID,
                data,
                visibleColumns: customVisibleColumns,
                shouldShowViolationsColumn: true,
            });

            // Then Violations is added just before the total
            expect(columns).toContain(CONST.SEARCH.TABLE_COLUMNS.VIOLATIONS);
            expect(columns.indexOf(CONST.SEARCH.TABLE_COLUMNS.VIOLATIONS)).toBeLessThan(columns.indexOf(CONST.SEARCH.TABLE_COLUMNS.TOTAL_AMOUNT));
        });

        test('Should keep Violations in custom column layouts when the user selected it', () => {
            // Given an expense without violation names and a custom column layout that includes Violations
            const baseTransaction = searchResults.data[`transactions_${transactionID}`];
            const tx = {
                ...baseTransaction,
                transactionID: 'custom-columns-selected-violations',
                merchant: 'Test Merchant',
                modifiedMerchant: '',
                reportID,
            };
            const customVisibleColumns = [
                CONST.SEARCH.TABLE_COLUMNS.RECEIPT,
                CONST.SEARCH.TABLE_COLUMNS.DATE,
                CONST.SEARCH.TABLE_COLUMNS.MERCHANT,
                CONST.SEARCH.TABLE_COLUMNS.VIOLATIONS,
                CONST.SEARCH.TABLE_COLUMNS.TOTAL_AMOUNT,
            ];

            // @ts-expect-error minimal dataset for getColumnsToShow
            const data: OnyxTypes.SearchResults['data'] = {
                [`report_${reportID}`]: searchResults.data[`report_${reportID}`],
                [`transactions_${tx.transactionID}`]: tx,
                personalDetailsList: searchResults.data.personalDetailsList,
            };

            // When the columns are worked out for a search with a violation filter
            const columns = SearchUIUtils.getColumnsToShow({
                currentAccountID: submitterAccountID,
                data,
                visibleColumns: customVisibleColumns,
                shouldShowViolationsColumn: true,
            });

            // Then the column the user chose stays
            expect(columns).toContain(CONST.SEARCH.TABLE_COLUMNS.VIOLATIONS);
        });

        test('Should strip Violations from custom column layouts without a violation has-filter', () => {
            const baseTransaction = searchResults.data[`transactions_${transactionID}`];
            const tx = {
                ...baseTransaction,
                transactionID: 'custom-columns-strip-violations',
                merchant: 'Test Merchant',
                modifiedMerchant: '',
                reportID,
            };
            const customVisibleColumns = [
                CONST.SEARCH.TABLE_COLUMNS.RECEIPT,
                CONST.SEARCH.TABLE_COLUMNS.DATE,
                CONST.SEARCH.TABLE_COLUMNS.MERCHANT,
                CONST.SEARCH.TABLE_COLUMNS.VIOLATIONS,
                CONST.SEARCH.TABLE_COLUMNS.TOTAL_AMOUNT,
            ];

            // @ts-expect-error minimal dataset for getColumnsToShow
            const data: OnyxTypes.SearchResults['data'] = {
                [`report_${reportID}`]: searchResults.data[`report_${reportID}`],
                [`transactions_${tx.transactionID}`]: tx,
                personalDetailsList: searchResults.data.personalDetailsList,
            };

            const columns = SearchUIUtils.getColumnsToShow({currentAccountID: submitterAccountID, data, visibleColumns: customVisibleColumns});
            expect(columns).not.toContain(CONST.SEARCH.TABLE_COLUMNS.VIOLATIONS);
        });

        test('Should only show Category GL Code when that column is selected', () => {
            const baseTransaction = searchResults.data[`transactions_${transactionID}`];
            const transactionWithCategoryGLCode = {
                ...baseTransaction,
                transactionID: 'category-gl-code',
                category: 'Advertising',
                policyID,
            };
            const defaultVisibleColumns = Object.values(CONST.SEARCH.TYPE_DEFAULT_COLUMNS.EXPENSE);

            let columns = SearchUIUtils.getColumnsToShow({
                currentAccountID: submitterAccountID,
                data: [transactionWithCategoryGLCode],
                visibleColumns: defaultVisibleColumns,
            });

            expect(columns).toContain(CONST.SEARCH.TABLE_COLUMNS.CATEGORY);
            expect(columns).not.toContain(CONST.SEARCH.TABLE_COLUMNS.CATEGORY_GL_CODE);

            columns = SearchUIUtils.getColumnsToShow({
                currentAccountID: submitterAccountID,
                data: [transactionWithCategoryGLCode],
                visibleColumns: [...defaultVisibleColumns, CONST.SEARCH.TABLE_COLUMNS.CATEGORY_GL_CODE],
            });

            expect(columns).toContain(CONST.SEARCH.TABLE_COLUMNS.CATEGORY_GL_CODE);
        });

        test('Should allow sorting by Category GL Code when the column is visible', () => {
            expect(
                SearchUIUtils.getSortByOptions([CONST.SEARCH.TABLE_COLUMNS.RECEIPT, CONST.SEARCH.TABLE_COLUMNS.CATEGORY_GL_CODE, CONST.SEARCH.TABLE_COLUMNS.ACTION], translateLocal),
            ).toEqual([
                {
                    text: translateLocal('common.categoryGLCode'),
                    value: CONST.SEARCH.SORT_BY_COLUMNS.CATEGORY_GL_CODE,
                },
            ]);

            const categoryGLCodeHeader = getExpenseHeaders({}).find(({columnName}) => columnName === CONST.SEARCH.TABLE_COLUMNS.CATEGORY_GL_CODE);
            expect(categoryGLCodeHeader?.isColumnSortable).not.toBe(false);
            expect(categoryGLCodeHeader?.sortColumnName).toBe(CONST.SEARCH.SORT_BY_COLUMNS.CATEGORY_GL_CODE);
        });

        test('Should include First approver and First approved in sort options', () => {
            const texts = SearchUIUtils.getSortByOptions([CONST.SEARCH.TABLE_COLUMNS.FIRST_APPROVER, CONST.SEARCH.TABLE_COLUMNS.FIRST_APPROVED], translateLocal).map((option) => option.text);
            expect(texts).toContain(translateLocal('search.filters.firstApprover'));
            expect(texts).toContain(translateLocal('search.filters.firstApproved'));
        });

        test('Should show Tag GL Code whenever that column is selected, even when no transaction resolves a tag GL code', () => {
            const baseTransaction = searchResults.data[`transactions_${transactionID}`];
            const transactionWithTagGLCode = {
                ...baseTransaction,
                transactionID: 'tag-gl-code',
                tag: 'Engineering:Roadshow',
                policyID,
            };
            const defaultVisibleColumns = Object.values(CONST.SEARCH.TYPE_DEFAULT_COLUMNS.EXPENSE);

            let columns = SearchUIUtils.getColumnsToShow({
                currentAccountID: submitterAccountID,
                data: [transactionWithTagGLCode],
                visibleColumns: defaultVisibleColumns,
            });

            expect(columns).toContain(CONST.SEARCH.TABLE_COLUMNS.TAG);
            expect(columns).not.toContain(CONST.SEARCH.TABLE_COLUMNS.TAG_GL_CODE);

            columns = SearchUIUtils.getColumnsToShow({
                currentAccountID: submitterAccountID,
                data: [transactionWithTagGLCode],
                visibleColumns: [...defaultVisibleColumns, CONST.SEARCH.TABLE_COLUMNS.TAG_GL_CODE],
            });

            expect(columns).toContain(CONST.SEARCH.TABLE_COLUMNS.TAG_GL_CODE);

            columns = SearchUIUtils.getColumnsToShow({
                currentAccountID: submitterAccountID,
                data: [{...transactionWithTagGLCode, tag: 'TagWithoutGLCode'}],
                visibleColumns: [...defaultVisibleColumns, CONST.SEARCH.TABLE_COLUMNS.TAG_GL_CODE],
            });

            // Selected but the tag has no GL code: the column still shows because it's enabled, so a
            // GL-code sort that floats empty values to the top doesn't make the column disappear.
            expect(columns).toContain(CONST.SEARCH.TABLE_COLUMNS.TAG_GL_CODE);
        });

        test('Should offer sorting by Tag GL Code', () => {
            expect(SearchUIUtils.getSortByOptions([CONST.SEARCH.TABLE_COLUMNS.RECEIPT, CONST.SEARCH.TABLE_COLUMNS.TAG_GL_CODE, CONST.SEARCH.TABLE_COLUMNS.ACTION], translateLocal)).toEqual([
                {text: translateLocal('common.tagGLCode'), value: CONST.SEARCH.SORT_BY_COLUMNS.TAG_GL_CODE},
            ]);

            const tagGLCodeHeader = getExpenseHeaders({}).find(({columnName}) => columnName === CONST.SEARCH.TABLE_COLUMNS.TAG_GL_CODE);
            expect(tagGLCodeHeader?.sortColumnName).toBe(CONST.SEARCH.SORT_BY_COLUMNS.TAG_GL_CODE);
        });

        test('Should include Violations in sort options', () => {
            // Given the Violations column is shown next to another sortable column
            const columns = [CONST.SEARCH.TABLE_COLUMNS.VIOLATIONS, CONST.SEARCH.TABLE_COLUMNS.CATEGORY_GL_CODE];

            // When the Sort by options are built for those columns
            const sortByOptions = SearchUIUtils.getSortByOptions(columns, translateLocal);

            // Then Violations can be picked, since the rows sort by the violation labels the column shows
            expect(sortByOptions).toEqual([
                {text: translateLocal('common.violations'), value: CONST.SEARCH.TABLE_COLUMNS.VIOLATIONS},
                {text: translateLocal('common.categoryGLCode'), value: CONST.SEARCH.SORT_BY_COLUMNS.CATEGORY_GL_CODE},
            ]);
        });

        test('Should make the Violations header sortable', () => {
            // Given the expense table headers
            const headers = getExpenseHeaders({});

            // When the Violations header is looked up
            const violationsHeader = headers.find(({columnName}) => columnName === CONST.SEARCH.TABLE_COLUMNS.VIOLATIONS);

            // Then it isn't marked unsortable, so clicking it sorts the rows like the other column headers
            expect(violationsHeader).toBeDefined();
            expect(violationsHeader?.isColumnSortable).not.toBe(false);
        });

        test('Should show the Transaction ID column on expense searches when it is selected', () => {
            // Given an expense search where the user selected the Transaction ID column
            const baseTransaction = searchResults.data[`transactions_${transactionID}`];
            const defaultVisibleColumns = Object.values(CONST.SEARCH.TYPE_DEFAULT_COLUMNS.EXPENSE);

            // When the columns to show are computed with and without that column selected
            const columnsWithTransactionID = SearchUIUtils.getColumnsToShow({
                currentAccountID: submitterAccountID,
                data: [baseTransaction],
                visibleColumns: [...defaultVisibleColumns, CONST.SEARCH.TABLE_COLUMNS.TRANSACTION_ID],
            });
            const defaultColumns = SearchUIUtils.getColumnsToShow({
                currentAccountID: submitterAccountID,
                data: [baseTransaction],
                visibleColumns: defaultVisibleColumns,
            });

            // Then the column only shows when the user picked it, since it is off by default
            expect(columnsWithTransactionID).toContain(CONST.SEARCH.TABLE_COLUMNS.TRANSACTION_ID);
            expect(defaultColumns).not.toContain(CONST.SEARCH.TABLE_COLUMNS.TRANSACTION_ID);
        });

        test('Should offer sorting by Transaction ID', () => {
            // Given the Transaction ID column is shown
            const columns = [CONST.SEARCH.TABLE_COLUMNS.TRANSACTION_ID];

            // When the Sort by options and the expense table headers are built
            const sortByOptions = SearchUIUtils.getSortByOptions(columns, translateLocal);
            const transactionIDHeader = getExpenseHeaders({}).find(({columnName}) => columnName === CONST.SEARCH.TABLE_COLUMNS.TRANSACTION_ID);

            // Then both offer a Transaction ID sort, so the column sorts like the other ID columns
            expect(sortByOptions).toEqual([{text: translateLocal('common.transactionID'), value: CONST.SEARCH.TABLE_COLUMNS.TRANSACTION_ID}]);
            expect(transactionIDHeader?.isColumnSortable).toBe(true);
        });

        test('Should show MCC whenever that column is selected, even with no displayable MCC', () => {
            const baseTransaction = searchResults.data[`transactions_${transactionID}`];
            const transactionWithoutMCC = {
                ...baseTransaction,
                transactionID: 'without-mcc',
                mcc: undefined,
            };
            const transactionWithPlaceholderMCC = {
                ...baseTransaction,
                transactionID: 'placeholder-mcc',
                mcc: CONST.DEFAULT_NUMBER_ID,
            };
            const transactionWithMCC = {
                ...baseTransaction,
                transactionID: 'with-mcc',
                mcc: '5812',
            };
            const visibleColumns = [...Object.values(CONST.SEARCH.TYPE_DEFAULT_COLUMNS.EXPENSE), CONST.SEARCH.TABLE_COLUMNS.MCC];

            let columns = SearchUIUtils.getColumnsToShow({
                currentAccountID: submitterAccountID,
                data: [transactionWithoutMCC, transactionWithPlaceholderMCC],
                visibleColumns,
            });

            // MCC is selected, so it shows even when no transaction has a displayable MCC
            expect(columns).toContain(CONST.SEARCH.TABLE_COLUMNS.MCC);

            columns = SearchUIUtils.getColumnsToShow({
                currentAccountID: submitterAccountID,
                data: [transactionWithoutMCC, transactionWithMCC],
                visibleColumns,
            });

            expect(columns).toContain(CONST.SEARCH.TABLE_COLUMNS.MCC);
        });

        test('Should only show columns when at least one transaction has a value for them', () => {
            // Use the existing transaction as a base and modify only the fields we need to test
            const baseTransaction = searchResults.data[`transactions_${transactionID}`];

            // Create test transactions as arrays (getColumnsToShow accepts arrays)
            const emptyTransaction = {
                ...baseTransaction,
                transactionID: 'empty',
                merchant: '',
                modifiedMerchant: '',
                comment: {comment: ''},
                category: '',
                tag: '',
                managerID: submitterAccountID,
            };

            const merchantTransaction = {
                ...baseTransaction,
                transactionID: 'merchant',
                merchant: 'Test Merchant',
                modifiedMerchant: '',
                comment: {comment: ''},
                category: '',
                tag: '',
                managerID: submitterAccountID,
            };

            const categoryTransaction = {
                ...baseTransaction,
                transactionID: 'category',
                merchant: '',
                modifiedMerchant: '',
                comment: {comment: ''},
                category: 'Office Supplies',
                tag: '',
                managerID: submitterAccountID,
            };

            const tagTransaction = {
                ...baseTransaction,
                transactionID: 'tag',
                merchant: '',
                modifiedMerchant: '',
                comment: {comment: ''},
                category: '',
                tag: 'Project A',
                managerID: submitterAccountID,
            };

            const descriptionTransaction = {
                ...baseTransaction,
                transactionID: 'description',
                merchant: '',
                modifiedMerchant: '',
                comment: {comment: 'Business meeting lunch'},
                category: '',
                tag: '',
                managerID: submitterAccountID,
            };

            const differentUsersTransaction = {
                ...baseTransaction,
                transactionID: 'differentUsers',
                merchant: '',
                modifiedMerchant: '',
                comment: {comment: ''},
                category: '',
                tag: '',
                managerID: adminAccountID, // Different from current user
                reportID: reportID2, // Needs to be a submitter report for 'To' to show
            };
            const differentUsersTransactionIOUAction: OnyxTypes.ReportAction = {
                ...reportAction2,
                accountID: approverAccountID,
                actorAccountID: approverAccountID,
                originalMessage: {
                    type: CONST.IOU.REPORT_ACTION_TYPE.CREATE,
                    IOUTransactionID: 'differentUsers',
                },
            };

            // Test 1: No optional fields should be shown when all transactions are empty
            let columns = SearchUIUtils.getColumnsToShow({currentAccountID: submitterAccountID, data: [emptyTransaction, emptyTransaction], visibleColumns: []});
            expect(columns).not.toContain(CONST.SEARCH.TABLE_COLUMNS.MERCHANT);
            expect(columns).not.toContain(CONST.SEARCH.TABLE_COLUMNS.CATEGORY);
            expect(columns).not.toContain(CONST.SEARCH.TABLE_COLUMNS.TAG);
            expect(columns).not.toContain(CONST.SEARCH.TABLE_COLUMNS.DESCRIPTION);
            expect(columns).not.toContain(CONST.SEARCH.TABLE_COLUMNS.FROM);
            expect(columns).not.toContain(CONST.SEARCH.TABLE_COLUMNS.TO);

            // Test 2: Merchant column should show when at least one transaction has merchant
            columns = SearchUIUtils.getColumnsToShow({currentAccountID: submitterAccountID, data: [emptyTransaction, merchantTransaction], visibleColumns: []});
            expect(columns).toContain(CONST.SEARCH.TABLE_COLUMNS.MERCHANT);
            expect(columns).not.toContain(CONST.SEARCH.TABLE_COLUMNS.CATEGORY);

            // Test 3: Category column should show when at least one transaction has category
            columns = SearchUIUtils.getColumnsToShow({currentAccountID: submitterAccountID, data: [emptyTransaction, categoryTransaction], visibleColumns: []});
            expect(columns).toContain(CONST.SEARCH.TABLE_COLUMNS.CATEGORY);
            expect(columns).not.toContain(CONST.SEARCH.TABLE_COLUMNS.MERCHANT);

            // Test 4: Tag column should show when at least one transaction has tag
            columns = SearchUIUtils.getColumnsToShow({currentAccountID: submitterAccountID, data: [emptyTransaction, tagTransaction], visibleColumns: []});
            expect(columns).toContain(CONST.SEARCH.TABLE_COLUMNS.TAG);
            expect(columns).not.toContain(CONST.SEARCH.TABLE_COLUMNS.CATEGORY);

            // Test 5: Description column should show when at least one transaction has description
            columns = SearchUIUtils.getColumnsToShow({currentAccountID: submitterAccountID, data: [emptyTransaction, descriptionTransaction], visibleColumns: []});
            expect(columns).toContain(CONST.SEARCH.TABLE_COLUMNS.DESCRIPTION);
            expect(columns).not.toContain(CONST.SEARCH.TABLE_COLUMNS.MERCHANT);

            // Test 6: From/To columns should show when at least one transaction has different users
            // @ts-expect-error -- no need to construct all data again, the function below only needs the report and transactions
            const data: OnyxTypes.SearchResults['data'] = {
                [`report_${reportID2}`]: searchResults.data[`report_${reportID2}`],
                [`transactions_${emptyTransaction.transactionID}`]: emptyTransaction,
                [`transactions_${differentUsersTransaction.transactionID}`]: differentUsersTransaction,
                [`reportActions_${reportID2}`]: {[differentUsersTransactionIOUAction.reportActionID]: differentUsersTransactionIOUAction},
                personalDetailsList: searchResults.data.personalDetailsList,
            };
            columns = SearchUIUtils.getColumnsToShow({currentAccountID: submitterAccountID, data, visibleColumns: []});
            expect(columns).toContain(CONST.SEARCH.TABLE_COLUMNS.FROM);
            expect(columns).toContain(CONST.SEARCH.TABLE_COLUMNS.TO);

            // Test 7: Multiple columns should show when transactions have different fields
            columns = SearchUIUtils.getColumnsToShow({currentAccountID: submitterAccountID, data: [merchantTransaction, categoryTransaction, tagTransaction], visibleColumns: []});
            expect(columns).toContain(CONST.SEARCH.TABLE_COLUMNS.MERCHANT);
            expect(columns).toContain(CONST.SEARCH.TABLE_COLUMNS.CATEGORY);
            expect(columns).toContain(CONST.SEARCH.TABLE_COLUMNS.TAG);
            expect(columns).not.toContain(CONST.SEARCH.TABLE_COLUMNS.DESCRIPTION);
        });

        test('Should honor an explicit column selection that matches the default set', () => {
            // Given a transaction that has a description, which the data-driven fallback would turn the Description column on for
            const baseTransaction = searchResults.data[`transactions_${transactionID}`];
            const descriptionTransaction = {
                ...baseTransaction,
                transactionID: 'description',
                merchant: '',
                modifiedMerchant: '',
                comment: {comment: 'Business meeting lunch'},
                category: '',
                tag: '',
                managerID: submitterAccountID,
            };

            // When the user has explicitly saved a selection that happens to be element-for-element the default set,
            // which is what unchecking Description leaves behind
            const columns = SearchUIUtils.getColumnsToShow({
                currentAccountID: submitterAccountID,
                data: [descriptionTransaction],
                visibleColumns: Object.values(CONST.SEARCH.TYPE_DEFAULT_COLUMNS.EXPENSE),
            });

            // Then the selection wins and Description stays hidden instead of being re-added from the data
            expect(columns).not.toContain(CONST.SEARCH.TABLE_COLUMNS.DESCRIPTION);
            expect(columns).toContain(CONST.SEARCH.TABLE_COLUMNS.TOTAL_AMOUNT);
        });

        test('Should respect isExpenseReportView flag and not show From/To columns', () => {
            // Create transaction with different users using existing transaction as base
            const baseTransaction = searchResults.data[`transactions_${transactionID}`];
            const testTransaction = {
                ...baseTransaction,
                transactionID: 'test',
                merchant: 'Test Merchant',
                modifiedMerchant: '',
                comment: {comment: 'Test description'},
                category: 'Office Supplies',
                tag: 'Project A',
                accountID: submitterAccountID, // Different from current user
                managerID: approverAccountID, // Different from current user
            };

            // In expense report view, From/To columns should not be shown
            const columns = SearchUIUtils.getColumnsToShow({currentAccountID: submitterAccountID, data: [testTransaction], visibleColumns: [], isExpenseReportView: true});

            // These columns should be shown based on data
            expect(columns).toContain(CONST.SEARCH.TABLE_COLUMNS.MERCHANT);
            expect(columns).toContain(CONST.SEARCH.TABLE_COLUMNS.CATEGORY);
            expect(columns).toContain(CONST.SEARCH.TABLE_COLUMNS.TAG);
            expect(columns).toContain(CONST.SEARCH.TABLE_COLUMNS.DESCRIPTION);

            // From/To columns should not exist in expense report view
            expect(columns).not.toContain(CONST.SEARCH.TABLE_COLUMNS.FROM);
            expect(columns).not.toContain(CONST.SEARCH.TABLE_COLUMNS.TO);
        });

        test('Should conditionally include Billable and Reimbursable columns in expense report view when enabled', () => {
            const baseTransaction = searchResults.data[`transactions_${transactionID}`];
            const reimbursableTransaction = {
                ...baseTransaction,
                transactionID: 'reimbursableTx',
                merchant: 'Test Merchant',
                modifiedMerchant: '',
                comment: {comment: ''},
                category: '',
                tag: '',
                billable: true,
            };
            const nonReimbursableTransaction = {
                ...baseTransaction,
                transactionID: 'nonReimbursableTx',
                merchant: 'Test Merchant 2',
                modifiedMerchant: '',
                comment: {comment: ''},
                category: '',
                tag: '',
                reimbursable: false,
                billable: false,
            };

            const columns = SearchUIUtils.getColumnsToShow({
                currentAccountID: submitterAccountID,
                data: [reimbursableTransaction, nonReimbursableTransaction],
                visibleColumns: [],
                isExpenseReportView: true,
                shouldShowBillableColumn: true,
                shouldShowReimbursableColumn: true,
            });

            expect(columns).toContain(CONST.SEARCH.TABLE_COLUMNS.BILLABLE);
            expect(columns).toContain(CONST.SEARCH.TABLE_COLUMNS.REIMBURSABLE);

            // Column order: after Tag and before Amount (and before Comments)
            expect(columns.indexOf(CONST.SEARCH.TABLE_COLUMNS.TAG)).toBeLessThan(columns.indexOf(CONST.SEARCH.TABLE_COLUMNS.REIMBURSABLE));
            expect(columns.indexOf(CONST.SEARCH.TABLE_COLUMNS.REIMBURSABLE)).toBeLessThan(columns.indexOf(CONST.SEARCH.TABLE_COLUMNS.BILLABLE));
            expect(columns.indexOf(CONST.SEARCH.TABLE_COLUMNS.BILLABLE)).toBeLessThan(columns.indexOf(CONST.SEARCH.TABLE_COLUMNS.TOTAL_AMOUNT));
        });

        test('Should not include Reimbursable column in expense report view when all expenses are reimbursable', () => {
            const baseTransaction = searchResults.data[`transactions_${transactionID}`];
            const reimbursableTransaction1 = {
                ...baseTransaction,
                transactionID: 'reimbursableTx1',
                merchant: 'Test Merchant 1',
                modifiedMerchant: '',
                comment: {comment: ''},
                category: '',
                tag: '',
                reimbursable: true,
                billable: false,
            };
            const reimbursableTransaction2 = {
                ...baseTransaction,
                transactionID: 'reimbursableTx2',
                merchant: 'Test Merchant 2',
                modifiedMerchant: '',
                comment: {comment: ''},
                category: '',
                tag: '',
                billable: true,
            };

            const columns = SearchUIUtils.getColumnsToShow({
                currentAccountID: submitterAccountID,
                data: [reimbursableTransaction1, reimbursableTransaction2],
                visibleColumns: [],
                isExpenseReportView: true,
                shouldShowBillableColumn: true,
            });

            expect(columns).toContain(CONST.SEARCH.TABLE_COLUMNS.BILLABLE);
            expect(columns).not.toContain(CONST.SEARCH.TABLE_COLUMNS.REIMBURSABLE);
        });

        test('Should handle modifiedMerchant and empty category/tag values correctly', () => {
            const baseTransaction = searchResults.data[`transactions_${transactionID}`];
            const testTransaction = {
                ...baseTransaction,
                transactionID: 'modified',
                merchant: '',
                modifiedMerchant: 'Modified Merchant',
                comment: {comment: ''},
                category: 'none', // This is in CONST.SEARCH.CATEGORY_EMPTY_VALUE
                tag: CONST.SEARCH.TAG_EMPTY_VALUE, // This is the empty tag value
                accountID: adminAccountID,
                managerID: adminAccountID,
            };

            const columns = SearchUIUtils.getColumnsToShow({currentAccountID: submitterAccountID, data: [testTransaction], visibleColumns: []});

            // Should show merchant column because modifiedMerchant has value
            expect(columns).toContain(CONST.SEARCH.TABLE_COLUMNS.MERCHANT);

            // Should not show category column because 'Uncategorized' is an empty value
            expect(columns).not.toContain(CONST.SEARCH.TABLE_COLUMNS.CATEGORY);

            // Should not show tag column because it's the empty tag value
            expect(columns).not.toContain(CONST.SEARCH.TABLE_COLUMNS.TAG);
        });

        test('Should place COMMENTS right before AMOUNT in expense report view with custom columns', () => {
            const baseTransaction = searchResults.data[`transactions_${transactionID}`];
            const testTransaction = {
                ...baseTransaction,
                transactionID: 'test',
                merchant: 'Test Merchant',
                groupExchangeRate: undefined,
                currencyConversionRate: undefined,
                convertedAmount: undefined,
            };

            // Use custom columns to trigger the custom columns path
            const visibleColumns = [CONST.SEARCH.TABLE_COLUMNS.DATE, CONST.SEARCH.TABLE_COLUMNS.TOTAL_AMOUNT];
            const columns = SearchUIUtils.getColumnsToShow({
                currentAccountID: submitterAccountID,
                data: [testTransaction],
                visibleColumns,
                isExpenseReportView: true,
                shouldShowCommentsColumn: true,
            });

            expect(columns).toContain(CONST.SEARCH.TABLE_COLUMNS.COMMENTS);
            // AMOUNT should be at the end, with COMMENTS immediately before it
            expect(columns.indexOf(CONST.SEARCH.TABLE_COLUMNS.COMMENTS)).toBe(columns.length - 2);
            expect(columns.indexOf(CONST.SEARCH.TABLE_COLUMNS.TOTAL_AMOUNT)).toBe(columns.length - 1);
        });

        test('Should place COMMENTS right before AMOUNT in default expense report view', () => {
            const baseTransaction = searchResults.data[`transactions_${transactionID}`];
            const testTransaction = {
                ...baseTransaction,
                transactionID: 'test',
                merchant: 'Test Merchant',
                groupExchangeRate: undefined,
                currencyConversionRate: undefined,
                convertedAmount: undefined,
            };

            const columns = SearchUIUtils.getColumnsToShow({
                currentAccountID: submitterAccountID,
                data: [testTransaction],
                isExpenseReportView: true,
                shouldShowCommentsColumn: true,
            });

            expect(columns).toContain(CONST.SEARCH.TABLE_COLUMNS.COMMENTS);
            expect(columns.indexOf(CONST.SEARCH.TABLE_COLUMNS.COMMENTS)).toBe(columns.indexOf(CONST.SEARCH.TABLE_COLUMNS.TOTAL_AMOUNT) - 1);
        });

        test('Should not duplicate COMMENTS column when already in visible columns', () => {
            const baseTransaction = searchResults.data[`transactions_${transactionID}`];
            const testTransaction = {
                ...baseTransaction,
                transactionID: 'test',
                merchant: 'Test Merchant',
            };

            // COMMENTS is added via shouldShowCommentsColumn, not visibleColumns - it should not be duplicated
            const visibleColumns = [CONST.SEARCH.TABLE_COLUMNS.DATE, CONST.SEARCH.TABLE_COLUMNS.MERCHANT];
            const columns = SearchUIUtils.getColumnsToShow({
                currentAccountID: submitterAccountID,
                data: [testTransaction],
                visibleColumns,
                isExpenseReportView: true,
                shouldShowCommentsColumn: true,
            });

            // COMMENTS should appear only once
            const commentsCount = columns.filter((col) => col === CONST.SEARCH.TABLE_COLUMNS.COMMENTS).length;
            expect(commentsCount).toBe(1);
        });

        test('Should show empty EXCHANGE_RATE column in expense report view when selected', () => {
            const baseTransaction = searchResults.data[`transactions_${transactionID}`];
            const testTransaction = {
                ...baseTransaction,
                transactionID: 'test',
                merchant: 'Test Merchant',
                groupExchangeRate: undefined,
                convertedAmount: undefined,
            };

            const visibleColumns = [CONST.SEARCH.TABLE_COLUMNS.DATE, CONST.SEARCH.TABLE_COLUMNS.MERCHANT, CONST.SEARCH.TABLE_COLUMNS.EXCHANGE_RATE, CONST.SEARCH.TABLE_COLUMNS.TOTAL];
            const columns = SearchUIUtils.getColumnsToShow({currentAccountID: submitterAccountID, data: [testTransaction], visibleColumns, isExpenseReportView: true});

            // EXCHANGE_RATE is selected, so it shows even when no transaction has exchange rate data
            expect(columns).toContain(CONST.SEARCH.TABLE_COLUMNS.EXCHANGE_RATE);
            // Selected custom columns should still be present
            expect(columns).toContain(CONST.SEARCH.TABLE_COLUMNS.DATE);
            expect(columns).toContain(CONST.SEARCH.TABLE_COLUMNS.TOTAL);
        });

        test('Should show EXCHANGE_RATE column when transaction has exchange rate data', () => {
            const baseTransaction = searchResults.data[`transactions_${transactionID}`];
            const testTransaction = {
                ...baseTransaction,
                transactionID: 'test',
                merchant: 'Test Merchant',
                groupExchangeRate: 1.25,
                groupCurrency: 'EUR',
                currency: 'USD',
            };

            const visibleColumns = [CONST.SEARCH.TABLE_COLUMNS.DATE, CONST.SEARCH.TABLE_COLUMNS.MERCHANT, CONST.SEARCH.TABLE_COLUMNS.EXCHANGE_RATE, CONST.SEARCH.TABLE_COLUMNS.TOTAL_AMOUNT];
            const columns = SearchUIUtils.getColumnsToShow({currentAccountID: submitterAccountID, data: [testTransaction], visibleColumns, isExpenseReportView: true});

            expect(columns).toContain(CONST.SEARCH.TABLE_COLUMNS.EXCHANGE_RATE);
        });

        test('Should show empty CARD column in expense report view when selected', () => {
            const baseTransaction = searchResults.data[`transactions_${transactionID}`];
            const testTransaction = {
                ...baseTransaction,
                transactionID: 'test',
                merchant: 'Test Merchant',
                cardID: undefined,
            };

            const visibleColumns = [CONST.SEARCH.TABLE_COLUMNS.DATE, CONST.SEARCH.TABLE_COLUMNS.CARD, CONST.SEARCH.TABLE_COLUMNS.TOTAL_AMOUNT];
            const columns = SearchUIUtils.getColumnsToShow({currentAccountID: submitterAccountID, data: [testTransaction], visibleColumns, isExpenseReportView: true});

            // CARD is selected, so it shows even when no transaction has a card name
            expect(columns).toContain(CONST.SEARCH.TABLE_COLUMNS.CARD);
        });

        test('Should show CARD column when transaction has cardName', () => {
            const baseTransaction = searchResults.data[`transactions_${transactionID}`];
            const testTransaction = {
                ...baseTransaction,
                transactionID: 'test',
                merchant: 'Test Merchant',
                cardID: 12345,
                cardName: 'Test Card',
            };

            const visibleColumns = [CONST.SEARCH.TABLE_COLUMNS.DATE, CONST.SEARCH.TABLE_COLUMNS.CARD, CONST.SEARCH.TABLE_COLUMNS.TOTAL_AMOUNT];
            const columns = SearchUIUtils.getColumnsToShow({currentAccountID: submitterAccountID, data: [testTransaction], visibleColumns, isExpenseReportView: true});

            expect(columns).toContain(CONST.SEARCH.TABLE_COLUMNS.CARD);
        });

        test('Should show empty POSTED column in expense report view when selected', () => {
            const baseTransaction = searchResults.data[`transactions_${transactionID}`];
            const testTransaction = {
                ...baseTransaction,
                transactionID: 'test',
                merchant: 'Test Merchant',
                posted: undefined,
            };

            const visibleColumns = [CONST.SEARCH.TABLE_COLUMNS.DATE, CONST.SEARCH.TABLE_COLUMNS.POSTED, CONST.SEARCH.TABLE_COLUMNS.TOTAL_AMOUNT];
            const columns = SearchUIUtils.getColumnsToShow({currentAccountID: submitterAccountID, data: [testTransaction], visibleColumns, isExpenseReportView: true});

            // POSTED is selected, so it shows even when no transaction has a posting date
            expect(columns).toContain(CONST.SEARCH.TABLE_COLUMNS.POSTED);
        });

        test('Should show POSTED column when a transaction has a posting date', () => {
            const baseTransaction = searchResults.data[`transactions_${transactionID}`];
            const testTransaction = {
                ...baseTransaction,
                transactionID: 'test',
                merchant: 'Test Merchant',
                posted: '20240115',
            };

            const visibleColumns = [CONST.SEARCH.TABLE_COLUMNS.DATE, CONST.SEARCH.TABLE_COLUMNS.POSTED, CONST.SEARCH.TABLE_COLUMNS.TOTAL_AMOUNT];
            const columns = SearchUIUtils.getColumnsToShow({currentAccountID: submitterAccountID, data: [testTransaction], visibleColumns, isExpenseReportView: true});

            expect(columns).toContain(CONST.SEARCH.TABLE_COLUMNS.POSTED);
        });

        test('Should show empty ORIGINAL_AMOUNT column in expense report view when selected', () => {
            const baseTransaction = searchResults.data[`transactions_${transactionID}`];
            const testTransaction = {
                ...baseTransaction,
                transactionID: 'test',
                merchant: 'Test Merchant',
                groupExchangeRate: undefined,
                convertedAmount: undefined,
            };

            const visibleColumns = [CONST.SEARCH.TABLE_COLUMNS.DATE, CONST.SEARCH.TABLE_COLUMNS.ORIGINAL_AMOUNT, CONST.SEARCH.TABLE_COLUMNS.TOTAL];
            const columns = SearchUIUtils.getColumnsToShow({currentAccountID: submitterAccountID, data: [testTransaction], visibleColumns, isExpenseReportView: true});

            // ORIGINAL_AMOUNT is selected, so it shows even when no transaction has a currency conversion
            expect(columns).toContain(CONST.SEARCH.TABLE_COLUMNS.ORIGINAL_AMOUNT);
        });

        test('Should show ORIGINAL_AMOUNT column when a transaction has a currency conversion', () => {
            const baseTransaction = searchResults.data[`transactions_${transactionID}`];
            const testTransaction = {
                ...baseTransaction,
                transactionID: 'test',
                merchant: 'Test Merchant',
                groupExchangeRate: 1.25,
                groupCurrency: 'EUR',
                currency: 'USD',
            };

            const visibleColumns = [CONST.SEARCH.TABLE_COLUMNS.DATE, CONST.SEARCH.TABLE_COLUMNS.ORIGINAL_AMOUNT, CONST.SEARCH.TABLE_COLUMNS.TOTAL_AMOUNT];
            const columns = SearchUIUtils.getColumnsToShow({currentAccountID: submitterAccountID, data: [testTransaction], visibleColumns, isExpenseReportView: true});

            expect(columns).toContain(CONST.SEARCH.TABLE_COLUMNS.ORIGINAL_AMOUNT);
        });

        test('Should not show POSTED or ORIGINAL_AMOUNT by default in expense report view when not explicitly selected', () => {
            const baseTransaction = searchResults.data[`transactions_${transactionID}`];
            // Transaction has BOTH a posting date and a currency conversion, but no custom column
            // selection is provided (visibleColumns is empty). POSTED and ORIGINAL_AMOUNT must only
            // appear when the user explicitly picks them, not in the default report view.
            const testTransaction = {
                ...baseTransaction,
                transactionID: 'test',
                merchant: 'Test Merchant',
                posted: '20240115',
                groupExchangeRate: 1.25,
                groupCurrency: 'EUR',
                currency: 'USD',
            };

            const columns = SearchUIUtils.getColumnsToShow({currentAccountID: submitterAccountID, data: [testTransaction], visibleColumns: [], isExpenseReportView: true});

            expect(columns).not.toContain(CONST.SEARCH.TABLE_COLUMNS.POSTED);
            expect(columns).not.toContain(CONST.SEARCH.TABLE_COLUMNS.ORIGINAL_AMOUNT);
        });

        test('Should show empty TAX columns in expense report view when selected', () => {
            const baseTransaction = searchResults.data[`transactions_${transactionID}`];
            const testTransaction = {
                ...baseTransaction,
                transactionID: 'test',
                merchant: 'Test Merchant',
                taxCode: undefined,
                taxAmount: undefined,
            };

            const visibleColumns = [CONST.SEARCH.TABLE_COLUMNS.DATE, CONST.SEARCH.TABLE_COLUMNS.TAX_RATE, CONST.SEARCH.TABLE_COLUMNS.TAX_AMOUNT, CONST.SEARCH.TABLE_COLUMNS.TOTAL_AMOUNT];
            const columns = SearchUIUtils.getColumnsToShow({currentAccountID: submitterAccountID, data: [testTransaction], visibleColumns, isExpenseReportView: true});

            // TAX columns are selected, so they show even when no transaction has tax data
            expect(columns).toContain(CONST.SEARCH.TABLE_COLUMNS.TAX_RATE);
            expect(columns).toContain(CONST.SEARCH.TABLE_COLUMNS.TAX_AMOUNT);
        });

        test('Should show TAX columns when transaction has tax data', () => {
            const baseTransaction = searchResults.data[`transactions_${transactionID}`];
            const testTransaction = {
                ...baseTransaction,
                transactionID: 'test',
                merchant: 'Test Merchant',
                taxCode: 'VAT_20',
                taxAmount: 500,
            };

            const visibleColumns = [CONST.SEARCH.TABLE_COLUMNS.DATE, CONST.SEARCH.TABLE_COLUMNS.TAX_RATE, CONST.SEARCH.TABLE_COLUMNS.TAX_AMOUNT, CONST.SEARCH.TABLE_COLUMNS.TOTAL_AMOUNT];
            const columns = SearchUIUtils.getColumnsToShow({currentAccountID: submitterAccountID, data: [testTransaction], visibleColumns, isExpenseReportView: true});

            expect(columns).toContain(CONST.SEARCH.TABLE_COLUMNS.TAX_RATE);
            expect(columns).toContain(CONST.SEARCH.TABLE_COLUMNS.TAX_AMOUNT);
        });

        test('Should show TAX columns when user selected them and the workspace has taxes enabled, even for transactions with null tax fields', () => {
            // Repro for the issue raised on GH #82252: expenses created before taxes were
            // enabled have null taxCode/taxAmount/taxValue and never get backfilled, so the
            // per-transaction check alone would hide the columns even though the user has
            // both selected the columns and enabled taxes on the workspace.
            const baseTransaction = searchResults.data[`transactions_${transactionID}`];
            const legacyTransaction = {
                ...baseTransaction,
                transactionID: 'legacy',
                merchant: 'Legacy Expense',
                taxCode: undefined,
                taxAmount: undefined,
            };
            const visibleColumns = [CONST.SEARCH.TABLE_COLUMNS.DATE, CONST.SEARCH.TABLE_COLUMNS.TAX_RATE, CONST.SEARCH.TABLE_COLUMNS.TAX_AMOUNT, CONST.SEARCH.TABLE_COLUMNS.TOTAL_AMOUNT];
            const columns = SearchUIUtils.getColumnsToShow({
                currentAccountID: submitterAccountID,
                data: [legacyTransaction],
                visibleColumns,
                isExpenseReportView: true,
                isPolicyTaxEnabled: true,
            });

            expect(columns).toContain(CONST.SEARCH.TABLE_COLUMNS.TAX_RATE);
            expect(columns).toContain(CONST.SEARCH.TABLE_COLUMNS.TAX_AMOUNT);
        });

        test('Should NOT inject TAX columns when the workspace has taxes enabled but the user did not select them', () => {
            // Guard: enabling taxes on the workspace must not force the columns into the
            // result if the user deselected them in the column selector. The customResult
            // path filters to the user's selection, so unselected columns stay hidden even
            // when columns[TAX_RATE]/[TAX_AMOUNT] get flipped on internally.
            const baseTransaction = searchResults.data[`transactions_${transactionID}`];
            const legacyTransaction = {
                ...baseTransaction,
                transactionID: 'legacy',
                merchant: 'Legacy Expense',
                taxCode: undefined,
                taxAmount: undefined,
            };
            const visibleColumns = [CONST.SEARCH.TABLE_COLUMNS.DATE, CONST.SEARCH.TABLE_COLUMNS.MERCHANT, CONST.SEARCH.TABLE_COLUMNS.TOTAL_AMOUNT];
            const columns = SearchUIUtils.getColumnsToShow({
                currentAccountID: submitterAccountID,
                data: [legacyTransaction],
                visibleColumns,
                isExpenseReportView: true,
                isPolicyTaxEnabled: true,
            });

            expect(columns).not.toContain(CONST.SEARCH.TABLE_COLUMNS.TAX_RATE);
            expect(columns).not.toContain(CONST.SEARCH.TABLE_COLUMNS.TAX_AMOUNT);
        });

        test('Should show selected TAX columns even when the workspace has no taxes enabled', () => {
            // The columns are part of the user's custom selection, so they show even without a
            // tax-enabled policy and without per-transaction tax data.
            const baseTransaction = searchResults.data[`transactions_${transactionID}`];
            const legacyTransaction = {
                ...baseTransaction,
                transactionID: 'legacy',
                merchant: 'Legacy Expense',
                taxCode: undefined,
                taxAmount: undefined,
            };
            const visibleColumns = [CONST.SEARCH.TABLE_COLUMNS.DATE, CONST.SEARCH.TABLE_COLUMNS.TAX_RATE, CONST.SEARCH.TABLE_COLUMNS.TAX_AMOUNT, CONST.SEARCH.TABLE_COLUMNS.TOTAL_AMOUNT];
            const columns = SearchUIUtils.getColumnsToShow({
                currentAccountID: submitterAccountID,
                data: [legacyTransaction],
                visibleColumns,
                isExpenseReportView: true,
                isPolicyTaxEnabled: false,
            });

            expect(columns).toContain(CONST.SEARCH.TABLE_COLUMNS.TAX_RATE);
            expect(columns).toContain(CONST.SEARCH.TABLE_COLUMNS.TAX_AMOUNT);
        });

        test('Should show AMOUNT by default and hide TOTAL in expense report view when no conversion', () => {
            const baseTransaction = searchResults.data[`transactions_${transactionID}`];
            const testTransaction = {
                ...baseTransaction,
                transactionID: 'test',
                merchant: 'Test Merchant',
                groupExchangeRate: undefined,
                currencyConversionRate: undefined,
                convertedAmount: undefined,
            };

            const columns = SearchUIUtils.getColumnsToShow({currentAccountID: submitterAccountID, data: [testTransaction], visibleColumns: [], isExpenseReportView: true});

            expect(columns).toContain(CONST.SEARCH.TABLE_COLUMNS.TOTAL_AMOUNT);
            expect(columns).not.toContain(CONST.SEARCH.TABLE_COLUMNS.TOTAL);
        });

        test('Should show selected TOTAL from custom expense report columns when there is no conversion', () => {
            const baseTransaction = searchResults.data[`transactions_${transactionID}`];
            const testTransaction = {
                ...baseTransaction,
                transactionID: 'test',
                merchant: 'Test Merchant',
                groupExchangeRate: undefined,
                currencyConversionRate: undefined,
                convertedAmount: undefined,
            };

            const visibleColumns = [CONST.SEARCH.TABLE_COLUMNS.DATE, CONST.SEARCH.TABLE_COLUMNS.TOTAL_AMOUNT, CONST.SEARCH.TABLE_COLUMNS.TOTAL];
            const columns = SearchUIUtils.getColumnsToShow({currentAccountID: submitterAccountID, data: [testTransaction], visibleColumns, isExpenseReportView: true});

            expect(columns).toContain(CONST.SEARCH.TABLE_COLUMNS.TOTAL_AMOUNT);
            expect(columns).toContain(CONST.SEARCH.TABLE_COLUMNS.TOTAL);
        });

        test('Should show TOTAL from custom expense report columns when there is a conversion', () => {
            const baseTransaction = searchResults.data[`transactions_${transactionID}`];
            const testTransaction = {
                ...baseTransaction,
                transactionID: 'test',
                merchant: 'Test Merchant',
                currency: 'EUR',
                groupCurrency: 'USD',
                groupExchangeRate: 1.1,
                convertedAmount: 2500,
            };

            const visibleColumns = [CONST.SEARCH.TABLE_COLUMNS.DATE, CONST.SEARCH.TABLE_COLUMNS.TOTAL_AMOUNT, CONST.SEARCH.TABLE_COLUMNS.TOTAL];
            const columns = SearchUIUtils.getColumnsToShow({currentAccountID: submitterAccountID, data: [testTransaction], visibleColumns, isExpenseReportView: true});

            expect(columns).toContain(CONST.SEARCH.TABLE_COLUMNS.TOTAL_AMOUNT);
            expect(columns).toContain(CONST.SEARCH.TABLE_COLUMNS.TOTAL);
            expect(columns.indexOf(CONST.SEARCH.TABLE_COLUMNS.TOTAL_AMOUNT)).toBeLessThan(columns.indexOf(CONST.SEARCH.TABLE_COLUMNS.TOTAL));
        });

        test('Should show AMOUNT and TOTAL by default when transaction has a real conversion (currencies differ)', () => {
            const baseTransaction = searchResults.data[`transactions_${transactionID}`];
            const testTransaction = {
                ...baseTransaction,
                transactionID: 'test',
                merchant: 'Test Merchant',
                currency: 'EUR',
                groupCurrency: 'USD',
                groupExchangeRate: 1.1,
                convertedAmount: 2500,
            };

            const columns = SearchUIUtils.getColumnsToShow({currentAccountID: submitterAccountID, data: [testTransaction], visibleColumns: [], isExpenseReportView: true});

            expect(columns).toContain(CONST.SEARCH.TABLE_COLUMNS.TOTAL_AMOUNT);
            expect(columns).toContain(CONST.SEARCH.TABLE_COLUMNS.TOTAL);
            expect(columns.indexOf(CONST.SEARCH.TABLE_COLUMNS.TOTAL_AMOUNT)).toBeLessThan(columns.indexOf(CONST.SEARCH.TABLE_COLUMNS.TOTAL));
        });

        test('Should show selected columns regardless of whether any transaction has data for them', () => {
            const baseTransaction = searchResults.data[`transactions_${transactionID}`];
            const emptyTransaction = {
                ...baseTransaction,
                transactionID: 'empty',
                merchant: 'Test Merchant',
                cardID: undefined,
                taxCode: undefined,
            };
            const transactionWithCard = {
                ...baseTransaction,
                transactionID: 'withCard',
                merchant: 'Test Merchant 2',
                cardID: 12345,
                cardName: 'Test Card',
                taxCode: undefined,
            };

            const visibleColumns = [CONST.SEARCH.TABLE_COLUMNS.DATE, CONST.SEARCH.TABLE_COLUMNS.CARD, CONST.SEARCH.TABLE_COLUMNS.TAX_RATE, CONST.SEARCH.TABLE_COLUMNS.TOTAL_AMOUNT];
            const columns = SearchUIUtils.getColumnsToShow({currentAccountID: submitterAccountID, data: [emptyTransaction, transactionWithCard], visibleColumns, isExpenseReportView: true});

            // CARD is selected and one transaction has a card name
            expect(columns).toContain(CONST.SEARCH.TABLE_COLUMNS.CARD);
            // TAX_RATE is selected, so it shows even though no transaction has taxCode
            expect(columns).toContain(CONST.SEARCH.TABLE_COLUMNS.TAX_RATE);
        });

        test('Should always show selected columns regardless of data, and COMMENTS when shouldShowCommentsColumn is true', () => {
            const baseTransaction = searchResults.data[`transactions_${transactionID}`];
            const testTransaction = {
                ...baseTransaction,
                transactionID: 'test',
                merchant: '',
                modifiedMerchant: '',
            };

            const visibleColumns = [CONST.SEARCH.TABLE_COLUMNS.RECEIPT, CONST.SEARCH.TABLE_COLUMNS.DATE, CONST.SEARCH.TABLE_COLUMNS.MERCHANT, CONST.SEARCH.TABLE_COLUMNS.TOTAL_AMOUNT];
            const columns = SearchUIUtils.getColumnsToShow({
                currentAccountID: submitterAccountID,
                data: [testTransaction],
                visibleColumns,
                isExpenseReportView: true,
                shouldShowCommentsColumn: true,
            });

            // Always-shown columns should be present
            expect(columns).toContain(CONST.SEARCH.TABLE_COLUMNS.RECEIPT);
            expect(columns).toContain(CONST.SEARCH.TABLE_COLUMNS.DATE);
            expect(columns).toContain(CONST.SEARCH.TABLE_COLUMNS.TOTAL_AMOUNT);
            expect(columns).toContain(CONST.SEARCH.TABLE_COLUMNS.TYPE);
            expect(columns).toContain(CONST.SEARCH.TABLE_COLUMNS.COMMENTS);
            // MERCHANT is selected, so it shows even with no data
            expect(columns).toContain(CONST.SEARCH.TABLE_COLUMNS.MERCHANT);

            // Without shouldShowCommentsColumn, COMMENTS should not appear
            const columnsWithoutComments = SearchUIUtils.getColumnsToShow({
                currentAccountID: submitterAccountID,
                data: [testTransaction],
                visibleColumns,
                isExpenseReportView: true,
            });
            expect(columnsWithoutComments).not.toContain(CONST.SEARCH.TABLE_COLUMNS.COMMENTS);
        });
    });

    describe('Test getCustomColumns', () => {
        it('should return custom columns for EXPENSE type', () => {
            const columns = getCustomColumns(CONST.SEARCH.DATA_TYPES.EXPENSE);
            expect(columns).toEqual(Object.values(CONST.SEARCH.TYPE_CUSTOM_COLUMNS.EXPENSE));
        });

        it('should return custom columns for CATEGORY groupBy', () => {
            const columns = getCustomColumns(CONST.SEARCH.GROUP_BY.CATEGORY);
            expect(columns).toEqual(Object.values(CONST.SEARCH.GROUP_CUSTOM_COLUMNS.CATEGORY));
            expect(columns).toContain(CONST.SEARCH.TABLE_COLUMNS.GROUP_CATEGORY);
            expect(columns).toContain(CONST.SEARCH.TABLE_COLUMNS.GROUP_EXPENSES);
            expect(columns).toContain(CONST.SEARCH.TABLE_COLUMNS.GROUP_TOTAL);
        });

        it('should return custom columns for MERCHANT groupBy', () => {
            const columns = getCustomColumns(CONST.SEARCH.GROUP_BY.MERCHANT);
            expect(columns).toEqual(Object.values(CONST.SEARCH.GROUP_CUSTOM_COLUMNS.MERCHANT));
            expect(columns).toContain(CONST.SEARCH.TABLE_COLUMNS.GROUP_MERCHANT);
            expect(columns).toContain(CONST.SEARCH.TABLE_COLUMNS.GROUP_EXPENSES);
            expect(columns).toContain(CONST.SEARCH.TABLE_COLUMNS.GROUP_TOTAL);
        });

        it('should return empty array for undefined value', () => {
            const columns = getCustomColumns(undefined);
            expect(columns).toEqual([]);
        });
    });

    describe('Test getCustomColumnDefault', () => {
        it('should return default columns for EXPENSE type', () => {
            const columns = SearchUIUtils.getCustomColumnDefault(CONST.SEARCH.DATA_TYPES.EXPENSE);
            expect(columns).toEqual(CONST.SEARCH.TYPE_DEFAULT_COLUMNS.EXPENSE);
        });

        it('should return default columns for CATEGORY groupBy', () => {
            const columns = SearchUIUtils.getCustomColumnDefault(CONST.SEARCH.GROUP_BY.CATEGORY);
            expect(columns).toEqual(CONST.SEARCH.GROUP_DEFAULT_COLUMNS.CATEGORY);
            expect(columns).toContain(CONST.SEARCH.TABLE_COLUMNS.GROUP_CATEGORY);
            expect(columns).toContain(CONST.SEARCH.TABLE_COLUMNS.GROUP_EXPENSES);
            expect(columns).toContain(CONST.SEARCH.TABLE_COLUMNS.GROUP_TOTAL);
        });

        it('should return default columns for MERCHANT groupBy', () => {
            const columns = SearchUIUtils.getCustomColumnDefault(CONST.SEARCH.GROUP_BY.MERCHANT);
            expect(columns).toEqual(CONST.SEARCH.GROUP_DEFAULT_COLUMNS.MERCHANT);
            expect(columns).toContain(CONST.SEARCH.TABLE_COLUMNS.GROUP_MERCHANT);
            expect(columns).toContain(CONST.SEARCH.TABLE_COLUMNS.GROUP_EXPENSES);
            expect(columns).toContain(CONST.SEARCH.TABLE_COLUMNS.GROUP_TOTAL);
        });

        it('should return empty array for undefined value', () => {
            const columns = SearchUIUtils.getCustomColumnDefault(undefined);
            expect(columns).toEqual([]);
        });
    });

    describe('Test getSearchColumnTranslationKey', () => {
        it('should return correct translation key for GROUP_CATEGORY', () => {
            const translationKey = SearchUIUtils.getSearchColumnTranslationKey(CONST.SEARCH.TABLE_COLUMNS.GROUP_CATEGORY);
            expect(translationKey).toBe('common.category');
        });

        it('should return correct translation key for GROUP_MERCHANT', () => {
            const translationKey = SearchUIUtils.getSearchColumnTranslationKey(CONST.SEARCH.TABLE_COLUMNS.GROUP_MERCHANT);
            expect(translationKey).toBe('common.merchant');
        });

        it('should return correct translation key for GROUP_EXPENSES', () => {
            const translationKey = SearchUIUtils.getSearchColumnTranslationKey(CONST.SEARCH.TABLE_COLUMNS.GROUP_EXPENSES);
            expect(translationKey).toBe('common.expenses');
        });

        it('should return correct translation key for GROUP_TOTAL', () => {
            const translationKey = SearchUIUtils.getSearchColumnTranslationKey(CONST.SEARCH.TABLE_COLUMNS.GROUP_TOTAL);
            expect(translationKey).toBe('common.total');
        });

        it('should return correct translation key for MERCHANT column', () => {
            const translationKey = SearchUIUtils.getSearchColumnTranslationKey(CONST.SEARCH.TABLE_COLUMNS.MERCHANT);
            expect(translationKey).toBe('common.merchant');
        });

        it('should return correct translation key for CATEGORY column', () => {
            const translationKey = SearchUIUtils.getSearchColumnTranslationKey(CONST.SEARCH.TABLE_COLUMNS.CATEGORY);
            expect(translationKey).toBe('common.category');
        });

        it('should return correct translation key for CATEGORY_GL_CODE sort column', () => {
            const translationKey = SearchUIUtils.getSearchColumnTranslationKey(CONST.SEARCH.SORT_BY_COLUMNS.CATEGORY_GL_CODE);
            expect(translationKey).toBe('common.categoryGLCode');
        });

        it('should return correct translation key for TAG_GL_CODE column', () => {
            const translationKey = SearchUIUtils.getSearchColumnTranslationKey(CONST.SEARCH.TABLE_COLUMNS.TAG_GL_CODE);
            expect(translationKey).toBe('common.tagGLCode');
        });

        it('should return correct translation key for WITHDRAWAL_ID column', () => {
            const translationKey = SearchUIUtils.getSearchColumnTranslationKey(CONST.SEARCH.TABLE_COLUMNS.WITHDRAWAL_ID);
            expect(translationKey).toBe('common.withdrawalID');
        });

        it('should return correct translation key for TRANSACTION_ID column', () => {
            // Given the Transaction ID column, whose header is also sent as the export column label
            // When its translation key is resolved
            const translationKey = SearchUIUtils.getSearchColumnTranslationKey(CONST.SEARCH.TABLE_COLUMNS.TRANSACTION_ID);

            // Then it uses the Transaction ID label
            expect(translationKey).toBe('common.transactionID');
        });

        it('should label the DECLINED column with the Rejected filter label', () => {
            // Given the Rejected column, whose header is also sent as the export column label
            // When its translation key is resolved for expenses and expense reports
            const expenseKey = SearchUIUtils.getSearchColumnTranslationKey(CONST.SEARCH.TABLE_COLUMNS.DECLINED, CONST.SEARCH.DATA_TYPES.EXPENSE);
            const expenseReportKey = SearchUIUtils.getSearchColumnTranslationKey(CONST.SEARCH.TABLE_COLUMNS.DECLINED, CONST.SEARCH.DATA_TYPES.EXPENSE_REPORT);

            // Then it reuses the declined: filter's "Rejected" label, so the column, the filter, and the export header match
            expect(expenseKey).toBe('search.filters.rejected');
            expect(expenseReportKey).toBe('search.filters.rejected');
        });
    });

    describe('Test getExportCurrencyColumn', () => {
        it('returns the currency column of each amount column', () => {
            // Given amount columns from expense, report, and group rows
            // When getting the export currency column of each one
            // Then each returns its currency column key and header
            expect(SearchUIUtils.getExportCurrencyColumn(CONST.SEARCH.TABLE_COLUMNS.TOTAL_AMOUNT)).toEqual({key: 'currency', translationKey: 'common.currency'});
            expect(SearchUIUtils.getExportCurrencyColumn(CONST.SEARCH.TABLE_COLUMNS.ORIGINAL_AMOUNT)).toEqual({key: 'originalCurrency', translationKey: 'search.filters.purchaseCurrency'});
            expect(SearchUIUtils.getExportCurrencyColumn(CONST.SEARCH.TABLE_COLUMNS.CONVERTED_AMOUNT)).toEqual({key: 'convertedCurrency', translationKey: 'export.convertedCurrency'});
            expect(SearchUIUtils.getExportCurrencyColumn(CONST.SEARCH.TABLE_COLUMNS.TOTAL)).toEqual({key: 'reportCurrency', translationKey: 'export.reportCurrency'});
            expect(SearchUIUtils.getExportCurrencyColumn(CONST.SEARCH.TABLE_COLUMNS.GROUP_TOTAL)).toEqual({key: 'groupCurrency', translationKey: 'common.groupCurrency'});
            expect(SearchUIUtils.getExportCurrencyColumn(CONST.SEARCH.TABLE_COLUMNS.GROUP_AMOUNT_DEBITED)).toEqual({key: 'groupDebitedCurrency', translationKey: 'export.debitedCurrency'});
        });

        it('returns undefined for columns that are not amounts', () => {
            // Given columns that hold text or dates
            // When asking for their currency column
            // Then there is none, so the export adds no column after them
            expect(SearchUIUtils.getExportCurrencyColumn(CONST.SEARCH.TABLE_COLUMNS.MERCHANT)).toBeUndefined();
            expect(SearchUIUtils.getExportCurrencyColumn(CONST.SEARCH.TABLE_COLUMNS.GROUP_WITHDRAWN)).toBeUndefined();
        });
    });

    describe('createAndOpenSearchTransactionThread', () => {
        const threadReportID = 'thread-report-123';
        const threadReport = {reportID: threadReportID};
        const transactionListItem = getTransactionListItem(0);
        const backTo = '/search/all';
        const introSelectedData: OnyxTypes.IntroSelected = {choice: CONST.ONBOARDING_CHOICES.MANAGE_TEAM};
        const currentUserLogin = 'test@example.com';
        const currentUserAccountID = 1;
        const personalDetails: OnyxTypes.PersonalDetailsList = {[currentUserAccountID]: {accountID: currentUserAccountID, login: currentUserLogin}};
        const baseParams = {
            conciergeChat: undefined,
            item: transactionListItem,
            introSelected: introSelectedData,
            getCurrencyDecimals: getCurrencyDecimalsLocal,
            backTo,
            currentUserLogin,
            currentUserAccountID,
            personalDetails,
            isSelfTourViewed: false,
            hasCompletedGuidedSetupFlow: true,
            delegateAccountID: undefined,
            IOUTransactionID: threadReportID,
        };

        beforeEach(() => {
            jest.clearAllMocks();
        });

        test('Should create transaction thread report and set optimistic data necessary for its preview', () => {
            jest.mocked(createTransactionThreadReport).mockReturnValue(threadReport);

            SearchUIUtils.createAndOpenSearchTransactionThread({...baseParams, shouldNavigate: false});

            expect(setOptimisticDataForTransactionThreadPreview).toHaveBeenCalled();
            // The full reportAction is passed to preserve originalMessage.type for proper expense type detection
            expect(createTransactionThreadReport).toHaveBeenCalledWith({
                introSelected: introSelectedData,
                conciergeChat: undefined,
                currentUserLogin,
                currentUserAccountID,
                iouReport: report1,
                iouReportAction: reportAction1,
                transaction: undefined,
                transactionViolations: undefined,
                personalDetails,
                isSelfTourViewed: false,
                hasCompletedGuidedSetupFlow: true,
                isOwnedByCurrentUser: false,
            });
        });

        test("Should pass the expense report policy's full policy snapshot marker when creating the transaction thread", () => {
            // Given markers cached for the expense report's policy and for another policy
            jest.mocked(createTransactionThreadReport).mockReturnValue(threadReport);
            const fullPolicySnapshotLastModifiedByPolicyID = {[policyID]: 123, otherPolicyID: 456};

            // When the expense is opened from Search
            SearchUIUtils.createAndOpenSearchTransactionThread({...baseParams, shouldNavigate: false, fullPolicySnapshotLastModifiedByPolicyID});

            // Then the thread is created with the marker of the expense report's own policy
            expect(createTransactionThreadReport).toHaveBeenCalledWith(expect.objectContaining({iouReport: report1, fullPolicySnapshotLastModified: 123}));
        });

        test("Should not create a transaction thread in the current user's self DM for another user's unreported expense", () => {
            // Given an unreported expense owned by another user whose self DM is unknown
            const unreportedTransaction = {
                ...transactionListItem,
                reportID: CONST.REPORT.UNREPORTED_REPORT_ID,
                report: undefined,
                reportAction: {...reportAction1, actorAccountID: currentUserAccountID + 1, reportID: undefined},
            };

            // When the current user opens the expense from Search
            const targetReportID = SearchUIUtils.createAndOpenSearchTransactionThread({...baseParams, item: unreportedTransaction});

            // Then no optimistic data, transaction thread, or navigation is created
            expect(targetReportID).toBeUndefined();
            expect(setOptimisticDataForTransactionThreadPreview).not.toHaveBeenCalled();
            expect(createTransactionThreadReport).not.toHaveBeenCalled();
            expect(Navigation.navigate).not.toHaveBeenCalled();
        });

        test("Should create a transaction thread in the owner's self DM for another user's unreported expense", () => {
            // Given an unreported expense whose IOU action Search returns from another user's self DM
            jest.mocked(createTransactionThreadReport).mockReturnValue(threadReport);
            const ownerSelfDMReportID = 'owner-self-dm';
            const unreportedTransaction = {
                ...transactionListItem,
                reportID: CONST.REPORT.UNREPORTED_REPORT_ID,
                report: undefined,
                reportAction: {...reportAction1, actorAccountID: currentUserAccountID + 1, reportID: ownerSelfDMReportID},
            };

            // When the current user opens the expense from Search
            const targetReportID = SearchUIUtils.createAndOpenSearchTransactionThread({...baseParams, item: unreportedTransaction, shouldNavigate: false});

            // Then the transaction thread is created under the owner's self DM instead of the current user's
            expect(targetReportID).toBe(threadReportID);
            expect(createTransactionThreadReport).toHaveBeenCalledWith(
                expect.objectContaining({
                    iouReportAction: unreportedTransaction.reportAction,
                    selfDMReportID: ownerSelfDMReportID,
                }),
            );
        });

        test("Should create a transaction thread in the current user's self DM from Search when it is not loaded locally", () => {
            // Given the current user's self DM is not in Onyx, and Search returns their own unreported expense's IOU action from that self DM
            expect(findSelfDMReportID()).toBeUndefined();
            jest.mocked(createTransactionThreadReport).mockReturnValue(threadReport);
            const currentUserSelfDMReportID = 'current-user-self-dm';
            const unreportedTransaction = {
                ...transactionListItem,
                reportID: CONST.REPORT.UNREPORTED_REPORT_ID,
                report: undefined,
                reportAction: {...reportAction1, actorAccountID: currentUserAccountID, reportID: currentUserSelfDMReportID},
            };

            // When the current user opens the expense from Search
            const targetReportID = SearchUIUtils.createAndOpenSearchTransactionThread({...baseParams, item: unreportedTransaction, shouldNavigate: false});

            // Then the transaction thread is still created in their self DM using the unreported transaction data, instead of the click doing nothing
            expect(targetReportID).toBe(threadReportID);
            expect(setOptimisticDataForTransactionThreadPreview).toHaveBeenCalled();
            expect(createTransactionThreadReport).toHaveBeenCalledWith(
                expect.objectContaining({
                    currentUserAccountID,
                    iouReport: undefined,
                    iouReportAction: unreportedTransaction.reportAction,
                    transaction: expect.objectContaining({reportID: CONST.REPORT.UNREPORTED_REPORT_ID}),
                    selfDMReportID: currentUserSelfDMReportID,
                }),
            );
        });

        test("Should fall back to the current user's self DM when Search returns the IOU action without its report", async () => {
            // Given the current user's self DM in Onyx and their own unreported expense whose IOU action has no reportID
            jest.mocked(createTransactionThreadReport).mockReturnValue(threadReport);
            await Onyx.merge(`${ONYXKEYS.COLLECTION.REPORT}fallback-self-dm`, {reportID: 'fallback-self-dm', type: CONST.REPORT.TYPE.CHAT, chatType: CONST.REPORT.CHAT_TYPE.SELF_DM});
            await waitForBatchedUpdates();
            const unreportedTransaction = {
                ...transactionListItem,
                reportID: CONST.REPORT.UNREPORTED_REPORT_ID,
                report: undefined,
                reportAction: {...reportAction1, actorAccountID: currentUserAccountID, reportID: undefined},
            };

            // When the current user opens the expense from Search
            SearchUIUtils.createAndOpenSearchTransactionThread({...baseParams, item: unreportedTransaction, shouldNavigate: false});

            // Then the thread falls back to their own self DM
            const expectedSelfDMReportID = findSelfDMReportID();
            expect(expectedSelfDMReportID).toBeDefined();
            expect(createTransactionThreadReport).toHaveBeenCalledWith(expect.objectContaining({selfDMReportID: expectedSelfDMReportID}));
        });

        test("Should not treat the unreported report ID on the IOU action as the owner's self DM", async () => {
            // Given the current user's self DM in Onyx and their own unreported expense whose IOU action carries the unreported placeholder as its reportID
            jest.mocked(createTransactionThreadReport).mockReturnValue(threadReport);
            await Onyx.merge(`${ONYXKEYS.COLLECTION.REPORT}fallback-self-dm`, {reportID: 'fallback-self-dm', type: CONST.REPORT.TYPE.CHAT, chatType: CONST.REPORT.CHAT_TYPE.SELF_DM});
            await waitForBatchedUpdates();
            const unreportedTransaction = {
                ...transactionListItem,
                reportID: CONST.REPORT.UNREPORTED_REPORT_ID,
                report: undefined,
                reportAction: {...reportAction1, actorAccountID: currentUserAccountID, reportID: CONST.REPORT.UNREPORTED_REPORT_ID},
            };

            // When the current user opens the expense from Search
            SearchUIUtils.createAndOpenSearchTransactionThread({...baseParams, item: unreportedTransaction, shouldNavigate: false});

            // Then the thread goes to their real self DM, because report 0 is not a chat and parenting a thread there would leave a bogus report in Onyx
            const expectedSelfDMReportID = findSelfDMReportID();
            expect(expectedSelfDMReportID).toBeDefined();
            expect(createTransactionThreadReport).toHaveBeenCalledWith(expect.objectContaining({selfDMReportID: expectedSelfDMReportID}));
        });

        test("Should create a transaction thread in the current user's self DM when the Search row has no IOU action", async () => {
            // Given the current user's own unreported expense whose IOU action is only in their local self DM, not on the Search row
            jest.mocked(createTransactionThreadReport).mockReturnValue(threadReport);
            const selfDMReportID = 'own-self-dm-no-row-action';
            const ownAction = {...reportAction1, actorAccountID: currentUserAccountID, reportID: selfDMReportID};
            await Onyx.merge(`${ONYXKEYS.COLLECTION.REPORT}${selfDMReportID}`, {reportID: selfDMReportID, type: CONST.REPORT.TYPE.CHAT, chatType: CONST.REPORT.CHAT_TYPE.SELF_DM});
            await Onyx.set(ONYXKEYS.SELF_DM_REPORT_ID, selfDMReportID);
            await Onyx.set(`${ONYXKEYS.COLLECTION.REPORT_ACTIONS}${selfDMReportID}`, {[ownAction.reportActionID]: ownAction});
            await waitForBatchedUpdates();
            const unreportedTransaction = {
                ...transactionListItem,
                reportID: CONST.REPORT.UNREPORTED_REPORT_ID,
                report: undefined,
                reportAction: undefined,
            };

            // When the current user opens the expense from Search
            SearchUIUtils.createAndOpenSearchTransactionThread({...baseParams, item: unreportedTransaction, shouldNavigate: false});

            // Then ownership is read from their self DM action, so the thread is created there instead of the click doing nothing
            expect(createTransactionThreadReport).toHaveBeenCalledWith(expect.objectContaining({selfDMReportID}));

            await Onyx.set(`${ONYXKEYS.COLLECTION.REPORT_ACTIONS}${selfDMReportID}`, null);
            await Onyx.set(`${ONYXKEYS.COLLECTION.REPORT}${selfDMReportID}`, null);
            await Onyx.set(ONYXKEYS.SELF_DM_REPORT_ID, null);
            await waitForBatchedUpdates();
        });

        describe('legacy unreported expense with no IOU action anywhere', () => {
            const selfDMReportID = 'own-self-dm-legacy';

            /** An unreported Search row with no IOU action, whose `from` is the card holder when the card is known. */
            function buildLegacyUnreportedItem(managedCard: boolean, fromAccountID: number) {
                return {
                    ...transactionListItem,
                    reportID: CONST.REPORT.UNREPORTED_REPORT_ID,
                    report: undefined,
                    reportAction: undefined,
                    managedCard,
                    from: {accountID: fromAccountID},
                };
            }

            beforeEach(async () => {
                // The current user's self DM is loaded but holds no IOU action for the expense
                jest.mocked(createTransactionThreadReport).mockReturnValue(threadReport);
                await Onyx.merge(`${ONYXKEYS.COLLECTION.REPORT}${selfDMReportID}`, {reportID: selfDMReportID, type: CONST.REPORT.TYPE.CHAT, chatType: CONST.REPORT.CHAT_TYPE.SELF_DM});
                await Onyx.set(ONYXKEYS.SELF_DM_REPORT_ID, selfDMReportID);
                await waitForBatchedUpdates();
            });

            afterEach(async () => {
                await Onyx.set(`${ONYXKEYS.COLLECTION.REPORT}${selfDMReportID}`, null);
                await Onyx.set(ONYXKEYS.SELF_DM_REPORT_ID, null);
                await waitForBatchedUpdates();
            });

            test("Should create the thread in the current user's self DM for an expense that is not on a managed card", () => {
                // Given an expense that is not on a managed card, which only its owner can see, so `from` is empty
                const item = buildLegacyUnreportedItem(false, CONST.REPORT.OWNER_ACCOUNT_ID_FAKE);

                // When the current user opens it from Search
                const targetReportID = SearchUIUtils.createAndOpenSearchTransactionThread({...baseParams, item, shouldNavigate: false});

                // Then the thread is created in their self DM as their own expense, with the transaction passed so the legacy fallback builds the missing action
                expect(targetReportID).toBe(threadReportID);
                expect(createTransactionThreadReport).toHaveBeenCalledWith(
                    expect.objectContaining({
                        selfDMReportID,
                        isOwnedByCurrentUser: true,
                        transaction: expect.objectContaining({reportID: CONST.REPORT.UNREPORTED_REPORT_ID}),
                    }),
                );
            });

            test("Should create the thread in the current user's self DM for an expense on their own managed card", () => {
                // Given an expense on a managed card that the current user holds
                const item = buildLegacyUnreportedItem(true, currentUserAccountID);

                // When the current user opens it from Search
                const targetReportID = SearchUIUtils.createAndOpenSearchTransactionThread({...baseParams, item, shouldNavigate: false});

                // Then the thread is created in their self DM as their own expense
                expect(targetReportID).toBe(threadReportID);
                expect(createTransactionThreadReport).toHaveBeenCalledWith(expect.objectContaining({selfDMReportID, isOwnedByCurrentUser: true}));
            });

            test("Should reopen the thread already created for another member's legacy expense", () => {
                // Given another member's legacy expense whose Search row already points at the thread opened for it
                const existingThreadReportID = 'legacy-thread-123';
                const item = {...buildLegacyUnreportedItem(true, currentUserAccountID + 1), transactionThreadReportID: existingThreadReportID};

                // When the admin opens it again, before Search refreshes the row with the IOU action
                const targetReportID = SearchUIUtils.createAndOpenSearchTransactionThread({...baseParams, item, shouldNavigate: false});

                // Then that thread opens, so a second tap doesn't create another thread and send another OpenReport
                expect(targetReportID).toBe(existingThreadReportID);
                expect(createTransactionThreadReport).not.toHaveBeenCalled();
            });

            test("Should open an expense on another member's managed card outside the admin's self DM", () => {
                // Given a legacy expense on another member's managed card, which an admin sees on their card feed
                const item = buildLegacyUnreportedItem(true, currentUserAccountID + 1);

                // When the admin opens it from a Search snapshot
                const snapshotHash = 67890;
                const targetReportID = SearchUIUtils.createAndOpenSearchTransactionThread({...baseParams, item, shouldNavigate: false, snapshotHash});

                // Then the thread opens without a self DM, because the member's is unknown, and gets the snapshot so the row can be linked to the thread
                expect(targetReportID).toBe(threadReportID);
                expect(createTransactionThreadReport).toHaveBeenCalledWith(
                    expect.objectContaining({
                        selfDMReportID: undefined,
                        isOwnedByCurrentUser: false,
                        transaction: expect.objectContaining({reportID: CONST.REPORT.UNREPORTED_REPORT_ID}),
                        snapshotHash,
                    }),
                );
            });
        });

        test("Should reuse the thread already created under another user's self DM instead of creating a new one", async () => {
            // Given another user's unreported expense whose IOU action in their self DM already points at a thread
            jest.mocked(createTransactionThreadReport).mockReset();
            const ownerSelfDMReportID = 'owner-self-dm-reopen';
            const childReportID = 'owner-thread-789';
            const ownerAction = {...reportAction1, actorAccountID: currentUserAccountID + 1, reportID: ownerSelfDMReportID};
            await Onyx.set(`${ONYXKEYS.COLLECTION.REPORT_ACTIONS}${ownerSelfDMReportID}`, {[ownerAction.reportActionID]: {...ownerAction, childReportID}});
            await waitForBatchedUpdates();
            const unreportedTransaction = {
                ...transactionListItem,
                reportID: CONST.REPORT.UNREPORTED_REPORT_ID,
                report: undefined,
                reportAction: ownerAction,
            };

            // When it is opened again from Search, whose snapshot row has no thread yet
            SearchUIUtils.createAndOpenSearchTransactionThread({...baseParams, item: unreportedTransaction, IOUTransactionID: undefined, shouldNavigate: true});

            // Then the existing thread is opened, so a second click doesn't send another OpenReport
            expect(createTransactionThreadReport).not.toHaveBeenCalled();
            expect(Navigation.navigate).toHaveBeenCalledWith(ROUTES.SEARCH_REPORT.getRoute({reportID: childReportID, backTo}));
        });

        test('Should not navigate if shouldNavigate = false', () => {
            SearchUIUtils.createAndOpenSearchTransactionThread({...baseParams, shouldNavigate: false});
            expect(Navigation.navigate).not.toHaveBeenCalled();
        });

        test('Should handle navigation if shouldNavigate = true', () => {
            SearchUIUtils.createAndOpenSearchTransactionThread({...baseParams, shouldNavigate: true});
            // For one-transaction reports (isOneTransactionReport = true), navigation goes to the parent report (item.reportID)
            // instead of the transaction thread report
            expect(Navigation.navigate).toHaveBeenCalledWith(ROUTES.SEARCH_REPORT.getRoute({reportID: transactionListItem.reportID, backTo}));
        });

        test('Should default shouldNavigate to true when not provided', () => {
            SearchUIUtils.createAndOpenSearchTransactionThread(baseParams);
            expect(Navigation.navigate).toHaveBeenCalledWith(ROUTES.SEARCH_REPORT.getRoute({reportID: transactionListItem.reportID, backTo}));
        });

        test('Should fallback to childReportID from IOU action when transaction thread report is not in Onyx', async () => {
            jest.mocked(createTransactionThreadReport).mockReset();
            const childReportID = 'child-thread-456';
            const multiTransactionItem = getTransactionListItem(2);
            const iouActionWithChild = {
                ...reportAction3,
                childReportID,
            };

            await Onyx.set(`${ONYXKEYS.COLLECTION.REPORT_ACTIONS}${reportID3}`, {
                [iouActionWithChild.reportActionID]: iouActionWithChild,
            });
            await waitForBatchedUpdates();

            SearchUIUtils.createAndOpenSearchTransactionThread({
                ...baseParams,
                item: multiTransactionItem,
                IOUTransactionID: undefined,
                shouldNavigate: true,
            });

            expect(Navigation.navigate).toHaveBeenCalledWith(ROUTES.SEARCH_REPORT.getRoute({reportID: childReportID, backTo}));
        });

        test('Should pass introSelected to createTransactionThreadReport when creating thread', () => {
            jest.mocked(createTransactionThreadReport).mockReturnValue(threadReport);
            const customIntroSelected: OnyxTypes.IntroSelected = {choice: CONST.ONBOARDING_CHOICES.PERSONAL_SPEND};

            SearchUIUtils.createAndOpenSearchTransactionThread({...baseParams, introSelected: customIntroSelected, shouldNavigate: false});

            expect(jest.mocked(createTransactionThreadReport).mock.calls.at(0)?.at(0)?.introSelected).toEqual(customIntroSelected);
        });

        test('Should pass undefined introSelected without bypassing with empty values', () => {
            jest.mocked(createTransactionThreadReport).mockReturnValue(threadReport);

            SearchUIUtils.createAndOpenSearchTransactionThread({...baseParams, introSelected: undefined, shouldNavigate: false});

            expect(jest.mocked(createTransactionThreadReport).mock.calls.at(0)?.at(0)?.introSelected).toBeUndefined();
        });
    });

    describe('setOptimisticDataForTransactionThreadPreview', () => {
        const transactionPreviewData: SearchUtils.TransactionPreviewData = {
            hasParentReport: true,
            hasParentReportAction: true,
            hasTransaction: true,
            hasTransactionThreadReport: true,
        };

        // These tests need the real implementation, so restore it before each test
        beforeEach(() => {
            jest.mocked(setOptimisticDataForTransactionThreadPreview).mockRestore();
            // Re-import the real implementation
            const realModule = jest.requireActual<typeof SearchUtils>('@userActions/Search');
            jest.mocked(setOptimisticDataForTransactionThreadPreview).mockImplementation(realModule.setOptimisticDataForTransactionThreadPreview);
        });

        it('Should create an optimistic parent report if the hasParentReport is false', async () => {
            const transactionListItem = getTransactionListItem(0);
            setOptimisticDataForTransactionThreadPreview(transactionListItem, {...transactionPreviewData, hasParentReport: false}, getCurrencyDecimalsLocal, undefined);

            await waitForBatchedUpdates();

            const parentReport = await getOnyxValue(`${ONYXKEYS.COLLECTION.REPORT}${transactionListItem.reportID}`);

            expect(transactionListItem.report).toBeDefined();
            expect(parentReport).toMatchObject(transactionListItem.report ?? {});
        });

        it('Should create an optimistic parent report action if the hasParentReportAction is false', async () => {
            const transactionListItem = getTransactionListItem(0);
            setOptimisticDataForTransactionThreadPreview(transactionListItem, {...transactionPreviewData, hasParentReportAction: false}, getCurrencyDecimalsLocal, undefined);

            await waitForBatchedUpdates();

            const parentReport = await getOnyxValue(`${ONYXKEYS.COLLECTION.REPORT_ACTIONS}${transactionListItem.reportID}`);
            const parentReportAction = transactionListItem?.reportAction?.reportActionID && parentReport?.[transactionListItem?.reportAction?.reportActionID];

            expect(parentReportAction).toBeTruthy();
        });

        it('Should set delegateAccountID on the optimistic parent report action', async () => {
            // Given a transaction opened from Search by a copilot
            const transactionListItem = getTransactionListItem(0);
            const delegateAccountID = 99;

            // When the optimistic parent report action is built
            setOptimisticDataForTransactionThreadPreview(transactionListItem, {...transactionPreviewData, hasParentReportAction: false}, getCurrencyDecimalsLocal, delegateAccountID);

            await waitForBatchedUpdates();

            // Then it carries the copilot so the "on behalf of" label renders before the API responds
            const parentReport = await getOnyxValue(`${ONYXKEYS.COLLECTION.REPORT_ACTIONS}${transactionListItem.reportID}`);
            const parentReportAction = transactionListItem?.reportAction?.reportActionID && parentReport?.[transactionListItem?.reportAction?.reportActionID];

            expect(parentReportAction).toMatchObject({delegateAccountID});
        });

        it('Should create an optimistic transaction if the hasTransaction is false', async () => {
            const transactionListItem = getTransactionListItem(0);
            setOptimisticDataForTransactionThreadPreview(transactionListItem, {...transactionPreviewData, hasTransaction: false}, getCurrencyDecimalsLocal, undefined);

            await waitForBatchedUpdates();

            const transaction = await getOnyxValue(`${ONYXKEYS.COLLECTION.TRANSACTION}${transactionListItem.transactionID}`);

            expect(transaction).toBeTruthy();
        });

        it('Should not save Search row display fields on the optimistic transaction', async () => {
            // Given a Search row whose transaction isn't in Onyx yet
            const transactionListItem = getTransactionListItem(0);

            // When the transaction thread preview data is set optimistically
            setOptimisticDataForTransactionThreadPreview(transactionListItem, {...transactionPreviewData, hasTransaction: false}, getCurrencyDecimalsLocal, undefined);
            await waitForBatchedUpdates();

            // Then only the real transaction fields are saved, so display values can't shadow later edits
            const transaction = await getOnyxValue(`${ONYXKEYS.COLLECTION.TRANSACTION}${transactionListItem.transactionID}`);
            expect(transaction?.transactionID).toBe(transactionListItem.transactionID);
            for (const fieldName of SEARCH_TRANSACTION_ROW_ONLY_FIELD_NAMES) {
                expect(transaction).not.toHaveProperty(fieldName);
            }
        });

        it('Should create an optimistic transaction thread if the hasTransactionThreadReport is false', async () => {
            const transactionListItem = getTransactionListItem(0);
            setOptimisticDataForTransactionThreadPreview(transactionListItem, {...transactionPreviewData, hasTransactionThreadReport: false}, getCurrencyDecimalsLocal, undefined, '456');

            await waitForBatchedUpdates();

            const transactionThread = await getOnyxValue(`${ONYXKEYS.COLLECTION.REPORT}456`);

            expect(transactionThread).toBeTruthy();
        });
    });

    describe('getTransactionFromTransactionListItem', () => {
        it('removes the display-only fields of a Search row and keeps the transaction fields', () => {
            // Given a Search row, which carries display-only fields on top of the transaction
            const transactionListItem = getTransactionListItem(0);

            // When it is turned back into a transaction
            const transaction = getTransactionFromTransactionListItem(transactionListItem);

            // Then the row-only fields are gone and the real transaction fields are untouched
            for (const fieldName of SEARCH_TRANSACTION_ROW_ONLY_FIELD_NAMES) {
                expect(transaction).not.toHaveProperty(fieldName);
            }
            expect(transaction.transactionID).toBe(transactionListItem.transactionID);
            expect(transaction.reportID).toBe(transactionListItem.reportID);
            expect(transaction.amount).toBe(transactionListItem.amount);
            expect(transaction.merchant).toBe(transactionListItem.merchant);
        });
    });

    describe('getSearchBulkEditPolicyID', () => {
        it('returns the active policy when there are no selected transactions', () => {
            const result = SearchUIUtils.getSearchBulkEditPolicyID([], 'policy-1', undefined, undefined);
            expect(result).toBe('policy-1');
        });

        it('returns the shared policy when all selected transactions match', () => {
            const transaction1 = createMock<OnyxTypes.Transaction>({transactionID: 't1', reportID: 'r1'});
            const transaction2 = createMock<OnyxTypes.Transaction>({transactionID: 't2', reportID: 'r2'});
            const transactions: OnyxCollection<OnyxTypes.Transaction> = {
                [`${ONYXKEYS.COLLECTION.TRANSACTION}${transaction1.transactionID}`]: transaction1,
                [`${ONYXKEYS.COLLECTION.TRANSACTION}${transaction2.transactionID}`]: transaction2,
            };
            const bulkReport1: OnyxTypes.Report = {reportID: 'r1', policyID: 'policy-1'};
            const bulkReport2: OnyxTypes.Report = {reportID: 'r2', policyID: 'policy-1'};
            const reports: OnyxCollection<OnyxTypes.Report> = {
                [`${ONYXKEYS.COLLECTION.REPORT}${bulkReport1.reportID}`]: bulkReport1,
                [`${ONYXKEYS.COLLECTION.REPORT}${bulkReport2.reportID}`]: bulkReport2,
            };

            const result = SearchUIUtils.getSearchBulkEditPolicyID(['t1', 't2'], 'policy-2', transactions, reports);
            expect(result).toBe('policy-1');
        });

        it('falls back to the active policy when selected transactions are from different policies', () => {
            const transaction1 = createMock<OnyxTypes.Transaction>({transactionID: 't1', reportID: 'r1'});
            const transaction2 = createMock<OnyxTypes.Transaction>({transactionID: 't2', reportID: 'r2'});
            const transactions: OnyxCollection<OnyxTypes.Transaction> = {
                [`${ONYXKEYS.COLLECTION.TRANSACTION}${transaction1.transactionID}`]: transaction1,
                [`${ONYXKEYS.COLLECTION.TRANSACTION}${transaction2.transactionID}`]: transaction2,
            };
            const bulkReport1: OnyxTypes.Report = {reportID: 'r1', policyID: 'policy-1'};
            const bulkReport2: OnyxTypes.Report = {reportID: 'r2', policyID: 'policy-2'};
            const reports: OnyxCollection<OnyxTypes.Report> = {
                [`${ONYXKEYS.COLLECTION.REPORT}${bulkReport1.reportID}`]: bulkReport1,
                [`${ONYXKEYS.COLLECTION.REPORT}${bulkReport2.reportID}`]: bulkReport2,
            };

            const result = SearchUIUtils.getSearchBulkEditPolicyID(['t1', 't2'], 'policy-3', transactions, reports);
            expect(result).toBe('policy-3');
        });
    });

    describe('isEverySearchBulkEditExpenseOwnedBy', () => {
        const ownReport: OnyxTypes.Report = {reportID: 'r1', ownerAccountID: 1};
        const otherReport: OnyxTypes.Report = {reportID: 'r2', ownerAccountID: 2};
        const reports: OnyxCollection<OnyxTypes.Report> = {
            [`${ONYXKEYS.COLLECTION.REPORT}${ownReport.reportID}`]: ownReport,
            [`${ONYXKEYS.COLLECTION.REPORT}${otherReport.reportID}`]: otherReport,
        };
        const transactions: OnyxCollection<OnyxTypes.Transaction> = {
            [`${ONYXKEYS.COLLECTION.TRANSACTION}t1`]: createMock<OnyxTypes.Transaction>({transactionID: 't1', reportID: 'r1'}),
            [`${ONYXKEYS.COLLECTION.TRANSACTION}t2`]: createMock<OnyxTypes.Transaction>({transactionID: 't2', reportID: 'r2'}),
            [`${ONYXKEYS.COLLECTION.TRANSACTION}t3`]: createMock<OnyxTypes.Transaction>({transactionID: 't3', reportID: CONST.REPORT.UNREPORTED_REPORT_ID}),
        };

        it("is true when every selected expense is on the member's report or not on a report yet", () => {
            // Given one expense on the member's own report and one unreported, which only its owner can see
            // When checking whether bulk editing should limit the categories to theirs
            const result = SearchUIUtils.isEverySearchBulkEditExpenseOwnedBy(['t1', 't3'], 1, transactions, reports);

            // Then it should, since every expense is theirs
            expect(result).toBe(true);
        });

        it("is false when any selected expense is on someone else's report", () => {
            // Given an admin who selected their own expense and a member's
            // When checking whether bulk editing should limit the categories to theirs
            const result = SearchUIUtils.isEverySearchBulkEditExpenseOwnedBy(['t1', 't2'], 1, transactions, reports);

            // Then it shouldn't, so they see every category as when recoding another member's expense
            expect(result).toBe(false);
        });

        it('is false when nothing is selected', () => {
            // Given no selected expenses
            // When checking ownership
            const result = SearchUIUtils.isEverySearchBulkEditExpenseOwnedBy([], 1, transactions, reports);

            // Then nothing is filtered, since there's no owner to filter for
            expect(result).toBe(false);
        });
    });

    describe('getSearchBulkEditExpenseOwnerAccountID', () => {
        const memberReport: OnyxTypes.Report = {reportID: 'r2', ownerAccountID: 2};
        const otherMemberReport: OnyxTypes.Report = {reportID: 'r3', ownerAccountID: 3};
        const reports: OnyxCollection<OnyxTypes.Report> = {
            [`${ONYXKEYS.COLLECTION.REPORT}${memberReport.reportID}`]: memberReport,
            [`${ONYXKEYS.COLLECTION.REPORT}${otherMemberReport.reportID}`]: otherMemberReport,
        };
        const transactions: OnyxCollection<OnyxTypes.Transaction> = {
            [`${ONYXKEYS.COLLECTION.TRANSACTION}t1`]: createMock<OnyxTypes.Transaction>({transactionID: 't1', reportID: 'r2'}),
            [`${ONYXKEYS.COLLECTION.TRANSACTION}t2`]: createMock<OnyxTypes.Transaction>({transactionID: 't2', reportID: 'r2'}),
            [`${ONYXKEYS.COLLECTION.TRANSACTION}t3`]: createMock<OnyxTypes.Transaction>({transactionID: 't3', reportID: 'r3'}),
            [`${ONYXKEYS.COLLECTION.TRANSACTION}t4`]: createMock<OnyxTypes.Transaction>({transactionID: 't4', reportID: CONST.REPORT.UNREPORTED_REPORT_ID}),
        };

        it('returns the member who owns every selected expense', () => {
            // Given an admin who selected two expenses on the same member's report
            // When resolving whose categories the bulk-edit picker should compare against
            const ownerAccountID = SearchUIUtils.getSearchBulkEditExpenseOwnerAccountID(['t1', 't2'], 1, transactions, reports);

            // Then it's that member, so the picker can show which categories they can use
            expect(ownerAccountID).toBe(2);
        });

        it('returns undefined when the selected expenses belong to different members', () => {
            // Given an admin who selected expenses from two members
            // When resolving the shared owner
            const ownerAccountID = SearchUIUtils.getSearchBulkEditExpenseOwnerAccountID(['t1', 't3'], 1, transactions, reports);

            // Then there's none, since one member's visibility can't describe both expenses
            expect(ownerAccountID).toBeUndefined();
        });

        it('counts an unreported expense as the current user’s', () => {
            // Given an unreported expense, which only its owner can see, selected alone and next to a member's expense
            // When resolving the shared owner
            // Then it belongs to the current user, so mixing it with a member's expense leaves no shared owner
            expect(SearchUIUtils.getSearchBulkEditExpenseOwnerAccountID(['t4'], 1, transactions, reports)).toBe(1);
            expect(SearchUIUtils.getSearchBulkEditExpenseOwnerAccountID(['t1', 't4'], 1, transactions, reports)).toBeUndefined();
        });

        it('returns undefined when nothing is selected', () => {
            // Given no selected expenses
            // When resolving the shared owner
            // Then there's none
            expect(SearchUIUtils.getSearchBulkEditExpenseOwnerAccountID([], 1, transactions, reports)).toBeUndefined();
        });
    });

    describe('canDeleteAnyLoadedItem', () => {
        const deleteOptionData = {
            currentSearchResults: undefined,
            currentUserAccountID: 1,
            rules: undefined,
            personalDetails: undefined,
            cardList: undefined,
            allReportActions: undefined,
        };
        const makeSelected = (id: string, comment: OnyxTypes.Transaction['comment']) =>
            createMock<SelectedTransactionInfo>({transaction: createMock<OnyxTypes.Transaction>({transactionID: id, comment})});

        it('is false when every loaded expense is a split', () => {
            // Given a loaded split expense the user could delete on its own
            const selectedTransactions = {split1: makeSelected('split1', {isDemoTransaction: true, originalTransactionID: 'original1', source: CONST.IOU.TYPE.SPLIT})};

            // Then there is nothing to delete, since the backend skips split expenses
            expect(SearchUIUtils.canDeleteAnyLoadedItem(selectedTransactions, [], CONST.SEARCH.DATA_TYPES.EXPENSE, new Map(), deleteOptionData)).toBe(false);
        });

        it('is true when an expense next to a split can be deleted', () => {
            // Given a loaded split expense and one that isn't split
            const selectedTransactions = {
                split1: makeSelected('split1', {isDemoTransaction: true, originalTransactionID: 'original1', source: CONST.IOU.TYPE.SPLIT}),
                expense1: makeSelected('expense1', {isDemoTransaction: true}),
            };

            // Then the one that isn't split can be deleted
            expect(SearchUIUtils.canDeleteAnyLoadedItem(selectedTransactions, [], CONST.SEARCH.DATA_TYPES.EXPENSE, new Map(), deleteOptionData)).toBe(true);
        });
    });

    describe('shouldShowDeleteOption', () => {
        it('should use the data from selectedTransactions when the data is not available from search result with group-by filter', async () => {
            const TEST_GROUP_KEY = 'group_123456';
            const TEST_ACCOUNT_ID = 1234567;
            const TEST_REPORT_ID = '123456789';
            const TEST_POLICY_ID = 'A1B2C3';
            const TEST_CHILD_REPORT_ID = '1111111';
            const TEST_CHAT_REPORT_ID = '2222222';
            const TEST_TRANSACTION_ID = '123456789';
            const TEST_REPORT_ACTION_ID = '987654321';
            const TEST_PARENT_REPORT_ACTION_ID = '555555555';
            const TEST_AMOUNT = 23897;
            const TEST_DISTANCE = 341.38;

            const currentSearchResults = createMock<OnyxTypes.SearchResults['data']>({
                [TEST_GROUP_KEY]: {
                    accountID: TEST_ACCOUNT_ID,
                    count: 1,
                    currency: 'USD',
                    total: TEST_AMOUNT,
                },
                personalDetailsList: {
                    [TEST_ACCOUNT_ID]: {
                        accountID: TEST_ACCOUNT_ID,
                        avatar: '',
                        displayName: 'Test User',
                        firstName: 'Test',
                        lastName: 'User',
                        login: 'test@example.com',
                    },
                },
            });

            const selectedTransactions = createMock<Record<string, SelectedTransactionInfo>>({
                [TEST_TRANSACTION_ID]: {
                    transaction: createMock<OnyxTypes.Transaction>({
                        amount: -TEST_AMOUNT,
                        bank: '',
                        billable: false,
                        cardID,
                        cardName: 'Cash Expense',
                        category: '',
                        comment: {
                            comment: '',
                        },
                        created: '2024-01-01 00:00:00',
                        currency: 'USD',
                        groupAmount: -TEST_AMOUNT,
                        groupCurrency: 'USD',
                        groupExchangeRate: 1,
                        hasEReceipt: false,
                        managedCard: false,
                        merchant: '',
                        modifiedAmount: '',
                        modifiedCreated: '',
                        modifiedCurrency: '',
                        modifiedMerchant: '',
                        originalAmount: -TEST_AMOUNT,
                        originalCurrency: 'USD',
                        parentTransactionID: '',
                        transactionID: TEST_TRANSACTION_ID,
                    }),
                    action: 'approve',
                    canHold: true,
                    isHeld: false,
                    canUnhold: false,
                    canSplit: false,
                    hasBeenSplit: false,
                    isSelected: true,
                    canReject: true,
                    reportID: TEST_REPORT_ID,
                    policyID: TEST_POLICY_ID,
                    amount: -TEST_AMOUNT,
                    groupAmount: -TEST_AMOUNT,
                    groupCurrency: 'USD',
                    groupExchangeRate: 1,
                    currency: 'USD',
                    ownerAccountID: TEST_ACCOUNT_ID,
                    reportAction: {
                        actionName: 'IOU',
                        actorAccountID: TEST_ACCOUNT_ID,
                        avatar: '',
                        childReportID: TEST_CHILD_REPORT_ID,
                        reportID: TEST_REPORT_ID,
                        created: '2024-01-01 00:00:00',
                        lastModified: '2024-01-01 00:00:00',
                        message: [
                            {
                                type: 'COMMENT',
                                html: `$${(TEST_AMOUNT / 100).toFixed(2)} expense for ${TEST_DISTANCE} miles`,
                                text: `$${(TEST_AMOUNT / 100).toFixed(2)} expense for ${TEST_DISTANCE} miles`,
                                isEdited: false,
                                whisperedTo: [],
                                isDeletedParentAction: false,
                                deleted: '',
                            },
                        ],
                        originalMessage: {
                            IOUTransactionID: TEST_TRANSACTION_ID,
                            amount: TEST_AMOUNT,
                            comment: `${TEST_DISTANCE} miles`,
                            currency: 'USD',
                            isNewDot: true,
                            lastModified: '2024-01-01 00:00:00',
                            participantAccountIDs: [TEST_ACCOUNT_ID, 0],
                            type: 'create',
                        },
                        person: [
                            {
                                type: 'TEXT',
                                style: 'strong',
                                text: 'Test User',
                            },
                        ],
                        reportActionID: TEST_REPORT_ACTION_ID,
                        shouldShow: true,
                        timestamp: 1704067200,
                        reportActionTimestamp: 1704067200000,
                        automatic: false,
                        childType: 'chat',
                        childCommenterCount: 0,
                        childVisibleActionCount: 0,
                        whisperedToAccountIDs: [],
                    },
                    isFromOneTransactionReport: true,
                    report: {
                        approved: '',
                        chatReportID: TEST_CHAT_REPORT_ID,
                        created: '2024-01-01 00:00:00',
                        currency: 'USD',
                        isOwnPolicyExpenseChat: false,
                        isWaitingOnBankAccount: false,
                        managerID: TEST_ACCOUNT_ID,
                        nonReimbursableTotal: 0,
                        oldPolicyName: '',
                        ownerAccountID: TEST_ACCOUNT_ID,
                        parentReportActionID: TEST_PARENT_REPORT_ACTION_ID,
                        parentReportID: TEST_CHAT_REPORT_ID,
                        policyID: TEST_POLICY_ID,
                        reportID: TEST_REPORT_ID,
                        reportName: 'Expense Report 2024-01-01',
                        stateNum: 0,
                        statusNum: 0,
                        submitted: '2024-01-01 00:00:00',
                        total: -TEST_AMOUNT,
                        transactionCount: 1,
                        type: 'expense',
                        unheldTotal: -TEST_AMOUNT,
                    },
                },
            });

            await Onyx.merge(ONYXKEYS.SESSION, {accountID: TEST_ACCOUNT_ID});

            expect(SearchUIUtils.shouldShowDeleteOption(selectedTransactions, currentSearchResults, TEST_ACCOUNT_ID, undefined, undefined, undefined, undefined)).toBe(true);
        });

        it('should show delete option for unreported expense which can be deleted', async () => {
            const TEST_ACCOUNT_ID = 1234567;
            const TEST_TRANSACTION_ID = '123456789';
            const TEST_CHILD_REPORT_ID = '1111111';
            const TEST_REPORT_ACTION_ID = '987654321';
            const TEST_AMOUNT_HKD = 1101223;
            const TEST_GROUP_AMOUNT_USD = 141269;
            const TEST_DISTANCE_KM = 1212;
            const TEST_RATE_PER_KM = 908.6;
            const TEST_DATE = '2024-01-01';
            const TEST_DATETIME = '2024-01-01 08:00:00';

            const currentSearchResults = createMock<OnyxTypes.SearchResults['data']>({
                personalDetailsList: {
                    [TEST_ACCOUNT_ID]: {
                        accountID: TEST_ACCOUNT_ID,
                        avatar: '',
                        displayName: 'Test User',
                        firstName: 'Test',
                        lastName: 'User',
                        login: submitterEmail,
                        pronouns: '',
                        timezone: {
                            automatic: true,
                            selected: 'America/New_York',
                        },
                        phoneNumber: '',
                        validated: true,
                        localCurrencyCode: 'HKD',
                    },
                },
                [`transactions_${TEST_TRANSACTION_ID}`]: {
                    amount: -TEST_AMOUNT_HKD,
                    bank: '',
                    billable: false,
                    cardID,
                    cardName: 'Cash Expense',
                    category: '',
                    comment: {
                        comment: '',
                        customUnit: {
                            attributes: {dates: {start: TEST_DATE, end: TEST_DATE}},
                            customUnitID: '_FAKE_P2P_ID_',
                            customUnitRateID: '_FAKE_P2P_ID_',
                            defaultP2PRate: TEST_RATE_PER_KM,
                            distanceUnit: 'km',
                            name: 'Distance',
                            quantity: TEST_DISTANCE_KM,
                            subRates: [],
                        },
                        type: 'customUnit',
                    },
                    created: TEST_DATE,
                    currency: 'HKD',
                    groupAmount: -TEST_GROUP_AMOUNT_USD,
                    groupCurrency: 'USD',
                    groupExchangeRate: 0.1282,
                    hasEReceipt: false,
                    managedCard: false,
                    merchant: '1,212.00 km @ HK$9.086 / km',
                    modifiedAmount: '',
                    modifiedCreated: '',
                    modifiedCurrency: '',
                    modifiedMerchant: '',
                    originalAmount: -TEST_AMOUNT_HKD,
                    originalCurrency: 'HKD',
                    parentTransactionID: '',
                    posted: '',
                    reimbursable: true,
                    reportID: '0',
                    status: 'Posted',
                    tag: '',
                    taxCode: '',
                    transactionID: TEST_TRANSACTION_ID,
                    transactionType: 'distance',
                },
            });

            const selectedTransactions = createMock<Record<string, SelectedTransactionInfo>>({
                [TEST_TRANSACTION_ID]: {
                    transaction: createMock<OnyxTypes.Transaction>({
                        amount: -TEST_AMOUNT_HKD,
                        bank: '',
                        billable: false,
                        cardID,
                        cardName: 'Cash Expense',
                        category: '',
                        comment: {
                            comment: '',
                            customUnit: {
                                attributes: {dates: {start: TEST_DATE, end: TEST_DATE}},
                                customUnitID: '_FAKE_P2P_ID_',
                                customUnitRateID: '_FAKE_P2P_ID_',
                                defaultP2PRate: TEST_RATE_PER_KM,
                                distanceUnit: 'km',
                                name: 'Distance',
                                quantity: TEST_DISTANCE_KM,
                                subRates: [],
                            },
                            type: 'customUnit',
                        },
                        created: TEST_DATE,
                        currency: 'HKD',
                        groupAmount: -TEST_GROUP_AMOUNT_USD,
                        groupCurrency: 'USD',
                        groupExchangeRate: 0.1282,
                        hasEReceipt: false,
                        managedCard: false,
                        merchant: '1,212.00 km @ HK$9.086 / km',
                        modifiedAmount: '',
                        modifiedCreated: '',
                        modifiedCurrency: '',
                        modifiedMerchant: '',
                        originalAmount: -TEST_AMOUNT_HKD,
                        originalCurrency: 'HKD',
                        parentTransactionID: '',
                        posted: '',
                        reimbursable: true,
                        reportID: '0',
                        status: 'Posted',
                        tag: '',
                        taxCode: '',
                        transactionID: TEST_TRANSACTION_ID,
                        transactionType: 'distance',
                    }),
                    action: 'view',
                    canHold: false,
                    isHeld: false,
                    canUnhold: false,
                    canSplit: false,
                    hasBeenSplit: false,
                    isSelected: true,
                    canReject: false,
                    reportID: '0',
                    amount: -TEST_AMOUNT_HKD,
                    groupAmount: -TEST_GROUP_AMOUNT_USD,
                    groupCurrency: 'USD',
                    groupExchangeRate: 0.1282,
                    currency: 'HKD',
                    ownerAccountID: TEST_ACCOUNT_ID,
                    reportAction: {
                        actionName: 'IOU',
                        actorAccountID: TEST_ACCOUNT_ID,
                        avatar: '',
                        childReportID: TEST_CHILD_REPORT_ID,
                        reportID: '0',
                        created: TEST_DATETIME,
                        lastModified: TEST_DATETIME,
                        message: [
                            {
                                html: `tracked HK$${(TEST_AMOUNT_HKD / 100).toFixed(2).replaceAll(/\B(?=(\d{3})+(?!\d))/g, ',')} for ${TEST_DISTANCE_KM} kilometers`,
                                text: `tracked HK$${(TEST_AMOUNT_HKD / 100).toFixed(2).replaceAll(/\B(?=(\d{3})+(?!\d))/g, ',')} for ${TEST_DISTANCE_KM} kilometers`,
                                type: 'COMMENT',
                                whisperedTo: [],
                            },
                        ],
                        originalMessage: {
                            IOUTransactionID: TEST_TRANSACTION_ID,
                            amount: TEST_AMOUNT_HKD,
                            comment: `${TEST_DISTANCE_KM} kilometers`,
                            currency: 'HKD',
                            isNewDot: true,
                            lastModified: TEST_DATETIME,
                            participantAccountIDs: [TEST_ACCOUNT_ID],
                            type: 'track',
                        },
                        person: [
                            {
                                style: 'strong',
                                text: 'Test User',
                                type: 'TEXT',
                            },
                        ],
                        reportActionID: TEST_REPORT_ACTION_ID,
                        shouldShow: true,
                    },
                    isFromOneTransactionReport: false,
                },
            });

            await Onyx.merge(ONYXKEYS.SESSION, {accountID: TEST_ACCOUNT_ID});

            expect(SearchUIUtils.shouldShowDeleteOption(selectedTransactions, currentSearchResults, TEST_ACCOUNT_ID, undefined, undefined, undefined, undefined)).toBe(true);
        });

        describe('with a grouped search snapshot that carries no report actions', () => {
            const TEST_ACCOUNT_ID = 5;
            const TEST_APPROVER_ACCOUNT_ID = 2;
            const TEST_OWNER_LOGIN = 'lagertha2@vikings.net';
            const TEST_APPROVER_LOGIN = 'floki@vikings.net';
            const TEST_REPORT_ID = '66419001';
            const TEST_TRANSACTION_ID = '66419002';
            const TEST_POLICY_ID = '66419003';
            // Literal keys, because a template string in a computed key would widen to `string` and no longer match the snapshot type
            const REPORT_KEY = `${ONYXKEYS.COLLECTION.REPORT}${TEST_REPORT_ID}` as const;
            const TRANSACTION_KEY = `${ONYXKEYS.COLLECTION.TRANSACTION}${TEST_TRANSACTION_ID}` as const;
            const POLICY_KEY = `${ONYXKEYS.COLLECTION.POLICY}${TEST_POLICY_ID}` as const;
            const REPORT_ACTIONS_KEY = `${ONYXKEYS.COLLECTION.REPORT_ACTIONS}${TEST_REPORT_ID}` as const;

            const personalDetailsList: OnyxTypes.PersonalDetailsList = {
                [TEST_ACCOUNT_ID]: {accountID: TEST_ACCOUNT_ID, login: TEST_OWNER_LOGIN, displayName: 'Lagertha'},
                [TEST_APPROVER_ACCOUNT_ID]: {accountID: TEST_APPROVER_ACCOUNT_ID, login: TEST_APPROVER_LOGIN, displayName: 'Floki'},
            };
            // A multi-level approval chain, so the report stays at first-level approval until the approver forwards it
            const approvalPolicy: OnyxTypes.Policy = {
                id: TEST_POLICY_ID,
                name: 'Advanced approval policy',
                role: CONST.POLICY.ROLE.USER,
                type: CONST.POLICY.TYPE.CORPORATE,
                owner: '',
                outputCurrency: CONST.CURRENCY.USD,
                employeeList: {
                    [TEST_OWNER_LOGIN]: {email: TEST_OWNER_LOGIN, role: CONST.POLICY.ROLE.USER, submitsTo: TEST_APPROVER_LOGIN},
                },
            };
            const expenseReport: OnyxTypes.Report = {
                reportID: TEST_REPORT_ID,
                type: CONST.REPORT.TYPE.EXPENSE,
                policyID: TEST_POLICY_ID,
                ownerAccountID: TEST_ACCOUNT_ID,
                managerID: TEST_APPROVER_ACCOUNT_ID,
                stateNum: CONST.REPORT.STATE_NUM.SUBMITTED,
                statusNum: CONST.REPORT.STATUS_NUM.SUBMITTED,
            };
            const transaction: OnyxTypes.Transaction = {
                ...createRandomTransaction(Number(TEST_TRANSACTION_ID)),
                transactionID: TEST_TRANSACTION_ID,
                reportID: TEST_REPORT_ID,
                bank: '',
                managedCard: false,
            };
            const iouAction: OnyxTypes.ReportAction<typeof CONST.REPORT.ACTIONS.TYPE.IOU> = {
                reportActionID: '66419004',
                reportID: TEST_REPORT_ID,
                actionName: CONST.REPORT.ACTIONS.TYPE.IOU,
                actorAccountID: TEST_ACCOUNT_ID,
                created: '2026-04-21 16:00:00',
                message: [{type: 'COMMENT', html: 'expense', text: 'expense'}],
                originalMessage: {IOUTransactionID: TEST_TRANSACTION_ID, amount: 5000, currency: CONST.CURRENCY.USD, type: CONST.IOU.REPORT_ACTION_TYPE.CREATE},
            };
            const submittedAction: OnyxTypes.ReportAction = {
                reportActionID: '66419005',
                reportID: TEST_REPORT_ID,
                actionName: CONST.REPORT.ACTIONS.TYPE.SUBMITTED,
                created: '2026-04-21 17:00:00',
            };
            const forwardedAction: OnyxTypes.ReportAction = {
                reportActionID: '66419006',
                reportID: TEST_REPORT_ID,
                actionName: CONST.REPORT.ACTIONS.TYPE.FORWARDED,
                created: '2026-04-21 17:10:00',
            };

            // The grouped snapshot carries the report, the transaction and the policy, but no report actions at all
            const currentSearchResults = createMock<OnyxTypes.SearchResults['data']>({
                [REPORT_KEY]: expenseReport,
                [TRANSACTION_KEY]: transaction,
                [POLICY_KEY]: approvalPolicy,
            });
            const selectedTransactions = createMock<Record<string, SelectedTransactionInfo>>({
                [TEST_TRANSACTION_ID]: {transaction, reportAction: iouAction, reportID: TEST_REPORT_ID, policyID: TEST_POLICY_ID, ownerAccountID: TEST_ACCOUNT_ID, isSelected: true},
            });
            const selectedReports: SelectedReports[] = [createMock<SelectedReports>({reportID: TEST_REPORT_ID, policyID: TEST_POLICY_ID, ownerAccountID: TEST_ACCOUNT_ID})];
            const liveActionsAfterForward: OnyxCollection<OnyxTypes.ReportActions> = {
                [REPORT_ACTIONS_KEY]: {[submittedAction.reportActionID]: submittedAction, [forwardedAction.reportActionID]: forwardedAction},
            };
            const liveActionsAfterSubmit: OnyxCollection<OnyxTypes.ReportActions> = {
                [REPORT_ACTIONS_KEY]: {[submittedAction.reportActionID]: submittedAction},
            };

            beforeEach(async () => {
                // The approval check resolves the policy and the approver's account ID from Onyx rather than from the arguments
                await Onyx.merge(POLICY_KEY, approvalPolicy);
                await Onyx.merge(ONYXKEYS.PERSONAL_DETAILS_LIST, personalDetailsList);
                await Onyx.merge(ONYXKEYS.SESSION, {accountID: TEST_ACCOUNT_ID, email: TEST_OWNER_LOGIN});
                await waitForBatchedUpdates();
            });

            afterEach(async () => {
                await Onyx.merge(POLICY_KEY, null);
                await Onyx.merge(ONYXKEYS.PERSONAL_DETAILS_LIST, null);
            });

            it('hides the delete option when the live report actions show the report was forwarded since its last submit', () => {
                // Given the live collection holds the submit and the later forward that the snapshot lacks
                // When the submitter's selected expense is checked for the delete option
                const canDelete = SearchUIUtils.shouldShowDeleteOption(
                    selectedTransactions,
                    currentSearchResults,
                    TEST_ACCOUNT_ID,
                    undefined,
                    personalDetailsList,
                    undefined,
                    liveActionsAfterForward,
                );

                // Then delete is hidden, because the live actions show the report already left first-level approval
                expect(canDelete).toBe(false);
            });

            it('keeps the delete option when the live report actions show no forward since the last submit', () => {
                // Given the live collection holds only the submit
                // When the submitter's selected expense is checked for the delete option
                const canDelete = SearchUIUtils.shouldShowDeleteOption(
                    selectedTransactions,
                    currentSearchResults,
                    TEST_ACCOUNT_ID,
                    undefined,
                    personalDetailsList,
                    undefined,
                    liveActionsAfterSubmit,
                );

                // Then delete stays available while the report is still awaiting first-level approval
                expect(canDelete).toBe(true);
            });

            describe('with two selected expenses from the same report', () => {
                const otherTransaction: OnyxTypes.Transaction = {...transaction, transactionID: '66419007'};
                const otherIOUAction: OnyxTypes.ReportAction<typeof CONST.REPORT.ACTIONS.TYPE.IOU> = {
                    ...iouAction,
                    reportActionID: '66419008',
                    originalMessage: {IOUTransactionID: otherTransaction.transactionID, amount: 5000, currency: CONST.CURRENCY.USD, type: CONST.IOU.REPORT_ACTION_TYPE.CREATE},
                };
                const bothSelected = createMock<Record<string, SelectedTransactionInfo>>({
                    ...selectedTransactions,
                    [otherTransaction.transactionID]: {transaction: otherTransaction, reportAction: otherIOUAction, reportID: TEST_REPORT_ID, isSelected: true},
                });

                it('reads the report actions once for both expenses', () => {
                    // Given live report actions that count how often they are copied, because one copy per selected expense freezes the page on large selections
                    let copyCount = 0;
                    const countedActions = new Proxy<OnyxTypes.ReportActions>(
                        {[submittedAction.reportActionID]: submittedAction, [iouAction.reportActionID]: iouAction, [otherIOUAction.reportActionID]: otherIOUAction},
                        {
                            ownKeys: (target) => {
                                copyCount++;
                                return Reflect.ownKeys(target);
                            },
                        },
                    );

                    // When both expenses are checked for the delete option
                    const canDelete = SearchUIUtils.shouldShowDeleteOption(bothSelected, currentSearchResults, TEST_ACCOUNT_ID, undefined, personalDetailsList, undefined, {
                        [REPORT_ACTIONS_KEY]: countedActions,
                    });

                    // Then the second expense reuses the copy made for the first one, and the result stays the same
                    expect(canDelete).toBe(true);
                    expect(copyCount).toBe(1);
                });

                it('uses the own action of each row when the report actions lack it or hold another version', () => {
                    // Given an IOU report, where only the creator of an expense can delete it, and live actions that lack the first IOU action and name another creator for the second
                    const iouReportResults = createMock<OnyxTypes.SearchResults['data']>({...currentSearchResults, [REPORT_KEY]: {...expenseReport, type: CONST.REPORT.TYPE.IOU}});
                    const liveActions: OnyxCollection<OnyxTypes.ReportActions> = {
                        [REPORT_ACTIONS_KEY]: {[otherIOUAction.reportActionID]: {...otherIOUAction, actorAccountID: TEST_APPROVER_ACCOUNT_ID}},
                    };

                    // When both expenses are checked for the delete option
                    const canDelete = SearchUIUtils.shouldShowDeleteOption(bothSelected, iouReportResults, TEST_ACCOUNT_ID, undefined, personalDetailsList, undefined, liveActions);

                    // Then delete stays available, because sharing the report's actions must not replace what each row knows about its own expense
                    expect(canDelete).toBe(true);
                });
            });

            it('hides the report-level delete option when the live report actions show the report was forwarded since its last submit', () => {
                // Given a whole report selected on a report search, with the forward only in the live collection
                // When the selection is checked for the delete option
                const canDelete = SearchUIUtils.shouldShowDeleteOption(
                    {},
                    currentSearchResults,
                    TEST_ACCOUNT_ID,
                    undefined,
                    personalDetailsList,
                    undefined,
                    liveActionsAfterForward,
                    selectedReports,
                    CONST.SEARCH.DATA_TYPES.EXPENSE_REPORT,
                );

                // Then delete is hidden for the report as well
                expect(canDelete).toBe(false);
            });
        });
    });
    describe('getToFieldValueForTransaction', () => {
        const mockTransaction: OnyxTypes.Transaction = {
            transactionID: '1',
            amount: 1000,
            currency: 'USD',
            reportID,
            created: '2024-12-21 13:05:20',
            merchant: 'Test Merchant',
        };

        const mockPersonalDetails: OnyxTypes.PersonalDetailsList = {
            [adminAccountID]: {
                accountID: adminAccountID,
                displayName: 'Admin User',
                login: adminEmail,
                avatar: 'https://example.com/avatar.png',
            },
            [receiverAccountID]: {
                accountID: receiverAccountID,
                displayName: 'Receiver User',
                login: receiverEmail,
                avatar: 'https://example.com/avatar2.png',
            },
        };

        test('Should return emptyPersonalDetails when report is undefined', () => {
            const result = SearchUIUtils.getToFieldValueForTransaction(mockTransaction, undefined, mockPersonalDetails, undefined);
            expect(result).toEqual(emptyPersonalDetails);
        });

        test('Should return emptyPersonalDetails when report is an open expense report', () => {
            const openExpenseReport: OnyxTypes.Report = {
                ...report1,
                stateNum: CONST.REPORT.STATE_NUM.OPEN,
                statusNum: CONST.REPORT.STATUS_NUM.OPEN,
            };

            const result = SearchUIUtils.getToFieldValueForTransaction(mockTransaction, openExpenseReport, mockPersonalDetails, undefined);
            expect(result).toEqual(emptyPersonalDetails);
        });

        test('Should return ownerAccountID personal details when reportAction is PAY type and report has ownerAccountID', () => {
            const payReportAction: OnyxTypes.ReportAction = {
                ...reportAction1,
                originalMessage: {
                    type: CONST.IOU.REPORT_ACTION_TYPE.PAY,
                    IOUTransactionID: mockTransaction.transactionID,
                },
            };

            const nonOpenReport: OnyxTypes.Report = {
                ...report1,
                stateNum: CONST.REPORT.STATE_NUM.SUBMITTED,
                statusNum: CONST.REPORT.STATUS_NUM.SUBMITTED,
                ownerAccountID: adminAccountID,
            };

            const result = SearchUIUtils.getToFieldValueForTransaction(mockTransaction, nonOpenReport, mockPersonalDetails, payReportAction);
            expect(result).toEqual(mockPersonalDetails[adminAccountID]);
        });

        test('Should return managerID personal details when reportAction is not a money request action', () => {
            const nonMoneyRequestAction: OnyxTypes.ReportAction = {
                ...reportAction1,
                actionName: CONST.REPORT.ACTIONS.TYPE.CREATED,
                originalMessage: undefined,
            };

            const nonOpenReport: OnyxTypes.Report = {
                ...report1,
                stateNum: CONST.REPORT.STATE_NUM.SUBMITTED,
                statusNum: CONST.REPORT.STATUS_NUM.SUBMITTED,
                managerID: receiverAccountID,
            };

            const result = SearchUIUtils.getToFieldValueForTransaction(mockTransaction, nonOpenReport, mockPersonalDetails, nonMoneyRequestAction);
            expect(result).toEqual(mockPersonalDetails[receiverAccountID]);
        });

        test('Should return getIOUPayerAndReceiver result for IOU report with managerID', () => {
            const iouReport: OnyxTypes.Report = {
                ...report3,
                managerID: receiverAccountID,
                ownerAccountID: adminAccountID,
                type: CONST.REPORT.TYPE.IOU,
            };

            const transactionWithNegativeAmount: OnyxTypes.Transaction = {
                ...mockTransaction,
                amount: -1000,
                modifiedAmount: 1000,
            };

            const result = SearchUIUtils.getToFieldValueForTransaction(transactionWithNegativeAmount, iouReport, mockPersonalDetails, undefined);
            expect(result).toEqual(mockPersonalDetails[receiverAccountID]);
        });

        test('Should return getIOUPayerAndReceiver result for IOU report with positive amount', () => {
            const iouReport: OnyxTypes.Report = {
                ...report3,
                managerID: receiverAccountID,
                ownerAccountID: adminAccountID,
                type: CONST.REPORT.TYPE.IOU,
            };

            const transactionWithPositiveAmount: OnyxTypes.Transaction = {
                ...mockTransaction,
                amount: 1000,
            };

            const result = SearchUIUtils.getToFieldValueForTransaction(transactionWithPositiveAmount, iouReport, mockPersonalDetails, undefined);
            expect(result).toEqual(mockPersonalDetails[receiverAccountID]);
        });

        test('Should use modifiedAmount when available for IOU report', () => {
            const iouReport: OnyxTypes.Report = {
                ...report3,
                managerID: receiverAccountID,
                ownerAccountID: adminAccountID,
                type: CONST.REPORT.TYPE.IOU,
            };

            const transactionWithModifiedAmount: OnyxTypes.Transaction = {
                ...mockTransaction,
                amount: 1000,
                modifiedAmount: -2000,
            };

            const result = SearchUIUtils.getToFieldValueForTransaction(transactionWithModifiedAmount, iouReport, mockPersonalDetails, undefined);
            expect(result).toEqual(mockPersonalDetails[adminAccountID]);
        });

        test('Should return managerID personal details for non-IOU report with managerID', () => {
            const nonIOUReport: OnyxTypes.Report = {
                ...report1,
                stateNum: CONST.REPORT.STATE_NUM.SUBMITTED,
                statusNum: CONST.REPORT.STATUS_NUM.SUBMITTED,
                managerID: receiverAccountID,
                type: CONST.REPORT.TYPE.EXPENSE,
            };

            const result = SearchUIUtils.getToFieldValueForTransaction(mockTransaction, nonIOUReport, mockPersonalDetails, undefined);
            expect(result).toEqual(mockPersonalDetails[receiverAccountID]);
        });

        test('Should return emptyPersonalDetails when managerID personal details are not found', () => {
            const nonIOUReport: OnyxTypes.Report = {
                ...report1,
                stateNum: CONST.REPORT.STATE_NUM.SUBMITTED,
                statusNum: CONST.REPORT.STATUS_NUM.SUBMITTED,
                managerID: 999999,
                type: CONST.REPORT.TYPE.EXPENSE,
            };

            const result = SearchUIUtils.getToFieldValueForTransaction(mockTransaction, nonIOUReport, mockPersonalDetails, undefined);
            expect(result).toEqual(emptyPersonalDetails);
        });

        test('Should return emptyPersonalDetails when report has no managerID', () => {
            const reportWithoutManager: OnyxTypes.Report = {
                ...report1,
                stateNum: CONST.REPORT.STATE_NUM.SUBMITTED,
                statusNum: CONST.REPORT.STATUS_NUM.SUBMITTED,
                managerID: undefined,
                type: CONST.REPORT.TYPE.EXPENSE,
            };

            const result = SearchUIUtils.getToFieldValueForTransaction(mockTransaction, reportWithoutManager, mockPersonalDetails, undefined);
            expect(result).toEqual(emptyPersonalDetails);
        });

        test('Should return emptyPersonalDetails when getIOUPayerAndReceiver returns undefined for IOU report', () => {
            const iouReport: OnyxTypes.Report = {
                ...report3,
                managerID: receiverAccountID,
                ownerAccountID: adminAccountID,
                type: CONST.REPORT.TYPE.IOU,
            };

            const emptyPersonalDetailsList: OnyxTypes.PersonalDetailsList = {};

            const result = SearchUIUtils.getToFieldValueForTransaction(mockTransaction, iouReport, emptyPersonalDetailsList, undefined);
            expect(result).toEqual(emptyPersonalDetails);
        });

        test('Should handle IOU report with DEFAULT_NUMBER_ID for managerID', () => {
            const iouReport: OnyxTypes.Report = {
                ...report3,
                managerID: CONST.DEFAULT_NUMBER_ID,
                ownerAccountID: adminAccountID,
                type: CONST.REPORT.TYPE.IOU,
            };

            const result = SearchUIUtils.getToFieldValueForTransaction(mockTransaction, iouReport, mockPersonalDetails, undefined);
            expect(result).toBeDefined();
        });

        test('Should handle IOU report with DEFAULT_NUMBER_ID for ownerAccountID', () => {
            const iouReport: OnyxTypes.Report = {
                ...report3,
                managerID: receiverAccountID,
                ownerAccountID: CONST.DEFAULT_NUMBER_ID,
                type: CONST.REPORT.TYPE.IOU,
            };

            const result = SearchUIUtils.getToFieldValueForTransaction(mockTransaction, iouReport, mockPersonalDetails, undefined);
            expect(result).toBeDefined();
        });
    });

    describe('view autocomplete values', () => {
        test('should include all view values (table, bar, line, pie)', () => {
            const viewValues = Object.values(CONST.SEARCH.VIEW);
            expect(viewValues).toContain('table');
            expect(viewValues).toContain('bar');
            expect(viewValues).toContain('line');
            expect(viewValues).toContain('pie');
            expect(viewValues).toHaveLength(4);
        });

        test('should correctly map view values to user-friendly values', () => {
            const viewValues = Object.values(CONST.SEARCH.VIEW);
            const userFriendlyValues = viewValues.map((value) => getUserFriendlyValue(value));

            // All view values should be mapped (they may be the same or different)
            expect(userFriendlyValues).toHaveLength(4);
            expect(userFriendlyValues.every((value) => typeof value === 'string')).toBe(true);
        });
    });

    describe('getHasOptions', () => {
        const getExpenseHasOptions = () => ({
            receipt: {text: translateLocal('common.receipt'), value: CONST.SEARCH.HAS_VALUES.RECEIPT},
            attachment: {text: translateLocal('common.attachment'), value: CONST.SEARCH.HAS_VALUES.ATTACHMENT},
            tag: {text: translateLocal('common.tag'), value: CONST.SEARCH.HAS_VALUES.TAG},
            category: {text: translateLocal('common.category'), value: CONST.SEARCH.HAS_VALUES.CATEGORY},
            submittedViolation: {text: translateLocal('search.filters.has.submittedViolation'), value: CONST.SEARCH.HAS_VALUES.SUBMITTED_VIOLATION},
            approvedViolation: {text: translateLocal('search.filters.has.approvedViolation'), value: CONST.SEARCH.HAS_VALUES.APPROVED_VIOLATION},
        });

        test('returns all expense has options when shouldShowAllOptions is set (display/validation path)', () => {
            const {receipt, attachment, tag, category, submittedViolation, approvedViolation} = getExpenseHasOptions();
            const result = SearchUIUtils.getHasOptions(translateLocal, CONST.SEARCH.DATA_TYPES.EXPENSE, {shouldShowAllOptions: true});

            expect(result).toEqual([receipt, attachment, tag, category, submittedViolation, approvedViolation]);
        });

        test('hides Tag, Category, Submitted violation, and Approved violation when the user has no workspaces', () => {
            const {receipt, attachment} = getExpenseHasOptions();
            const result = SearchUIUtils.getHasOptions(translateLocal, CONST.SEARCH.DATA_TYPES.EXPENSE, {policies: {}});

            expect(result).toEqual([receipt, attachment]);
        });

        test('shows Tag only when at least one accessible workspace has tags enabled', () => {
            // Given a workspace with tags enabled but categories and Rules disabled
            const {receipt, attachment, tag, submittedViolation, approvedViolation} = getExpenseHasOptions();
            const policies: OnyxCollection<OnyxTypes.Policy> = {
                [`${ONYXKEYS.COLLECTION.POLICY}1`]: {
                    ...createRandomPolicy(1, CONST.POLICY.TYPE.TEAM),
                    areTagsEnabled: true,
                    areCategoriesEnabled: false,
                    areRulesEnabled: false,
                },
            };

            // When building the expense has filter options
            const result = SearchUIUtils.getHasOptions(translateLocal, CONST.SEARCH.DATA_TYPES.EXPENSE, {policies});

            // Then tags and violations are available without exposing categories
            expect(result).toEqual([receipt, attachment, tag, submittedViolation, approvedViolation]);
        });

        test('hides Tag when no accessible workspace has tags enabled', () => {
            const policies: OnyxCollection<OnyxTypes.Policy> = {
                [`${ONYXKEYS.COLLECTION.POLICY}1`]: {
                    ...createRandomPolicy(1, CONST.POLICY.TYPE.CORPORATE),
                    areTagsEnabled: false,
                    areCategoriesEnabled: true,
                    areRulesEnabled: true,
                },
            };

            const result = SearchUIUtils.getHasOptions(translateLocal, CONST.SEARCH.DATA_TYPES.EXPENSE, {policies});

            expect(result.map((option) => option.value)).not.toContain(CONST.SEARCH.HAS_VALUES.TAG);
            expect(result.map((option) => option.value)).toContain(CONST.SEARCH.HAS_VALUES.CATEGORY);
            expect(result.map((option) => option.value)).toContain(CONST.SEARCH.HAS_VALUES.SUBMITTED_VIOLATION);
            expect(result.map((option) => option.value)).toContain(CONST.SEARCH.HAS_VALUES.APPROVED_VIOLATION);
        });

        test('shows Category only when at least one accessible workspace has categories enabled', () => {
            // Given a workspace with categories enabled but tags and Rules disabled
            const {receipt, attachment, category, submittedViolation, approvedViolation} = getExpenseHasOptions();
            const policies: OnyxCollection<OnyxTypes.Policy> = {
                [`${ONYXKEYS.COLLECTION.POLICY}1`]: {
                    ...createRandomPolicy(1, CONST.POLICY.TYPE.TEAM),
                    areTagsEnabled: false,
                    areCategoriesEnabled: true,
                    areRulesEnabled: false,
                },
            };

            // When building the expense has filter options
            const result = SearchUIUtils.getHasOptions(translateLocal, CONST.SEARCH.DATA_TYPES.EXPENSE, {policies});

            // Then categories and violations are available without exposing tags
            expect(result).toEqual([receipt, attachment, category, submittedViolation, approvedViolation]);
        });

        test('hides Category when no accessible workspace has categories enabled', () => {
            const policies: OnyxCollection<OnyxTypes.Policy> = {
                [`${ONYXKEYS.COLLECTION.POLICY}1`]: {
                    ...createRandomPolicy(1, CONST.POLICY.TYPE.CORPORATE),
                    areTagsEnabled: true,
                    areCategoriesEnabled: false,
                    areRulesEnabled: true,
                },
            };

            const result = SearchUIUtils.getHasOptions(translateLocal, CONST.SEARCH.DATA_TYPES.EXPENSE, {policies});

            expect(result.map((option) => option.value)).not.toContain(CONST.SEARCH.HAS_VALUES.CATEGORY);
            expect(result.map((option) => option.value)).toContain(CONST.SEARCH.HAS_VALUES.TAG);
            expect(result.map((option) => option.value)).toContain(CONST.SEARCH.HAS_VALUES.SUBMITTED_VIOLATION);
            expect(result.map((option) => option.value)).toContain(CONST.SEARCH.HAS_VALUES.APPROVED_VIOLATION);
        });

        test('shows Submitted and Approved violation for an accessible group workspace', () => {
            // Given a group workspace where violations do not depend on enabled workspace features
            const {receipt, attachment, submittedViolation, approvedViolation} = getExpenseHasOptions();
            const policies: OnyxCollection<OnyxTypes.Policy> = {
                [`${ONYXKEYS.COLLECTION.POLICY}1`]: {
                    ...createRandomPolicy(1, CONST.POLICY.TYPE.CORPORATE),
                    areTagsEnabled: false,
                    areCategoriesEnabled: false,
                    areRulesEnabled: false,
                },
            };

            // When building the expense has filter options
            const result = SearchUIUtils.getHasOptions(translateLocal, CONST.SEARCH.DATA_TYPES.EXPENSE, {policies});

            // Then both violation options are offered even with Rules, tags and categories disabled
            expect(result).toEqual([receipt, attachment, submittedViolation, approvedViolation]);
        });

        test('ignores personal policies when deciding which has options to show', () => {
            const {receipt, attachment} = getExpenseHasOptions();
            const policies: OnyxCollection<OnyxTypes.Policy> = {
                [`${ONYXKEYS.COLLECTION.POLICY}1`]: {
                    ...createRandomPolicy(1, CONST.POLICY.TYPE.PERSONAL),
                    areTagsEnabled: true,
                    areCategoriesEnabled: true,
                    areRulesEnabled: true,
                },
            };

            const result = SearchUIUtils.getHasOptions(translateLocal, CONST.SEARCH.DATA_TYPES.EXPENSE, {policies});

            expect(result).toEqual([receipt, attachment]);
        });

        test('ignores pending workspace joins when deciding which has options to show', () => {
            const {receipt, attachment} = getExpenseHasOptions();
            const policies: OnyxCollection<OnyxTypes.Policy> = {
                [`${ONYXKEYS.COLLECTION.POLICY}1`]: {
                    ...createRandomPolicy(1, CONST.POLICY.TYPE.TEAM),
                    areTagsEnabled: true,
                    areCategoriesEnabled: true,
                    areRulesEnabled: true,
                    isJoinRequestPending: true,
                },
            };

            const result = SearchUIUtils.getHasOptions(translateLocal, CONST.SEARCH.DATA_TYPES.EXPENSE, {policies});

            expect(result).toEqual([receipt, attachment]);
        });

        test('keeps already-selected Tag/Category/Submitted/Approved violation with only a personal workspace', () => {
            // Given a personal workspace where these options would normally be hidden.
            const {receipt, attachment, tag, category, submittedViolation, approvedViolation} = getExpenseHasOptions();
            const policies: OnyxCollection<OnyxTypes.Policy> = {
                [`${ONYXKEYS.COLLECTION.POLICY}1`]: {
                    ...createRandomPolicy(1, CONST.POLICY.TYPE.PERSONAL),
                    areTagsEnabled: false,
                    areCategoriesEnabled: false,
                    areRulesEnabled: false,
                },
            };

            // When a saved search already has those options selected.
            const result = SearchUIUtils.getHasOptions(translateLocal, CONST.SEARCH.DATA_TYPES.EXPENSE, {
                policies,
                selectedValues: [CONST.SEARCH.HAS_VALUES.TAG, CONST.SEARCH.HAS_VALUES.CATEGORY, CONST.SEARCH.HAS_VALUES.SUBMITTED_VIOLATION, CONST.SEARCH.HAS_VALUES.APPROVED_VIOLATION],
            });

            // Then keep them available so changing another option does not clear the selection.
            expect(result).toEqual([receipt, attachment, tag, category, submittedViolation, approvedViolation]);
        });

        test('hides Tag, Category, Submitted violation, and Approved violation when no policies are provided', () => {
            const result = SearchUIUtils.getHasOptions(translateLocal, CONST.SEARCH.DATA_TYPES.EXPENSE);

            expect(result).toEqual([
                {text: translateLocal('common.receipt'), value: CONST.SEARCH.HAS_VALUES.RECEIPT},
                {text: translateLocal('common.attachment'), value: CONST.SEARCH.HAS_VALUES.ATTACHMENT},
            ]);
        });

        test('returns chat has options without submitted or approved violation', () => {
            const result = SearchUIUtils.getHasOptions(translateLocal, CONST.SEARCH.DATA_TYPES.CHAT);

            expect(result).toEqual([
                {text: translateLocal('common.link'), value: CONST.SEARCH.HAS_VALUES.LINK},
                {text: translateLocal('common.attachment'), value: CONST.SEARCH.HAS_VALUES.ATTACHMENT},
            ]);
        });

        test('returns empty array for unsupported search types', () => {
            expect(SearchUIUtils.getHasOptions(translateLocal, CONST.SEARCH.DATA_TYPES.EXPENSE_REPORT)).toEqual([]);
        });

        test('does not include approved-violation for non-expense search types', () => {
            const nonExpenseTypes = [
                CONST.SEARCH.DATA_TYPES.CHAT,
                CONST.SEARCH.DATA_TYPES.EXPENSE_REPORT,
                CONST.SEARCH.DATA_TYPES.INVOICE,
                CONST.SEARCH.DATA_TYPES.TASK,
                CONST.SEARCH.DATA_TYPES.TRIP,
            ];

            for (const type of nonExpenseTypes) {
                const result = SearchUIUtils.getHasOptions(translateLocal, type);
                expect(result.some((option) => option.value === CONST.SEARCH.HAS_VALUES.APPROVED_VIOLATION)).toBe(false);
            }
        });
    });

    describe('getViolationsForTransaction', () => {
        const transaction = {
            submittedViolations: [CONST.VIOLATIONS.MISSING_CATEGORY, CONST.VIOLATIONS.MISSING_TAG],
            approvedViolations: [CONST.VIOLATIONS.MISSING_CATEGORY, CONST.VIOLATIONS.OVER_LIMIT],
        };

        test('returns undefined when the has filter does not include submitted or approved violation', () => {
            // Given an expense with both submitted and approved violations

            // When the search has no has filter, or a has filter that is not about violations
            const withoutHas = SearchUIUtils.getViolationsForTransaction(transaction, undefined, translateLocal);
            const withReceiptHas = SearchUIUtils.getViolationsForTransaction(transaction, [CONST.SEARCH.HAS_VALUES.RECEIPT], translateLocal);

            // Then the column has nothing to show, because it only describes the violation filters
            expect(withoutHas).toBeUndefined();
            expect(withReceiptHas).toBeUndefined();
        });

        test('returns only submitted violations when the has filter is submitted-violation', () => {
            // Given an expense with both submitted and approved violations

            // When the search filters on submitted violations
            const violations = SearchUIUtils.getViolationsForTransaction(transaction, [CONST.SEARCH.HAS_VALUES.SUBMITTED_VIOLATION], translateLocal);

            // Then only the violations Search returned for the submit-time snapshots are shown
            expect(violations).toBe(`${translateLocal('violations.shortName.missingCategory')}, ${translateLocal('violations.shortName.missingTag')}`);
        });

        test('returns only approved violations when the has filter is approved-violation', () => {
            // Given an expense with both submitted and approved violations

            // When the search filters on approved violations
            const violations = SearchUIUtils.getViolationsForTransaction(transaction, [CONST.SEARCH.HAS_VALUES.APPROVED_VIOLATION], translateLocal);

            // Then only the violations Search returned for the approve-time snapshots are shown
            expect(violations).toBe(`${translateLocal('violations.shortName.missingCategory')}, ${translateLocal('violations.shortName.overLimit')}`);
        });

        test('combines submitted and approved violations and removes duplicates', () => {
            // Given an expense whose missing category violation was there both when submitted and when approved

            // When the search filters on both submitted and approved violations
            const violations = SearchUIUtils.getViolationsForTransaction(
                transaction,
                [CONST.SEARCH.HAS_VALUES.SUBMITTED_VIOLATION, CONST.SEARCH.HAS_VALUES.APPROVED_VIOLATION],
                translateLocal,
            );

            // Then each violation is listed once
            expect(violations).toBe(
                `${translateLocal('violations.shortName.missingCategory')}, ${translateLocal('violations.shortName.missingTag')}, ${translateLocal('violations.shortName.overLimit')}`,
            );
        });

        test('returns undefined when Search returned no violation names for the expense', () => {
            // Given an expense whose violations were all dismissed before submitting, so Search returns no names for it

            // When the search filters on submitted violations
            const violations = SearchUIUtils.getViolationsForTransaction({}, [CONST.SEARCH.HAS_VALUES.SUBMITTED_VIOLATION], translateLocal);

            // Then the column is empty
            expect(violations).toBeUndefined();
        });

        test('shows the violation name itself when it has no short label', () => {
            // Given an expense with a violation App has no short label for, like one added on the backend before App knows about it
            const unknownViolationName = 'unknownSubmittedViolation';

            // When the search filters on submitted violations
            const violations = SearchUIUtils.getViolationsForTransaction({submittedViolations: [unknownViolationName]}, [CONST.SEARCH.HAS_VALUES.SUBMITTED_VIOLATION], translateLocal);

            // Then the raw name is shown, so the cell is not left empty
            expect(violations).toBe(unknownViolationName);
        });

        test('lists the labels alphabetically, whatever order Search returns the names in', () => {
            // Given an expense whose submitted violation names are out of label order
            const transactionWithUnsortedViolations = {
                submittedViolations: [CONST.VIOLATIONS.RULE_VIOLATION, CONST.VIOLATIONS.MISSING_CATEGORY, CONST.VIOLATIONS.CUSTOM_RULES],
            };

            // When the violations are read for a submitted-violation search
            const violations = SearchUIUtils.getViolationsForTransaction(transactionWithUnsortedViolations, [CONST.SEARCH.HAS_VALUES.SUBMITTED_VIOLATION], translateLocal);

            // Then the labels read alphabetically, matching the key the Violations column sorts by
            expect(violations).toBe(
                `${translateLocal('violations.shortName.customRules')}, ${translateLocal('violations.shortName.missingCategory')}, ${translateLocal('violations.shortName.ruleViolation')}`,
            );
        });
    });

    describe('getGroupColumnWidthFlags', () => {
        const yearFlags = ['shouldShowYear', 'shouldShowYearSubmitted', 'shouldShowYearApproved', 'shouldShowYearPaid', 'shouldShowYearPosted', 'shouldShowYearExported'] as const;
        const withoutYear = (transaction: TransactionListItemType): TransactionListItemType => ({
            ...transaction,
            ...Object.fromEntries(yearFlags.map((flag) => [flag, false])),
        });

        it.each(yearFlags)('widens the %s column of an expanded group when one of its transactions needs the year', (flag) => {
            // Given a group where only the second transaction has a date from a past year in this column, as a group
            // of expenses paid last year and this year would
            const transactions = [withoutYear(getTransactionListItem(0)), {...withoutYear(getTransactionListItem(1)), [flag]: true}];

            // When the group's column widths are computed for its rows and its sub-header
            const flags = SearchUIUtils.getGroupColumnWidthFlags(transactions);

            // Then that date column is wide enough for the year, so the date isn't truncated, and the other date columns stay narrow
            for (const otherFlag of yearFlags) {
                expect(flags[otherFlag]).toBe(otherFlag === flag);
            }
        });

        it('widens every column once one transaction needs them all, without checking the rest of the group', () => {
            // Given a group whose first transaction already needs every wide column, followed by one that needs none
            const widestTransaction = {
                ...getTransactionListItem(0),
                ...Object.fromEntries(yearFlags.map((flag) => [flag, true])),
                isAmountColumnWide: true,
                isTaxAmountColumnWide: true,
                isActionColumnWide: true,
            };
            const transactions = [widestTransaction, withoutYear(getTransactionListItem(1))];

            // When the group's column widths are computed
            const flags = SearchUIUtils.getGroupColumnWidthFlags(transactions);

            // Then every column is wide, since a later narrow transaction can't make a column narrow again
            expect(Object.values(flags).every(Boolean)).toBe(true);
        });

        it('keeps every date column narrow when all the dates are from this year', () => {
            // Given a group whose transactions have no date from a past year
            const transactions = [withoutYear(getTransactionListItem(0)), withoutYear(getTransactionListItem(1))];

            // When the group's column widths are computed
            const flags = SearchUIUtils.getGroupColumnWidthFlags(transactions);

            // Then no date column reserves room for a year it doesn't show
            for (const flag of yearFlags) {
                expect(flags[flag]).toBe(false);
            }
        });
    });

    describe('getGroupTableScrollLayout', () => {
        const dateColumns = [
            CONST.SEARCH.TABLE_COLUMNS.DATE,
            CONST.SEARCH.TABLE_COLUMNS.SUBMITTED,
            CONST.SEARCH.TABLE_COLUMNS.APPROVED,
            CONST.SEARCH.TABLE_COLUMNS.PAID,
            CONST.SEARCH.TABLE_COLUMNS.POSTED,
            CONST.SEARCH.TABLE_COLUMNS.EXPORTED,
        ];
        const narrowFlags = SearchUIUtils.getGroupColumnWidthFlags([]);
        const wideFlags = {
            ...narrowFlags,
            shouldShowYear: true,
            shouldShowYearSubmitted: true,
            shouldShowYearApproved: true,
            shouldShowYearPaid: true,
            shouldShowYearPosted: true,
            shouldShowYearExported: true,
        };

        it('reserves the wide width for date columns that show the year, so the table scrolls before they are clipped', () => {
            // Given a window that fits the group's date columns at their narrow estimates
            const narrowLayout = SearchUIUtils.getGroupTableScrollLayout(dateColumns, CONST.SEARCH.DATA_TYPES.EXPENSE, narrowFlags, 10000, true);
            const windowWidth = narrowLayout.minTableWidth + 1;

            // When the same columns show the year
            const wideLayout = SearchUIUtils.getGroupTableScrollLayout(dateColumns, CONST.SEARCH.DATA_TYPES.EXPENSE, wideFlags, windowWidth, true);

            // Then each one counts at its wide width, and the table scrolls instead of overflowing the window
            expect(wideLayout.minTableWidth).toBeGreaterThan(narrowLayout.minTableWidth);
            expect(wideLayout.shouldScrollHorizontally).toBe(true);
        });

        it('keeps the existing estimate when no date shows the year', () => {
            // Given the group's date columns all show this year's dates
            // When the scroll layout is computed
            const layout = SearchUIUtils.getGroupTableScrollLayout(dateColumns, CONST.SEARCH.DATA_TYPES.EXPENSE, narrowFlags, 10000, true);

            // Then the minimum width is the same as the shared table estimate, so narrow groups scroll exactly as before
            expect(layout.minTableWidth).toBe(SearchUIUtils.getTableMinWidth(dateColumns, CONST.SEARCH.DATA_TYPES.EXPENSE, false));
        });
    });

    describe('vendor column label', () => {
        test('Should label the vendor column as Vendor', () => {
            expect(SearchUIUtils.getSearchColumnTranslationKey(CONST.SEARCH.TABLE_COLUMNS.VENDOR)).toBe('common.vendor');
        });
    });

    describe('getDisplayValue', () => {
        const convertToDisplayStringWithoutCurrency = jest.fn((amount = 0) => String(amount));

        test('returns translated has option labels from getHasOptions', () => {
            const result = SearchUIUtils.getDisplayValue(
                'has',
                {has: [CONST.SEARCH.HAS_VALUES.SUBMITTED_VIOLATION]},
                CONST.SEARCH.DATA_TYPES.EXPENSE,
                translateLocal,
                localeCompare,
                convertToDisplayStringWithoutCurrency,
            );

            expect(result).toBe(translateLocal('search.filters.has.submittedViolation'));
        });

        test('returns translated approved violation has option label', () => {
            const result = SearchUIUtils.getDisplayValue(
                'has',
                {has: [CONST.SEARCH.HAS_VALUES.APPROVED_VIOLATION]},
                CONST.SEARCH.DATA_TYPES.EXPENSE,
                translateLocal,
                localeCompare,
                convertToDisplayStringWithoutCurrency,
            );

            expect(result).toBe(translateLocal('search.filters.has.approvedViolation'));
        });

        test('returns multiple has option labels joined by comma', () => {
            const result = SearchUIUtils.getDisplayValue(
                'has',
                {has: [CONST.SEARCH.HAS_VALUES.RECEIPT, CONST.SEARCH.HAS_VALUES.SUBMITTED_VIOLATION]},
                CONST.SEARCH.DATA_TYPES.EXPENSE,
                translateLocal,
                localeCompare,
                convertToDisplayStringWithoutCurrency,
            );

            expect(result).toBe(`${translateLocal('common.receipt')}, ${translateLocal('search.filters.has.submittedViolation')}`);
        });

        test.each<[SearchAdvancedFiltersKey, Partial<SearchAdvancedFiltersForm>, string]>([
            [FILTER_KEYS.TRAVEL_TYPE, {travelType: [CONST.SEARCH.TRAVEL_TYPE.FLIGHT, CONST.SEARCH.TRAVEL_TYPE.CAR]}, 'Flight, Car rental'],
            [FILTER_KEYS.TRAVEL_TYPE_NOT, {travelTypeNot: [CONST.SEARCH.TRAVEL_TYPE.HOTEL]}, 'Hotel'],
            [FILTER_KEYS.TRAVEL_PLATFORM, {travelPlatform: [CONST.SEARCH.TRAVEL_PLATFORM.AMEX_GBT, CONST.SEARCH.TRAVEL_PLATFORM.OTHER]}, 'Amex GBT/Egencia, Other'],
            [FILTER_KEYS.TRAVEL_PLATFORM_NOT, {travelPlatformNot: [CONST.SEARCH.TRAVEL_PLATFORM.EXPENSIFY_TRAVEL]}, 'Expensify Travel'],
        ])('shows %s values by their names', (filterKey, form, expected) => {
            // Given a travel filter saved with stored values, including an "is not" filter
            // When the advanced filters list builds the row's value
            const result = SearchUIUtils.getDisplayValue(filterKey, form, CONST.SEARCH.DATA_TYPES.EXPENSE, translateLocal, localeCompare, convertToDisplayStringWithoutCurrency);

            // Then the row shows the names people picked from the list, not the stored values
            expect(result).toBe(expected);
        });

        test('lists every approval change in the design order', () => {
            // Given the approval change filter on an expense report search
            // When its options are built for the filter list
            const options = SearchUIUtils.getMultiSelectFilterOptions(FILTER_KEYS.APPROVAL_CHANGE, CONST.SEARCH.DATA_TYPES.EXPENSE_REPORT, translateLocal);

            // Then the options follow the mockup, with None last
            expect(options).toEqual([
                {text: 'Bypass', value: CONST.SEARCH.APPROVAL_CHANGE.BYPASS},
                {text: 'Add', value: CONST.SEARCH.APPROVAL_CHANGE.ADD},
                {text: 'Reassign', value: CONST.SEARCH.APPROVAL_CHANGE.REASSIGN},
                {text: 'None', value: CONST.SEARCH.APPROVAL_CHANGE.NONE},
            ]);
        });

        test.each<[SearchAdvancedFiltersKey, Partial<SearchAdvancedFiltersForm>, string]>([
            [FILTER_KEYS.APPROVAL_CHANGE, {approvalChange: [CONST.SEARCH.APPROVAL_CHANGE.BYPASS, CONST.SEARCH.APPROVAL_CHANGE.REASSIGN]}, 'Bypass, Reassign'],
            [FILTER_KEYS.APPROVAL_CHANGE_NOT, {approvalChangeNot: [CONST.SEARCH.APPROVAL_CHANGE.NONE]}, 'None'],
        ])('shows %s values by their labels', (filterKey, form, expected) => {
            // Given an approval change filter saved with stored values, including an "is not" filter
            // When the filter chip builds its value
            const result = SearchUIUtils.getDisplayValue(filterKey, form, CONST.SEARCH.DATA_TYPES.EXPENSE_REPORT, translateLocal, localeCompare, convertToDisplayStringWithoutCurrency);

            // Then the chip shows the translated labels, as in "Approval change: Bypass, Reassign"
            expect(result).toBe(expected);
        });

        test('lists every approved travel platform in order', () => {
            // Given the travel platform filter on an expense search
            // When its options are built for the filter list
            const options = SearchUIUtils.getMultiSelectFilterOptions(FILTER_KEYS.TRAVEL_PLATFORM, CONST.SEARCH.DATA_TYPES.EXPENSE, translateLocal);

            // Then the options follow the approved design, with Expensify Travel first and Other last
            expect(options.map((option) => option.text)).toEqual([
                'Expensify Travel',
                'Amex GBT/Egencia',
                'SAP Concur',
                'Navan',
                'FCM',
                'Flight Centre',
                'Serko',
                'CTM',
                'BCD Travel',
                'Perk',
                'Other',
            ]);
        });

        test('continues to use common translations for is filter values', () => {
            const result = SearchUIUtils.getDisplayValue(
                'is',
                {is: [CONST.SEARCH.IS_VALUES.READ]},
                CONST.SEARCH.DATA_TYPES.EXPENSE,
                translateLocal,
                localeCompare,
                convertToDisplayStringWithoutCurrency,
            );

            expect(result).toBe(translateLocal('common.read'));
        });

        test.each([
            [CONST.SEARCH.SYNTAX_OPERATORS.EQUAL_TO, 'search.filters.merchant.equalTo'],
            [CONST.SEARCH.SYNTAX_OPERATORS.CONTAINS, 'search.filters.merchant.contains'],
            [undefined, 'search.filters.merchant.contains'],
        ] as const)('includes the %s match type in a Merchant filter label', (merchantOperator, translationKey) => {
            // Given a Merchant filter with an exact, contains, or missing operator
            const form = {[FILTER_KEYS.MERCHANT]: 'I', [FILTER_KEYS.MERCHANT_OPERATOR]: merchantOperator};

            // When the filter label is built
            const result = SearchUIUtils.getDisplayValue(FILTER_KEYS.MERCHANT, form, CONST.SEARCH.DATA_TYPES.EXPENSE, translateLocal, localeCompare, convertToDisplayStringWithoutCurrency);

            // Then the match type is part of the translated label, so a missing operator reads as contains
            expect(result).toBe(translateLocal(translationKey, 'I'));
        });

        test.each([FILTER_KEYS.BILLABLE_NOT, FILTER_KEYS.REIMBURSABLE_NOT, FILTER_KEYS.DECLINED_NOT] as const)('translates the yes/no value of a negated %s filter', (key) => {
            // Given a negated yes/no filter, as stored when the query is "-billable:yes", "-reimbursable:yes" or "-declined:yes"
            const form = {[key]: CONST.SEARCH.BOOLEAN.YES};

            // When the filter label is built
            const result = SearchUIUtils.getDisplayValue(key, form, CONST.SEARCH.DATA_TYPES.EXPENSE, translateLocal, localeCompare, convertToDisplayStringWithoutCurrency);

            // Then the label uses the localized value instead of the raw query token, matching the non-negated filter
            expect(result).toBe(translateLocal('common.yes'));
        });
    });

    describe('filterValidHasValues', () => {
        test('should return undefined when hasValues or type is undefined', () => {
            expect(SearchUIUtils.filterValidHasValues(undefined, CONST.SEARCH.DATA_TYPES.EXPENSE, translateLocal)).toBeUndefined();
            expect(SearchUIUtils.filterValidHasValues(['receipt'], undefined, translateLocal)).toBeUndefined();
        });

        test('should filter and return only valid hasValues', () => {
            // Valid values for EXPENSE: receipt, attachment, tag, category, submitted-violation, approved-violation
            // Invalid value: link (only valid for CHAT)
            const hasValues = [
                CONST.SEARCH.HAS_VALUES.RECEIPT,
                CONST.SEARCH.HAS_VALUES.TAG,
                CONST.SEARCH.HAS_VALUES.LINK,
                CONST.SEARCH.HAS_VALUES.SUBMITTED_VIOLATION,
                CONST.SEARCH.HAS_VALUES.APPROVED_VIOLATION,
            ];
            const result = SearchUIUtils.filterValidHasValues(hasValues, CONST.SEARCH.DATA_TYPES.EXPENSE, translateLocal);

            expect(result).toEqual([CONST.SEARCH.HAS_VALUES.RECEIPT, CONST.SEARCH.HAS_VALUES.TAG, CONST.SEARCH.HAS_VALUES.SUBMITTED_VIOLATION, CONST.SEARCH.HAS_VALUES.APPROVED_VIOLATION]);
        });
    });

    describe('Test getFeedOptions', () => {
        test('should return feed options sorted alphabetically', () => {
            const mockCardFeeds: OnyxCollection<OnyxTypes.CardFeeds> = {
                [`${ONYXKEYS.COLLECTION.SHARED_NVP_PRIVATE_DOMAIN_MEMBER}100`]: {
                    settings: {
                        companyCards: {
                            [CONST.COMPANY_CARD.FEED_BANK_NAME.VISA]: {
                                pending: false,
                            },
                        },
                        companyCardNicknames: {
                            [CONST.COMPANY_CARD.FEED_BANK_NAME.VISA]: 'Zebra Card',
                        },
                    },
                },
                [`${ONYXKEYS.COLLECTION.SHARED_NVP_PRIVATE_DOMAIN_MEMBER}200`]: {
                    settings: {
                        companyCards: {
                            [CONST.COMPANY_CARD.FEED_BANK_NAME.MASTER_CARD]: {
                                pending: false,
                            },
                        },
                        companyCardNicknames: {
                            [CONST.COMPANY_CARD.FEED_BANK_NAME.MASTER_CARD]: 'Alpha Card',
                        },
                    },
                },
                [`${ONYXKEYS.COLLECTION.SHARED_NVP_PRIVATE_DOMAIN_MEMBER}300`]: {
                    settings: {
                        companyCards: {
                            [CONST.COMPANY_CARD.FEED_BANK_NAME.AMEX]: {
                                pending: false,
                            },
                        },
                        companyCardNicknames: {
                            [CONST.COMPANY_CARD.FEED_BANK_NAME.AMEX]: 'Middle Card',
                        },
                    },
                },
            };

            const result = SearchUIUtils.getFeedOptions(mockCardFeeds, undefined, translateLocal, localeCompare);

            expect(result.length).toBe(3);
            expect(result.at(0)?.text).toBe('Alpha Card');
            expect(result.at(1)?.text).toBe('Middle Card');
            expect(result.at(2)?.text).toBe('Zebra Card');
        });

        test('should return empty array when no card feeds exist', () => {
            const result = SearchUIUtils.getFeedOptions({}, undefined, translateLocal, localeCompare);
            expect(result).toEqual([]);
        });
    });

    describe('isPolicyEligibleForSpendOverTime', () => {
        const userEmail = 'user@example.com';
        const approverUserEmail = 'approver@example.com';

        const createPolicy = (overrides: Partial<OnyxTypes.Policy> = {}) => ({
            id: 'testPolicyID',
            name: 'Test Policy',
            type: CONST.POLICY.TYPE.TEAM,
            role: CONST.POLICY.ROLE.USER,
            owner: 'owner@example.com',
            outputCurrency: 'USD',
            employeeList: {},
            ...overrides,
        });

        test('returns true for admin on a paid group policy', () => {
            expect(SearchUIUtils.isPolicyEligibleForSpendOverTime(createPolicy({role: CONST.POLICY.ROLE.ADMIN}), userEmail)).toBe(true);
        });

        test('returns true for auditor on a paid group policy', () => {
            expect(SearchUIUtils.isPolicyEligibleForSpendOverTime(createPolicy({role: CONST.POLICY.ROLE.AUDITOR}), userEmail)).toBe(true);
        });

        test('returns false for a personal policy even with admin role', () => {
            expect(SearchUIUtils.isPolicyEligibleForSpendOverTime(createPolicy({type: CONST.POLICY.TYPE.PERSONAL, role: CONST.POLICY.ROLE.ADMIN}), userEmail)).toBe(false);
        });

        test.each([{field: 'submitsTo'}, {field: 'forwardsTo'}, {field: 'overLimitForwardsTo'}])('returns true for a member who is a policy approver via $field', ({field}) => {
            const approverPolicy = createPolicy({
                employeeList: {
                    [userEmail]: {email: userEmail, role: CONST.POLICY.ROLE.USER, [field]: approverUserEmail},
                },
            });
            expect(SearchUIUtils.isPolicyEligibleForSpendOverTime(approverPolicy, approverUserEmail)).toBe(true);
        });

        test('returns false for a member who is not an approver', () => {
            const regularPolicy = createPolicy({
                employeeList: {
                    [userEmail]: {email: userEmail, role: CONST.POLICY.ROLE.USER, submitsTo: 'someone.else@example.com'},
                },
            });
            expect(SearchUIUtils.isPolicyEligibleForSpendOverTime(regularPolicy, userEmail)).toBe(false);
        });
    });

    describe('getFilterNegatableValue', () => {
        const MERCHANT = CONST.SEARCH.SYNTAX_FILTER_KEYS.MERCHANT;
        const MERCHANT_NEGATED = `${MERCHANT}${CONST.SEARCH.NOT_MODIFIER}` as const;

        it('returns the negated value with isNegated true when only the negated value is set', () => {
            expect(SearchUIUtils.getFilterNegatableValue(MERCHANT, {[MERCHANT_NEGATED]: 'Uber'})).toEqual({isNegated: true, value: 'Uber'});
        });

        it('returns the base value with isNegated false when only the base value is set', () => {
            expect(SearchUIUtils.getFilterNegatableValue(MERCHANT, {[MERCHANT]: 'Uber'})).toEqual({isNegated: false, value: 'Uber'});
        });

        it('prefers the negated value when both base and negated values are set', () => {
            expect(SearchUIUtils.getFilterNegatableValue(MERCHANT, {[MERCHANT]: 'Lyft', [MERCHANT_NEGATED]: 'Uber'})).toEqual({isNegated: true, value: 'Uber'});
        });

        it('returns isNegated false and undefined value when neither value is set', () => {
            expect(SearchUIUtils.getFilterNegatableValue(MERCHANT, {})).toEqual({isNegated: false, value: undefined});
        });

        it('returns isNegated false and undefined value when the values object is undefined', () => {
            expect(SearchUIUtils.getFilterNegatableValue(MERCHANT, undefined)).toEqual({isNegated: false, value: undefined});
        });
    });

    describe('shouldShowFilter', () => {
        const MERCHANT = CONST.SEARCH.SYNTAX_FILTER_KEYS.MERCHANT;
        const MERCHANT_NEGATED = `${MERCHANT}${CONST.SEARCH.NOT_MODIFIER}` as const;
        const CATEGORY = CONST.SEARCH.SYNTAX_FILTER_KEYS.CATEGORY;
        const EXPENSE = CONST.SEARCH.DATA_TYPES.EXPENSE;
        const CHAT = CONST.SEARCH.DATA_TYPES.CHAT;

        it('returns truthy for a supported filter with a non-empty value', () => {
            expect(SearchUIUtils.shouldShowFilter(undefined, MERCHANT, 'Uber', EXPENSE)).toBeTruthy();
        });

        it('returns truthy for a supported negated negatable filter with a value', () => {
            expect(SearchUIUtils.shouldShowFilter(undefined, MERCHANT_NEGATED, 'Uber', EXPENSE)).toBeTruthy();
        });

        it('returns truthy for a supported filter with a non-empty array value', () => {
            expect(SearchUIUtils.shouldShowFilter(undefined, CATEGORY, ['Food'], EXPENSE)).toBeTruthy();
        });

        it('returns falsy when the filter is included in skipFilters', () => {
            expect(SearchUIUtils.shouldShowFilter(new Set([MERCHANT]), MERCHANT, 'Uber', EXPENSE)).toBeFalsy();
        });

        it('returns falsy when the value is undefined', () => {
            expect(SearchUIUtils.shouldShowFilter(undefined, MERCHANT, undefined, EXPENSE)).toBeFalsy();
        });

        it('returns falsy when the value is an empty string', () => {
            expect(SearchUIUtils.shouldShowFilter(undefined, MERCHANT, '', EXPENSE)).toBeFalsy();
        });

        it('returns falsy when the value is an empty array', () => {
            expect(SearchUIUtils.shouldShowFilter(undefined, CATEGORY, [], EXPENSE)).toBeFalsy();
        });

        it('returns falsy when the filter is not supported for the data type', () => {
            expect(SearchUIUtils.shouldShowFilter(undefined, MERCHANT, 'Uber', CHAT)).toBeFalsy();
        });
    });

    describe('isTextFilterKey', () => {
        it.each([
            CONST.SEARCH.SYNTAX_FILTER_KEYS.MERCHANT,
            CONST.SEARCH.SYNTAX_FILTER_KEYS.DESCRIPTION,
            CONST.SEARCH.SYNTAX_FILTER_KEYS.REPORT_ID,
            CONST.SEARCH.SYNTAX_FILTER_KEYS.KEYWORD,
            CONST.SEARCH.SYNTAX_FILTER_KEYS.TITLE,
            CONST.SEARCH.SYNTAX_FILTER_KEYS.WITHDRAWAL_ID,
            CONST.SEARCH.SYNTAX_ROOT_KEYS.LIMIT,
        ])('returns true for the text filter key "%s"', (key) => {
            expect(SearchUIUtils.isTextFilterKey(key)).toBe(true);
        });

        it.each([
            CONST.SEARCH.SYNTAX_FILTER_KEYS.DATE,
            CONST.SEARCH.SYNTAX_FILTER_KEYS.AMOUNT,
            CONST.SEARCH.SYNTAX_FILTER_KEYS.BILLABLE,
            CONST.SEARCH.SYNTAX_FILTER_KEYS.REIMBURSABLE,
            CONST.SEARCH.SYNTAX_FILTER_KEYS.CATEGORY,
        ])('returns false for the non-text filter key "%s"', (key) => {
            expect(SearchUIUtils.isTextFilterKey(key)).toBe(false);
        });

        it('returns false for an unknown key', () => {
            expect(SearchUIUtils.isTextFilterKey('someUnknownKey')).toBe(false);
            expect(SearchUIUtils.isTextFilterKey('')).toBe(false);
        });
    });

    describe('mapFiltersFormToLabelValueList', () => {
        const convertToDisplayStringWithoutCurrency = jest.fn((amount = 0) => `${amount}`);

        it('keeps the unresolved rejection predicate out of the visible filters', () => {
            // Given a hidden rejection predicate alongside a visible merchant filter
            const form = {declinedUnresolved: CONST.SEARCH.BOOLEAN.YES, merchant: 'Coffee'};

            // When the filter bar builds its chips
            const chips = SearchUIUtils.mapFiltersFormToLabelValueList(form, new Set(), new Set(), translateLocal, undefined, localeCompare, convertToDisplayStringWithoutCurrency);

            // Then only the editable public filter is shown
            expect(chips.map((chip) => chip.key)).toEqual([CONST.SEARCH.SYNTAX_FILTER_KEYS.MERCHANT]);
        });

        it.each([
            {form: {amountGreaterThan: '6000', amountGreaterThanOrEqualTo: '5000'}, expected: 'Greater than 60.00, Greater than or equal to 50.00'},
            {form: {amountGreaterThanOrEqualTo: '50.00 AUD', amountLessThanOrEqualTo: '100.00 AUD'}, expected: 'Between 50.00 AUD and 100.00 AUD'},
            {form: {amountGreaterThanOrEqualTo: '50.00 AUD'}, expected: 'Greater than or equal to 50.00 AUD'},
            {form: {amountLessThanOrEqualTo: '100.00 AUD'}, expected: 'Less than or equal to 100.00 AUD'},
        ])('shows inclusive amount bounds in one chip: $expected', ({form, expected}) => {
            // Given inclusive operands must appear in the filter bar, not only in the search AST.
            const formatAmount = (amount: number) => (amount / 100).toFixed(2);

            // When the hydrated form is mapped to visible chips.
            const chips = SearchUIUtils.mapFiltersFormToLabelValueList(form, new Set(), new Set(), translateLocal, undefined, localeCompare, formatAmount);

            // Then bounds share the Amount chip and keep their comparison currency.
            expect(chips).toHaveLength(1);
            expect(chips.at(0)).toMatchObject({key: CONST.SEARCH.SYNTAX_FILTER_KEYS.AMOUNT, value: expected});
        });

        it.each([
            {form: {[FILTER_KEYS.CONVERTED_AMOUNT_NOT]: '1069'}, key: CONST.SEARCH.SYNTAX_FILTER_KEYS.CONVERTED_AMOUNT, expected: '10.69'},
            {form: {[FILTER_KEYS.PURCHASE_AMOUNT_NOT]: '1069'}, key: CONST.SEARCH.SYNTAX_FILTER_KEYS.PURCHASE_AMOUNT, expected: '10.69'},
            {form: {[FILTER_KEYS.AMOUNT_NOT]: '50.00 AUD'}, key: CONST.SEARCH.SYNTAX_FILTER_KEYS.AMOUNT, expected: '50.00 AUD'},
        ])('formats a negated $key amount like the other amount chips', ({form, key, expected}) => {
            // Given a negated amount filter such as `-convertedAmount:10.69`, which the form stores in hundredths
            const formatAmount = (amount: number) => (amount / 100).toFixed(2);

            // When the form is mapped to filter chips
            const chips = SearchUIUtils.mapFiltersFormToLabelValueList(form, new Set(), new Set(), translateLocal, undefined, localeCompare, formatAmount);

            // Then the chip shows the amount the user typed instead of the stored hundredths
            expect(chips).toHaveLength(1);
            expect(chips.at(0)).toMatchObject({key, value: expected});
        });

        it('places default filters before non-default filters', () => {
            const form = {
                [CONST.SEARCH.SYNTAX_FILTER_KEYS.KEYWORD]: 'hotel',
                [CONST.SEARCH.SYNTAX_FILTER_KEYS.MERCHANT]: 'Amazon',
            };
            const defaultKeys = new Set<SearchFilterKey>([CONST.SEARCH.SYNTAX_FILTER_KEYS.MERCHANT]);

            const result = SearchUIUtils.mapFiltersFormToLabelValueList(
                form,
                defaultKeys,
                new Set(),
                translateLocal,
                undefined,
                localeCompare,
                convertToDisplayStringWithoutCurrency,
                (filterKey, isDefault) => ({isDefault}),
            );

            expect(result.map((filter) => filter.key)).toEqual([CONST.SEARCH.SYNTAX_FILTER_KEYS.MERCHANT, CONST.SEARCH.SYNTAX_FILTER_KEYS.KEYWORD]);
            expect(result.at(0)?.isDefault).toBe(true);
            expect(result.at(1)?.isDefault).toBe(false);
        });

        it('gives a filter and its negation the same key but different ids', () => {
            // Given a query that uses the status filter both normally and negated, e.g. `status:approved -status:drafts,paid`
            const form = {
                [FILTER_KEYS.TYPE]: CONST.SEARCH.DATA_TYPES.EXPENSE,
                [FILTER_KEYS.STATUS]: [CONST.SEARCH.STATUS.EXPENSE.APPROVED],
                [FILTER_KEYS.STATUS_NOT]: [CONST.SEARCH.STATUS.EXPENSE.DRAFTS, CONST.SEARCH.STATUS.EXPENSE.PAID],
            };

            // When the form is mapped to filter chips
            const result = SearchUIUtils.mapFiltersFormToLabelValueList(form, new Set(), new Set(), translateLocal, undefined, localeCompare, convertToDisplayStringWithoutCurrency);
            const statusFilters = result.filter((filter) => filter.key === CONST.SEARCH.SYNTAX_FILTER_KEYS.STATUS);

            // Then both chips share the base key (used to pick the chip's popover), while their ids stay unique so they can be used as React keys
            expect(statusFilters.map((filter) => filter.id)).toEqual([FILTER_KEYS.STATUS, FILTER_KEYS.STATUS_NOT]);
        });

        it('shows translated names for both the violation filter and its negation', () => {
            // Given a query that includes one violation and excludes another, e.g. `violation:overLimit -violation:missingCategory`
            const form = {
                [FILTER_KEYS.TYPE]: CONST.SEARCH.DATA_TYPES.EXPENSE,
                [FILTER_KEYS.VIOLATION]: [CONST.VIOLATIONS.OVER_LIMIT],
                [FILTER_KEYS.VIOLATION_NOT]: [CONST.VIOLATIONS.MISSING_CATEGORY],
            };

            // When the form is mapped to filter chips
            const result = SearchUIUtils.mapFiltersFormToLabelValueList(form, new Set(), new Set(), translateLocal, undefined, localeCompare, convertToDisplayStringWithoutCurrency);
            const violationFilters = result.filter((filter) => filter.key === CONST.SEARCH.SYNTAX_FILTER_KEYS.VIOLATION);

            // Then both chips show the readable label instead of the raw identifier the backend uses
            expect(violationFilters.map((filter) => filter.value)).toEqual([translateLocal('violations.shortName.overLimit'), translateLocal('violations.shortName.missingCategory')]);
        });
    });
});

describe('getCardDescriptionForSearchTable', () => {
    const baseCompanyCard: OnyxTypes.Card = {
        accountID: 18439984,
        bank: CONST.COMPANY_CARD.FEED_BANK_NAME.VISA,
        cardID: 21310091,
        cardName: '480801XXXXXX2554',
        domainName: 'expensify-policy41314f4dc5ce25af.exfy',
        fraud: 'none',
        fundID: '1',
        lastFourPAN: '2554',
        lastUpdated: '',
        lastScrape: '2024-11-27 11:00:53',
        scrapeMinDate: '2024-10-17',
        state: 3,
    };

    it('returns CSV/upload card title from nameValuePairs for UPLOAD bank', () => {
        const card: OnyxTypes.Card = {
            ...baseCompanyCard,
            bank: CONST.COMPANY_CARD.FEED_BANK_NAME.UPLOAD,
            nameValuePairs: createMock<OnyxTypes.Card['nameValuePairs']>({
                cardTitle: 'Uploaded spend card',
            }),
        };
        expect(getCardDescriptionForSearchTable(card, translateLocal)).toBe('Uploaded spend card');
    });

    it('returns CSV card title when bank is CSV feed', () => {
        const card: OnyxTypes.Card = {
            ...baseCompanyCard,
            bank: CONST.COMPANY_CARD.FEED_BANK_NAME.CSV,
            cardName: 'CSV_CARD_ID_123',
            nameValuePairs: createMock<OnyxTypes.Card['nameValuePairs']>({
                cardTitle: 'Marketing Team Card',
            }),
        };
        expect(getCardDescriptionForSearchTable(card, translateLocal)).toBe('Marketing Team Card');
    });

    it('falls back to cardName for CSV/upload when cardTitle is missing', () => {
        const card: OnyxTypes.Card = {
            ...baseCompanyCard,
            bank: CONST.COMPANY_CARD.FEED_BANK_NAME.CSV,
            cardName: 'Fallback CSV label',
        };
        expect(getCardDescriptionForSearchTable(card, translateLocal)).toBe('Fallback CSV label');
    });

    it('returns default cardholder label and last four for non-CSV cards when displayName is provided', () => {
        expect(getCardDescriptionForSearchTable(baseCompanyCard, translateLocal, 'Jane')).toBe(`Jane's card ${CONST.DOT_SEPARATOR} 2554`);
    });

    it('omits the dot separator when lastFourPAN is empty', () => {
        const card: OnyxTypes.Card = {
            ...baseCompanyCard,
            lastFourPAN: '',
        };
        expect(getCardDescriptionForSearchTable(card, translateLocal, 'Jane')).toBe(`Jane's card`);
    });

    it('uses only last four with leading separator when displayName is missing (search table card group shape)', () => {
        expect(getCardDescriptionForSearchTable(baseCompanyCard, translateLocal)).toBe(` ${CONST.DOT_SEPARATOR} 2554`);
    });
});

describe('getMultiSelectFilterOptions', () => {
    beforeAll(async () => {
        await IntlStore.load('en');
    });

    it('returns only the selectable receipt types, excluding hotel', () => {
        const options = SearchUIUtils.getMultiSelectFilterOptions(FILTER_KEYS.RECEIPT_TYPE, CONST.SEARCH.DATA_TYPES.EXPENSE, translateLocal);
        expect(options).toEqual([
            {value: CONST.SEARCH.RECEIPT_TYPE.ERECEIPT, text: 'eReceipt'},
            {value: CONST.SEARCH.RECEIPT_TYPE.ITEMIZED, text: 'Itemized'},
        ]);
        expect(options).not.toContainEqual(expect.objectContaining({value: CONST.SEARCH.RECEIPT_TYPE.HOTEL}));
    });
});

describe('getViolationFilterOptions', () => {
    beforeAll(async () => {
        await IntlStore.load('en');
    });

    it('sorts the options by translated label', () => {
        // Given the violation names, whose CONST order doesn't follow their labels
        // When building the violation picker options
        const labels = SearchUIUtils.getViolationFilterOptions(translateLocal, localeCompare).map((option) => option.text);

        // Then they're in alphabetical order, matching the autocomplete suggestions
        expect(labels).toEqual([...labels].sort(localeCompare));
        expect(labels.length).toBeGreaterThanOrEqual(CONST.STANDARD_LIST_ITEM_LIMIT);
    });

    it('lists a selected violation type the filter does not offer', () => {
        // Given a violation type the picker leaves out, excluded from Insights Top violations
        // When building the picker options with it selected
        const values = SearchUIUtils.getViolationFilterOptions(translateLocal, localeCompare, [CONST.VIOLATIONS.CUSTOM_RULES]).map((option) => option.value);

        // Then it is listed, so applying the picker keeps it instead of dropping it
        expect(values).toContain(CONST.VIOLATIONS.CUSTOM_RULES);
    });

    it('leaves out the Classic-only and new rules engine violations', () => {
        // Given the Classic-only cash expense notice and the new rules engine violations, which have no clear filter names yet
        // When building the violation picker options
        const values = SearchUIUtils.getViolationFilterOptions(translateLocal, localeCompare).map((option) => option.value);

        // Then none of them is offered
        expect(values).not.toContain(CONST.VIOLATIONS.CASH_EXPENSE_WITH_NO_RECEIPT);
        expect(values).not.toContain(CONST.VIOLATIONS.CUSTOM_RULES);
        expect(values).not.toContain(CONST.VIOLATIONS.RULE_VIOLATION);
    });
});

describe('getWithdrawalStatusOptions', () => {
    beforeAll(async () => {
        await IntlStore.load('en');
    });

    it('returns the options keyed by SETTLEMENT_STATUS values in enum order', () => {
        const options = SearchUIUtils.getWithdrawalStatusOptions(translateLocal);
        expect(options).toEqual([
            {value: CONST.SEARCH.SETTLEMENT_STATUS.PENDING, text: 'Pending'},
            {value: CONST.SEARCH.SETTLEMENT_STATUS.CLEARED, text: 'Cleared'},
            {value: CONST.SEARCH.SETTLEMENT_STATUS.FAILED, text: 'Failed'},
            {value: CONST.SEARCH.SETTLEMENT_STATUS.NEVER, text: 'Never'},
        ]);
    });
});

describe('getWithdrawalStatusDisplayText', () => {
    beforeAll(async () => {
        await IntlStore.load('en');
    });

    it('returns undefined for empty input', () => {
        expect(SearchUIUtils.getWithdrawalStatusDisplayText(undefined, translateLocal)).toBeUndefined();
        expect(SearchUIUtils.getWithdrawalStatusDisplayText([], translateLocal)).toBeUndefined();
    });

    it('returns the translated label for a single-element selection', () => {
        expect(SearchUIUtils.getWithdrawalStatusDisplayText([CONST.SEARCH.SETTLEMENT_STATUS.PENDING], translateLocal)).toBe('Pending');
    });

    it('joins translated labels for a multi-value selection, preserving options order', () => {
        expect(
            SearchUIUtils.getWithdrawalStatusDisplayText(
                [CONST.SEARCH.SETTLEMENT_STATUS.FAILED, CONST.SEARCH.SETTLEMENT_STATUS.PENDING, CONST.SEARCH.SETTLEMENT_STATUS.CLEARED],
                translateLocal,
            ),
        ).toBe('Pending, Cleared, Failed');
    });
});

describe('isCashBackWithdrawalGroup', () => {
    const withdrawalGroup = (overrides: Partial<TransactionWithdrawalIDGroupListItemType> = {}): TransactionWithdrawalIDGroupListItemType => ({
        groupedBy: CONST.SEARCH.GROUP_BY.WITHDRAWAL_ID,
        transactions: [],
        entryID: 88002,
        count: 0,
        total: -2500,
        currency: 'USD',
        accountNumber: '4321',
        bankName: CONST.BANK_NAMES.AMERICAN_EXPRESS,
        debitPosted: '2025-07-20',
        state: 8,
        keyForList: 'group_88002',
        ...overrides,
    });

    it('returns true for a withdrawal group flagged as cash back', () => {
        // Given a withdrawal group the backend flags as cash back
        // When it is checked
        // Then it is a cash back row
        expect(SearchUIUtils.isCashBackWithdrawalGroup(withdrawalGroup({isCashBack: true}))).toBe(true);
    });

    it('returns false for a normal settlement withdrawal group', () => {
        // Given withdrawal groups without the flag or with it set to false
        // When they are checked
        // Then neither is a cash back row
        expect(SearchUIUtils.isCashBackWithdrawalGroup(withdrawalGroup())).toBe(false);
        expect(SearchUIUtils.isCashBackWithdrawalGroup(withdrawalGroup({isCashBack: false}))).toBe(false);
    });

    it('stays false for a group of another type that happens to carry the flag', () => {
        // Given a card group that carries the flag
        const cardGroup = {...withdrawalGroup({isCashBack: true}), groupedBy: CONST.SEARCH.GROUP_BY.CARD};

        // When it is checked
        // Then it is not a cash back row, since only withdrawal groups can be
        expect(SearchUIUtils.isCashBackWithdrawalGroup(cardGroup)).toBe(false);
    });

    it('stays false for a row that is not a transaction group at all', () => {
        // Given a plain list row
        const plainRow: ListItem = {keyForList: 'not-a-group'};

        // When it is checked
        // Then it is not a cash back row
        expect(SearchUIUtils.isCashBackWithdrawalGroup(plainRow)).toBe(false);
    });
});

describe('getViolationsFromSearchData', () => {
    const violation: OnyxTypes.TransactionViolation = {name: 'missingCategory', type: 'violation'};

    it('returns only the violation keys, narrowed to a typed violations collection', () => {
        const data = createMock<OnyxTypes.SearchResults['data']>({});
        Reflect.set(data, `${ONYXKEYS.COLLECTION.REPORT}1`, {reportID: '1'});
        Reflect.set(data, `${ONYXKEYS.COLLECTION.TRANSACTION}tx_1`, {transactionID: 'tx_1'});
        Reflect.set(data, `${ONYXKEYS.COLLECTION.TRANSACTION_VIOLATIONS}tx_1`, [violation]);

        const result = SearchUIUtils.getViolationsFromSearchData(data);

        expect(Object.keys(result ?? {})).toEqual([`${ONYXKEYS.COLLECTION.TRANSACTION_VIOLATIONS}tx_1`]);
        expect(result?.[`${ONYXKEYS.COLLECTION.TRANSACTION_VIOLATIONS}tx_1`]).toEqual([violation]);
    });

    it('returns an empty collection when there are no violation keys', () => {
        const data = createMock<OnyxTypes.SearchResults['data']>({});
        Reflect.set(data, `${ONYXKEYS.COLLECTION.REPORT}1`, {reportID: '1'});
        expect(SearchUIUtils.getViolationsFromSearchData(data)).toEqual({});
    });
});

describe('splitGroupsIntoPairs', () => {
    it('splits each group into a header + children container that keep the original group key in groupKeyForList', () => {
        const {splitData, stickyHeaderIndices} = SearchUIUtils.splitGroupsIntoPairs(transactionReportGroupListItems);

        expect(splitData).toHaveLength(transactionReportGroupListItems.length * 2);
        // Sticky headers point at each header row (the even indices).
        expect(stickyHeaderIndices).toEqual(transactionReportGroupListItems.map((_group, index) => index * 2));

        // groupKeyForList must stay the original key, since both halves ask the selection about the group under it.
        for (const [index, group] of transactionReportGroupListItems.entries()) {
            expect(splitData.at(index * 2)).toMatchObject({
                listItemType: GROUP_ITEM_TYPES.GROUP_HEADER,
                keyForList: `header_${group.keyForList}`,
                groupKeyForList: group.keyForList,
            });
            expect(splitData.at(index * 2 + 1)).toMatchObject({
                listItemType: GROUP_ITEM_TYPES.CHILDREN_CONTAINER,
                keyForList: `children_${group.keyForList}`,
                groupKeyForList: group.keyForList,
            });
        }
    });

    it('passes non-group rows through unchanged', () => {
        const leaf = transactionReportGroupListItems.at(0)?.transactions.at(0);
        expect(leaf).toBeDefined();
        if (!leaf) {
            return;
        }

        const {splitData, stickyHeaderIndices} = SearchUIUtils.splitGroupsIntoPairs([leaf]);
        expect(splitData).toEqual([leaf]);
        expect(stickyHeaderIndices).toEqual([]);
    });
});

describe('getLastSearchQuery', () => {
    const submitKey = CONST.SEARCH.SEARCH_KEYS.SUBMIT;
    const savedSearchKey = savedSearchIDToSearchKey('100');
    const submitQuery = `type:${CONST.SEARCH.DATA_TYPES.EXPENSE_REPORT} merchant:Zulu`;
    const savedSearchQuery = `type:${CONST.SEARCH.DATA_TYPES.EXPENSE} merchant:Starbucks`;

    const searchFilters: OnyxTypes.SearchFilters = {
        [CONST.SEARCH.SEARCH_KEYS.BILLS]: {query: 'type:bill', timestamp: '2026-09-23 00:00:00.000'},
        [CONST.SEARCH.SEARCH_KEYS.BILLS_APPROVE]: {query: 'type:bill action:approve', timestamp: '2026-09-23 00:00:00.000'},
        [CONST.SEARCH.SEARCH_KEYS.BILLS_PAY]: {query: 'type:bill action:pay', timestamp: '2026-09-23 00:00:00.000'},
        [submitKey]: {query: submitQuery, timestamp: '2026-08-21 00:00:00.000'},
        [savedSearchKey]: {query: savedSearchQuery, timestamp: '2026-08-21 00:00:00.000'},
        [CONST.SEARCH.SEARCH_KEYS.EXPENSES]: {query: `type:${CONST.SEARCH.DATA_TYPES.EXPENSE}`, timestamp: '2026-08-21 00:00:00.000'},
        [CONST.SEARCH.SEARCH_KEYS.REPORTS]: {query: `type:${CONST.SEARCH.DATA_TYPES.EXPENSE_REPORT}`, timestamp: '2026-08-21 00:00:00.000'},
        [CONST.SEARCH.SEARCH_KEYS.EXPORT]: {query: `type:${CONST.SEARCH.DATA_TYPES.EXPENSE} exported:false`, timestamp: '2026-08-21 00:00:00.000'},
        [CONST.SEARCH.SEARCH_KEYS.STATEMENTS]: {query: `type:${CONST.SEARCH.DATA_TYPES.EXPENSE} feed:Expensify`, timestamp: '2026-08-21 00:00:00.000'},
        [CONST.SEARCH.SEARCH_KEYS.UNAPPROVED_CASH]: {query: `type:${CONST.SEARCH.DATA_TYPES.EXPENSE} reimbursable:true`, timestamp: '2026-08-21 00:00:00.000'},
        [CONST.SEARCH.SEARCH_KEYS.UNAPPROVED_CARD]: {query: `type:${CONST.SEARCH.DATA_TYPES.EXPENSE} reimbursable:false`, timestamp: '2026-08-21 00:00:00.000'},
        [CONST.SEARCH.SEARCH_KEYS.RECONCILIATION]: {query: `type:${CONST.SEARCH.DATA_TYPES.EXPENSE} posted:2026-08`, timestamp: '2026-08-21 00:00:00.000'},
        [CONST.SEARCH.SEARCH_KEYS.TOP_SPENDERS]: {query: `type:${CONST.SEARCH.DATA_TYPES.EXPENSE} groupBy:from`, timestamp: '2026-08-21 00:00:00.000'},
        [CONST.SEARCH.SEARCH_KEYS.TOP_CATEGORIES]: {query: `type:${CONST.SEARCH.DATA_TYPES.EXPENSE} groupBy:category`, timestamp: '2026-08-21 00:00:00.000'},
        [CONST.SEARCH.SEARCH_KEYS.TOP_MERCHANTS]: {query: `type:${CONST.SEARCH.DATA_TYPES.EXPENSE} groupBy:merchant`, timestamp: '2026-08-21 00:00:00.000'},
        [CONST.SEARCH.SEARCH_KEYS.SPEND_OVER_TIME]: {query: `type:${CONST.SEARCH.DATA_TYPES.EXPENSE} groupBy:month`, timestamp: '2026-08-21 00:00:00.000'},
        [CONST.SEARCH.SEARCH_KEYS.VIOLATIONS_BY_SUBMITTER]: {
            query: `type:${CONST.SEARCH.DATA_TYPES.EXPENSE} groupBy:${CONST.SEARCH.GROUP_BY.FROM} has:${CONST.SEARCH.HAS_VALUES.SUBMITTED_VIOLATION}`,
            timestamp: '2026-08-21 00:00:00.000',
        },
        // Legacy string format, kept for the assertions below.
        [CONST.SEARCH.SEARCH_KEYS.APPROVE]: `type:${CONST.SEARCH.DATA_TYPES.EXPENSE} merchant:Amazon`,
        [CONST.SEARCH.SEARCH_KEYS.PAY]: `type:${CONST.SEARCH.DATA_TYPES.EXPENSE} merchant:Uber`,
    };

    it('returns the query of the filter stored for the search key', () => {
        expect(SearchUIUtils.getLastSearchQuery(searchFilters, submitKey)).toBe(submitQuery);
        expect(SearchUIUtils.getLastSearchQuery(searchFilters, savedSearchKey)).toBe(savedSearchQuery);
    });

    it('returns undefined for a filter stored in the legacy string format', () => {
        expect(SearchUIUtils.getLastSearchQuery(searchFilters, CONST.SEARCH.SEARCH_KEYS.APPROVE)).toBeUndefined();
        expect(SearchUIUtils.getLastSearchQuery(searchFilters, CONST.SEARCH.SEARCH_KEYS.PAY)).toBeUndefined();
    });

    it('returns undefined when the search key has no filter', () => {
        expect(SearchUIUtils.getLastSearchQuery(searchFilters, savedSearchIDToSearchKey('200'))).toBeUndefined();
    });

    it('returns undefined when there are no filters at all', () => {
        expect(SearchUIUtils.getLastSearchQuery(undefined, submitKey)).toBeUndefined();
    });
});

describe('getSavedSearchIconName', () => {
    it.each([
        [CONST.SEARCH.DATA_TYPES.EXPENSE, 'type:expense', 'ReceiptBookmark'],
        [CONST.SEARCH.DATA_TYPES.EXPENSE_REPORT, 'type:expense-report', 'DocumentBookmark'],
        [CONST.SEARCH.DATA_TYPES.CHAT, 'type:chat', 'CommentBubbleBookmark'],
        [CONST.SEARCH.DATA_TYPES.INVOICE, 'type:invoice', 'InvoiceBookmark'],
        [CONST.SEARCH.DATA_TYPES.TRIP, 'type:trip', 'LuggageBookmark'],
        [CONST.SEARCH.DATA_TYPES.TASK, 'type:task', 'TaskBookmark'],
    ])('returns the type-specific icon for %s saved searches', (_type, query, expectedIcon) => {
        expect(SearchUIUtils.getSavedSearchIconName(query)).toBe(expectedIcon);
    });

    it('falls back to the bookmark icon when the query cannot be parsed into a type', () => {
        const spy = jest.spyOn(SearchQueryUtils, 'buildSearchQueryJSON').mockReturnValue(undefined);
        expect(SearchUIUtils.getSavedSearchIconName('an-unparseable-query')).toBe('Bookmark');
        spy.mockRestore();
    });

    it('falls back to the bookmark icon when the query has a type outside the supported set (e.g. a hand-edited type:test URL)', () => {
        // `buildSearchQueryJSON` passes an unrecognized `type` value straight through, so the map lookup
        // misses and the icon must still resolve to the fallback rather than to `undefined`.
        expect(SearchUIUtils.getSavedSearchIconName('type:test')).toBe('Bookmark');
    });

    it.each([[''], [undefined]])('falls back to the bookmark icon for a missing/empty query (%p) so every render path stays consistent', (query) => {
        // A missing query must resolve to the fallback everywhere. Without the guard, '' would parse to the
        // grammar default (type:expense -> ReceiptBookmark) while an undefined query would throw and log a
        // console error, so the static twin and the interactive menus would disagree for the same search.
        const spy = jest.spyOn(SearchQueryUtils, 'buildSearchQueryJSON');
        expect(SearchUIUtils.getSavedSearchIconName(query)).toBe('Bookmark');
        // The guard short-circuits before buildSearchQueryJSON, so no parse (and no console error) happens.
        expect(spy).not.toHaveBeenCalled();
        spy.mockRestore();
    });
});

describe('hasFilterContentValuesChanged', () => {
    const SYNTAX_FILTER_KEYS = CONST.SEARCH.SYNTAX_FILTER_KEYS;
    type FilterKey = Parameters<typeof SearchUIUtils.hasFilterContentValuesChanged>[0];
    type FilterValues = Parameters<typeof SearchUIUtils.hasFilterContentValuesChanged>[1];
    type ContentValuesCase = {
        /** The kind of content the filter is given, which decides what it reads. */
        kind: string;

        /** The filter whose content is being judged. */
        filterKey: FilterKey;

        /** Two forms differing only in something that content reads. */
        read: [FilterValues, FilterValues];

        /** Two forms differing only in something it does not, where there is such a thing. */
        ignored?: [FilterValues, FilterValues];
    };

    // One case per kind of content, because each is handed a different slice of the form.
    const contentValuesCases: ContentValuesCase[] = [
        {
            kind: 'list',
            filterKey: SYNTAX_FILTER_KEYS.FROM,
            read: [{[SYNTAX_FILTER_KEYS.FROM]: ['1']}, {[SYNTAX_FILTER_KEYS.FROM]: ['2']}],
            ignored: [{[SYNTAX_FILTER_KEYS.FROM]: ['1']}, {[SYNTAX_FILTER_KEYS.FROM]: ['1'], [SYNTAX_FILTER_KEYS.TO]: ['2']}],
        },
        {
            kind: 'list, negated',
            filterKey: SYNTAX_FILTER_KEYS.FROM,
            // Built the way the content builds it, so the negated key cannot drift.
            read: [SearchQueryUtils.getFilterFormValues(SYNTAX_FILTER_KEYS.FROM, ['1'], false), SearchQueryUtils.getFilterFormValues(SYNTAX_FILTER_KEYS.FROM, ['1'], true)],
        },
        {
            kind: 'list, reading the search type it offers options for',
            filterKey: SYNTAX_FILTER_KEYS.CATEGORY,
            read: [{type: CONST.SEARCH.DATA_TYPES.EXPENSE}, {type: CONST.SEARCH.DATA_TYPES.INVOICE}],
        },
        {
            kind: 'list, reading the workspace that narrows its options',
            filterKey: SYNTAX_FILTER_KEYS.CATEGORY,
            read: [{[SYNTAX_FILTER_KEYS.POLICY_ID]: ['1']}, {[SYNTAX_FILTER_KEYS.POLICY_ID]: ['2']}],
        },
        {
            kind: 'text',
            filterKey: SYNTAX_FILTER_KEYS.MERCHANT,
            read: [{[SYNTAX_FILTER_KEYS.MERCHANT]: 'a'}, {[SYNTAX_FILTER_KEYS.MERCHANT]: 'b'}],
            // A text content offers no options, so the search type is nothing to it.
            ignored: [{[SYNTAX_FILTER_KEYS.MERCHANT]: 'a'}, {[SYNTAX_FILTER_KEYS.MERCHANT]: 'a', type: CONST.SEARCH.DATA_TYPES.INVOICE}],
        },
        {
            kind: 'merchant, reading its match type',
            filterKey: SYNTAX_FILTER_KEYS.MERCHANT,
            read: [
                {[SYNTAX_FILTER_KEYS.MERCHANT]: 'a', [FILTER_KEYS.MERCHANT_OPERATOR]: CONST.SEARCH.SYNTAX_OPERATORS.CONTAINS},
                {[SYNTAX_FILTER_KEYS.MERCHANT]: 'a', [FILTER_KEYS.MERCHANT_OPERATOR]: CONST.SEARCH.SYNTAX_OPERATORS.EQUAL_TO},
            ],
        },
        {
            kind: 'amount',
            filterKey: SYNTAX_FILTER_KEYS.AMOUNT,
            read: [
                {[`${SYNTAX_FILTER_KEYS.AMOUNT}${CONST.SEARCH.AMOUNT_MODIFIERS.GREATER_THAN}`]: '10'},
                {[`${SYNTAX_FILTER_KEYS.AMOUNT}${CONST.SEARCH.AMOUNT_MODIFIERS.GREATER_THAN}`]: '20'},
            ],
            ignored: [
                {[`${SYNTAX_FILTER_KEYS.AMOUNT}${CONST.SEARCH.AMOUNT_MODIFIERS.GREATER_THAN}`]: '10'},
                {[`${SYNTAX_FILTER_KEYS.AMOUNT}${CONST.SEARCH.AMOUNT_MODIFIERS.GREATER_THAN}`]: '10', type: CONST.SEARCH.DATA_TYPES.INVOICE},
            ],
        },
        {
            kind: 'date',
            filterKey: SYNTAX_FILTER_KEYS.DATE,
            read: [{[`${SYNTAX_FILTER_KEYS.DATE}${CONST.SEARCH.DATE_MODIFIERS.AFTER}`]: '2026-01-01'}, {[`${SYNTAX_FILTER_KEYS.DATE}${CONST.SEARCH.DATE_MODIFIERS.AFTER}`]: '2026-02-01'}],
            ignored: [
                {[`${SYNTAX_FILTER_KEYS.DATE}${CONST.SEARCH.DATE_MODIFIERS.AFTER}`]: '2026-01-01'},
                {[`${SYNTAX_FILTER_KEYS.DATE}${CONST.SEARCH.DATE_MODIFIERS.AFTER}`]: '2026-01-01', type: CONST.SEARCH.DATA_TYPES.INVOICE},
            ],
        },
        {
            // The date content offers card periods only when a feed is picked, so it reads whether one is.
            kind: 'date, reading whether a feed is picked',
            filterKey: SYNTAX_FILTER_KEYS.DATE,
            read: [{}, {[SYNTAX_FILTER_KEYS.FEED]: ['1']}],
            ignored: [{[SYNTAX_FILTER_KEYS.FEED]: ['1']}, {[SYNTAX_FILTER_KEYS.FEED]: ['2']}],
        },
        {
            // The report field content is handed the whole form, so nothing in it is outside what it reads.
            kind: 'report field',
            filterKey: SYNTAX_FILTER_KEYS.REPORT_FIELD,
            read: [{[SYNTAX_FILTER_KEYS.MERCHANT]: 'a'}, {[SYNTAX_FILTER_KEYS.MERCHANT]: 'b'}],
        },
    ];

    it.each(contentValuesCases)('$kind: reports a change to what it reads and none to what it does not', ({filterKey, read, ignored}) => {
        expect(SearchUIUtils.hasFilterContentValuesChanged(filterKey, read.at(0), read.at(1))).toBe(true);

        if (ignored) {
            expect(SearchUIUtils.hasFilterContentValuesChanged(filterKey, ignored.at(0), ignored.at(1))).toBe(false);
        }
    });
});

describe('getGroupBySections', () => {
    function getGroupByValues() {
        return SearchUIUtils.getGroupBySections(translateLocal)
            .flatMap((section) => section.options)
            .map((option) => option.value);
    }

    it('always offers approver grouping alongside from and card', () => {
        // Given the Display menu group-by sections
        // When they are built
        const options = getGroupByValues();

        // Then approver is offered with the other person groupings, with no has-filter requirement
        expect(options).toContain(CONST.SEARCH.GROUP_BY.FROM);
        expect(options).toContain(CONST.SEARCH.GROUP_BY.CARD);
        expect(options).toContain(CONST.SEARCH.GROUP_BY.APPROVER);
    });
});

describe('getDatePresets', () => {
    it('offers never for anyApproval', () => {
        // Given anyApproval, where Auth matches never against reports with no approve or forward action
        // When presets are requested
        const presets = SearchUIUtils.getDatePresets(CONST.SEARCH.SYNTAX_FILTER_KEYS.ANY_APPROVAL, false);

        // Then the common date presets are returned along with never, so users can search for expenses that were never approved
        expect(presets).toEqual([
            CONST.SEARCH.DATE_PRESETS.THIS_WEEK,
            CONST.SEARCH.DATE_PRESETS.THIS_MONTH,
            CONST.SEARCH.DATE_PRESETS.THIS_QUARTER,
            CONST.SEARCH.DATE_PRESETS.THIS_YEAR,
            CONST.SEARCH.DATE_PRESETS.LAST_WEEK,
            CONST.SEARCH.DATE_PRESETS.LAST_MONTH,
            CONST.SEARCH.DATE_PRESETS.LAST_QUARTER,
            CONST.SEARCH.DATE_PRESETS.LAST_YEAR,
            CONST.SEARCH.DATE_PRESETS.LAST_30_DAYS,
            CONST.SEARCH.DATE_PRESETS.LAST_90_DAYS,
            CONST.SEARCH.DATE_PRESETS.LAST_6_MONTHS,
            CONST.SEARCH.DATE_PRESETS.LAST_12_MONTHS,
            CONST.SEARCH.DATE_PRESETS.NEVER,
        ]);
    });

    it('offers never for exportFailed', () => {
        // Given exportFailed, where Auth matches never against reports with no export failure date
        // When presets are requested
        const presets = SearchUIUtils.getDatePresets(CONST.SEARCH.SYNTAX_FILTER_KEYS.EXPORT_FAILED, false);

        // Then never is offered, so users can search for reports whose export never failed
        expect(presets).toContain(CONST.SEARCH.DATE_PRESETS.NEVER);
    });
});

describe('Trip search', () => {
    const buildTrip = (tripReportID: string, overrides: Partial<SearchTrip> = {}): SearchTrip => ({
        reportID: tripReportID,
        reportName: `Trip ${tripReportID}`,
        chatType: CONST.REPORT.CHAT_TYPE.TRIP_ROOM,
        type: CONST.REPORT.TYPE.CHAT,
        policyID: 'DD949BDE0E77A392',
        ownerAccountID: 0,
        startDate: '2026-10-28T00:00:00',
        endDate: '2026-11-01T00:00:00',
        status: CONST.SEARCH.TRIP_STATUS.UPCOMING,
        total: 159732,
        currency: 'USD',
        travelerAccountID: 629,
        ...overrides,
    });

    // Shaped like the trip search response: trip rooms only, with the traveler in personalDetailsList
    const tripData: OnyxTypes.SearchResults['data'] = {
        personalDetailsList: {
            628: {accountID: 628, displayName: 'Travel Admin', login: 'travel-admin@cplustest.com'},
            629: {accountID: 629, displayName: 'Travel Employee', login: 'travel-employee@cplustest.com'},
        },
        report_1: buildTrip('1', {reportName: 'Tokyo Sales Conference', startDate: '2026-10-28T00:00:00'}),
        report_2: buildTrip('2', {reportName: 'Sales Conf Vegas', startDate: '2026-08-12T00:00:00', status: CONST.SEARCH.TRIP_STATUS.DONE, travelerAccountID: 628}),
        report_3: buildTrip('3', {reportName: 'Oslo React Meetup', startDate: '2026-11-04T00:00:00'}),
    };

    const getTripSections = (shouldReturnTripRooms: boolean, data: OnyxTypes.SearchResults['data'] = tripData) =>
        SearchUIUtils.getSections({
            dateFnsLocale: undefined,
            type: CONST.SEARCH.DATA_TYPES.TRIP,
            data,
            currentAccountID: 628,
            currentUserEmail: 'travel-admin@cplustest.com',
            translate: translateLocal,
            formatPhoneNumber,
            bankAccountList: {},
            approvalRulesByPolicyID: undefined,
            conciergeReportID: undefined,
            convertToDisplayString,
            reportAttributes: undefined,
            shouldReturnTripRooms,
        });

    it('builds one row per trip room with its traveler', () => {
        // Given a trip search with the TravelApproval beta, which returns trip rooms
        // When the search results are turned into rows
        const [rows, count] = getSectionsByType(getTripSections(true), SearchUIUtils.isTripListItemType);

        // Then each trip room is a row keyed by its room, named after it, with the traveler from travelerAccountID since trip rooms have no owner
        expect(count).toBe(3);
        const tokyo = rows.find((row) => row.reportID === '1');
        expect(tokyo).toEqual(
            expect.objectContaining({keyForList: '1', tripName: 'Tokyo Sales Conference', formattedTraveler: 'Travel Employee', status: CONST.SEARCH.TRIP_STATUS.UPCOMING}),
        );
        expect(rows.find((row) => row.reportID === '2')?.formattedTraveler).toBe('Travel Admin');
    });

    it('shows the approver, and Review only on trips waiting on the current user', () => {
        // Given a trip with a booking waiting on the current user, a trip they already approved and a trip without approvals
        const data = createMock<OnyxTypes.SearchResults['data']>({
            ...tripData,
            reportNameValuePairs_1: {
                tripData: {
                    bookingApprovalState: {
                        flight: {
                            status: CONST.TRAVEL.BOOKING_APPROVAL.STATUS.OUTSTANDING,
                            approvalType: CONST.TRAVEL.BOOKING_APPROVAL.TYPE.HARD,
                            approvalID: 'approval-1',
                            approverAccountIDs: [628],
                            deadline: {iso8601: '2099-01-01T00:00:00', zoneId: 'UTC'},
                        },
                    },
                },
            },
            reportNameValuePairs_2: {
                tripData: {
                    bookingApprovalState: {
                        hotel: {
                            status: CONST.TRAVEL.BOOKING_APPROVAL.STATUS.APPROVED,
                            approvalType: CONST.TRAVEL.BOOKING_APPROVAL.TYPE.HARD,
                            approvalID: 'approval-2',
                            approverAccountIDs: [629, 628],
                            decidedByAccountID: 628,
                        },
                    },
                },
            },
        });

        // When the search results are turned into rows for the current user, account 628
        const [rows] = getSectionsByType(getTripSections(true, data), SearchUIUtils.isTripListItemType);

        // Then only the trip waiting on them asks for Review, and each trip shows who it waits on or who decided it
        expect(rows.find((row) => row.reportID === '1')).toEqual(expect.objectContaining({action: CONST.SEARCH.ACTION_TYPES.REVIEW, formattedApprover: 'Travel Admin'}));
        expect(rows.find((row) => row.reportID === '2')).toEqual(expect.objectContaining({action: CONST.SEARCH.ACTION_TYPES.VIEW, formattedApprover: 'Travel Admin'}));
        expect(rows.find((row) => row.reportID === '3')).toEqual(expect.objectContaining({action: CONST.SEARCH.ACTION_TYPES.VIEW, formattedApprover: ''}));
    });

    it('shows and sorts by the trip fare instead of the room total', () => {
        // Given a trip whose room total was overwritten to 0 when the room was opened, while its fare is still in the trip payload
        const data = createMock<OnyxTypes.SearchResults['data']>({
            ...tripData,
            report_1: buildTrip('1', {total: 0}),
            reportNameValuePairs_1: {tripData: {payload: {tripPaymentInfo: {totalFare: {amount: 2956.71, currencyCode: 'EUR'}}}}},
        });

        // When the search results are turned into rows and sorted by total
        const [rows] = getSectionsByType(getTripSections(true, data), SearchUIUtils.isTripListItemType);
        const sorted = getSortedSectionsByType(
            SearchUIUtils.getSortedSections(CONST.SEARCH.DATA_TYPES.TRIP, rows, localeCompare, translateLocal, CONST.SEARCH.TABLE_COLUMNS.TOTAL, CONST.SEARCH.SORT_ORDER.DESC, undefined, {
                shouldReturnTripRooms: true,
            }),
            SearchUIUtils.isTripListItemType,
        );

        // Then the row shows the fare in cents, rounded since the fare is a float, and sorts by it like the backend does
        expect(sorted.at(0)).toEqual(expect.objectContaining({reportID: '1', total: 295671, currency: 'EUR'}));

        // And trips without a payload keep the room total
        expect(sorted.find((row) => row.reportID === '2')?.total).toBe(159732);
    });

    it('keeps the expense rows for a trip search without the beta', () => {
        // Given the same results read without the TravelApproval beta, where type:trip is still an expense search
        // When the search results are turned into rows
        const [rows] = getTripSections(false);

        // Then no trip rows are built, since the expense search reads transactions and these results have none
        expect(rows.some((row) => SearchUIUtils.isTripListItemType(row))).toBe(false);
    });

    it('sorts trips by start date for the default date sort', () => {
        // Given trip rows and the canned trip search's date sort, newest first
        const [rows] = getSectionsByType(getTripSections(true), SearchUIUtils.isTripListItemType);

        // When the rows are sorted
        const sorted = SearchUIUtils.getSortedSections(
            CONST.SEARCH.DATA_TYPES.TRIP,
            rows,
            localeCompare,
            translateLocal,
            CONST.SEARCH.TABLE_COLUMNS.DATE,
            CONST.SEARCH.SORT_ORDER.DESC,
            undefined,
            {shouldReturnTripRooms: true},
        );

        // Then they follow the trip's start date, since trips have no created date to sort by
        expect(getSortedSectionsByType(sorted, SearchUIUtils.isTripListItemType).map((row) => row.reportID)).toEqual(['3', '1', '2']);
    });

    it('sorts trips by trip name and traveler through the title and from sort keys', () => {
        // Given trip rows, since the trip search sorts trip names by title and travelers by from
        const [rows] = getSectionsByType(getTripSections(true), SearchUIUtils.isTripListItemType);
        const sortBy = (column: typeof CONST.SEARCH.TABLE_COLUMNS.TITLE | typeof CONST.SEARCH.TABLE_COLUMNS.FROM) =>
            getSortedSectionsByType(
                SearchUIUtils.getSortedSections(CONST.SEARCH.DATA_TYPES.TRIP, [...rows], localeCompare, translateLocal, column, CONST.SEARCH.SORT_ORDER.ASC, undefined, {
                    shouldReturnTripRooms: true,
                }),
                SearchUIUtils.isTripListItemType,
            ).map((row) => row.reportID);

        // When the rows are sorted by those keys
        // Then title follows the trip name and from follows the traveler's name
        expect(sortBy(CONST.SEARCH.TABLE_COLUMNS.TITLE)).toEqual(['3', '2', '1']);
        expect(sortBy(CONST.SEARCH.TABLE_COLUMNS.FROM).at(0)).toBe('2');
    });

    it('offers the trip columns in Sort by with the trip search sort keys', () => {
        // Given the trip columns, which the backend sorts by date, title and from
        // When the Sort by options are built for a trip search
        const options = SearchUIUtils.getSortByOptions([...CONST.SEARCH.TYPE_DEFAULT_COLUMNS.TRIP], translateLocal, CONST.SEARCH.DATA_TYPES.TRIP);

        // Then start date, trip name and traveler sort by those keys, so the default date sort shows as Start date, and end date isn't offered
        expect(options).toEqual(
            expect.arrayContaining([
                {text: translateLocal('iou.startDate'), value: CONST.SEARCH.TABLE_COLUMNS.DATE},
                {text: translateLocal('search.trip.tripName'), value: CONST.SEARCH.TABLE_COLUMNS.TITLE},
                {text: translateLocal('search.trip.traveler'), value: CONST.SEARCH.TABLE_COLUMNS.FROM},
            ]),
        );
        expect(options.map((option) => option.text)).not.toContain(translateLocal('iou.endDate'));
    });

    it('maps the current and past statuses to upcoming and done', () => {
        // Given statuses a saved trip search used before trip rooms, next to one trip rooms use
        // When they're normalized for trip rooms
        // Then current and past mean upcoming and done, and duplicates collapse
        expect(SearchUIUtils.normalizeTripStatuses([CONST.SEARCH.STATUS.TRIP.CURRENT, CONST.SEARCH.STATUS.TRIP.PAST, CONST.SEARCH.TRIP_STATUS.UPCOMING])).toEqual([
            CONST.SEARCH.TRIP_STATUS.UPCOMING,
            CONST.SEARCH.TRIP_STATUS.DONE,
        ]);
        expect(SearchUIUtils.normalizeTripStatuses([CONST.SEARCH.TRIP_STATUS.CANCELED])).toEqual([CONST.SEARCH.TRIP_STATUS.CANCELED]);
    });

    it('offers the trip room statuses, including the approval ones', () => {
        // Given a trip search with and without the TravelApproval beta
        const getStatusValues = (shouldReturnTripRooms: boolean) =>
            SearchUIUtils.getMultiSelectFilterOptions(FILTER_KEYS.STATUS, CONST.SEARCH.DATA_TYPES.TRIP, translateLocal, undefined, shouldReturnTripRooms).map((option) => option.value);

        // When the Status filter options are built
        // Then trip rooms offer their own statuses, and the expense search keeps current and past
        expect(getStatusValues(true)).toEqual([
            CONST.SEARCH.TRIP_STATUS.UPCOMING,
            CONST.SEARCH.TRIP_STATUS.OUTSTANDING,
            CONST.SEARCH.TRIP_STATUS.REJECTED,
            CONST.SEARCH.TRIP_STATUS.DONE,
            CONST.SEARCH.TRIP_STATUS.CANCELED,
        ]);
        expect(getStatusValues(false)).toEqual([CONST.SEARCH.STATUS.TRIP.CURRENT, CONST.SEARCH.STATUS.TRIP.PAST]);
    });

    it('labels both the trip room and the older trip statuses in filter chips', () => {
        // Given trip queries with a trip room status and with a status from before trip rooms
        const getStatusLabel = (status: string) =>
            SearchUIUtils.mapFiltersFormToLabelValueList(
                {type: CONST.SEARCH.DATA_TYPES.TRIP, status: [status]},
                new Set(),
                undefined,
                translateLocal,
                undefined,
                localeCompare,
                (amount: number) => `${amount}`,
            ).find((filter) => filter.key === FILTER_KEYS.STATUS)?.value;

        // When the chips are labelled
        // Then both show their name, so a saved search with an older status still reads right
        expect(getStatusLabel(CONST.SEARCH.TRIP_STATUS.UPCOMING)).toBe(translateLocal('search.trip.status.upcoming'));
        expect(getStatusLabel(CONST.SEARCH.STATUS.TRIP.CURRENT)).toBe(translateLocal('search.filters.current'));
    });

    it('shows the trip room status in the chip of a saved search with an older status', () => {
        // Given a trip rooms query saved with current, which trip rooms read as upcoming
        const form = SearchUIUtils.getFiltersFormWithTripRoomStatuses({type: CONST.SEARCH.DATA_TYPES.TRIP, status: [CONST.SEARCH.STATUS.TRIP.CURRENT, CONST.SEARCH.TRIP_STATUS.UPCOMING]});

        // When the chips are labelled
        const statusLabel = SearchUIUtils.mapFiltersFormToLabelValueList(form, new Set(), undefined, translateLocal, undefined, localeCompare, (amount: number) => `${amount}`).find(
            (filter) => filter.key === FILTER_KEYS.STATUS,
        )?.value;

        // Then the chip reads Upcoming once, matching the Status filter
        expect(statusLabel).toBe(translateLocal('search.trip.status.upcoming'));
    });

    it('labels the date sort as Start date only for trip rooms', () => {
        // Given the canned trip search's date sort
        // When its label is read with and without the TravelApproval beta
        // Then trip rooms show Start date, matching the Sort by option, and the expense search keeps Date
        expect(SearchUIUtils.getSearchColumnTranslationKey(CONST.SEARCH.TABLE_COLUMNS.DATE, CONST.SEARCH.DATA_TYPES.TRIP, true)).toBe('iou.startDate');
        expect(SearchUIUtils.getSearchColumnTranslationKey(CONST.SEARCH.TABLE_COLUMNS.DATE, CONST.SEARCH.DATA_TYPES.TRIP, false)).toBe('common.date');
    });

    it('shows the trip columns only for trip rooms', () => {
        // Given a trip search
        const getColumns = (shouldReturnTripRooms: boolean) =>
            SearchUIUtils.getColumnsToShow({currentAccountID: 628, data: tripData, type: CONST.SEARCH.DATA_TYPES.TRIP, shouldReturnTripRooms});

        // When the columns are worked out with and without the beta
        // Then trip rooms get the trip columns, including the approver, and the expense search keeps its own columns
        expect(getColumns(true)).toEqual([
            CONST.SEARCH.TABLE_COLUMNS.START_DATE,
            CONST.SEARCH.TABLE_COLUMNS.END_DATE,
            CONST.SEARCH.TABLE_COLUMNS.STATUS,
            CONST.SEARCH.TABLE_COLUMNS.TRIP_NAME,
            CONST.SEARCH.TABLE_COLUMNS.TRAVELER,
            CONST.SEARCH.TABLE_COLUMNS.APPROVER,
            CONST.SEARCH.TABLE_COLUMNS.TOTAL,
            CONST.SEARCH.TABLE_COLUMNS.ACTION,
        ]);
        expect(getColumns(false)).not.toContain(CONST.SEARCH.TABLE_COLUMNS.TRIP_NAME);
    });

    it('shows the trip columns the user picked and always keeps the total', () => {
        // Given a user who picked only the trip name and traveler columns, plus an expense column left from another search
        const visibleColumns = [CONST.SEARCH.TABLE_COLUMNS.TRIP_NAME, CONST.SEARCH.TABLE_COLUMNS.TRAVELER, CONST.SEARCH.TABLE_COLUMNS.MERCHANT];

        // When the trip columns are worked out
        const columns = SearchUIUtils.getColumnsToShow({currentAccountID: 628, data: tripData, type: CONST.SEARCH.DATA_TYPES.TRIP, visibleColumns, shouldReturnTripRooms: true});

        // Then only the picked trip columns show, with the total added like on expense reports, and the expense column is ignored
        expect(columns).toEqual([CONST.SEARCH.TABLE_COLUMNS.TOTAL, CONST.SEARCH.TABLE_COLUMNS.TRIP_NAME, CONST.SEARCH.TABLE_COLUMNS.TRAVELER]);
    });
});

describe('isFilterMatchingSearchValue', () => {
    beforeAll(async () => {
        await IntlStore.load('en');
    });

    it('matches a filter whose label contains the search value, ignoring case and surrounding spaces', () => {
        // Given a search value in a different case from the label, typed with spaces around it
        // When the Paid by filter is checked against it
        const isMatching = SearchUIUtils.isFilterMatchingSearchValue(CONST.SEARCH.SYNTAX_FILTER_KEYS.PAID_BY, CONST.SEARCH.DATA_TYPES.EXPENSE, ' PAID ', translateLocal);

        // Then it matches, because "Paid by" contains "paid"
        expect(isMatching).toBe(true);
    });

    it('does not match a filter whose label does not contain the search value', () => {
        // Given a search value the Status label does not contain
        // When the Status filter is checked against it
        const isMatching = SearchUIUtils.isFilterMatchingSearchValue(CONST.SEARCH.SYNTAX_FILTER_KEYS.STATUS, CONST.SEARCH.DATA_TYPES.EXPENSE, 'paid', translateLocal);

        // Then it does not match, so the popover hides the Status content while this search is typed
        expect(isMatching).toBe(false);
    });

    it('matches the label shown for the type, not the default one', () => {
        // Given the date filter, which is labelled "Created date" for invoices and "Date" for expenses
        // When it is checked against "created" for both types
        const isMatchingForInvoice = SearchUIUtils.isFilterMatchingSearchValue(CONST.SEARCH.SYNTAX_FILTER_KEYS.DATE, CONST.SEARCH.DATA_TYPES.INVOICE, 'created', translateLocal);
        const isMatchingForExpense = SearchUIUtils.isFilterMatchingSearchValue(CONST.SEARCH.SYNTAX_FILTER_KEYS.DATE, CONST.SEARCH.DATA_TYPES.EXPENSE, 'created', translateLocal);

        // Then only the invoice one matches, because the search reads the label the user sees
        expect(isMatchingForInvoice).toBe(true);
        expect(isMatchingForExpense).toBe(false);
    });
});

describe('getMatchingFilters', () => {
    const {TYPE, STATUS, PAID, PAID_BY, SUBMITTED} = CONST.SEARCH.SYNTAX_FILTER_KEYS;

    beforeAll(async () => {
        await IntlStore.load('en');
    });

    it('keeps only the filters whose label contains the search value and drops the sections left empty', () => {
        // Given two sections, only the second of which holds filters labelled with "paid"
        const filters = [
            [TYPE, STATUS],
            [SUBMITTED, PAID, PAID_BY],
        ];

        // When they are matched against "PAID"
        const matchingFilters = SearchUIUtils.getMatchingFilters(filters, CONST.SEARCH.DATA_TYPES.EXPENSE, 'PAID', translateLocal);

        // Then the paid filters are left in their order and the first section is gone, so no divider shows above them
        expect(matchingFilters).toEqual([[PAID, PAID_BY]]);
    });

    it('matches the words of the search value in any order', () => {
        // Given filters whose labels share the word "paid"
        const filters = [[SUBMITTED, PAID, PAID_BY]];

        // When they are matched against the words of "Paid by" swapped around
        const matchingFilters = SearchUIUtils.getMatchingFilters(filters, CONST.SEARCH.DATA_TYPES.EXPENSE, 'by paid', translateLocal);

        // Then only Paid by is kept, because only its label holds both words
        expect(matchingFilters).toEqual([[PAID_BY]]);
    });

    it('returns no section when no filter label contains the search value', () => {
        // Given a search value no filter label contains
        // When the filters are matched against it
        const matchingFilters = SearchUIUtils.getMatchingFilters([[TYPE, STATUS]], CONST.SEARCH.DATA_TYPES.EXPENSE, 'unicorn', translateLocal);

        // Then nothing is left, so the list shows its no results message
        expect(matchingFilters).toEqual([]);
    });
});

describe('canEditSearchColumns', () => {
    it('lets users pick the columns of expense and expense report searches', () => {
        // Given the search types whose tables have customizable columns
        // When asked whether users can edit their columns
        // Then both allow it, regardless of trip rooms
        expect(SearchUIUtils.canEditSearchColumns(CONST.SEARCH.DATA_TYPES.EXPENSE, false)).toBe(true);
        expect(SearchUIUtils.canEditSearchColumns(CONST.SEARCH.DATA_TYPES.EXPENSE_REPORT, false)).toBe(true);
    });

    it('does not let users pick the columns of a task or invoice search', () => {
        // Given task and invoice searches, whose tables have no customizable columns
        // When asked whether users can edit their columns
        // Then neither allows it, so the headings get no column menus
        expect(SearchUIUtils.canEditSearchColumns(CONST.SEARCH.DATA_TYPES.TASK, false)).toBe(false);
        expect(SearchUIUtils.canEditSearchColumns(CONST.SEARCH.DATA_TYPES.INVOICE, false)).toBe(false);
    });

    it('does not let users pick the columns of a trip search that shows expenses', () => {
        // Given a trip search that doesn't return trip rooms, so its table is the expense table
        // When asked whether users can edit its columns
        // Then it doesn't allow it, since the trip columns only apply to the rooms table
        expect(SearchUIUtils.canEditSearchColumns(CONST.SEARCH.DATA_TYPES.TRIP, false)).toBe(false);
    });

    it('lets users pick the columns of a search that returns trip rooms', () => {
        // Given a trip search that returns trip rooms
        // When asked whether users can edit its columns
        // Then it allows it
        expect(SearchUIUtils.canEditSearchColumns(CONST.SEARCH.DATA_TYPES.TRIP, true)).toBe(true);
    });
});
