import {fireEvent, render, screen} from '@testing-library/react-native';

import ComposeProviders from '@components/ComposeProviders';
import {CurrencyListContextProvider} from '@components/CurrencyListContextProvider';
import {LocaleContextProvider} from '@components/LocaleContextProvider';
import OnyxListItemProvider from '@components/OnyxListItemProvider';

import {updateSplitExpenseField} from '@libs/actions/IOU/SplitExpenseItems';
import Navigation from '@libs/Navigation/Navigation';
import type {PlatformStackScreenProps} from '@libs/Navigation/PlatformStackNavigation/types';
import type {RightModalNavigatorParamList} from '@libs/Navigation/types';

import DynamicSplitExpenseEditPage from '@pages/iou/DynamicSplitExpenseEditPage';

import CONST from '@src/CONST';
import ONYXKEYS from '@src/ONYXKEYS';
import SCREENS from '@src/SCREENS';
import type {Report, Transaction} from '@src/types/onyx';
import type {SearchResultDataType} from '@src/types/onyx/SearchResults';

import React from 'react';
import Onyx from 'react-native-onyx';

import createRandomTransaction from '../utils/collections/transaction';
import createMock from '../utils/createMock';
import * as TestHelper from '../utils/TestHelper';
import waitForBatchedUpdatesWithAct from '../utils/waitForBatchedUpdatesWithAct';

const CURRENT_USER_ACCOUNT_ID = 1;
const CURRENT_USER_LOGIN = 'current-user@example.com';
const SELF_DM_REPORT_ID = 'selfDM';
const THREAD_REPORT_ID = 'threadReport';
const ORIGINAL_TRANSACTION_ID = 'original';
const SPLIT_TRANSACTION_ID = 'split1';

let mockSearchResultsData: SearchResultDataType | undefined;

jest.mock('@components/Search/SearchContext', () => ({
    useSearchResultsContext: jest.fn(() => ({
        currentSearchResults: mockSearchResultsData ? {data: mockSearchResultsData} : undefined,
    })),
}));

jest.mock('@hooks/useCurrentUserPersonalDetails', () =>
    jest.fn(() => ({
        accountID: 1,
        login: 'current-user@example.com',
        email: 'current-user@example.com',
    })),
);

jest.mock('@hooks/useDynamicBackPath', () => jest.fn(() => 'search/split'));

jest.mock('@libs/Navigation/Navigation', () => ({
    goBack: jest.fn(),
    navigate: jest.fn(),
    getActiveRoute: jest.fn(() => ''),
}));

jest.mock('@libs/actions/Policy/Category', () => ({
    openPolicyCategoriesPage: jest.fn(),
}));

jest.mock('@libs/actions/Policy/Tag', () => ({
    openPolicyTagsPage: jest.fn(),
}));

jest.mock('@libs/actions/IOU/SplitExpenseItems', () => ({
    initDraftSplitExpenseDataForEdit: jest.fn(),
    removeSplitExpenseField: jest.fn(),
    updateSplitExpenseDraftField: jest.fn(),
    updateSplitExpenseField: jest.fn(),
}));

jest.mock('@components/ScreenWrapper', () => {
    function MockScreenWrapper({children}: {children: React.ReactNode}) {
        return children;
    }
    return MockScreenWrapper;
});

type DynamicSplitExpenseEditPageProps = PlatformStackScreenProps<RightModalNavigatorParamList, typeof SCREENS.MONEY_REQUEST.DYNAMIC_SPLIT_EXPENSE_EDIT>;

function makeTransaction(transactionID: string, reportID: string, amount: number): Transaction {
    return {
        ...createRandomTransaction(0),
        transactionID,
        reportID,
        amount,
        currency: CONST.CURRENCY.USD,
        status: CONST.TRANSACTION.STATUS.POSTED,
    };
}

function renderPage(reportID: string) {
    const route = createMock<DynamicSplitExpenseEditPageProps['route']>({
        key: 'DynamicSplitExpenseEdit',
        name: SCREENS.MONEY_REQUEST.DYNAMIC_SPLIT_EXPENSE_EDIT,
        params: {
            reportID,
            originalTransactionID: ORIGINAL_TRANSACTION_ID,
            editSplitExpenseTransactionID: SPLIT_TRANSACTION_ID,
        },
    });
    return render(
        <ComposeProviders components={[OnyxListItemProvider, LocaleContextProvider, CurrencyListContextProvider]}>
            <DynamicSplitExpenseEditPage
                route={route}
                navigation={createMock<DynamicSplitExpenseEditPageProps['navigation']>({})}
            />
        </ComposeProviders>,
    );
}

