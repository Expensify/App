import {fireEvent, render, screen} from '@testing-library/react-native';

import ComposeProviders from '@components/ComposeProviders';
import {CurrencyListContextProvider} from '@components/CurrencyListContextProvider';
import {LocaleContextProvider} from '@components/LocaleContextProvider';
import OnyxListItemProvider from '@components/OnyxListItemProvider';

import {resetSplitExpensesByDateRange} from '@libs/actions/IOU/SplitExpenseItems';
import Navigation from '@libs/Navigation/Navigation';
import type {PlatformStackScreenProps} from '@libs/Navigation/PlatformStackNavigation/types';
import type {MoneyRequestNavigatorParamList} from '@libs/Navigation/types';

import DynamicSplitExpenseCreateDateRangePage from '@pages/iou/DynamicSplitExpenseCreateDateRangePage';

import CONST from '@src/CONST';
import ONYXKEYS from '@src/ONYXKEYS';
import SCREENS from '@src/SCREENS';
import type {Report, Transaction} from '@src/types/onyx';
import type {SearchResultDataType} from '@src/types/onyx/SearchResults';

import type * as ReactNavigation from '@react-navigation/native';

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
const TRANSACTION_ID = 'original';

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

jest.mock('@react-navigation/native', () => ({
    ...jest.requireActual<typeof ReactNavigation>('@react-navigation/native'),
    useNavigation: jest.fn(() => ({
        isFocused: jest.fn(() => true),
        addListener: jest.fn(() => jest.fn()),
    })),
    useFocusEffect: jest.fn(),
}));

jest.mock('@libs/Navigation/Navigation', () => ({
    goBack: jest.fn(),
    navigate: jest.fn(),
    getActiveRoute: jest.fn(() => ''),
}));

jest.mock('@libs/actions/IOU/SplitExpenseItems', () => ({
    resetSplitExpensesByDateRange: jest.fn(),
}));

jest.mock('@components/ScreenWrapper', () => {
    function MockScreenWrapper({children}: {children: React.ReactNode}) {
        return children;
    }
    return MockScreenWrapper;
});

type DynamicSplitExpenseCreateDateRangePageProps = PlatformStackScreenProps<MoneyRequestNavigatorParamList, typeof SCREENS.MONEY_REQUEST.DYNAMIC_SPLIT_EXPENSE_CREATE_DATE_RANGE>;

function makeTransaction(transactionID: string, reportID: string): Transaction {
    return {
        ...createRandomTransaction(0),
        transactionID,
        reportID,
        amount: -300,
        currency: CONST.CURRENCY.USD,
        status: CONST.TRANSACTION.STATUS.POSTED,
    };
}

function renderPage(splitReportID: string) {
    const route = createMock<DynamicSplitExpenseCreateDateRangePageProps['route']>({
        key: 'DynamicSplitExpenseCreateDateRange',
        name: SCREENS.MONEY_REQUEST.DYNAMIC_SPLIT_EXPENSE_CREATE_DATE_RANGE,
        params: {
            splitReportID,
            originalTransactionID: TRANSACTION_ID,
        },
    });
    return render(
        <ComposeProviders components={[OnyxListItemProvider, LocaleContextProvider, CurrencyListContextProvider]}>
            <DynamicSplitExpenseCreateDateRangePage
                route={route}
                navigation={createMock<DynamicSplitExpenseCreateDateRangePageProps['navigation']>({})}
            />
        </ComposeProviders>,
    );
}

describe('DynamicSplitExpenseCreateDateRangePage', () => {
    beforeAll(() => {
        Onyx.init({keys: ONYXKEYS});
    });

    beforeEach(async () => {
        jest.clearAllMocks();
        mockSearchResultsData = undefined;
        await Onyx.clear();
        await Promise.all([
            Onyx.set(ONYXKEYS.SESSION, {
                accountID: CURRENT_USER_ACCOUNT_ID,
                email: CURRENT_USER_LOGIN,
            }),
            Onyx.set(`${ONYXKEYS.COLLECTION.SPLIT_TRANSACTION_DRAFT}${TRANSACTION_ID}`, {
                ...makeTransaction(TRANSACTION_ID, THREAD_REPORT_ID),
                comment: {
                    splitsStartDate: '2026-01-01',
                    splitsEndDate: '2026-01-03',
                },
            }),
        ]);
    });

    it('renders and saves the date range when the report and self-DM parent report only exist in search results', async () => {
        // Given a first-time split from Spend whose expense transaction, thread report, and self-DM parent report only exist in the search snapshot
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
        const transaction = makeTransaction(TRANSACTION_ID, THREAD_REPORT_ID);
        const searchResultsData: SearchResultDataType = {};
        searchResultsData[`${ONYXKEYS.COLLECTION.TRANSACTION}${TRANSACTION_ID}`] = transaction;
        searchResultsData[`${ONYXKEYS.COLLECTION.REPORT}${SELF_DM_REPORT_ID}`] = selfDMReport;
        searchResultsData[`${ONYXKEYS.COLLECTION.REPORT}${THREAD_REPORT_ID}`] = threadReport;
        mockSearchResultsData = searchResultsData;

        // When the Split dates page is opened and saved
        renderPage(THREAD_REPORT_ID);
        await waitForBatchedUpdatesWithAct();

        // Then the page shows the Split dates form instead of Not Found
        expect(screen.getByText(TestHelper.translateLocal('iou.splitDates'))).toBeOnTheScreen();
        expect(screen.queryByText(TestHelper.translateLocal('notFound.notHere'))).not.toBeOnTheScreen();

        fireEvent.press(screen.getByText(TestHelper.translateLocal('common.save')));
        await waitForBatchedUpdatesWithAct();

        // And saving forwards the search-only report and detects the self-DM parent report from search
        expect(resetSplitExpensesByDateRange).toHaveBeenCalledWith(
            expect.objectContaining({
                transaction,
                transactionReport: threadReport,
                startDate: '2026-01-01',
                endDate: '2026-01-03',
                isSelfDMSplit: true,
            }),
        );
        expect(Navigation.goBack).toHaveBeenCalledWith('search/split');
    });

    it('shows Not Found when the report exists in neither live Onyx nor search results', async () => {
        // Given a transaction in search results whose report is missing from both live Onyx and search results
        const searchResultsData: SearchResultDataType = {};
        searchResultsData[`${ONYXKEYS.COLLECTION.TRANSACTION}${TRANSACTION_ID}`] = makeTransaction(TRANSACTION_ID, THREAD_REPORT_ID);
        mockSearchResultsData = searchResultsData;

        // When the Split dates page renders
        renderPage(THREAD_REPORT_ID);
        await waitForBatchedUpdatesWithAct();

        // Then the Not Found view is shown instead of the form
        expect(screen.getByText(TestHelper.translateLocal('notFound.notHere'))).toBeOnTheScreen();
        expect(screen.queryByText(TestHelper.translateLocal('iou.splitDates'))).not.toBeOnTheScreen();
    });
});