describe('DynamicSplitExpenseEditPage', () => {
    beforeAll(() => {
        Onyx.init({keys: ONYXKEYS});
    });

    beforeEach(async () => {
        jest.clearAllMocks();
        mockSearchResultsData = undefined;
        await Onyx.clear();

        const editDraft: Transaction = {
            ...makeTransaction(CONST.IOU.OPTIMISTIC_TRANSACTION_ID, SELF_DM_REPORT_ID, -150),
            merchant: 'Coffee',
            created: '2026-01-01',
            comment: {
                originalTransactionID: ORIGINAL_TRANSACTION_ID,
            },
        };
        const originalDraft: Transaction = {
            ...makeTransaction(ORIGINAL_TRANSACTION_ID, SELF_DM_REPORT_ID, -300),
            comment: {
                originalTransactionID: ORIGINAL_TRANSACTION_ID,
                splitExpenses: [
                    {transactionID: SPLIT_TRANSACTION_ID, amount: -150, created: '2026-01-01'},
                    {transactionID: 'split2', amount: -150, created: '2026-01-01'},
                ],
            },
        };
        await Promise.all([
            Onyx.set(ONYXKEYS.SESSION, {
                accountID: CURRENT_USER_ACCOUNT_ID,
                email: CURRENT_USER_LOGIN,
            }),
            Onyx.set(`${ONYXKEYS.COLLECTION.SPLIT_TRANSACTION_DRAFT}${CONST.IOU.OPTIMISTIC_TRANSACTION_ID}`, editDraft),
            Onyx.set(`${ONYXKEYS.COLLECTION.SPLIT_TRANSACTION_DRAFT}${ORIGINAL_TRANSACTION_ID}`, originalDraft),
        ]);
    });

    it('renders and saves a split detail whose report and self-DM parent report only exist in search results', async () => {
        // Given a split opened from Spend whose transaction, thread report, and self-DM parent report only exist in the search snapshot
        const selfDMReport: Report = {
            reportID: SELF_DM_REPORT_ID,
            chatType: CONST.REPORT.CHAT_TYPE.SELF_DM,
            ownerAccountID: CURRENT_USER_ACCOUNT_ID,
            stateNum: CONST.REPORT.STATE_NUM.OPEN,
            statusNum: CONST.REPORT.STATUS_NUM.OPEN,
        };
        const threadReport: Report = {
            reportID: THREAD_REPORT_ID,
            parentReportID: SELF_DM_REPORT_ID,
            parentReportActionID: 'parentAction1',
            ownerAccountID: CURRENT_USER_ACCOUNT_ID,
            stateNum: CONST.REPORT.STATE_NUM.OPEN,
            statusNum: CONST.REPORT.STATUS_NUM.OPEN,
        };
        const originalTransaction = makeTransaction(ORIGINAL_TRANSACTION_ID, THREAD_REPORT_ID, -300);
        const searchResultsData: SearchResultDataType = {};
        searchResultsData[`${ONYXKEYS.COLLECTION.TRANSACTION}${ORIGINAL_TRANSACTION_ID}`] = originalTransaction;
        searchResultsData[`${ONYXKEYS.COLLECTION.REPORT}${SELF_DM_REPORT_ID}`] = selfDMReport;
        searchResultsData[`${ONYXKEYS.COLLECTION.REPORT}${THREAD_REPORT_ID}`] = threadReport;
        mockSearchResultsData = searchResultsData;

        // When the split detail editor opens and Save is pressed
        renderPage(THREAD_REPORT_ID);
        await waitForBatchedUpdatesWithAct();

        // Then the detail editor renders instead of Not Found
        expect(screen.queryByText(TestHelper.translateLocal('notFound.notHere'))).not.toBeOnTheScreen();
        fireEvent.press(screen.getByText(TestHelper.translateLocal('common.save')));
        await waitForBatchedUpdatesWithAct();

        // And Save recognizes the search-only self-DM report on the draft transaction
        expect(updateSplitExpenseField).toHaveBeenCalledWith(
            expect.objectContaining({transactionID: CONST.IOU.OPTIMISTIC_TRANSACTION_ID}),
            expect.objectContaining({transactionID: ORIGINAL_TRANSACTION_ID}),
            SPLIT_TRANSACTION_ID,
            originalTransaction,
            undefined,
            true,
            undefined,
            expect.any(Function),
            {},
            expect.objectContaining({searchResultsData: mockSearchResultsData}),
        );
        expect(Navigation.goBack).toHaveBeenCalledWith('search/split');
    });

    it('shows Not Found when the report exists in neither live Onyx nor search results', async () => {
        // Given a transaction in search results whose report is missing from both live Onyx and search results
        const searchResultsData: SearchResultDataType = {};
        searchResultsData[`${ONYXKEYS.COLLECTION.TRANSACTION}${ORIGINAL_TRANSACTION_ID}`] = makeTransaction(ORIGINAL_TRANSACTION_ID, THREAD_REPORT_ID, -300);
        mockSearchResultsData = searchResultsData;

        // When the split detail editor renders
        renderPage(THREAD_REPORT_ID);
        await waitForBatchedUpdatesWithAct();

        // Then the Not Found view is shown
        expect(screen.getByText(TestHelper.translateLocal('notFound.notHere'))).toBeOnTheScreen();
    });
});
